import { NextRequest, NextResponse } from 'next/server';
import {
  firestoreRestCommitCreateWithServerTime,
  verifyFirebaseBearerToken,
} from '@/lib/server-auth';
import {
  WhatsAppContext,
  WhatsAppLinkPayload,
  buildWhatsAppDeepLink,
  buildWhatsAppMessage,
  normalizeIndianWhatsAppNumber,
} from '@/lib/whatsapp-config';
import { FIELD_LIMITS, generateCaseRef, sanitizeString } from '@/lib/validation';

const ALLOWED_CONTEXTS: WhatsAppContext[] = [
  'general',
  'emergency',
  'police',
  'nri',
  'consult',
  'documentation',
  'advocate_enrol',
  'academy',
  'operations',
];

function getServerWhatsAppConfig() {
  return normalizeIndianWhatsAppNumber(
    process.env.WHATSAPP_DESK_NUMBER || process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '7982090367'
  );
}

function isCloudApiConfigured(): boolean {
  return Boolean(
    process.env.WHATSAPP_CLOUD_ACCESS_TOKEN?.trim() &&
      process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()
  );
}

export async function GET() {
  const cfg = getServerWhatsAppConfig();
  return NextResponse.json({
    service: 'LEGAL SHIELD 24x7 WhatsApp Legal Desk',
    numberRaw: cfg.raw10,
    e164: cfg.e164,
    displayNumber: cfg.display,
    telHref: `tel:+${cfg.e164}`,
    waBaseUrl: `https://wa.me/${cfg.e164}`,
    cloudApiConfigured: isCloudApiConfigured(),
    supportedContexts: ALLOWED_CONTEXTS,
    quickLinks: {
      general: buildWhatsAppDeepLink('general', {}, cfg.e164),
      emergency: buildWhatsAppDeepLink('emergency', {}, cfg.e164),
      police: buildWhatsAppDeepLink('police', {}, cfg.e164),
      nri: buildWhatsAppDeepLink('nri', {}, cfg.e164),
      consult: buildWhatsAppDeepLink('consult', {}, cfg.e164),
      documentation: buildWhatsAppDeepLink('documentation', {}, cfg.e164),
      advocate_enrol: buildWhatsAppDeepLink('advocate_enrol', {}, cfg.e164),
      academy: buildWhatsAppDeepLink('academy', {}, cfg.e164),
    },
    compliance: {
      emergencySafety: 'For immediate threats to life or physical safety, dial 112 directly.',
      barCouncilNotice:
        'WhatsApp desk provides lawful legal coordination and guidance without outcome guarantees.',
    },
  });
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const rawContext = typeof body.context === 'string' ? body.context.trim() : 'general';
  const context: WhatsAppContext = ALLOWED_CONTEXTS.includes(rawContext as WhatsAppContext)
    ? (rawContext as WhatsAppContext)
    : 'general';

  const payload: WhatsAppLinkPayload = {
    caseRef: typeof body.caseRef === 'string' ? body.caseRef : undefined,
    issueType: typeof body.issueType === 'string' ? body.issueType : undefined,
    applicantName: typeof body.applicantName === 'string' ? body.applicantName : undefined,
    city: typeof body.city === 'string' ? body.city : undefined,
    state: typeof body.state === 'string' ? body.state : undefined,
    policeStation: typeof body.policeStation === 'string' ? body.policeStation : undefined,
    preferredLanguage:
      typeof body.preferredLanguage === 'string' ? body.preferredLanguage : undefined,
    advocateName: typeof body.advocateName === 'string' ? body.advocateName : undefined,
    slotDate: typeof body.slotDate === 'string' ? body.slotDate : undefined,
    slotTime: typeof body.slotTime === 'string' ? body.slotTime : undefined,
    documentType: typeof body.documentType === 'string' ? body.documentType : undefined,
    barCouncilId: typeof body.barCouncilId === 'string' ? body.barCouncilId : undefined,
    sessionTitle: typeof body.sessionTitle === 'string' ? body.sessionTitle : undefined,
    customNote: typeof body.customNote === 'string' ? body.customNote : undefined,
  };

  const dispatchCloudNotification = Boolean(body.dispatchCloudNotification);
  const recordAudit = Boolean(body.recordAudit);

  const cfg = getServerWhatsAppConfig();
  const formattedMessage = buildWhatsAppMessage(context, payload);
  const waUrl = buildWhatsAppDeepLink(context, payload, cfg.e164);

  const caller = await verifyFirebaseBearerToken(req);
  if ((dispatchCloudNotification || recordAudit) && (!caller || !caller.emailVerified)) {
    return NextResponse.json(
      { error: 'Unauthorized: Verified Firebase Bearer token required for server dispatch/audit.' },
      { status: 401 }
    );
  }

  let deliveryMode: 'cloud_api_sent' | 'cloud_api_failed' | 'wa_me_handoff' = 'wa_me_handoff';
  let cloudDispatchStatus = 'Direct wa.me interactive handoff prepared.';

  if (dispatchCloudNotification && isCloudApiConfigured()) {
    try {
      const token = process.env.WHATSAPP_CLOUD_ACCESS_TOKEN!.trim();
      const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID!.trim();
      const graphRes = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: cfg.e164,
            type: 'text',
            text: { body: formattedMessage },
          }),
          cache: 'no-store',
        }
      );

      if (graphRes.ok) {
        deliveryMode = 'cloud_api_sent';
        cloudDispatchStatus = `Dispatched via WhatsApp Business Cloud API to ${cfg.display}.`;
      } else {
        deliveryMode = 'cloud_api_failed';
        cloudDispatchStatus = `Cloud API HTTP ${graphRes.status}; fallback wa.me link returned.`;
      }
    } catch {
      deliveryMode = 'cloud_api_failed';
      cloudDispatchStatus = 'Cloud API transport error; fallback wa.me link returned.';
    }
  } else if (dispatchCloudNotification) {
    cloudDispatchStatus =
      'WHATSAPP_CLOUD_ACCESS_TOKEN / WHATSAPP_PHONE_NUMBER_ID not set; returning verified wa.me deep-link handoff.';
  }

  let auditLogId: string | undefined;
  if (recordAudit && caller && caller.emailVerified) {
    const logId = generateCaseRef('AUT');
    const logRes = await firestoreRestCommitCreateWithServerTime(
      caller.idToken,
      `automationLogs/${logId}`,
      {
        logId,
        ruleName: 'WhatsApp 24x7 Desk Escalation',
        triggerEvent: `WHATSAPP_${context.toUpperCase()}`,
        targetCollection: payload.caseRef ? 'emergencyCases' : 'whatsappDesk',
        targetDocId: sanitizeString(payload.caseRef || cfg.e164, 128),
        status: deliveryMode === 'cloud_api_sent' ? 'SENT_CLOUD_API' : 'HANDOFF_PREPARED',
        summary: sanitizeString(
          `WhatsApp (${cfg.display}) escalation (${context}): ${cloudDispatchStatus}`,
          FIELD_LIMITS.LOG_NOTE_MAX
        ),
        triggeredByUid: caller.uid,
      },
      ['createdAt']
    );
    if (logRes.ok) {
      auditLogId = logId;
    }
  }

  return NextResponse.json({
    ok: true,
    targetNumber: cfg.display,
    e164: cfg.e164,
    context,
    deliveryMode,
    cloudDispatchStatus,
    formattedMessage,
    waUrl,
    ...(auditLogId ? { auditLogId } : {}),
  });
}

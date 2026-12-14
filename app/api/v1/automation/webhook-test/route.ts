import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getStore, persistStore } from '@/lib/app-store';
import {
  validateSafeHttpsWebhookUrl,
  verifySessionBearerToken,
} from '@/lib/server-auth';
import { generateCaseRef, sanitizeString } from '@/lib/validation';

const EPHEMERAL_WEBHOOK_SECRET =
  process.env.WEBHOOK_SIGNING_SECRET || crypto.randomBytes(32).toString('hex');

export async function POST(req: NextRequest) {
  const caller = await verifySessionBearerToken(req);
  if (!caller || !caller.emailVerified) {
    return NextResponse.json(
      { error: 'Unauthorized: Verified session Bearer token required.' },
      { status: 401 }
    );
  }

  if (caller.role !== 'admin') {
    return NextResponse.json(
      { error: 'Forbidden: Operations Administrator privileges required.' },
      { status: 403 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const targetUrl = typeof body.targetUrl === 'string' ? body.targetUrl.trim() : '';
  const eventType =
    typeof body.eventType === 'string' && body.eventType.trim()
      ? body.eventType.trim().slice(0, 80)
      : 'EMERGENCY_CASE_UPDATED';
  const dryRun = body.dryRun !== false;

  const urlCheck = validateSafeHttpsWebhookUrl(targetUrl);
  if (!urlCheck.valid || !urlCheck.parsed) {
    return NextResponse.json(
      { error: urlCheck.reason || 'Webhook target URL rejected by security policy.' },
      { status: 400 }
    );
  }

  const eventPayload = {
    id: generateCaseRef('WHK'),
    event: eventType,
    platform: 'LEGAL SHIELD',
    emittedAt: new Date().toISOString(),
    sampleCase: {
      caseRef: 'LS-EMG-SAMPLE',
      status: 'ADVOCATE ASSIGNED',
      urgencyTier: 'CRITICAL_SLA_15M',
    },
  };

  const payloadString = JSON.stringify(eventPayload);
  const signature = crypto
    .createHmac('sha256', EPHEMERAL_WEBHOOK_SECRET)
    .update(payloadString)
    .digest('hex');

  let deliveryStatus = 'SIMULATED_DRY_RUN';
  let httpStatus: number | null = null;

  if (!dryRun) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(urlCheck.parsed.toString(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-LegalShield-Event': eventType,
          'X-LegalShield-Signature': `sha256=${signature}`,
        },
        body: payloadString,
        redirect: 'error',
        signal: controller.signal,
      });
      clearTimeout(timeout);
      httpStatus = res.status;
      deliveryStatus = res.ok ? `DELIVERED_HTTP_${res.status}` : `REMOTE_HTTP_${res.status}`;
    } catch {
      deliveryStatus = 'NETWORK_TIMEOUT_OR_BLOCKED';
    }
  }

  const store = getStore();
  const webhookId = typeof body.webhookId === 'string' ? body.webhookId.trim() : '';
  const signaturePreview = `sha256=${signature.slice(0, 18)}...`;
  const now = new Date().toISOString();

  if (webhookId && store.apiWebhooks[webhookId]) {
    store.apiWebhooks[webhookId].lastStatus = sanitizeString(
      `${deliveryStatus} (${signaturePreview})`,
      80
    );
    store.apiWebhooks[webhookId].updatedBy = caller.uid;
    store.apiWebhooks[webhookId].updatedAt = now;
  }

  const logId = generateCaseRef('AUT');
  store.automationLogs[logId] = {
    id: logId,
    logId,
    ruleName: 'HMAC-Signed Webhook Dispatch on Case Progression',
    triggerEvent: 'WEBHOOK_STATUS_DISPATCH',
    targetCollection: 'apiWebhooks',
    targetDocId: urlCheck.parsed.hostname.slice(0, 120),
    status: deliveryStatus.startsWith('DELIVERED') || dryRun ? 'EXECUTED' : 'FAILED',
    summary: sanitizeString(
      `Webhook ${dryRun ? 'dry-run signed' : 'dispatched'} (${eventType}) to ${urlCheck.parsed.hostname} -> ${deliveryStatus}.`,
      600
    ),
    triggeredByUid: caller.uid,
    createdAt: now,
  };
  persistStore();

  return NextResponse.json({
    ok: true,
    dryRun,
    deliveryStatus,
    httpStatus,
    targetHost: urlCheck.parsed.hostname,
    signaturePreview,
    payload: eventPayload,
  });
}

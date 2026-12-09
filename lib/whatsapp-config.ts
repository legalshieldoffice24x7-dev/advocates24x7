import { sanitizeString } from '@/lib/validation';

export type WhatsAppContext =
  | 'general'
  | 'emergency'
  | 'police'
  | 'nri'
  | 'consult'
  | 'documentation'
  | 'advocate_enrol'
  | 'academy'
  | 'operations';

export interface WhatsAppLinkPayload {
  caseRef?: string;
  issueType?: string;
  applicantName?: string;
  city?: string;
  state?: string;
  policeStation?: string;
  preferredLanguage?: string;
  advocateName?: string;
  slotDate?: string;
  slotTime?: string;
  documentType?: string;
  barCouncilId?: string;
  sessionTitle?: string;
  customNote?: string;
}

const DEFAULT_WHATSAPP_RAW = '7982090367';

export function normalizeIndianWhatsAppNumber(input?: string): {
  raw10: string;
  e164: string;
  display: string;
} {
  const digits = (input || DEFAULT_WHATSAPP_RAW).replace(/\D/g, '');
  const raw10 = digits.length >= 10 ? digits.slice(-10) : DEFAULT_WHATSAPP_RAW;
  const e164 = digits.length === 12 && digits.startsWith('91') ? digits : `91${raw10}`;
  const display = `+91 ${raw10.slice(0, 5)} ${raw10.slice(5)}`;
  return { raw10, e164, display };
}

export const WHATSAPP_CONFIG = normalizeIndianWhatsAppNumber(
  process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || DEFAULT_WHATSAPP_RAW
);

export const LEGAL_SHIELD_WHATSAPP_RAW = WHATSAPP_CONFIG.raw10;
export const LEGAL_SHIELD_WHATSAPP_E164 = WHATSAPP_CONFIG.e164;
export const LEGAL_SHIELD_WHATSAPP_DISPLAY = WHATSAPP_CONFIG.display;
export const LEGAL_SHIELD_TEL_LINK = `tel:+${WHATSAPP_CONFIG.e164}`;

export function buildWhatsAppMessage(
  context: WhatsAppContext,
  payload: WhatsAppLinkPayload = {}
): string {
  const ref = payload.caseRef ? sanitizeString(payload.caseRef, 48) : '';
  const name = payload.applicantName ? sanitizeString(payload.applicantName, 120) : '';
  const city = payload.city ? sanitizeString(payload.city, 80) : '';
  const state = payload.state ? sanitizeString(payload.state, 80) : '';
  const ps = payload.policeStation ? sanitizeString(payload.policeStation, 120) : '';
  const lang = payload.preferredLanguage ? sanitizeString(payload.preferredLanguage, 40) : '';
  const issue = payload.issueType ? sanitizeString(payload.issueType, 120) : '';
  const note = payload.customNote ? sanitizeString(payload.customNote, 300) : '';

  switch (context) {
    case 'emergency': {
      const parts = [
        'LEGAL SHIELD 24x7 URGENT LEGAL ASSISTANCE',
        ref ? `Case Ref: ${ref}` : null,
        issue ? `Issue: ${issue}` : null,
        name ? `Name: ${name}` : null,
        city || state ? `Location: ${[city, state].filter(Boolean).join(', ')}` : null,
        ps ? `Police Station: ${ps}` : null,
        lang ? `Language: ${lang}` : null,
        note ? `Brief: ${note}` : null,
        'Please connect me with an available Bar Council verified advocate for urgent guidance.',
      ];
      return parts.filter(Boolean).join('\n');
    }
    case 'police':
      return [
        'LEGAL SHIELD 24x7 POLICE STATION LEGAL HELP',
        issue ? `Matter: ${issue}` : 'Matter: FIR / BNSS Notice / Arrest / Bail Guidance',
        city ? `City/PS: ${city}` : null,
        note ? `Details: ${note}` : null,
        'Requesting urgent consultation with an available Criminal Law advocate.',
      ]
        .filter(Boolean)
        .join('\n');
    case 'nri':
      return [
        'LEGAL SHIELD GLOBAL NRI LEGAL DESK',
        issue ? `Service Area: ${issue}` : 'Service Area: NRI Property / POA / Succession / LOC / Matrimonial',
        note ? `Query: ${note}` : null,
        'Hello, I am an NRI/OCI seeking cross-border Indian legal assistance.',
      ]
        .filter(Boolean)
        .join('\n');
    case 'consult':
      return [
        'LEGAL SHIELD CONSULTATION DESK',
        ref ? `Booking Ref: ${ref}` : null,
        payload.advocateName ? `Advocate: ${sanitizeString(payload.advocateName, 120)}` : null,
        payload.slotDate || payload.slotTime
          ? `Slot: ${[payload.slotDate, payload.slotTime].filter(Boolean).join(' ')}`
          : null,
        'Hello, I would like assistance regarding my legal consultation appointment.',
      ]
        .filter(Boolean)
        .join('\n');
    case 'documentation':
      return [
        'LEGAL SHIELD DOCUMENTATION & DRAFTING DESK',
        ref ? `Draft Ref: ${ref}` : null,
        payload.documentType ? `Document: ${sanitizeString(payload.documentType, 100)}` : null,
        'Hello, I would like advocate-reviewed legal drafting assistance.',
      ]
        .filter(Boolean)
        .join('\n');
    case 'advocate_enrol':
      return [
        'LEGAL SHIELD ADVOCATE ENROLMENT & BAR VERIFICATION DESK',
        ref ? `Enrolment Ref: ${ref}` : null,
        payload.barCouncilId ? `Bar Council ID: ${sanitizeString(payload.barCouncilId, 64)}` : null,
        name ? `Advocate: ${name}` : null,
        'Hello, I am enquiring regarding my State Bar Council verification status.',
      ]
        .filter(Boolean)
        .join('\n');
    case 'academy':
      return [
        'LEGAL SHIELD ADVOCATES ACADEMY',
        payload.sessionTitle ? `Session: ${sanitizeString(payload.sessionTitle, 140)}` : null,
        payload.barCouncilId ? `Bar ID: ${sanitizeString(payload.barCouncilId, 64)}` : null,
        'Hello, I have an Advocate query regarding practical Online/Offline Academy sessions.',
      ]
        .filter(Boolean)
        .join('\n');
    case 'operations':
      return [
        'LEGAL SHIELD 24x7 OPERATIONS DISPATCH ESCALATION',
        ref ? `Case Ref: ${ref}` : null,
        issue ? `Issue: ${issue}` : null,
        name ? `Applicant: ${name}` : null,
        city || state ? `Jurisdiction: ${[city, state].filter(Boolean).join(', ')}` : null,
        ps ? `Police Station: ${ps}` : null,
        note ? `Ops Note: ${note}` : null,
      ]
        .filter(Boolean)
        .join('\n');
    case 'general':
    default:
      return 'Hello LEGAL SHIELD 24x7 Desk, I need legal assistance and advocate guidance.';
  }
}

export function buildWhatsAppDeepLink(
  context: WhatsAppContext,
  payload: WhatsAppLinkPayload = {},
  overrideE164?: string
): string {
  const e164 = overrideE164 || LEGAL_SHIELD_WHATSAPP_E164;
  const text = buildWhatsAppMessage(context, payload);
  return `https://wa.me/${e164}?text=${encodeURIComponent(text)}`;
}

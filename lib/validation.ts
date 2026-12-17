// Shared field limits, roles, and validation helpers for LEGAL SHIELD

export const VALID_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;

export type UserRole = 'client' | 'advocate' | 'coordinator' | 'admin';

export const USER_ROLES: { value: UserRole; label: string; description: string }[] = [
  {
    value: 'client',
    label: 'Client',
    description: 'Submit emergency requests, book consultations, order legal drafts, and use Legal Shield AI.',
  },
  {
    value: 'advocate',
    label: 'Verified Advocate',
    description: 'Access Advocate Workspace, manage duty status, handle assigned emergency callbacks & drafts.',
  },
  {
    value: 'coordinator',
    label: 'Operations Coordinator',
    description: 'Triage incoming emergency queues, run automated dispatch matching, and coordinate client callbacks.',
  },
  {
    value: 'admin',
    label: 'Super Administrator',
    description: 'Full platform control: RBAC user roles, Bar Council approvals, automation rules, and webhooks.',
  },
];

export const FIELD_LIMITS = {
  ID_MAX: 128,
  CASE_REF_MIN: 6,
  CASE_REF_MAX: 48,
  NAME_MAX: 120,
  EMAIL_MAX: 160,
  PHONE_MAX: 20,
  CITY_MAX: 80,
  STATE_MAX: 80,
  LANGUAGE_MAX: 40,
  POLICE_STATION_MAX: 160,
  EMERGENCY_NATURE_MAX: 160,
  DESCRIPTION_MIN: 10,
  DESCRIPTION_MAX: 2000,
  LOCATION_SUMMARY_MAX: 120,
  LEGAL_PROBLEM_MAX: 240,
  PRACTICE_AREA_MAX: 80,
  SLOT_MAX: 32,
  NOTES_MAX: 1000,
  DOC_TYPE_MAX: 100,
  DOC_TITLE_MAX: 160,
  PARTY_DETAILS_MAX: 600,
  FILE_LIST_MAX: 10,
  FILE_NAME_MAX: 160,
  MESSAGE_BODY_MAX: 1500,
  LOG_NOTE_MAX: 600,
  AI_QUERY_MAX: 1500,
  AI_SUMMARY_MAX: 2500,
  BAR_ID_MAX: 64,
  BAR_COUNCIL_MAX: 120,
  COURTS_MAX: 400,
  POLICE_AREAS_MAX: 400,
  OFFICE_ADDRESS_MAX: 240,
  VERIFICATION_NOTES_MAX: 600,
  RULE_NAME_MAX: 140,
  RULE_ACTION_MAX: 320,
  WEBHOOK_URL_MAX: 320,
  SESSION_TITLE_MAX: 160,
  SESSION_CATEGORY_MAX: 80,
  SESSION_HOST_MAX: 120,
  ACADEMY_CURRICULUM_MAX: 2000,
} as const;

export function sanitizeString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

// 32-character unambiguous alphabet (omits look-alike 0, O, 1, I, L) for verbal/WhatsApp readability.
// Length is an exact power of 2 (32 = 2^5) so bitwise masking (& 31) introduces zero modulo bias.
const READABLE_CASE_REF_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

/**
 * Generates a human-readable, cryptographically random reference ID:
 *   LS-<PREFIX>-<YYMMDD>-<8-CHAR-CRYPTO-SUFFIX>
 *
 * Uses Web Crypto API (`globalThis.crypto.getRandomValues`) so the helper runs
 * identically inside Next.js Client Components and Node.js API Route Handlers.
 * Callers persisting to MongoDB should still pair this with a unique index check.
 */
export function generateCaseRef(
  prefix: 'EMG' | 'CON' | 'DOC' | 'AI' | 'ADV' | 'AUT' | 'WHK' | 'SES' | 'ACD',
  suffixLength = 8
): string {
  const now = new Date();
  const datePart = `${now.getFullYear().toString().slice(-2)}${String(
    now.getMonth() + 1
  ).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;

  const randomBytes = new Uint8Array(suffixLength);
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(randomBytes);
  } else {
    // Fallback only if executed in a legacy runtime lacking Web Crypto
    for (let i = 0; i < suffixLength; i++) {
      randomBytes[i] = Math.floor(Math.random() * 256);
    }
  }

  let randomPart = '';
  for (let i = 0; i < suffixLength; i++) {
    // Masking with 31 (0x1F) maps 0..255 uniformly onto 0..31 without modulo bias
    randomPart += READABLE_CASE_REF_ALPHABET[randomBytes[i] & 31];
  }

  return `LS-${prefix}-${datePart}-${randomPart}`;
}

export function isValidIndianMobile(mobile: string): boolean {
  const digits = mobile.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 13;
}

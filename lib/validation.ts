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

export function generateCaseRef(
  prefix: 'EMG' | 'CON' | 'DOC' | 'AI' | 'ADV' | 'AUT' | 'WHK' | 'SES' | 'ACD'
): string {
  const now = new Date();
  const datePart = `${now.getFullYear().toString().slice(-2)}${String(
    now.getMonth() + 1
  ).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const randomPart = Math.random().toString(36).substring(2, 7).toUpperCase();
  return `LS-${prefix}-${datePart}-${randomPart}`;
}

export function isValidIndianMobile(mobile: string): boolean {
  const digits = mobile.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 13;
}

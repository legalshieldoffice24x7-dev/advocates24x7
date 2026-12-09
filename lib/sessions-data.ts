export type EventSessionStatus = 'UPCOMING' | 'LIVE NOW' | 'COMPLETED' | 'CANCELLED';

export type EventSessionCategory =
  | 'Portal Onboarding Orientation'
  | 'Criminal & Bail Briefing'
  | 'Legal Awareness Clinic'
  | 'Advocate Panel Orientation'
  | 'Documentation & Property Workshop';

export type PortalIntent =
  | 'Client Portal'
  | 'Advocate Workspace'
  | 'Operations Control Room';

export type CheckInStatus = 'REGISTERED' | 'CHECKED_IN' | 'ATTENDED' | 'SKIPPED';

export interface EventSessionItem {
  sessionId: string;
  title: string;
  category: EventSessionCategory;
  description: string;
  hostName: string;
  city: string;
  mode: 'Online Live Session' | 'Hybrid Legal Clinic' | 'In-Person Legal Camp';
  scheduledDate: string;
  scheduledTime: string;
  durationMinutes: number;
  capacity: number;
  status: EventSessionStatus;
}

export const BUILTIN_EVENT_SESSION_IDS = [
  'ses_citizen_onboarding',
  'ses_police_rights_bnss',
  'ses_advocate_orientation',
  'ses_property_rera_clinic',
] as const;

export const EVENT_SESSION_CATEGORIES: EventSessionCategory[] = [
  'Portal Onboarding Orientation',
  'Criminal & Bail Briefing',
  'Legal Awareness Clinic',
  'Advocate Panel Orientation',
  'Documentation & Property Workshop',
];

export const DEFAULT_EVENT_SESSIONS: EventSessionItem[] = [
  {
    sessionId: 'ses_citizen_onboarding',
    title: 'Legal Shield Citizen Portal & Case Confidentiality Orientation',
    category: 'Portal Onboarding Orientation',
    description:
      'Live walkthrough before portal setup covering confidential case IDs, Bar Council compliant consultation booking, document drafting stages, and 24×7 urgent triage.',
    hostName: 'Adv. Meera Krishnan Nair',
    city: 'New Delhi (Online Pan-India)',
    mode: 'Online Live Session',
    scheduledDate: 'Daily Live Session',
    scheduledTime: '07:00 PM IST',
    durationMinutes: 30,
    capacity: 250,
    status: 'LIVE NOW',
  },
  {
    sessionId: 'ses_police_rights_bnss',
    title: 'BNSS 2023 Police Notice, Arrest Rights & Bail Legal Clinic',
    category: 'Criminal & Bail Briefing',
    description:
      'Essential legal awareness briefing on BNSS Section 35(3) notices, rights of arrested persons, Magistrate production timelines, and urgent bail preparation.',
    hostName: 'Adv. Vikramaditya Singh Chauhan',
    city: 'Lucknow & NCR Hybrid',
    mode: 'Hybrid Legal Clinic',
    scheduledDate: 'Today',
    scheduledTime: '08:30 PM IST',
    durationMinutes: 45,
    capacity: 150,
    status: 'UPCOMING',
  },
  {
    sessionId: 'ses_advocate_orientation',
    title: 'Enrolled Advocate Onboarding & 24×7 Duty Roster Compliance Session',
    category: 'Advocate Panel Orientation',
    description:
      'Mandatory Bar Council of India Rules & operational protocol session for advocates joining the Legal Shield network, covering location consent and SLA callbacks.',
    hostName: 'Adv. Rajeshwar Prasad Sharma',
    city: 'Mumbai (Online Pan-India)',
    mode: 'Online Live Session',
    scheduledDate: 'Tomorrow',
    scheduledTime: '11:00 AM IST',
    durationMinutes: 40,
    capacity: 100,
    status: 'UPCOMING',
  },
  {
    sessionId: 'ses_property_rera_clinic',
    title: 'Property Title Due Diligence, RERA & Legal Notice Workshop',
    category: 'Documentation & Property Workshop',
    description:
      'Practical guidance on checking encumbrance certificates, builder-buyer delay notices, Section 138 cheque matters, and advocate-reviewed document drafting.',
    hostName: 'Adv. Srinivas Rao Reddy',
    city: 'Hyderabad (Online Pan-India)',
    mode: 'Online Live Session',
    scheduledDate: 'Tomorrow',
    scheduledTime: '05:30 PM IST',
    durationMinutes: 45,
    capacity: 200,
    status: 'UPCOMING',
  },
];

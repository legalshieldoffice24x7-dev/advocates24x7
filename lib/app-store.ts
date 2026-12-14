import fs from 'node:fs';
import path from 'node:path';
import { ADVOCATES, AdvocateEnrolmentStatus } from '@/lib/advocates-data';
import {
  DEFAULT_AUTOMATION_RULES,
  DefaultAutomationRuleSeed,
} from '@/lib/automation-engine';
import {
  AcademyEnrollmentStatus,
  AcademySessionItem,
  DEFAULT_ACADEMY_SESSIONS,
} from '@/lib/academy-data';
import { EmergencyIssueType, EmergencyStatus } from '@/lib/legal-data';
import {
  CheckInStatus,
  DEFAULT_EVENT_SESSIONS,
  EventSessionItem,
  PortalIntent,
} from '@/lib/sessions-data';
import { UserRole } from '@/lib/validation';

export const ADMIN_OPERATIONS_EMAIL = 'legalshieldoffice24x7@gmail.com';

export interface StoredUser {
  uid: string;
  displayName: string;
  email: string;
  passwordHash: string;
  preferredLanguage: string;
  role: UserRole;
  linkedAdvocateId: string;
  barCouncilId: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoredActivityLog {
  id: string;
  authorId: string;
  actorRole: 'client' | 'advocate' | 'operations';
  status: string;
  note: string;
  createdAt: string;
}

export interface StoredCaseMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: 'client' | 'advocate' | 'operations';
  body: string;
  createdAt: string;
}

export interface StoredEmergencyCase {
  id: string;
  caseRef: string;
  userId: string;
  issueType: EmergencyIssueType | string;
  applicantName: string;
  mobile: string;
  city: string;
  state: string;
  policeStation: string;
  natureOfEmergency: string;
  description: string;
  preferredLanguage: string;
  locationConsent: boolean;
  locationSummary: string;
  status: EmergencyStatus;
  assignedAdvocateId: string;
  assignedAdvocateName: string;
  callbackRequested: boolean;
  estimatedResponseWindow: string;
  activityLogs: StoredActivityLog[];
  messages: StoredCaseMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface StoredConsultation {
  id: string;
  caseRef: string;
  userId: string;
  advocateId: string;
  advocateName: string;
  legalProblem: string;
  city: string;
  practiceArea: string;
  preferredLanguage: string;
  consultationMode: string;
  slotDate: string;
  slotTime: string;
  feeAmount: number;
  status: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoredDocumentRequest {
  id: string;
  caseRef: string;
  userId: string;
  documentType: string;
  title: string;
  partyDetails: string;
  summary: string;
  supportingFileNames: string[];
  status: string;
  assignedAdvocateId: string;
  assignedAdvocateName: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoredAiEnquiry {
  id: string;
  caseEnquiryId: string;
  userId: string;
  userQuery: string;
  legalCategory: string;
  urgency: string;
  summary: string;
  createdAt: string;
}

export interface StoredAdvocateEnrolment {
  id: string;
  enrolmentRef: string;
  userId: string;
  fullName: string;
  email: string;
  mobile: string;
  barCouncilId: string;
  stateBarCouncil: string;
  enrolmentYear: number;
  practiceAreas: string[];
  languages: string[];
  courtsOfPractice: string;
  policeStationAreas: string;
  state: string;
  district: string;
  city: string;
  officeAddress: string;
  consultationModes: string[];
  consultationFeeInr: number;
  availableForEmergency24x7: boolean;
  locationConsent: boolean;
  supportingDocuments: string[];
  barRulesAccepted: boolean;
  status: AdvocateEnrolmentStatus;
  verificationNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoredAdvocateStatus {
  advocateId: string;
  availableNow: boolean;
  locationConsent: boolean;
  serviceAreaNote: string;
  updatedAt: string;
}

export interface StoredEventSession extends EventSessionItem {
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoredSessionRegistration {
  id: string;
  registrationRef: string;
  sessionId: string;
  sessionTitle: string;
  userId: string;
  attendeeName: string;
  attendeeEmail: string;
  attendeeRole: UserRole;
  attendanceMode: 'Online' | 'In-Person';
  portalIntent: PortalIntent;
  checkInStatus: CheckInStatus;
  createdAt: string;
  updatedAt: string;
}

export interface StoredAcademySession extends AcademySessionItem {
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoredAcademyEnrollment {
  id: string;
  enrollmentRef: string;
  sessionId: string;
  sessionTitle: string;
  userId: string;
  advocateName: string;
  advocateEmail: string;
  barCouncilId: string;
  stateBarCouncil: string;
  practiceCity: string;
  attendanceMode: 'Online Live' | 'Offline Classroom';
  status: AcademyEnrollmentStatus;
  createdAt: string;
  updatedAt: string;
}

export interface StoredAutomationRule extends DefaultAutomationRuleSeed {
  id: string;
  executionCount: number;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoredAutomationLog {
  id: string;
  logId: string;
  ruleName: string;
  triggerEvent: string;
  targetCollection: string;
  targetDocId: string;
  status: string;
  summary: string;
  triggeredByUid: string;
  createdAt: string;
}

export interface StoredWebhook {
  id: string;
  webhookId: string;
  name: string;
  targetUrl: string;
  events: string[];
  enabled: boolean;
  lastStatus: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface LegalShieldStore {
  adminPasswordHash: string | null;
  users: Record<string, StoredUser>;
  emergencyCases: Record<string, StoredEmergencyCase>;
  consultations: Record<string, StoredConsultation>;
  documentRequests: Record<string, StoredDocumentRequest>;
  aiEnquiries: Record<string, StoredAiEnquiry>;
  advocateEnrolments: Record<string, StoredAdvocateEnrolment>;
  advocateStatuses: Record<string, StoredAdvocateStatus>;
  eventSessions: Record<string, StoredEventSession>;
  sessionRegistrations: Record<string, StoredSessionRegistration>;
  academySessions: Record<string, StoredAcademySession>;
  academyEnrollments: Record<string, StoredAcademyEnrollment>;
  automationRules: Record<string, StoredAutomationRule>;
  automationLogs: Record<string, StoredAutomationLog>;
  apiWebhooks: Record<string, StoredWebhook>;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'legal-shield-store.json');

function createInitialStore(): LegalShieldStore {
  const now = new Date().toISOString();

  const advocateStatuses: Record<string, StoredAdvocateStatus> = {};
  for (const adv of ADVOCATES) {
    advocateStatuses[adv.id] = {
      advocateId: adv.id,
      availableNow: adv.availableNow,
      locationConsent: adv.locationConsent,
      serviceAreaNote: `${adv.city} — ${adv.officeLocation}`,
      updatedAt: now,
    };
  }

  const eventSessions: Record<string, StoredEventSession> = {};
  for (const ses of DEFAULT_EVENT_SESSIONS) {
    eventSessions[ses.sessionId] = {
      ...ses,
      createdAt: now,
      updatedAt: now,
    };
  }

  const academySessions: Record<string, StoredAcademySession> = {};
  for (const ac of DEFAULT_ACADEMY_SESSIONS) {
    academySessions[ac.sessionId] = {
      ...ac,
      createdAt: now,
      updatedAt: now,
    };
  }

  const automationRules: Record<string, StoredAutomationRule> = {};
  for (const rule of DEFAULT_AUTOMATION_RULES) {
    automationRules[rule.ruleId] = {
      ...rule,
      id: rule.ruleId,
      executionCount: 0,
      updatedBy: 'system',
      createdAt: now,
      updatedAt: now,
    };
  }

  return {
    adminPasswordHash: null,
    users: {},
    emergencyCases: {},
    consultations: {},
    documentRequests: {},
    aiEnquiries: {},
    advocateEnrolments: {},
    advocateStatuses,
    eventSessions,
    sessionRegistrations: {},
    academySessions,
    academyEnrollments: {},
    automationRules,
    automationLogs: {},
    apiWebhooks: {},
  };
}

declare global {
  var __legalShieldStore: LegalShieldStore | undefined;
}

function loadStoreFromDisk(): LegalShieldStore {
  const seed = createInitialStore();
  try {
    if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
      return seed;
    }
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<LegalShieldStore>;
      return {
        ...seed,
        ...parsed,
        advocateStatuses: { ...seed.advocateStatuses, ...(parsed.advocateStatuses || {}) },
        eventSessions: { ...seed.eventSessions, ...(parsed.eventSessions || {}) },
        academySessions: { ...seed.academySessions, ...(parsed.academySessions || {}) },
        automationRules: { ...seed.automationRules, ...(parsed.automationRules || {}) },
      };
    }
  } catch {
    // Fall back gracefully to seeded store if disk state is unreadable
  }
  return seed;
}

export function getStore(): LegalShieldStore {
  if (!globalThis.__legalShieldStore) {
    globalThis.__legalShieldStore = loadStoreFromDisk();
  }
  return globalThis.__legalShieldStore;
}

export function persistStore(): void {
  const store = getStore();
  try {
    if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) return;
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
  } catch {
    // Keep operating cleanly from in-memory store in read-only environments
  }
}

export function findUserByEmail(email: string): StoredUser | undefined {
  const normalized = email.trim().toLowerCase();
  const store = getStore();
  return Object.values(store.users).find(
    (u) => u.email.trim().toLowerCase() === normalized
  );
}

export function sortDescByCreatedAt<T extends { createdAt: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

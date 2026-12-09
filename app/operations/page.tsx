'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ShieldAlert,
  LogIn,
  CheckCircle2,
  UserCheck,
  MapPin,
  Send,
  Zap,
  Users,
  Webhook,
  FileText,
  Scale,
  CalendarClock,
  GraduationCap,
  MessageCircle,
} from 'lucide-react';
import { buildWhatsAppDeepLink } from '@/lib/whatsapp-config';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  ADMIN_OPERATIONS_EMAIL,
  OperationType,
  db,
  handleFirestoreError,
} from '@/lib/firebase';
import { useFirebase } from '@/components/FirebaseProvider';
import { RolePortalNav } from '@/components/RolePortalNav';
import { EMERGENCY_STATUSES, EmergencyStatus } from '@/lib/legal-data';
import {
  ADVOCATES,
  ADVOCATE_ENROLMENT_STATUSES,
  AdvocateEnrolmentStatus,
} from '@/lib/advocates-data';
import {
  DEFAULT_AUTOMATION_RULES,
  computeAutomatedDispatch,
} from '@/lib/automation-engine';
import {
  FIELD_LIMITS,
  USER_ROLES,
  UserRole,
  generateCaseRef,
  sanitizeString,
} from '@/lib/validation';
import {
  CheckInStatus,
  DEFAULT_EVENT_SESSIONS,
  EVENT_SESSION_CATEGORIES,
  EventSessionCategory,
  EventSessionItem,
  EventSessionStatus,
  PortalIntent,
} from '@/lib/sessions-data';
import {
  ACADEMY_FACULTY_TIERS,
  ACADEMY_FORMATS,
  AcademyEnrollmentStatus,
  AcademyFacultyTier,
  AcademySessionFormat,
  AcademySessionItem,
  AcademySessionStatus,
  DEFAULT_ACADEMY_SESSIONS,
} from '@/lib/academy-data';

interface OpsAdvocateEnrolment {
  id: string;
  userId: string;
  enrolmentRef: string;
  fullName: string;
  barCouncilId: string;
  stateBarCouncil: string;
  city: string;
  state: string;
  practiceAreas: string[];
  availableForEmergency24x7: boolean;
  status: AdvocateEnrolmentStatus;
  verificationNotes: string;
}

interface OpsEmergencyCase {
  id: string;
  caseRef: string;
  issueType: string;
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
  estimatedResponseWindow: string;
  callbackRequested: boolean;
}

interface OpsConsultation {
  id: string;
  caseRef: string;
  advocateName: string;
  legalProblem: string;
  city: string;
  consultationMode: string;
  slotDate: string;
  slotTime: string;
  feeAmount: number;
  status: string;
}

interface OpsDocRequest {
  id: string;
  caseRef: string;
  documentType: string;
  title: string;
  partyDetails: string;
  status: string;
  assignedAdvocateId: string;
  assignedAdvocateName: string;
}

interface OpsUserRow {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  linkedAdvocateId: string;
}

interface OpsAutomationRule {
  id: string;
  ruleId: string;
  name: string;
  triggerEvent: string;
  actionSummary: string;
  enabled: boolean;
  priorityOrder: number;
  executionCount: number;
}

interface OpsAutomationLog {
  id: string;
  logId: string;
  ruleName: string;
  triggerEvent: string;
  targetCollection: string;
  targetDocId: string;
  status: string;
  summary: string;
  createdLabel: string;
}

interface OpsWebhook {
  id: string;
  webhookId: string;
  name: string;
  targetUrl: string;
  events: string[];
  enabled: boolean;
  lastStatus: string;
}

interface OpsSessionRegistration {
  id: string;
  registrationRef: string;
  sessionId: string;
  sessionTitle: string;
  attendeeName: string;
  attendeeEmail: string;
  attendeeRole: UserRole;
  attendanceMode: 'Online' | 'In-Person';
  portalIntent: PortalIntent;
  checkInStatus: CheckInStatus;
}

interface OpsAcademyEnrollment {
  id: string;
  enrollmentRef: string;
  sessionId: string;
  sessionTitle: string;
  advocateName: string;
  advocateEmail: string;
  barCouncilId: string;
  stateBarCouncil: string;
  practiceCity: string;
  attendanceMode: 'Online Live' | 'Offline Classroom';
  status: AcademyEnrollmentStatus;
}

const DOC_STATUSES = [
  'SUBMITTED',
  'UNDER REVIEW',
  'CLARIFICATION NEEDED',
  'DRAFT IN PROGRESS',
  'ADVOCATE APPROVED',
  'DELIVERED',
];

export default function OperationsControlRoomPage() {
  const { user, authReady, isAdmin, isCoordinator, signInWithGoogle, getIdToken } =
    useFirebase();

  const [activeTab, setActiveTab] = useState<
    'emergency' | 'orders' | 'advocates' | 'sessions' | 'academy' | 'rbac' | 'automation'
  >('emergency');

  const [queueFilter, setQueueFilter] = useState<
    'ALL' | 'OPEN' | 'POLICE' | 'ARREST' | 'BAIL'
  >('ALL');
  const [cases, setCases] = useState<OpsEmergencyCase[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [advocateOverrides, setAdvocateOverrides] = useState<
    Record<string, { availableNow: boolean; locationConsent: boolean }>
  >({});
  const [enrolments, setEnrolments] = useState<OpsAdvocateEnrolment[]>([]);
  const [consultations, setConsultations] = useState<OpsConsultation[]>([]);
  const [docRequests, setDocRequests] = useState<OpsDocRequest[]>([]);
  const [usersList, setUsersList] = useState<OpsUserRow[]>([]);
  const [automationRules, setAutomationRules] = useState<OpsAutomationRule[]>([]);
  const [automationLogs, setAutomationLogs] = useState<OpsAutomationLog[]>([]);
  const [webhooks, setWebhooks] = useState<OpsWebhook[]>([]);

  const [assignAdvocateId, setAssignAdvocateId] = useState(ADVOCATES[0].id);
  const [newStatus, setNewStatus] = useState<EmergencyStatus>('ADVOCATE SEARCHING');
  const [responseWindow, setResponseWindow] = useState('15–20 minutes callback');
  const [opsNote, setOpsNote] = useState('');
  const [updating, setUpdating] = useState(false);
  const [opsMessageText, setOpsMessageText] = useState('');
  const [automationFeedback, setAutomationFeedback] = useState<string | null>(null);

  // Webhook creation state
  const [whName, setWhName] = useState('');
  const [whUrl, setWhUrl] = useState('');
  const [whStatusMsg, setWhStatusMsg] = useState<string | null>(null);

  // Role editor per user
  const [roleDrafts, setRoleDrafts] = useState<
    Record<string, { role: UserRole; linkedAdvocateId: string }>
  >({});

  // Event sessions & pre-portal check-ins
  const [eventSessions, setEventSessions] = useState<EventSessionItem[]>([]);
  const [sessionRegistrations, setSessionRegistrations] = useState<OpsSessionRegistration[]>([]);
  const [sesTitle, setSesTitle] = useState('');
  const [sesCategory, setSesCategory] = useState<EventSessionCategory>(
    EVENT_SESSION_CATEGORIES[0]
  );
  const [sesHostName, setSesHostName] = useState('Adv. Meera Krishnan Nair');
  const [sesCity, setSesCity] = useState('New Delhi (Online Pan-India)');
  const [sesMode, setSesMode] = useState<EventSessionItem['mode']>('Online Live Session');
  const [sesDate, setSesDate] = useState('Today');
  const [sesTime, setSesTime] = useState('07:30 PM IST');
  const [sesDescription, setSesDescription] = useState('');
  const [sesStatusMsg, setSesStatusMsg] = useState<string | null>(null);

  // Advocates Academy sessions & enrollments
  const [academySessions, setAcademySessions] = useState<AcademySessionItem[]>([]);
  const [academyEnrollments, setAcademyEnrollments] = useState<OpsAcademyEnrollment[]>([]);
  const [acadTitle, setAcadTitle] = useState('');
  const [acadFacultyName, setAcadFacultyName] = useState('Justice (Retd.) Arvind Kumar Sinha');
  const [acadFacultyTitle, setAcadFacultyTitle] = useState(
    'Former District & Sessions Judge (Ex-Judicial Officer)'
  );
  const [acadFacultyTier, setAcadFacultyTier] = useState<AcademyFacultyTier>(
    ACADEMY_FACULTY_TIERS[0]
  );
  const [acadPracticeFocus, setAcadPracticeFocus] = useState('Criminal & Civil Trial Advocacy');
  const [acadFormat, setAcadFormat] = useState<AcademySessionFormat>('Online Live');
  const [acadCityVenue, setAcadCityVenue] = useState('Pan-India Encrypted Live Advocacy Lab');
  const [acadDate, setAcadDate] = useState('Saturday');
  const [acadTime, setAcadTime] = useState('11:00 AM IST');
  const [acadCurriculumNotes, setAcadCurriculumNotes] = useState('');
  const [acadStatusMsg, setAcadStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady || !user || !isCoordinator) return;

    const unsubCases = onSnapshot(
      query(collection(db, 'emergencyCases'), orderBy('createdAt', 'desc'), limit(50)),
      (snap) => {
        const rows: OpsEmergencyCase[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            caseRef: data.caseRef,
            issueType: data.issueType,
            applicantName: data.applicantName,
            mobile: data.mobile,
            city: data.city,
            state: data.state,
            policeStation: data.policeStation || '',
            natureOfEmergency: data.natureOfEmergency,
            description: data.description,
            preferredLanguage: data.preferredLanguage,
            locationConsent: Boolean(data.locationConsent),
            locationSummary: data.locationSummary || '',
            status: data.status as EmergencyStatus,
            assignedAdvocateId: data.assignedAdvocateId || '',
            assignedAdvocateName: data.assignedAdvocateName || '',
            estimatedResponseWindow: data.estimatedResponseWindow || '',
            callbackRequested: Boolean(data.callbackRequested),
          };
        });
        setCases(rows);
        if (rows.length > 0 && !selectedCaseId) {
          setSelectedCaseId(rows[0].id);
          setNewStatus(rows[0].status);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'emergencyCases')
    );

    const unsubAdv = onSnapshot(
      query(collection(db, 'advocateStatuses'), limit(30)),
      (snap) => {
        const map: Record<string, { availableNow: boolean; locationConsent: boolean }> = {};
        snap.docs.forEach((d) => {
          const data = d.data();
          map[d.id] = {
            availableNow: Boolean(data.availableNow),
            locationConsent: Boolean(data.locationConsent),
          };
        });
        setAdvocateOverrides(map);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'advocateStatuses')
    );

    const unsubEnrol = onSnapshot(
      query(collection(db, 'advocateEnrolments'), orderBy('createdAt', 'desc'), limit(30)),
      (snap) => {
        setEnrolments(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              userId: data.userId,
              enrolmentRef: data.enrolmentRef,
              fullName: data.fullName,
              barCouncilId: data.barCouncilId,
              stateBarCouncil: data.stateBarCouncil,
              city: data.city,
              state: data.state,
              practiceAreas: Array.isArray(data.practiceAreas) ? data.practiceAreas : [],
              availableForEmergency24x7: Boolean(data.availableForEmergency24x7),
              status: data.status as AdvocateEnrolmentStatus,
              verificationNotes: data.verificationNotes || '',
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'advocateEnrolments')
    );

    const unsubCons = onSnapshot(
      query(collection(db, 'consultations'), orderBy('createdAt', 'desc'), limit(30)),
      (snap) => {
        setConsultations(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              caseRef: data.caseRef,
              advocateName: data.advocateName,
              legalProblem: data.legalProblem,
              city: data.city,
              consultationMode: data.consultationMode,
              slotDate: data.slotDate,
              slotTime: data.slotTime,
              feeAmount: Number(data.feeAmount || 0),
              status: data.status,
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'consultations')
    );

    const unsubDocs = onSnapshot(
      query(collection(db, 'documentRequests'), orderBy('createdAt', 'desc'), limit(30)),
      (snap) => {
        setDocRequests(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              caseRef: data.caseRef,
              documentType: data.documentType,
              title: data.title,
              partyDetails: data.partyDetails,
              status: data.status,
              assignedAdvocateId: data.assignedAdvocateId || '',
              assignedAdvocateName: data.assignedAdvocateName || '',
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'documentRequests')
    );

    const unsubRules = onSnapshot(
      query(collection(db, 'automationRules'), orderBy('priorityOrder', 'asc'), limit(20)),
      (snap) => {
        setAutomationRules(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ruleId: data.ruleId,
              name: data.name,
              triggerEvent: data.triggerEvent,
              actionSummary: data.actionSummary,
              enabled: Boolean(data.enabled),
              priorityOrder: Number(data.priorityOrder || 1),
              executionCount: Number(data.executionCount || 0),
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'automationRules')
    );

    const unsubLogs = onSnapshot(
      query(collection(db, 'automationLogs'), orderBy('createdAt', 'desc'), limit(30)),
      (snap) => {
        setAutomationLogs(
          snap.docs.map((d) => {
            const data = d.data();
            const ts = data.createdAt?.toDate ? data.createdAt.toDate() : new Date();
            return {
              id: d.id,
              logId: data.logId,
              ruleName: data.ruleName,
              triggerEvent: data.triggerEvent,
              targetCollection: data.targetCollection,
              targetDocId: data.targetDocId,
              status: data.status,
              summary: data.summary,
              createdLabel: ts.toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
              }),
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'automationLogs')
    );

    let unsubUsers = () => {};
    let unsubWebhooks = () => {};

    if (isAdmin) {
      unsubUsers = onSnapshot(
        query(collection(db, 'users'), limit(50)),
        (snap) => {
          const rows: OpsUserRow[] = snap.docs.map((d) => {
            const data = d.data();
            return {
              uid: data.uid || d.id,
              displayName: data.displayName || 'User',
              email: data.email || '',
              role: (data.role as UserRole) || 'client',
              linkedAdvocateId: data.linkedAdvocateId || ADVOCATES[0].id,
            };
          });
          setUsersList(rows);
          setRoleDrafts((prev) => {
            const next = { ...prev };
            rows.forEach((r) => {
              if (!next[r.uid]) {
                next[r.uid] = {
                  role: r.role,
                  linkedAdvocateId: r.linkedAdvocateId || ADVOCATES[0].id,
                };
              }
            });
            return next;
          });
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'users')
      );

      unsubWebhooks = onSnapshot(
        query(collection(db, 'apiWebhooks'), limit(20)),
        (snap) => {
          setWebhooks(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                webhookId: data.webhookId,
                name: data.name,
                targetUrl: data.targetUrl,
                events: Array.isArray(data.events) ? data.events : [],
                enabled: Boolean(data.enabled),
                lastStatus: data.lastStatus || 'Idle',
              };
            })
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'apiWebhooks')
      );
    }

    const unsubSessions = onSnapshot(
      query(collection(db, 'eventSessions'), limit(30)),
      (snap) => {
        setEventSessions(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              sessionId: String(data.sessionId || d.id),
              title: String(data.title || 'Legal Shield Session'),
              category: data.category as EventSessionCategory,
              description: String(data.description || ''),
              hostName: String(data.hostName || ''),
              city: String(data.city || ''),
              mode: (data.mode as EventSessionItem['mode']) || 'Online Live Session',
              scheduledDate: String(data.scheduledDate || ''),
              scheduledTime: String(data.scheduledTime || ''),
              durationMinutes: Number(data.durationMinutes || 30),
              capacity: Number(data.capacity || 150),
              status: (data.status as EventSessionStatus) || 'UPCOMING',
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'eventSessions')
    );

    const unsubSessionRegs = onSnapshot(
      query(collection(db, 'sessionRegistrations'), orderBy('createdAt', 'desc'), limit(40)),
      (snap) => {
        setSessionRegistrations(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              registrationRef: String(data.registrationRef || d.id),
              sessionId: String(data.sessionId || ''),
              sessionTitle: String(data.sessionTitle || ''),
              attendeeName: String(data.attendeeName || ''),
              attendeeEmail: String(data.attendeeEmail || ''),
              attendeeRole: (data.attendeeRole as UserRole) || 'client',
              attendanceMode:
                data.attendanceMode === 'In-Person' ? ('In-Person' as const) : ('Online' as const),
              portalIntent: (data.portalIntent as PortalIntent) || 'Client Portal',
              checkInStatus: (data.checkInStatus as CheckInStatus) || 'REGISTERED',
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'sessionRegistrations')
    );

    const unsubAcademySessions = onSnapshot(
      query(collection(db, 'academySessions'), limit(30)),
      (snap) => {
        setAcademySessions(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              sessionId: String(data.sessionId || d.id),
              title: String(data.title || 'Advocates Academy Session'),
              facultyName: String(data.facultyName || ''),
              facultyTitle: String(data.facultyTitle || ''),
              facultyTier:
                (data.facultyTier as AcademyFacultyTier) || 'Ex-Judicial Officer',
              practiceFocus: String(data.practiceFocus || ''),
              format: (data.format as AcademySessionFormat) || 'Online Live',
              cityVenue: String(data.cityVenue || ''),
              scheduledDate: String(data.scheduledDate || ''),
              scheduledTime: String(data.scheduledTime || ''),
              durationMinutes: Number(data.durationMinutes || 90),
              seatCapacity: Number(data.seatCapacity || 100),
              curriculumNotes: String(data.curriculumNotes || ''),
              status: (data.status as AcademySessionStatus) || 'OPEN',
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'academySessions')
    );

    const unsubAcademyEnrollments = onSnapshot(
      query(collection(db, 'academyEnrollments'), orderBy('createdAt', 'desc'), limit(40)),
      (snap) => {
        setAcademyEnrollments(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              enrollmentRef: String(data.enrollmentRef || d.id),
              sessionId: String(data.sessionId || ''),
              sessionTitle: String(data.sessionTitle || ''),
              advocateName: String(data.advocateName || ''),
              advocateEmail: String(data.advocateEmail || ''),
              barCouncilId: String(data.barCouncilId || ''),
              stateBarCouncil: String(data.stateBarCouncil || ''),
              practiceCity: String(data.practiceCity || ''),
              attendanceMode:
                data.attendanceMode === 'Offline Classroom'
                  ? ('Offline Classroom' as const)
                  : ('Online Live' as const),
              status: (data.status as AcademyEnrollmentStatus) || 'ENROLLED',
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'academyEnrollments')
    );

    return () => {
      unsubCases();
      unsubAdv();
      unsubEnrol();
      unsubCons();
      unsubDocs();
      unsubRules();
      unsubLogs();
      unsubUsers();
      unsubWebhooks();
      unsubSessions();
      unsubSessionRegs();
      unsubAcademySessions();
      unsubAcademyEnrollments();
    };
  }, [authReady, user, isCoordinator, isAdmin, selectedCaseId]);

  const filteredCases = useMemo(() => {
    return cases.filter((c) => {
      if (queueFilter === 'OPEN') return c.status === 'REQUEST RECEIVED';
      if (queueFilter === 'POLICE') {
        return c.issueType.includes('Police') || c.issueType.includes('FIR');
      }
      if (queueFilter === 'ARREST') return c.issueType.includes('Arrest');
      if (queueFilter === 'BAIL') return c.issueType.includes('Bail');
      return true;
    });
  }, [cases, queueFilter]);

  const selectedCase = useMemo(
    () => cases.find((c) => c.id === selectedCaseId) || null,
    [cases, selectedCaseId]
  );

  const recordAutomationAudit = async (params: {
    ruleName: string;
    triggerEvent: string;
    targetCollection: string;
    targetDocId: string;
    summary: string;
  }) => {
    if (!user) return;
    const logId = generateCaseRef('AUT');
    await setDoc(doc(db, 'automationLogs', logId), {
      logId,
      ruleName: sanitizeString(params.ruleName, FIELD_LIMITS.RULE_NAME_MAX),
      triggerEvent: sanitizeString(params.triggerEvent, 80),
      targetCollection: sanitizeString(params.targetCollection, 64),
      targetDocId: sanitizeString(params.targetDocId, 128),
      status: 'EXECUTED',
      summary: sanitizeString(params.summary, FIELD_LIMITS.LOG_NOTE_MAX),
      triggeredByUid: user.uid,
      createdAt: serverTimestamp(),
    });
  };

  const handleAutoDispatchSingle = async (targetCase: OpsEmergencyCase) => {
    if (!user) return;
    setUpdating(true);
    setAutomationFeedback(null);
    try {
      const rec = computeAutomatedDispatch({
        issueType: targetCase.issueType,
        city: targetCase.city,
        state: targetCase.state,
        preferredLanguage: targetCase.preferredLanguage,
        liveOverrides: advocateOverrides,
      });

      await updateDoc(doc(db, 'emergencyCases', targetCase.id), {
        status: rec.suggestedStatus,
        assignedAdvocateId: rec.recommendedAdvocate.id,
        assignedAdvocateName: rec.recommendedAdvocate.fullName,
        estimatedResponseWindow: rec.estimatedResponseWindow,
        updatedAt: serverTimestamp(),
      });

      await addDoc(collection(db, 'emergencyCases', targetCase.id, 'activityLogs'), {
        authorId: user.uid,
        actorRole: 'operations',
        status: rec.suggestedStatus,
        note: sanitizeString(
          `Automated Dispatch assigned ${rec.recommendedAdvocate.fullName} (Score ${rec.matchScore}/100 · ${rec.matchReasons.join(', ')}).`,
          FIELD_LIMITS.LOG_NOTE_MAX
        ),
        createdAt: serverTimestamp(),
      });

      await recordAutomationAudit({
        ruleName: 'Auto-Match Duty Advocate on Emergency Intake',
        triggerEvent: 'EMERGENCY_CASE_CREATED',
        targetCollection: 'emergencyCases',
        targetDocId: targetCase.caseRef,
        summary: `Assigned ${rec.recommendedAdvocate.fullName} (${rec.matchScore}/100) with SLA ${rec.estimatedResponseWindow}.`,
      });

      setAutomationFeedback(
        `Auto-dispatched ${targetCase.caseRef} to ${rec.recommendedAdvocate.fullName} (${rec.matchScore}/100 match).`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `emergencyCases/${targetCase.id}`);
    } finally {
      setUpdating(false);
    }
  };

  const handleAutoDispatchBatch = async () => {
    const openCases = cases.filter((c) => c.status === 'REQUEST RECEIVED');
    if (openCases.length === 0) {
      setAutomationFeedback('All emergency cases already have active triage or assignments.');
      return;
    }
    setUpdating(true);
    for (const c of openCases.slice(0, 10)) {
      await handleAutoDispatchSingle(c);
    }
    setUpdating(false);
    setAutomationFeedback(`Auto-dispatch sweep completed for ${Math.min(openCases.length, 10)} open case(s).`);
  };

  const handleDispatchUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedCase) return;
    setUpdating(true);

    const chosenAdv = ADVOCATES.find((a) => a.id === assignAdvocateId);
    try {
      await updateDoc(doc(db, 'emergencyCases', selectedCase.id), {
        status: newStatus,
        assignedAdvocateId: chosenAdv ? chosenAdv.id : '',
        assignedAdvocateName: chosenAdv ? chosenAdv.fullName : '',
        estimatedResponseWindow: sanitizeString(responseWindow, 80),
        updatedAt: serverTimestamp(),
      });

      await addDoc(collection(db, 'emergencyCases', selectedCase.id, 'activityLogs'), {
        authorId: user.uid,
        actorRole: 'operations',
        status: newStatus,
        note: sanitizeString(
          opsNote.trim() ||
            `Operations updated status to ${newStatus}${
              chosenAdv ? ` and assigned ${chosenAdv.fullName}` : ''
            }.`,
          FIELD_LIMITS.LOG_NOTE_MAX
        ),
        createdAt: serverTimestamp(),
      });
      setOpsNote('');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `emergencyCases/${selectedCase.id}`);
    } finally {
      setUpdating(false);
    }
  };

  const handleSendOpsMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedCase || !opsMessageText.trim()) return;
    try {
      await addDoc(collection(db, 'emergencyCases', selectedCase.id, 'messages'), {
        senderId: user.uid,
        senderName: 'LEGAL SHIELD 24×7 Control Room',
        senderRole: 'operations',
        body: sanitizeString(opsMessageText, FIELD_LIMITS.MESSAGE_BODY_MAX),
        createdAt: serverTimestamp(),
      });
      setOpsMessageText('');
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.WRITE,
        `emergencyCases/${selectedCase.id}/messages`
      );
    }
  };

  const toggleAdvocateDuty = async (
    advId: string,
    currentAvailable: boolean,
    currentConsent: boolean
  ) => {
    if (!isCoordinator) return;
    try {
      await setDoc(doc(db, 'advocateStatuses', advId), {
        advocateId: advId,
        availableNow: !currentAvailable,
        locationConsent: currentConsent,
        serviceAreaNote: 'Updated by 24×7 Operations Control Room',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `advocateStatuses/${advId}`);
    }
  };

  const handleEnrolmentStatusUpdate = async (
    enrolment: OpsAdvocateEnrolment,
    status: AdvocateEnrolmentStatus
  ) => {
    if (!isAdmin || !user) return;
    try {
      await updateDoc(doc(db, 'advocateEnrolments', enrolment.id), {
        status,
        verificationNotes: sanitizeString(
          `Reviewed by Operations Admin (${status})`,
          FIELD_LIMITS.VERIFICATION_NOTES_MAX
        ),
        updatedAt: serverTimestamp(),
      });

      if (status === 'APPROVED & ACTIVE') {
        const advocateProfileId = ADVOCATES[0].id;
        await setDoc(doc(db, 'verifiedAdvocates', enrolment.userId), {
          uid: enrolment.userId,
          advocateId: advocateProfileId,
          barCouncilId: sanitizeString(enrolment.barCouncilId, FIELD_LIMITS.BAR_ID_MAX),
          fullName: sanitizeString(enrolment.fullName, FIELD_LIMITS.NAME_MAX),
          verifiedBy: user.uid,
          createdAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'users', enrolment.userId), {
          role: 'advocate',
          linkedAdvocateId: advocateProfileId,
          barCouncilId: sanitizeString(enrolment.barCouncilId, FIELD_LIMITS.BAR_ID_MAX),
          updatedAt: serverTimestamp(),
        });
        await recordAutomationAudit({
          ruleName: 'Bar Council Approval -> Advocate RBAC Role Sync',
          triggerEvent: 'ADVOCATE_ENROLMENT_APPROVED',
          targetCollection: 'verifiedAdvocates',
          targetDocId: enrolment.userId,
          summary: `Auto-provisioned advocate RBAC role for ${enrolment.fullName} (${enrolment.barCouncilId}) upon verification approval.`,
        });
      }
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `advocateEnrolments/${enrolment.id}`
      );
    }
  };

  const handleAssignUserRole = async (targetUser: OpsUserRow) => {
    if (!isAdmin || !user) return;
    const draft = roleDrafts[targetUser.uid];
    if (!draft) return;

    try {
      await updateDoc(doc(db, 'users', targetUser.uid), {
        role: draft.role,
        linkedAdvocateId: draft.role === 'advocate' ? draft.linkedAdvocateId : '',
        updatedAt: serverTimestamp(),
      });

      if (draft.role === 'admin') {
        await setDoc(doc(db, 'admins', targetUser.uid), {
          uid: targetUser.uid,
          email: sanitizeString(targetUser.email, FIELD_LIMITS.EMAIL_MAX),
          displayName: sanitizeString(targetUser.displayName, FIELD_LIMITS.NAME_MAX),
          assignedBy: user.uid,
          createdAt: serverTimestamp(),
        });
      } else if (
        targetUser.email.toLowerCase() !== ADMIN_OPERATIONS_EMAIL.toLowerCase()
      ) {
        await deleteDoc(doc(db, 'admins', targetUser.uid));
      }

      if (draft.role === 'coordinator') {
        await setDoc(doc(db, 'coordinators', targetUser.uid), {
          uid: targetUser.uid,
          email: sanitizeString(targetUser.email, FIELD_LIMITS.EMAIL_MAX),
          displayName: sanitizeString(targetUser.displayName, FIELD_LIMITS.NAME_MAX),
          assignedBy: user.uid,
          createdAt: serverTimestamp(),
        });
      } else {
        await deleteDoc(doc(db, 'coordinators', targetUser.uid));
      }

      if (draft.role === 'advocate') {
        const chosenAdv =
          ADVOCATES.find((a) => a.id === draft.linkedAdvocateId) || ADVOCATES[0];
        await setDoc(doc(db, 'verifiedAdvocates', targetUser.uid), {
          uid: targetUser.uid,
          advocateId: chosenAdv.id,
          barCouncilId: chosenAdv.barCouncilId,
          fullName: sanitizeString(targetUser.displayName, FIELD_LIMITS.NAME_MAX),
          verifiedBy: user.uid,
          createdAt: serverTimestamp(),
        });
      } else {
        await deleteDoc(doc(db, 'verifiedAdvocates', targetUser.uid));
      }

      await recordAutomationAudit({
        ruleName: 'RBAC Role Assignment Update',
        triggerEvent: 'ADVOCATE_ENROLMENT_APPROVED',
        targetCollection: 'users',
        targetDocId: targetUser.uid,
        summary: `Admin assigned role "${draft.role}" to ${targetUser.email}.`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${targetUser.uid}`);
    }
  };

  const handleAssignDocReviewer = async (docId: string, advocateId: string, status: string) => {
    const adv = ADVOCATES.find((a) => a.id === advocateId);
    try {
      await updateDoc(doc(db, 'documentRequests', docId), {
        status,
        assignedAdvocateId: adv ? adv.id : '',
        assignedAdvocateName: adv ? adv.fullName : '',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `documentRequests/${docId}`);
    }
  };

  const handleSeedAutomationRules = async () => {
    if (!isAdmin || !user) return;
    try {
      for (const rule of DEFAULT_AUTOMATION_RULES) {
        await setDoc(doc(db, 'automationRules', rule.ruleId), {
          ...rule,
          executionCount: 0,
          updatedBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setAutomationFeedback('Default automation rules provisioned to Firestore.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'automationRules');
    }
  };

  const handleToggleRule = async (rule: OpsAutomationRule) => {
    if (!isAdmin || !user) return;
    try {
      await updateDoc(doc(db, 'automationRules', rule.id), {
        enabled: !rule.enabled,
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `automationRules/${rule.id}`);
    }
  };

  const handleCreateWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !user) return;
    setWhStatusMsg(null);
    if (!whUrl.trim().startsWith('https://')) {
      setWhStatusMsg('Webhook URL must use HTTPS.');
      return;
    }
    const webhookId = generateCaseRef('WHK');
    try {
      await setDoc(doc(db, 'apiWebhooks', webhookId), {
        webhookId,
        name: sanitizeString(whName, FIELD_LIMITS.NAME_MAX),
        targetUrl: sanitizeString(whUrl, FIELD_LIMITS.WEBHOOK_URL_MAX),
        events: ['EMERGENCY_CASE_CREATED', 'ADVOCATE_ASSIGNED'],
        enabled: true,
        lastStatus: 'Registered',
        updatedBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setWhName('');
      setWhUrl('');
      setWhStatusMsg(`Webhook ${webhookId} registered securely.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `apiWebhooks/${webhookId}`);
    }
  };

  const handleTestWebhook = async (wh: OpsWebhook) => {
    setWhStatusMsg(null);
    const token = await getIdToken();
    if (!token) return;
    const res = await fetch('/api/v1/automation/webhook-test', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        targetUrl: wh.targetUrl,
        eventType: wh.events[0] || 'EMERGENCY_CASE_UPDATED',
        dryRun: true,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setWhStatusMsg(data.error || 'Webhook test rejected.');
      return;
    }
    await updateDoc(doc(db, 'apiWebhooks', wh.id), {
      lastStatus: sanitizeString(`${data.deliveryStatus} (${data.signaturePreview})`, 80),
      updatedBy: user!.uid,
      updatedAt: serverTimestamp(),
    });
    setWhStatusMsg(`Signed dry-run verified for ${wh.name}: ${data.deliveryStatus}`);
  };

  const handleSeedEventSessions = async () => {
    if (!isCoordinator || !user) return;
    setSesStatusMsg(null);
    try {
      for (const s of DEFAULT_EVENT_SESSIONS) {
        await setDoc(doc(db, 'eventSessions', s.sessionId), {
          ...s,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setSesStatusMsg('Default Pre-Portal Event Sessions provisioned to Firestore.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'eventSessions');
    }
  };

  const handleCreateEventSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isCoordinator || !user) return;
    setSesStatusMsg(null);
    const sessionId = `ses_${Date.now().toString(36)}`;
    try {
      await setDoc(doc(db, 'eventSessions', sessionId), {
        sessionId,
        title: sanitizeString(sesTitle, FIELD_LIMITS.SESSION_TITLE_MAX),
        category: sesCategory,
        description: sanitizeString(sesDescription, FIELD_LIMITS.DESCRIPTION_MAX),
        hostName: sanitizeString(sesHostName, FIELD_LIMITS.SESSION_HOST_MAX),
        city: sanitizeString(sesCity, FIELD_LIMITS.CITY_MAX),
        mode: sesMode,
        scheduledDate: sanitizeString(sesDate, 40),
        scheduledTime: sanitizeString(sesTime, 32),
        durationMinutes: 45,
        capacity: 150,
        status: 'UPCOMING',
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSesTitle('');
      setSesDescription('');
      setSesStatusMsg(`Event Session ${sessionId} published.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `eventSessions/${sessionId}`);
    }
  };

  const handleUpdateSessionStatus = async (
    sessionId: string,
    status: EventSessionStatus
  ) => {
    if (!isCoordinator) return;
    try {
      await updateDoc(doc(db, 'eventSessions', sessionId), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `eventSessions/${sessionId}`);
    }
  };

  const handleUpdateRegistrationStatus = async (
    regId: string,
    checkInStatus: CheckInStatus
  ) => {
    if (!isCoordinator) return;
    try {
      await updateDoc(doc(db, 'sessionRegistrations', regId), {
        checkInStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `sessionRegistrations/${regId}`);
    }
  };

  const handleSeedAcademySessions = async () => {
    if (!isCoordinator || !user) return;
    setAcadStatusMsg(null);
    try {
      for (const s of DEFAULT_ACADEMY_SESSIONS) {
        await setDoc(doc(db, 'academySessions', s.sessionId), {
          ...s,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setAcadStatusMsg('Default Advocates Academy Sessions provisioned to Firestore.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'academySessions');
    }
  };

  const handleCreateAcademySession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isCoordinator || !user) return;
    setAcadStatusMsg(null);
    const sessionId = `acad_${Date.now().toString(36)}`;
    try {
      await setDoc(doc(db, 'academySessions', sessionId), {
        sessionId,
        title: sanitizeString(acadTitle, FIELD_LIMITS.SESSION_TITLE_MAX),
        facultyName: sanitizeString(acadFacultyName, FIELD_LIMITS.NAME_MAX),
        facultyTitle: sanitizeString(acadFacultyTitle, 160),
        facultyTier: acadFacultyTier,
        practiceFocus: sanitizeString(acadPracticeFocus, FIELD_LIMITS.PRACTICE_AREA_MAX),
        format: acadFormat,
        cityVenue: sanitizeString(acadCityVenue, 160),
        scheduledDate: sanitizeString(acadDate, 40),
        scheduledTime: sanitizeString(acadTime, 32),
        durationMinutes: 90,
        seatCapacity: 100,
        curriculumNotes: sanitizeString(
          acadCurriculumNotes,
          FIELD_LIMITS.ACADEMY_CURRICULUM_MAX
        ),
        status: 'OPEN',
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setAcadTitle('');
      setAcadCurriculumNotes('');
      setAcadStatusMsg(`Advocates Academy Session ${sessionId} published.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `academySessions/${sessionId}`);
    }
  };

  const handleUpdateAcademySessionStatus = async (
    sessionId: string,
    status: AcademySessionStatus
  ) => {
    if (!isCoordinator) return;
    try {
      await updateDoc(doc(db, 'academySessions', sessionId), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `academySessions/${sessionId}`);
    }
  };

  const handleUpdateAcademyEnrollmentStatus = async (
    enrollmentId: string,
    status: AcademyEnrollmentStatus
  ) => {
    if (!isCoordinator) return;
    try {
      await updateDoc(doc(db, 'academyEnrollments', enrollmentId), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `academyEnrollments/${enrollmentId}`);
    }
  };

  if (!authReady) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-sm text-slate-600">
        Loading 24×7 Operations Control Room...
      </div>
    );
  }

  if (!user || !isCoordinator) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <RolePortalNav />
        <div className="max-w-3xl p-8 rounded-xl bg-white border border-slate-200 space-y-5">
          <div className="flex items-center gap-3 text-slate-950">
            <ShieldAlert className="w-6 h-6 text-red-700 shrink-0" />
            <h1 className="text-2xl font-bold">
              LEGAL SHIELD 24×7 Admin & Operations Control Room
            </h1>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            This secure operations console governs emergency dispatch, automated triage rules,
            Bar Council credential approvals, document workflows, and role-based access control
            (RBAC). Access requires Operations Coordinator or Administrator authorization (
            {ADMIN_OPERATIONS_EMAIL}).
          </p>
          {user && !isCoordinator && (
            <p className="text-xs text-red-700 font-medium">
              Signed in as {user.email}. This account currently holds standard client access.
            </p>
          )}
          <button
            type="button"
            onClick={signInWithGoogle}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg"
          >
            <LogIn className="w-4 h-4" />
            Sign in with Operations Account
          </button>
        </div>
      </div>
    );
  }

  const openCount = cases.filter((c) => c.status === 'REQUEST RECEIVED').length;
  const arrestCount = cases.filter((c) => c.issueType.includes('Arrest')).length;
  const pendingEnrolments = enrolments.filter(
    (e) => e.status === 'PENDING VERIFICATION' || e.status === 'BAR COUNCIL VERIFYING'
  ).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <RolePortalNav />

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-semibold text-red-700">
            {isAdmin ? 'Super Administrator' : 'Operations Coordinator'} · {user.email}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-950">
            LEGAL SHIELD 24×7 Operations Control Room
          </h1>
        </div>

        <button
          type="button"
          onClick={handleAutoDispatchBatch}
          disabled={updating}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-red-700 hover:bg-red-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
        >
          <Zap className="w-4 h-4" />
          Run Auto-Dispatch Sweep ({openCount} Open)
        </button>
      </div>

      {automationFeedback && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{automationFeedback}</span>
        </div>
      )}

      {/* Operations KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1">
          <p className="text-xs text-slate-500">Emergency Queue (Open)</p>
          <p className="text-2xl font-bold text-slate-950 tabular-nums">
            {cases.length} ({openCount} open)
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1">
          <p className="text-xs text-slate-500">Arrest & Detention Cases</p>
          <p className="text-2xl font-bold text-red-700 tabular-nums">{arrestCount}</p>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1">
          <p className="text-xs text-slate-500">Consultations & Draft Orders</p>
          <p className="text-2xl font-bold text-slate-950 tabular-nums">
            {consultations.length + docRequests.length}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1">
          <p className="text-xs text-slate-500">Pending Bar Verifications</p>
          <p className="text-2xl font-bold text-slate-950 tabular-nums">
            {pendingEnrolments}
          </p>
        </div>
      </div>

      {/* Operations Section Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'emergency', label: 'Emergency Triage & Dispatch' },
          { id: 'orders', label: 'Consultations & Drafting Admin' },
          { id: 'advocates', label: 'Duty Roster & Bar Approvals' },
          { id: 'sessions', label: 'Pre-Portal Event Sessions' },
          { id: 'academy', label: 'Advocates Academy' },
          ...(isAdmin ? [{ id: 'rbac', label: 'User Roles (RBAC)' }] : []),
          { id: 'automation', label: 'Automation Rules & Webhooks' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id as typeof activeTab)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: EMERGENCY TRIAGE */}
      {activeTab === 'emergency' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'ALL', label: 'All Emergency Requests' },
              { id: 'OPEN', label: 'Awaiting Dispatch' },
              { id: 'POLICE', label: 'Police Station & FIR' },
              { id: 'ARREST', label: 'Arrest-Related' },
              { id: 'BAIL', label: 'Bail Requests' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setQueueFilter(f.id as typeof queueFilter)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  queueFilter === f.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-3 max-h-[600px] overflow-y-auto pr-1">
              {filteredCases.length === 0 ? (
                <div className="p-6 rounded-xl bg-white border border-slate-200 text-sm text-slate-600">
                  No urgent requests in this queue currently.
                </div>
              ) : (
                filteredCases.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelectedCaseId(c.id);
                      setNewStatus(c.status);
                      if (c.assignedAdvocateId) setAssignAdvocateId(c.assignedAdvocateId);
                      if (c.estimatedResponseWindow)
                        setResponseWindow(c.estimatedResponseWindow);
                    }}
                    className={`w-full text-left p-4 rounded-xl border space-y-1.5 transition-colors ${
                      selectedCaseId === c.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-900 border-slate-200 hover:border-slate-400'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs opacity-80">
                      <span className="font-mono tabular-nums">{c.caseRef}</span>
                      <span>{c.status}</span>
                    </div>
                    <p className="text-sm font-bold">{c.issueType}</p>
                    <p className="text-xs opacity-85">
                      {c.applicantName} · {c.city}, {c.state} · {c.preferredLanguage}
                    </p>
                  </button>
                ))
              )}
            </div>

            <div className="lg:col-span-7">
              {selectedCase ? (
                <div className="p-6 rounded-xl bg-white border border-slate-200 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-200">
                    <div className="space-y-1">
                      <span className="font-mono text-xs font-bold text-slate-900">
                        {selectedCase.caseRef}
                      </span>
                      <h2 className="text-xl font-bold text-slate-950">
                        {selectedCase.issueType} — {selectedCase.applicantName}
                      </h2>
                      <p className="text-xs text-slate-600">
                        Mobile: <strong className="tabular-nums">{selectedCase.mobile}</strong> ·{' '}
                        {selectedCase.city}, {selectedCase.state}
                        {selectedCase.policeStation ? ` · PS: ${selectedCase.policeStation}` : ''}
                      </p>
                      {selectedCase.locationConsent && selectedCase.locationSummary && (
                        <p className="text-xs text-emerald-800 flex items-center gap-1 pt-1">
                          <MapPin className="w-3.5 h-3.5" />
                          {selectedCase.locationSummary}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <a
                        href={buildWhatsAppDeepLink('operations', {
                          caseRef: selectedCase.caseRef,
                          issueType: selectedCase.issueType,
                          applicantName: selectedCase.applicantName,
                          city: selectedCase.city,
                          state: selectedCase.state,
                          policeStation: selectedCase.policeStation,
                          customNote: selectedCase.natureOfEmergency,
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="WhatsApp Escalation"
                        title="WhatsApp Escalation"
                        className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        WhatsApp
                      </a>
                      <button
                        type="button"
                        onClick={() => handleAutoDispatchSingle(selectedCase)}
                        disabled={updating}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-red-700 hover:bg-red-800 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
                      >
                        <Zap className="w-3.5 h-3.5" />
                        1-Click Auto-Match
                      </button>
                    </div>
                  </div>

                  <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1 text-xs">
                    <p className="font-semibold text-slate-900">
                      {selectedCase.natureOfEmergency}
                    </p>
                    <p className="text-slate-700 leading-relaxed">
                      {selectedCase.description}
                    </p>
                  </div>

                  <form onSubmit={handleDispatchUpdate} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-800">
                          Update Case Status
                        </label>
                        <select
                          value={newStatus}
                          onChange={(e) => setNewStatus(e.target.value as EmergencyStatus)}
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                        >
                          {EMERGENCY_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-800">
                          Assign Available Advocate
                        </label>
                        <select
                          value={assignAdvocateId}
                          onChange={(e) => setAssignAdvocateId(e.target.value)}
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                        >
                          {ADVOCATES.map((adv) => (
                            <option key={adv.id} value={adv.id}>
                              {adv.fullName} ({adv.city})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-800">
                          Operational Callback Window
                        </label>
                        <input
                          type="text"
                          value={responseWindow}
                          onChange={(e) => setResponseWindow(e.target.value)}
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-800">
                          Activity Log Note
                        </label>
                        <input
                          type="text"
                          value={opsNote}
                          onChange={(e) => setOpsNote(e.target.value)}
                          placeholder="Summary of action taken..."
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={updating}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {updating ? 'Updating...' : 'Apply Status & Assignment'}
                    </button>
                  </form>

                  <form
                    onSubmit={handleSendOpsMessage}
                    className="pt-4 border-t border-slate-200 flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={opsMessageText}
                      onChange={(e) => setOpsMessageText(e.target.value)}
                      placeholder="Send message to client..."
                      className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                    <button
                      type="submit"
                      disabled={!opsMessageText.trim()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-red-700 text-white text-xs font-semibold rounded-lg"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Send
                    </button>
                  </form>
                </div>
              ) : (
                <div className="p-6 rounded-xl bg-white border border-slate-200 text-sm text-slate-600">
                  Select an emergency case from the queue to triage or dispatch.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CONSULTATIONS & DOCUMENT DRAFTING ORDERS */}
      {activeTab === 'orders' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-6 rounded-xl bg-white border border-slate-200 space-y-4">
            <h2 className="text-base font-bold text-slate-950 flex items-center gap-2">
              <FileText className="w-4 h-4 text-slate-700" />
              Document Drafting Review Routing
            </h2>
            {docRequests.length === 0 ? (
              <p className="text-xs text-slate-500">No document drafting requests yet.</p>
            ) : (
              <div className="space-y-3">
                {docRequests.map((d) => (
                  <div
                    key={d.id}
                    className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold text-slate-900">{d.caseRef}</span>
                      <span className="font-semibold text-slate-800">{d.status}</span>
                    </div>
                    <p className="font-bold text-slate-950">{d.title}</p>
                    <p className="text-slate-600">
                      {d.documentType} · {d.partyDetails}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      <select
                        value={d.assignedAdvocateId || ADVOCATES[0].id}
                        onChange={(e) =>
                          handleAssignDocReviewer(d.id, e.target.value, d.status)
                        }
                        className="px-2.5 py-1.5 border border-slate-300 rounded bg-white text-xs"
                      >
                        {ADVOCATES.map((adv) => (
                          <option key={adv.id} value={adv.id}>
                            {adv.fullName}
                          </option>
                        ))}
                      </select>
                      <select
                        value={d.status}
                        onChange={(e) =>
                          handleAssignDocReviewer(
                            d.id,
                            d.assignedAdvocateId || ADVOCATES[0].id,
                            e.target.value
                          )
                        }
                        className="px-2.5 py-1.5 border border-slate-300 rounded bg-white text-xs"
                      >
                        {DOC_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-6 rounded-xl bg-white border border-slate-200 space-y-4">
            <h2 className="text-base font-bold text-slate-950 flex items-center gap-2">
              <Scale className="w-4 h-4 text-slate-700" />
              Scheduled Consultations Oversight
            </h2>
            {consultations.length === 0 ? (
              <p className="text-xs text-slate-500">No consultations recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {consultations.map((c) => (
                  <div
                    key={c.id}
                    className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold text-slate-900">{c.caseRef}</span>
                      <span className="font-semibold text-slate-900">{c.status}</span>
                    </div>
                    <p className="font-bold text-slate-950">{c.advocateName}</p>
                    <p className="text-slate-600">{c.legalProblem}</p>
                    <p className="text-slate-500 tabular-nums">
                      {c.slotDate} {c.slotTime} · {c.consultationMode} · Rs {c.feeAmount}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: ADVOCATE DUTY ROSTER & BAR COUNCIL ENROLMENT VERIFICATION */}
      {activeTab === 'advocates' && (
        <div className="space-y-6">
          <div className="p-6 rounded-xl bg-white border border-slate-200 space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-950">
                Advocate Availability & Consent-Based Service Area Roster
              </h2>
              <p className="text-xs text-slate-600">
                Location and service-area status displayed only where advocate consent is active.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 pr-4 font-semibold">Advocate</th>
                    <th className="py-2.5 pr-4 font-semibold">Bar Council</th>
                    <th className="py-2.5 pr-4 font-semibold">Service Area (Consent)</th>
                    <th className="py-2.5 pr-4 font-semibold">Duty Status</th>
                    <th className="py-2.5 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ADVOCATES.map((adv) => {
                    const override = advocateOverrides[adv.id];
                    const isAvail = override ? override.availableNow : adv.availableNow;
                    const consent = override ? override.locationConsent : adv.locationConsent;
                    return (
                      <tr key={adv.id}>
                        <td className="py-3 pr-4 font-semibold text-slate-900">
                          {adv.fullName}
                        </td>
                        <td className="py-3 pr-4 font-mono text-slate-600">
                          {adv.barCouncilId}
                        </td>
                        <td className="py-3 pr-4 text-slate-600">
                          {consent
                            ? `${adv.city} (${adv.policeStationAreas.slice(0, 2).join(', ')})`
                            : `${adv.state} (Exact area hidden)`}
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              isAvail ? 'text-emerald-800' : 'text-slate-500'
                            }`}
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            {isAvail ? 'On Duty' : 'Scheduled Only'}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => toggleAdvocateDuty(adv.id, isAvail, consent)}
                            className="px-3 py-1 border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50 font-semibold"
                          >
                            {isAvail ? 'Mark Off-Duty' : 'Mark On-Duty'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="p-6 rounded-xl bg-white border border-slate-200 space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-950">
                Advocate Enrolment & Bar Council Verification Queue
              </h2>
              <p className="text-xs text-slate-600">
                Setting status to APPROVED & ACTIVE automatically provisions verified Advocate RBAC
                permissions for the applicant account.
              </p>
            </div>
            {enrolments.length === 0 ? (
              <p className="text-xs text-slate-500">
                No pending or submitted advocate enrolment applications currently.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2.5 pr-4 font-semibold">Reference</th>
                      <th className="py-2.5 pr-4 font-semibold">Advocate & Bar ID</th>
                      <th className="py-2.5 pr-4 font-semibold">Jurisdiction & Areas</th>
                      <th className="py-2.5 pr-4 font-semibold">Current Status</th>
                      <th className="py-2.5 font-semibold text-right">Verification Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {enrolments.map((enr) => (
                      <tr key={enr.id}>
                        <td className="py-3 pr-4 font-mono text-slate-900 tabular-nums">
                          {enr.enrolmentRef}
                        </td>
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-slate-900">{enr.fullName}</p>
                          <p className="text-slate-600 font-mono">
                            {enr.barCouncilId} · {enr.stateBarCouncil}
                          </p>
                        </td>
                        <td className="py-3 pr-4 text-slate-600">
                          <p>
                            {enr.city}, {enr.state}
                            {enr.availableForEmergency24x7 ? ' · 24×7 Opt-in' : ''}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {enr.practiceAreas.slice(0, 3).join(' · ')}
                          </p>
                        </td>
                        <td className="py-3 pr-4 font-semibold text-slate-900">{enr.status}</td>
                        <td className="py-3 text-right">
                          {isAdmin ? (
                            <select
                              aria-label={`Update verification status for ${enr.fullName}`}
                              value={enr.status}
                              onChange={(e) =>
                                handleEnrolmentStatusUpdate(
                                  enr,
                                  e.target.value as AdvocateEnrolmentStatus
                                )
                              }
                              className="px-2.5 py-1 border border-slate-300 rounded-md bg-white text-xs text-slate-800"
                            >
                              {ADVOCATE_ENROLMENT_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="text-slate-500">Admin approval required</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3B: PRE-PORTAL EVENT SESSIONS MANAGEMENT */}
      {activeTab === 'sessions' && (
        <div className="space-y-6">
          <div className="p-6 rounded-xl bg-white border border-slate-200 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-950 flex items-center gap-2">
                  <CalendarClock className="w-5 h-5 text-red-700" />
                  Pre-Portal Event Sessions &amp; Live Clinics
                </h2>
                <p className="text-xs text-slate-600">
                  Manage orientation briefings and legal clinics shown before Client and Advocate
                  portal setup.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSeedEventSessions}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg"
              >
                Provision Default Event Sessions
              </button>
            </div>

            <form
              onSubmit={handleCreateEventSession}
              className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
            >
              <p className="text-xs font-bold text-slate-950">Publish New Event Session</p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  minLength={3}
                  value={sesTitle}
                  onChange={(e) => setSesTitle(e.target.value)}
                  placeholder="Session title (e.g., Cyber Crime 1930 Clinic)"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
                <select
                  value={sesCategory}
                  onChange={(e) => setSesCategory(e.target.value as EventSessionCategory)}
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {EVENT_SESSION_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={sesMode}
                  onChange={(e) => setSesMode(e.target.value as EventSessionItem['mode'])}
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Online Live Session">Online Live Session</option>
                  <option value="Hybrid Legal Clinic">Hybrid Legal Clinic</option>
                  <option value="In-Person Legal Camp">In-Person Legal Camp</option>
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={sesHostName}
                  onChange={(e) => setSesHostName(e.target.value)}
                  placeholder="Host Advocate Name"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
                <input
                  type="text"
                  required
                  value={sesCity}
                  onChange={(e) => setSesCity(e.target.value)}
                  placeholder="City / Online Scope"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
                <input
                  type="text"
                  required
                  value={sesDate}
                  onChange={(e) => setSesDate(e.target.value)}
                  placeholder="Date (e.g., Today)"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
                <input
                  type="text"
                  required
                  value={sesTime}
                  onChange={(e) => setSesTime(e.target.value)}
                  placeholder="Time (e.g., 08:00 PM IST)"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  required
                  minLength={10}
                  value={sesDescription}
                  onChange={(e) => setSesDescription(e.target.value)}
                  placeholder="Brief agenda and Bar Council compliant educational scope..."
                  className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-red-700 hover:bg-red-800 text-white text-xs font-semibold rounded-lg shrink-0"
                >
                  Publish Session
                </button>
              </div>
              {sesStatusMsg && (
                <p className="text-xs text-emerald-800 font-medium">{sesStatusMsg}</p>
              )}
            </form>

            {eventSessions.length === 0 ? (
              <p className="text-xs text-slate-500">
                Built-in default sessions are active on /sessions. Click &ldquo;Provision Default
                Event Sessions&rdquo; to manage or toggle their statuses in Firestore.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {eventSessions.map((ses) => (
                  <div
                    key={ses.sessionId}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <p className="font-bold text-slate-950">{ses.title}</p>
                      <p className="text-slate-600">
                        {ses.category} · {ses.hostName} · {ses.scheduledDate} {ses.scheduledTime}
                      </p>
                    </div>
                    <select
                      aria-label={`Status for ${ses.title}`}
                      value={ses.status}
                      onChange={(e) =>
                        handleUpdateSessionStatus(
                          ses.sessionId,
                          e.target.value as EventSessionStatus
                        )
                      }
                      className="px-2.5 py-1.5 border border-slate-300 rounded-md bg-white text-xs font-semibold"
                    >
                      {(['LIVE NOW', 'UPCOMING', 'COMPLETED', 'CANCELLED'] as const).map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-6 rounded-xl bg-white border border-slate-200 space-y-4">
            <h2 className="text-base font-bold text-slate-950">
              Pre-Portal Attendee Registrations &amp; Check-Ins ({sessionRegistrations.length})
            </h2>
            {sessionRegistrations.length === 0 ? (
              <p className="text-xs text-slate-500">
                No pre-portal attendee check-ins recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2.5 pr-4 font-semibold">Ref</th>
                      <th className="py-2.5 pr-4 font-semibold">Attendee</th>
                      <th className="py-2.5 pr-4 font-semibold">Event Session</th>
                      <th className="py-2.5 pr-4 font-semibold">Target Portal</th>
                      <th className="py-2.5 font-semibold text-right">Check-In Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sessionRegistrations.map((reg) => (
                      <tr key={reg.id}>
                        <td className="py-3 pr-4 font-mono text-slate-900 tabular-nums">
                          {reg.registrationRef}
                        </td>
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-slate-900">{reg.attendeeName}</p>
                          <p className="text-slate-500">{reg.attendeeEmail}</p>
                        </td>
                        <td className="py-3 pr-4 text-slate-700">{reg.sessionTitle}</td>
                        <td className="py-3 pr-4 text-slate-600">
                          {reg.portalIntent} ({reg.attendanceMode})
                        </td>
                        <td className="py-3 text-right">
                          <select
                            aria-label={`Check-in status for ${reg.registrationRef}`}
                            value={reg.checkInStatus}
                            onChange={(e) =>
                              handleUpdateRegistrationStatus(
                                reg.id,
                                e.target.value as CheckInStatus
                              )
                            }
                            className="px-2.5 py-1 border border-slate-300 rounded-md bg-white text-xs"
                          >
                            {(['REGISTERED', 'CHECKED_IN', 'ATTENDED', 'SKIPPED'] as const).map(
                              (st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              )
                            )}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3C: ADVOCATES ACADEMY MANAGEMENT */}
      {activeTab === 'academy' && (
        <div className="space-y-6">
          <div className="p-6 rounded-xl bg-white border border-slate-200 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-950 flex items-center gap-2">
                  <GraduationCap className="w-5 h-5 text-red-700" />
                  Advocates Academy — Practical Sessions (Online &amp; Offline)
                </h2>
                <p className="text-xs text-slate-600">
                  Manage advocates-only practical advocacy workshops taught by Ex-Judicial
                  Officers and Supreme Court / High Court Senior Advocates.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSeedAcademySessions}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg shrink-0"
              >
                Provision Default Academy Sessions
              </button>
            </div>

            <form
              onSubmit={handleCreateAcademySession}
              className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
            >
              <p className="text-xs font-bold text-slate-950">
                Publish New Advocates Academy Practical Session
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  minLength={3}
                  value={acadTitle}
                  onChange={(e) => setAcadTitle(e.target.value)}
                  placeholder="Practical Workshop Title (e.g., Trial Cross-Examination)"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
                <select
                  value={acadFacultyTier}
                  onChange={(e) => setAcadFacultyTier(e.target.value as AcademyFacultyTier)}
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {ACADEMY_FACULTY_TIERS.map((tier) => (
                    <option key={tier} value={tier}>
                      {tier}
                    </option>
                  ))}
                </select>
                <select
                  value={acadFormat}
                  onChange={(e) => setAcadFormat(e.target.value as AcademySessionFormat)}
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {ACADEMY_FORMATS.map((fmt) => (
                    <option key={fmt} value={fmt}>
                      {fmt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={acadFacultyName}
                  onChange={(e) => setAcadFacultyName(e.target.value)}
                  placeholder="Faculty Name (e.g., Justice (Retd.) ...)"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
                <input
                  type="text"
                  required
                  value={acadFacultyTitle}
                  onChange={(e) => setAcadFacultyTitle(e.target.value)}
                  placeholder="Faculty Credential (e.g., Senior Advocate, Supreme Court)"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
                <input
                  type="text"
                  required
                  value={acadPracticeFocus}
                  onChange={(e) => setAcadPracticeFocus(e.target.value)}
                  placeholder="Practice Focus (e.g., Criminal Trial & BNSS)"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={acadCityVenue}
                  onChange={(e) => setAcadCityVenue(e.target.value)}
                  placeholder="Venue / Encrypted Room"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
                <input
                  type="text"
                  required
                  value={acadDate}
                  onChange={(e) => setAcadDate(e.target.value)}
                  placeholder="Date (e.g., Saturday)"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
                <input
                  type="text"
                  required
                  value={acadTime}
                  onChange={(e) => setAcadTime(e.target.value)}
                  placeholder="Time (e.g., 11:00 AM IST)"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  required
                  minLength={10}
                  value={acadCurriculumNotes}
                  onChange={(e) => setAcadCurriculumNotes(e.target.value)}
                  placeholder="Practical syllabus & courtroom training objectives (min 10 chars)..."
                  className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-red-700 hover:bg-red-800 text-white text-xs font-semibold rounded-lg shrink-0"
                >
                  Publish Academy Session
                </button>
              </div>
              {acadStatusMsg && (
                <p className="text-xs text-emerald-800 font-medium">{acadStatusMsg}</p>
              )}
            </form>

            {academySessions.length === 0 ? (
              <p className="text-xs text-slate-500">
                Default Academy sessions are live on /academy. Click &ldquo;Provision Default
                Academy Sessions&rdquo; to manage their statuses in Firestore.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {academySessions.map((ses) => (
                  <div
                    key={ses.sessionId}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <p className="font-bold text-slate-950">{ses.title}</p>
                      <p className="text-slate-600">
                        {ses.facultyTier} · {ses.facultyName} · {ses.format} · {ses.scheduledDate}{' '}
                        {ses.scheduledTime}
                      </p>
                    </div>
                    <select
                      aria-label={`Academy status for ${ses.title}`}
                      value={ses.status}
                      onChange={(e) =>
                        handleUpdateAcademySessionStatus(
                          ses.sessionId,
                          e.target.value as AcademySessionStatus
                        )
                      }
                      className="px-2.5 py-1.5 border border-slate-300 rounded-md bg-white text-xs font-semibold"
                    >
                      {(['OPEN', 'LIVE NOW', 'FULL', 'COMPLETED', 'CANCELLED'] as const).map(
                        (st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-6 rounded-xl bg-white border border-slate-200 space-y-4">
            <h2 className="text-base font-bold text-slate-950">
              Verified Advocate Academy Enrollments ({academyEnrollments.length})
            </h2>
            {academyEnrollments.length === 0 ? (
              <p className="text-xs text-slate-500">
                No Advocate Academy enrollments submitted yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2.5 pr-4 font-semibold">Pass Ref</th>
                      <th className="py-2.5 pr-4 font-semibold">Advocate &amp; Bar ID</th>
                      <th className="py-2.5 pr-4 font-semibold">Practical Session</th>
                      <th className="py-2.5 pr-4 font-semibold">Mode &amp; City</th>
                      <th className="py-2.5 font-semibold text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {academyEnrollments.map((enr) => (
                      <tr key={enr.id}>
                        <td className="py-3 pr-4 font-mono text-slate-900 tabular-nums">
                          {enr.enrollmentRef}
                        </td>
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-slate-900">{enr.advocateName}</p>
                          <p className="text-slate-500 font-mono">
                            {enr.barCouncilId} · {enr.stateBarCouncil}
                          </p>
                        </td>
                        <td className="py-3 pr-4 text-slate-700">{enr.sessionTitle}</td>
                        <td className="py-3 pr-4 text-slate-600">
                          {enr.attendanceMode} ({enr.practiceCity})
                        </td>
                        <td className="py-3 text-right">
                          <select
                            aria-label={`Enrollment status for ${enr.enrollmentRef}`}
                            value={enr.status}
                            onChange={(e) =>
                              handleUpdateAcademyEnrollmentStatus(
                                enr.id,
                                e.target.value as AcademyEnrollmentStatus
                              )
                            }
                            className="px-2.5 py-1 border border-slate-300 rounded-md bg-white text-xs"
                          >
                            {(['ENROLLED', 'CONFIRMED', 'ATTENDED', 'CANCELLED'] as const).map(
                              (st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              )
                            )}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: MULTI-ROLE RBAC MANAGEMENT (ADMIN ONLY) */}
      {activeTab === 'rbac' && isAdmin && (
        <div className="p-6 rounded-xl bg-white border border-slate-200 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-950 flex items-center gap-2">
                <Users className="w-5 h-5 text-slate-700" />
                User Role & RBAC Access Control
              </h2>
              <p className="text-xs text-slate-600">
                Assign Client, Verified Advocate, Operations Coordinator, or Super Administrator
                roles. Role grants synchronize to authoritative Firestore RBAC collections.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {USER_ROLES.map((r) => (
              <div
                key={r.value}
                className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1 text-xs"
              >
                <p className="font-bold text-slate-950">{r.label}</p>
                <p className="text-slate-600 leading-relaxed">{r.description}</p>
              </div>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-4 font-semibold">User</th>
                  <th className="py-2.5 pr-4 font-semibold">Current Role</th>
                  <th className="py-2.5 pr-4 font-semibold">Assign Role</th>
                  <th className="py-2.5 pr-4 font-semibold">Advocate Link (if Advocate)</th>
                  <th className="py-2.5 font-semibold text-right">Apply</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {usersList.map((u) => {
                  const draft = roleDrafts[u.uid] || {
                    role: u.role,
                    linkedAdvocateId: ADVOCATES[0].id,
                  };
                  return (
                    <tr key={u.uid}>
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-slate-900">{u.displayName}</p>
                        <p className="text-slate-600">{u.email}</p>
                      </td>
                      <td className="py-3 pr-4 font-mono font-semibold text-slate-800">
                        {u.role}
                      </td>
                      <td className="py-3 pr-4">
                        <select
                          value={draft.role}
                          onChange={(e) =>
                            setRoleDrafts((prev) => ({
                              ...prev,
                              [u.uid]: {
                                ...draft,
                                role: e.target.value as UserRole,
                              },
                            }))
                          }
                          className="px-2.5 py-1.5 border border-slate-300 rounded-md bg-white text-xs"
                        >
                          {USER_ROLES.map((r) => (
                            <option key={r.value} value={r.value}>
                              {r.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 pr-4">
                        {draft.role === 'advocate' ? (
                          <select
                            value={draft.linkedAdvocateId}
                            onChange={(e) =>
                              setRoleDrafts((prev) => ({
                                ...prev,
                                [u.uid]: {
                                  ...draft,
                                  linkedAdvocateId: e.target.value,
                                },
                              }))
                            }
                            className="px-2.5 py-1.5 border border-slate-300 rounded-md bg-white text-xs"
                          >
                            {ADVOCATES.map((adv) => (
                              <option key={adv.id} value={adv.id}>
                                {adv.fullName}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleAssignUserRole(u)}
                          className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-md font-semibold"
                        >
                          Save Role
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: AUTOMATION RULES & OUTBOUND WEBHOOKS */}
      {activeTab === 'automation' && (
        <div className="space-y-6">
          <div className="p-6 rounded-xl bg-white border border-slate-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-950 flex items-center gap-2">
                  <Zap className="w-5 h-5 text-red-700" />
                  Triage & Dispatch Automation Rules
                </h2>
                <p className="text-xs text-slate-600">
                  Deterministic legal triage, SLA escalations, RBAC provisioning, and webhook
                  triggers stored in Firestore.
                </p>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={handleSeedAutomationRules}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg"
                >
                  Provision Default Rules
                </button>
              )}
            </div>

            {automationRules.length === 0 ? (
              <p className="text-xs text-slate-500">
                No automation rules seeded yet. Click &ldquo;Provision Default Rules&rdquo; to
                activate the 5 core workflows.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {automationRules.map((rule) => (
                  <div
                    key={rule.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-bold text-slate-950">{rule.name}</p>
                      <p className="text-slate-600">{rule.actionSummary}</p>
                      <p className="font-mono text-[11px] text-slate-500">
                        Trigger: {rule.triggerEvent} · Priority #{rule.priorityOrder}
                      </p>
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleToggleRule(rule)}
                        className={`px-3 py-1.5 rounded-md font-semibold border shrink-0 ${
                          rule.enabled
                            ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border-slate-300'
                        }`}
                      >
                        {rule.enabled ? 'Active' : 'Paused'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {isAdmin && (
            <div className="p-6 rounded-xl bg-white border border-slate-200 space-y-4">
              <div>
                <h2 className="text-lg font-bold text-slate-950 flex items-center gap-2">
                  <Webhook className="w-5 h-5 text-slate-700" />
                  Outbound HTTPS Webhook Integrations
                </h2>
                <p className="text-xs text-slate-600">
                  SSRF-protected HTTPS webhooks signed with SHA-256 HMAC headers. Private/local
                  network addresses are automatically blocked.
                </p>
              </div>

              <form
                onSubmit={handleCreateWebhook}
                className="grid grid-cols-1 md:grid-cols-12 gap-3"
              >
                <input
                  type="text"
                  required
                  value={whName}
                  onChange={(e) => setWhName(e.target.value)}
                  placeholder="Integration name (e.g., LegalOps Slack Bridge)"
                  className="md:col-span-4 px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  type="url"
                  required
                  value={whUrl}
                  onChange={(e) => setWhUrl(e.target.value)}
                  placeholder="https://example.org/webhooks/legal-shield"
                  className="md:col-span-6 px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                />
                <button
                  type="submit"
                  className="md:col-span-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg"
                >
                  Register Webhook
                </button>
              </form>

              {whStatusMsg && (
                <p className="text-xs text-slate-800 font-medium">{whStatusMsg}</p>
              )}

              {webhooks.length > 0 && (
                <div className="divide-y divide-slate-100 text-xs">
                  {webhooks.map((wh) => (
                    <div
                      key={wh.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <p className="font-bold text-slate-950">{wh.name}</p>
                        <p className="font-mono text-slate-600">{wh.targetUrl}</p>
                        <p className="text-slate-500">Status: {wh.lastStatus}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleTestWebhook(wh)}
                        className="px-3 py-1.5 border border-slate-300 rounded-md font-semibold text-slate-800 hover:bg-slate-50 shrink-0"
                      >
                        Run Signed Dry-Run Test
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Automation Execution Audit Trail */}
          <div className="p-6 rounded-xl bg-white border border-slate-200 space-y-4">
            <h2 className="text-base font-bold text-slate-950">
              Automation Execution Audit Trail
            </h2>
            {automationLogs.length === 0 ? (
              <p className="text-xs text-slate-500">
                No automation executions logged yet. Run 1-Click Auto-Match or Provision Default
                Rules above.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {automationLogs.map((log) => (
                  <div
                    key={log.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="space-y-0.5">
                      <p className="font-semibold text-slate-900">
                        <span className="font-mono">{log.logId}</span> · {log.ruleName}
                      </p>
                      <p className="text-slate-600">{log.summary}</p>
                    </div>
                    <span className="font-mono text-slate-500 shrink-0">
                      {log.status} · {log.createdLabel}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

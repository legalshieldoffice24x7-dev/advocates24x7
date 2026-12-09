'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Briefcase,
  LogIn,
  MapPin,
  UserCheck,
  Calendar,
  FileText,
  PhoneCall,
  Send,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import {
  addDoc,
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '@/lib/firebase';
import { useFirebase } from '@/components/FirebaseProvider';
import { RolePortalNav } from '@/components/RolePortalNav';
import { PrePortalSessionGate } from '@/components/PrePortalSessionGate';
import { ADVOCATES } from '@/lib/advocates-data';
import { EMERGENCY_STATUSES, EmergencyStatus } from '@/lib/legal-data';
import { FIELD_LIMITS, sanitizeString } from '@/lib/validation';

interface AssignedEmergency {
  id: string;
  caseRef: string;
  issueType: string;
  applicantName: string;
  mobile: string;
  city: string;
  state: string;
  policeStation: string;
  description: string;
  status: EmergencyStatus;
  estimatedResponseWindow: string;
  callbackRequested: boolean;
}

interface AdvocateConsultation {
  id: string;
  caseRef: string;
  legalProblem: string;
  practiceArea: string;
  consultationMode: string;
  slotDate: string;
  slotTime: string;
  feeAmount: number;
  status: string;
  notes: string;
}

interface AdvocateDocOrder {
  id: string;
  caseRef: string;
  documentType: string;
  title: string;
  partyDetails: string;
  summary: string;
  status: string;
}

const DOC_STATUS_OPTIONS = [
  'SUBMITTED',
  'UNDER REVIEW',
  'CLARIFICATION NEEDED',
  'DRAFT IN PROGRESS',
  'ADVOCATE APPROVED',
  'DELIVERED',
];

export default function AdvocateWorkspacePage() {
  const {
    user,
    authReady,
    isAdvocate,
    isAdmin,
    linkedAdvocateId,
    signInWithGoogle,
  } = useFirebase();

  const [adminPreviewAdvId, setAdminPreviewAdvId] = useState(ADVOCATES[0].id);
  const activeAdvocateId = isAdvocate && linkedAdvocateId
    ? linkedAdvocateId
    : isAdmin
    ? adminPreviewAdvId
    : null;

  const activeAdvocateProfile = useMemo(
    () => ADVOCATES.find((a) => a.id === activeAdvocateId) || null,
    [activeAdvocateId]
  );

  const [availableNow, setAvailableNow] = useState(true);
  const [locationConsent, setLocationConsent] = useState(true);
  const [serviceAreaNote, setServiceAreaNote] = useState('');
  const [savingDuty, setSavingDuty] = useState(false);
  const [dutySavedMsg, setDutySavedMsg] = useState<string | null>(null);

  const [assignedCases, setAssignedCases] = useState<AssignedEmergency[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [consultations, setConsultations] = useState<AdvocateConsultation[]>([]);
  const [docOrders, setDocOrders] = useState<AdvocateDocOrder[]>([]);

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || !activeAdvocateId) return;

    const unsubStatus = onSnapshot(
      doc(db, 'advocateStatuses', activeAdvocateId),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setAvailableNow(Boolean(d.availableNow));
          setLocationConsent(Boolean(d.locationConsent));
          setServiceAreaNote(typeof d.serviceAreaNote === 'string' ? d.serviceAreaNote : '');
        }
      },
      (err) =>
        handleFirestoreError(err, OperationType.GET, `advocateStatuses/${activeAdvocateId}`)
    );

    const qCases = query(
      collection(db, 'emergencyCases'),
      where('assignedAdvocateId', '==', activeAdvocateId),
      orderBy('createdAt', 'desc'),
      limit(25)
    );
    const unsubCases = onSnapshot(
      qCases,
      (snap) => {
        const list: AssignedEmergency[] = snap.docs.map((d) => {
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
            description: data.description,
            status: data.status as EmergencyStatus,
            estimatedResponseWindow: data.estimatedResponseWindow || '',
            callbackRequested: Boolean(data.callbackRequested),
          };
        });
        setAssignedCases(list);
        if (list.length > 0 && !selectedCaseId) {
          setSelectedCaseId(list[0].id);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'emergencyCases')
    );

    const qCon = query(
      collection(db, 'consultations'),
      where('advocateId', '==', activeAdvocateId),
      orderBy('createdAt', 'desc'),
      limit(25)
    );
    const unsubCon = onSnapshot(
      qCon,
      (snap) => {
        setConsultations(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              caseRef: data.caseRef,
              legalProblem: data.legalProblem,
              practiceArea: data.practiceArea,
              consultationMode: data.consultationMode,
              slotDate: data.slotDate,
              slotTime: data.slotTime,
              feeAmount: Number(data.feeAmount || 0),
              status: data.status,
              notes: data.notes || '',
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'consultations')
    );

    const qDocs = query(
      collection(db, 'documentRequests'),
      where('assignedAdvocateId', '==', activeAdvocateId),
      orderBy('createdAt', 'desc'),
      limit(25)
    );
    const unsubDocs = onSnapshot(
      qDocs,
      (snap) => {
        setDocOrders(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              caseRef: data.caseRef,
              documentType: data.documentType,
              title: data.title,
              partyDetails: data.partyDetails,
              summary: data.summary,
              status: data.status,
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'documentRequests')
    );

    return () => {
      unsubStatus();
      unsubCases();
      unsubCon();
      unsubDocs();
    };
  }, [authReady, user, activeAdvocateId, selectedCaseId]);

  const handleSaveDutyStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAdvocateId) return;
    setSavingDuty(true);
    setDutySavedMsg(null);
    try {
      await setDoc(doc(db, 'advocateStatuses', activeAdvocateId), {
        advocateId: activeAdvocateId,
        availableNow,
        locationConsent,
        serviceAreaNote: sanitizeString(
          serviceAreaNote || 'Updated from Advocate Workspace',
          160
        ),
        updatedAt: serverTimestamp(),
      });
      setDutySavedMsg('Duty availability and location consent updated.');
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.WRITE,
        `advocateStatuses/${activeAdvocateId}`
      );
    } finally {
      setSavingDuty(false);
    }
  };

  const handleUpdateEmergencyStatus = async (
    caseId: string,
    status: EmergencyStatus
  ) => {
    if (!user) return;
    try {
      await updateDoc(doc(db, 'emergencyCases', caseId), {
        status,
        updatedAt: serverTimestamp(),
      });
      await addDoc(collection(db, 'emergencyCases', caseId, 'activityLogs'), {
        authorId: user.uid,
        actorRole: isAdvocate ? 'advocate' : 'operations',
        status,
        note: sanitizeString(
          `Assigned Advocate updated case status to ${status}.`,
          FIELD_LIMITS.LOG_NOTE_MAX
        ),
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `emergencyCases/${caseId}`);
    }
  };

  const handleSendAdvocateReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedCaseId || !replyText.trim()) return;
    try {
      await addDoc(collection(db, 'emergencyCases', selectedCaseId, 'messages'), {
        senderId: user.uid,
        senderName: sanitizeString(
          activeAdvocateProfile?.fullName || user.displayName || 'Assigned Advocate',
          FIELD_LIMITS.NAME_MAX
        ),
        senderRole: isAdvocate ? 'advocate' : 'operations',
        body: sanitizeString(replyText, FIELD_LIMITS.MESSAGE_BODY_MAX),
        createdAt: serverTimestamp(),
      });
      setReplyText('');
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.WRITE,
        `emergencyCases/${selectedCaseId}/messages`
      );
    }
  };

  const handleConsultationStatus = async (
    conId: string,
    status: 'CONFIRMED' | 'COMPLETED' | 'CANCELLED'
  ) => {
    try {
      await updateDoc(doc(db, 'consultations', conId), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `consultations/${conId}`);
    }
  };

  const handleDocStatusChange = async (docId: string, status: string) => {
    try {
      await updateDoc(doc(db, 'documentRequests', docId), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `documentRequests/${docId}`);
    }
  };

  if (!authReady) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-sm text-slate-600">
        Loading Verified Advocate Workspace...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <RolePortalNav />
        <div className="max-w-2xl p-8 rounded-xl bg-white border border-slate-200 space-y-5">
          <div className="flex items-center gap-3">
            <Briefcase className="w-6 h-6 text-slate-900" />
            <h1 className="text-2xl font-bold text-slate-950">
              Verified Advocate Workspace
            </h1>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Sign in with your verified Google account linked to your Bar Council Advocate
            profile to manage 24×7 duty availability, urgent legal callbacks, scheduled client
            consultations, and document drafting reviews.
          </p>
          <button
            type="button"
            onClick={signInWithGoogle}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg"
          >
            <LogIn className="w-4 h-4" />
            Sign in to Advocate Workspace
          </button>
        </div>
      </div>
    );
  }

  if (!isAdvocate && !isAdmin) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <RolePortalNav />
        <div className="max-w-3xl p-8 rounded-xl bg-white border border-slate-200 space-y-5">
          <div className="flex items-center gap-3">
            <Briefcase className="w-6 h-6 text-slate-900" />
            <h1 className="text-2xl font-bold text-slate-950">
              Advocate Credential Verification Required
            </h1>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Signed in as <strong>{user.email}</strong> (Current Role: <strong>Client</strong>).
            Access to the Advocate Workspace requires Bar Council credential verification and
            an active Advocate role assignment by the LEGAL SHIELD Operations team.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/advocates/enroll"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg"
            >
              Complete Advocate Enrolment Form
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/dashboard"
              className="px-4 py-2.5 border border-slate-300 text-slate-800 text-sm font-semibold rounded-lg hover:bg-slate-50"
            >
              Return to Client Portal
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const selectedEmergency =
    assignedCases.find((c) => c.id === selectedCaseId) || null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <RolePortalNav />

      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-emerald-800">
            Bar Council Verified Advocate Role · {activeAdvocateProfile?.barCouncilId || 'Enrolled Panel'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-950">
            {activeAdvocateProfile?.fullName || user.displayName || 'Advocate Workspace'}
          </h1>
          {activeAdvocateProfile && (
            <p className="text-xs text-slate-600">
              {activeAdvocateProfile.stateBarCouncil} · {activeAdvocateProfile.city},{' '}
              {activeAdvocateProfile.state}
            </p>
          )}
        </div>

        {isAdmin && !isAdvocate && (
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-600">
              Admin Profile Preview
            </label>
            <select
              value={adminPreviewAdvId}
              onChange={(e) => {
                setAdminPreviewAdvId(e.target.value);
                setSelectedCaseId(null);
              }}
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              {ADVOCATES.map((adv) => (
                <option key={adv.id} value={adv.id}>
                  {adv.fullName} ({adv.city})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <PrePortalSessionGate portalIntent="Advocate Workspace">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1">
          <p className="text-xs text-slate-500">Assigned Emergency Cases</p>
          <p className="text-2xl font-bold text-slate-950 tabular-nums">
            {assignedCases.length}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1">
          <p className="text-xs text-slate-500">Consultations Scheduled</p>
          <p className="text-2xl font-bold text-slate-950 tabular-nums">
            {consultations.length}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1">
          <p className="text-xs text-slate-500">Drafting Orders Assigned</p>
          <p className="text-2xl font-bold text-slate-950 tabular-nums">
            {docOrders.length}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1">
          <p className="text-xs text-slate-500">24×7 Duty Status</p>
          <p
            className={`text-lg font-bold ${
              availableNow ? 'text-emerald-800' : 'text-slate-600'
            }`}
          >
            {availableNow ? 'On Duty Now' : 'Scheduled Only'}
          </p>
        </div>
      </div>

      {/* Duty Roster Toggle & Consent */}
      <form
        onSubmit={handleSaveDutyStatus}
        className="p-6 rounded-xl bg-white border border-slate-200 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-950 flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-emerald-700" />
              Live Availability & Jurisdiction Consent Controls
            </h2>
            <p className="text-xs text-slate-600">
              Updates sync immediately to the directory and 24×7 emergency matching engine.
            </p>
          </div>
          <button
            type="submit"
            disabled={savingDuty}
            className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-50"
          >
            {savingDuty ? 'Saving...' : 'Save Duty Status'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
          <label className="flex items-center gap-2.5 text-xs font-medium text-slate-800 cursor-pointer p-3 rounded-lg bg-slate-50 border border-slate-200">
            <input
              type="checkbox"
              checked={availableNow}
              onChange={(e) => setAvailableNow(e.target.checked)}
              className="rounded border-slate-300 text-slate-900"
            />
            <span>Available Now for Urgent Guidance</span>
          </label>

          <label className="flex items-center gap-2.5 text-xs font-medium text-slate-800 cursor-pointer p-3 rounded-lg bg-slate-50 border border-slate-200">
            <input
              type="checkbox"
              checked={locationConsent}
              onChange={(e) => setLocationConsent(e.target.checked)}
              className="rounded border-slate-300 text-slate-900"
            />
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-slate-600" />
              Consent to Share Police/Court Area
            </span>
          </label>

          <input
            type="text"
            value={serviceAreaNote}
            onChange={(e) => setServiceAreaNote(e.target.value)}
            maxLength={160}
            placeholder="Duty note (e.g., High Court Bench until 5 PM)"
            className="px-3.5 py-2.5 text-xs border border-slate-300 rounded-lg"
          />
        </div>

        {dutySavedMsg && (
          <p className="text-xs text-emerald-800 flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="w-4 h-4" />
            {dutySavedMsg}
          </p>
        )}
      </form>

      {/* Assigned Emergency Cases */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-3">
          <h2 className="text-base font-bold text-slate-950 flex items-center gap-2">
            <PhoneCall className="w-4 h-4 text-red-700" />
            Assigned Emergency Callbacks
          </h2>
          {assignedCases.length === 0 ? (
            <div className="p-5 rounded-xl bg-white border border-slate-200 text-xs text-slate-600">
              No emergency requests currently assigned to this advocate profile.
            </div>
          ) : (
            assignedCases.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCaseId(c.id)}
                className={`w-full text-left p-4 rounded-xl border space-y-1 transition-colors ${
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
                  {c.applicantName} · {c.city}, {c.state}
                </p>
              </button>
            ))
          )}
        </div>

        <div className="lg:col-span-7">
          {selectedEmergency ? (
            <div className="p-6 rounded-xl bg-white border border-slate-200 space-y-5">
              <div className="pb-4 border-b border-slate-200 space-y-1">
                <p className="font-mono text-xs text-slate-500">
                  {selectedEmergency.caseRef}
                </p>
                <h3 className="text-lg font-bold text-slate-950">
                  {selectedEmergency.issueType} — {selectedEmergency.applicantName}
                </h3>
                <p className="text-xs text-slate-600">
                  Mobile: <strong className="tabular-nums">{selectedEmergency.mobile}</strong> ·{' '}
                  {selectedEmergency.city}, {selectedEmergency.state}
                  {selectedEmergency.policeStation
                    ? ` · PS: ${selectedEmergency.policeStation}`
                    : ''}
                </p>
              </div>

              <p className="text-xs text-slate-700 bg-slate-50 p-3.5 rounded-lg border border-slate-200 leading-relaxed">
                {selectedEmergency.description}
              </p>

              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    'CALLBACK IN PROGRESS',
                    'CONSULTATION COMPLETED',
                    'CASE REFERRED',
                  ] as EmergencyStatus[]
                ).map((nextSt) => (
                  <button
                    key={nextSt}
                    type="button"
                    onClick={() =>
                      handleUpdateEmergencyStatus(selectedEmergency.id, nextSt)
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      selectedEmergency.status === nextSt
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    Mark {nextSt}
                  </button>
                ))}
              </div>

              <form
                onSubmit={handleSendAdvocateReply}
                className="pt-3 border-t border-slate-200 flex items-center gap-2"
              >
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Send legal coordination note to client..."
                  className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <button
                  type="submit"
                  disabled={!replyText.trim()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  Send Note
                </button>
              </form>
            </div>
          ) : (
            <div className="p-6 rounded-xl bg-white border border-slate-200 text-xs text-slate-600">
              Select an assigned emergency case to log callback progress or message the client.
            </div>
          )}
        </div>
      </div>

      {/* Consultations & Document Drafting Assigned */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-xl bg-white border border-slate-200 space-y-4">
          <h2 className="text-base font-bold text-slate-950 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-slate-700" />
            Scheduled Client Consultations
          </h2>
          {consultations.length === 0 ? (
            <p className="text-xs text-slate-500">No consultations scheduled under this profile.</p>
          ) : (
            <div className="space-y-3">
              {consultations.map((c) => (
                <div
                  key={c.id}
                  className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-slate-900">{c.caseRef}</span>
                    <span className="font-semibold text-slate-800">{c.status}</span>
                  </div>
                  <p className="font-semibold text-slate-950">{c.legalProblem}</p>
                  <p className="text-slate-600 tabular-nums">
                    {c.slotDate} · {c.slotTime} · {c.consultationMode} · Rs {c.feeAmount}
                  </p>
                  {c.status !== 'COMPLETED' && c.status !== 'CANCELLED' && (
                    <button
                      type="button"
                      onClick={() => handleConsultationStatus(c.id, 'COMPLETED')}
                      className="px-3 py-1 bg-slate-900 text-white rounded-md font-semibold"
                    >
                      Mark Consultation Completed
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-6 rounded-xl bg-white border border-slate-200 space-y-4">
          <h2 className="text-base font-bold text-slate-950 flex items-center gap-2">
            <FileText className="w-4 h-4 text-slate-700" />
            Assigned Document Drafting Reviews
          </h2>
          {docOrders.length === 0 ? (
            <p className="text-xs text-slate-500">No document orders assigned currently.</p>
          ) : (
            <div className="space-y-3">
              {docOrders.map((d) => (
                <div
                  key={d.id}
                  className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-slate-900">{d.caseRef}</span>
                    <select
                      value={d.status}
                      onChange={(e) => handleDocStatusChange(d.id, e.target.value)}
                      className="px-2 py-1 border border-slate-300 rounded bg-white text-xs"
                    >
                      {DOC_STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <p className="font-semibold text-slate-950">{d.title}</p>
                  <p className="text-slate-600">{d.documentType} · {d.partyDetails}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      </PrePortalSessionGate>
    </div>
  );
}

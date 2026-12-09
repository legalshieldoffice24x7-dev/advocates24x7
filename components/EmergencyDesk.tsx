'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  PhoneCall,
  MapPin,
  ShieldAlert,
  CheckCircle2,
  Clock,
  Send,
  UserCheck,
  AlertCircle,
  MessageCircle,
} from 'lucide-react';
import { buildWhatsAppDeepLink } from '@/lib/whatsapp-config';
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
} from 'firebase/firestore';
import {
  EMERGENCY_ISSUE_TYPES,
  EMERGENCY_STATUSES,
  EmergencyIssueType,
  EmergencyStatus,
  LANGUAGES_SUPPORTED,
} from '@/lib/legal-data';
import { ADVOCATES, INDIAN_STATES } from '@/lib/advocates-data';
import {
  FIELD_LIMITS,
  generateCaseRef,
  isValidIndianMobile,
  sanitizeString,
} from '@/lib/validation';
import { OperationType, db, handleFirestoreError } from '@/lib/firebase';
import { useFirebase } from '@/components/FirebaseProvider';
import { computeAutomatedDispatch } from '@/lib/automation-engine';

interface ActivityLogItem {
  id: string;
  actorRole: 'client' | 'operations';
  status: string;
  note: string;
  timestampLabel: string;
}

interface CaseMessageItem {
  id: string;
  senderName: string;
  senderRole: 'client' | 'operations';
  body: string;
  timestampLabel: string;
}

interface SubmittedEmergencyState {
  id: string;
  caseRef: string;
  issueType: EmergencyIssueType;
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
  callbackRequested: boolean;
  assignedAdvocateName: string;
  estimatedResponseWindow: string;
  syncedToCloud: boolean;
}

export function EmergencyDesk({
  initialIssue,
  compact = false,
}: {
  initialIssue?: EmergencyIssueType;
  compact?: boolean;
}) {
  const { user, authReady, signInWithGoogle } = useFirebase();

  const [issueType, setIssueType] = useState<EmergencyIssueType>(
    initialIssue || 'Police Station Assistance'
  );
  const [applicantName, setApplicantName] = useState<string | null>(null);
  const effectiveApplicantName = applicantName ?? user?.displayName ?? '';
  const [mobile, setMobile] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState<string>(INDIAN_STATES[0]);
  const [policeStation, setPoliceStation] = useState('');
  const [natureOfEmergency, setNatureOfEmergency] = useState('');
  const [description, setDescription] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('English');
  const [locationConsent, setLocationConsent] = useState(false);
  const [locationSummary, setLocationSummary] = useState('');
  const [locating, setLocating] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [activeCase, setActiveCase] = useState<SubmittedEmergencyState | null>(null);
  const [logs, setLogs] = useState<ActivityLogItem[]>([]);
  const [messages, setMessages] = useState<CaseMessageItem[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);



  // Live sync active Firestore emergency case if signed in and synced
  useEffect(() => {
    if (!authReady || !user || !activeCase?.syncedToCloud) return;
    const caseDocRef = doc(db, 'emergencyCases', activeCase.id);
    const unsubCase = onSnapshot(
      caseDocRef,
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setActiveCase((prev) =>
            prev
              ? {
                  ...prev,
                  status: (d.status as EmergencyStatus) || prev.status,
                  callbackRequested: Boolean(d.callbackRequested),
                  assignedAdvocateName: d.assignedAdvocateName || '',
                  estimatedResponseWindow: d.estimatedResponseWindow || '',
                }
              : prev
          );
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `emergencyCases/${activeCase.id}`)
    );

    const logsQuery = query(
      collection(db, 'emergencyCases', activeCase.id, 'activityLogs'),
      orderBy('createdAt', 'asc'),
      limit(30)
    );
    const unsubLogs = onSnapshot(
      logsQuery,
      (snap) => {
        setLogs(
          snap.docs.map((d) => {
            const data = d.data();
            const ts = data.createdAt?.toDate ? data.createdAt.toDate() : new Date();
            return {
              id: d.id,
              actorRole: data.actorRole,
              status: data.status,
              note: data.note,
              timestampLabel: ts.toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
              }),
            };
          })
        );
      },
      (err) =>
        handleFirestoreError(
          err,
          OperationType.LIST,
          `emergencyCases/${activeCase.id}/activityLogs`
        )
    );

    const msgQuery = query(
      collection(db, 'emergencyCases', activeCase.id, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(50)
    );
    const unsubMsgs = onSnapshot(
      msgQuery,
      (snap) => {
        setMessages(
          snap.docs.map((d) => {
            const data = d.data();
            const ts = data.createdAt?.toDate ? data.createdAt.toDate() : new Date();
            return {
              id: d.id,
              senderName: data.senderName,
              senderRole: data.senderRole,
              body: data.body,
              timestampLabel: ts.toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
              }),
            };
          })
        );
      },
      (err) =>
        handleFirestoreError(
          err,
          OperationType.LIST,
          `emergencyCases/${activeCase.id}/messages`
        )
    );

    return () => {
      unsubCase();
      unsubLogs();
      unsubMsgs();
    };
  }, [authReady, user, activeCase?.id, activeCase?.syncedToCloud]);

  const matchingAdvocates = useMemo(() => {
    const targetCity = (activeCase?.city || city).trim().toLowerCase();
    const targetState = (activeCase?.state || stateName).trim().toLowerCase();
    return ADVOCATES.filter((adv) => {
      const sameRegion =
        (targetCity && adv.city.toLowerCase().includes(targetCity)) ||
        (targetState && adv.state.toLowerCase().includes(targetState.split(' ')[0]));
      return adv.availableNow && (sameRegion || !targetCity);
    }).slice(0, 3);
  }, [activeCase?.city, activeCase?.state, city, stateName]);

  const handleCaptureLocation = () => {
    if (!navigator.geolocation) {
      setFormError('Location services are not supported in this browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocationConsent(true);
        setLocationSummary(
          `Consent Shared: ${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`
        );
        setLocating(false);
      },
      () => {
        setFormError('Location permission declined. You can continue by entering your city and police station manually.');
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const persistEmergencyToCloud = async (
    payload: SubmittedEmergencyState,
    uid: string
  ) => {
    const docId = payload.caseRef;
    try {
      await setDoc(doc(db, 'emergencyCases', docId), {
        caseRef: payload.caseRef,
        userId: uid,
        issueType: payload.issueType,
        applicantName: sanitizeString(payload.applicantName, FIELD_LIMITS.NAME_MAX),
        mobile: sanitizeString(payload.mobile, FIELD_LIMITS.PHONE_MAX),
        city: sanitizeString(payload.city, FIELD_LIMITS.CITY_MAX),
        state: sanitizeString(payload.state, FIELD_LIMITS.STATE_MAX),
        policeStation: sanitizeString(
          payload.policeStation,
          FIELD_LIMITS.POLICE_STATION_MAX
        ),
        natureOfEmergency: sanitizeString(
          payload.natureOfEmergency,
          FIELD_LIMITS.EMERGENCY_NATURE_MAX
        ),
        description: sanitizeString(
          payload.description,
          FIELD_LIMITS.DESCRIPTION_MAX
        ),
        preferredLanguage: sanitizeString(
          payload.preferredLanguage,
          FIELD_LIMITS.LANGUAGE_MAX
        ),
        locationConsent: payload.locationConsent,
        locationSummary: sanitizeString(
          payload.locationSummary,
          FIELD_LIMITS.LOCATION_SUMMARY_MAX
        ),
        status: 'REQUEST RECEIVED',
        assignedAdvocateId: '',
        assignedAdvocateName: '',
        callbackRequested: payload.callbackRequested,
        estimatedResponseWindow: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await addDoc(collection(db, 'emergencyCases', docId, 'activityLogs'), {
        authorId: uid,
        actorRole: 'client',
        status: 'REQUEST RECEIVED',
        note: `Urgent legal request registered for ${payload.issueType} in ${payload.city}, ${payload.state}. Operations team notified.`,
        createdAt: serverTimestamp(),
      });

      const triageRec = computeAutomatedDispatch({
        issueType: payload.issueType,
        city: payload.city,
        state: payload.state,
        preferredLanguage: payload.preferredLanguage,
      });

      const logId = generateCaseRef('AUT');
      await setDoc(doc(db, 'automationLogs', logId), {
        logId,
        ruleName: 'Auto-Match Duty Advocate on Emergency Intake',
        triggerEvent: 'EMERGENCY_CASE_CREATED',
        targetCollection: 'emergencyCases',
        targetDocId: payload.caseRef,
        status: 'EXECUTED',
        summary: sanitizeString(
          `Pre-triage scored ${triageRec.urgencyTier} — matched ${triageRec.recommendedAdvocate.fullName} (${triageRec.matchScore}/100: ${triageRec.matchReasons.join(', ')}).`,
          FIELD_LIMITS.LOG_NOTE_MAX
        ),
        triggeredByUid: uid,
        createdAt: serverTimestamp(),
      });

      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `emergencyCases/${docId}`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (effectiveApplicantName.trim().length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!isValidIndianMobile(mobile)) {
      setFormError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (city.trim().length < 2) {
      setFormError('Please enter your current city.');
      return;
    }
    if (natureOfEmergency.trim().length < 3) {
      setFormError('Please summarize the nature of the emergency.');
      return;
    }
    if (description.trim().length < 10) {
      setFormError('Please provide at least 10 characters describing the urgent situation.');
      return;
    }

    setSubmitting(true);
    const caseRef = generateCaseRef('EMG');

    const baseState: SubmittedEmergencyState = {
      id: caseRef,
      caseRef,
      issueType,
      applicantName: effectiveApplicantName.trim(),
      mobile: mobile.trim(),
      city: city.trim(),
      state: stateName,
      policeStation: policeStation.trim(),
      natureOfEmergency: natureOfEmergency.trim(),
      description: description.trim(),
      preferredLanguage,
      locationConsent,
      locationSummary,
      status: 'REQUEST RECEIVED',
      callbackRequested: false,
      assignedAdvocateName: '',
      estimatedResponseWindow: '',
      syncedToCloud: false,
    };

    try {
      if (user && user.emailVerified) {
        await persistEmergencyToCloud(baseState, user.uid);
        setActiveCase({ ...baseState, syncedToCloud: true });
      } else {
        setActiveCase(baseState);
        setLogs([
          {
            id: 'local-1',
            actorRole: 'client',
            status: 'REQUEST RECEIVED',
            note: `Emergency intake prepared for ${baseState.issueType} in ${baseState.city}. Sign in with Google below to dispatch live to the 24×7 Operations Control Room.`,
            timestampLabel: new Date().toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
            }),
          },
        ]);
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to submit emergency request.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSyncGuestCase = async () => {
    if (!activeCase) return;
    const signedUser = await signInWithGoogle();
    if (signedUser && signedUser.emailVerified) {
      await persistEmergencyToCloud(activeCase, signedUser.uid);
      setActiveCase({ ...activeCase, syncedToCloud: true });
    }
  };

  const handleRequestCallback = async () => {
    if (!activeCase) return;
    if (user && activeCase.syncedToCloud) {
      try {
        await updateDoc(doc(db, 'emergencyCases', activeCase.id), {
          callbackRequested: true,
          updatedAt: serverTimestamp(),
        });
        await addDoc(collection(db, 'emergencyCases', activeCase.id, 'activityLogs'), {
          authorId: user.uid,
          actorRole: 'client',
          status: activeCase.status,
          note: `Client requested an urgent secure callback on ${activeCase.mobile}.`,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `emergencyCases/${activeCase.id}`);
      }
    } else {
      setActiveCase({ ...activeCase, callbackRequested: true });
      setLogs((prev) => [
        ...prev,
        {
          id: `local-cb-${Date.now()}`,
          actorRole: 'client',
          status: activeCase.status,
          note: `Callback preference recorded for ${activeCase.mobile}. Sign in to transmit to Operations Control Room.`,
          timestampLabel: new Date().toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCase || !newMessage.trim()) return;
    const text = sanitizeString(newMessage, FIELD_LIMITS.MESSAGE_BODY_MAX);
    setSendingMsg(true);

    try {
      if (user && activeCase.syncedToCloud) {
        await addDoc(collection(db, 'emergencyCases', activeCase.id, 'messages'), {
          senderId: user.uid,
          senderName: sanitizeString(
            user.displayName || activeCase.applicantName,
            FIELD_LIMITS.NAME_MAX
          ),
          senderRole: 'client',
          body: text,
          createdAt: serverTimestamp(),
        });
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `local-msg-${Date.now()}`,
            senderName: activeCase.applicantName,
            senderRole: 'client',
            body: text,
            timestampLabel: new Date().toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
            }),
          },
        ]);
      }
      setNewMessage('');
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.WRITE,
        `emergencyCases/${activeCase.id}/messages`
      );
    } finally {
      setSendingMsg(false);
    }
  };

  if (activeCase) {
    const currentStepIdx = EMERGENCY_STATUSES.indexOf(activeCase.status);

    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>Emergency Case Reference</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {activeCase.caseRef}
              </span>
            </div>
            <h3 className="text-xl font-bold text-slate-950">
              {activeCase.issueType} — {activeCase.city}, {activeCase.state}
            </h3>
            <p className="text-sm text-slate-600">
              Current Status:{' '}
              <span className="font-semibold text-red-700">{activeCase.status}</span>
              {activeCase.assignedAdvocateName && (
                <>
                  {' '}
                  · Assigned: <span className="font-semibold text-slate-900">{activeCase.assignedAdvocateName}</span>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!activeCase.callbackRequested ? (
              <button
                type="button"
                onClick={handleRequestCallback}
                className="inline-flex items-center gap-2 px-4 py-2 bg-red-700 hover:bg-red-800 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
              >
                <PhoneCall className="w-4 h-4" />
                Request Secure Callback
              </button>
            ) : (
              <span className="inline-flex items-center gap-2 px-3 py-2 bg-slate-100 text-slate-800 text-xs font-semibold rounded-lg whitespace-nowrap">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                Callback Requested
              </span>
            )}

            <a
              href={buildWhatsAppDeepLink('emergency', {
                caseRef: activeCase.caseRef,
                issueType: activeCase.issueType,
                applicantName: activeCase.applicantName,
                city: activeCase.city,
                state: activeCase.state,
                policeStation: activeCase.policeStation,
                preferredLanguage: activeCase.preferredLanguage,
                customNote: activeCase.natureOfEmergency,
              })}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Send Case ID on WhatsApp"
              title="Send Case ID on WhatsApp"
              className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp
            </a>

            <button
              type="button"
              onClick={() => {
                setActiveCase(null);
                setLogs([]);
                setMessages([]);
              }}
              className="px-4 py-2 border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
            >
              Submit Another Request
            </button>
          </div>
        </div>

        {/* 112 Safety & Operational Transparency Banner */}
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-xs text-red-950 space-y-1.5">
          <p className="font-semibold flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-red-700 shrink-0" />
            Immediate Physical Threat or Life Safety Notice
          </p>
          <p className="leading-relaxed">
            If there is an immediate threat to life, bodily safety, or active physical danger, dial{' '}
            <strong>112</strong> (Police / Ambulance / Fire) immediately. LEGAL SHIELD does not
            replace emergency response agencies and does not guarantee physical lawyer arrival or
            police station presence.
          </p>
        </div>

        {/* Cloud Sync prompt if guest */}
        {!activeCase.syncedToCloud && (
          <div className="p-4 rounded-lg bg-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold">
                Dispatch Live to Operations Control Room & Save to Your Case Portal
              </p>
              <p className="text-xs text-slate-300">
                Sign in securely with Google to transmit this case ID ({activeCase.caseRef}) to our
                24×7 Operations Control Room for live advocate assignment and encrypted messaging.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSyncGuestCase}
              className="px-4 py-2.5 bg-white text-slate-950 text-xs font-semibold rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Sign in & Dispatch Live
            </button>
          </div>
        )}

        {/* 6-Stage Status Progress */}
        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-slate-900">
            Live Case Progression
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {EMERGENCY_STATUSES.map((st, idx) => {
              const reached = idx <= currentStepIdx;
              return (
                <div
                  key={st}
                  className={`p-3 rounded-lg border text-xs ${
                    reached
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-500 border-slate-200'
                  }`}
                >
                  <div className="font-mono text-[11px] opacity-75 tabular-nums">
                    0{idx + 1}
                  </div>
                  <div className="font-semibold mt-1 leading-snug">{st}</div>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-slate-500">
            {activeCase.estimatedResponseWindow
              ? `Confirmed Operations Response Window: ${activeCase.estimatedResponseWindow}`
              : 'Estimated callback window will be displayed once confirmed by the Operations Control Room based on live duty roster availability.'}
          </p>
        </div>

        {/* Available Advocates Matching Jurisdiction */}
        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-slate-900">
            Available Advocates Matching Location & Jurisdiction
          </h4>
          {matchingAdvocates.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {matchingAdvocates.map((adv) => (
                <div
                  key={adv.id}
                  className="p-4 rounded-lg border border-slate-200 bg-slate-50 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {adv.fullName}
                    </p>
                    <UserCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                  </div>
                  <p className="text-xs text-slate-600">
                    {adv.stateBarCouncil} · {adv.barCouncilId}
                  </p>
                  <p className="text-xs text-slate-500">
                    {adv.city}, {adv.state} · {adv.languages.join(', ')}
                  </p>
                  <p className="text-xs font-medium text-emerald-800">
                    On Duty · Phone & Video Available
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-600">
              No immediate city-matched duty advocate listed publicly; our Operations Control Room
              is coordinating regional High Court and District panel advocates.
            </p>
          )}
        </div>

        {/* Activity Log & Secure Communication */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-4 border-t border-slate-200">
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-slate-600" />
              Emergency Case Activity Log
            </h4>
            <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 max-h-72 overflow-y-auto bg-slate-50">
              {logs.length === 0 ? (
                <p className="p-4 text-xs text-slate-500">Awaiting operations log entries.</p>
              ) : (
                logs.map((entry) => (
                  <div key={entry.id} className="p-3.5 space-y-1 text-xs">
                    <div className="flex items-center justify-between text-slate-500">
                      <span className="font-semibold text-slate-900">{entry.status}</span>
                      <span className="font-mono tabular-nums">{entry.timestampLabel}</span>
                    </div>
                    <p className="text-slate-700 leading-relaxed">{entry.note}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-slate-900">
              Secure Case Communication
            </h4>
            <div className="border border-slate-200 rounded-lg bg-slate-50 flex flex-col h-72">
              <div className="flex-1 p-3.5 space-y-2.5 overflow-y-auto">
                {messages.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Share case updates, FIR numbers, or police station location notes securely with
                    our operations team.
                  </p>
                ) : (
                  messages.map((m) => (
                    <div
                      key={m.id}
                      className={`p-2.5 rounded-lg text-xs max-w-[90%] ${
                        m.senderRole === 'client'
                          ? 'bg-slate-900 text-white ml-auto'
                          : 'bg-white border border-slate-200 text-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4 opacity-75 mb-1">
                        <span className="font-semibold">{m.senderName}</span>
                        <span className="font-mono tabular-nums">{m.timestampLabel}</span>
                      </div>
                      <p className="leading-relaxed">{m.body}</p>
                    </div>
                  ))
                )}
              </div>
              <form
                onSubmit={handleSendMessage}
                className="p-2.5 border-t border-slate-200 bg-white flex items-center gap-2 rounded-b-lg"
              >
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  maxLength={FIELD_LIMITS.MESSAGE_BODY_MAX}
                  placeholder="Write an update or question..."
                  className="flex-1 text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
                <button
                  type="submit"
                  disabled={sendingMsg || !newMessage.trim()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  Send
                </button>
              </form>
            </div>
          </div>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>
            Saved requests appear inside your{' '}
            <Link href="/dashboard" className="text-slate-900 font-semibold underline">
              Client Case Dashboard
            </Link>
            .
          </span>
          <span>For immediate life danger, dial 112.</span>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
      <div className="p-4 rounded-lg bg-red-50 border border-red-200 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
        <div className="text-xs text-red-950 space-y-1">
          <p className="font-semibold">
            Emergency Safety Directive: Dial 112 for Immediate Threats to Life or Safety
          </p>
          <p className="leading-relaxed">
            LEGAL SHIELD is an independent private legal services platform—not police, court, or
            emergency response. We do not guarantee physical lawyer arrival or police station
            presence, nor can an advocate interrupt a lawful investigation.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-2.5">
          <label className="block text-sm font-semibold text-slate-900">
            1. Select Your Urgent Legal Issue
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {EMERGENCY_ISSUE_TYPES.map((item) => {
              const selected = issueType === item;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setIssueType(item)}
                  className={`text-left px-3.5 py-2.5 rounded-lg border text-xs font-medium transition-colors ${
                    selected
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400'
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>
        </div>

        <div className={`grid grid-cols-1 ${compact ? 'md:grid-cols-2' : 'md:grid-cols-3'} gap-4`}>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-800">
              Full Name *
            </label>
            <input
              type="text"
              required
              value={effectiveApplicantName}
              onChange={(e) => setApplicantName(e.target.value)}
              maxLength={FIELD_LIMITS.NAME_MAX}
              placeholder="e.g., Rohan Verma"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-800">
              Mobile Number (10 digits) *
            </label>
            <input
              type="tel"
              required
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              maxLength={FIELD_LIMITS.PHONE_MAX}
              placeholder="+91 98XXXXXXXX"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 tabular-nums"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-800">
              Preferred Language *
            </label>
            <select
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
            >
              {LANGUAGES_SUPPORTED.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-800">
              Current City *
            </label>
            <input
              type="text"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              maxLength={FIELD_LIMITS.CITY_MAX}
              placeholder="e.g., New Delhi, Mumbai, Bengaluru"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-800">
              State / UT *
            </label>
            <select
              value={stateName}
              onChange={(e) => setStateName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
            >
              {INDIAN_STATES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-800">
              Police Station (if relevant)
            </label>
            <input
              type="text"
              value={policeStation}
              onChange={(e) => setPoliceStation(e.target.value)}
              maxLength={FIELD_LIMITS.POLICE_STATION_MAX}
              placeholder="e.g., Connaught Place PS"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-800">
            Nature of Emergency *
          </label>
          <input
            type="text"
            required
            value={natureOfEmergency}
            onChange={(e) => setNatureOfEmergency(e.target.value)}
            maxLength={FIELD_LIMITS.EMERGENCY_NATURE_MAX}
            placeholder="e.g., Called to police station for questioning / Relative detained / Notice received"
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-800">
            Brief Description of Facts *
          </label>
          <textarea
            required
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={FIELD_LIMITS.DESCRIPTION_MAX}
            placeholder="Share key facts, time of incident, FIR/notice details if known. Do not share sensitive bank passwords or OTPs."
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        {/* Consent-Based Location Sharing */}
        <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-900">
              Optional Consent-Based Location Sharing
            </p>
            <p className="text-xs text-slate-600">
              {locationConsent && locationSummary
                ? locationSummary
                : 'Share approximate coordinates only with your explicit consent to help identify nearby jurisdiction advocates.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCaptureLocation}
            disabled={locating}
            className="inline-flex items-center gap-2 px-3.5 py-2 border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <MapPin className="w-3.5 h-3.5" />
            {locating
              ? 'Requesting...'
              : locationConsent
              ? 'Location Shared'
              : 'Share Location with Consent'}
          </button>
        </div>

        {formError && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
          <p className="text-xs text-slate-500">
            Generates a unique Emergency Case ID and matches available Bar Council verified
            advocates. Prefer chat?{' '}
            <a
              href={buildWhatsAppDeepLink('emergency', {
                issueType,
                city,
                state: stateName,
                policeStation,
                preferredLanguage,
              })}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Chat on WhatsApp"
              title="Chat on WhatsApp"
              className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:text-emerald-800 underline align-middle"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </a>
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-red-700 hover:bg-red-800 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <PhoneCall className="w-4 h-4" />
            {submitting ? 'Registering Case...' : 'GET URGENT LEGAL HELP – 24×7'}
          </button>
        </div>
      </form>
    </div>
  );
}

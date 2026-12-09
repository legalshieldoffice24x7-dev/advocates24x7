'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CalendarClock,
  CheckCircle2,
  ArrowRight,
  Users,
  Video,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '@/lib/firebase';
import { useFirebase } from '@/components/FirebaseProvider';
import {
  CheckInStatus,
  DEFAULT_EVENT_SESSIONS,
  EventSessionItem,
  EventSessionStatus,
  PortalIntent,
} from '@/lib/sessions-data';

export interface SessionRegistrationRow {
  id: string;
  registrationRef: string;
  sessionId: string;
  sessionTitle: string;
  attendanceMode: 'Online' | 'In-Person';
  portalIntent: PortalIntent;
  checkInStatus: CheckInStatus;
  createdAtMs: number;
}

interface PrePortalSessionGateProps {
  portalIntent: PortalIntent;
  children: React.ReactNode;
}

export function PrePortalSessionGate({
  portalIntent,
  children,
}: PrePortalSessionGateProps) {
  const { user, authReady, role, getIdToken } = useFirebase();

  const [dbSessions, setDbSessions] = useState<EventSessionItem[]>([]);
  const [registrations, setRegistrations] = useState<SessionRegistrationRow[]>([]);
  const [loadedRegistrations, setLoadedRegistrations] = useState(false);

  const [selectedSessionId, setSelectedSessionId] = useState<string>(
    portalIntent === 'Advocate Workspace'
      ? 'ses_advocate_orientation'
      : 'ses_citizen_onboarding'
  );
  const [attendanceMode, setAttendanceMode] = useState<'Online' | 'In-Person'>('Online');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [unlockedManually, setUnlockedManually] = useState(false);
  const [forceChangeView, setForceChangeView] = useState(false);

  useEffect(() => {
    const unsubSessions = onSnapshot(
      query(collection(db, 'eventSessions'), limit(25)),
      (snap) => {
        const list: EventSessionItem[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            sessionId: String(data.sessionId || d.id),
            title: String(data.title || 'Legal Shield Session'),
            category: data.category,
            description: String(data.description || ''),
            hostName: String(data.hostName || ''),
            city: String(data.city || ''),
            mode: data.mode || 'Online Live Session',
            scheduledDate: String(data.scheduledDate || ''),
            scheduledTime: String(data.scheduledTime || ''),
            durationMinutes: Number(data.durationMinutes || 30),
            capacity: Number(data.capacity || 150),
            status: (data.status as EventSessionStatus) || 'UPCOMING',
          };
        });
        setDbSessions(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'eventSessions')
    );

    return () => unsubSessions();
  }, []);

  const uid = user?.uid;
  const emailVerified = Boolean(user?.emailVerified);

  useEffect(() => {
    if (!authReady || !uid || !emailVerified) return;

    const qReg = query(
      collection(db, 'sessionRegistrations'),
      where('userId', '==', uid),
      limit(15)
    );

    const unsubReg = onSnapshot(
      qReg,
      (snap) => {
        const rows: SessionRegistrationRow[] = snap.docs
          .map((d) => {
            const data = d.data();
            const ts = data.createdAt?.toMillis ? data.createdAt.toMillis() : 0;
            return {
              id: d.id,
              registrationRef: String(data.registrationRef || d.id),
              sessionId: String(data.sessionId || ''),
              sessionTitle: String(data.sessionTitle || ''),
              attendanceMode:
                data.attendanceMode === 'In-Person' ? ('In-Person' as const) : ('Online' as const),
              portalIntent: (data.portalIntent as PortalIntent) || portalIntent,
              checkInStatus: (data.checkInStatus as CheckInStatus) || 'REGISTERED',
              createdAtMs: ts,
            };
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setRegistrations(rows);
        setLoadedRegistrations(true);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'sessionRegistrations')
    );

    return () => unsubReg();
  }, [authReady, uid, emailVerified, portalIntent]);

  const mergedSessions = useMemo(() => {
    const map = new Map<string, EventSessionItem>();
    for (const s of DEFAULT_EVENT_SESSIONS) {
      map.set(s.sessionId, s);
    }
    for (const s of dbSessions) {
      map.set(s.sessionId, s);
    }
    return Array.from(map.values()).filter((s) => s.status !== 'CANCELLED');
  }, [dbSessions]);

  const activeRegistration = useMemo(() => {
    return (
      registrations.find(
        (r) =>
          r.checkInStatus === 'CHECKED_IN' ||
          r.checkInStatus === 'REGISTERED' ||
          r.checkInStatus === 'ATTENDED'
      ) || null
    );
  }, [registrations]);

  const portalUnlocked =
    !forceChangeView && (unlockedManually || Boolean(activeRegistration));

  const handleConfirmSession = async (skipSession = false) => {
    if (!user) return;
    setSubmitting(true);
    setErrorMsg(null);
    const chosenSession =
      mergedSessions.find((s) => s.sessionId === selectedSessionId) || mergedSessions[0];

    try {
      const token = await getIdToken();
      if (!token) {
        setErrorMsg('Verified authentication session required. Please sign in again.');
        setSubmitting(false);
        return;
      }

      const res = await fetch('/api/v1/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'register',
          sessionId: chosenSession.sessionId,
          sessionTitle: chosenSession.title,
          attendeeName: user.displayName || 'Legal Shield User',
          attendeeEmail: user.email || '',
          attendeeRole: role,
          attendanceMode,
          portalIntent,
          checkInStatus: skipSession ? 'SKIPPED' : 'CHECKED_IN',
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Unable to confirm event session check-in.');
        setSubmitting(false);
        return;
      }

      setForceChangeView(false);
      setUnlockedManually(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Network error confirming event session.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!authReady || !user) {
    return <>{children}</>;
  }

  if (authReady && user && emailVerified && !loadedRegistrations && !unlockedManually) {
    return (
      <div className="p-6 rounded-xl bg-white border border-slate-200 text-xs text-slate-600">
        Verifying Pre-Portal Event Session status...
      </div>
    );
  }

  if (portalUnlocked) {
    return (
      <div className="space-y-6">
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-start sm:items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5 sm:mt-0" />
            <div className="space-y-0.5">
              <p className="font-semibold text-slate-900">
                {activeRegistration
                  ? `Pre-Portal Event Session Active · ${activeRegistration.sessionTitle}`
                  : `Portal Setup Active (${portalIntent})`}
              </p>
              <p className="text-slate-600">
                {activeRegistration
                  ? `Ref: ${activeRegistration.registrationRef} · Mode: ${activeRegistration.attendanceMode} · Status: ${activeRegistration.checkInStatus}`
                  : 'Urgent bypass enabled — you can join an orientation or legal clinic session anytime.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setForceChangeView(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 font-semibold rounded-lg"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Switch Session
            </button>
            <Link
              href="/sessions"
              className="px-3 py-1.5 bg-slate-900 text-white font-semibold rounded-lg hover:bg-slate-800"
            >
              All Event Sessions
            </Link>
          </div>
        </div>
        {children}
      </div>
    );
  }

  return (
    <div className="p-6 sm:p-8 rounded-xl bg-white border border-slate-200 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-semibold text-red-700 flex items-center gap-1.5">
            <CalendarClock className="w-4 h-4" />
            Step 1 Before Portal Setup · {portalIntent}
          </p>
          <h2 className="text-2xl font-bold text-slate-950">
            Select Your Pre-Portal Event Session
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Check in for a live orientation clinic or Bar Council procedural briefing before
            entering your {portalIntent} workspace. Urgent legal callers may skip directly to
            immediate portal access.
          </p>
        </div>

        <Link
          href="/sessions"
          className="text-xs font-semibold text-slate-900 underline shrink-0"
        >
          Open Full Event Sessions Schedule
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {mergedSessions.map((session) => {
          const selected = session.sessionId === selectedSessionId;
          return (
            <button
              key={session.sessionId}
              type="button"
              onClick={() => setSelectedSessionId(session.sessionId)}
              className={`text-left p-5 rounded-xl border transition-colors space-y-2.5 ${
                selected
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 text-slate-900 border-slate-200 hover:border-slate-400'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold opacity-80">{session.category}</span>
                <span
                  className={`font-mono font-bold ${
                    session.status === 'LIVE NOW'
                      ? selected
                        ? 'text-red-300'
                        : 'text-red-700'
                      : 'opacity-80'
                  }`}
                >
                  {session.status}
                </span>
              </div>
              <h3 className="text-sm font-bold leading-snug">{session.title}</h3>
              <p className="text-xs opacity-80 leading-relaxed">{session.description}</p>
              <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] opacity-85">
                <span className="inline-flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" /> {session.hostName}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" /> {session.city}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Video className="w-3.5 h-3.5" /> {session.scheduledDate} ·{' '}
                  {session.scheduledTime}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-slate-800">Attendance Mode</p>
          <div className="flex items-center gap-3 text-xs">
            {(['Online', 'In-Person'] as const).map((mode) => (
              <label key={mode} className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  name="prePortalAttendanceMode"
                  checked={attendanceMode === mode}
                  onChange={() => setAttendanceMode(mode)}
                />
                <span className="font-medium text-slate-800">{mode}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleConfirmSession(true)}
            className="px-4 py-2.5 border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold rounded-lg disabled:opacity-50"
          >
            Skip Session &amp; Enter Portal
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleConfirmSession(false)}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-red-700 hover:bg-red-800 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
          >
            {submitting
              ? 'Registering Check-In...'
              : `Check-In & Setup ${portalIntent}`}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {errorMsg && (
        <p className="text-xs text-red-700 font-medium">{errorMsg}</p>
      )}
    </div>
  );
}

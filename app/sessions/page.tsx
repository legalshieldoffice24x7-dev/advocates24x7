'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CalendarClock,
  CheckCircle2,
  MapPin,
  Users,
  Video,
  ArrowRight,
  LogIn,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { RolePortalNav } from '@/components/RolePortalNav';
import {
  CheckInStatus,
  DEFAULT_EVENT_SESSIONS,
  EVENT_SESSION_CATEGORIES,
  EventSessionCategory,
  EventSessionItem,
  PortalIntent,
} from '@/lib/sessions-data';

interface MyRegistrationItem {
  id: string;
  registrationRef: string;
  sessionId: string;
  sessionTitle: string;
  attendanceMode: 'Online' | 'In-Person';
  portalIntent: PortalIntent;
  checkInStatus: CheckInStatus;
  createdAtMs: number;
}

export default function EventSessionsPage() {
  const { user, role, openSignInModal, getIdToken } = useAuth();

  const [dbSessions, setDbSessions] = useState<EventSessionItem[]>([]);
  const [myRegistrations, setMyRegistrations] = useState<MyRegistrationItem[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | EventSessionCategory>('ALL');

  const [selectedSessionId, setSelectedSessionId] = useState<string>(
    DEFAULT_EVENT_SESSIONS[0].sessionId
  );
  const [attendanceMode, setAttendanceMode] = useState<'Online' | 'In-Person'>('Online');
  const [portalIntent, setPortalIntent] = useState<PortalIntent>('Client Portal');
  const [submitting, setSubmitting] = useState(false);
  const [confirmationRef, setConfirmationRef] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchSessionsData = useCallback(async () => {
    const token = await getIdToken();
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch('/api/v1/sessions', { headers, cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    if (Array.isArray(data.sessions)) {
      setDbSessions(data.sessions as EventSessionItem[]);
    }
    if (Array.isArray(data.myRegistrations)) {
      setMyRegistrations(
        data.myRegistrations.map((item: Record<string, unknown>) => ({
          id: String(item.registrationRef || item.id),
          registrationRef: String(item.registrationRef || item.id),
          sessionId: String(item.sessionId || ''),
          sessionTitle: String(item.sessionTitle || ''),
          attendanceMode:
            item.attendanceMode === 'In-Person'
              ? ('In-Person' as const)
              : ('Online' as const),
          portalIntent: (item.portalIntent as PortalIntent) || 'Client Portal',
          checkInStatus: (item.checkInStatus as CheckInStatus) || 'REGISTERED',
          createdAtMs: item.createdAt ? new Date(String(item.createdAt)).getTime() : 0,
        }))
      );
    } else {
      setMyRegistrations([]);
    }
  }, [getIdToken]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchSessionsData();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchSessionsData, user?.uid]);

  const mergedSessions = useMemo(() => {
    const map = new Map<string, EventSessionItem>();
    for (const s of DEFAULT_EVENT_SESSIONS) {
      map.set(s.sessionId, s);
    }
    for (const s of dbSessions) {
      map.set(s.sessionId, s);
    }
    const all = Array.from(map.values());
    if (categoryFilter === 'ALL') return all;
    return all.filter((s) => s.category === categoryFilter);
  }, [dbSessions, categoryFilter]);

  const selectedSession =
    mergedSessions.find((s) => s.sessionId === selectedSessionId) ||
    mergedSessions[0] ||
    DEFAULT_EVENT_SESSIONS[0];

  const handleRegisterSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setConfirmationRef(null);

    let activeUser = user;
    let activeToken = await getIdToken();
    if (!activeUser || !activeToken) {
      const authRes = await openSignInModal({
        promptMessage:
          'Sign in or create an account to register and check in for this Legal Shield event session.',
      });
      if (!authRes) return;
      activeUser = authRes.user;
      activeToken = authRes.token;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${activeToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'register',
          sessionId: selectedSession.sessionId,
          sessionTitle: selectedSession.title,
          attendeeName: activeUser.displayName || 'Legal Shield Attendee',
          attendeeEmail: activeUser.email || '',
          attendeeRole: activeUser.role || role,
          attendanceMode,
          portalIntent,
          checkInStatus: 'CHECKED_IN',
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Unable to register for this event session.');
        setSubmitting(false);
        return;
      }

      setConfirmationRef(data.registrationRef);
      await fetchSessionsData();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to submit event registration.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateCheckIn = async (registrationRef: string, nextStatus: CheckInStatus) => {
    const token = await getIdToken();
    if (!token) return;
    const res = await fetch('/api/v1/sessions', {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        target: 'registration',
        registrationRef,
        checkInStatus: nextStatus,
      }),
    });
    if (res.ok) {
      await fetchSessionsData();
    }
  };

  const targetPortalHref =
    portalIntent === 'Advocate Workspace'
      ? '/advocate-portal'
      : portalIntent === 'Operations Control Room'
      ? '/operations'
      : '/dashboard';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <RolePortalNav />

      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div className="space-y-2 max-w-3xl">
          <p className="text-xs font-semibold text-red-700 flex items-center gap-1.5">
            <CalendarClock className="w-4 h-4" />
            Pre-Portal Legal Clinics &amp; Onboarding Event Sessions
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-950">
            Event Sessions Before Portal Setup
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Attend a brief educational orientation, BNSS police-rights clinic, or Bar Council
            advocate duty session before setting up your Client or Advocate portal. No outcome
            guarantees; educational guidance strictly compliant with Indian law.
          </p>
        </div>

        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg shrink-0"
        >
          Proceed to Client Portal
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setCategoryFilter('ALL')}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
            categoryFilter === 'ALL'
              ? 'bg-slate-900 text-white'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          All Event Sessions
        </button>
        {EVENT_SESSION_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
              categoryFilter === cat
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Session Catalog */}
        <div className="lg:col-span-7 space-y-4">
          {mergedSessions.map((session) => {
            const active = session.sessionId === selectedSession.sessionId;
            return (
              <div
                key={session.sessionId}
                onClick={() => setSelectedSessionId(session.sessionId)}
                className={`p-5 rounded-xl border cursor-pointer transition-colors space-y-3 ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-900 border-slate-200 hover:border-slate-400'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold opacity-80">{session.category}</span>
                  <span
                    className={`font-mono font-bold ${
                      session.status === 'LIVE NOW'
                        ? active
                          ? 'text-red-300'
                          : 'text-red-700'
                        : 'opacity-80'
                    }`}
                  >
                    {session.status}
                  </span>
                </div>
                <h2 className="text-lg font-bold">{session.title}</h2>
                <p className="text-xs opacity-85 leading-relaxed">{session.description}</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-xs opacity-85">
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 shrink-0" />
                    {session.hostName}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    {session.city}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Video className="w-3.5 h-3.5 shrink-0" />
                    {session.scheduledDate} · {session.scheduledTime}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Pre-Portal Check-In Form & Active Registrations */}
        <div className="lg:col-span-5 space-y-6">
          <form
            onSubmit={handleRegisterSession}
            className="p-6 rounded-xl bg-white border border-slate-200 space-y-5"
          >
            <div className="space-y-1 pb-4 border-b border-slate-200">
              <p className="text-xs font-semibold text-slate-500">Selected Event Session</p>
              <h2 className="text-lg font-bold text-slate-950">{selectedSession.title}</h2>
              <p className="text-xs text-slate-600">
                {selectedSession.mode} · {selectedSession.durationMinutes} mins · Capacity{' '}
                {selectedSession.capacity}
              </p>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-800">
                Attendance Mode
              </label>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                {(['Online', 'In-Person'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setAttendanceMode(mode)}
                    className={`px-3 py-2 rounded-lg border font-semibold ${
                      attendanceMode === mode
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-800">
                Portal Destination After Session
              </label>
              <select
                value={portalIntent}
                onChange={(e) => setPortalIntent(e.target.value as PortalIntent)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="Client Portal">Client Portal (/dashboard)</option>
                <option value="Advocate Workspace">Advocate Workspace (/advocate-portal)</option>
                <option value="Operations Control Room">
                  Operations Control Room (/operations)
                </option>
              </select>
            </div>

            {errorMsg && <p className="text-xs text-red-700 font-medium">{errorMsg}</p>}

            {confirmationRef && (
              <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 space-y-2 text-xs text-emerald-950">
                <p className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  Event Session Check-In Confirmed
                </p>
                <p className="font-mono">Registration Ref: {confirmationRef}</p>
                <Link
                  href={targetPortalHref}
                  className="inline-flex items-center gap-1.5 font-semibold text-emerald-900 underline pt-1"
                >
                  Continue to {portalIntent}
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-red-700 hover:bg-red-800 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
            >
              {!user ? (
                <>
                  <LogIn className="w-4 h-4" />
                  Sign In to Register &amp; Check-In
                </>
              ) : submitting ? (
                'Recording Session Check-In...'
              ) : (
                <>
                  Register &amp; Check-In for Event Session
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {user && (
            <div className="p-6 rounded-xl bg-white border border-slate-200 space-y-4">
              <h3 className="text-base font-bold text-slate-950">
                My Pre-Portal Event Registrations
              </h3>
              {myRegistrations.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No event session check-ins recorded yet under {user.email}.
                </p>
              ) : (
                <div className="space-y-3">
                  {myRegistrations.map((reg) => (
                    <div
                      key={reg.id}
                      className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-slate-900">
                          {reg.registrationRef}
                        </span>
                        <span className="font-semibold text-emerald-800">
                          {reg.checkInStatus}
                        </span>
                      </div>
                      <p className="font-semibold text-slate-950">{reg.sessionTitle}</p>
                      <p className="text-slate-600">
                        {reg.attendanceMode} · Target: {reg.portalIntent}
                      </p>
                      {reg.checkInStatus !== 'ATTENDED' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateCheckIn(reg.registrationRef, 'ATTENDED')}
                          className="px-3 py-1 bg-slate-900 text-white rounded-md font-semibold"
                        >
                          Mark Session Attended
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

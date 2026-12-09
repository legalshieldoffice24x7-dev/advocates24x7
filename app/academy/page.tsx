'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  GraduationCap,
  Scale,
  MapPin,
  Video,
  CheckCircle2,
  Lock,
  LogIn,
  ArrowRight,
  Clock,
  Users,
  ShieldCheck,
  MessageCircle,
} from 'lucide-react';
import { buildWhatsAppDeepLink } from '@/lib/whatsapp-config';
import { collection, doc, getDoc, limit, onSnapshot, query, where } from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '@/lib/firebase';
import { useFirebase } from '@/components/FirebaseProvider';
import { RolePortalNav } from '@/components/RolePortalNav';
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
import { ADVOCATES, STATE_BAR_COUNCILS } from '@/lib/advocates-data';

interface MyAcademyEnrollment {
  id: string;
  enrollmentRef: string;
  sessionId: string;
  sessionTitle: string;
  barCouncilId: string;
  stateBarCouncil: string;
  practiceCity: string;
  attendanceMode: 'Online Live' | 'Offline Classroom';
  status: AcademyEnrollmentStatus;
  createdAtMs: number;
}

export default function AdvocatesAcademyPage() {
  const {
    user,
    authReady,
    isAdvocate,
    isCoordinator,
    isAdmin,
    linkedAdvocateId,
    signInWithGoogle,
    getIdToken,
  } = useFirebase();

  const canAccessAcademy = isAdvocate || isCoordinator || isAdmin;

  const [dbSessions, setDbSessions] = useState<AcademySessionItem[]>([]);
  const [facultyFilter, setFacultyFilter] = useState<'ALL' | AcademyFacultyTier>('ALL');
  const [formatFilter, setFormatFilter] = useState<'ALL' | AcademySessionFormat>('ALL');
  const [selectedSessionId, setSelectedSessionId] = useState<string>(
    DEFAULT_ACADEMY_SESSIONS[0].sessionId
  );

  const [myEnrollments, setMyEnrollments] = useState<MyAcademyEnrollment[]>([]);
  const [advocateName, setAdvocateName] = useState('');
  const [barCouncilId, setBarCouncilId] = useState('');
  const [stateBarCouncil, setStateBarCouncil] = useState<string>(STATE_BAR_COUNCILS[0]);
  const [practiceCity, setPracticeCity] = useState('New Delhi');
  const [attendanceMode, setAttendanceMode] = useState<'Online Live' | 'Offline Classroom'>(
    'Online Live'
  );

  const [submitting, setSubmitting] = useState(false);
  const [confirmedRef, setConfirmedRef] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onSnapshot(
      query(collection(db, 'academySessions'), limit(30)),
      (snap) => {
        setDbSessions(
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

    return () => unsub();
  }, []);

  const uid = user?.uid;
  const emailVerified = Boolean(user?.emailVerified);

  useEffect(() => {
    if (!authReady || !uid || !emailVerified || !canAccessAcademy) return;

    let cancelled = false;
    const matchedAdv = ADVOCATES.find((a) => a.id === linkedAdvocateId);

    getDoc(doc(db, 'verifiedAdvocates', uid))
      .then((snap) => {
        if (cancelled) return;
        const data = snap.exists() ? snap.data() : null;
        setAdvocateName((prev) =>
          prev ||
          (typeof data?.fullName === 'string' && data.fullName) ||
          user?.displayName ||
          matchedAdv?.fullName ||
          ''
        );
        setBarCouncilId((prev) =>
          prev ||
          (typeof data?.barCouncilId === 'string' && data.barCouncilId) ||
          matchedAdv?.barCouncilId ||
          ''
        );
        if (matchedAdv?.stateBarCouncil) {
          setStateBarCouncil(matchedAdv.stateBarCouncil);
        }
        if (matchedAdv?.city) {
          setPracticeCity(matchedAdv.city);
        }
      })
      .catch(() => {
        // Fallback to user profile details if verifiedAdvocates record is coordinator-only
        if (cancelled) return;
        setAdvocateName((prev) => prev || user?.displayName || '');
      });

    const qEnroll = query(
      collection(db, 'academyEnrollments'),
      where('userId', '==', uid),
      limit(25)
    );

    const unsubEnroll = onSnapshot(
      qEnroll,
      (snap) => {
        const list: MyAcademyEnrollment[] = snap.docs
          .map((d) => {
            const data = d.data();
            const ts = data.createdAt?.toMillis ? data.createdAt.toMillis() : 0;
            return {
              id: d.id,
              enrollmentRef: String(data.enrollmentRef || d.id),
              sessionId: String(data.sessionId || ''),
              sessionTitle: String(data.sessionTitle || ''),
              barCouncilId: String(data.barCouncilId || ''),
              stateBarCouncil: String(data.stateBarCouncil || ''),
              practiceCity: String(data.practiceCity || ''),
              attendanceMode:
                data.attendanceMode === 'Offline Classroom'
                  ? ('Offline Classroom' as const)
                  : ('Online Live' as const),
              status: (data.status as AcademyEnrollmentStatus) || 'ENROLLED',
              createdAtMs: ts,
            };
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setMyEnrollments(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'academyEnrollments')
    );

    return () => {
      cancelled = true;
      unsubEnroll();
    };
  }, [authReady, uid, emailVerified, canAccessAcademy, linkedAdvocateId, user?.displayName]);

  const mergedSessions = useMemo(() => {
    const map = new Map<string, AcademySessionItem>();
    for (const s of DEFAULT_ACADEMY_SESSIONS) {
      map.set(s.sessionId, s);
    }
    for (const s of dbSessions) {
      map.set(s.sessionId, s);
    }
    return Array.from(map.values()).filter((s) => {
      if (facultyFilter !== 'ALL' && s.facultyTier !== facultyFilter) return false;
      if (formatFilter !== 'ALL' && s.format !== formatFilter) return false;
      return true;
    });
  }, [dbSessions, facultyFilter, formatFilter]);

  const selectedSession =
    mergedSessions.find((s) => s.sessionId === selectedSessionId) ||
    mergedSessions[0] ||
    DEFAULT_ACADEMY_SESSIONS[0];

  const handleSelectSession = (session: AcademySessionItem) => {
    setSelectedSessionId(session.sessionId);
    if (session.format === 'Offline Classroom') {
      setAttendanceMode('Offline Classroom');
    } else if (session.format === 'Online Live') {
      setAttendanceMode('Online Live');
    }
  };

  const handleEnrollSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setConfirmedRef(null);

    if (!user) {
      await signInWithGoogle();
      return;
    }

    if (!canAccessAcademy) {
      setErrorMsg(
        'Advocates Academy is restricted to Bar Council verified Advocates. Complete verification at /advocates/enroll first.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const token = await getIdToken();
      if (!token) {
        setErrorMsg('Verified Google session token required.');
        setSubmitting(false);
        return;
      }

      const res = await fetch('/api/v1/academy', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'enroll',
          sessionId: selectedSession.sessionId,
          sessionTitle: selectedSession.title,
          advocateName: advocateName.trim() || user.displayName || 'Verified Advocate',
          barCouncilId: barCouncilId.trim(),
          stateBarCouncil,
          practiceCity: practiceCity.trim(),
          attendanceMode,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Unable to complete Advocates Academy enrollment.');
        setSubmitting(false);
        return;
      }

      setConfirmedRef(data.enrollmentRef);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to submit Academy enrollment.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateEnrollmentStatus = async (
    enrollmentRef: string,
    status: AcademyEnrollmentStatus
  ) => {
    const token = await getIdToken();
    if (!token) return;
    await fetch('/api/v1/academy', {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        target: 'enrollment',
        enrollmentRef,
        status,
      }),
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <RolePortalNav />

      {/* Advocates-Only Academy Hero Banner */}
      <div className="p-7 sm:p-9 rounded-2xl bg-slate-950 text-white border border-slate-800 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="inline-flex items-center gap-2 text-xs font-semibold text-amber-300">
            <GraduationCap className="w-4 h-4 shrink-0" />
            Advocates-Only Practical Advocacy Training · Online Live &amp; Offline Classrooms
          </p>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-slate-900 border border-slate-700 text-xs font-semibold text-emerald-300">
            <ShieldCheck className="w-3.5 h-3.5" />
            Bar Council Verified Cohort Only
          </span>
        </div>

        <div className="max-w-3xl space-y-2.5">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
            LEGAL SHIELD Advocates Academy
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            Practical litigation clinics, trial cross-examination workshops, SLP drafting labs,
            and BNSS/BSA advocacy sessions conducted strictly for enrolled Advocates by{' '}
            <strong className="text-white">Ex-Judicial Officers</strong>,{' '}
            <strong className="text-white">Supreme Court Senior Advocates</strong>, and{' '}
            <strong className="text-white">High Court Senior Advocates</strong>.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 text-xs">
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
            <p className="font-bold text-white flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5 text-amber-300" />
              Ex-Judicial Officers Bench Faculty
            </p>
            <p className="text-slate-300 leading-relaxed">
              Former District &amp; Sessions Judges and Magistrates teaching bench psychology, trial
              objections, and civil decree execution.
            </p>
          </div>
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
            <p className="font-bold text-white flex items-center gap-1.5">
              <GraduationCap className="w-3.5 h-3.5 text-amber-300" />
              Supreme Court Senior Advocates
            </p>
            <p className="text-slate-300 leading-relaxed">
              Special Leave Petition (SLP) architecture, List of Dates discipline, and 3-minute
              admission oral advocacy labs.
            </p>
          </div>
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
            <p className="font-bold text-white flex items-center gap-1.5">
              <Video className="w-3.5 h-3.5 text-amber-300" />
              High Court Senior Advocates
            </p>
            <p className="text-slate-300 leading-relaxed">
              Interactive writ drafting, BNSS Section 528 quashing, bail strategy, and Section
              9/34 commercial arbitration moots.
            </p>
          </div>
        </div>
      </div>

      {/* Filters: Faculty Tier & Mode */}
      <div className="p-5 rounded-xl bg-white border border-slate-200 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-slate-500">Filter by Senior Faculty Tier</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setFacultyFilter('ALL')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  facultyFilter === 'ALL'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                All Faculty
              </button>
              {ACADEMY_FACULTY_TIERS.map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setFacultyFilter(tier)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    facultyFilter === tier
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {tier}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-slate-500">Filter by Delivery Mode</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setFormatFilter('ALL')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  formatFilter === 'ALL'
                    ? 'bg-red-700 text-white'
                    : 'bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                All Formats
              </button>
              {ACADEMY_FORMATS.map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setFormatFilter(fmt)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    formatFilter === fmt
                      ? 'bg-red-700 text-white'
                      : 'bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main Split: Practical Curriculum + Advocates-Only Enrollment Desk */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Curriculum List */}
        <div className="lg:col-span-7 space-y-4">
          {mergedSessions.length === 0 ? (
            <div className="p-6 rounded-xl bg-white border border-slate-200 text-sm text-slate-600">
              No practical Academy sessions match the selected filters.
            </div>
          ) : (
            mergedSessions.map((session) => {
              const active = session.sessionId === selectedSession.sessionId;
              return (
                <div
                  key={session.sessionId}
                  onClick={() => handleSelectSession(session)}
                  className={`p-5 rounded-xl border cursor-pointer transition-colors space-y-3 ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-900 border-slate-200 hover:border-slate-400'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold opacity-90">
                      {session.facultyTier} · {session.format}
                    </span>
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

                  <div className="space-y-1">
                    <h2 className="text-lg font-bold leading-snug">{session.title}</h2>
                    <p className="text-xs font-semibold opacity-90">
                      Faculty: {session.facultyName} — {session.facultyTitle}
                    </p>
                  </div>

                  <p className="text-xs opacity-85 leading-relaxed">{session.curriculumNotes}</p>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-xs opacity-85">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      {session.cityVenue}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      {session.scheduledDate} · {session.scheduledTime} ({session.durationMinutes}m)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 shrink-0" />
                      Seat Cap: {session.seatCapacity} Advocates
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right Column: Advocates-Only Enrollment Desk & Active Passes */}
        <div className="lg:col-span-5 space-y-6">
          <div className="p-6 rounded-xl bg-white border border-slate-200 space-y-5">
            <div className="space-y-1 pb-4 border-b border-slate-200">
              <p className="text-xs font-semibold text-red-700">
                Advocates-Only Practical Seat Enrollment
              </p>
              <h2 className="text-lg font-bold text-slate-950">{selectedSession.title}</h2>
              <p className="text-xs text-slate-600">
                Led by {selectedSession.facultyName} ({selectedSession.facultyTier})
              </p>
            </div>

            {!user ? (
              <div className="space-y-4">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Enrollment in LEGAL SHIELD Advocates Academy is restricted exclusively to Bar
                  Council enrolled Advocates. Sign in with your verified Advocate Google account to
                  reserve an Online Live or Offline Classroom seat.
                </p>
                <button
                  type="button"
                  onClick={signInWithGoogle}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg"
                >
                  <LogIn className="w-4 h-4" />
                  Sign In with Verified Advocate Account
                </button>
              </div>
            ) : !canAccessAcademy ? (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-3 text-xs text-amber-950">
                <p className="font-bold flex items-center gap-2">
                  <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                  Advocates-Only Access Control
                </p>
                <p className="leading-relaxed">
                  Signed in as <strong>{user.email}</strong> (Role: Client). Advocates Academy
                  practical sessions by Ex-Judicial Officers and Senior Advocates are restricted
                  strictly to verified Advocates with an approved State Bar Council enrolment.
                </p>
                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <Link
                    href="/advocates/enroll"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg"
                  >
                    Submit Bar Enrolment Verification
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    href="/sessions"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-white border border-amber-300 text-amber-950 font-semibold rounded-lg hover:bg-amber-100"
                  >
                    Public Legal Clinics
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleEnrollSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-800">
                    Enrolled Advocate Name
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={advocateName}
                    onChange={(e) => setAdvocateName(e.target.value)}
                    placeholder="Adv. Full Name"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-800">
                      Bar Council Enrolment ID
                    </label>
                    <input
                      type="text"
                      required
                      minLength={3}
                      value={barCouncilId}
                      onChange={(e) => setBarCouncilId(e.target.value)}
                      placeholder="e.g., D/2418/2014"
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-800">
                      Practice City
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={practiceCity}
                      onChange={(e) => setPracticeCity(e.target.value)}
                      placeholder="e.g., New Delhi"
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-800">
                    State Bar Council
                  </label>
                  <select
                    value={stateBarCouncil}
                    onChange={(e) => setStateBarCouncil(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {STATE_BAR_COUNCILS.map((sbc) => (
                      <option key={sbc} value={sbc}>
                        {sbc}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-800">
                    Session Attendance Format
                  </label>
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    {(['Online Live', 'Offline Classroom'] as const).map((mode) => (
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

                {errorMsg && <p className="text-xs text-red-700 font-medium">{errorMsg}</p>}

                {confirmedRef && (
                  <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 space-y-2 text-xs text-emerald-950">
                    <p className="font-bold flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                      Advocates Academy Enrollment Confirmed
                    </p>
                    <p className="font-mono">Enrollment Pass: {confirmedRef}</p>
                    <p className="text-emerald-800">
                      Mode: {attendanceMode} · Seat reserved under Bar ID {barCouncilId}.
                    </p>
                    <a
                      href={buildWhatsAppDeepLink('academy', {
                        sessionTitle: selectedSession.title,
                        barCouncilId,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Connect via WhatsApp"
                      title="Connect via WhatsApp"
                      className="inline-flex items-center gap-1.5 font-semibold text-emerald-900 underline"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WhatsApp
                    </a>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={
                    submitting ||
                    selectedSession.status === 'COMPLETED' ||
                    selectedSession.status === 'CANCELLED'
                  }
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-red-700 hover:bg-red-800 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
                >
                  {submitting ? (
                    'Confirming Advocate Enrollment...'
                  ) : (
                    <>
                      Enroll in Practical Session ({attendanceMode})
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            )}
          </div>

          {user && canAccessAcademy && (
            <div className="p-6 rounded-xl bg-white border border-slate-200 space-y-4">
              <h3 className="text-base font-bold text-slate-950">
                My Academy Session Enrollments ({myEnrollments.length})
              </h3>
              {myEnrollments.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No practical Academy sessions enrolled yet under {user.email}.
                </p>
              ) : (
                <div className="space-y-3">
                  {myEnrollments.map((item) => (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-slate-900">
                          {item.enrollmentRef}
                        </span>
                        <span className="font-semibold text-emerald-800">{item.status}</span>
                      </div>
                      <p className="font-semibold text-slate-950">{item.sessionTitle}</p>
                      <p className="text-slate-600">
                        {item.attendanceMode} · Bar ID {item.barCouncilId} ({item.practiceCity})
                      </p>
                      {(item.status === 'ENROLLED' || item.status === 'CONFIRMED') && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateEnrollmentStatus(item.enrollmentRef, 'ATTENDED')
                            }
                            className="px-3 py-1 bg-slate-900 text-white rounded-md font-semibold"
                          >
                            Mark Attended
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateEnrollmentStatus(item.enrollmentRef, 'CANCELLED')
                            }
                            className="px-3 py-1 border border-slate-300 text-slate-700 rounded-md font-semibold hover:bg-white"
                          >
                            Cancel Seat
                          </button>
                        </div>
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

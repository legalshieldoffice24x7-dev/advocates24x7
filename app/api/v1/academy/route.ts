import { NextRequest, NextResponse } from 'next/server';
import {
  ACADEMY_FACULTY_TIERS,
  ACADEMY_FORMATS,
  AcademyEnrollmentStatus,
  AcademyFacultyTier,
  AcademySessionFormat,
  AcademySessionStatus,
  DEFAULT_ACADEMY_SESSIONS,
} from '@/lib/academy-data';
import { getStore, persistStore, sortDescByCreatedAt } from '@/lib/app-store';
import { verifySessionBearerToken } from '@/lib/server-auth';
import {
  FIELD_LIMITS,
  VALID_ID_REGEX,
  generateCaseRef,
  sanitizeString,
} from '@/lib/validation';

const VALID_ACADEMY_STATUSES: AcademySessionStatus[] = [
  'OPEN',
  'LIVE NOW',
  'FULL',
  'COMPLETED',
  'CANCELLED',
];

const VALID_ENROLLMENT_STATUSES: AcademyEnrollmentStatus[] = [
  'ENROLLED',
  'CONFIRMED',
  'ATTENDED',
  'CANCELLED',
];

const VALID_ATTENDANCE_MODES = ['Online Live', 'Offline Classroom'] as const;

export async function GET(req: NextRequest) {
  const caller = await verifySessionBearerToken(req);
  const facultyTierFilter = req.nextUrl.searchParams.get('facultyTier')?.trim() || '';
  const formatFilter = req.nextUrl.searchParams.get('format')?.trim() || '';
  const statusFilter = req.nextUrl.searchParams.get('status')?.trim() || '';
  const scopeAll = req.nextUrl.searchParams.get('scope') === 'all';

  const store = getStore();
  let sessions = Object.values(store.academySessions);
  if (facultyTierFilter) {
    sessions = sessions.filter((s) => s.facultyTier === facultyTierFilter);
  }
  if (formatFilter) {
    sessions = sessions.filter((s) => s.format === formatFilter);
  }
  if (statusFilter) {
    sessions = sessions.filter((s) => s.status === statusFilter);
  }

  let enrollments: ReturnType<typeof sortDescByCreatedAt> = [];
  let enrollmentNotice: string | undefined;

  if (caller && caller.emailVerified) {
    const isAllowed =
      caller.role === 'advocate' ||
      caller.role === 'coordinator' ||
      caller.role === 'admin';
    if (!isAllowed) {
      enrollmentNotice =
        'Advocates-only access required: Bar Council verification or Operations role needed to view Academy enrollments.';
    } else if (scopeAll && caller.role !== 'coordinator' && caller.role !== 'admin') {
      enrollmentNotice =
        'Coordinator or Admin role required to view all Academy enrollments.';
    } else {
      const rows = Object.values(store.academyEnrollments).filter((e) =>
        scopeAll ? true : e.userId === caller.uid
      );
      enrollments = sortDescByCreatedAt(rows).slice(0, 40);
    }
  }

  return NextResponse.json({
    count: sessions.length,
    sessions,
    authenticated: Boolean(caller && caller.emailVerified),
    enrollments,
    ...(enrollmentNotice ? { enrollmentNotice } : {}),
  });
}

export async function POST(req: NextRequest) {
  const caller = await verifySessionBearerToken(req);
  if (!caller || !caller.emailVerified) {
    return NextResponse.json(
      { error: 'Unauthorized: Verified session Bearer token required.' },
      { status: 401 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const store = getStore();
  const action = typeof body.action === 'string' ? body.action.trim() : 'enroll';

  if (action === 'seed_defaults') {
    if (caller.role !== 'coordinator' && caller.role !== 'admin') {
      return NextResponse.json(
        { error: 'Forbidden: Operations Coordinator or Admin role required.' },
        { status: 403 }
      );
    }
    const now = new Date().toISOString();
    for (const s of DEFAULT_ACADEMY_SESSIONS) {
      store.academySessions[s.sessionId] = {
        ...s,
        createdBy: caller.uid,
        createdAt: store.academySessions[s.sessionId]?.createdAt || now,
        updatedAt: now,
      };
    }
    persistStore();
    return NextResponse.json({ seeded: true, count: DEFAULT_ACADEMY_SESSIONS.length });
  }

  if (action === 'create_session') {
    if (caller.role !== 'coordinator' && caller.role !== 'admin') {
      return NextResponse.json(
        { error: 'Forbidden: Operations Coordinator or Admin role required to publish Academy sessions.' },
        { status: 403 }
      );
    }

    const rawSessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
    const sessionId =
      rawSessionId && VALID_ID_REGEX.test(rawSessionId)
        ? sanitizeString(rawSessionId, 64)
        : `acad_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const facultyName = typeof body.facultyName === 'string' ? body.facultyName.trim() : '';
    const facultyTitle = typeof body.facultyTitle === 'string' ? body.facultyTitle.trim() : '';
    const facultyTier = typeof body.facultyTier === 'string' ? body.facultyTier.trim() : '';
    const practiceFocus = typeof body.practiceFocus === 'string' ? body.practiceFocus.trim() : '';
    const format = typeof body.format === 'string' ? body.format.trim() : 'Online Live';
    const cityVenue = typeof body.cityVenue === 'string' ? body.cityVenue.trim() : '';
    const scheduledDate = typeof body.scheduledDate === 'string' ? body.scheduledDate.trim() : '';
    const scheduledTime = typeof body.scheduledTime === 'string' ? body.scheduledTime.trim() : '';
    const durationMinutes = Number.parseInt(String(body.durationMinutes || '90'), 10);
    const seatCapacity = Number.parseInt(String(body.seatCapacity || '100'), 10);
    const curriculumNotes =
      typeof body.curriculumNotes === 'string' ? body.curriculumNotes.trim() : '';
    const status =
      typeof body.status === 'string' &&
      VALID_ACADEMY_STATUSES.includes(body.status.trim() as AcademySessionStatus)
        ? (body.status.trim() as AcademySessionStatus)
        : 'OPEN';

    if (
      title.length < 3 ||
      facultyName.length < 2 ||
      facultyTitle.length < 3 ||
      !ACADEMY_FACULTY_TIERS.includes(facultyTier as AcademyFacultyTier) ||
      practiceFocus.length < 2 ||
      !ACADEMY_FORMATS.includes(format as AcademySessionFormat) ||
      cityVenue.length < 2 ||
      scheduledDate.length < 2 ||
      scheduledTime.length < 2 ||
      Number.isNaN(durationMinutes) ||
      durationMinutes < 15 ||
      durationMinutes > 480 ||
      Number.isNaN(seatCapacity) ||
      seatCapacity < 5 ||
      seatCapacity > 500 ||
      curriculumNotes.length < 10
    ) {
      return NextResponse.json(
        {
          error:
            'Valid session title, faculty name/title/tier, practiceFocus, format, venue, schedule, duration (15-480), capacity (5-500), and curriculumNotes (>=10 chars) are required.',
        },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    store.academySessions[sessionId] = {
      sessionId,
      title: sanitizeString(title, FIELD_LIMITS.SESSION_TITLE_MAX),
      facultyName: sanitizeString(facultyName, FIELD_LIMITS.NAME_MAX),
      facultyTitle: sanitizeString(facultyTitle, 160),
      facultyTier: facultyTier as AcademyFacultyTier,
      practiceFocus: sanitizeString(practiceFocus, FIELD_LIMITS.PRACTICE_AREA_MAX),
      format: format as AcademySessionFormat,
      cityVenue: sanitizeString(cityVenue, 160),
      scheduledDate: sanitizeString(scheduledDate, 40),
      scheduledTime: sanitizeString(scheduledTime, 32),
      durationMinutes,
      seatCapacity,
      curriculumNotes: sanitizeString(curriculumNotes, FIELD_LIMITS.ACADEMY_CURRICULUM_MAX),
      status,
      createdBy: caller.uid,
      createdAt: now,
      updatedAt: now,
    };
    persistStore();

    return NextResponse.json(
      {
        created: true,
        sessionId,
        status,
      },
      { status: 201 }
    );
  }

  // Advocates-Only enrollment enforcement
  if (
    caller.role !== 'advocate' &&
    caller.role !== 'coordinator' &&
    caller.role !== 'admin'
  ) {
    return NextResponse.json(
      {
        error:
          'Advocates-Only Restriction: Enrollment requires a Bar Council verified Advocate account or Operations Coordinator approval.',
      },
      { status: 403 }
    );
  }

  const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
  if (!sessionId || !VALID_ID_REGEX.test(sessionId) || sessionId.length < 3 || sessionId.length > 64) {
    return NextResponse.json({ error: 'Valid sessionId is required.' }, { status: 400 });
  }

  const matchedSession =
    store.academySessions[sessionId] ||
    DEFAULT_ACADEMY_SESSIONS.find((s) => s.sessionId === sessionId);
  const rawTitle = typeof body.sessionTitle === 'string' ? body.sessionTitle.trim() : '';
  const sessionTitle = matchedSession?.title || rawTitle;
  if (!matchedSession && sessionTitle.length < 3) {
    return NextResponse.json({ error: 'Unknown Academy sessionId.' }, { status: 400 });
  }

  const barCouncilId = typeof body.barCouncilId === 'string' ? body.barCouncilId.trim() : '';
  const stateBarCouncil =
    typeof body.stateBarCouncil === 'string' ? body.stateBarCouncil.trim() : '';
  const practiceCity = typeof body.practiceCity === 'string' ? body.practiceCity.trim() : '';
  const attendanceMode =
    typeof body.attendanceMode === 'string' &&
    VALID_ATTENDANCE_MODES.includes(body.attendanceMode.trim() as (typeof VALID_ATTENDANCE_MODES)[number])
      ? (body.attendanceMode.trim() as 'Online Live' | 'Offline Classroom')
      : 'Online Live';
  const advocateName =
    typeof body.advocateName === 'string' && body.advocateName.trim().length >= 2
      ? body.advocateName.trim()
      : caller.name || 'Verified Advocate';
  const advocateEmail =
    caller.email || (typeof body.advocateEmail === 'string' ? body.advocateEmail.trim() : '');

  if (
    barCouncilId.length < 3 ||
    stateBarCouncil.length < 3 ||
    practiceCity.length < 2 ||
    advocateEmail.length < 3
  ) {
    return NextResponse.json(
      {
        error:
          'Bar Council Enrolment ID, State Bar Council, practice city, and verified advocate email are required.',
      },
      { status: 400 }
    );
  }

  const enrollmentRef = generateCaseRef('ACD');
  const now = new Date().toISOString();
  store.academyEnrollments[enrollmentRef] = {
    id: enrollmentRef,
    enrollmentRef,
    sessionId,
    sessionTitle: sanitizeString(sessionTitle, FIELD_LIMITS.SESSION_TITLE_MAX),
    userId: caller.uid,
    advocateName: sanitizeString(advocateName, FIELD_LIMITS.NAME_MAX),
    advocateEmail: sanitizeString(advocateEmail, FIELD_LIMITS.EMAIL_MAX),
    barCouncilId: sanitizeString(barCouncilId, FIELD_LIMITS.BAR_ID_MAX),
    stateBarCouncil: sanitizeString(stateBarCouncil, FIELD_LIMITS.BAR_COUNCIL_MAX),
    practiceCity: sanitizeString(practiceCity, FIELD_LIMITS.CITY_MAX),
    attendanceMode,
    status: 'ENROLLED',
    createdAt: now,
    updatedAt: now,
  };
  persistStore();

  return NextResponse.json(
    {
      created: true,
      enrollmentRef,
      sessionId,
      sessionTitle,
      attendanceMode,
      status: 'ENROLLED',
    },
    { status: 201 }
  );
}

export async function PATCH(req: NextRequest) {
  const caller = await verifySessionBearerToken(req);
  if (!caller || !caller.emailVerified) {
    return NextResponse.json(
      { error: 'Unauthorized: Verified session Bearer token required.' },
      { status: 401 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const store = getStore();
  const target = typeof body.target === 'string' ? body.target : 'enrollment';

  if (target === 'session') {
    if (caller.role !== 'coordinator' && caller.role !== 'admin') {
      return NextResponse.json(
        { error: 'Forbidden: Coordinator or Admin privileges required.' },
        { status: 403 }
      );
    }

    const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
    const status = typeof body.status === 'string' ? body.status.trim() : '';
    if (
      !sessionId ||
      !VALID_ID_REGEX.test(sessionId) ||
      !VALID_ACADEMY_STATUSES.includes(status as AcademySessionStatus)
    ) {
      return NextResponse.json(
        { error: 'Valid sessionId and Academy session status are required.' },
        { status: 400 }
      );
    }

    const session = store.academySessions[sessionId];
    if (!session) {
      return NextResponse.json({ error: 'Academy session not found.' }, { status: 404 });
    }
    session.status = status as AcademySessionStatus;
    session.updatedAt = new Date().toISOString();
    persistStore();
    return NextResponse.json({ updated: true, sessionId, status });
  }

  const enrollmentRef =
    typeof body.enrollmentRef === 'string' ? body.enrollmentRef.trim() : '';
  const status = typeof body.status === 'string' ? body.status.trim() : '';
  if (
    !enrollmentRef ||
    !VALID_ID_REGEX.test(enrollmentRef) ||
    !VALID_ENROLLMENT_STATUSES.includes(status as AcademyEnrollmentStatus)
  ) {
    return NextResponse.json(
      { error: 'Valid enrollmentRef and Academy enrollment status are required.' },
      { status: 400 }
    );
  }

  const enrollment = store.academyEnrollments[enrollmentRef];
  if (!enrollment) {
    return NextResponse.json({ error: 'Academy enrollment not found.' }, { status: 404 });
  }

  const isCoordinator = caller.role === 'coordinator' || caller.role === 'admin';
  if (enrollment.userId !== caller.uid && !isCoordinator) {
    return NextResponse.json({ error: 'Forbidden: Unauthorized access.' }, { status: 403 });
  }

  enrollment.status = status as AcademyEnrollmentStatus;
  if (
    typeof body.attendanceMode === 'string' &&
    VALID_ATTENDANCE_MODES.includes(body.attendanceMode as (typeof VALID_ATTENDANCE_MODES)[number])
  ) {
    enrollment.attendanceMode = body.attendanceMode as 'Online Live' | 'Offline Classroom';
  }
  enrollment.updatedAt = new Date().toISOString();
  persistStore();

  return NextResponse.json({ updated: true, enrollmentRef, status });
}

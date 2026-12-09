import { NextRequest, NextResponse } from 'next/server';
import {
  firestoreRestCommitCreateWithServerTime,
  firestoreRestCommitUpdateWithServerTime,
  firestoreRestRunQuery,
  verifyFirebaseBearerToken,
} from '@/lib/server-auth';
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

function sortByCreatedAtDesc(rows: Record<string, unknown>[]): Record<string, unknown>[] {
  return [...rows].sort((a, b) => {
    const aStr = typeof a.createdAt === 'string' ? a.createdAt : '';
    const bStr = typeof b.createdAt === 'string' ? b.createdAt : '';
    return bStr.localeCompare(aStr);
  });
}

export async function GET(req: NextRequest) {
  const caller = await verifyFirebaseBearerToken(req);
  const facultyTierFilter = req.nextUrl.searchParams.get('facultyTier')?.trim() || '';
  const formatFilter = req.nextUrl.searchParams.get('format')?.trim() || '';
  const statusFilter = req.nextUrl.searchParams.get('status')?.trim() || '';
  const scopeAll = req.nextUrl.searchParams.get('scope') === 'all';

  const dbSessionsRes = await firestoreRestRunQuery(
    caller?.idToken || null,
    'academySessions',
    undefined,
    30,
    true
  );

  const sessionMap = new Map<string, AcademySessionItem>();
  for (const s of DEFAULT_ACADEMY_SESSIONS) {
    sessionMap.set(s.sessionId, s);
  }

  if (dbSessionsRes.ok) {
    for (const row of dbSessionsRes.rows) {
      const sid = typeof row.sessionId === 'string' ? row.sessionId : '';
      if (!sid) continue;
      sessionMap.set(sid, {
        sessionId: sid,
        title: String(row.title || 'Advocates Academy Practical Session'),
        facultyName: String(row.facultyName || 'Senior Faculty'),
        facultyTitle: String(row.facultyTitle || 'Senior Advocate / Ex-Judicial Officer'),
        facultyTier: (row.facultyTier as AcademyFacultyTier) || 'Ex-Judicial Officer',
        practiceFocus: String(row.practiceFocus || 'Courtroom Advocacy'),
        format: (row.format as AcademySessionFormat) || 'Online Live',
        cityVenue: String(row.cityVenue || 'Pan-India Live Room'),
        scheduledDate: String(row.scheduledDate || 'Upcoming'),
        scheduledTime: String(row.scheduledTime || '06:30 PM IST'),
        durationMinutes: Number(row.durationMinutes || 90),
        seatCapacity: Number(row.seatCapacity || 100),
        curriculumNotes: String(row.curriculumNotes || ''),
        status: (row.status as AcademySessionStatus) || 'OPEN',
      });
    }
  }

  let sessions = Array.from(sessionMap.values());
  if (facultyTierFilter) {
    sessions = sessions.filter((s) => s.facultyTier === facultyTierFilter);
  }
  if (formatFilter) {
    sessions = sessions.filter((s) => s.format === formatFilter);
  }
  if (statusFilter) {
    sessions = sessions.filter((s) => s.status === statusFilter);
  }

  let enrollments: Record<string, unknown>[] = [];
  let enrollmentNotice: string | undefined;
  if (caller && caller.emailVerified) {
    const enrollRes = await firestoreRestRunQuery(
      caller.idToken,
      'academyEnrollments',
      scopeAll ? undefined : caller.uid,
      30,
      true
    );
    if (enrollRes.ok) {
      enrollments = sortByCreatedAtDesc(enrollRes.rows);
    } else if (enrollRes.status === 403) {
      enrollmentNotice =
        'Advocates-only access required: Bar Council verification or Operations role needed to view Academy enrollments.';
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
  const caller = await verifyFirebaseBearerToken(req);
  if (!caller || !caller.emailVerified) {
    return NextResponse.json(
      { error: 'Unauthorized: Verified Firebase Bearer token required.' },
      { status: 401 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const action = typeof body.action === 'string' ? body.action.trim() : 'enroll';

  if (action === 'create_session') {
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

    const writeRes = await firestoreRestCommitCreateWithServerTime(
      caller.idToken,
      `academySessions/${sessionId}`,
      {
        sessionId,
        title: sanitizeString(title, FIELD_LIMITS.SESSION_TITLE_MAX),
        facultyName: sanitizeString(facultyName, FIELD_LIMITS.NAME_MAX),
        facultyTitle: sanitizeString(facultyTitle, 160),
        facultyTier,
        practiceFocus: sanitizeString(practiceFocus, FIELD_LIMITS.PRACTICE_AREA_MAX),
        format,
        cityVenue: sanitizeString(cityVenue, 160),
        scheduledDate: sanitizeString(scheduledDate, 40),
        scheduledTime: sanitizeString(scheduledTime, 32),
        durationMinutes,
        seatCapacity,
        curriculumNotes: sanitizeString(curriculumNotes, FIELD_LIMITS.ACADEMY_CURRICULUM_MAX),
        status,
        createdBy: caller.uid,
      },
      ['createdAt', 'updatedAt']
    );

    if (!writeRes.ok) {
      return NextResponse.json(
        {
          error:
            writeRes.status === 403
              ? 'Forbidden: Operations Coordinator or Admin role required to publish Academy sessions.'
              : 'Unable to create Academy practical session.',
        },
        { status: writeRes.status === 403 ? 403 : 500 }
      );
    }

    return NextResponse.json(
      {
        created: true,
        sessionId,
        status,
      },
      { status: 201 }
    );
  }

  // Default action: Advocate enrollment into an Advocates Academy session
  const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
  if (!sessionId || !VALID_ID_REGEX.test(sessionId) || sessionId.length < 3 || sessionId.length > 64) {
    return NextResponse.json({ error: 'Valid sessionId is required.' }, { status: 400 });
  }

  const matchedDefault = DEFAULT_ACADEMY_SESSIONS.find((s) => s.sessionId === sessionId);
  const rawTitle = typeof body.sessionTitle === 'string' ? body.sessionTitle.trim() : '';
  const sessionTitle = matchedDefault?.title || rawTitle;
  if (sessionTitle.length < 3) {
    return NextResponse.json({ error: 'sessionTitle is required.' }, { status: 400 });
  }

  const barCouncilId = typeof body.barCouncilId === 'string' ? body.barCouncilId.trim() : '';
  const stateBarCouncil =
    typeof body.stateBarCouncil === 'string' ? body.stateBarCouncil.trim() : '';
  const practiceCity = typeof body.practiceCity === 'string' ? body.practiceCity.trim() : '';
  const attendanceMode =
    typeof body.attendanceMode === 'string' &&
    VALID_ATTENDANCE_MODES.includes(body.attendanceMode.trim() as (typeof VALID_ATTENDANCE_MODES)[number])
      ? body.attendanceMode.trim()
      : 'Online Live';
  const advocateName =
    typeof body.advocateName === 'string' && body.advocateName.trim().length >= 2
      ? body.advocateName.trim()
      : caller.name || 'Verified Advocate';
  const advocateEmail = caller.email || (typeof body.advocateEmail === 'string' ? body.advocateEmail.trim() : '');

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
  const writeRes = await firestoreRestCommitCreateWithServerTime(
    caller.idToken,
    `academyEnrollments/${enrollmentRef}`,
    {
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
    },
    ['createdAt', 'updatedAt']
  );

  if (!writeRes.ok) {
    return NextResponse.json(
      {
        error:
          writeRes.status === 403
            ? 'Advocates-Only Restriction: Enrollment requires a Bar Council verified Advocate account or Operations Coordinator approval.'
            : 'Unable to record Advocates Academy enrollment.',
      },
      { status: writeRes.status === 403 ? 403 : 500 }
    );
  }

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
  const caller = await verifyFirebaseBearerToken(req);
  if (!caller || !caller.emailVerified) {
    return NextResponse.json(
      { error: 'Unauthorized: Verified Firebase Bearer token required.' },
      { status: 401 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const target = typeof body.target === 'string' ? body.target : 'enrollment';

  if (target === 'session') {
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

    const updateRes = await firestoreRestCommitUpdateWithServerTime(
      caller.idToken,
      `academySessions/${sessionId}`,
      { status },
      ['updatedAt']
    );

    if (!updateRes.ok) {
      return NextResponse.json(
        {
          error:
            updateRes.status === 403
              ? 'Forbidden: Coordinator or Admin privileges required.'
              : 'Unable to update Academy session status.',
        },
        { status: updateRes.status === 403 ? 403 : 500 }
      );
    }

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

  const updateFields: Record<string, unknown> = { status };
  if (
    typeof body.attendanceMode === 'string' &&
    VALID_ATTENDANCE_MODES.includes(body.attendanceMode as (typeof VALID_ATTENDANCE_MODES)[number])
  ) {
    updateFields.attendanceMode = body.attendanceMode;
  }

  const updateRes = await firestoreRestCommitUpdateWithServerTime(
    caller.idToken,
    `academyEnrollments/${enrollmentRef}`,
    updateFields,
    ['updatedAt']
  );

  if (!updateRes.ok) {
    return NextResponse.json(
      {
        error:
          updateRes.status === 403
            ? 'Forbidden by Advocates Academy database security rules.'
            : 'Unable to update Academy enrollment.',
      },
      { status: updateRes.status === 403 ? 403 : 500 }
    );
  }

  return NextResponse.json({ updated: true, enrollmentRef, status });
}

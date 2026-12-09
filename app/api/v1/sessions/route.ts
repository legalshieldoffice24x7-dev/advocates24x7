import { NextRequest, NextResponse } from 'next/server';
import {
  firestoreRestCommitCreateWithServerTime,
  firestoreRestCommitUpdateWithServerTime,
  firestoreRestRunQuery,
  verifyFirebaseBearerToken,
} from '@/lib/server-auth';
import {
  DEFAULT_EVENT_SESSIONS,
  EVENT_SESSION_CATEGORIES,
  EventSessionCategory,
  EventSessionItem,
  EventSessionStatus,
  PortalIntent,
} from '@/lib/sessions-data';
import {
  FIELD_LIMITS,
  VALID_ID_REGEX,
  generateCaseRef,
  sanitizeString,
} from '@/lib/validation';

const VALID_MODES = [
  'Online Live Session',
  'Hybrid Legal Clinic',
  'In-Person Legal Camp',
] as const;

const VALID_SESSION_STATUSES: EventSessionStatus[] = [
  'UPCOMING',
  'LIVE NOW',
  'COMPLETED',
  'CANCELLED',
];

const VALID_PORTAL_INTENTS: PortalIntent[] = [
  'Client Portal',
  'Advocate Workspace',
  'Operations Control Room',
];

const VALID_CHECKIN_STATUSES = ['REGISTERED', 'CHECKED_IN', 'ATTENDED', 'SKIPPED'] as const;

function sortByCreatedAtDesc(rows: Record<string, unknown>[]): Record<string, unknown>[] {
  return [...rows].sort((a, b) => {
    const aStr = typeof a.createdAt === 'string' ? a.createdAt : '';
    const bStr = typeof b.createdAt === 'string' ? b.createdAt : '';
    return bStr.localeCompare(aStr);
  });
}

export async function GET(req: NextRequest) {
  const caller = await verifyFirebaseBearerToken(req);
  const categoryFilter = req.nextUrl.searchParams.get('category')?.trim() || '';
  const statusFilter = req.nextUrl.searchParams.get('status')?.trim() || '';
  const scopeAll = req.nextUrl.searchParams.get('scope') === 'all';

  const dbSessionsRes = await firestoreRestRunQuery(
    caller?.idToken || null,
    'eventSessions',
    undefined,
    30,
    true
  );

  const sessionMap = new Map<string, EventSessionItem>();
  for (const s of DEFAULT_EVENT_SESSIONS) {
    sessionMap.set(s.sessionId, s);
  }

  if (dbSessionsRes.ok) {
    for (const row of dbSessionsRes.rows) {
      const sid = typeof row.sessionId === 'string' ? row.sessionId : '';
      if (!sid) continue;
      sessionMap.set(sid, {
        sessionId: sid,
        title: String(row.title || 'Legal Shield Session'),
        category: (row.category as EventSessionCategory) || 'Portal Onboarding Orientation',
        description: String(row.description || ''),
        hostName: String(row.hostName || 'Legal Shield Panel'),
        city: String(row.city || 'Pan-India'),
        mode: (row.mode as EventSessionItem['mode']) || 'Online Live Session',
        scheduledDate: String(row.scheduledDate || 'Upcoming'),
        scheduledTime: String(row.scheduledTime || '07:00 PM IST'),
        durationMinutes: Number(row.durationMinutes || 30),
        capacity: Number(row.capacity || 150),
        status: (row.status as EventSessionStatus) || 'UPCOMING',
      });
    }
  }

  let sessions = Array.from(sessionMap.values());
  if (categoryFilter) {
    sessions = sessions.filter((s) => s.category === categoryFilter);
  }
  if (statusFilter) {
    sessions = sessions.filter((s) => s.status === statusFilter);
  }

  let myRegistrations: Record<string, unknown>[] = [];
  let registrationError: string | undefined;
  if (caller && caller.emailVerified) {
    const regRes = await firestoreRestRunQuery(
      caller.idToken,
      'sessionRegistrations',
      scopeAll ? undefined : caller.uid,
      25,
      true
    );
    if (regRes.ok) {
      myRegistrations = sortByCreatedAtDesc(regRes.rows);
    } else if (regRes.status === 403) {
      registrationError = 'Requested registration scope is restricted by security rules.';
    }
  }

  return NextResponse.json({
    count: sessions.length,
    sessions,
    authenticated: Boolean(caller && caller.emailVerified),
    myRegistrations,
    ...(registrationError ? { registrationError } : {}),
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

  const action = typeof body.action === 'string' ? body.action.trim() : 'register';

  if (action === 'create_session') {
    const rawSessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
    const sessionId =
      rawSessionId && VALID_ID_REGEX.test(rawSessionId)
        ? sanitizeString(rawSessionId, 64)
        : `ses_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const category = typeof body.category === 'string' ? body.category.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const hostName = typeof body.hostName === 'string' ? body.hostName.trim() : '';
    const city = typeof body.city === 'string' ? body.city.trim() : '';
    const mode = typeof body.mode === 'string' ? body.mode.trim() : 'Online Live Session';
    const scheduledDate = typeof body.scheduledDate === 'string' ? body.scheduledDate.trim() : '';
    const scheduledTime = typeof body.scheduledTime === 'string' ? body.scheduledTime.trim() : '';
    const durationMinutes = Number.parseInt(String(body.durationMinutes || '30'), 10);
    const capacity = Number.parseInt(String(body.capacity || '150'), 10);
    const status =
      typeof body.status === 'string' &&
      VALID_SESSION_STATUSES.includes(body.status.trim() as EventSessionStatus)
        ? (body.status.trim() as EventSessionStatus)
        : 'UPCOMING';

    if (
      title.length < 3 ||
      !EVENT_SESSION_CATEGORIES.includes(category as EventSessionCategory) ||
      description.length < 10 ||
      hostName.length < 2 ||
      city.length < 2 ||
      !VALID_MODES.includes(mode as (typeof VALID_MODES)[number]) ||
      scheduledDate.length < 2 ||
      scheduledTime.length < 2 ||
      Number.isNaN(durationMinutes) ||
      durationMinutes < 5 ||
      durationMinutes > 480 ||
      Number.isNaN(capacity) ||
      capacity < 1 ||
      capacity > 5000
    ) {
      return NextResponse.json(
        {
          error:
            'Valid session title, category, description (>=10 chars), hostName, city, mode, schedule, duration (5-480), and capacity (1-5000) are required.',
        },
        { status: 400 }
      );
    }

    const writeRes = await firestoreRestCommitCreateWithServerTime(
      caller.idToken,
      `eventSessions/${sessionId}`,
      {
        sessionId,
        title: sanitizeString(title, FIELD_LIMITS.SESSION_TITLE_MAX),
        category,
        description: sanitizeString(description, FIELD_LIMITS.DESCRIPTION_MAX),
        hostName: sanitizeString(hostName, FIELD_LIMITS.SESSION_HOST_MAX),
        city: sanitizeString(city, FIELD_LIMITS.CITY_MAX),
        mode,
        scheduledDate: sanitizeString(scheduledDate, 40),
        scheduledTime: sanitizeString(scheduledTime, 32),
        durationMinutes,
        capacity,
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
              ? 'Forbidden: Operations Coordinator or Admin role required to publish event sessions.'
              : 'Unable to create event session.',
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

  // Default action: Pre-portal Event Session Registration & Check-in
  const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
  if (!sessionId || !VALID_ID_REGEX.test(sessionId) || sessionId.length < 3 || sessionId.length > 64) {
    return NextResponse.json({ error: 'Valid sessionId is required.' }, { status: 400 });
  }

  const matchedDefault = DEFAULT_EVENT_SESSIONS.find((s) => s.sessionId === sessionId);
  const rawTitle = typeof body.sessionTitle === 'string' ? body.sessionTitle.trim() : '';
  const sessionTitle = matchedDefault?.title || rawTitle;
  if (sessionTitle.length < 3) {
    return NextResponse.json({ error: 'sessionTitle is required.' }, { status: 400 });
  }

  const attendeeName =
    typeof body.attendeeName === 'string' && body.attendeeName.trim().length >= 2
      ? body.attendeeName.trim()
      : caller.name || 'Legal Shield Attendee';
  const attendeeEmail =
    typeof body.attendeeEmail === 'string' && body.attendeeEmail.trim().length >= 3
      ? body.attendeeEmail.trim()
      : caller.email;
  const attendeeRole =
    typeof body.attendeeRole === 'string' &&
    ['client', 'advocate', 'coordinator', 'admin'].includes(body.attendeeRole.trim())
      ? body.attendeeRole.trim()
      : 'client';
  const attendanceMode =
    body.attendanceMode === 'In-Person' ? 'In-Person' : 'Online';
  const portalIntent =
    typeof body.portalIntent === 'string' &&
    VALID_PORTAL_INTENTS.includes(body.portalIntent.trim() as PortalIntent)
      ? (body.portalIntent.trim() as PortalIntent)
      : 'Client Portal';
  const checkInStatus =
    typeof body.checkInStatus === 'string' &&
    ['REGISTERED', 'CHECKED_IN', 'SKIPPED'].includes(body.checkInStatus.trim())
      ? body.checkInStatus.trim()
      : 'CHECKED_IN';

  const registrationRef = generateCaseRef('SES');
  const writeRes = await firestoreRestCommitCreateWithServerTime(
    caller.idToken,
    `sessionRegistrations/${registrationRef}`,
    {
      registrationRef,
      sessionId,
      sessionTitle: sanitizeString(sessionTitle, FIELD_LIMITS.SESSION_TITLE_MAX),
      userId: caller.uid,
      attendeeName: sanitizeString(attendeeName, FIELD_LIMITS.NAME_MAX),
      attendeeEmail: sanitizeString(attendeeEmail, FIELD_LIMITS.EMAIL_MAX),
      attendeeRole,
      attendanceMode,
      portalIntent,
      checkInStatus,
    },
    ['createdAt', 'updatedAt']
  );

  if (!writeRes.ok) {
    return NextResponse.json(
      {
        error:
          writeRes.status === 403
            ? 'Database security rules rejected session registration. Ensure session exists and account is verified.'
            : 'Unable to record event session registration.',
      },
      { status: writeRes.status === 403 ? 403 : 500 }
    );
  }

  return NextResponse.json(
    {
      created: true,
      registrationRef,
      sessionId,
      sessionTitle,
      attendanceMode,
      portalIntent,
      checkInStatus,
      portalSetupUnlocked: true,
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

  const target = typeof body.target === 'string' ? body.target : 'registration';

  if (target === 'session') {
    const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
    const status = typeof body.status === 'string' ? body.status.trim() : '';
    if (
      !sessionId ||
      !VALID_ID_REGEX.test(sessionId) ||
      !VALID_SESSION_STATUSES.includes(status as EventSessionStatus)
    ) {
      return NextResponse.json(
        { error: 'Valid sessionId and status are required.' },
        { status: 400 }
      );
    }

    const updateRes = await firestoreRestCommitUpdateWithServerTime(
      caller.idToken,
      `eventSessions/${sessionId}`,
      { status },
      ['updatedAt']
    );

    if (!updateRes.ok) {
      return NextResponse.json(
        {
          error:
            updateRes.status === 403
              ? 'Forbidden: Coordinator/Admin privileges required.'
              : 'Unable to update event session status.',
        },
        { status: updateRes.status === 403 ? 403 : 500 }
      );
    }
    return NextResponse.json({ updated: true, sessionId, status });
  }

  const registrationRef =
    typeof body.registrationRef === 'string' ? body.registrationRef.trim() : '';
  const checkInStatus =
    typeof body.checkInStatus === 'string' ? body.checkInStatus.trim() : '';
  if (
    !registrationRef ||
    !VALID_ID_REGEX.test(registrationRef) ||
    !VALID_CHECKIN_STATUSES.includes(checkInStatus as (typeof VALID_CHECKIN_STATUSES)[number])
  ) {
    return NextResponse.json(
      { error: 'Valid registrationRef and checkInStatus are required.' },
      { status: 400 }
    );
  }

  const updateFields: Record<string, unknown> = { checkInStatus };
  if (body.attendanceMode === 'Online' || body.attendanceMode === 'In-Person') {
    updateFields.attendanceMode = body.attendanceMode;
  }
  if (
    typeof body.portalIntent === 'string' &&
    VALID_PORTAL_INTENTS.includes(body.portalIntent as PortalIntent)
  ) {
    updateFields.portalIntent = body.portalIntent;
  }

  const updateRes = await firestoreRestCommitUpdateWithServerTime(
    caller.idToken,
    `sessionRegistrations/${registrationRef}`,
    updateFields,
    ['updatedAt']
  );

  if (!updateRes.ok) {
    return NextResponse.json(
      {
        error:
          updateRes.status === 403
            ? 'Forbidden by database security rules.'
            : 'Unable to update session registration.',
      },
      { status: updateRes.status === 403 ? 403 : 500 }
    );
  }

  return NextResponse.json({ updated: true, registrationRef, checkInStatus });
}

import { NextRequest, NextResponse } from 'next/server';
import { getStore, persistStore, sortDescByCreatedAt } from '@/lib/app-store';
import { verifySessionBearerToken } from '@/lib/server-auth';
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

export async function GET(req: NextRequest) {
  const caller = await verifySessionBearerToken(req);
  const categoryFilter = req.nextUrl.searchParams.get('category')?.trim() || '';
  const statusFilter = req.nextUrl.searchParams.get('status')?.trim() || '';
  const scopeAll = req.nextUrl.searchParams.get('scope') === 'all';

  const store = getStore();
  let sessions: EventSessionItem[] = Object.values(store.eventSessions);
  if (categoryFilter) {
    sessions = sessions.filter((s) => s.category === categoryFilter);
  }
  if (statusFilter) {
    sessions = sessions.filter((s) => s.status === statusFilter);
  }

  let myRegistrations: ReturnType<typeof sortDescByCreatedAt> = [];
  let registrationError: string | undefined;

  if (caller && caller.emailVerified) {
    if (scopeAll && caller.role !== 'coordinator' && caller.role !== 'admin') {
      registrationError = 'Requested registration scope requires Coordinator or Admin access.';
    } else {
      const rows = Object.values(store.sessionRegistrations).filter((r) =>
        scopeAll ? true : r.userId === caller.uid
      );
      myRegistrations = sortDescByCreatedAt(rows).slice(0, 40);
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
  const action = typeof body.action === 'string' ? body.action.trim() : 'register';

  if (action === 'seed_defaults') {
    if (caller.role !== 'coordinator' && caller.role !== 'admin') {
      return NextResponse.json(
        { error: 'Forbidden: Operations Coordinator or Admin role required.' },
        { status: 403 }
      );
    }
    const now = new Date().toISOString();
    for (const s of DEFAULT_EVENT_SESSIONS) {
      store.eventSessions[s.sessionId] = {
        ...s,
        createdBy: caller.uid,
        createdAt: store.eventSessions[s.sessionId]?.createdAt || now,
        updatedAt: now,
      };
    }
    persistStore();
    return NextResponse.json({ seeded: true, count: DEFAULT_EVENT_SESSIONS.length });
  }

  if (action === 'create_session') {
    if (caller.role !== 'coordinator' && caller.role !== 'admin') {
      return NextResponse.json(
        {
          error:
            'Forbidden: Operations Coordinator or Admin role required to publish event sessions.',
        },
        { status: 403 }
      );
    }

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

    const now = new Date().toISOString();
    store.eventSessions[sessionId] = {
      sessionId,
      title: sanitizeString(title, FIELD_LIMITS.SESSION_TITLE_MAX),
      category: category as EventSessionCategory,
      description: sanitizeString(description, FIELD_LIMITS.DESCRIPTION_MAX),
      hostName: sanitizeString(hostName, FIELD_LIMITS.SESSION_HOST_MAX),
      city: sanitizeString(city, FIELD_LIMITS.CITY_MAX),
      mode: mode as EventSessionItem['mode'],
      scheduledDate: sanitizeString(scheduledDate, 40),
      scheduledTime: sanitizeString(scheduledTime, 32),
      durationMinutes,
      capacity,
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

  // Default action: Pre-portal Event Session Registration & Check-in
  const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
  if (!sessionId || !VALID_ID_REGEX.test(sessionId) || sessionId.length < 3 || sessionId.length > 64) {
    return NextResponse.json({ error: 'Valid sessionId is required.' }, { status: 400 });
  }

  const matchedSession =
    store.eventSessions[sessionId] ||
    DEFAULT_EVENT_SESSIONS.find((s) => s.sessionId === sessionId);
  const rawTitle = typeof body.sessionTitle === 'string' ? body.sessionTitle.trim() : '';
  const sessionTitle = matchedSession?.title || rawTitle;
  if (!matchedSession && sessionTitle.length < 3) {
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
  const attendanceMode = body.attendanceMode === 'In-Person' ? 'In-Person' : 'Online';
  const portalIntent =
    typeof body.portalIntent === 'string' &&
    VALID_PORTAL_INTENTS.includes(body.portalIntent.trim() as PortalIntent)
      ? (body.portalIntent.trim() as PortalIntent)
      : 'Client Portal';
  const checkInStatus =
    typeof body.checkInStatus === 'string' &&
    ['REGISTERED', 'CHECKED_IN', 'SKIPPED'].includes(body.checkInStatus.trim())
      ? (body.checkInStatus.trim() as CheckInStatus)
      : 'CHECKED_IN';

  const registrationRef = generateCaseRef('SES');
  const now = new Date().toISOString();
  store.sessionRegistrations[registrationRef] = {
    id: registrationRef,
    registrationRef,
    sessionId,
    sessionTitle: sanitizeString(sessionTitle, FIELD_LIMITS.SESSION_TITLE_MAX),
    userId: caller.uid,
    attendeeName: sanitizeString(attendeeName, FIELD_LIMITS.NAME_MAX),
    attendeeEmail: sanitizeString(attendeeEmail, FIELD_LIMITS.EMAIL_MAX),
    attendeeRole: caller.role,
    attendanceMode,
    portalIntent,
    checkInStatus,
    createdAt: now,
    updatedAt: now,
  };
  persistStore();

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
  const target = typeof body.target === 'string' ? body.target : 'registration';

  if (target === 'session') {
    if (caller.role !== 'coordinator' && caller.role !== 'admin') {
      return NextResponse.json(
        { error: 'Forbidden: Coordinator/Admin privileges required.' },
        { status: 403 }
      );
    }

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

    const session = store.eventSessions[sessionId];
    if (!session) {
      return NextResponse.json({ error: 'Event session not found.' }, { status: 404 });
    }
    session.status = status as EventSessionStatus;
    session.updatedAt = new Date().toISOString();
    persistStore();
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

  const registration = store.sessionRegistrations[registrationRef];
  if (!registration) {
    return NextResponse.json({ error: 'Session registration not found.' }, { status: 404 });
  }

  const isCoordinator = caller.role === 'coordinator' || caller.role === 'admin';
  if (registration.userId !== caller.uid && !isCoordinator) {
    return NextResponse.json({ error: 'Forbidden: Unauthorized access.' }, { status: 403 });
  }

  registration.checkInStatus = checkInStatus as CheckInStatus;
  if (body.attendanceMode === 'Online' || body.attendanceMode === 'In-Person') {
    registration.attendanceMode = body.attendanceMode;
  }
  if (
    typeof body.portalIntent === 'string' &&
    VALID_PORTAL_INTENTS.includes(body.portalIntent as PortalIntent)
  ) {
    registration.portalIntent = body.portalIntent as PortalIntent;
  }
  registration.updatedAt = new Date().toISOString();
  persistStore();

  return NextResponse.json({ updated: true, registrationRef, checkInStatus });
}

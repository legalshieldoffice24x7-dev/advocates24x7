import { NextRequest, NextResponse } from 'next/server';
import { ADVOCATES } from '@/lib/advocates-data';
import { getStore, persistStore, sortDescByCreatedAt } from '@/lib/app-store';
import { verifySessionBearerToken } from '@/lib/server-auth';
import {
  FIELD_LIMITS,
  generateCaseRef,
  sanitizeString,
  VALID_ID_REGEX,
} from '@/lib/validation';

const ALLOWED_MODES = [
  'Phone Consultation',
  'Video Consultation',
  'Office Visit',
  'In-person Meeting',
];

const ALLOWED_STATUSES = ['CONFIRMED', 'RESCHEDULED', 'COMPLETED', 'CANCELLED'];

export async function GET(req: NextRequest) {
  const caller = await verifySessionBearerToken(req);
  if (!caller || !caller.emailVerified) {
    return NextResponse.json(
      { error: 'Unauthorized: Verified session Bearer token required.' },
      { status: 401 }
    );
  }

  const store = getStore();
  const scope = req.nextUrl.searchParams.get('scope') || '';
  const allRows = Object.values(store.consultations);
  let filtered = allRows;

  if (scope === 'all') {
    if (caller.role !== 'coordinator' && caller.role !== 'admin') {
      return NextResponse.json(
        { error: 'Forbidden: Operations Coordinator or Admin role required.' },
        { status: 403 }
      );
    }
  } else if (scope === 'assigned') {
    const advId = req.nextUrl.searchParams.get('advocateId')?.trim() || caller.linkedAdvocateId;
    if (caller.role === 'admin' && advId) {
      filtered = allRows.filter((c) => c.advocateId === advId);
    } else if (caller.role === 'advocate' && caller.linkedAdvocateId) {
      filtered = allRows.filter((c) => c.advocateId === caller.linkedAdvocateId);
    } else {
      filtered = [];
    }
  } else {
    filtered = allRows.filter((c) => c.userId === caller.uid);
  }

  const sorted = sortDescByCreatedAt(filtered).slice(0, 50);

  return NextResponse.json({
    uid: caller.uid,
    count: sorted.length,
    consultations: sorted,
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

  const advocateId = typeof body.advocateId === 'string' ? body.advocateId.trim() : '';
  const advocate = ADVOCATES.find((a) => a.id === advocateId);
  if (!advocate) {
    return NextResponse.json({ error: 'Unknown advocateId specified.' }, { status: 400 });
  }

  const legalProblem = typeof body.legalProblem === 'string' ? body.legalProblem.trim() : '';
  const practiceArea =
    typeof body.practiceArea === 'string' && body.practiceArea.trim()
      ? body.practiceArea.trim()
      : advocate.practiceAreas[0];
  const preferredLanguage =
    typeof body.preferredLanguage === 'string' ? body.preferredLanguage.trim() : 'English';
  const consultationMode =
    typeof body.consultationMode === 'string' ? body.consultationMode.trim() : 'Video Consultation';
  const slotDate = typeof body.slotDate === 'string' ? body.slotDate.trim() : 'Tomorrow';
  const slotTime = typeof body.slotTime === 'string' ? body.slotTime.trim() : '11:00 AM';
  const city =
    typeof body.city === 'string' && body.city.trim() ? body.city.trim() : advocate.city;
  const notes = typeof body.notes === 'string' ? body.notes.trim() : '';

  if (legalProblem.length < 3 || !ALLOWED_MODES.includes(consultationMode)) {
    return NextResponse.json(
      { error: 'legalProblem (>= 3 chars) and valid consultationMode are required.' },
      { status: 400 }
    );
  }

  const caseRef = generateCaseRef('CON');
  const now = new Date().toISOString();
  const store = getStore();

  store.consultations[caseRef] = {
    id: caseRef,
    caseRef,
    userId: caller.uid,
    advocateId: advocate.id,
    advocateName: sanitizeString(advocate.fullName, FIELD_LIMITS.NAME_MAX),
    legalProblem: sanitizeString(legalProblem, FIELD_LIMITS.LEGAL_PROBLEM_MAX),
    city: sanitizeString(city, FIELD_LIMITS.CITY_MAX),
    practiceArea: sanitizeString(practiceArea, FIELD_LIMITS.PRACTICE_AREA_MAX),
    preferredLanguage: sanitizeString(preferredLanguage, FIELD_LIMITS.LANGUAGE_MAX),
    consultationMode,
    slotDate: sanitizeString(slotDate, FIELD_LIMITS.SLOT_MAX),
    slotTime: sanitizeString(slotTime, FIELD_LIMITS.SLOT_MAX),
    feeAmount: advocate.consultationFeeInr,
    status: 'CONFIRMED',
    notes: sanitizeString(notes, FIELD_LIMITS.NOTES_MAX),
    createdAt: now,
    updatedAt: now,
  };
  persistStore();

  return NextResponse.json(
    {
      created: true,
      caseRef,
      advocateName: advocate.fullName,
      feeAmount: advocate.consultationFeeInr,
      status: 'CONFIRMED',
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

  const caseRef = typeof body.caseRef === 'string' ? body.caseRef.trim() : '';
  const status = typeof body.status === 'string' ? body.status.trim() : '';
  if (!caseRef || !VALID_ID_REGEX.test(caseRef) || !ALLOWED_STATUSES.includes(status)) {
    return NextResponse.json(
      { error: 'Valid consultation caseRef and status are required.' },
      { status: 400 }
    );
  }

  const store = getStore();
  const item = store.consultations[caseRef];
  if (!item) {
    return NextResponse.json({ error: 'Consultation not found.' }, { status: 404 });
  }

  const isCoordinator = caller.role === 'coordinator' || caller.role === 'admin';
  const isAssignedAdvocate =
    caller.role === 'advocate' &&
    Boolean(caller.linkedAdvocateId) &&
    item.advocateId === caller.linkedAdvocateId;
  const isOwner = item.userId === caller.uid;

  if (!isOwner && !isAssignedAdvocate && !isCoordinator) {
    return NextResponse.json({ error: 'Forbidden: Unauthorized access.' }, { status: 403 });
  }

  if (isOwner && !isCoordinator && !isAssignedAdvocate && status === 'COMPLETED') {
    return NextResponse.json(
      { error: 'Only assigned advocate or operations can mark consultations completed.' },
      { status: 403 }
    );
  }

  item.status = status;
  if (typeof body.slotDate === 'string' && body.slotDate.trim()) {
    item.slotDate = sanitizeString(body.slotDate, FIELD_LIMITS.SLOT_MAX);
  }
  if (typeof body.slotTime === 'string' && body.slotTime.trim()) {
    item.slotTime = sanitizeString(body.slotTime, FIELD_LIMITS.SLOT_MAX);
  }
  item.updatedAt = new Date().toISOString();
  persistStore();

  return NextResponse.json({ updated: true, consultation: item });
}

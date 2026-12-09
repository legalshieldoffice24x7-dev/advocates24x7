import { NextRequest, NextResponse } from 'next/server';
import {
  firestoreRestCommitCreateWithServerTime,
  firestoreRestRunQuery,
  verifyFirebaseBearerToken,
} from '@/lib/server-auth';
import { ADVOCATES } from '@/lib/advocates-data';
import { FIELD_LIMITS, generateCaseRef, sanitizeString } from '@/lib/validation';

const ALLOWED_MODES = [
  'Phone Consultation',
  'Video Consultation',
  'Office Visit',
  'In-person Meeting',
];

export async function GET(req: NextRequest) {
  const caller = await verifyFirebaseBearerToken(req);
  if (!caller || !caller.emailVerified) {
    return NextResponse.json(
      { error: 'Unauthorized: Verified Firebase Bearer token required.' },
      { status: 401 }
    );
  }

  const scopeAll = req.nextUrl.searchParams.get('scope') === 'all';
  const result = await firestoreRestRunQuery(
    caller.idToken,
    'consultations',
    scopeAll ? undefined : caller.uid,
    25
  );

  if (!result.ok) {
    return NextResponse.json(
      { error: result.status === 403 ? 'Forbidden by database rules.' : 'Unable to fetch consultations.' },
      { status: result.status === 403 ? 403 : 500 }
    );
  }

  return NextResponse.json({
    uid: caller.uid,
    count: result.rows.length,
    consultations: result.rows,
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

  const advocateId = typeof body.advocateId === 'string' ? body.advocateId.trim() : '';
  const advocate = ADVOCATES.find((a) => a.id === advocateId);
  if (!advocate) {
    return NextResponse.json({ error: 'Unknown advocateId specified.' }, { status: 400 });
  }

  const legalProblem = typeof body.legalProblem === 'string' ? body.legalProblem.trim() : '';
  const practiceArea =
    typeof body.practiceArea === 'string'
      ? body.practiceArea.trim()
      : advocate.practiceAreas[0];
  const preferredLanguage =
    typeof body.preferredLanguage === 'string' ? body.preferredLanguage.trim() : 'English';
  const consultationMode =
    typeof body.consultationMode === 'string' ? body.consultationMode.trim() : 'Video Consultation';
  const slotDate = typeof body.slotDate === 'string' ? body.slotDate.trim() : 'Tomorrow';
  const slotTime = typeof body.slotTime === 'string' ? body.slotTime.trim() : '11:00 AM';
  const city = typeof body.city === 'string' && body.city.trim() ? body.city.trim() : advocate.city;
  const notes = typeof body.notes === 'string' ? body.notes.trim() : '';

  if (legalProblem.length < 3 || !ALLOWED_MODES.includes(consultationMode)) {
    return NextResponse.json(
      { error: 'legalProblem (>= 3 chars) and valid consultationMode are required.' },
      { status: 400 }
    );
  }

  const caseRef = generateCaseRef('CON');
  const writeRes = await firestoreRestCommitCreateWithServerTime(
    caller.idToken,
    `consultations/${caseRef}`,
    {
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
    },
    ['createdAt', 'updatedAt']
  );

  if (!writeRes.ok) {
    return NextResponse.json(
      { error: 'Unable to persist consultation booking.' },
      { status: writeRes.status === 403 ? 403 : 500 }
    );
  }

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

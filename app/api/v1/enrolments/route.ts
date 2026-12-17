import { NextRequest, NextResponse } from 'next/server';
import {
  ADVOCATES,
  ADVOCATE_ENROLMENT_STATUSES,
  AdvocateEnrolmentStatus,
} from '@/lib/advocates-data';
import { findStoredUserByUid, saveStoredUser } from '@/lib/db-sync';
import { getStore, persistStore, sortDescByCreatedAt } from '@/lib/app-store';
import { verifySessionBearerToken } from '@/lib/server-auth';
import {
  FIELD_LIMITS,
  generateCaseRef,
  isValidIndianMobile,
  sanitizeString,
  VALID_ID_REGEX,
} from '@/lib/validation';

export async function GET(req: NextRequest) {
  const caller = await verifySessionBearerToken(req);
  if (!caller || !caller.emailVerified) {
    return NextResponse.json(
      { error: 'Unauthorized: Verified session Bearer token required.' },
      { status: 401 }
    );
  }

  const store = getStore();
  const scopeAll = req.nextUrl.searchParams.get('scope') === 'all';
  const allRows = Object.values(store.advocateEnrolments);

  if (scopeAll && caller.role !== 'coordinator' && caller.role !== 'admin') {
    return NextResponse.json(
      { error: 'Forbidden: Operations Coordinator or Admin access required.' },
      { status: 403 }
    );
  }

  const rows = scopeAll
    ? allRows
    : allRows.filter((e) => e.userId === caller.uid);

  const sorted = sortDescByCreatedAt(rows).slice(0, 50);
  return NextResponse.json({ count: sorted.length, enrolments: sorted });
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

  const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : caller.name;
  const email = typeof body.email === 'string' ? body.email.trim() : caller.email;
  const mobile = typeof body.mobile === 'string' ? body.mobile.trim() : '';
  const barCouncilId = typeof body.barCouncilId === 'string' ? body.barCouncilId.trim() : '';
  const stateBarCouncil =
    typeof body.stateBarCouncil === 'string' ? body.stateBarCouncil.trim() : '';
  const enrolmentYear = Number.parseInt(String(body.enrolmentYear || ''), 10);
  const courtsOfPractice =
    typeof body.courtsOfPractice === 'string' ? body.courtsOfPractice.trim() : '';
  const policeStationAreas =
    typeof body.policeStationAreas === 'string' ? body.policeStationAreas.trim() : '';
  const state = typeof body.state === 'string' ? body.state.trim() : '';
  const district = typeof body.district === 'string' ? body.district.trim() : '';
  const city = typeof body.city === 'string' ? body.city.trim() : '';
  const officeAddress =
    typeof body.officeAddress === 'string' ? body.officeAddress.trim() : '';
  const consultationFeeInr = Number.parseFloat(String(body.consultationFeeInr || '0'));

  if (
    fullName.length < 2 ||
    !email.includes('@') ||
    !isValidIndianMobile(mobile) ||
    barCouncilId.length < 3 ||
    stateBarCouncil.length < 3 ||
    Number.isNaN(enrolmentYear) ||
    enrolmentYear < 1950 ||
    enrolmentYear > 2030 ||
    courtsOfPractice.length < 2 ||
    district.length < 2 ||
    city.length < 2 ||
    officeAddress.length < 5 ||
    Number.isNaN(consultationFeeInr) ||
    consultationFeeInr < 0 ||
    consultationFeeInr > 100000 ||
    !body.barRulesAccepted
  ) {
    return NextResponse.json(
      { error: 'All mandatory Bar Council enrolment fields and conduct declaration are required.' },
      { status: 400 }
    );
  }

  const practiceAreas = Array.isArray(body.practiceAreas)
    ? body.practiceAreas.filter((v): v is string => typeof v === 'string').slice(0, 10)
    : ['Criminal Law'];
  const languages = Array.isArray(body.languages)
    ? body.languages.filter((v): v is string => typeof v === 'string').slice(0, 8)
    : ['English', 'Hindi'];
  const consultationModes = Array.isArray(body.consultationModes)
    ? body.consultationModes.filter((v): v is string => typeof v === 'string').slice(0, 6)
    : ['Video Consultation'];
  const supportingDocuments = Array.isArray(body.supportingDocuments)
    ? body.supportingDocuments
        .filter((v): v is string => typeof v === 'string')
        .map((v) => sanitizeString(v, FIELD_LIMITS.FILE_NAME_MAX))
        .slice(0, FIELD_LIMITS.FILE_LIST_MAX)
    : [];

  const enrolmentRef = generateCaseRef('ADV');
  const now = new Date().toISOString();
  const store = getStore();
  store.advocateEnrolments[enrolmentRef] = {
    id: enrolmentRef,
    enrolmentRef,
    userId: caller.uid,
    fullName: sanitizeString(fullName, FIELD_LIMITS.NAME_MAX),
    email: sanitizeString(email, FIELD_LIMITS.EMAIL_MAX),
    mobile: sanitizeString(mobile, FIELD_LIMITS.PHONE_MAX),
    barCouncilId: sanitizeString(barCouncilId, FIELD_LIMITS.BAR_ID_MAX),
    stateBarCouncil: sanitizeString(stateBarCouncil, FIELD_LIMITS.BAR_COUNCIL_MAX),
    enrolmentYear,
    practiceAreas,
    languages,
    courtsOfPractice: sanitizeString(courtsOfPractice, FIELD_LIMITS.COURTS_MAX),
    policeStationAreas: sanitizeString(policeStationAreas, FIELD_LIMITS.POLICE_AREAS_MAX),
    state: sanitizeString(state, FIELD_LIMITS.STATE_MAX),
    district: sanitizeString(district, FIELD_LIMITS.CITY_MAX),
    city: sanitizeString(city, FIELD_LIMITS.CITY_MAX),
    officeAddress: sanitizeString(officeAddress, FIELD_LIMITS.OFFICE_ADDRESS_MAX),
    consultationModes,
    consultationFeeInr,
    availableForEmergency24x7: Boolean(body.availableForEmergency24x7),
    locationConsent: Boolean(body.locationConsent),
    supportingDocuments,
    barRulesAccepted: true,
    status: 'PENDING VERIFICATION',
    verificationNotes: '',
    createdAt: now,
    updatedAt: now,
  };
  persistStore();

  return NextResponse.json(
    { created: true, enrolmentRef, enrolment: store.advocateEnrolments[enrolmentRef] },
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

  if (caller.role !== 'admin') {
    return NextResponse.json(
      { error: 'Forbidden: Operations Administrator role required for Bar Council approval.' },
      { status: 403 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const enrolmentRef = typeof body.enrolmentRef === 'string' ? body.enrolmentRef.trim() : '';
  const status = typeof body.status === 'string' ? body.status.trim() : '';
  if (
    !enrolmentRef ||
    !VALID_ID_REGEX.test(enrolmentRef) ||
    !ADVOCATE_ENROLMENT_STATUSES.includes(status as AdvocateEnrolmentStatus)
  ) {
    return NextResponse.json(
      { error: 'Valid enrolmentRef and AdvocateEnrolmentStatus are required.' },
      { status: 400 }
    );
  }

  const store = getStore();
  const enrolment = store.advocateEnrolments[enrolmentRef];
  if (!enrolment) {
    return NextResponse.json({ error: 'Advocate enrolment not found.' }, { status: 404 });
  }

  const now = new Date().toISOString();
  enrolment.status = status as AdvocateEnrolmentStatus;
  enrolment.verificationNotes = sanitizeString(
    `Reviewed by Operations Admin (${status})`,
    FIELD_LIMITS.VERIFICATION_NOTES_MAX
  );
  enrolment.updatedAt = now;

  if (status === 'APPROVED & ACTIVE') {
    const advocateProfileId = ADVOCATES[0].id;
    const targetUser = (await findStoredUserByUid(enrolment.userId)) || store.users[enrolment.userId];
    if (targetUser) {
      targetUser.role = 'advocate';
      targetUser.linkedAdvocateId = advocateProfileId;
      targetUser.barCouncilId = sanitizeString(enrolment.barCouncilId, FIELD_LIMITS.BAR_ID_MAX);
      targetUser.updatedAt = now;
      await saveStoredUser(targetUser);
    }

    const logId = generateCaseRef('AUT');
    store.automationLogs[logId] = {
      id: logId,
      logId,
      ruleName: 'Bar Council Approval -> Advocate RBAC Role Sync',
      triggerEvent: 'ADVOCATE_ENROLMENT_APPROVED',
      targetCollection: 'users',
      targetDocId: enrolment.userId,
      status: 'EXECUTED',
      summary: sanitizeString(
        `Auto-provisioned advocate RBAC role for ${enrolment.fullName} (${enrolment.barCouncilId}) upon verification approval.`,
        FIELD_LIMITS.LOG_NOTE_MAX
      ),
      triggeredByUid: caller.uid,
      createdAt: now,
    };
  }

  persistStore();
  return NextResponse.json({ updated: true, enrolment });
}

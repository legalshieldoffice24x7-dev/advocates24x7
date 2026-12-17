import { NextRequest, NextResponse } from 'next/server';
import { ADVOCATES } from '@/lib/advocates-data';
import { getStore, persistStore, StoredEmergencyCase } from '@/lib/app-store';
import { computeAutomatedDispatch } from '@/lib/automation-engine';
import {
  allocateUniqueEmergencyCaseRef,
  createEmergencyCaseRecord,
  findEmergencyCaseByRef,
  listEmergencyCases,
  updateEmergencyCaseRecord,
} from '@/lib/db-sync';
import { EMERGENCY_ISSUE_TYPES, EMERGENCY_STATUSES, EmergencyStatus } from '@/lib/legal-data';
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

  const scope = req.nextUrl.searchParams.get('scope') || '';
  const caseRef = req.nextUrl.searchParams.get('caseRef')?.trim() || '';

  if (caseRef) {
    if (!VALID_ID_REGEX.test(caseRef)) {
      return NextResponse.json({ error: 'Invalid caseRef format.' }, { status: 400 });
    }
    const item = await findEmergencyCaseByRef(caseRef);
    if (!item) {
      return NextResponse.json({ error: 'Emergency case not found.' }, { status: 404 });
    }
    const isCoordinator = caller.role === 'coordinator' || caller.role === 'admin';
    const isAssignedAdvocate =
      caller.role === 'advocate' &&
      Boolean(caller.linkedAdvocateId) &&
      item.assignedAdvocateId === caller.linkedAdvocateId;
    if (item.userId !== caller.uid && !isCoordinator && !isAssignedAdvocate) {
      return NextResponse.json(
        { error: 'Forbidden: Access restricted to case owner, assigned advocate, or operations.' },
        { status: 403 }
      );
    }
    return NextResponse.json({ caseItem: item });
  }

  let resolvedScope: 'all' | 'assigned' | 'mine' = 'mine';
  let assignedAdvocateId = '';

  if (scope === 'all') {
    if (caller.role !== 'coordinator' && caller.role !== 'admin') {
      return NextResponse.json(
        { error: 'Forbidden: Operations Coordinator or Admin role required for global scope.' },
        { status: 403 }
      );
    }
    resolvedScope = 'all';
  } else if (scope === 'assigned') {
    resolvedScope = 'assigned';
    const advocateIdFilter =
      req.nextUrl.searchParams.get('advocateId')?.trim() || caller.linkedAdvocateId;
    if (caller.role === 'admin' && advocateIdFilter) {
      assignedAdvocateId = advocateIdFilter;
    } else if (caller.role === 'advocate' && caller.linkedAdvocateId) {
      assignedAdvocateId = caller.linkedAdvocateId;
    } else {
      return NextResponse.json({ uid: caller.uid, count: 0, cases: [] });
    }
  }

  const cases = await listEmergencyCases({
    scope: resolvedScope,
    userId: caller.uid,
    assignedAdvocateId,
  });

  return NextResponse.json({
    uid: caller.uid,
    count: cases.length,
    cases,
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

  const issueType = typeof body.issueType === 'string' ? body.issueType.trim() : '';
  const applicantName =
    typeof body.applicantName === 'string' ? body.applicantName.trim() : caller.name;
  const mobile = typeof body.mobile === 'string' ? body.mobile.trim() : '';
  const city = typeof body.city === 'string' ? body.city.trim() : '';
  const state = typeof body.state === 'string' ? body.state.trim() : '';
  const policeStation =
    typeof body.policeStation === 'string' ? body.policeStation.trim() : '';
  const natureOfEmergency =
    typeof body.natureOfEmergency === 'string' ? body.natureOfEmergency.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const preferredLanguage =
    typeof body.preferredLanguage === 'string' ? body.preferredLanguage.trim() : 'English';
  const locationConsent = Boolean(body.locationConsent);
  const locationSummary =
    typeof body.locationSummary === 'string' ? body.locationSummary.trim() : '';

  if (!EMERGENCY_ISSUE_TYPES.includes(issueType as never)) {
    return NextResponse.json({ error: 'Invalid emergency issueType.' }, { status: 400 });
  }
  if (applicantName.length < 2 || !isValidIndianMobile(mobile)) {
    return NextResponse.json(
      { error: 'Valid applicantName and 10-digit Indian mobile number are required.' },
      { status: 400 }
    );
  }
  if (
    city.length < 2 ||
    state.length < 2 ||
    natureOfEmergency.length < 3 ||
    description.length < 10
  ) {
    return NextResponse.json(
      { error: 'city, state, natureOfEmergency, and description (>= 10 chars) are required.' },
      { status: 400 }
    );
  }

  // Ensure guaranteed-unique crypto caseRef (checks MongoDB + local store so duplicates never overwrite)
  const rawRef = typeof body.caseRef === 'string' ? body.caseRef.trim() : '';
  const caseRef = await allocateUniqueEmergencyCaseRef(rawRef);

  const store = getStore();
  const dispatchPreview = computeAutomatedDispatch({
    issueType,
    city,
    state,
    preferredLanguage,
    liveOverrides: store.advocateStatuses,
  });

  const now = new Date().toISOString();
  const cleanCity = sanitizeString(city, FIELD_LIMITS.CITY_MAX);
  const cleanState = sanitizeString(state, FIELD_LIMITS.STATE_MAX);

  const newCasePayload: StoredEmergencyCase = {
    id: caseRef,
    caseRef,
    userId: caller.uid,
    issueType,
    applicantName: sanitizeString(applicantName, FIELD_LIMITS.NAME_MAX),
    mobile: sanitizeString(mobile, FIELD_LIMITS.PHONE_MAX),
    city: cleanCity,
    state: cleanState,
    policeStation: sanitizeString(policeStation, FIELD_LIMITS.POLICE_STATION_MAX),
    natureOfEmergency: sanitizeString(natureOfEmergency, FIELD_LIMITS.EMERGENCY_NATURE_MAX),
    description: sanitizeString(description, FIELD_LIMITS.DESCRIPTION_MAX),
    preferredLanguage: sanitizeString(preferredLanguage, FIELD_LIMITS.LANGUAGE_MAX),
    locationConsent,
    locationSummary: sanitizeString(locationSummary, FIELD_LIMITS.LOCATION_SUMMARY_MAX),
    status: 'REQUEST RECEIVED',
    assignedAdvocateId: '',
    assignedAdvocateName: '',
    callbackRequested: Boolean(body.callbackRequested),
    estimatedResponseWindow: '',
    activityLogs: [
      {
        id: `log_${Date.now().toString(36)}`,
        authorId: caller.uid,
        actorRole: 'client',
        status: 'REQUEST RECEIVED',
        note: sanitizeString(
          `Urgent legal request registered for ${issueType} in ${cleanCity}, ${cleanState}. Operations team notified.`,
          FIELD_LIMITS.LOG_NOTE_MAX
        ),
        createdAt: now,
      },
    ],
    messages: [],
    createdAt: now,
    updatedAt: now,
  };

  const savedCase = await createEmergencyCaseRecord(newCasePayload);

  const logId = generateCaseRef('AUT');
  store.automationLogs[logId] = {
    id: logId,
    logId,
    ruleName: 'Auto-Match Duty Advocate on Emergency Intake',
    triggerEvent: 'EMERGENCY_CASE_CREATED',
    targetCollection: 'emergencyCases',
    targetDocId: savedCase.caseRef,
    status: 'EXECUTED',
    summary: sanitizeString(
      `Pre-triage scored ${dispatchPreview.urgencyTier} — matched ${dispatchPreview.recommendedAdvocate.fullName} (${dispatchPreview.matchScore}/100: ${dispatchPreview.matchReasons.join(', ')}).`,
      FIELD_LIMITS.LOG_NOTE_MAX
    ),
    triggeredByUid: caller.uid,
    createdAt: now,
  };
  persistStore();

  return NextResponse.json(
    {
      created: true,
      caseRef: savedCase.caseRef,
      status: savedCase.status,
      caseItem: savedCase,
      automatedTriage: {
        urgencyTier: dispatchPreview.urgencyTier,
        estimatedResponseWindow: dispatchPreview.estimatedResponseWindow,
        recommendedAdvocate: {
          id: dispatchPreview.recommendedAdvocate.id,
          fullName: dispatchPreview.recommendedAdvocate.fullName,
          barCouncilId: dispatchPreview.recommendedAdvocate.barCouncilId,
          city: dispatchPreview.recommendedAdvocate.city,
        },
        matchScore: dispatchPreview.matchScore,
        matchReasons: dispatchPreview.matchReasons,
      },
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
  if (!caseRef || !VALID_ID_REGEX.test(caseRef)) {
    return NextResponse.json({ error: 'Valid caseRef is required.' }, { status: 400 });
  }

  const targetCase = await findEmergencyCaseByRef(caseRef);
  if (!targetCase) {
    return NextResponse.json({ error: 'Emergency case not found.' }, { status: 404 });
  }

  const isCoordinator = caller.role === 'coordinator' || caller.role === 'admin';
  const isAssignedAdvocate =
    caller.role === 'advocate' &&
    Boolean(caller.linkedAdvocateId) &&
    targetCase.assignedAdvocateId === caller.linkedAdvocateId;
  const isOwner = targetCase.userId === caller.uid;

  if (!isOwner && !isAssignedAdvocate && !isCoordinator) {
    return NextResponse.json(
      { error: 'Forbidden: Not authorized to update this emergency case.' },
      { status: 403 }
    );
  }

  const action = typeof body.action === 'string' ? body.action.trim() : 'update';
  const now = new Date().toISOString();

  if (action === 'request_callback') {
    targetCase.callbackRequested = true;
    targetCase.updatedAt = now;
    targetCase.activityLogs.push({
      id: `log_${Date.now().toString(36)}`,
      authorId: caller.uid,
      actorRole: 'client',
      status: targetCase.status,
      note: sanitizeString(
        `Client requested an urgent secure callback on ${targetCase.mobile}.`,
        FIELD_LIMITS.LOG_NOTE_MAX
      ),
      createdAt: now,
    });
    const updated = await updateEmergencyCaseRecord(targetCase);
    return NextResponse.json({ updated: true, caseItem: updated });
  }

  if (action === 'add_message') {
    const rawText = typeof body.body === 'string' ? body.body.trim() : '';
    if (!rawText) {
      return NextResponse.json({ error: 'Message body is required.' }, { status: 400 });
    }
    const senderRole: 'client' | 'advocate' | 'operations' = isCoordinator
      ? 'operations'
      : isAssignedAdvocate
      ? 'advocate'
      : 'client';
    const senderName =
      typeof body.senderName === 'string' && body.senderName.trim()
        ? body.senderName.trim()
        : isCoordinator
        ? 'LEGAL SHIELD 24×7 Control Room'
        : caller.name;

    targetCase.messages.push({
      id: `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      senderId: caller.uid,
      senderName: sanitizeString(senderName, FIELD_LIMITS.NAME_MAX),
      senderRole,
      body: sanitizeString(rawText, FIELD_LIMITS.MESSAGE_BODY_MAX),
      createdAt: now,
    });
    targetCase.updatedAt = now;
    const updated = await updateEmergencyCaseRecord(targetCase);
    return NextResponse.json({ updated: true, caseItem: updated });
  }

  if (!isCoordinator && !isAssignedAdvocate) {
    return NextResponse.json(
      { error: 'Forbidden: Coordinator, Admin, or Assigned Advocate privileges required.' },
      { status: 403 }
    );
  }

  const nextStatus = typeof body.status === 'string' ? body.status.trim() : '';
  if (nextStatus && !EMERGENCY_STATUSES.includes(nextStatus as EmergencyStatus)) {
    return NextResponse.json({ error: 'Invalid emergency status.' }, { status: 400 });
  }

  if (nextStatus) {
    targetCase.status = nextStatus as EmergencyStatus;
  }

  if (isCoordinator && typeof body.assignedAdvocateId === 'string') {
    const advId = body.assignedAdvocateId.trim();
    const chosenAdv = ADVOCATES.find((a) => a.id === advId);
    targetCase.assignedAdvocateId = chosenAdv ? chosenAdv.id : '';
    targetCase.assignedAdvocateName = chosenAdv ? chosenAdv.fullName : '';
  }

  if (isCoordinator && typeof body.estimatedResponseWindow === 'string') {
    targetCase.estimatedResponseWindow = sanitizeString(body.estimatedResponseWindow, 80);
  }

  targetCase.updatedAt = now;

  const customNote = typeof body.note === 'string' ? body.note.trim() : '';
  targetCase.activityLogs.push({
    id: `log_${Date.now().toString(36)}`,
    authorId: caller.uid,
    actorRole: isCoordinator ? 'operations' : 'advocate',
    status: targetCase.status,
    note: sanitizeString(
      customNote ||
        `${isCoordinator ? 'Operations' : 'Assigned Advocate'} updated case status to ${targetCase.status}${
          targetCase.assignedAdvocateName ? ` (${targetCase.assignedAdvocateName})` : ''
        }.`,
      FIELD_LIMITS.LOG_NOTE_MAX
    ),
    createdAt: now,
  });

  const updated = await updateEmergencyCaseRecord(targetCase);
  return NextResponse.json({ updated: true, caseItem: updated });
}

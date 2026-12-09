import { NextRequest, NextResponse } from 'next/server';
import {
  firestoreRestCommitCreateWithServerTime,
  firestoreRestRunQuery,
  verifyFirebaseBearerToken,
} from '@/lib/server-auth';
import { EMERGENCY_ISSUE_TYPES } from '@/lib/legal-data';
import {
  FIELD_LIMITS,
  generateCaseRef,
  isValidIndianMobile,
  sanitizeString,
} from '@/lib/validation';
import { computeAutomatedDispatch } from '@/lib/automation-engine';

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
    'emergencyCases',
    scopeAll ? undefined : caller.uid,
    25
  );

  if (!result.ok) {
    return NextResponse.json(
      {
        error:
          result.status === 403
            ? 'Forbidden by database security rules for requested scope.'
            : 'Unable to query emergency cases.',
      },
      { status: result.status === 403 ? 403 : 500 }
    );
  }

  return NextResponse.json({
    uid: caller.uid,
    count: result.rows.length,
    cases: result.rows,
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
  if (city.length < 2 || state.length < 2 || natureOfEmergency.length < 3 || description.length < 10) {
    return NextResponse.json(
      { error: 'city, state, natureOfEmergency, and description (>= 10 chars) are required.' },
      { status: 400 }
    );
  }

  const caseRef = generateCaseRef('EMG');
  const dispatchPreview = computeAutomatedDispatch({
    issueType,
    city,
    state,
    preferredLanguage,
  });

  const payload = {
    caseRef,
    userId: caller.uid,
    issueType,
    applicantName: sanitizeString(applicantName, FIELD_LIMITS.NAME_MAX),
    mobile: sanitizeString(mobile, FIELD_LIMITS.PHONE_MAX),
    city: sanitizeString(city, FIELD_LIMITS.CITY_MAX),
    state: sanitizeString(state, FIELD_LIMITS.STATE_MAX),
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
  };

  const writeRes = await firestoreRestCommitCreateWithServerTime(
    caller.idToken,
    `emergencyCases/${caseRef}`,
    payload,
    ['createdAt', 'updatedAt']
  );

  if (!writeRes.ok) {
    return NextResponse.json(
      { error: 'Database rejected emergency case write.' },
      { status: writeRes.status === 403 ? 403 : 500 }
    );
  }

  return NextResponse.json(
    {
      created: true,
      caseRef,
      status: 'REQUEST RECEIVED',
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

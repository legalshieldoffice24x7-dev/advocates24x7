import { NextRequest, NextResponse } from 'next/server';
import {
  firestoreRestCommitCreateWithServerTime,
  firestoreRestCommitUpdateWithServerTime,
  verifyFirebaseBearerToken,
} from '@/lib/server-auth';
import { computeAutomatedDispatch } from '@/lib/automation-engine';
import { FIELD_LIMITS, generateCaseRef, sanitizeString, VALID_ID_REGEX } from '@/lib/validation';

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

  const issueType =
    typeof body.issueType === 'string' && body.issueType.trim()
      ? body.issueType.trim()
      : 'Police Station Assistance';
  const city = typeof body.city === 'string' ? body.city.trim() : 'New Delhi';
  const state = typeof body.state === 'string' ? body.state.trim() : 'Delhi';
  const preferredLanguage =
    typeof body.preferredLanguage === 'string' ? body.preferredLanguage.trim() : 'English';
  const caseRef = typeof body.caseRef === 'string' ? body.caseRef.trim() : '';
  const apply = Boolean(body.apply);

  const recommendation = computeAutomatedDispatch({
    issueType,
    city,
    state,
    preferredLanguage,
  });

  let appliedToDatabase = false;
  let applyError: string | null = null;

  if (apply && caseRef && VALID_ID_REGEX.test(caseRef)) {
    const updateRes = await firestoreRestCommitUpdateWithServerTime(
      caller.idToken,
      `emergencyCases/${caseRef}`,
      {
        status: recommendation.suggestedStatus,
        assignedAdvocateId: recommendation.recommendedAdvocate.id,
        assignedAdvocateName: sanitizeString(
          recommendation.recommendedAdvocate.fullName,
          FIELD_LIMITS.NAME_MAX
        ),
        estimatedResponseWindow: sanitizeString(
          recommendation.estimatedResponseWindow,
          80
        ),
      },
      ['updatedAt']
    );

    if (updateRes.ok) {
      appliedToDatabase = true;
      const logId = generateCaseRef('AUT');
      await firestoreRestCommitCreateWithServerTime(
        caller.idToken,
        `automationLogs/${logId}`,
        {
          logId,
          ruleName: 'Auto-Match Duty Advocate on Emergency Intake',
          triggerEvent: 'EMERGENCY_CASE_CREATED',
          targetCollection: 'emergencyCases',
          targetDocId: caseRef,
          status: 'EXECUTED',
          summary: sanitizeString(
            `API Auto-Dispatch matched ${recommendation.recommendedAdvocate.fullName} (Score ${recommendation.matchScore}/100: ${recommendation.matchReasons.join(', ')}).`,
            600
          ),
          triggeredByUid: caller.uid,
        },
        ['createdAt']
      );
    } else {
      applyError =
        updateRes.status === 403
          ? 'Caller lacks coordinator/admin permission to apply dispatch directly.'
          : 'Unable to update target emergency case.';
    }
  }

  return NextResponse.json({
    engine: 'LEGAL_SHIELD_AUTO_DISPATCH_V1',
    evaluatedAt: new Date().toISOString(),
    appliedToDatabase,
    applyError,
    recommendation: {
      advocateId: recommendation.recommendedAdvocate.id,
      advocateName: recommendation.recommendedAdvocate.fullName,
      barCouncilId: recommendation.recommendedAdvocate.barCouncilId,
      city: recommendation.recommendedAdvocate.city,
      state: recommendation.recommendedAdvocate.state,
      matchScore: recommendation.matchScore,
      matchReasons: recommendation.matchReasons,
      urgencyTier: recommendation.urgencyTier,
      suggestedStatus: recommendation.suggestedStatus,
      estimatedResponseWindow: recommendation.estimatedResponseWindow,
    },
  });
}

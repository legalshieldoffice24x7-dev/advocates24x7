import { NextRequest, NextResponse } from 'next/server';
import { getStore, persistStore } from '@/lib/app-store';
import { computeAutomatedDispatch } from '@/lib/automation-engine';
import { findEmergencyCaseByRef, updateEmergencyCaseRecord } from '@/lib/db-sync';
import { verifySessionBearerToken } from '@/lib/server-auth';
import { FIELD_LIMITS, generateCaseRef, sanitizeString, VALID_ID_REGEX } from '@/lib/validation';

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
    liveOverrides: store.advocateStatuses,
  });

  let appliedToDatabase = false;
  let applyError: string | null = null;

  if (apply && caseRef && VALID_ID_REGEX.test(caseRef)) {
    const target = await findEmergencyCaseByRef(caseRef);
    if (caller.role !== 'coordinator' && caller.role !== 'admin') {
      applyError = 'Caller lacks coordinator/admin permission to apply dispatch directly.';
    } else if (!target) {
      applyError = 'Unable to update target emergency case.';
    } else {
      const now = new Date().toISOString();
      target.status = recommendation.suggestedStatus;
      target.assignedAdvocateId = recommendation.recommendedAdvocate.id;
      target.assignedAdvocateName = sanitizeString(
        recommendation.recommendedAdvocate.fullName,
        FIELD_LIMITS.NAME_MAX
      );
      target.estimatedResponseWindow = sanitizeString(
        recommendation.estimatedResponseWindow,
        80
      );
      target.updatedAt = now;
      target.activityLogs.push({
        id: `log_${Date.now().toString(36)}`,
        authorId: caller.uid,
        actorRole: 'operations',
        status: recommendation.suggestedStatus,
        note: sanitizeString(
          `Automated Dispatch assigned ${recommendation.recommendedAdvocate.fullName} (Score ${recommendation.matchScore}/100 · ${recommendation.matchReasons.join(', ')}).`,
          FIELD_LIMITS.LOG_NOTE_MAX
        ),
        createdAt: now,
      });

      await updateEmergencyCaseRecord(target);

      const logId = generateCaseRef('AUT');
      store.automationLogs[logId] = {
        id: logId,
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
        createdAt: now,
      };
      persistStore();
      appliedToDatabase = true;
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

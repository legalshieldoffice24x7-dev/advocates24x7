import { NextRequest, NextResponse } from 'next/server';
import { ADVOCATES } from '@/lib/advocates-data';
import {
  ADMIN_OPERATIONS_EMAIL,
  getStore,
  persistStore,
  sortDescByCreatedAt,
} from '@/lib/app-store';
import {
  findStoredUserByUid,
  listAllStoredUsers,
  listEmergencyCases,
  saveStoredUser,
  syncAdvocateWorkspaceDutyStatus,
} from '@/lib/db-sync';
import { DEFAULT_AUTOMATION_RULES } from '@/lib/automation-engine';
import { validateSafeHttpsWebhookUrl, verifySessionBearerToken } from '@/lib/server-auth';
import {
  FIELD_LIMITS,
  USER_ROLES,
  UserRole,
  generateCaseRef,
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
  const advStatusQuery = req.nextUrl.searchParams.get('advocateId')?.trim();
  if (advStatusQuery && (caller.role === 'advocate' || caller.role === 'admin' || caller.role === 'coordinator')) {
    return NextResponse.json({
      advocateStatus: store.advocateStatuses[advStatusQuery] || null,
    });
  }

  if (caller.role !== 'coordinator' && caller.role !== 'admin') {
    return NextResponse.json(
      { error: 'Forbidden: Operations Coordinator or Administrator access required.' },
      { status: 403 }
    );
  }

  const isAdmin = caller.role === 'admin';
  const rules = Object.values(store.automationRules).sort(
    (a, b) => a.priorityOrder - b.priorityOrder
  );
  const [cases, allUsers] = await Promise.all([
    listEmergencyCases({ scope: 'all' }),
    isAdmin ? listAllStoredUsers() : Promise.resolve([]),
  ]);

  return NextResponse.json({
    cases,
    advocateStatuses: store.advocateStatuses,
    enrolments: sortDescByCreatedAt(Object.values(store.advocateEnrolments)).slice(0, 30),
    consultations: sortDescByCreatedAt(Object.values(store.consultations)).slice(0, 30),
    docRequests: sortDescByCreatedAt(Object.values(store.documentRequests)).slice(0, 30),
    automationRules: rules,
    automationLogs: sortDescByCreatedAt(Object.values(store.automationLogs)).slice(0, 30),
    eventSessions: Object.values(store.eventSessions),
    sessionRegistrations: sortDescByCreatedAt(
      Object.values(store.sessionRegistrations)
    ).slice(0, 40),
    academySessions: Object.values(store.academySessions),
    academyEnrollments: sortDescByCreatedAt(Object.values(store.academyEnrollments)).slice(
      0,
      40
    ),
    users: isAdmin
      ? allUsers.map((u) => ({
          uid: u.uid,
          displayName: u.displayName,
          email: u.email,
          role: u.role,
          linkedAdvocateId: u.linkedAdvocateId || ADVOCATES[0].id,
        }))
      : [],
    webhooks: isAdmin ? Object.values(store.apiWebhooks) : [],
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

  const action = typeof body.action === 'string' ? body.action.trim() : '';
  const store = getStore();
  const now = new Date().toISOString();

  if (action === 'update_advocate_status') {
    const advocateId = typeof body.advocateId === 'string' ? body.advocateId.trim() : '';
    const isCoordinator = caller.role === 'coordinator' || caller.role === 'admin';
    const isOwnAdvocate =
      caller.role === 'advocate' &&
      Boolean(caller.linkedAdvocateId) &&
      caller.linkedAdvocateId === advocateId;

    if (!isCoordinator && !isOwnAdvocate) {
      return NextResponse.json(
        { error: 'Forbidden: Can only update own verified Advocate duty status or Operations roster.' },
        { status: 403 }
      );
    }

    if (!advocateId || !ADVOCATES.some((a) => a.id === advocateId)) {
      return NextResponse.json({ error: 'Valid advocateId is required.' }, { status: 400 });
    }

    const availableNow = Boolean(body.availableNow);
    const locationConsent = Boolean(body.locationConsent);
    const serviceAreaNote = sanitizeString(
      typeof body.serviceAreaNote === 'string' && body.serviceAreaNote.trim()
        ? body.serviceAreaNote
        : isCoordinator
        ? 'Updated by 24×7 Operations Control Room'
        : 'Updated from Advocate Workspace',
      160
    );

    const nextStatus = {
      advocateId,
      availableNow,
      locationConsent,
      serviceAreaNote,
      updatedAt: now,
    };
    await syncAdvocateWorkspaceDutyStatus(nextStatus);
    return NextResponse.json({
      updated: true,
      advocateStatus: nextStatus,
    });
  }

  // Remaining actions require Admin
  if (caller.role !== 'admin') {
    return NextResponse.json(
      { error: 'Forbidden: Operations Administrator privileges required.' },
      { status: 403 }
    );
  }

  if (action === 'assign_role') {
    const targetUid = typeof body.uid === 'string' ? body.uid.trim() : '';
    const nextRole = typeof body.role === 'string' ? body.role.trim() : '';
    const linkedAdvocateId =
      typeof body.linkedAdvocateId === 'string' ? body.linkedAdvocateId.trim() : '';

    const targetUser = await findStoredUserByUid(targetUid);
    if (
      !targetUid ||
      !targetUser ||
      !USER_ROLES.some((r) => r.value === nextRole)
    ) {
      return NextResponse.json(
        { error: 'Valid target user uid and role are required.' },
        { status: 400 }
      );
    }

    if (
      targetUser.email.toLowerCase() === ADMIN_OPERATIONS_EMAIL.toLowerCase() &&
      nextRole !== 'admin'
    ) {
      return NextResponse.json(
        { error: 'Primary Operations Administrator role cannot be downgraded.' },
        { status: 400 }
      );
    }

    const chosenAdv =
      nextRole === 'advocate'
        ? ADVOCATES.find((a) => a.id === linkedAdvocateId) || ADVOCATES[0]
        : null;

    targetUser.role = nextRole as UserRole;
    targetUser.linkedAdvocateId = chosenAdv ? chosenAdv.id : '';
    targetUser.barCouncilId = chosenAdv ? chosenAdv.barCouncilId : '';
    targetUser.updatedAt = now;
    await saveStoredUser(targetUser);

    const logId = generateCaseRef('AUT');
    store.automationLogs[logId] = {
      id: logId,
      logId,
      ruleName: 'RBAC Role Assignment Update',
      triggerEvent: 'ADVOCATE_ENROLMENT_APPROVED',
      targetCollection: 'users',
      targetDocId: targetUid,
      status: 'EXECUTED',
      summary: sanitizeString(
        `Admin assigned role "${nextRole}" to ${targetUser.email}.`,
        FIELD_LIMITS.LOG_NOTE_MAX
      ),
      triggeredByUid: caller.uid,
      createdAt: now,
    };

    persistStore();
    return NextResponse.json({ updated: true, uid: targetUid, role: nextRole });
  }

  if (action === 'seed_automation_rules') {
    for (const rule of DEFAULT_AUTOMATION_RULES) {
      store.automationRules[rule.ruleId] = {
        ...rule,
        id: rule.ruleId,
        executionCount: store.automationRules[rule.ruleId]?.executionCount || 0,
        updatedBy: caller.uid,
        createdAt: store.automationRules[rule.ruleId]?.createdAt || now,
        updatedAt: now,
      };
    }
    persistStore();
    return NextResponse.json({ seeded: true, count: DEFAULT_AUTOMATION_RULES.length });
  }

  if (action === 'toggle_rule') {
    const ruleId = typeof body.ruleId === 'string' ? body.ruleId.trim() : '';
    if (!ruleId || !VALID_ID_REGEX.test(ruleId) || !store.automationRules[ruleId]) {
      return NextResponse.json({ error: 'Valid ruleId is required.' }, { status: 400 });
    }
    const rule = store.automationRules[ruleId];
    rule.enabled = !rule.enabled;
    rule.updatedBy = caller.uid;
    rule.updatedAt = now;
    persistStore();
    return NextResponse.json({ updated: true, rule });
  }

  if (action === 'create_webhook') {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const targetUrl = typeof body.targetUrl === 'string' ? body.targetUrl.trim() : '';
    if (name.length < 2) {
      return NextResponse.json({ error: 'Webhook name is required.' }, { status: 400 });
    }
    const urlCheck = validateSafeHttpsWebhookUrl(targetUrl);
    if (!urlCheck.valid) {
      return NextResponse.json(
        { error: urlCheck.reason || 'Webhook URL rejected by security policy.' },
        { status: 400 }
      );
    }

    const webhookId = generateCaseRef('WHK');
    store.apiWebhooks[webhookId] = {
      id: webhookId,
      webhookId,
      name: sanitizeString(name, FIELD_LIMITS.NAME_MAX),
      targetUrl: sanitizeString(targetUrl, FIELD_LIMITS.WEBHOOK_URL_MAX),
      events: ['EMERGENCY_CASE_CREATED', 'ADVOCATE_ASSIGNED'],
      enabled: true,
      lastStatus: 'Registered',
      updatedBy: caller.uid,
      createdAt: now,
      updatedAt: now,
    };
    persistStore();
    return NextResponse.json(
      { created: true, webhookId, webhook: store.apiWebhooks[webhookId] },
      { status: 201 }
    );
  }

  return NextResponse.json({ error: 'Unsupported operations action.' }, { status: 400 });
}

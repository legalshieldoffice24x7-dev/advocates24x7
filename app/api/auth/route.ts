import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_OPERATIONS_EMAIL, StoredUser } from '@/lib/app-store';
import {
  findStoredUserByEmail,
  findStoredUserByUid,
  recordAdvocateWorkspaceSignIn,
  saveStoredUser,
} from '@/lib/db-sync';
import { isMongoConfigured } from '@/lib/mongodb';
import {
  ensureAdminUserRecord,
  hashPassword,
  isAdminPasscodeConfigured,
  issueSessionToken,
  setInitialAdminPasscode,
  verifyAdminPasscode,
  verifyPassword,
  verifySessionBearerToken,
} from '@/lib/server-auth';
import { FIELD_LIMITS, sanitizeString } from '@/lib/validation';

function formatClientUser(u: StoredUser) {
  return {
    uid: u.uid,
    displayName: u.displayName,
    email: u.email,
    emailVerified: true,
    role: u.role,
    linkedAdvocateId: u.linkedAdvocateId || null,
    barCouncilId: u.barCouncilId || null,
    preferredLanguage: u.preferredLanguage || 'English',
  };
}

export async function GET(req: NextRequest) {
  const caller = await verifySessionBearerToken(req);
  const adminConfigured = isAdminPasscodeConfigured();
  const mongoConfigured = isMongoConfigured();

  if (!caller) {
    return NextResponse.json({
      authenticated: false,
      user: null,
      adminConfigured,
      mongoConfigured,
    });
  }

  const stored = await findStoredUserByUid(caller.uid);

  return NextResponse.json({
    authenticated: true,
    adminConfigured,
    mongoConfigured,
    user: stored
      ? formatClientUser(stored)
      : {
          uid: caller.uid,
          displayName: caller.name,
          email: caller.email,
          emailVerified: true,
          role: caller.role,
          linkedAdvocateId: caller.linkedAdvocateId || null,
          barCouncilId: caller.barCouncilId || null,
          preferredLanguage: 'English',
        },
  });
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const action = typeof body.action === 'string' ? body.action.trim() : 'login';

  // --- Flow 1: Client Portal Create Account ---
  if (action === 'register') {
    const displayName =
      typeof body.displayName === 'string' ? body.displayName.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const preferredLanguage =
      typeof body.preferredLanguage === 'string' && body.preferredLanguage.trim()
        ? body.preferredLanguage.trim()
        : 'English';

    if (displayName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: 'Please provide your full name and a valid email address.' },
        { status: 400 }
      );
    }
    if (password.length < 8) {
      return NextResponse.json(
        { error: 'Password must be at least 8 characters long.' },
        { status: 400 }
      );
    }
    if (email === ADMIN_OPERATIONS_EMAIL.toLowerCase()) {
      return NextResponse.json(
        { error: 'Operations Administrator email must authenticate via Admin Access.' },
        { status: 403 }
      );
    }

    if (await findStoredUserByEmail(email)) {
      return NextResponse.json(
        { error: 'An account with this email already exists. Please sign in.' },
        { status: 409 }
      );
    }

    const uid = `usr_${crypto.randomBytes(8).toString('hex')}`;
    const now = new Date().toISOString();
    const newUser: StoredUser = {
      uid,
      displayName: sanitizeString(displayName, FIELD_LIMITS.NAME_MAX),
      email: sanitizeString(email, FIELD_LIMITS.EMAIL_MAX),
      passwordHash: hashPassword(password),
      preferredLanguage: sanitizeString(preferredLanguage, FIELD_LIMITS.LANGUAGE_MAX),
      role: 'client',
      linkedAdvocateId: '',
      barCouncilId: '',
      createdAt: now,
      updatedAt: now,
    };

    await saveStoredUser(newUser);
    const token = issueSessionToken(newUser);

    return NextResponse.json(
      {
        token,
        user: formatClientUser(newUser),
      },
      { status: 201 }
    );
  }

  // --- Flow 2: Client Portal Sign In ---
  if (action === 'login') {
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required.' },
        { status: 400 }
      );
    }

    if (email === ADMIN_OPERATIONS_EMAIL.toLowerCase()) {
      if (!verifyAdminPasscode(password)) {
        return NextResponse.json(
          { error: 'Invalid Operations Administrator credentials.' },
          { status: 401 }
        );
      }
      const adminUser = await ensureAdminUserRecord();
      const token = issueSessionToken(adminUser);
      return NextResponse.json({
        token,
        user: formatClientUser(adminUser),
      });
    }

    const existing = await findStoredUserByEmail(email);
    if (!existing || !existing.passwordHash || !verifyPassword(password, existing.passwordHash)) {
      return NextResponse.json(
        { error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    // Refresh login timestamp in MongoDB/store without altering roles
    await saveStoredUser({ ...existing, updatedAt: new Date().toISOString() });
    const token = issueSessionToken(existing);
    return NextResponse.json({
      token,
      user: formatClientUser(existing),
    });
  }

  // --- Flow 3: Advocate Workspace Sign In ---
  if (action === 'advocate_login') {
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const barCouncilId =
      typeof body.barCouncilId === 'string' ? body.barCouncilId.trim() : '';

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Advocate email and password are required.' },
        { status: 400 }
      );
    }

    // Support Operations Admin signing into Advocate Workspace for panel preview
    if (email === ADMIN_OPERATIONS_EMAIL.toLowerCase()) {
      if (!verifyAdminPasscode(password)) {
        return NextResponse.json(
          { error: 'Invalid Operations Administrator credentials.' },
          { status: 401 }
        );
      }
      const adminUser = await ensureAdminUserRecord();
      const token = issueSessionToken(adminUser);
      return NextResponse.json({
        token,
        user: formatClientUser(adminUser),
      });
    }

    const existing = await findStoredUserByEmail(email);
    if (!existing || !existing.passwordHash || !verifyPassword(password, existing.passwordHash)) {
      return NextResponse.json(
        { error: 'Invalid Advocate Workspace email or password.' },
        { status: 401 }
      );
    }

    if (existing.role !== 'advocate' && existing.role !== 'admin') {
      return NextResponse.json(
        {
          error:
            'Your account does not hold an active Verified Advocate role yet. Submit Bar Council enrolment at /advocates/enroll and await Operations approval.',
        },
        { status: 403 }
      );
    }

    // When a Bar Council ID is supplied during Advocate Workspace sign-in, verify it matches
    // the verified Bar Council credential bound to the advocate's account.
    if (
      barCouncilId &&
      existing.barCouncilId &&
      existing.barCouncilId.trim().toLowerCase() !== barCouncilId.toLowerCase()
    ) {
      return NextResponse.json(
        { error: 'Bar Council Enrolment ID does not match this Advocate account.' },
        { status: 401 }
      );
    }

    await saveStoredUser({ ...existing, updatedAt: new Date().toISOString() });
    const workspace = await recordAdvocateWorkspaceSignIn(existing);
    const token = issueSessionToken(existing);

    return NextResponse.json({
      token,
      user: formatClientUser(existing),
      workspace,
    });
  }

  if (action === 'bootstrap_admin') {
    if (isAdminPasscodeConfigured()) {
      return NextResponse.json(
        { error: 'Operations Administrator passcode is already configured. Please sign in.' },
        { status: 403 }
      );
    }

    const passcode = typeof body.passcode === 'string' ? body.passcode : '';
    if (passcode.length < 8) {
      return NextResponse.json(
        { error: 'Operations passcode must be at least 8 characters long.' },
        { status: 400 }
      );
    }

    const adminUser = await setInitialAdminPasscode(passcode);
    const token = issueSessionToken(adminUser);
    return NextResponse.json(
      {
        configured: true,
        token,
        user: formatClientUser(adminUser),
      },
      { status: 201 }
    );
  }

  if (action === 'admin_login') {
    const passcode = typeof body.passcode === 'string' ? body.passcode : '';
    if (!isAdminPasscodeConfigured()) {
      return NextResponse.json(
        { error: 'Operations Administrator passcode is not configured yet.' },
        { status: 400 }
      );
    }
    if (!passcode || !verifyAdminPasscode(passcode)) {
      return NextResponse.json(
        { error: 'Invalid Operations Administrator passcode.' },
        { status: 401 }
      );
    }

    const adminUser = await ensureAdminUserRecord();
    const token = issueSessionToken(adminUser);
    return NextResponse.json({
      token,
      user: formatClientUser(adminUser),
    });
  }

  return NextResponse.json({ error: 'Unsupported auth action.' }, { status: 400 });
}

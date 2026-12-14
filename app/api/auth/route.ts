import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  ADMIN_OPERATIONS_EMAIL,
  findUserByEmail,
  getStore,
  persistStore,
  StoredUser,
} from '@/lib/app-store';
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
  };
}

export async function GET(req: NextRequest) {
  const caller = await verifySessionBearerToken(req);
  const adminConfigured = isAdminPasscodeConfigured();

  if (!caller) {
    return NextResponse.json({
      authenticated: false,
      user: null,
      adminConfigured,
    });
  }

  const store = getStore();
  const stored = store.users[caller.uid];

  return NextResponse.json({
    authenticated: true,
    adminConfigured,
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

  if (action === 'register') {
    const displayName =
      typeof body.displayName === 'string' ? body.displayName.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (displayName.length < 2 || !email.includes('@') || email.length < 5) {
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

    if (findUserByEmail(email)) {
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
      preferredLanguage: 'English',
      role: 'client',
      linkedAdvocateId: '',
      barCouncilId: '',
      createdAt: now,
      updatedAt: now,
    };

    const store = getStore();
    store.users[uid] = newUser;
    persistStore();

    const token = issueSessionToken(newUser);
    return NextResponse.json(
      {
        token,
        user: formatClientUser(newUser),
      },
      { status: 201 }
    );
  }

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
      const adminUser = ensureAdminUserRecord();
      const token = issueSessionToken(adminUser);
      return NextResponse.json({
        token,
        user: formatClientUser(adminUser),
      });
    }

    const existing = findUserByEmail(email);
    if (!existing || !existing.passwordHash || !verifyPassword(password, existing.passwordHash)) {
      return NextResponse.json(
        { error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    const token = issueSessionToken(existing);
    return NextResponse.json({
      token,
      user: formatClientUser(existing),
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

    const adminUser = setInitialAdminPasscode(passcode);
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

    const adminUser = ensureAdminUserRecord();
    const token = issueSessionToken(adminUser);
    return NextResponse.json({
      token,
      user: formatClientUser(adminUser),
    });
  }

  return NextResponse.json({ error: 'Unsupported auth action.' }, { status: 400 });
}

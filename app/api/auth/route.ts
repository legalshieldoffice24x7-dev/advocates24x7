import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_OPERATIONS_EMAIL, getStore, persistStore, StoredUser } from '@/lib/app-store';
import {
  findStoredUserByEmail,
  findStoredUserByUid,
  recordAdvocateWorkspaceSignIn,
  saveStoredUser,
} from '@/lib/db-sync';
import { AdvocateWorkspaceModel } from '@/lib/models/AdvocateWorkspace';
import { UserModel } from '@/lib/models/User';
import { connectMongo, isMongoConfigured } from '@/lib/mongodb';
import {
  ensureAdminUserRecord,
  hashPassword,
  isAdminPasscodeConfiguredAsync,
  issueSessionToken,
  setInitialAdminPasscode,
  verifyAdminPasscodeAsync,
  verifyPassword,
  verifySessionBearerToken,
} from '@/lib/server-auth';
import { FIELD_LIMITS, sanitizeString } from '@/lib/validation';

interface ClientUserShape {
  uid: string;
  displayName: string;
  email: string;
  role: StoredUser['role'];
  linkedAdvocateId?: string;
  barCouncilId?: string;
  preferredLanguage?: string;
  lastLoginAt?: Date | string;
  updatedAt?: Date | string;
}

/**
 * Strips sensitive fields (such as `passwordHash`) before sending user data to the client.
 */
function formatClientUser(u: ClientUserShape) {
  const loginStamp = u.lastLoginAt || u.updatedAt;
  return {
    uid: u.uid,
    displayName: u.displayName,
    email: u.email,
    emailVerified: true,
    role: u.role,
    linkedAdvocateId: u.linkedAdvocateId || null,
    barCouncilId: u.barCouncilId || null,
    preferredLanguage: u.preferredLanguage || 'English',
    lastLoginAt: loginStamp ? new Date(loginStamp).toISOString() : null,
  };
}

/**
 * Connects to MongoDB when `MONGODB_URI` is configured.
 * If `MONGODB_URI` is configured but the cluster cannot be reached, returns `dbError`
 * so the caller gets an explicit 503 rather than silently splitting state.
 */
async function resolveDatabase() {
  const mongoConfigured = isMongoConfigured();
  const db = await connectMongo();
  if (mongoConfigured && !db) {
    return {
      mongoConfigured,
      db: null,
      dbError: NextResponse.json(
        {
          error:
            'MongoDB database is configured but unreachable. Verify MONGODB_URI and network access.',
        },
        { status: 503 }
      ),
    };
  }
  return { mongoConfigured, db, dbError: null };
}

export async function GET(req: NextRequest) {
  const { mongoConfigured, db, dbError } = await resolveDatabase();
  if (dbError) return dbError;

  const caller = await verifySessionBearerToken(req);
  const adminConfigured = await isAdminPasscodeConfiguredAsync();
  const storage = db ? 'mongodb' : 'local-store';

  if (!caller) {
    return NextResponse.json({
      authenticated: false,
      user: null,
      workspace: null,
      adminConfigured,
      mongoConfigured,
      storage,
    });
  }

  // Fetch latest user profile directly from MongoDB when connected
  if (db) {
    const userDoc = await UserModel.findOne({ uid: caller.uid }).lean().exec();
    const workspaceDoc =
      userDoc && (userDoc.role === 'advocate' || userDoc.role === 'admin')
        ? await AdvocateWorkspaceModel.findOne({ userId: caller.uid }).lean().exec()
        : null;

    return NextResponse.json({
      authenticated: true,
      adminConfigured,
      mongoConfigured,
      storage,
      user: userDoc
        ? formatClientUser(userDoc)
        : {
            uid: caller.uid,
            displayName: caller.name,
            email: caller.email,
            emailVerified: true,
            role: caller.role,
            linkedAdvocateId: caller.linkedAdvocateId || null,
            barCouncilId: caller.barCouncilId || null,
            preferredLanguage: 'English',
            lastLoginAt: null,
          },
      workspace: workspaceDoc
        ? {
            advocateId: workspaceDoc.advocateId,
            barCouncilId: workspaceDoc.barCouncilId,
            availableNow: workspaceDoc.availableNow,
            locationConsent: workspaceDoc.locationConsent,
            serviceAreaNote: workspaceDoc.serviceAreaNote,
            signInCount: workspaceDoc.signInCount,
            lastSignedInAt: workspaceDoc.lastSignedInAt,
          }
        : null,
    });
  }

  const stored = await findStoredUserByUid(caller.uid);
  return NextResponse.json({
    authenticated: true,
    adminConfigured,
    mongoConfigured,
    storage,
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
          lastLoginAt: null,
        },
    workspace: null,
  });
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const { db, dbError } = await resolveDatabase();
  if (dbError) return dbError;

  const storage = db ? 'mongodb' : 'local-store';
  const action = typeof body.action === 'string' ? body.action.trim() : 'login';

  // --- Flow 1: Client Portal Create Account (Fetch duplicate check & Store new user in MongoDB) ---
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

    const cleanName = sanitizeString(displayName, FIELD_LIMITS.NAME_MAX);
    const cleanEmail = sanitizeString(email, FIELD_LIMITS.EMAIL_MAX);
    const cleanLanguage = sanitizeString(preferredLanguage, FIELD_LIMITS.LANGUAGE_MAX);
    const passwordHash = hashPassword(password);
    const uid = `usr_${crypto.randomBytes(8).toString('hex')}`;
    const now = new Date();

    if (db) {
      // 1. Fetch from MongoDB to prevent duplicate accounts
      const existingDoc = await UserModel.findOne({ email: cleanEmail })
        .select('uid')
        .lean()
        .exec();
      if (existingDoc) {
        return NextResponse.json(
          { error: 'An account with this email already exists. Please sign in.' },
          { status: 409 }
        );
      }

      // 2. Store new client account directly in MongoDB `users` collection
      try {
        const createdDoc = await UserModel.create({
          uid,
          displayName: cleanName,
          email: cleanEmail,
          passwordHash,
          preferredLanguage: cleanLanguage,
          role: 'client',
          linkedAdvocateId: '',
          barCouncilId: '',
          lastLoginAt: now,
        });

        const storedMirror: StoredUser = {
          uid: createdDoc.uid,
          displayName: createdDoc.displayName,
          email: createdDoc.email,
          passwordHash: createdDoc.passwordHash,
          preferredLanguage: createdDoc.preferredLanguage,
          role: createdDoc.role,
          linkedAdvocateId: createdDoc.linkedAdvocateId,
          barCouncilId: createdDoc.barCouncilId,
          createdAt: createdDoc.createdAt.toISOString(),
          updatedAt: createdDoc.updatedAt.toISOString(),
        };
        const store = getStore();
        store.users[storedMirror.uid] = storedMirror;
        persistStore();

        const token = issueSessionToken(storedMirror);
        return NextResponse.json(
          {
            token,
            user: formatClientUser(createdDoc),
            storage,
          },
          { status: 201 }
        );
      } catch (err: unknown) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? (err as { code?: number }).code
            : undefined;
        if (code === 11000) {
          return NextResponse.json(
            { error: 'An account with this email already exists. Please sign in.' },
            { status: 409 }
          );
        }
        throw err;
      }
    }

    // Local preview store path when MONGODB_URI is not configured
    if (await findStoredUserByEmail(cleanEmail)) {
      return NextResponse.json(
        { error: 'An account with this email already exists. Please sign in.' },
        { status: 409 }
      );
    }

    const isoNow = now.toISOString();
    const newUser: StoredUser = {
      uid,
      displayName: cleanName,
      email: cleanEmail,
      passwordHash,
      preferredLanguage: cleanLanguage,
      role: 'client',
      linkedAdvocateId: '',
      barCouncilId: '',
      createdAt: isoNow,
      updatedAt: isoNow,
    };

    await saveStoredUser(newUser);
    const token = issueSessionToken(newUser);

    return NextResponse.json(
      {
        token,
        user: formatClientUser(newUser),
        storage,
      },
      { status: 201 }
    );
  }

  // --- Flow 2: Client Portal Sign In (Fetch user from DB & Store lastLoginAt in DB) ---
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
      if (!(await verifyAdminPasscodeAsync(password))) {
        return NextResponse.json(
          { error: 'Invalid Operations Administrator credentials.' },
          { status: 401 }
        );
      }
      const adminUser = await ensureAdminUserRecord();
      await saveStoredUser({ ...adminUser, updatedAt: new Date().toISOString() });
      const token = issueSessionToken(adminUser);
      return NextResponse.json({
        token,
        user: formatClientUser(adminUser),
        storage,
      });
    }

    if (db) {
      // 1. Fetch user document from MongoDB by exact normalized email
      const userDoc = await UserModel.findOne({ email }).exec();
      if (!userDoc || !userDoc.passwordHash || !verifyPassword(password, userDoc.passwordHash)) {
        return NextResponse.json(
          { error: 'Invalid email or password.' },
          { status: 401 }
        );
      }

      // 2. Persist fresh login timestamp in MongoDB
      const updatedDoc =
        (await UserModel.findOneAndUpdate(
          { uid: userDoc.uid },
          { $set: { lastLoginAt: new Date() } },
          { new: true }
        ).exec()) || userDoc;

      const mirrorUser: StoredUser = {
        uid: updatedDoc.uid,
        displayName: updatedDoc.displayName,
        email: updatedDoc.email,
        passwordHash: updatedDoc.passwordHash,
        preferredLanguage: updatedDoc.preferredLanguage,
        role: updatedDoc.role,
        linkedAdvocateId: updatedDoc.linkedAdvocateId,
        barCouncilId: updatedDoc.barCouncilId,
        createdAt: updatedDoc.createdAt.toISOString(),
        updatedAt: updatedDoc.updatedAt.toISOString(),
      };
      getStore().users[mirrorUser.uid] = mirrorUser;

      const token = issueSessionToken(mirrorUser);
      return NextResponse.json({
        token,
        user: formatClientUser(updatedDoc),
        storage,
      });
    }

    const existing = await findStoredUserByEmail(email);
    if (!existing || !existing.passwordHash || !verifyPassword(password, existing.passwordHash)) {
      return NextResponse.json(
        { error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    const updated = await saveStoredUser({ ...existing, updatedAt: new Date().toISOString() });
    const token = issueSessionToken(updated);
    return NextResponse.json({
      token,
      user: formatClientUser(updated),
      storage,
    });
  }

  // --- Flow 3: Advocate Workspace Sign In (Fetch user + Store session in MongoDB) ---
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
      if (!(await verifyAdminPasscodeAsync(password))) {
        return NextResponse.json(
          { error: 'Invalid Operations Administrator credentials.' },
          { status: 401 }
        );
      }
      const adminUser = await ensureAdminUserRecord();
      const workspace = await recordAdvocateWorkspaceSignIn(adminUser);
      const token = issueSessionToken(adminUser);
      return NextResponse.json({
        token,
        user: formatClientUser(adminUser),
        workspace,
        storage,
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

    // Update user lastLoginAt and persist AdvocateWorkspace sign-in counter in MongoDB
    const savedUser = await saveStoredUser({ ...existing, updatedAt: new Date().toISOString() });
    const workspace = await recordAdvocateWorkspaceSignIn(savedUser);
    const token = issueSessionToken(savedUser);

    return NextResponse.json({
      token,
      user: formatClientUser(savedUser),
      workspace,
      storage,
    });
  }

  if (action === 'bootstrap_admin') {
    if (await isAdminPasscodeConfiguredAsync()) {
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
        storage,
      },
      { status: 201 }
    );
  }

  if (action === 'admin_login') {
    const passcode = typeof body.passcode === 'string' ? body.passcode : '';
    if (!(await isAdminPasscodeConfiguredAsync())) {
      return NextResponse.json(
        { error: 'Operations Administrator passcode is not configured yet.' },
        { status: 400 }
      );
    }
    if (!passcode || !(await verifyAdminPasscodeAsync(passcode))) {
      return NextResponse.json(
        { error: 'Invalid Operations Administrator passcode.' },
        { status: 401 }
      );
    }

    const adminUser = await ensureAdminUserRecord();
    const savedAdmin = await saveStoredUser({ ...adminUser, updatedAt: new Date().toISOString() });
    const token = issueSessionToken(savedAdmin);
    return NextResponse.json({
      token,
      user: formatClientUser(savedAdmin),
      storage,
    });
  }

  return NextResponse.json({ error: 'Unsupported auth action.' }, { status: 400 });
}

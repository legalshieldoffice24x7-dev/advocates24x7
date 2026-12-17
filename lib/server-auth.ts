import crypto from 'node:crypto';
import net from 'node:net';
import { NextRequest } from 'next/server';
import { ADMIN_OPERATIONS_EMAIL, getStore, persistStore, StoredUser } from '@/lib/app-store';
import { findStoredUserByUid, saveStoredUser } from '@/lib/db-sync';
import { UserModel } from '@/lib/models/User';
import { connectMongo } from '@/lib/mongodb';
import { UserRole } from '@/lib/validation';

declare global {
  var __legalShieldSessionSecret: string | undefined;
}

function getSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  if (!globalThis.__legalShieldSessionSecret) {
    globalThis.__legalShieldSessionSecret = crypto.randomBytes(32).toString('hex');
  }
  return globalThis.__legalShieldSessionSecret;
}

export interface VerifiedSessionUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
  role: UserRole;
  linkedAdvocateId: string;
  barCouncilId: string;
  idToken: string;
}

function base64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function base64UrlDecode(segment: string): Buffer {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLength = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLength), 'base64');
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function isAdminPasscodeConfigured(): boolean {
  const envPass = process.env.OPERATIONS_ADMIN_PASSCODE?.trim();
  if (envPass) return true;
  const store = getStore();
  return Boolean(store.adminPasswordHash);
}

/**
 * Checks whether Operations Admin passcode is configured in `OPERATIONS_ADMIN_PASSCODE`,
 * in MongoDB (`users` collection `uid: 'usr_ops_admin'`), or in the fallback store.
 */
export async function isAdminPasscodeConfiguredAsync(): Promise<boolean> {
  if (process.env.OPERATIONS_ADMIN_PASSCODE?.trim()) {
    return true;
  }

  const mongo = await connectMongo();
  if (mongo) {
    const adminDoc = await UserModel.findOne({ uid: 'usr_ops_admin' })
      .select('passwordHash')
      .lean()
      .exec();
    return Boolean(adminDoc?.passwordHash);
  }

  return Boolean(getStore().adminPasswordHash);
}

export function verifyAdminPasscode(passcode: string): boolean {
  const envPass = process.env.OPERATIONS_ADMIN_PASSCODE?.trim();
  if (envPass) {
    const a = Buffer.from(passcode, 'utf8');
    const b = Buffer.from(envPass, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }
  const store = getStore();
  if (!store.adminPasswordHash) return false;
  return verifyPassword(passcode, store.adminPasswordHash);
}

/**
 * Verifies Operations Admin passcode against `OPERATIONS_ADMIN_PASSCODE` or the hashed
 * `usr_ops_admin` record fetched from MongoDB (or fallback store if DB is not configured).
 */
export async function verifyAdminPasscodeAsync(passcode: string): Promise<boolean> {
  const envPass = process.env.OPERATIONS_ADMIN_PASSCODE?.trim();
  if (envPass) {
    const a = Buffer.from(passcode, 'utf8');
    const b = Buffer.from(envPass, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  const mongo = await connectMongo();
  if (mongo) {
    const adminDoc = await UserModel.findOne({ uid: 'usr_ops_admin' })
      .select('passwordHash')
      .lean()
      .exec();
    if (!adminDoc?.passwordHash) return false;
    return verifyPassword(passcode, adminDoc.passwordHash);
  }

  const store = getStore();
  if (!store.adminPasswordHash) return false;
  return verifyPassword(passcode, store.adminPasswordHash);
}

export async function setInitialAdminPasscode(passcode: string): Promise<StoredUser> {
  const adminHash = hashPassword(passcode);
  const store = getStore();
  store.adminPasswordHash = adminHash;

  const adminUid = 'usr_ops_admin';
  const now = new Date().toISOString();
  const existing = await findStoredUserByUid(adminUid);
  const adminUser: StoredUser = existing
    ? {
        ...existing,
        email: ADMIN_OPERATIONS_EMAIL,
        passwordHash: adminHash,
        role: 'admin',
        updatedAt: now,
      }
    : {
        uid: adminUid,
        displayName: 'Operations Administrator',
        email: ADMIN_OPERATIONS_EMAIL,
        passwordHash: adminHash,
        preferredLanguage: 'English',
        role: 'admin',
        linkedAdvocateId: '',
        barCouncilId: '',
        createdAt: now,
        updatedAt: now,
      };
  const saved = await saveStoredUser(adminUser);
  persistStore();
  return saved;
}

export async function ensureAdminUserRecord(): Promise<StoredUser> {
  const adminUid = 'usr_ops_admin';
  const now = new Date().toISOString();
  const existing = await findStoredUserByUid(adminUid);
  if (!existing) {
    const store = getStore();
    const adminUser: StoredUser = {
      uid: adminUid,
      displayName: 'Operations Administrator',
      email: ADMIN_OPERATIONS_EMAIL,
      passwordHash: store.adminPasswordHash || '',
      preferredLanguage: 'English',
      role: 'admin',
      linkedAdvocateId: '',
      barCouncilId: '',
      createdAt: now,
      updatedAt: now,
    };
    return await saveStoredUser(adminUser);
  }
  return existing;
}

export function issueSessionToken(user: StoredUser): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      sub: user.uid,
      email: user.email,
      name: user.displayName,
      role: user.role,
      iat: nowSec,
      exp: nowSec + 7 * 24 * 3600,
    })
  );
  const signature = base64UrlEncode(
    crypto.createHmac('sha256', getSessionSecret()).update(`${header}.${payload}`).digest()
  );
  return `${header}.${payload}.${signature}`;
}

export async function verifySessionBearerToken(
  req: NextRequest
): Promise<VerifiedSessionUser | null> {
  const authHeader = req.headers.get('authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return null;
  }

  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) {
    return null;
  }

  try {
    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(base64UrlDecode(headerB64).toString('utf8')) as {
      alg?: string;
    };
    if (header.alg !== 'HS256') {
      return null;
    }

    const expectedSig = base64UrlEncode(
      crypto.createHmac('sha256', getSessionSecret()).update(`${headerB64}.${payloadB64}`).digest()
    );
    const sigA = Buffer.from(sigB64, 'utf8');
    const sigB = Buffer.from(expectedSig, 'utf8');
    if (sigA.length !== sigB.length || !crypto.timingSafeEqual(sigA, sigB)) {
      return null;
    }

    const payload = JSON.parse(base64UrlDecode(payloadB64).toString('utf8')) as {
      sub?: string;
      email?: string;
      name?: string;
      role?: UserRole;
      exp?: number;
      iat?: number;
    };

    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.sub || !payload.exp || payload.exp <= nowSec) {
      return null;
    }

    // Resolve live user claims from MongoDB/store so role promotions (e.g., client -> advocate)
    // take effect immediately without waiting for token expiration.
    const record = await findStoredUserByUid(payload.sub);
    const resolvedRole: UserRole =
      record?.role ||
      (payload.email?.toLowerCase() === ADMIN_OPERATIONS_EMAIL.toLowerCase()
        ? 'admin'
        : 'client');

    return {
      uid: payload.sub,
      email: record?.email || payload.email || '',
      emailVerified: true,
      name: record?.displayName || payload.name || 'Legal Shield User',
      role: resolvedRole,
      linkedAdvocateId: record?.linkedAdvocateId || '',
      barCouncilId: record?.barCouncilId || '',
      idToken: token,
    };
  } catch {
    return null;
  }
}

export function validateSafeHttpsWebhookUrl(rawUrl: string): {
  valid: boolean;
  reason?: string;
  parsed?: URL;
} {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { valid: false, reason: 'Invalid URL format.' };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, reason: 'Only HTTPS webhook URLs are permitted.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return { valid: false, reason: 'Local or internal hostnames are blocked.' };
  }

  const ipType = net.isIP(host);
  if (ipType === 4) {
    const octets = host.split('.').map((n) => Number.parseInt(n, 10));
    const [a, b] = octets;
    if (
      a === 127 ||
      a === 10 ||
      a === 0 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 169 && b === 254)
    ) {
      return { valid: false, reason: 'Private or link-local IPv4 targets are blocked.' };
    }
  } else if (ipType === 6) {
    if (
      host === '::1' ||
      host.startsWith('fe80:') ||
      host.startsWith('fc') ||
      host.startsWith('fd')
    ) {
      return { valid: false, reason: 'Private or loopback IPv6 targets are blocked.' };
    }
  }

  return { valid: true, parsed };
}

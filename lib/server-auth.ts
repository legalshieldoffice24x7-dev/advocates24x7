import crypto from 'node:crypto';
import net from 'node:net';
import { NextRequest } from 'next/server';
import firebaseConfig from '@/firebase-applet-config.json';

const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

interface CertCache {
  certs: Record<string, string>;
  expiresAt: number;
}

let certCache: CertCache | null = null;

export interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
  idToken: string;
}

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (certCache && now < certCache.expiresAt) {
    return certCache.certs;
  }

  const res = await fetch(FIREBASE_CERTS_URL, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error('Unable to fetch Firebase verification certificates.');
  }

  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeMs = maxAgeMatch ? Number.parseInt(maxAgeMatch[1], 10) * 1000 : 3600_000;

  const certs = (await res.json()) as Record<string, string>;
  certCache = {
    certs,
    expiresAt: now + maxAgeMs,
  };
  return certs;
}

function base64UrlDecode(segment: string): Buffer {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLength = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLength), 'base64');
}

export async function verifyFirebaseBearerToken(
  req: NextRequest
): Promise<VerifiedFirebaseUser | null> {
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
      kid?: string;
    };
    const payload = JSON.parse(base64UrlDecode(payloadB64).toString('utf8')) as {
      iss?: string;
      aud?: string;
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      exp?: number;
      iat?: number;
    };

    if (header.alg !== 'RS256' || !header.kid) {
      return null;
    }

    const certs = await getFirebasePublicCerts();
    const cert = certs[header.kid];
    if (!cert) {
      return null;
    }

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();

    const signatureValid = verifier.verify(cert, base64UrlDecode(sigB64));
    if (!signatureValid) {
      return null;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const projectId = firebaseConfig.projectId;
    if (
      payload.aud !== projectId ||
      payload.iss !== `https://securetoken.google.com/${projectId}` ||
      !payload.sub ||
      !payload.exp ||
      payload.exp <= nowSec ||
      (payload.iat && payload.iat > nowSec + 300)
    ) {
      return null;
    }

    return {
      uid: payload.sub,
      email: payload.email || '',
      emailVerified: Boolean(payload.email_verified),
      name: payload.name || 'Legal Shield User',
      idToken: token,
    };
  } catch {
    return null;
  }
}

export function getFirestoreRestBase(): string {
  return `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents`;
}

type FirestoreValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { timestampValue: string }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } }
  | { nullValue: null };

export function toFirestoreFields(
  obj: Record<string, unknown>
): Record<string, FirestoreValue> {
  const fields: Record<string, FirestoreValue> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue;
    fields[k] = toFirestoreValue(v);
  }
  return fields;
}

function toFirestoreValue(val: unknown): FirestoreValue {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'string') return { stringValue: val };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val)
      ? { integerValue: String(val) }
      : { doubleValue: val };
  }
  if (val instanceof Date) {
    return { timestampValue: val.toISOString() };
  }
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => toFirestoreValue(item)) } };
  }
  if (typeof val === 'object') {
    return {
      mapValue: {
        fields: toFirestoreFields(val as Record<string, unknown>),
      },
    };
  }
  return { stringValue: String(val) };
}

export function fromFirestoreDoc(docObj: {
  name?: string;
  fields?: Record<string, FirestoreValue>;
}): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (docObj.name) {
    out.id = docObj.name.split('/').pop();
  }
  if (!docObj.fields) return out;
  for (const [k, v] of Object.entries(docObj.fields)) {
    out[k] = fromFirestoreValue(v);
  }
  return out;
}

function fromFirestoreValue(val: FirestoreValue): unknown {
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number.parseInt(val.integerValue, 10);
  if ('doubleValue' in val) return val.doubleValue;
  if ('booleanValue' in val) return val.booleanValue;
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    return (val.arrayValue.values || []).map((item) => fromFirestoreValue(item));
  }
  if ('mapValue' in val) {
    const res: Record<string, unknown> = {};
    for (const [mk, mv] of Object.entries(val.mapValue.fields || {})) {
      res[mk] = fromFirestoreValue(mv);
    }
    return res;
  }
  return null;
}

export async function firestoreRestRunQuery(
  idToken: string | null,
  collectionId: string,
  userIdFilter?: string,
  rowLimit = 25,
  skipOrderBy = false
): Promise<{ ok: boolean; status: number; rows: Record<string, unknown>[]; error?: string }> {
  const structuredQuery: Record<string, unknown> = {
    from: [{ collectionId }],
    limit: rowLimit,
  };

  if (!skipOrderBy) {
    structuredQuery.orderBy = [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }];
  }

  if (userIdFilter) {
    structuredQuery.where = {
      fieldFilter: {
        field: { fieldPath: 'userId' },
        op: 'EQUAL',
        value: { stringValue: userIdFilter },
      },
    };
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (idToken) {
    headers.Authorization = `Bearer ${idToken}`;
  }

  const res = await fetch(`${getFirestoreRestBase()}:runQuery`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ structuredQuery }),
    cache: 'no-store',
  });

  if (!res.ok) {
    const errText = await res.text();
    return { ok: false, status: res.status, rows: [], error: errText };
  }

  const json = (await res.json()) as {
    document?: { name?: string; fields?: Record<string, FirestoreValue> };
  }[];
  const rows = json
    .filter((entry) => Boolean(entry.document))
    .map((entry) => fromFirestoreDoc(entry.document!));
  return { ok: true, status: 200, rows };
}

export async function firestoreRestCommitCreateWithServerTime(
  idToken: string,
  documentPath: string,
  fields: Record<string, unknown>,
  timestampFields: string[]
): Promise<{ ok: boolean; status: number; error?: string }> {
  const docName = `projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/${documentPath}`;
  const url = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents:commit`;

  const fieldTransforms = timestampFields.map((fieldPath) => ({
    fieldPath,
    setToServerValue: 'REQUEST_TIME',
  }));

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      writes: [
        {
          update: {
            name: docName,
            fields: toFirestoreFields(fields),
          },
          currentDocument: { exists: false },
          updateTransforms: fieldTransforms,
        },
      ],
    }),
    cache: 'no-store',
  });

  if (!res.ok) {
    return { ok: false, status: res.status, error: await res.text() };
  }
  return { ok: true, status: 200 };
}

export async function firestoreRestCommitUpdateWithServerTime(
  idToken: string,
  documentPath: string,
  fields: Record<string, unknown>,
  timestampFields: string[]
): Promise<{ ok: boolean; status: number; error?: string }> {
  const docName = `projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/${documentPath}`;
  const url = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents:commit`;

  const fieldPaths = Object.keys(fields);
  const fieldTransforms = timestampFields.map((fieldPath) => ({
    fieldPath,
    setToServerValue: 'REQUEST_TIME',
  }));

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      writes: [
        {
          update: {
            name: docName,
            fields: toFirestoreFields(fields),
          },
          updateMask: { fieldPaths },
          currentDocument: { exists: true },
          updateTransforms: fieldTransforms,
        },
      ],
    }),
    cache: 'no-store',
  });

  if (!res.ok) {
    return { ok: false, status: res.status, error: await res.text() };
  }
  return { ok: true, status: 200 };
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
    if (host === '::1' || host.startsWith('fe80:') || host.startsWith('fc') || host.startsWith('fd')) {
      return { valid: false, reason: 'Private or loopback IPv6 targets are blocked.' };
    }
  }

  return { valid: true, parsed };
}

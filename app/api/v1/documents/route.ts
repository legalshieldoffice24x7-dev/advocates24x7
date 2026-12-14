import { NextRequest, NextResponse } from 'next/server';
import { ADVOCATES } from '@/lib/advocates-data';
import { getStore, persistStore, sortDescByCreatedAt } from '@/lib/app-store';
import { DOCUMENT_TYPES } from '@/lib/legal-data';
import { verifySessionBearerToken } from '@/lib/server-auth';
import {
  FIELD_LIMITS,
  generateCaseRef,
  sanitizeString,
  VALID_ID_REGEX,
} from '@/lib/validation';

const VALID_DOC_STATUSES = [
  'SUBMITTED',
  'UNDER REVIEW',
  'CLARIFICATION NEEDED',
  'DRAFT IN PROGRESS',
  'ADVOCATE APPROVED',
  'DELIVERED',
];

export async function GET(req: NextRequest) {
  const caller = await verifySessionBearerToken(req);
  if (!caller || !caller.emailVerified) {
    return NextResponse.json(
      { error: 'Unauthorized: Verified session Bearer token required.' },
      { status: 401 }
    );
  }

  const store = getStore();
  const scope = req.nextUrl.searchParams.get('scope') || '';
  const allRows = Object.values(store.documentRequests);
  let filtered = allRows;

  if (scope === 'all') {
    if (caller.role !== 'coordinator' && caller.role !== 'admin') {
      return NextResponse.json(
        { error: 'Forbidden: Operations Coordinator or Admin role required.' },
        { status: 403 }
      );
    }
  } else if (scope === 'assigned') {
    const advId = req.nextUrl.searchParams.get('advocateId')?.trim() || caller.linkedAdvocateId;
    if (caller.role === 'admin' && advId) {
      filtered = allRows.filter((d) => d.assignedAdvocateId === advId);
    } else if (caller.role === 'advocate' && caller.linkedAdvocateId) {
      filtered = allRows.filter((d) => d.assignedAdvocateId === caller.linkedAdvocateId);
    } else {
      filtered = [];
    }
  } else {
    filtered = allRows.filter((d) => d.userId === caller.uid);
  }

  const sorted = sortDescByCreatedAt(filtered).slice(0, 50);
  return NextResponse.json({ count: sorted.length, documents: sorted });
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

  const documentType =
    typeof body.documentType === 'string' && DOCUMENT_TYPES.includes(body.documentType as never)
      ? body.documentType
      : DOCUMENT_TYPES[0];
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const partyDetails = typeof body.partyDetails === 'string' ? body.partyDetails.trim() : '';
  const summary = typeof body.summary === 'string' ? body.summary.trim() : '';
  const supportingFileNames = Array.isArray(body.supportingFileNames)
    ? body.supportingFileNames
        .filter((f): f is string => typeof f === 'string')
        .map((f) => sanitizeString(f, FIELD_LIMITS.FILE_NAME_MAX))
        .slice(0, FIELD_LIMITS.FILE_LIST_MAX)
    : [];

  if (title.length < 3 || partyDetails.length < 3 || summary.length < 10) {
    return NextResponse.json(
      { error: 'Title (>=3), partyDetails (>=3), and summary (>=10) are required.' },
      { status: 400 }
    );
  }

  const caseRef = generateCaseRef('DOC');
  const now = new Date().toISOString();
  const store = getStore();
  store.documentRequests[caseRef] = {
    id: caseRef,
    caseRef,
    userId: caller.uid,
    documentType: sanitizeString(documentType, FIELD_LIMITS.DOC_TYPE_MAX),
    title: sanitizeString(title, FIELD_LIMITS.DOC_TITLE_MAX),
    partyDetails: sanitizeString(partyDetails, FIELD_LIMITS.PARTY_DETAILS_MAX),
    summary: sanitizeString(summary, FIELD_LIMITS.DESCRIPTION_MAX),
    supportingFileNames,
    status: 'SUBMITTED',
    assignedAdvocateId: '',
    assignedAdvocateName: '',
    createdAt: now,
    updatedAt: now,
  };
  persistStore();

  return NextResponse.json({ created: true, caseRef, document: store.documentRequests[caseRef] }, { status: 201 });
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

  const store = getStore();
  const docReq = store.documentRequests[caseRef];
  if (!docReq) {
    return NextResponse.json({ error: 'Document request not found.' }, { status: 404 });
  }

  const isCoordinator = caller.role === 'coordinator' || caller.role === 'admin';
  const isAssignedAdvocate =
    caller.role === 'advocate' &&
    Boolean(caller.linkedAdvocateId) &&
    docReq.assignedAdvocateId === caller.linkedAdvocateId;

  if (!isCoordinator && !isAssignedAdvocate) {
    return NextResponse.json(
      { error: 'Forbidden: Assigned Advocate or Operations role required.' },
      { status: 403 }
    );
  }

  const status = typeof body.status === 'string' ? body.status.trim() : '';
  if (status) {
    if (!VALID_DOC_STATUSES.includes(status)) {
      return NextResponse.json({ error: 'Invalid document status.' }, { status: 400 });
    }
    docReq.status = status;
  }

  if (isCoordinator && typeof body.assignedAdvocateId === 'string') {
    const advId = body.assignedAdvocateId.trim();
    const adv = ADVOCATES.find((a) => a.id === advId);
    docReq.assignedAdvocateId = adv ? adv.id : '';
    docReq.assignedAdvocateName = adv ? adv.fullName : '';
  }

  docReq.updatedAt = new Date().toISOString();
  persistStore();
  return NextResponse.json({ updated: true, document: docReq });
}

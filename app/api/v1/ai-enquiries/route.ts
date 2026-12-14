import { NextRequest, NextResponse } from 'next/server';
import { getStore, persistStore, sortDescByCreatedAt } from '@/lib/app-store';
import { verifySessionBearerToken } from '@/lib/server-auth';
import { FIELD_LIMITS, generateCaseRef, sanitizeString } from '@/lib/validation';

export async function GET(req: NextRequest) {
  const caller = await verifySessionBearerToken(req);
  if (!caller || !caller.emailVerified) {
    return NextResponse.json(
      { error: 'Unauthorized: Verified session Bearer token required.' },
      { status: 401 }
    );
  }

  const store = getStore();
  const rows = Object.values(store.aiEnquiries).filter((e) => e.userId === caller.uid);
  const sorted = sortDescByCreatedAt(rows).slice(0, 30);

  return NextResponse.json({ count: sorted.length, enquiries: sorted });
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

  const caseEnquiryId =
    typeof body.caseEnquiryId === 'string' && body.caseEnquiryId.trim()
      ? body.caseEnquiryId.trim()
      : generateCaseRef('AI');
  const userQuery = typeof body.userQuery === 'string' ? body.userQuery.trim() : '';
  const legalCategory = typeof body.legalCategory === 'string' ? body.legalCategory.trim() : '';
  const urgency = typeof body.urgency === 'string' ? body.urgency.trim() : 'STANDARD';
  const summary = typeof body.summary === 'string' ? body.summary.trim() : '';

  if (!userQuery || !legalCategory || !summary) {
    return NextResponse.json(
      { error: 'userQuery, legalCategory, and summary are required.' },
      { status: 400 }
    );
  }

  const store = getStore();
  const now = new Date().toISOString();
  store.aiEnquiries[caseEnquiryId] = {
    id: caseEnquiryId,
    caseEnquiryId: sanitizeString(caseEnquiryId, FIELD_LIMITS.CASE_REF_MAX),
    userId: caller.uid,
    userQuery: sanitizeString(userQuery, FIELD_LIMITS.AI_QUERY_MAX),
    legalCategory: sanitizeString(legalCategory, 120),
    urgency: sanitizeString(urgency, 40),
    summary: sanitizeString(summary, FIELD_LIMITS.AI_SUMMARY_MAX),
    createdAt: now,
  };
  persistStore();

  return NextResponse.json(
    { created: true, caseEnquiryId, enquiry: store.aiEnquiries[caseEnquiryId] },
    { status: 201 }
  );
}

import React from 'react';
import Link from 'next/link';
import { ShieldAlert, ArrowRight } from 'lucide-react';
import { EmergencyDesk } from '@/components/EmergencyDesk';
import { EmergencyIssueType, EMERGENCY_ISSUE_TYPES } from '@/lib/legal-data';

export default async function EmergencyPage({
  searchParams,
}: {
  searchParams: Promise<{ issue?: string }>;
}) {
  const params = await searchParams;
  const matchedIssue = EMERGENCY_ISSUE_TYPES.find(
    (item) => item.toLowerCase() === (params.issue || '').toLowerCase()
  ) as EmergencyIssueType | undefined;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="max-w-3xl space-y-3">
        <p className="text-xs font-semibold text-red-700">
          24×7 Emergency Legal Assistance Portal
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950">
          Need Legal Help Right Now?
        </h1>
        <p className="text-base text-slate-600 leading-relaxed">
          Legal assistance when you need it most. Connect with an available advocate for urgent
          legal guidance, receive a unique Emergency Case ID, and track every update with our
          24×7 Operations Control Room.
        </p>
      </div>

      <EmergencyDesk initialIssue={matchedIssue} />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
        <div className="p-6 rounded-xl bg-white border border-slate-200 space-y-2">
          <h2 className="text-base font-semibold text-slate-950 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-red-700" />
            National Emergency & Statutory Helplines
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            For immediate threats to life, assault, or active physical danger, call{' '}
            <strong className="text-slate-900">112</strong>. For immediate financial cyber fraud
            reporting, call <strong className="text-slate-900">1930</strong> or visit
            cybercrime.gov.in.
          </p>
        </div>

        <div className="p-6 rounded-xl bg-white border border-slate-200 space-y-2">
          <h2 className="text-base font-semibold text-slate-950">
            Police Station Legal Help & Arrest Rights
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Review statutory arrest safeguards under BNSS, FIR copy rights, and pre-questioning
            consultation procedures.
          </p>
          <Link
            href="/police-assistance"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 hover:underline pt-1"
          >
            Explore Police Station Legal Help
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}

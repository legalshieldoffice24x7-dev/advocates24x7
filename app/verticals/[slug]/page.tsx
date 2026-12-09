import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, PhoneCall, FileText, Scale } from 'lucide-react';
import { SERVICE_VERTICALS } from '@/lib/legal-data';
import { ADVOCATES } from '@/lib/advocates-data';

export function generateStaticParams() {
  return SERVICE_VERTICALS.map((v) => ({ slug: v.slug }));
}

export default async function VerticalDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const vertical = SERVICE_VERTICALS.find((v) => v.slug === slug);
  if (!vertical) {
    notFound();
  }

  const matchedAdvocates = ADVOCATES.filter((a) =>
    a.practiceAreas.includes(vertical.primaryPracticeArea)
  ).slice(0, 3);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="max-w-3xl space-y-3">
        <p className="font-mono text-xs font-semibold text-slate-500">
          Vertical {vertical.code} · {vertical.primaryPracticeArea}
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950">
          {vertical.title}
        </h1>
        <p className="text-base text-slate-600 leading-relaxed">{vertical.overview}</p>
      </div>

      <div className="p-4 rounded-xl bg-slate-900 text-slate-200 text-xs leading-relaxed">
        <strong className="text-white">Operational Scope:</strong> {vertical.responseScope}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 p-6 rounded-xl bg-white border border-slate-200 space-y-4">
          <h2 className="text-lg font-bold text-slate-950">
            Service Categories Covered
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {vertical.categories.map((cat) => (
              <div
                key={cat}
                className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-sm font-medium text-slate-800"
              >
                {cat}
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 p-6 rounded-xl bg-white border border-slate-200 space-y-5">
          <h2 className="text-lg font-bold text-slate-950">
            Typical Supporting Documents
          </h2>
          <ul className="space-y-2 text-sm text-slate-700">
            {vertical.typicalDocuments.map((docItem) => (
              <li key={docItem} className="flex items-start gap-2">
                <FileText className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
                <span>{docItem}</span>
              </li>
            ))}
          </ul>

          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <Link
              href={`/consult?area=${encodeURIComponent(vertical.primaryPracticeArea)}`}
              className="flex items-center justify-center gap-2 w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg transition-colors"
            >
              <Scale className="w-4 h-4" />
              Book Consultation in {vertical.primaryPracticeArea}
            </Link>
            <Link
              href="/documentation"
              className="flex items-center justify-center gap-2 w-full py-2.5 border border-slate-300 text-slate-800 hover:bg-slate-50 text-sm font-semibold rounded-lg transition-colors"
            >
              Request Document Drafting
            </Link>
            {(vertical.slug === 'emergency' || vertical.slug === 'criminal-police') && (
              <Link
                href="/emergency"
                className="flex items-center justify-center gap-2 w-full py-2.5 bg-red-700 hover:bg-red-800 text-white text-sm font-semibold rounded-lg transition-colors"
              >
                <PhoneCall className="w-4 h-4" />
                Open 24×7 Emergency Desk
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Matching Verified Advocates */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-950">
            Verified Advocates in {vertical.primaryPracticeArea}
          </h2>
          <Link
            href="/advocates"
            className="inline-flex items-center gap-1 text-sm font-semibold text-slate-900 hover:underline"
          >
            Full Advocate Directory
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {matchedAdvocates.map((adv) => (
            <div
              key={adv.id}
              className="p-5 rounded-xl bg-white border border-slate-200 space-y-2"
            >
              <h3 className="text-base font-bold text-slate-950">{adv.fullName}</h3>
              <p className="text-xs text-slate-600">
                {adv.stateBarCouncil} · {adv.barCouncilId}
              </p>
              <p className="text-xs text-slate-500">
                {adv.city}, {adv.state} · {adv.languages.join(', ')}
              </p>
              <div className="pt-2">
                <Link
                  href={`/consult?advocate=${adv.id}`}
                  className="text-xs font-semibold text-slate-900 underline"
                >
                  Book Slot (Rs {adv.consultationFeeInr})
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

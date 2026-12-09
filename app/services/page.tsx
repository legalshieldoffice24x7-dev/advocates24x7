'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, ArrowRight } from 'lucide-react';
import { LEGAL_SERVICES_DIRECTORY, SERVICE_VERTICALS } from '@/lib/legal-data';

export default function ServicesDirectoryPage() {
  const [queryText, setQueryText] = useState('');
  const [selectedCode, setSelectedCode] = useState('ALL');

  const filteredDirectory = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return LEGAL_SERVICES_DIRECTORY.filter((cat) => {
      if (selectedCode !== 'ALL' && cat.code !== selectedCode) return false;
      if (!q) return true;
      return (
        cat.name.toLowerCase().includes(q) ||
        cat.services.some((s) => s.toLowerCase().includes(q))
      );
    }).map((cat) => ({
      ...cat,
      services: q
        ? cat.services.filter(
            (s) => s.toLowerCase().includes(q) || cat.name.toLowerCase().includes(q)
          )
        : cat.services,
    }));
  }, [queryText, selectedCode]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="max-w-3xl space-y-2">
        <p className="text-xs font-semibold text-slate-500">
          Six Core Verticals & Complete A–J Legal Directory
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950">
          Complete Legal Services Directory
        </h1>
        <p className="text-base text-slate-600 leading-relaxed">
          Explore structured legal representation, statutory compliance, police station
          assistance, and drafting across ten practice domains in India.
        </p>
      </div>

      {/* Six Service Verticals Grid */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-slate-950">
          Six Integrated Service Verticals
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {SERVICE_VERTICALS.map((v) => (
            <Link
              key={v.slug}
              href={`/verticals/${v.slug}`}
              className="p-5 rounded-xl bg-white border border-slate-200 hover:border-slate-400 transition-colors flex flex-col justify-between space-y-3"
            >
              <div className="space-y-1.5">
                <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums">
                  {v.code}
                </span>
                <h3 className="text-base font-bold text-slate-950">{v.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{v.shortDesc}</p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900">
                Open Vertical
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </Link>
          ))}
        </div>
      </div>

      {/* Search & Category Filter */}
      <div className="p-5 rounded-xl bg-white border border-slate-200 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Search legal services (e.g., SARFAESI, bail, RERA, Sec 138, divorce, cyber)..."
              className="w-full pl-10 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCode('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                selectedCode === 'ALL'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              All Domains
            </button>
            {LEGAL_SERVICES_DIRECTORY.map((c) => (
              <button
                key={c.code}
                type="button"
                onClick={() => setSelectedCode(c.code)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                  selectedCode === c.code
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {c.code}. {c.name.split(' ')[0]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* A–J Services Directory */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {filteredDirectory.map((cat) => (
          <section
            key={cat.code}
            className="p-6 rounded-xl bg-white border border-slate-200 flex flex-col justify-between space-y-5"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="font-mono font-semibold text-slate-900">
                  Category {cat.code}
                </span>
                <span>{cat.services.length} Services</span>
              </div>
              <h2 className="text-xl font-bold text-slate-950">{cat.name}</h2>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-sm text-slate-700">
                {cat.services.map((srv) => (
                  <li key={srv} className="flex items-start gap-2">
                    <span className="text-slate-400">·</span>
                    <span>{srv}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <Link
                href={`/advocates?area=${encodeURIComponent(cat.practiceArea)}`}
                className="text-xs font-semibold text-slate-700 hover:text-slate-950 underline"
              >
                Find {cat.practiceArea} Advocates
              </Link>
              <div className="flex items-center gap-2">
                <Link
                  href="/documentation"
                  className="px-3 py-1.5 border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-50"
                >
                  Draft Document
                </Link>
                <Link
                  href={`/consult?area=${encodeURIComponent(cat.practiceArea)}`}
                  className="px-3 py-1.5 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800"
                >
                  Book Consultation
                </Link>
              </div>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

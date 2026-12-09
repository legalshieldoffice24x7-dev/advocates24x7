'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, BookOpen, ExternalLink, ArrowRight } from 'lucide-react';
import { KNOWLEDGE_TOPICS, KnowledgeTopic } from '@/lib/knowledge-data';

export default function KnowledgeCentrePage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | KnowledgeTopic['legislationStatus']>('ALL');
  const [activeTopicId, setActiveTopicId] = useState(KNOWLEDGE_TOPICS[0].id);

  const filteredTopics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return KNOWLEDGE_TOPICS.filter((topic) => {
      if (statusFilter !== 'ALL' && topic.legislationStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        topic.category.toLowerCase().includes(q) ||
        topic.title.toLowerCase().includes(q) ||
        topic.applicableLaw.toLowerCase().includes(q) ||
        topic.relevantSections.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [searchQuery, statusFilter]);

  const activeTopic = useMemo(() => {
    return (
      filteredTopics.find((t) => t.id === activeTopicId) ||
      filteredTopics[0] ||
      KNOWLEDGE_TOPICS[0]
    );
  }, [filteredTopics, activeTopicId]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="max-w-3xl space-y-2">
        <p className="text-xs font-semibold text-slate-500">
          Verified Statutory Library · Current & Repealed Legislation Clearly Distinguished
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950">
          Legal Information & Knowledge Centre
        </h1>
        <p className="text-base text-slate-600 leading-relaxed">
          Structured statutory explanations across 20 Indian legal codes—including BNS, BNSS,
          and Bharatiya Sakshya Adhiniyam alongside legacy IPC/CrPC/IEA saving provisions,
          effective dates, procedures, and official government sources.
        </p>
      </div>

      {/* Search & Status Filter */}
      <div className="p-5 rounded-xl bg-white border border-slate-200 flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search statutes, sections (e.g., BNS, Sec. 138, SARFAESI, RERA, BNSS)..."
            className="w-full pl-10 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['ALL', 'Current Law', 'Current + Legacy Reference', 'Amended Legislation'] as const).map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {st === 'ALL' ? 'All 20 Categories' : st}
              </button>
            )
          )}
        </div>
      </div>

      {/* Master-Detail Knowledge Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Category List */}
        <aside className="lg:col-span-4 space-y-2 max-h-[760px] overflow-y-auto pr-1">
          {filteredTopics.length === 0 ? (
            <div className="p-6 rounded-xl bg-white border border-slate-200 text-sm text-slate-600">
              No statutory categories matched your search.
            </div>
          ) : (
            filteredTopics.map((topic, idx) => {
              const selected = activeTopic.id === topic.id;
              return (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => setActiveTopicId(topic.id)}
                  className={`w-full text-left p-4 rounded-xl border transition-colors space-y-1 ${
                    selected
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-900 border-slate-200 hover:border-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] opacity-75">
                    <span className="font-mono tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span>{topic.legislationStatus}</span>
                  </div>
                  <p className="text-sm font-bold leading-snug">{topic.category}</p>
                </button>
              );
            })
          )}
        </aside>

        {/* Active Topic Detail */}
        <article className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="space-y-2 pb-5 border-b border-slate-200">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-slate-900">
                {activeTopic.legislationStatus}
              </span>
              <span aria-hidden="true">·</span>
              <span>Effective: {activeTopic.effectiveDate}</span>
              <span aria-hidden="true">·</span>
              <span>Last Reviewed: {activeTopic.lastReviewedDate}</span>
            </div>
            <h2 className="text-2xl font-bold text-slate-950">{activeTopic.title}</h2>
            <p className="text-xs font-mono text-slate-600">
              Applicable Law: {activeTopic.applicableLaw}
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-bold text-slate-950 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-slate-700" />
              Plain-Language Explanation
            </h3>
            <p className="text-sm text-slate-700 leading-relaxed">
              {activeTopic.simpleExplanation}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-slate-950">Relevant Sections</h3>
              <ul className="space-y-1.5 text-xs text-slate-700 bg-slate-50 p-4 rounded-lg border border-slate-200">
                {activeTopic.relevantSections.map((sec) => (
                  <li key={sec} className="font-mono leading-relaxed">
                    · {sec}
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-bold text-slate-950">Important Documents</h3>
              <ul className="space-y-1.5 text-xs text-slate-700 bg-slate-50 p-4 rounded-lg border border-slate-200">
                {activeTopic.importantDocuments.map((docItem) => (
                  <li key={docItem} className="leading-relaxed">
                    · {docItem}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-bold text-slate-950">Standard Procedure</h3>
            <ol className="space-y-2 text-sm text-slate-700">
              {activeTopic.procedure.map((step, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-semibold text-slate-500 mt-0.5 tabular-nums">
                    0{idx + 1}.
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs">
            <div>
              <p className="font-semibold text-slate-900">Jurisdiction & Forum</p>
              <p className="text-slate-600 mt-1">{activeTopic.jurisdiction}</p>
            </div>
            <div>
              <p className="font-semibold text-slate-900">Official Government Source</p>
              <a
                href={activeTopic.officialSourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-slate-800 font-semibold underline mt-1"
              >
                {activeTopic.officialSourceLabel}
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {activeTopic.faqs.length > 0 && (
            <div className="space-y-2 pt-2">
              <h3 className="text-sm font-bold text-slate-950">
                Frequently Asked Questions
              </h3>
              {activeTopic.faqs.map((faq, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-lg border border-slate-200 bg-white space-y-1"
                >
                  <p className="text-sm font-semibold text-slate-950">{faq.q}</p>
                  <p className="text-xs text-slate-600 leading-relaxed">{faq.a}</p>
                </div>
              ))}
            </div>
          )}

          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              General legal information only; consult an enrolled advocate for specific facts.
            </span>
            <Link
              href="/consult"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800"
            >
              Consult an Advocate
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </article>
      </div>
    </div>
  );
}

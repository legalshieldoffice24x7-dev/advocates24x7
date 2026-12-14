'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Send,
  ShieldAlert,
  FileCheck,
  Scale,
  ArrowRight,
  BookmarkCheck,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { FIELD_LIMITS } from '@/lib/validation';

interface AiProvision {
  provision: string;
  explanation: string;
}

interface AiTriageResult {
  caseEnquiryId: string;
  detectedLanguage: string;
  legalCategory: string;
  recommendedPracticeArea: string;
  urgency: 'CRITICAL_EMERGENCY' | 'HIGH_PRIORITY' | 'STANDARD' | 'INFORMATIONAL';
  emergencyNotice: string;
  generalInformation: string;
  essentialQuestions: string[];
  relevantProvisions: AiProvision[];
  documentChecklist: string[];
  advocateActionSummary: string;
}

const EXAMPLE_PROMPTS = [
  'Police ne FIR likh di hai, kya karun?',
  'Police station se phone aaya hai.',
  'Mere relative ko arrest kar liya gaya hai.',
  'Mujhe anticipatory bail chahiye.',
  'Mere saath online fraud hua hai.',
  'Mujhe legal notice mila hai.',
  'Meri property par kabza ho gaya hai.',
  'Husband-wife dispute hai.',
  'Cheque bounce ka case hai.',
  'Bank ne SARFAESI notice bheja hai.',
];

export function LegalAiAssistant() {
  const { user, openSignInModal, getIdToken } = useAuth();
  const [queryText, setQueryText] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<AiTriageResult | null>(null);
  const [history, setHistory] = useState<{ role: 'user' | 'ai'; text: string }[]>([]);
  const [savedToPortal, setSavedToPortal] = useState(false);
  const [saving, setSaving] = useState(false);

  const runAnalysis = async (promptInput?: string) => {
    const text = (promptInput ?? queryText).trim();
    if (text.length < 3) {
      setErrorMsg('Please enter your legal question in English, Hindi, or Hinglish.');
      return;
    }

    setErrorMsg(null);
    setLoading(true);
    setSavedToPortal(false);

    try {
      const res = await fetch('/api/legal-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, history }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Unable to process request.');
      }
      setResult(data as AiTriageResult);
      setHistory((prev) => [
        ...prev,
        { role: 'user', text },
        { role: 'ai', text: data.generalInformation || '' },
      ]);
      if (!promptInput) {
        setQueryText('');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Analysis failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveEnquiry = async () => {
    if (!result) return;
    let token = await getIdToken();
    if (!user || !token) {
      const authRes = await openSignInModal({
        promptMessage: 'Sign in or create an account to save this Legal Shield AI brief to your Case Portal.',
      });
      if (!authRes) return;
      token = authRes.token;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/v1/ai-enquiries', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          caseEnquiryId: result.caseEnquiryId,
          userQuery:
            history.find((h) => h.role === 'user')?.text || 'Legal Shield AI query',
          legalCategory: result.legalCategory,
          urgency: result.urgency,
          summary: result.generalInformation,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Unable to save enquiry.');
      }
      setSavedToPortal(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save AI enquiry.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-500">
            LEGAL SHIELD AI · English / हिन्दी / Hinglish Legal Triage
          </p>
          <h2 className="text-2xl font-bold text-slate-950">
            Tell Us Your Legal Problem. We Will Help You Find the Right Legal Assistance.
          </h2>
          <p className="text-sm text-slate-600">
            Describe your situation in everyday Hindi, English, or Hinglish. LEGAL SHIELD AI
            identifies urgency, outlines general statutory information, prepares a document
            checklist, and connects you with an enrolled advocate.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runAnalysis();
          }}
          className="space-y-3"
        >
          <textarea
            rows={3}
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            maxLength={FIELD_LIMITS.AI_QUERY_MAX}
            placeholder="e.g., Police station se phone aaya hai kal bula rahe hain, kya karun? / Bank sent a SARFAESI 13(2) notice..."
            className="w-full px-4 py-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              AI information assistant only — not a licensed advocate or substitute for urgent counsel.
            </span>
            <button
              type="submit"
              disabled={loading || !queryText.trim()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              {loading ? 'Analyzing...' : 'Analyze Legal Situation'}
            </button>
          </div>
        </form>

        {/* Quick Hinglish / English Prompts */}
        <div className="space-y-2 pt-2 border-t border-slate-100">
          <p className="text-xs font-medium text-slate-500">Common Enquiries (Click to Ask)</p>
          <div className="flex flex-wrap gap-2">
            {EXAMPLE_PROMPTS.map((sample) => (
              <button
                key={sample}
                type="button"
                disabled={loading}
                onClick={() => {
                  setQueryText(sample);
                  runAnalysis(sample);
                }}
                className="text-left px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs text-slate-700 transition-colors"
              >
                {sample}
              </button>
            ))}
          </div>
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* Structured Legal Shield AI Output */}
      {result && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>Case Enquiry ID:</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {result.caseEnquiryId}
                </span>
                <span aria-hidden="true">·</span>
                <span>Language: {result.detectedLanguage}</span>
                <span aria-hidden="true">·</span>
                <span>Category: {result.legalCategory}</span>
              </div>
              <h3 className="text-xl font-bold text-slate-950">
                Legal Triage & Information Brief
              </h3>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <span
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  result.urgency === 'CRITICAL_EMERGENCY'
                    ? 'bg-red-700 text-white'
                    : result.urgency === 'HIGH_PRIORITY'
                    ? 'bg-amber-100 text-amber-900'
                    : 'bg-slate-100 text-slate-800'
                }`}
              >
                {result.urgency.replace('_', ' ')}
              </span>

              <button
                type="button"
                onClick={handleSaveEnquiry}
                disabled={saving || savedToPortal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 text-slate-800 hover:bg-slate-50 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
              >
                <BookmarkCheck className="w-4 h-4" />
                {savedToPortal ? 'Saved to Portal' : saving ? 'Saving...' : 'Save to Case Portal'}
              </button>
            </div>
          </div>

          {/* Emergency Warning if applicable */}
          {(result.emergencyNotice ||
            result.urgency === 'CRITICAL_EMERGENCY' ||
            result.urgency === 'HIGH_PRIORITY') && (
            <div className="p-4 rounded-lg bg-red-50 border border-red-200 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs text-red-950">
                <p className="font-semibold">Urgent Action & Helpline Guidance</p>
                <p className="leading-relaxed">
                  {result.emergencyNotice ||
                    'For immediate danger or arrest/police threats, dial 112 (National Emergency) or 1930 (Cyber Fraud). Connect immediately with an enrolled advocate below.'}
                </p>
              </div>
            </div>
          )}

          {/* General Legal Information */}
          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-slate-900">
              General Legal Information
            </h4>
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
              {result.generalInformation}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
            {/* Relevant Legal Provisions */}
            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Scale className="w-4 h-4 text-slate-700" />
                Relevant Statutory Provisions
              </h4>
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 bg-slate-50">
                {result.relevantProvisions.map((prov, idx) => (
                  <div key={idx} className="p-3.5 space-y-1">
                    <p className="text-xs font-semibold font-mono text-slate-900">
                      {prov.provision}
                    </p>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {prov.explanation}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Document Checklist & Clarifying Questions */}
            <div className="space-y-5">
              <div className="space-y-2.5">
                <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <FileCheck className="w-4 h-4 text-slate-700" />
                  Recommended Document Checklist
                </h4>
                <ul className="border border-slate-200 rounded-lg p-4 bg-slate-50 space-y-2 text-xs text-slate-700">
                  {result.documentChecklist.map((docItem, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono text-slate-500">0{idx + 1}.</span>
                      <span>{docItem}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-slate-900">
                  Key Questions Your Advocate Will Ask
                </h4>
                <ul className="space-y-1.5 text-xs text-slate-700">
                  {result.essentialQuestions.map((q, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-slate-400">·</span>
                      <span>{q}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Advocate Handoff Footer */}
          <div className="p-4 rounded-lg bg-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold">
                Next Step: Connect with a {result.recommendedPracticeArea} Advocate
              </p>
              <p className="text-xs text-slate-300">{result.advocateActionSummary}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {(result.urgency === 'CRITICAL_EMERGENCY' ||
                result.urgency === 'HIGH_PRIORITY') && (
                <Link
                  href="/emergency"
                  className="px-4 py-2 bg-red-700 hover:bg-red-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
                >
                  24×7 Emergency Desk
                </Link>
              )}
              <Link
                href={`/consult?area=${encodeURIComponent(result.recommendedPracticeArea)}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-white text-slate-950 hover:bg-slate-100 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
              >
                Book Advocate Consultation
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

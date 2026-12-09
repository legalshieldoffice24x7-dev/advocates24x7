import React from 'react';
import { LegalAiAssistant } from '@/components/LegalAiAssistant';

export default function AiAssistantPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="space-y-2">
        <p className="text-xs font-semibold text-slate-500">
          Multilingual Legal Triage · English · हिन्दी · Hinglish
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950">
          LEGAL SHIELD AI
        </h1>
        <p className="text-base text-slate-600 leading-relaxed">
          Structured legal problem classification, verified statutory context, and document
          checklists—designed strictly to guide you toward qualified human advocates without
          replacing legal representation.
        </p>
      </div>

      <LegalAiAssistant />
    </div>
  );
}

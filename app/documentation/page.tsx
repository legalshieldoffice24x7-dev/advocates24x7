'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  FileText,
  Upload,
  CheckCircle2,
  ShieldCheck,
  AlertCircle,
  ArrowRight,
  X,
  MessageCircle,
} from 'lucide-react';
import { buildWhatsAppDeepLink } from '@/lib/whatsapp-config';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import legalDocsImg from '@/src/assets/images/legal_documentation_1796606532920.jpg';
import { DOCUMENT_TYPES, DOCUMENTATION_WORKFLOW_STEPS } from '@/lib/legal-data';
import { FIELD_LIMITS, generateCaseRef, sanitizeString } from '@/lib/validation';
import { OperationType, db, handleFirestoreError } from '@/lib/firebase';
import { useFirebase } from '@/components/FirebaseProvider';

export default function DocumentationPage() {
  const { user, signInWithGoogle } = useFirebase();

  const [documentType, setDocumentType] = useState<string>(DOCUMENT_TYPES[0]);
  const [title, setTitle] = useState('');
  const [partyDetails, setPartyDetails] = useState('');
  const [summary, setSummary] = useState('');
  const [supportingFiles, setSupportingFiles] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const names = files
      .map((f) => sanitizeString(f.name, FIELD_LIMITS.FILE_NAME_MAX))
      .slice(0, FIELD_LIMITS.FILE_LIST_MAX);
    setSupportingFiles((prev) =>
      Array.from(new Set([...prev, ...names])).slice(0, FIELD_LIMITS.FILE_LIST_MAX)
    );
  };

  const removeFile = (name: string) => {
    setSupportingFiles((prev) => prev.filter((item) => item !== name));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (title.trim().length < 3) {
      setErrorMsg('Please enter a brief document subject title.');
      return;
    }
    if (partyDetails.trim().length < 3) {
      setErrorMsg('Please enter party names or recipient particulars.');
      return;
    }
    if (summary.trim().length < 10) {
      setErrorMsg('Please summarize the key terms, dates, or factual requirements.');
      return;
    }

    let activeUser = user;
    if (!activeUser) {
      activeUser = await signInWithGoogle();
    }
    if (!activeUser || !activeUser.emailVerified) {
      setErrorMsg('Please sign in with your Google account to submit a confidential drafting request.');
      return;
    }

    setSubmitting(true);
    const caseRef = generateCaseRef('DOC');
    try {
      await setDoc(doc(db, 'documentRequests', caseRef), {
        caseRef,
        userId: activeUser.uid,
        documentType: sanitizeString(documentType, FIELD_LIMITS.DOC_TYPE_MAX),
        title: sanitizeString(title, FIELD_LIMITS.DOC_TITLE_MAX),
        partyDetails: sanitizeString(partyDetails, FIELD_LIMITS.PARTY_DETAILS_MAX),
        summary: sanitizeString(summary, FIELD_LIMITS.DESCRIPTION_MAX),
        supportingFileNames: supportingFiles.slice(0, FIELD_LIMITS.FILE_LIST_MAX),
        status: 'SUBMITTED',
        assignedAdvocateName: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setSubmittedRef(caseRef);
      setTitle('');
      setPartyDetails('');
      setSummary('');
      setSupportingFiles([]);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `documentRequests/${caseRef}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      {/* Header Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-center space-y-4">
          <p className="text-xs font-semibold text-slate-500">
            Professional Drafting & Advocate-Reviewed Documentation
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950">
            Legal Documentation and Drafting Services
          </h1>
          <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
            Structured drafting across 22 essential legal notices, deeds, agreements, and court
            applications. Every request undergoes authorized professional review, structured
            clarifications, and enrolled advocate approval before final delivery.
          </p>
          <div className="p-4 rounded-lg bg-slate-900 text-slate-200 text-xs flex items-start gap-2.5 max-w-2xl">
            <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>
              Quality & Statutory Assurance: LEGAL SHIELD never automatically delivers AI-generated
              court pleadings or legal opinions as advocate-approved documents.
            </span>
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[240px] rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
          <Image
            src={legalDocsImg}
            alt="Bound Indian Bare Acts and legal drafting desk"
            fill
            sizes="(max-width: 1024px) 100vw, 40vw"
            referrerPolicy="no-referrer"
            className="object-cover lg:h-full"
          />
        </div>
      </div>

      {/* 8-Step Drafting Workflow */}
      <div className="space-y-4">
        <h2 className="text-xl font-bold text-slate-950">
          8-Stage Advocate-Reviewed Drafting Workflow
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {DOCUMENTATION_WORKFLOW_STEPS.map((item) => (
            <div
              key={item.step}
              className="p-4 rounded-xl bg-white border border-slate-200 space-y-1.5"
            >
              <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums">
                {item.step}
              </span>
              <h3 className="text-sm font-bold text-slate-950">{item.title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{item.detail}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Document Selection + Request Intake */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-3">
          <h2 className="text-lg font-bold text-slate-950">
            Select Document Category (22 Services)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2 max-h-[540px] overflow-y-auto pr-1">
            {DOCUMENT_TYPES.map((docType) => {
              const active = documentType === docType;
              return (
                <button
                  key={docType}
                  type="button"
                  onClick={() => setDocumentType(docType)}
                  className={`flex items-center justify-between px-4 py-2.5 rounded-lg border text-left text-sm font-medium transition-colors ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-800 border-slate-200 hover:border-slate-400'
                  }`}
                >
                  <span>{docType}</span>
                  <FileText className="w-4 h-4 opacity-70 shrink-0" />
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7">
          {submittedRef ? (
            <div className="p-8 rounded-xl bg-white border border-slate-200 space-y-5">
              <div className="flex items-center gap-3 text-emerald-800">
                <CheckCircle2 className="w-6 h-6 shrink-0" />
                <h2 className="text-xl font-bold text-slate-950">
                  Drafting Request Submitted for Review
                </h2>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Your request for <strong className="text-slate-900">{documentType}</strong> has
                been logged with Reference ID{' '}
                <span className="font-mono font-bold text-slate-950">{submittedRef}</span>. An
                authorized legal professional will review your supporting records and request any
                clarifications via your Client Case Dashboard.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg"
                >
                  Track in Client Dashboard
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href={buildWhatsAppDeepLink('documentation', {
                    caseRef: submittedRef,
                    documentType,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Share draft reference on WhatsApp"
                  title="Share on WhatsApp"
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => setSubmittedRef(null)}
                  className="px-4 py-2.5 border border-slate-300 text-slate-700 text-sm font-medium rounded-lg"
                >
                  Request Another Document
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="p-6 sm:p-8 rounded-xl bg-white border border-slate-200 space-y-5"
            >
              <div className="pb-4 border-b border-slate-100">
                <p className="text-xs text-slate-500">Selected Document Type</p>
                <h2 className="text-xl font-bold text-slate-950">{documentType}</h2>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-800">
                  Document Subject / Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={FIELD_LIMITS.DOC_TITLE_MAX}
                  placeholder={`e.g., ${documentType} for Commercial Lease Recovery`}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-800">
                  Party Details & Jurisdiction *
                </label>
                <input
                  type="text"
                  required
                  value={partyDetails}
                  onChange={(e) => setPartyDetails(e.target.value)}
                  maxLength={FIELD_LIMITS.PARTY_DETAILS_MAX}
                  placeholder="Names / entity roles, city, and opposite party details if applicable"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-800">
                  Key Facts, Terms & Relief Sought *
                </label>
                <textarea
                  rows={4}
                  required
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  maxLength={FIELD_LIMITS.DESCRIPTION_MAX}
                  placeholder="Describe dates, payment amounts, clause expectations, or notice timeline..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-800">
                  Supporting Documents (Secure Metadata Attachment)
                </label>
                <label className="flex items-center justify-center gap-2 px-4 py-3 border border-dashed border-slate-300 rounded-lg bg-slate-50 hover:bg-slate-100 cursor-pointer text-xs font-medium text-slate-700">
                  <Upload className="w-4 h-4" />
                  <span>Select PDF / DOCX / Image Reference Files (up to 10)</span>
                  <input
                    type="file"
                    multiple
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>

                {supportingFiles.length > 0 && (
                  <ul className="space-y-1.5 pt-1">
                    {supportingFiles.map((fileName) => (
                      <li
                        key={fileName}
                        className="flex items-center justify-between px-3 py-1.5 rounded-md bg-slate-100 text-xs text-slate-800"
                      >
                        <span className="truncate">{fileName}</span>
                        <button
                          type="button"
                          onClick={() => removeFile(fileName)}
                          aria-label={`Remove ${fileName}`}
                          className="text-slate-500 hover:text-slate-900"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {errorMsg && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-50"
              >
                {submitting
                  ? 'Submitting Drafting Request...'
                  : user
                  ? 'Submit for Professional Review & Drafting'
                  : 'Sign In & Submit Drafting Request'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

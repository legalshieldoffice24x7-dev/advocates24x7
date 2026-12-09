'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  PhoneCall,
  Scale,
  ArrowRight,
  ShieldAlert,
  FileText,
  BookOpen,
  Calendar,
  Bot,
  X,
  MessageCircle,
} from 'lucide-react';
import { buildWhatsAppDeepLink } from '@/lib/whatsapp-config';
import heroCourtImg from '@/src/assets/images/hero_advocate_shield_1796700670091.jpg';
import policeHelpImg from '@/src/assets/images/police_legal_help_1796606532634.jpg';
import legalDocsImg from '@/src/assets/images/legal_documentation_1796606532920.jpg';
import {
  EMERGENCY_ISSUE_TYPES,
  EmergencyIssueType,
  POLICE_STATION_SERVICES,
  SERVICE_VERTICALS,
} from '@/lib/legal-data';
import { ADVOCATES } from '@/lib/advocates-data';
import { EmergencyDesk } from '@/components/EmergencyDesk';
import { LegalAiAssistant } from '@/components/LegalAiAssistant';

export default function HomePage() {
  const [emergencyModalOpen, setEmergencyModalOpen] = useState(false);
  const [selectedUrgentIssue, setSelectedUrgentIssue] =
    useState<EmergencyIssueType>('Police Station Assistance');

  const availableAdvocates = ADVOCATES.filter((a) => a.availableNow);

  const openEmergencyWithIssue = (issue: EmergencyIssueType) => {
    setSelectedUrgentIssue(issue);
    setEmergencyModalOpen(true);
  };

  return (
    <div className="space-y-0">
      {/* 1. HERO SECTION */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="space-y-3">
                <p className="text-xs font-semibold text-slate-500">
                  India’s 24×7 Digital Legal Assistance & Verified Advocate Network
                </p>
                <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-950 leading-[1.1]">
                  Your Legal Shield in Every Situation.
                </h1>
                <p className="text-lg font-medium text-slate-700">
                  Right Legal Assistance. Right Time. Right Guidance.
                </p>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
                  Connect transparently with Bar Council verified advocates across India for
                  24×7 urgent legal guidance, police station legal help, scheduled consultations,
                  and advocate-reviewed documentation.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3.5 pt-1">
                <button
                  type="button"
                  onClick={() => openEmergencyWithIssue('Police Station Assistance')}
                  className="inline-flex items-center gap-2 px-6 py-3.5 bg-red-700 hover:bg-red-800 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
                >
                  <PhoneCall className="w-4 h-4" />
                  GET URGENT LEGAL HELP – 24×7
                </button>
                <Link
                  href="/consult"
                  className="inline-flex items-center gap-2 px-5 py-3.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-900 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
                >
                  Book Consultation
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href={buildWhatsAppDeepLink('emergency')}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Connect via WhatsApp"
                  title="Connect via WhatsApp"
                  className="inline-flex items-center justify-center w-12 h-12 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-colors shrink-0"
                >
                  <MessageCircle className="w-5 h-5" />
                </a>
              </div>

              <p className="text-xs text-slate-500 leading-relaxed max-w-xl">
                Independent privately operated legal services platform—not a Government site,
                police authority, or court. For immediate life or physical safety threats, dial{' '}
                <strong className="text-slate-900">112</strong>.
              </p>
            </div>

            <div className="lg:col-span-6 relative min-h-[300px] lg:min-h-[400px] rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
              <Image
                src={heroCourtImg}
                alt="Senior Indian advocate reviewing legal briefs at dusk inside a modern legal chamber"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                referrerPolicy="no-referrer"
                className="object-cover lg:h-full"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 text-white flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-medium text-slate-100">
                  Bar Council Verified Advocates · All-India Jurisdiction Coverage
                </p>
                <span className="font-mono text-xs text-slate-200 tabular-nums">
                  {availableAdvocates.length} Duty Advocates Online
                </span>
              </div>
            </div>
          </div>

          {/* Quick-Access 4-Column Service Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-slate-100">
            <Link
              href="/police-assistance"
              className="p-4 rounded-xl bg-slate-50 border border-slate-200 hover:border-slate-400 transition-colors space-y-1"
            >
              <p className="text-sm font-bold text-slate-950">Police Station Legal Help</p>
              <p className="text-xs text-slate-600">FIR, BNSS notices, arrest & bail guidance</p>
            </Link>
            <Link
              href="/advocates"
              className="p-4 rounded-xl bg-slate-50 border border-slate-200 hover:border-slate-400 transition-colors space-y-1"
            >
              <p className="text-sm font-bold text-slate-950">All-India Advocate Network</p>
              <p className="text-xs text-slate-600">Search by state, court, police area & language</p>
            </Link>
            <Link
              href="/documentation"
              className="p-4 rounded-xl bg-slate-50 border border-slate-200 hover:border-slate-400 transition-colors space-y-1"
            >
              <p className="text-sm font-bold text-slate-950">Documentation & Drafting</p>
              <p className="text-xs text-slate-600">22 notices, deeds & advocate-reviewed drafts</p>
            </Link>
            <Link
              href="/ai-assistant"
              className="p-4 rounded-xl bg-slate-50 border border-slate-200 hover:border-slate-400 transition-colors space-y-1"
            >
              <p className="text-sm font-bold text-slate-950">LEGAL SHIELD AI</p>
              <p className="text-xs text-slate-600">Triage in English, Hindi & Hinglish</p>
            </Link>
          </div>
        </div>
      </section>

      {/* 2. PROMINENT EMERGENCY SECTION: NEED LEGAL HELP RIGHT NOW? */}
      <section className="bg-slate-950 text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-2.5">
              <p className="text-xs font-semibold text-red-400">
                24×7 Emergency Legal Assistance
              </p>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
                NEED LEGAL HELP RIGHT NOW?
              </h2>
              <p className="text-base text-slate-300 leading-relaxed">
                Legal assistance when you need it most. Connect with an available advocate for
                urgent legal guidance.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => openEmergencyWithIssue('Police Station Assistance')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-red-700 hover:bg-red-800 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
              >
                <PhoneCall className="w-4 h-4" />
                GET URGENT LEGAL HELP – 24×7
              </button>
              <a
                href={buildWhatsAppDeepLink('emergency', { issueType: selectedUrgentIssue })}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Connect via WhatsApp"
                title="Connect via WhatsApp"
                className="inline-flex items-center justify-center w-12 h-12 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-colors shrink-0"
              >
                <MessageCircle className="w-5 h-5" />
              </a>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
            {EMERGENCY_ISSUE_TYPES.map((issue) => (
              <button
                key={issue}
                type="button"
                onClick={() => openEmergencyWithIssue(issue)}
                className="text-left px-4 py-3 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-600 text-xs sm:text-sm font-medium text-slate-100 transition-colors"
              >
                {issue}
              </button>
            ))}
          </div>

          <div className="p-4 rounded-lg bg-slate-900 border border-slate-800 flex items-start gap-3 text-xs text-slate-300">
            <ShieldAlert className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong className="text-white">Immediate Life Safety Notice:</strong> Dial{' '}
              <strong className="text-white">112</strong> immediately for active threats to life or
              safety. LEGAL SHIELD connects you with available advocates for urgent legal guidance
              and case coordination; it does not replace emergency police, ambulance, or fire
              services and does not promise guaranteed physical arrival.
            </p>
          </div>
        </div>
      </section>

      {/* Inline Emergency Desk Modal when Triggered */}
      {emergencyModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="24x7 Emergency Legal Assistance"
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm overflow-y-auto p-4 sm:p-6 flex items-start justify-center"
        >
          <div className="w-full max-w-4xl my-6 space-y-3">
            <div className="flex items-center justify-between bg-slate-900 text-white px-5 py-3.5 rounded-xl">
              <span className="text-sm font-semibold">
                24×7 Emergency Legal Assistance Intake
              </span>
              <button
                type="button"
                onClick={() => setEmergencyModalOpen(false)}
                aria-label="Close emergency assistance dialog"
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
                Close
              </button>
            </div>
            <EmergencyDesk initialIssue={selectedUrgentIssue} compact />
          </div>
        </div>
      )}

      {/* 3. POLICE STATION LEGAL HELP – 24x7 */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-5 relative min-h-[260px] rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
              <Image
                src={policeHelpImg}
                alt="Criminal law advocate reviewing statute volumes"
                fill
                sizes="(max-width: 1024px) 100vw, 40vw"
                referrerPolicy="no-referrer"
                className="object-cover lg:h-full"
              />
            </div>

            <div className="lg:col-span-7 flex flex-col justify-center space-y-4">
              <p className="text-xs font-semibold text-red-700">
                Specialized Criminal & Police Assistance
              </p>
              <h2 className="text-3xl font-bold tracking-tight text-slate-950">
                POLICE STATION LEGAL HELP – 24×7
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Structured access to enrolled criminal defence advocates for FIR registration
                guidance, rights during arrest or detention, BNSS Sec. 35(3) notice responses,
                remand hearings, anticipatory/regular bail, and women safety matters.
              </p>
              <p className="text-xs text-slate-500 leading-relaxed">
                Police station attendance and representation depend on applicable law, advocate
                availability, jurisdiction, and procedural permissions. Legal Shield does not
                promise that an advocate can interrupt or control a lawful investigation.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  href="/police-assistance"
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg"
                >
                  Explore Police Legal Help
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => openEmergencyWithIssue('Arrest or Detention')}
                  className="px-5 py-2.5 border border-red-300 text-red-800 hover:bg-red-50 text-sm font-semibold rounded-lg"
                >
                  Arrest / Detention Urgent Help
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {POLICE_STATION_SERVICES.map((group) => (
              <div
                key={group.code}
                className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5"
              >
                <p className="font-mono text-xs font-semibold text-slate-500">
                  Section {group.code}
                </p>
                <h3 className="text-base font-bold text-slate-950">{group.title}</h3>
                <ul className="space-y-1 text-xs text-slate-700">
                  {group.items.slice(0, 4).map((item) => (
                    <li key={item}>· {item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. SIX INTEGRATED SERVICE VERTICALS */}
      <section className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-slate-500">Core Ecosystem</p>
              <h2 className="text-3xl font-bold tracking-tight text-slate-950">
                Six Integrated Legal Service Verticals
              </h2>
            </div>
            <Link
              href="/services"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 hover:underline whitespace-nowrap"
            >
              View Complete A–J Directory
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {SERVICE_VERTICALS.map((v) => (
              <Link
                key={v.slug}
                href={`/verticals/${v.slug}`}
                className="p-6 rounded-xl bg-white border border-slate-200 hover:border-slate-400 transition-colors flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums">
                    {v.code}
                  </span>
                  <h3 className="text-lg font-bold text-slate-950">{v.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{v.shortDesc}</p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                  Explore Vertical
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 5. LEGAL SHIELD AI ASSISTANT */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-6">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <Bot className="w-4 h-4 text-slate-700" />
            <span>Multilingual Triage Assistant</span>
          </div>
          <LegalAiAssistant />
        </div>
      </section>

      {/* 6. DOCUMENTATION, CONSULTATIONS & KNOWLEDGE CENTRE */}
      <section className="bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 p-6 sm:p-8 rounded-xl bg-white border border-slate-200 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="relative h-48 rounded-lg overflow-hidden border border-slate-200">
                <Image
                  src={legalDocsImg}
                  alt="Indian Bare Acts and legal documentation preparation"
                  fill
                  sizes="(max-width: 1024px) 100vw, 45vw"
                  referrerPolicy="no-referrer"
                  className="object-cover"
                />
              </div>
              <h2 className="text-2xl font-bold text-slate-950 flex items-center gap-2">
                <FileText className="w-5 h-5 text-slate-700" />
                Legal Documentation & Drafting
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Notices, sale deeds, lease agreements, affidavits, consumer complaints, and bail
                or civil suit drafting reviewed by authorized professionals and enrolled advocates.
              </p>
            </div>
            <Link
              href="/documentation"
              className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 hover:underline"
            >
              Start Drafting Request
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="lg:col-span-6 grid grid-rows-2 gap-6">
            <div className="p-6 rounded-xl bg-white border border-slate-200 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <h2 className="text-xl font-bold text-slate-950 flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-slate-700" />
                  Transparent Consultation Booking
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Filter advocates by city, court, practice area, and language—book Video, Phone,
                  or Office slots directly without prohibited referral commissions.
                </p>
              </div>
              <div className="flex flex-wrap gap-4">
                <Link
                  href="/consult"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 hover:underline"
                >
                  Book Consultation <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/advocates"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:underline"
                >
                  <Scale className="w-4 h-4" /> Browse Advocate Network
                </Link>
                <Link
                  href="/advocates/enroll"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:underline"
                >
                  Enroll as Advocate <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/sessions"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:underline"
                >
                  Pre-Portal Event Sessions <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <div className="p-6 rounded-xl bg-white border border-slate-200 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <h2 className="text-xl font-bold text-slate-950 flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-slate-700" />
                  Legal Information & Knowledge Centre
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Explore 20 Indian statutory domains—including BNS, BNSS, BSA, RERA, SARFAESI,
                  NI Act Sec. 138, Consumer Protection Act, and Labour Laws with official sources.
                </p>
              </div>
              <Link
                href="/knowledge"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 hover:underline"
              >
                Open Knowledge Centre <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

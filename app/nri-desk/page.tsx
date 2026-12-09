import React from 'react';
import Link from 'next/link';
import {
  Globe,
  FileText,
  Scale,
  Calendar,
  ArrowRight,
  ShieldCheck,
  Building2,
  Users,
  PhoneCall,
  MessageCircle,
} from 'lucide-react';
import { ADVOCATES } from '@/lib/advocates-data';
import { buildWhatsAppDeepLink } from '@/lib/whatsapp-config';

const NRI_SERVICE_CATEGORIES = [
  {
    code: 'NRI-01',
    title: 'NRI Property, Encroachment & RERA Disputes',
    description:
      'Protect ancestral homes, flats, and agricultural land in India without travelling for every hearing.',
    items: [
      'Illegal possession & eviction proceedings',
      'Builder delay, RERA complaints & refund claims',
      'Mutation, Khata transfer & property title verification',
      'Partition suits & family settlement deeds',
    ],
    href: '/documentation',
    cta: 'Request Property Draft / Verification',
  },
  {
    code: 'NRI-02',
    title: 'Power of Attorney (POA) & Apostille Documentation',
    description:
      'Advocate-drafted Special & General Power of Attorney formats compliant with Indian Embassies & Sub-Registrars.',
    items: [
      'Special Power of Attorney (Property Sale / Court Case)',
      'Consulate attestation & adjudication guidance',
      'Affidavits for passport, name change & birth records',
      'Registered Gift Deed, Release Deed & Will drafting',
    ],
    href: '/documentation',
    cta: 'Order POA & Legal Drafts',
  },
  {
    code: 'NRI-03',
    title: 'Matrimonial, Divorce & Child Custody Matters',
    description:
      'Structured representation in Indian Family Courts and High Courts across cross-border jurisdictions.',
    items: [
      'Mutual consent divorce via Power of Attorney / video',
      '498A / BNS harassment defence & Look-Out Circular (LOC) relief',
      'Maintenance, alimony & child visitation petitions',
      'Recognition of foreign divorce decrees in India',
    ],
    href: '/consult?area=Family%20Law',
    cta: 'Consult Family Law Advocate',
  },
  {
    code: 'NRI-04',
    title: 'Succession, Probate & Inheritance in India',
    description:
      'Complete legal coordination for NRIs inheriting bank accounts, demat holdings, or immovable assets.',
    items: [
      'Succession Certificate & Probate petitions',
      'Legal Heir Certificate documentation',
      'Transmission of shares, NRO/NRE bank balances & PPF',
      'Contested will & estate dispute representation',
    ],
    href: '/consult?area=Property%20%26%20Civil%20Law',
    cta: 'Consult Property & Succession Counsel',
  },
  {
    code: 'NRI-05',
    title: 'FEMA, Tax Residency & Repatriation Compliance',
    description:
      'Lawful guidance for property sale proceeds repatriation (15CA/15CB), FEMA rules, and RBI guidelines.',
    items: [
      'Capital gains & Form 15CA / 15CB coordination',
      'NRO to NRE repatriation legal compliance',
      'FEMA notices & Reserve Bank compounding filings',
      'Indian company directorship & compliance for NRIs',
    ],
    href: '/consult?area=Corporate%20%26%20Business%20Law',
    cta: 'Book Corporate & FEMA Slot',
  },
  {
    code: 'NRI-06',
    title: '24×7 Urgent Legal & Police Clearance for Returning NRIs',
    description:
      'Urgent legal verification for Look-Out Circulars (LOC), pending summons, or airport immigration holds.',
    items: [
      'Look-Out Circular (LOC) recall / quashing petitions',
      'Pending FIR / BNSS notice verification before India travel',
      'Anticipatory bail consultation through local counsel',
      '24×7 coordination across Indian time zones',
    ],
    href: '/emergency?issue=Court%20Notice%20or%20Summons',
    cta: 'Request Urgent 24×7 Assistance',
  },
];

export default function NriDeskPage() {
  const nriReadyAdvocates = ADVOCATES.slice(0, 4);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      {/* Header */}
      <div className="bg-slate-950 text-white rounded-2xl p-8 sm:p-10 space-y-6 border border-slate-800">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-3xl">
            <p className="text-xs font-semibold text-amber-400 flex items-center gap-1.5">
              <Globe className="w-4 h-4" />
              Global Non-Resident Indian (NRI) &amp; OCI Legal Assistance Desk
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
              LEGAL SHIELD NRI Desk — Cross-Border Indian Legal Support
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Manage Indian property, Power of Attorney documentation, family court matters,
              succession, and Look-Out Circular (LOC) queries remotely across US, UK, UAE,
              Singapore, Canada, Australia, and European time zones with Bar Council verified
              advocates.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
            <Link
              href="/consult"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-white text-slate-950 hover:bg-slate-100 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
            >
              <Calendar className="w-4 h-4" />
              Book NRI Video Consultation
            </Link>
            <Link
              href="/emergency"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-red-700 hover:bg-red-800 text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
            >
              <PhoneCall className="w-4 h-4" />
              Urgent NRI Legal Help – 24×7
            </Link>
            <a
              href={buildWhatsAppDeepLink('nri')}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="WhatsApp NRI Desk"
              title="WhatsApp NRI Desk"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-800 text-xs text-slate-300">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Bar Council of India Verified Advocates Across 28+ States</span>
          </div>
          <div className="flex items-center gap-2.5">
            <FileText className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Embassy-Ready Special &amp; General Power of Attorney Drafts</span>
          </div>
          <div className="flex items-center gap-2.5">
            <Building2 className="w-4 h-4 text-sky-400 shrink-0" />
            <span>Real-Time Case Tracking in Client Portal (/dashboard)</span>
          </div>
        </div>
      </div>

      {/* Six NRI Legal Service Verticals */}
      <div className="space-y-6">
        <div className="space-y-1">
          <h2 className="text-2xl font-bold text-slate-950">
            Dedicated NRI Legal Assistance Practice Areas
          </h2>
          <p className="text-sm text-slate-600">
            Structured support for NRIs, PIOs, and OCIs requiring lawful Indian court or
            documentation assistance without frequent international travel.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {NRI_SERVICE_CATEGORIES.map((item) => (
            <div
              key={item.code}
              className="p-6 rounded-xl bg-white border border-slate-200 flex flex-col justify-between space-y-5"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-mono font-semibold text-slate-900">{item.code}</span>
                  <span>Remote NRI Desk</span>
                </div>
                <h3 className="text-lg font-bold text-slate-950">{item.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{item.description}</p>
                <ul className="space-y-1.5 text-xs text-slate-700 pt-1">
                  {item.items.map((bullet) => (
                    <li key={bullet} className="flex items-start gap-2">
                      <span className="text-slate-400 select-none">·</span>
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href={item.href}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 hover:underline pt-2"
              >
                {item.cta}
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}
        </div>
      </div>

      {/* NRI Desk Panel Advocates Preview */}
      <div className="p-6 sm:p-8 rounded-xl bg-white border border-slate-200 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-slate-950 flex items-center gap-2">
              <Users className="w-5 h-5 text-slate-700" />
              Cross-Border &amp; Pan-India Advocates Available for NRI Video Slots
            </h2>
            <p className="text-xs text-slate-600">
              Schedule confidential video consultations aligned to IST, GST (Dubai), GMT, or EST
              windows.
            </p>
          </div>
          <Link
            href="/advocates"
            className="text-xs font-semibold text-slate-900 underline shrink-0"
          >
            Browse Full Advocate Network
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {nriReadyAdvocates.map((adv) => (
            <div
              key={adv.id}
              className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs"
            >
              <p className="font-bold text-slate-950 text-sm">{adv.fullName}</p>
              <p className="font-mono text-slate-600">{adv.barCouncilId}</p>
              <p className="text-slate-600">
                {adv.city}, {adv.state} · Enrolled {adv.enrolmentYear}
              </p>
              <p className="text-slate-700 font-medium">
                {adv.practiceAreas.slice(0, 2).join(' · ')}
              </p>
              <Link
                href={`/consult?advocate=${adv.id}`}
                className="inline-flex items-center gap-1 font-semibold text-slate-900 underline pt-1"
              >
                Book Video Slot <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          ))}
        </div>
      </div>

      {/* Statutory Compliance Disclosure */}
      <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-3 text-xs text-slate-600 leading-relaxed">
        <Scale className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
        <p>
          LEGAL SHIELD is an independent digital legal platform complying with Bar Council of India
          Rules. Advocates provide legal consultation and representation strictly within Indian
          jurisdiction without outcome guarantees or prohibited referral fees.
        </p>
      </div>
    </div>
  );
}

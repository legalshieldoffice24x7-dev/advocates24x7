import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { PhoneCall, Scale, ArrowRight, ShieldAlert, MessageCircle } from 'lucide-react';
import policeHelpImg from '@/src/assets/images/police_legal_help_1796606532634.jpg';
import { POLICE_STATION_SERVICES } from '@/lib/legal-data';
import { ADVOCATES } from '@/lib/advocates-data';
import { buildWhatsAppDeepLink } from '@/lib/whatsapp-config';

export default function PoliceAssistancePage() {
  const criminalDutyAdvocates = ADVOCATES.filter(
    (a) => a.availableNow && a.practiceAreas.includes('Criminal Law')
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      {/* Split Header */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-center space-y-5">
          <p className="text-xs font-semibold text-red-700">
            Specialized Criminal & Police Assistance Vertical
          </p>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-950">
            Police Station Legal Help – 24×7
          </h1>
          <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
            Connect with Bar Council verified criminal advocates for FIR registration guidance,
            BNSS notice responses, arrest and detention safeguards, remand hearings, bail
            consultation, and magistrate representations across India.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <Link
              href="/emergency?issue=Police%20Station%20Assistance"
              className="inline-flex items-center gap-2 px-5 py-3 bg-red-700 hover:bg-red-800 text-white text-sm font-semibold rounded-lg transition-colors"
            >
              <PhoneCall className="w-4 h-4" />
              Request Urgent Police Station Help
            </Link>
            <Link
              href="/consult?area=Criminal%20Law"
              className="inline-flex items-center gap-2 px-5 py-3 bg-white border border-slate-300 hover:bg-slate-50 text-slate-900 text-sm font-semibold rounded-lg transition-colors"
            >
              Book Criminal Consultation
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href={buildWhatsAppDeepLink('police')}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="WhatsApp Police Legal Help"
              title="WhatsApp Police Legal Help"
              className="inline-flex items-center justify-center w-11 h-11 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-colors shrink-0"
            >
              <MessageCircle className="w-5 h-5" />
            </a>
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[280px] rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
          <Image
            src={policeHelpImg}
            alt="Indian criminal defence advocate reviewing statute books and case files"
            fill
            sizes="(max-width: 1024px) 100vw, 40vw"
            referrerPolicy="no-referrer"
            className="object-cover lg:h-full"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
          <div className="absolute bottom-4 left-4 right-4 text-white space-y-1">
            <p className="text-xs text-slate-200">
              Verified Criminal Defence Panel · BNSS & BNS Compliant
            </p>
          </div>
        </div>
      </div>

      {/* Mandatory Compliance & Jurisdiction Notice */}
      <div className="p-5 rounded-xl bg-slate-900 text-slate-100 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-1 text-sm leading-relaxed">
          <p className="font-semibold text-white">
            Statutory & Procedural Compliance Notice
          </p>
          <p className="text-slate-300">
            Police station attendance and representation depend on the applicable law, advocate
            availability, jurisdiction, and procedural permissions. Legal Shield does not promise
            that an advocate can interrupt or control a lawful investigation, nor does it guarantee
            physical arrival. For immediate physical danger, dial <strong>112</strong>.
          </p>
        </div>
      </div>

      {/* Six Specialized Police Station Legal Service Groups */}
      <div className="space-y-6">
        <div className="space-y-1">
          <h2 className="text-2xl font-bold text-slate-950">
            Complete Police Station & Criminal Assistance Scope
          </h2>
          <p className="text-sm text-slate-600">
            Structured across six operational areas from FIR assistance to Supreme Court matters.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {POLICE_STATION_SERVICES.map((group) => (
            <div
              key={group.code}
              className="p-6 rounded-xl bg-white border border-slate-200 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-mono font-semibold text-slate-900">
                    Section {group.code}
                  </span>
                  <span>24×7 Criminal Desk</span>
                </div>
                <h3 className="text-lg font-bold text-slate-950">{group.title}</h3>
                <ul className="space-y-2 text-sm text-slate-700">
                  {group.items.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span className="text-slate-400 select-none">·</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                href={`/emergency?issue=${encodeURIComponent(
                  group.code === 'B'
                    ? 'Arrest or Detention'
                    : group.code === 'A'
                    ? 'FIR Related Assistance'
                    : group.code === 'F'
                    ? 'Domestic Violence Related Legal Assistance'
                    : 'Police Station Assistance'
                )}`}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 hover:text-red-800 pt-2"
              >
                Request Assistance in {group.title}
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}
        </div>
      </div>

      {/* Currently Available Criminal Panel Advocates */}
      <div className="space-y-4 pt-4 border-t border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-slate-950">
              Criminal Law Advocates Currently Available
            </h2>
            <p className="text-sm text-slate-600">
              Transparent real-time availability without inflated claims or fake ratings.
            </p>
          </div>
          <Link
            href="/advocates?area=Criminal%20Law"
            className="text-sm font-semibold text-slate-900 hover:underline inline-flex items-center gap-1"
          >
            View All Advocates
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {criminalDutyAdvocates.slice(0, 3).map((adv) => (
            <div
              key={adv.id}
              className="p-5 rounded-xl bg-white border border-slate-200 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-950">{adv.fullName}</h3>
                  <p className="text-xs text-slate-500">
                    {adv.stateBarCouncil} · {adv.barCouncilId}
                  </p>
                </div>
                <Scale className="w-4 h-4 text-slate-700 shrink-0" />
              </div>
              <p className="text-xs text-slate-600">
                Jurisdictions: {adv.courtsOfPractice.slice(0, 2).join(' · ')}
              </p>
              <p className="text-xs text-slate-600">
                Police Station Areas: {adv.policeStationAreas.slice(0, 3).join(', ')}
              </p>
              <div className="pt-2 flex items-center justify-between border-t border-slate-100">
                <span className="text-xs font-semibold text-emerald-800">
                  Available Now
                </span>
                <Link
                  href={`/consult?advocate=${adv.id}`}
                  className="text-xs font-semibold text-slate-900 hover:underline"
                >
                  Book Slot
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

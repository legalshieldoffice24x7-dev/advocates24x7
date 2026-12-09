'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Search, Scale, Video, Phone, Building2, ArrowRight, RotateCcw } from 'lucide-react';
import {
  ADVOCATES,
  ADVOCATE_PRACTICE_AREAS,
  ConsultationMode,
  INDIAN_STATES,
} from '@/lib/advocates-data';
import { LANGUAGES_SUPPORTED } from '@/lib/legal-data';
import advocateOneImg from '@/src/assets/images/advocate_portrait_one_1796606533172.jpg';
import advocateTwoImg from '@/src/assets/images/advocate_portrait_two_1796606534801.jpg';

const CONSULTATION_MODES: ConsultationMode[] = [
  'Phone Consultation',
  'Video Consultation',
  'Office Visit',
  'In-person Meeting',
];

export default function AdvocatesDirectoryPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedState, setSelectedState] = useState('All');
  const [selectedPractice, setSelectedPractice] = useState('All');
  const [selectedLanguage, setSelectedLanguage] = useState('All');
  const [selectedMode, setSelectedMode] = useState('All');
  const [availableOnly, setAvailableOnly] = useState(false);

  const filteredAdvocates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ADVOCATES.filter((adv) => {
      if (selectedState !== 'All' && adv.state !== selectedState) return false;
      if (selectedPractice !== 'All' && !adv.practiceAreas.includes(selectedPractice)) return false;
      if (selectedLanguage !== 'All' && !adv.languages.includes(selectedLanguage)) return false;
      if (
        selectedMode !== 'All' &&
        !adv.consultationModes.includes(selectedMode as ConsultationMode)
      ) {
        return false;
      }
      if (availableOnly && !adv.availableNow) return false;

      if (q) {
        const haystack = [
          adv.fullName,
          adv.city,
          adv.district,
          adv.state,
          adv.stateBarCouncil,
          ...adv.courtsOfPractice,
          ...adv.policeStationAreas,
          ...adv.practiceAreas,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [
    searchQuery,
    selectedState,
    selectedPractice,
    selectedLanguage,
    selectedMode,
    availableOnly,
  ]);

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedState('All');
    setSelectedPractice('All');
    setSelectedLanguage('All');
    setSelectedMode('All');
    setAvailableOnly(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="max-w-3xl space-y-2">
          <p className="text-xs font-semibold text-slate-500">
            All-India Advocate Network · Bar Council Enrolment Verified
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950">
            Find Verified Advocates Across India
          </h1>
          <p className="text-base text-slate-600 leading-relaxed">
            Search enrolled advocates by State, District, City, Court, Police Station jurisdiction,
            practice area, language, and live consultation availability. No fabricated ratings or
            unverified claims.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link
            href="/advocates/enroll"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-900 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
          >
            Enroll as Advocate
          </Link>
          <Link
            href="/consult"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
          >
            Book Guided Consultation
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="p-5 rounded-xl bg-white border border-slate-200 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="City, district, court, or police station..."
              className="w-full pl-10 pr-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <select
            aria-label="Filter by State"
            value={selectedState}
            onChange={(e) => setSelectedState(e.target.value)}
            className="md:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
          >
            <option value="All">All States</option>
            {INDIAN_STATES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Practice Area"
            value={selectedPractice}
            onChange={(e) => setSelectedPractice(e.target.value)}
            className="md:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
          >
            <option value="All">All Practice Areas</option>
            {ADVOCATE_PRACTICE_AREAS.map((area) => (
              <option key={area} value={area}>
                {area}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Language"
            value={selectedLanguage}
            onChange={(e) => setSelectedLanguage(e.target.value)}
            className="md:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
          >
            <option value="All">All Languages</option>
            {LANGUAGES_SUPPORTED.filter((l) => l !== 'Hinglish').map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Consultation Mode"
            value={selectedMode}
            onChange={(e) => setSelectedMode(e.target.value)}
            className="md:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
          >
            <option value="All">All Modes</option>
            {CONSULTATION_MODES.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => setAvailableOnly(e.target.checked)}
                className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
              />
              Show Only Advocates Available Now
            </label>
            <span className="text-xs text-slate-500 tabular-nums">
              {filteredAdvocates.length} verified advocates matching criteria
            </span>
          </div>

          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-950"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Filters
          </button>
        </div>
      </div>

      {/* Results Grid */}
      {filteredAdvocates.length === 0 ? (
        <div className="p-10 rounded-xl bg-white border border-slate-200 text-center space-y-3">
          <p className="text-base font-semibold text-slate-900">
            No advocates matched the exact combination of filters.
          </p>
          <p className="text-sm text-slate-600">
            Clear one or more filters or request Operations coordination for regional jurisdiction
            coverage.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg"
          >
            View All Advocates
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredAdvocates.map((adv) => {
            const portrait =
              adv.photoUrl === 'advocate_one'
                ? advocateOneImg
                : adv.photoUrl === 'advocate_two'
                ? advocateTwoImg
                : null;

            return (
              <article
                key={adv.id}
                className="p-6 rounded-xl bg-white border border-slate-200 flex flex-col justify-between space-y-5"
              >
                <div className="space-y-4">
                  <div className="flex items-start gap-4">
                    <div className="w-14 h-14 rounded-lg overflow-hidden bg-slate-900 text-white flex items-center justify-center shrink-0 border border-slate-200 relative">
                      {portrait ? (
                        <Image
                          src={portrait}
                          alt={adv.fullName}
                          fill
                          sizes="56px"
                          referrerPolicy="no-referrer"
                          className="object-cover"
                        />
                      ) : (
                        <span className="text-sm font-bold tracking-wider">{adv.initials}</span>
                      )}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <h2 className="text-base font-bold text-slate-950 leading-snug">
                        {adv.fullName}
                      </h2>
                      <p className="text-xs text-slate-600">
                        {adv.stateBarCouncil} · Enrol. {adv.enrolmentYear}
                      </p>
                      <p className="text-xs font-mono text-slate-500 tabular-nums">
                        {adv.barCouncilId} · {adv.barVerificationStatus}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs text-slate-600 pt-2 border-t border-slate-100">
                    <p>
                      <span className="font-semibold text-slate-800">Practice Areas:</span>{' '}
                      {adv.practiceAreas.join(' · ')}
                    </p>
                    <p>
                      <span className="font-semibold text-slate-800">Courts:</span>{' '}
                      {adv.courtsOfPractice.join(' · ')}
                    </p>
                    <p>
                      <span className="font-semibold text-slate-800">Police Station Areas:</span>{' '}
                      {adv.policeStationAreas.join(', ')}
                    </p>
                    <p>
                      <span className="font-semibold text-slate-800">Office:</span>{' '}
                      {adv.officeLocation} ({adv.district}, {adv.state})
                    </p>
                    <p>
                      <span className="font-semibold text-slate-800">Languages:</span>{' '}
                      {adv.languages.join(' · ')}
                    </p>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span
                      className={`font-semibold ${
                        adv.availableNow ? 'text-emerald-800' : 'text-slate-600'
                      }`}
                    >
                      {adv.availableNow ? 'Available Today' : 'Next Slot Tomorrow'}
                    </span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      Consultation Fee: Rs {adv.consultationFeeInr}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <div className="flex items-center gap-3">
                      {adv.videoAvailable && (
                        <span className="inline-flex items-center gap-1">
                          <Video className="w-3.5 h-3.5" /> Video
                        </span>
                      )}
                      {adv.phoneAvailable && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5" /> Phone
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5" /> Office
                      </span>
                    </div>

                    <Link
                      href={`/consult?advocate=${adv.id}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      <Scale className="w-3.5 h-3.5" />
                      Book Slot
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

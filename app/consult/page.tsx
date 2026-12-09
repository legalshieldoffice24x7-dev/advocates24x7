'use client';

import React, { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  Calendar,
  Clock,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  MessageCircle,
} from 'lucide-react';
import { buildWhatsAppDeepLink } from '@/lib/whatsapp-config';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  ADVOCATES,
  ADVOCATE_PRACTICE_AREAS,
  ConsultationMode,
} from '@/lib/advocates-data';
import { LANGUAGES_SUPPORTED } from '@/lib/legal-data';
import { FIELD_LIMITS, generateCaseRef, sanitizeString } from '@/lib/validation';
import { OperationType, db, handleFirestoreError } from '@/lib/firebase';
import { useFirebase } from '@/components/FirebaseProvider';

const CONSULTATION_MODES: ConsultationMode[] = [
  'Video Consultation',
  'Phone Consultation',
  'Office Visit',
  'In-person Meeting',
];

function ConsultBookingInner() {
  const searchParams = useSearchParams();
  const preselectedAdvocateId = searchParams.get('advocate') || '';
  const preselectedArea = searchParams.get('area') || 'Criminal Law';

  const { user, signInWithGoogle } = useFirebase();

  const [legalProblem, setLegalProblem] = useState('');
  const [city, setCity] = useState('');
  const [practiceArea, setPracticeArea] = useState(
    ADVOCATE_PRACTICE_AREAS.includes(preselectedArea as never)
      ? preselectedArea
      : 'Criminal Law'
  );
  const [preferredLanguage, setPreferredLanguage] = useState('English');
  const [consultationMode, setConsultationMode] =
    useState<ConsultationMode>('Video Consultation');
  const [selectedAdvocateId, setSelectedAdvocateId] = useState(preselectedAdvocateId);
  const [selectedSlot, setSelectedSlot] = useState<{ date: string; time: string } | null>(
    null
  );
  const [notes, setNotes] = useState('');
  const [booking, setBooking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<{
    caseRef: string;
    advocateName: string;
    slotDate: string;
    slotTime: string;
    mode: ConsultationMode;
    feeAmount: number;
  } | null>(null);

  const matchingAdvocates = useMemo(() => {
    const cityLower = city.trim().toLowerCase();
    const list = ADVOCATES.filter((adv) => {
      if (preselectedAdvocateId && adv.id === preselectedAdvocateId) return true;
      const areaOk = adv.practiceAreas.includes(practiceArea);
      const langOk =
        preferredLanguage === 'Hinglish' || adv.languages.includes(preferredLanguage);
      const modeOk = adv.consultationModes.includes(consultationMode);
      const cityOk = !cityLower || adv.city.toLowerCase().includes(cityLower);
      return areaOk && modeOk && (langOk || cityOk);
    });
    return list.length > 0 ? list : ADVOCATES.slice(0, 4);
  }, [preselectedAdvocateId, practiceArea, preferredLanguage, consultationMode, city]);

  const activeAdvocate = useMemo(() => {
    return (
      matchingAdvocates.find((a) => a.id === selectedAdvocateId) ||
      matchingAdvocates[0]
    );
  }, [matchingAdvocates, selectedAdvocateId]);

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!activeAdvocate) {
      setErrorMsg('Please select an advocate.');
      return;
    }
    if (legalProblem.trim().length < 3) {
      setErrorMsg('Please briefly specify your legal problem.');
      return;
    }
    const slotToBook = selectedSlot || activeAdvocate.nextSlots[0];
    if (!slotToBook) {
      setErrorMsg('Please select an available appointment slot.');
      return;
    }

    let activeUser = user;
    if (!activeUser) {
      activeUser = await signInWithGoogle();
    }
    if (!activeUser || !activeUser.emailVerified) {
      setErrorMsg('Please sign in with your verified Google account to confirm the appointment.');
      return;
    }

    setBooking(true);
    const caseRef = generateCaseRef('CON');
    try {
      await setDoc(doc(db, 'consultations', caseRef), {
        caseRef,
        userId: activeUser.uid,
        advocateId: activeAdvocate.id,
        advocateName: sanitizeString(activeAdvocate.fullName, FIELD_LIMITS.NAME_MAX),
        legalProblem: sanitizeString(legalProblem, FIELD_LIMITS.LEGAL_PROBLEM_MAX),
        city: sanitizeString(city || activeAdvocate.city, FIELD_LIMITS.CITY_MAX),
        practiceArea: sanitizeString(practiceArea, FIELD_LIMITS.PRACTICE_AREA_MAX),
        preferredLanguage: sanitizeString(preferredLanguage, FIELD_LIMITS.LANGUAGE_MAX),
        consultationMode,
        slotDate: sanitizeString(slotToBook.date, FIELD_LIMITS.SLOT_MAX),
        slotTime: sanitizeString(slotToBook.time, FIELD_LIMITS.SLOT_MAX),
        feeAmount: activeAdvocate.consultationFeeInr,
        status: 'CONFIRMED',
        notes: sanitizeString(notes, FIELD_LIMITS.NOTES_MAX),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setConfirmedBooking({
        caseRef,
        advocateName: activeAdvocate.fullName,
        slotDate: slotToBook.date,
        slotTime: slotToBook.time,
        mode: consultationMode,
        feeAmount: activeAdvocate.consultationFeeInr,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `consultations/${caseRef}`);
    } finally {
      setBooking(false);
    }
  };

  if (confirmedBooking) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-6">
          <div className="flex items-center gap-3 text-emerald-800">
            <CheckCircle2 className="w-6 h-6 shrink-0" />
            <h1 className="text-2xl font-bold text-slate-950">
              Legal Consultation Confirmed
            </h1>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-5 rounded-lg bg-slate-50 border border-slate-200 text-sm">
            <div>
              <p className="text-xs text-slate-500">Case Reference Number</p>
              <p className="font-mono font-bold text-slate-950 tabular-nums">
                {confirmedBooking.caseRef}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Assigned Advocate</p>
              <p className="font-semibold text-slate-950">
                {confirmedBooking.advocateName}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Appointment Slot</p>
              <p className="font-semibold text-slate-950 tabular-nums">
                {confirmedBooking.slotDate} · {confirmedBooking.slotTime}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Consultation Mode & Fee</p>
              <p className="font-semibold text-slate-950 tabular-nums">
                {confirmedBooking.mode} · Rs {confirmedBooking.feeAmount}
              </p>
            </div>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            You can reschedule, cancel, view reminders, or prepare documents from your Client
            Case Management Dashboard. Fee arrangements remain strictly compliant with Bar Council
            of India professional conduct rules without referral commissions.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg transition-colors"
            >
              Open Client Case Dashboard
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href={buildWhatsAppDeepLink('consult', {
                caseRef: confirmedBooking.caseRef,
                advocateName: confirmedBooking.advocateName,
                slotDate: confirmedBooking.slotDate,
                slotTime: confirmedBooking.slotTime,
              })}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Share consultation details on WhatsApp"
              title="Share on WhatsApp"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp
            </a>
            <button
              type="button"
              onClick={() => setConfirmedBooking(null)}
              className="px-4 py-2.5 border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium rounded-lg"
            >
              Book Another Consultation
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="max-w-3xl space-y-2">
        <p className="text-xs font-semibold text-slate-500">
          Transparent Appointment Discovery & Booking
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950">
          Book a Legal Consultation
        </h1>
        <p className="text-base text-slate-600 leading-relaxed">
          Select your legal issue, preferred city, language, and consultation mode to view
          verified advocates and their actual available appointment slots.
        </p>
      </div>

      <form onSubmit={handleConfirmBooking} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: Criteria & Advocate Slots */}
        <div className="lg:col-span-7 space-y-6">
          <div className="p-6 rounded-xl bg-white border border-slate-200 space-y-4">
            <h2 className="text-base font-bold text-slate-950">
              01. Consultation Requirements
            </h2>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-800">
                Legal Problem / Subject *
              </label>
              <input
                type="text"
                required
                value={legalProblem}
                onChange={(e) => setLegalProblem(e.target.value)}
                maxLength={FIELD_LIMITS.LEGAL_PROBLEM_MAX}
                placeholder="e.g., Property title verification before sale deed / Section 138 cheque notice"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-800">
                  Practice Area
                </label>
                <select
                  value={practiceArea}
                  onChange={(e) => setPracticeArea(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                >
                  {ADVOCATE_PRACTICE_AREAS.map((area) => (
                    <option key={area} value={area}>
                      {area}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-800">
                  City
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  maxLength={FIELD_LIMITS.CITY_MAX}
                  placeholder="e.g., New Delhi, Mumbai, Bengaluru"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-800">
                  Preferred Language
                </label>
                <select
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                >
                  {LANGUAGES_SUPPORTED.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-800">
                  Consultation Mode
                </label>
                <select
                  value={consultationMode}
                  onChange={(e) =>
                    setConsultationMode(e.target.value as ConsultationMode)
                  }
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                >
                  {CONSULTATION_MODES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="p-6 rounded-xl bg-white border border-slate-200 space-y-4">
            <h2 className="text-base font-bold text-slate-950">
              02. Available Advocates & Appointment Slots
            </h2>

            <div className="space-y-3">
              {matchingAdvocates.map((adv) => {
                const isSelected = activeAdvocate?.id === adv.id;
                return (
                  <div
                    key={adv.id}
                    onClick={() => {
                      setSelectedAdvocateId(adv.id);
                      setSelectedSlot(adv.nextSlots[0] || null);
                    }}
                    className={`p-4 rounded-lg border cursor-pointer transition-colors space-y-3 ${
                      isSelected
                        ? 'border-slate-900 bg-slate-50'
                        : 'border-slate-200 bg-white hover:border-slate-400'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-950">{adv.fullName}</p>
                        <p className="text-xs text-slate-600">
                          {adv.stateBarCouncil} · {adv.barCouncilId} · {adv.city}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        Fee: Rs {adv.consultationFeeInr}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {adv.nextSlots.map((slot) => {
                        const slotActive =
                          isSelected &&
                          selectedSlot?.date === slot.date &&
                          selectedSlot?.time === slot.time;
                        return (
                          <button
                            key={`${slot.date}-${slot.time}`}
                            type="button"
                            onClick={(ev) => {
                              ev.stopPropagation();
                              setSelectedAdvocateId(adv.id);
                              setSelectedSlot(slot);
                            }}
                            className={`px-3 py-1.5 rounded-md border text-xs font-medium tabular-nums transition-colors ${
                              slotActive
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-white text-slate-700 border-slate-300 hover:border-slate-500'
                            }`}
                          >
                            {slot.date}, {slot.time}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Booking Summary */}
        <div className="lg:col-span-5">
          <div className="sticky top-24 p-6 rounded-xl bg-white border border-slate-200 space-y-5">
            <h2 className="text-base font-bold text-slate-950">
              03. Confirm Consultation Slot
            </h2>

            {activeAdvocate && (
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2 text-xs">
                <p className="font-bold text-sm text-slate-950">
                  {activeAdvocate.fullName}
                </p>
                <p className="text-slate-600">{activeAdvocate.officeLocation}</p>
                <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-slate-700">
                    <Calendar className="w-3.5 h-3.5" />
                    {(selectedSlot || activeAdvocate.nextSlots[0])?.date}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-slate-700 tabular-nums">
                    <Clock className="w-3.5 h-3.5" />
                    {(selectedSlot || activeAdvocate.nextSlots[0])?.time}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-slate-600">{consultationMode}</span>
                  <span className="font-mono font-bold text-slate-950 tabular-nums">
                    Rs {activeAdvocate.consultationFeeInr}
                  </span>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-800">
                Brief Notes for Advocate (Optional)
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={FIELD_LIMITS.NOTES_MAX}
                placeholder="Key dates, court name, or notice timeline..."
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Professional fees are transparent and strictly compliant with Bar Council of India
                Rules. No referral commissions or fee-sharing arrangements.
              </p>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={booking}
              className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-50"
            >
              {booking
                ? 'Confirming Appointment...'
                : user
                ? 'Confirm Appointment & Generate Reference'
                : 'Sign In & Confirm Appointment'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

export default function ConsultPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 py-12 text-sm text-slate-500">
          Loading consultation slots...
        </div>
      }
    >
      <ConsultBookingInner />
    </Suspense>
  );
}

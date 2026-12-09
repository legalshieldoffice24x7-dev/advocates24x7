'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Scale,
  ShieldCheck,
  Upload,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  X,
  MessageCircle,
} from 'lucide-react';
import { buildWhatsAppDeepLink } from '@/lib/whatsapp-config';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  ADVOCATE_PRACTICE_AREAS,
  ConsultationMode,
  INDIAN_STATES,
  STATE_BAR_COUNCILS,
} from '@/lib/advocates-data';
import { LANGUAGES_SUPPORTED } from '@/lib/legal-data';
import {
  FIELD_LIMITS,
  generateCaseRef,
  isValidIndianMobile,
  sanitizeString,
} from '@/lib/validation';
import { OperationType, db, handleFirestoreError } from '@/lib/firebase';
import { useFirebase } from '@/components/FirebaseProvider';

const CONSULTATION_MODE_OPTIONS: ConsultationMode[] = [
  'Video Consultation',
  'Phone Consultation',
  'Office Visit',
  'In-person Meeting',
];

const ENROLMENT_LANGUAGES = LANGUAGES_SUPPORTED.filter((l) => l !== 'Hinglish');

interface ExistingEnrolment {
  id: string;
  enrolmentRef: string;
  fullName: string;
  barCouncilId: string;
  stateBarCouncil: string;
  status: string;
  verificationNotes: string;
  createdLabel: string;
}

export default function AdvocateEnrollPage() {
  const { user, authReady, signInWithGoogle } = useFirebase();

  const [fullName, setFullName] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const effectiveName = fullName ?? user?.displayName ?? '';
  const effectiveEmail = email ?? user?.email ?? '';

  const [mobile, setMobile] = useState('');
  const [barCouncilId, setBarCouncilId] = useState('');
  const [stateBarCouncil, setStateBarCouncil] = useState<string>(STATE_BAR_COUNCILS[0]);
  const [enrolmentYear, setEnrolmentYear] = useState('2018');

  const [practiceAreas, setPracticeAreas] = useState<string[]>(['Criminal Law']);
  const [languages, setLanguages] = useState<string[]>(['English', 'Hindi']);
  const [courtsOfPractice, setCourtsOfPractice] = useState('');
  const [policeStationAreas, setPoliceStationAreas] = useState('');
  const [stateName, setStateName] = useState<string>(INDIAN_STATES[0]);
  const [district, setDistrict] = useState('');
  const [city, setCity] = useState('');
  const [officeAddress, setOfficeAddress] = useState('');

  const [consultationModes, setConsultationModes] = useState<ConsultationMode[]>([
    'Video Consultation',
    'Phone Consultation',
  ]);
  const [consultationFeeInr, setConsultationFeeInr] = useState('1500');
  const [availableForEmergency24x7, setAvailableForEmergency24x7] = useState(false);
  const [locationConsent, setLocationConsent] = useState(false);
  const [supportingDocuments, setSupportingDocuments] = useState<string[]>([]);
  const [barRulesAccepted, setBarRulesAccepted] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [myEnrolments, setMyEnrolments] = useState<ExistingEnrolment[]>([]);

  const uid = user?.uid;

  useEffect(() => {
    if (!authReady || !uid || !user?.emailVerified) return;
    const q = query(
      collection(db, 'advocateEnrolments'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(10)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMyEnrolments(
          snap.docs.map((d) => {
            const data = d.data();
            const ts = data.createdAt?.toDate ? data.createdAt.toDate() : new Date();
            return {
              id: d.id,
              enrolmentRef: data.enrolmentRef,
              fullName: data.fullName,
              barCouncilId: data.barCouncilId,
              stateBarCouncil: data.stateBarCouncil,
              status: data.status,
              verificationNotes: data.verificationNotes || '',
              createdLabel: ts.toLocaleDateString('en-IN'),
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'advocateEnrolments')
    );
    return () => unsub();
  }, [authReady, uid, user?.emailVerified]);

  const toggleItem = (
    list: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>,
    value: string,
    max: number
  ) => {
    if (list.includes(value)) {
      if (list.length === 1) return; // keep at least 1 selected
      setList(list.filter((item) => item !== value));
    } else if (list.length < max) {
      setList([...list, value]);
    }
  };

  const toggleMode = (mode: ConsultationMode) => {
    if (consultationModes.includes(mode)) {
      if (consultationModes.length === 1) return;
      setConsultationModes(consultationModes.filter((m) => m !== mode));
    } else {
      setConsultationModes([...consultationModes, mode]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const names = files
      .map((f) => sanitizeString(f.name, FIELD_LIMITS.FILE_NAME_MAX))
      .slice(0, FIELD_LIMITS.FILE_LIST_MAX);
    setSupportingDocuments((prev) =>
      Array.from(new Set([...prev, ...names])).slice(0, FIELD_LIMITS.FILE_LIST_MAX)
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (effectiveName.trim().length < 2) {
      setErrorMsg('Please enter your full advocate name.');
      return;
    }
    if (!effectiveEmail.includes('@')) {
      setErrorMsg('Please enter a valid professional email address.');
      return;
    }
    if (!isValidIndianMobile(mobile)) {
      setErrorMsg('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (barCouncilId.trim().length < 3) {
      setErrorMsg('Please enter your State Bar Council Enrolment Number.');
      return;
    }
    const parsedYear = Number.parseInt(enrolmentYear, 10);
    if (Number.isNaN(parsedYear) || parsedYear < 1950 || parsedYear > 2030) {
      setErrorMsg('Please enter a valid Bar Council enrolment year (1950–2030).');
      return;
    }
    if (courtsOfPractice.trim().length < 2) {
      setErrorMsg('Please specify your primary courts of practice.');
      return;
    }
    if (district.trim().length < 2 || city.trim().length < 2) {
      setErrorMsg('Please enter your district and city.');
      return;
    }
    if (officeAddress.trim().length < 5) {
      setErrorMsg('Please enter your chamber or office address.');
      return;
    }
    const parsedFee = Number.parseFloat(consultationFeeInr);
    if (Number.isNaN(parsedFee) || parsedFee < 0 || parsedFee > 100000) {
      setErrorMsg('Please enter a valid consultation fee between Rs 0 and Rs 1,00,000.');
      return;
    }
    if (!barRulesAccepted) {
      setErrorMsg(
        'You must confirm the Bar Council of India Rules and professional conduct declaration.'
      );
      return;
    }

    let activeUser = user;
    if (!activeUser) {
      activeUser = await signInWithGoogle();
    }
    if (!activeUser || !activeUser.emailVerified) {
      setErrorMsg(
        'Please sign in with a verified Google account to submit your Bar Council enrolment application.'
      );
      return;
    }

    setSubmitting(true);
    const enrolmentRef = generateCaseRef('ADV');

    try {
      await setDoc(doc(db, 'advocateEnrolments', enrolmentRef), {
        enrolmentRef,
        userId: activeUser.uid,
        fullName: sanitizeString(effectiveName, FIELD_LIMITS.NAME_MAX),
        email: sanitizeString(effectiveEmail, FIELD_LIMITS.EMAIL_MAX),
        mobile: sanitizeString(mobile, FIELD_LIMITS.PHONE_MAX),
        barCouncilId: sanitizeString(barCouncilId, FIELD_LIMITS.BAR_ID_MAX),
        stateBarCouncil: sanitizeString(stateBarCouncil, FIELD_LIMITS.BAR_COUNCIL_MAX),
        enrolmentYear: parsedYear,
        practiceAreas: practiceAreas.slice(0, 10),
        languages: languages.slice(0, 8),
        courtsOfPractice: sanitizeString(courtsOfPractice, FIELD_LIMITS.COURTS_MAX),
        policeStationAreas: sanitizeString(
          policeStationAreas,
          FIELD_LIMITS.POLICE_AREAS_MAX
        ),
        state: sanitizeString(stateName, FIELD_LIMITS.STATE_MAX),
        district: sanitizeString(district, FIELD_LIMITS.CITY_MAX),
        city: sanitizeString(city, FIELD_LIMITS.CITY_MAX),
        officeAddress: sanitizeString(officeAddress, FIELD_LIMITS.OFFICE_ADDRESS_MAX),
        consultationModes,
        consultationFeeInr: parsedFee,
        availableForEmergency24x7,
        locationConsent,
        supportingDocuments: supportingDocuments.slice(0, FIELD_LIMITS.FILE_LIST_MAX),
        barRulesAccepted: true,
        status: 'PENDING VERIFICATION',
        verificationNotes: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setSubmittedRef(enrolmentRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `advocateEnrolments/${enrolmentRef}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-semibold text-slate-500">
            All-India Advocate Network · Bar Council Credential Verification
          </p>
          <Link
            href="/advocates"
            className="text-xs font-semibold text-slate-900 hover:underline inline-flex items-center gap-1"
          >
            View Advocate Directory
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950">
          Enroll as a Verified Advocate with LEGAL SHIELD
        </h1>
        <p className="text-base text-slate-600 leading-relaxed max-w-3xl">
          Submit your State Bar Council enrolment details, practice areas, courts, and
          consultation availability. All advocate profiles undergo Bar Council verification prior
          to activation in accordance with Bar Council of India Rules.
        </p>
      </div>

      {/* Existing Submissions Tracker for Signed-In Applicant */}
      {myEnrolments.length > 0 && (
        <div className="p-6 rounded-xl bg-white border border-slate-200 space-y-3">
          <h2 className="text-base font-bold text-slate-950">
            Your Enrolment & Verification Applications
          </h2>
          <div className="divide-y divide-slate-100">
            {myEnrolments.map((item) => (
              <div
                key={item.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5">
                  <p className="font-semibold text-slate-900">
                    <span className="font-mono tabular-nums">{item.enrolmentRef}</span> ·{' '}
                    {item.fullName}
                  </p>
                  <p className="text-slate-600">
                    {item.stateBarCouncil} · {item.barCouncilId} · Submitted {item.createdLabel}
                  </p>
                  {item.verificationNotes && (
                    <p className="text-slate-700 pt-0.5">
                      Verification Note: {item.verificationNotes}
                    </p>
                  )}
                </div>
                <span className="font-semibold text-slate-900 shrink-0">{item.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {submittedRef ? (
        <div className="p-8 rounded-xl bg-white border border-slate-200 space-y-5">
          <div className="flex items-center gap-3 text-emerald-800">
            <CheckCircle2 className="w-6 h-6 shrink-0" />
            <h2 className="text-2xl font-bold text-slate-950">
              Advocate Enrolment Application Submitted
            </h2>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Your application has been logged under Reference ID{' '}
            <span className="font-mono font-bold text-slate-950">{submittedRef}</span> with
            status <strong>PENDING VERIFICATION</strong>. Our verification desk reviews Bar
            Council enrolment credentials and Certificate of Practice details before activating
            public directory listing.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/advocates"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg"
            >
              Return to Advocate Network
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href={buildWhatsAppDeepLink('advocate_enrol', {
                caseRef: submittedRef,
                barCouncilId,
                applicantName: effectiveName,
              })}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Connect via WhatsApp"
              title="Connect via WhatsApp"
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
              Submit Another Application
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Section 1: Identity & Bar Council Credentials */}
          <section className="p-6 sm:p-8 rounded-xl bg-white border border-slate-200 space-y-5">
            <div className="space-y-1 pb-4 border-b border-slate-100">
              <span className="font-mono text-xs font-semibold text-slate-500">01</span>
              <h2 className="text-lg font-bold text-slate-950">
                Advocate Identity & Bar Council Credentials
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-800">
                  Full Name (as on Bar Roll) *
                </label>
                <input
                  type="text"
                  required
                  value={effectiveName}
                  onChange={(e) => setFullName(e.target.value)}
                  maxLength={FIELD_LIMITS.NAME_MAX}
                  placeholder="e.g., Adv. Arvind Kumar Menon"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-800">
                  Professional Email *
                </label>
                <input
                  type="email"
                  required
                  value={effectiveEmail}
                  onChange={(e) => setEmail(e.target.value)}
                  maxLength={FIELD_LIMITS.EMAIL_MAX}
                  placeholder="advocate@chambers.in"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-800">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  maxLength={FIELD_LIMITS.PHONE_MAX}
                  placeholder="+91 98XXXXXXXX"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-800">
                  Bar Council Enrolment Number *
                </label>
                <input
                  type="text"
                  required
                  value={barCouncilId}
                  onChange={(e) => setBarCouncilId(e.target.value)}
                  maxLength={FIELD_LIMITS.BAR_ID_MAX}
                  placeholder="e.g., D/2418/2018 or MAH/3891/2015"
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-800">
                  State Bar Council *
                </label>
                <select
                  value={stateBarCouncil}
                  onChange={(e) => setStateBarCouncil(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                >
                  {STATE_BAR_COUNCILS.map((bc) => (
                    <option key={bc} value={bc}>
                      {bc}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-800">
                  Year of Enrolment *
                </label>
                <input
                  type="number"
                  required
                  min={1950}
                  max={2030}
                  value={enrolmentYear}
                  onChange={(e) => setEnrolmentYear(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 tabular-nums"
                />
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <label className="block text-xs font-semibold text-slate-800">
                Supporting Credential Records (Bar Council ID / Certificate of Practice)
              </label>
              <label className="flex items-center justify-center gap-2 px-4 py-3 border border-dashed border-slate-300 rounded-lg bg-slate-50 hover:bg-slate-100 cursor-pointer text-xs font-medium text-slate-700">
                <Upload className="w-4 h-4" />
                <span>Attach Credential Filenames for Verification (PDF / Image)</span>
                <input type="file" multiple onChange={handleFileChange} className="hidden" />
              </label>
              {supportingDocuments.length > 0 && (
                <ul className="flex flex-wrap gap-2 pt-1">
                  {supportingDocuments.map((docName) => (
                    <li
                      key={docName}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-slate-100 text-xs text-slate-800"
                    >
                      <span>{docName}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setSupportingDocuments((prev) =>
                            prev.filter((d) => d !== docName)
                          )
                        }
                        aria-label={`Remove ${docName}`}
                      >
                        <X className="w-3.5 h-3.5 text-slate-500 hover:text-slate-900" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          {/* Section 2: Practice Areas, Courts & Jurisdiction */}
          <section className="p-6 sm:p-8 rounded-xl bg-white border border-slate-200 space-y-5">
            <div className="space-y-1 pb-4 border-b border-slate-100">
              <span className="font-mono text-xs font-semibold text-slate-500">02</span>
              <h2 className="text-lg font-bold text-slate-950">
                Practice Areas, Languages & Court Jurisdiction
              </h2>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-800">
                Practice Areas (Select 1 to 10) *
              </label>
              <div className="flex flex-wrap gap-2">
                {ADVOCATE_PRACTICE_AREAS.map((area) => {
                  const selected = practiceAreas.includes(area);
                  return (
                    <button
                      key={area}
                      type="button"
                      onClick={() => toggleItem(practiceAreas, setPracticeAreas, area, 10)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                        selected
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      {area}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-800">
                Languages Spoken (Select 1 to 8) *
              </label>
              <div className="flex flex-wrap gap-2">
                {ENROLMENT_LANGUAGES.map((lang) => {
                  const selected = languages.includes(lang);
                  return (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => toggleItem(languages, setLanguages, lang, 8)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                        selected
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      {lang}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-800">
                  Courts & Tribunals of Practice *
                </label>
                <input
                  type="text"
                  required
                  value={courtsOfPractice}
                  onChange={(e) => setCourtsOfPractice(e.target.value)}
                  maxLength={FIELD_LIMITS.COURTS_MAX}
                  placeholder="e.g., High Court of Delhi, Patiala House Courts, DRT"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-800">
                  Police Station Areas Covered (Optional)
                </label>
                <input
                  type="text"
                  value={policeStationAreas}
                  onChange={(e) => setPoliceStationAreas(e.target.value)}
                  maxLength={FIELD_LIMITS.POLICE_AREAS_MAX}
                  placeholder="e.g., Connaught Place, Parliament Street, Tilak Marg"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-800">State *</label>
                <select
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-800">
                  District *
                </label>
                <input
                  type="text"
                  required
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  maxLength={FIELD_LIMITS.CITY_MAX}
                  placeholder="e.g., New Delhi / Mumbai City"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-800">City *</label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  maxLength={FIELD_LIMITS.CITY_MAX}
                  placeholder="e.g., New Delhi / Mumbai"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-800">
                Chamber / Office Location *
              </label>
              <input
                type="text"
                required
                value={officeAddress}
                onChange={(e) => setOfficeAddress(e.target.value)}
                maxLength={FIELD_LIMITS.OFFICE_ADDRESS_MAX}
                placeholder="Chamber number, court complex or office building, city"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </section>

          {/* Section 3: Consultation Modes & Availability */}
          <section className="p-6 sm:p-8 rounded-xl bg-white border border-slate-200 space-y-5">
            <div className="space-y-1 pb-4 border-b border-slate-100">
              <span className="font-mono text-xs font-semibold text-slate-500">03</span>
              <h2 className="text-lg font-bold text-slate-950">
                Consultation Modes, Standard Fee & 24×7 Duty Preferences
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-800">
                  Consultation Modes Supported *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {CONSULTATION_MODE_OPTIONS.map((mode) => {
                    const selected = consultationModes.includes(mode);
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => toggleMode(mode)}
                        className={`px-3.5 py-2 rounded-lg border text-xs font-medium text-left transition-colors ${
                          selected
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        {mode}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-800">
                  Standard Consultation Fee (INR) *
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  max={100000}
                  value={consultationFeeInr}
                  onChange={(e) => setConsultationFeeInr(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 tabular-nums"
                />
                <p className="text-xs text-slate-500">
                  No referral commissions or prohibited fee-sharing arrangements apply.
                </p>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <label className="flex items-start gap-3 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={availableForEmergency24x7}
                  onChange={(e) => setAvailableForEmergency24x7(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                />
                <span>
                  <strong className="text-slate-950">
                    Opt-in for 24×7 Emergency & Police Station Legal Assistance Roster
                  </strong>{' '}
                  — Receive urgent callback requests matching my jurisdiction and practice area.
                </span>
              </label>

              <label className="flex items-start gap-3 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={locationConsent}
                  onChange={(e) => setLocationConsent(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                />
                <span>
                  <strong className="text-slate-950">
                    Consent to Service Area & Jurisdiction Display
                  </strong>{' '}
                  — Allow LEGAL SHIELD Operations Control Room to display my city and police station
                  coverage area for urgent client matching.
                </span>
              </label>
            </div>
          </section>

          {/* Section 4: Bar Council Declaration & Submit */}
          <section className="p-6 sm:p-8 rounded-xl bg-white border border-slate-200 space-y-5">
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 flex items-start gap-3 text-xs text-slate-700">
              <ShieldCheck className="w-5 h-5 text-slate-900 shrink-0 mt-0.5" />
              <div className="space-y-2">
                <p className="font-semibold text-slate-950">
                  Bar Council of India Rules & Professional Conduct Declaration
                </p>
                <label className="flex items-start gap-2.5 cursor-pointer leading-relaxed">
                  <input
                    type="checkbox"
                    required
                    checked={barRulesAccepted}
                    onChange={(e) => setBarRulesAccepted(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                  />
                  <span>
                    I declare that I hold an active enrolment with the State Bar Council named
                    above, that all submitted credentials are accurate, and that I will abide by
                    applicable Indian laws and Bar Council of India Rules—without solicitation,
                    prohibited referral commissions, or outcome guarantees.
                  </span>
                </label>
              </div>
            </div>

            {errorMsg && (
              <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-xs text-slate-500">
                Credentials are verified by the Operations team prior to directory activation.
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
              >
                <Scale className="w-4 h-4" />
                {submitting
                  ? 'Submitting Enrolment...'
                  : user
                  ? 'Submit Advocate Enrolment for Verification'
                  : 'Sign In & Submit Advocate Enrolment'}
              </button>
            </div>
          </section>
        </form>
      )}
    </div>
  );
}

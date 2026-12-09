export type AcademyFacultyTier =
  | 'Ex-Judicial Officer'
  | 'Supreme Court Senior Advocate'
  | 'High Court Senior Advocate';

export type AcademySessionFormat =
  | 'Online Live'
  | 'Offline Classroom'
  | 'Hybrid (Online + Offline)';

export type AcademySessionStatus =
  | 'OPEN'
  | 'LIVE NOW'
  | 'FULL'
  | 'COMPLETED'
  | 'CANCELLED';

export type AcademyEnrollmentStatus =
  | 'ENROLLED'
  | 'CONFIRMED'
  | 'ATTENDED'
  | 'CANCELLED';

export interface AcademySessionItem {
  sessionId: string;
  title: string;
  facultyName: string;
  facultyTitle: string;
  facultyTier: AcademyFacultyTier;
  practiceFocus: string;
  format: AcademySessionFormat;
  cityVenue: string;
  scheduledDate: string;
  scheduledTime: string;
  durationMinutes: number;
  seatCapacity: number;
  curriculumNotes: string;
  status: AcademySessionStatus;
}

export const BUILTIN_ACADEMY_SESSION_IDS = [
  'acad_sc_slp_drafting',
  'acad_ex_judge_trial_cross',
  'acad_hc_bail_bnss',
  'acad_ex_judge_judgment_writing',
  'acad_hc_commercial_arbitration',
] as const;

export const ACADEMY_FACULTY_TIERS: AcademyFacultyTier[] = [
  'Ex-Judicial Officer',
  'Supreme Court Senior Advocate',
  'High Court Senior Advocate',
];

export const ACADEMY_FORMATS: AcademySessionFormat[] = [
  'Online Live',
  'Offline Classroom',
  'Hybrid (Online + Offline)',
];

export const DEFAULT_ACADEMY_SESSIONS: AcademySessionItem[] = [
  {
    sessionId: 'acad_sc_slp_drafting',
    title: 'SLP Drafting, Question of Law & Admission Oral Advocacy before Supreme Court',
    facultyName: 'Sr. Adv. Rajeshwar Prasad Sharma',
    facultyTitle: 'Senior Advocate, Supreme Court of India',
    facultyTier: 'Supreme Court Senior Advocate',
    practiceFocus: 'Supreme Court & Constitutional Practice',
    format: 'Hybrid (Online + Offline)',
    cityVenue: 'New Delhi — Tilak Marg Chamber Wing & Encrypted Live Room',
    scheduledDate: 'Every Saturday',
    scheduledTime: '11:00 AM IST',
    durationMinutes: 90,
    seatCapacity: 120,
    curriculumNotes:
      'Practical hands-on clinic covering List of Dates discipline, framing substantial questions of law under Article 136, and 3-minute oral admission submissions.',
    status: 'LIVE NOW',
  },
  {
    sessionId: 'acad_ex_judge_trial_cross',
    title: 'Art of Cross-Examination, BSA 2023 Electronic Evidence & Trial Objections',
    facultyName: 'Justice (Retd.) Arvind Kumar Sinha',
    facultyTitle: 'Former District & Sessions Judge (Ex-Judicial Officer)',
    facultyTier: 'Ex-Judicial Officer',
    practiceFocus: 'Criminal & Civil Trial Advocacy',
    format: 'Offline Classroom',
    cityVenue: 'Lucknow — Gomti Nagar Judicial & Bar Practical Lab',
    scheduledDate: 'This Sunday',
    scheduledTime: '10:30 AM IST',
    durationMinutes: 120,
    seatCapacity: 60,
    curriculumNotes:
      'Live mock witness cross-examination led by a former Sessions Judge covering Section 63 BSA electronic certificates, contradictions, and bench-persuasion etiquette.',
    status: 'OPEN',
  },
  {
    sessionId: 'acad_hc_bail_bnss',
    title: 'BNSS 2023 Bail Arguments, Quashing (Sec. 528 BNSS) & Remand Hearings',
    facultyName: 'Sr. Adv. Meera Krishnan Nair',
    facultyTitle: 'Senior Advocate, High Court of Delhi',
    facultyTier: 'High Court Senior Advocate',
    practiceFocus: 'Criminal Defence & High Court Writs',
    format: 'Online Live',
    cityVenue: 'Pan-India Encrypted Video Moot Studio',
    scheduledDate: 'Wednesday',
    scheduledTime: '06:30 PM IST',
    durationMinutes: 75,
    seatCapacity: 200,
    curriculumNotes:
      'Practical courtroom strategy on BNSS Section 35(3) notices, arguing remand opposition before Magistrates, and structuring High Court quashing petitions.',
    status: 'OPEN',
  },
  {
    sessionId: 'acad_ex_judge_judgment_writing',
    title: 'Bench Perspective: Framing Civil Issues, Injunctions & Decree Execution',
    facultyName: 'Shri (Retd.) Devendra Nath Verma',
    facultyTitle: 'Former Additional Chief Judicial Magistrate (Ex-Judicial Officer)',
    facultyTier: 'Ex-Judicial Officer',
    practiceFocus: 'Civil Trial & Injunction Practice',
    format: 'Online Live',
    cityVenue: 'Pan-India Advocates Interactive Bench Session',
    scheduledDate: 'Friday',
    scheduledTime: '07:00 PM IST',
    durationMinutes: 90,
    seatCapacity: 180,
    curriculumNotes:
      'Learn directly from an ex-Judicial Officer how Trial Judges evaluate Order XXXIX Rules 1 & 2 prima facie tests, plaints, written statements, and execution petitions.',
    status: 'OPEN',
  },
  {
    sessionId: 'acad_hc_commercial_arbitration',
    title: 'Section 9 & 34 Arbitration Advocacy & Commercial Courts Interim Reliefs',
    facultyName: 'Sr. Adv. Nandini Deshmukh',
    facultyTitle: 'Senior Advocate, Bombay High Court',
    facultyTier: 'High Court Senior Advocate',
    practiceFocus: 'Commercial & Arbitration Practice',
    format: 'Offline Classroom',
    cityVenue: 'Mumbai — Fort Chambers Moot & Advocacy Centre',
    scheduledDate: 'Next Saturday',
    scheduledTime: '04:00 PM IST',
    durationMinutes: 120,
    seatCapacity: 50,
    curriculumNotes:
      'In-person practical workshop dissecting urgent ad-interim injunction affidavits, interim custody reliefs, and Section 34 patent illegality thresholds.',
    status: 'OPEN',
  },
];

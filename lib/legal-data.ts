export const EMERGENCY_ISSUE_TYPES = [
  'Police Station Assistance',
  'Arrest or Detention',
  'FIR Related Assistance',
  'Criminal Case Assistance',
  'Bail Assistance',
  'Family Emergency',
  'Property Dispute',
  'Domestic Violence Related Legal Assistance',
  'Accident and Criminal Liability',
  'Court Notice or Summons',
  'Cyber Crime',
  'Other Urgent Legal Issue',
] as const;

export type EmergencyIssueType = (typeof EMERGENCY_ISSUE_TYPES)[number];

export const EMERGENCY_STATUSES = [
  'REQUEST RECEIVED',
  'ADVOCATE SEARCHING',
  'ADVOCATE ASSIGNED',
  'CALLBACK IN PROGRESS',
  'CONSULTATION COMPLETED',
  'CASE REFERRED',
] as const;

export type EmergencyStatus = (typeof EMERGENCY_STATUSES)[number];

export const LANGUAGES_SUPPORTED = [
  'English',
  'Hindi',
  'Hinglish',
  'Marathi',
  'Tamil',
  'Telugu',
  'Kannada',
  'Malayalam',
  'Bengali',
  'Gujarati',
  'Punjabi',
] as const;

export interface ServiceVertical {
  slug: string;
  code: string;
  title: string;
  shortDesc: string;
  overview: string;
  responseScope: string;
  categories: string[];
  typicalDocuments: string[];
  primaryPracticeArea: string;
}

export const SERVICE_VERTICALS: ServiceVertical[] = [
  {
    slug: 'emergency',
    code: '01',
    title: '24×7 Emergency Legal Assistance',
    shortDesc: 'Immediate triage, duty advocate callback coordination, and statutory rights guidance during urgent legal events.',
    overview:
      'Designed for time-critical situations including sudden police calls, arrest alerts, urgent bail assessment, cyber fraud freezing, and domestic safety crises. Every submission receives a unique Case Reference ID and enters our Operations Control Room queue.',
    responseScope: '24×7 intake & duty advocate coordination; not a substitute for 112 police/medical emergency services.',
    categories: [
      'Urgent Police Station & Summons Triage',
      'Arrest & Remand Legal Guidance',
      'Anticipatory & Urgent Bail Assessment',
      'Cyber Financial Fraud & Account Freeze Guidance',
      'Domestic Safety & Protection Orders',
      'Accident & Criminal Liability Consultation',
    ],
    typicalDocuments: ['Notice / Summons Copy', 'FIR or GD Entry Reference', 'Identity Proof of Applicant'],
    primaryPracticeArea: 'Criminal Law',
  },
  {
    slug: 'criminal-police',
    code: '02',
    title: 'Criminal and Police Station Legal Assistance',
    shortDesc: 'Structured legal guidance for FIRs, BNSS notices, arrest rights, police station representations, and criminal defence.',
    overview:
      'Connects individuals and families with criminal defence advocates enrolled with State Bar Councils for matters spanning FIR registration guidance, pre-questioning consultation, remand hearings, bail applications, and High Court/Supreme Court proceedings.',
    responseScope: 'Police station attendance and representation depend on applicable law, advocate availability, jurisdiction, and procedural permissions.',
    categories: [
      'FIR Registration, Copy & Quashing Consultation',
      'Rights of Arrested Persons & Remand Proceedings',
      'Pre-Questioning Consultation & Written Representation',
      'Senior Officer / Magistrate Complaint Drafting',
      'Anticipatory, Regular & Interim Bail',
      'Trial Defence, Criminal Revision & Appeals',
    ],
    typicalDocuments: ['Copy of FIR / Complaint', 'BNSS Section 35(3) / 41A Notice', 'Arrest Memo or Seizure List'],
    primaryPracticeArea: 'Criminal Law',
  },
  {
    slug: 'civil-property',
    code: '03',
    title: 'Civil and Property Legal Services',
    shortDesc: 'Title due diligence, injunctions, recovery suits, RERA complaints, partition suits, and builder-buyer disputes.',
    overview:
      'Comprehensive civil litigation and real-estate advisory across District Courts, High Courts, and RERA authorities. Covers pre-purchase title verification, sale deed vetting, possession protection, and contractual enforcement.',
    responseScope: 'Available via scheduled Video, Phone, and Office consultations with jurisdiction-matched advocates.',
    categories: [
      'Property Title Verification & Sale Deed Review',
      'Injunctions & Possession / Encroachment Suits',
      'Money Recovery & Specific Performance Suits',
      'Partition, Declaration & Land Revenue Matters',
      'RERA Complaints & Builder-Buyer Disputes',
      'Lease Agreements & Registration Guidance',
    ],
    typicalDocuments: ['Sale Deed / Mother Deed', 'Encumbrance Certificate', 'Builder-Buyer Agreement / Allotment Letter'],
    primaryPracticeArea: 'Property Law',
  },
  {
    slug: 'family-personal',
    code: '04',
    title: 'Family and Personal Legal Services',
    shortDesc: 'Dignified counsel for matrimonial matters, child custody, maintenance, domestic violence protection, and succession.',
    overview:
      'Confidential, trauma-informed representation before Family Courts and Magistrate Courts covering mutual consent and contested divorce, maintenance, child custody, guardianship, family settlements, and inheritance.',
    responseScope: 'Confidential consultation environment; emergency domestic safety triage available 24×7.',
    categories: [
      'Mutual Consent & Contested Divorce',
      'Maintenance & Alimony Proceedings',
      'Child Custody & Guardianship',
      'Domestic Violence & Protection Orders',
      'Wills, Probate & Inheritance Settlements',
      'Dowry Harassment Legal Defence & Representation',
    ],
    typicalDocuments: ['Marriage Certificate', 'Address & Income Proof', 'Prior Legal Notices or Mediation Records'],
    primaryPracticeArea: 'Family Law',
  },
  {
    slug: 'corporate-business',
    code: '05',
    title: 'Corporate and Business Legal Services',
    shortDesc: 'Commercial contracts, MSME disputes, SARFAESI/DRT defence, Section 138 NI Act matters, and arbitration.',
    overview:
      'End-to-end commercial and financial dispute support for founders, SMEs, and corporate entities including shareholder agreements, employment contracts, debt recovery tribunals, and commercial arbitration.',
    responseScope: 'Structured retainer and single-matter consultation frameworks compliant with Bar Council rules.',
    categories: [
      'Commercial Contracts, MOUs & Shareholder Agreements',
      'MSME Samadhaan & Business Recovery',
      'Section 138 NI Act Cheque Bounce Matters',
      'SARFAESI, DRT & DRAT Banking Disputes',
      'Commercial Arbitration & Conciliation',
      'Workplace & Labour Compliance Assistance',
    ],
    typicalDocuments: ['Board Resolution / Incorporation Cert', 'Executed Contract or Invoices', 'Statutory Demand / SARFAESI Notice'],
    primaryPracticeArea: 'Corporate Law',
  },
  {
    slug: 'online-consultation-docs',
    code: '06',
    title: 'Online Legal Consultation and Documentation',
    shortDesc: 'Practo-style advocate slot booking and advocate-reviewed drafting of notices, agreements, affidavits, and pleadings.',
    overview:
      'Transparent appointment discovery across Indian cities and languages combined with an 8-stage professional drafting workflow. Every legal document draft is reviewed by an authorized professional or enrolled advocate before delivery.',
    responseScope: 'AI-generated pleadings are never automatically delivered as advocate-approved documents.',
    categories: [
      'Video, Phone & In-Person Advocate Consultations',
      'Legal Notices & Replies to Legal Notices',
      'Affidavits, Wills & Power of Attorney',
      'Rent, Lease, Partnership & Employment Deeds',
      'Consumer Complaints & RTI Applications',
      'Court Applications, Bail & Civil Suit Drafting',
    ],
    typicalDocuments: ['Supporting Fact Summary', 'Identity Verification', 'Prior Correspondence / Contracts'],
    primaryPracticeArea: 'Civil Law',
  },
];

export interface PoliceServiceGroup {
  code: string;
  title: string;
  items: string[];
}

export const POLICE_STATION_SERVICES: PoliceServiceGroup[] = [
  {
    code: 'A',
    title: 'FIR Assistance',
    items: [
      'FIR registration guidance',
      'Understanding FIR contents',
      'FIR copy assistance',
      'FIR-related legal advice',
      'Cognizable and non-cognizable offence information',
      'False or disputed FIR legal assistance',
      'FIR quashing consultation',
      'Police complaint drafting',
    ],
  },
  {
    code: 'B',
    title: 'Arrest and Detention Assistance',
    items: [
      'Arrest-related legal guidance',
      'Rights of arrested persons',
      'Family notification guidance',
      'Advocate consultation',
      'Remand proceedings assistance',
      'Bail consultation',
      'Production before Magistrate',
      'Legal aid information',
      'Assistance regarding unlawful detention',
    ],
  },
  {
    code: 'C',
    title: 'Police Station Representation',
    items: [
      'Advocate consultation before police questioning',
      'Legal assistance during police proceedings, where legally permitted',
      'Complaint submission assistance',
      'Written representation drafting',
      'Investigation-related legal assistance',
      'Assistance in understanding notices',
      'Guidance regarding appearance before investigating officers',
    ],
  },
  {
    code: 'D',
    title: 'Complaint and Counter-Complaint',
    items: [
      'Police complaint drafting',
      'Senior police officer representation',
      'SP/DCP/Commissioner representation',
      'Magistrate complaint assistance',
      'Complaint against alleged police misconduct',
      'Documentation and evidence organization',
    ],
  },
  {
    code: 'E',
    title: 'Criminal Defence',
    items: [
      'Criminal case consultation',
      'Anticipatory bail',
      'Regular bail',
      'Interim bail',
      'Bail cancellation proceedings',
      'Criminal revision',
      'Criminal appeal',
      'Trial representation',
      'High Court proceedings',
      'Supreme Court proceedings through appropriately qualified and engaged advocates',
    ],
  },
  {
    code: 'F',
    title: 'Women and Family Safety Legal Assistance',
    items: [
      'Domestic violence legal assistance',
      'Dowry harassment matters',
      'Stalking and harassment complaints',
      'Women safety-related legal guidance',
      'Maintenance and protection proceedings',
      'Child safety legal assistance',
    ],
  },
];

export interface LegalServiceDirectoryCategory {
  code: string;
  name: string;
  practiceArea: string;
  services: string[];
}

export const LEGAL_SERVICES_DIRECTORY: LegalServiceDirectoryCategory[] = [
  {
    code: 'A',
    name: 'Criminal Law',
    practiceArea: 'Criminal Law',
    services: [
      'FIR assistance',
      'Criminal complaint',
      'Bail',
      'Anticipatory bail',
      'Criminal defence',
      'Police investigation assistance',
      'Cheque bounce criminal proceedings',
      'Criminal intimidation matters',
      'Fraud and cheating matters',
      'Assault-related matters',
      'Cybercrime matters',
      'Criminal appeal',
      'Criminal revision',
      'Trial representation',
    ],
  },
  {
    code: 'B',
    name: 'Civil Law',
    practiceArea: 'Civil Law',
    services: [
      'Civil suits',
      'Recovery suits',
      'Injunctions',
      'Specific performance',
      'Property disputes',
      'Partition matters',
      'Contract disputes',
      'Declaration suits',
      'Money recovery',
      'Execution proceedings',
    ],
  },
  {
    code: 'C',
    name: 'Family Law',
    practiceArea: 'Family Law',
    services: [
      'Divorce',
      'Mutual consent divorce',
      'Maintenance',
      'Child custody',
      'Domestic violence',
      'Dowry-related matters',
      'Matrimonial disputes',
      'Family settlements',
      'Guardianship',
      'Inheritance',
    ],
  },
  {
    code: 'D',
    name: 'Property Law',
    practiceArea: 'Property Law',
    services: [
      'Title verification',
      'Sale deed review',
      'Property documentation',
      'Property disputes',
      'Possession disputes',
      'Encroachment',
      'Land revenue matters',
      'Lease agreements',
      'Builder-buyer disputes',
      'RERA complaints',
      'Property registration guidance',
    ],
  },
  {
    code: 'E',
    name: 'Banking and Financial Law',
    practiceArea: 'Banking Law',
    services: [
      'Cheque bounce under Section 138 NI Act',
      'Loan recovery disputes',
      'SARFAESI',
      'DRT',
      'DRAT',
      'Bank and NBFC matters',
      'Debt recovery',
      'Arbitration',
      'Loan settlement documentation',
      'Guarantor disputes',
    ],
  },
  {
    code: 'F',
    name: 'Corporate and Business Law',
    practiceArea: 'Corporate Law',
    services: [
      'Company agreements',
      'Partnership disputes',
      'Shareholder disputes',
      'Commercial contracts',
      'MSME disputes',
      'Arbitration',
      'Business recovery',
      'Corporate legal documentation',
      'Compliance assistance',
    ],
  },
  {
    code: 'G',
    name: 'Consumer and Service Law',
    practiceArea: 'Consumer Law',
    services: [
      'Consumer complaints',
      'Deficiency in service',
      'Insurance disputes',
      'Medical negligence legal assistance',
      'E-commerce disputes',
      'Refund disputes',
      'Consumer commission proceedings',
    ],
  },
  {
    code: 'H',
    name: 'Labour and Employment Law',
    practiceArea: 'Labour Law',
    services: [
      'Salary disputes',
      'Termination disputes',
      'Labour complaints',
      'Employment agreements',
      'PF/ESI-related legal assistance',
      'Workplace harassment matters',
      'Industrial disputes',
    ],
  },
  {
    code: 'I',
    name: 'Cyber Law',
    practiceArea: 'Cyber Law',
    services: [
      'Online financial fraud',
      'Social media harassment',
      'Identity theft',
      'Online blackmail',
      'Cyberstalking',
      'Data privacy disputes',
      'Digital evidence guidance',
      'Cyber complaint assistance',
    ],
  },
  {
    code: 'J',
    name: 'Other Legal Services',
    practiceArea: 'Civil Law',
    services: [
      'Legal notices',
      'Affidavits',
      'Agreements',
      'Wills',
      'Power of Attorney',
      'Documentation',
      'Notarization coordination through authorized professionals',
      'Registration guidance',
      'RTI assistance',
      'Consumer representations',
      'Government department representations',
    ],
  },
];

export const DOCUMENT_TYPES = [
  'Legal Notice',
  'Reply to Legal Notice',
  'Police Complaint',
  'FIR-related Representation',
  'Affidavit',
  'Agreement',
  'Sale Deed',
  'Rent Agreement',
  'Lease Agreement',
  'Partnership Deed',
  'Memorandum of Understanding',
  'Employment Agreement',
  'Recovery Notice',
  'Settlement Agreement',
  'Family Settlement',
  'Consumer Complaint',
  'Court Applications',
  'Bail Application',
  'Written Statement',
  'Civil Suit Drafting',
  'Legal Representation',
  'Corporate Documentation',
] as const;

export const DOCUMENTATION_WORKFLOW_STEPS = [
  { step: '01', title: 'Select Document Type', detail: 'Choose from 22 notices, deeds, pleadings, and agreements.' },
  { step: '02', title: 'Submit Relevant Details', detail: 'Provide party particulars, dates, and factual summary.' },
  { step: '03', title: 'Upload Supporting Records', detail: 'Attach reference document filenames securely for review.' },
  { step: '04', title: 'Authorized Review', detail: 'An authorized professional evaluates scope and jurisdiction.' },
  { step: '05', title: 'Clarification Stage', detail: 'Additional facts or statutory documents are requested if needed.' },
  { step: '06', title: 'Structured Drafting', detail: 'Tailored legal draft prepared in accordance with current statutes.' },
  { step: '07', title: 'Advocate Approval', detail: 'Enrolled advocate reviews and approves where legally required.' },
  { step: '08', title: 'Secure Delivery', detail: 'Final verified document is delivered inside your Client Case Portal.' },
] as const;

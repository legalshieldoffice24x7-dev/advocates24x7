export interface KnowledgeTopic {
  id: string;
  category: string;
  title: string;
  legislationStatus: 'Current Law' | 'Current + Legacy Reference' | 'Amended Legislation';
  effectiveDate: string;
  simpleExplanation: string;
  applicableLaw: string;
  relevantSections: string[];
  procedure: string[];
  importantDocuments: string[];
  jurisdiction: string;
  officialSourceLabel: string;
  officialSourceUrl: string;
  faqs: { q: string; a: string }[];
  lastReviewedDate: string;
}

export const KNOWLEDGE_TOPICS: KnowledgeTopic[] = [
  {
    id: 'bns-ipc-legacy',
    category: 'Indian Penal Code legacy information and BNS',
    title: 'Bharatiya Nyaya Sanhita, 2023 (BNS) & Legacy IPC, 1860',
    legislationStatus: 'Current + Legacy Reference',
    effectiveDate: '1 July 2024 (BNS replaced IPC prospectively)',
    simpleExplanation:
      'The Bharatiya Nyaya Sanhita, 2023 (BNS) is India’s substantive criminal code defining offences and punishments for incidents occurring on or after 1 July 2024. The repealed Indian Penal Code, 1860 (IPC) continues to apply to offences committed prior to 1 July 2024 and pending trials under saving clauses.',
    applicableLaw: 'Bharatiya Nyaya Sanhita, 2023 (Act No. 45 of 2023); Legacy: Indian Penal Code, 1860 (repealed prospectively)',
    relevantSections: [
      'BNS Sec. 103 (Murder; legacy IPC Sec. 302)',
      'BNS Sec. 115 (Voluntarily causing hurt; legacy IPC Sec. 323)',
      'BNS Sec. 318 (Cheating; legacy IPC Sec. 420)',
      'BNS Sec. 351 (Criminal intimidation; legacy IPC Sec. 506)',
      'BNS Sec. 358 (Repeal & savings of IPC)',
    ],
    procedure: [
      'Verify the date of the alleged offence to determine whether BNS or legacy IPC applies.',
      'Check whether the offence is cognizable or non-cognizable and bailable or non-bailable under BNSS Schedule I.',
      'Obtain the certified FIR or complaint copy to inspect exact invoked sections.',
    ],
    importantDocuments: ['FIR Copy / GD Entry', 'Date-stamped Incident Record', 'Identity & Address Proof'],
    jurisdiction: 'Judicial Magistrate First Class / Court of Session based on offence schedule',
    officialSourceLabel: 'India Code — Bharatiya Nyaya Sanhita, 2023',
    officialSourceUrl: 'https://www.indiacode.nic.in/',
    faqs: [
      {
        q: 'Does BNS apply to an FIR registered after July 2024 for an older incident?',
        a: 'Substantive liability follows the law in force on the date of commission of the offence (Article 20(1), Constitution of India), while procedural stages are governed by saving provisions under BNSS Sec. 531.',
      },
    ],
    lastReviewedDate: 'November 2026',
  },
  {
    id: 'bnss',
    category: 'BNSS',
    title: 'Bharatiya Nagarik Suraksha Sanhita, 2023 (BNSS) & Legacy CrPC',
    legislationStatus: 'Current + Legacy Reference',
    effectiveDate: '1 July 2024 (replaced CrPC, 1973)',
    simpleExplanation:
      'BNSS governs criminal procedure in India—covering Zero FIR, e-FIR, police arrest safeguards, notice for appearance, remand, bail, charge-sheets, and timelines for investigation and trials.',
    applicableLaw: 'Bharatiya Nagarik Suraksha Sanhita, 2023 (Act No. 46 of 2023)',
    relevantSections: [
      'Sec. 35(3) BNSS (Notice of appearance before police; legacy Sec. 41A CrPC)',
      'Sec. 38 BNSS (Right of arrested person to meet an advocate during interrogation)',
      'Sec. 47 & 48 BNSS (Communication of grounds of arrest & family intimation)',
      'Sec. 173 BNSS (Information in cognizable cases / Zero FIR & e-FIR)',
      'Sec. 480 & 482 BNSS (Regular & Anticipatory Bail)',
    ],
    procedure: [
      'Confirm receipt of written notice under Sec. 35(3) BNSS before appearing at a police station.',
      'Exercise right to inform a family member/friend upon arrest and consult an advocate.',
      'Ensure production before a Magistrate within 24 hours of arrest excluding travel time.',
    ],
    importantDocuments: ['Notice u/s 35(3) BNSS', 'Arrest Memo / Inspection Memo', 'Bail Bond & Surety Documents'],
    jurisdiction: 'Executive / Judicial Magistrate, Sessions Court, High Court',
    officialSourceLabel: 'India Code — BNSS, 2023',
    officialSourceUrl: 'https://www.indiacode.nic.in/',
    faqs: [
      {
        q: 'Can an FIR be lodged outside the police station where the incident occurred?',
        a: 'Yes. Under Sec. 173(1) BNSS, Zero FIR can be registered at any police station irrespective of territorial jurisdiction and transferred thereafter.',
      },
    ],
    lastReviewedDate: 'November 2026',
  },
  {
    id: 'bsa',
    category: 'Bharatiya Sakshya Adhiniyam',
    title: 'Bharatiya Sakshya Adhiniyam, 2023 (BSA) & Digital Evidence',
    legislationStatus: 'Current + Legacy Reference',
    effectiveDate: '1 July 2024 (replaced Indian Evidence Act, 1872)',
    simpleExplanation:
      'BSA regulates admissibility of oral, documentary, and electronic/digital evidence in Indian courts, placing electronic records on par with primary documentary evidence when accompanied by statutory certification.',
    applicableLaw: 'Bharatiya Sakshya Adhiniyam, 2023 (Act No. 47 of 2023)',
    relevantSections: [
      'Sec. 57 BSA (Primary evidence including electronic records stored sequentially)',
      'Sec. 61 & 63 BSA (Admissibility & certification of electronic records; legacy Sec. 65B IEA)',
      'Sec. 23 BSA (Confession to police officer not to be proved)',
    ],
    procedure: [
      'Preserve original digital devices, metadata, call logs, and bank transaction alerts unaltered.',
      'Prepare a valid Sec. 63 BSA certificate (signed by custodian and technical expert where required) before filing digital exhibits.',
    ],
    importantDocuments: ['Original Device / Hash Record', 'Sec. 63 BSA Certificate', 'Certified Bank / Telecom Statements'],
    jurisdiction: 'All Civil and Criminal Courts across India',
    officialSourceLabel: 'India Code — BSA, 2023',
    officialSourceUrl: 'https://www.indiacode.nic.in/',
    faqs: [
      {
        q: 'Are WhatsApp screenshots or CCTV clips admissible without certification?',
        a: 'Secondary electronic outputs generally require a compliant certificate under Sec. 63 BSA along with preservation of the original source.',
      },
    ],
    lastReviewedDate: 'November 2026',
  },
  {
    id: 'constitution',
    category: 'Constitution of India',
    title: 'Fundamental Rights & Constitutional Remedies (Writs)',
    legislationStatus: 'Current Law',
    effectiveDate: '26 January 1950 (with subsequent Constitutional Amendments)',
    simpleExplanation:
      'Guarantees equality (Art. 14), protection of life and personal liberty (Art. 21), safeguards against arbitrary arrest and detention (Art. 22), and writ remedies before High Courts (Art. 226) and Supreme Court (Art. 32).',
    applicableLaw: 'Constitution of India',
    relevantSections: [
      'Article 20 (Protection against ex-post facto laws & self-incrimination)',
      'Article 21 (Protection of life and personal liberty)',
      'Article 22 (Rights upon arrest: grounds, counsel, 24-hour Magistrate production)',
      'Article 32 & Article 226 (Habeas Corpus, Mandamus, Certiorari, Prohibition, Quo Warranto)',
    ],
    procedure: [
      'Document illegal detention or administrative violation with dates and representations.',
      'Approach the jurisdictional High Court under Article 226 (e.g., Habeas Corpus for unlawful detention).',
    ],
    importantDocuments: ['Detention / Impugned Order', 'Written Representations', 'Supporting Affidavits'],
    jurisdiction: 'High Courts (Art. 226) & Supreme Court of India (Art. 32)',
    officialSourceLabel: 'Legislative Department — Constitution of India',
    officialSourceUrl: 'https://legislative.gov.in/constitution-of-india/',
    faqs: [
      {
        q: 'What writ applies in a case of alleged unlawful detention?',
        a: 'A writ of Habeas Corpus before the jurisdictional High Court under Article 226 or Supreme Court under Article 32.',
      },
    ],
    lastReviewedDate: 'November 2026',
  },
  {
    id: 'cpc',
    category: 'Civil Procedure Code',
    title: 'Code of Civil Procedure, 1908 (CPC)',
    legislationStatus: 'Amended Legislation',
    effectiveDate: '1 January 1909 (Commercial Courts Act amendments apply to commercial suits)',
    simpleExplanation:
      'Establishes rules for filing civil suits, territorial & pecuniary jurisdiction, summons, written statements, temporary injunctions, execution of decrees, and civil appeals.',
    applicableLaw: 'Code of Civil Procedure, 1908',
    relevantSections: [
      'Sec. 9 & Sec. 15–20 (Civil court jurisdiction & place of suing)',
      'Order VII Rule 11 (Rejection of plaint)',
      'Order XXXIX Rules 1 & 2 (Temporary injunctions)',
      'Sec. 80 (Notice prior to suit against Government)',
    ],
    procedure: [
      'Send statutory pre-suit notice where mandated (e.g., Sec. 80 CPC).',
      'File plaint with court fee, list of documents, and interim injunction application if urgent.',
    ],
    importantDocuments: ['Plaint & Verification Affidavit', 'Title / Contract Records', 'Court Fee Receipt'],
    jurisdiction: 'Civil Judge (Junior/Senior Division), District Judge, Commercial Courts, High Courts',
    officialSourceLabel: 'India Code — CPC, 1908',
    officialSourceUrl: 'https://www.indiacode.nic.in/',
    faqs: [
      {
        q: 'How long does a defendant have to file a Written Statement?',
        a: 'Ordinarily 30 days from service of summons, extendable up to 90 days (120 days maximum mandatory limit in Commercial Suits).',
      },
    ],
    lastReviewedDate: 'November 2026',
  },
  {
    id: 'criminal-trial',
    category: 'Criminal Procedure and Trial',
    title: 'Stages of Criminal Investigation, Bail & Trial',
    legislationStatus: 'Current Law',
    effectiveDate: '1 July 2024 (BNSS timelines active)',
    simpleExplanation:
      'Outlines the lifecycle from FIR/Complaint, police investigation, final report/charge-sheet, framing of charges, prosecution & defence evidence, arguments, judgment, to appeal/revision.',
    applicableLaw: 'BNSS, 2023 (legacy CrPC, 1973 for pre-July 2024 matters)',
    relevantSections: ['Sec. 187 BNSS (Remand & Default Bail timelines)', 'Sec. 193 BNSS (Police Report / Charge-sheet)', 'Sec. 251–262 BNSS (Charge & Trial)'],
    procedure: [
      'Track 60/90-day charge-sheet statutory period for default bail eligibility.',
      'Apply for certified copies of charge-sheet and relied-upon statements under Sec. 230 BNSS.',
    ],
    importantDocuments: ['Certified Charge-Sheet', 'Order Sheets', 'Previous Bail Orders'],
    jurisdiction: 'Magistrate Courts & Sessions Courts',
    officialSourceLabel: 'eCourts Services — District Courts India',
    officialSourceUrl: 'https://services.ecourts.gov.in/',
    faqs: [
      {
        q: 'When is an accused entitled to default bail?',
        a: 'If the police fail to file the charge-sheet within 60 or 90 days (depending on offence severity) while the accused is in custody.',
      },
    ],
    lastReviewedDate: 'November 2026',
  },
  {
    id: 'contract-act',
    category: 'Indian Contract Act',
    title: 'Indian Contract Act, 1872',
    legislationStatus: 'Current Law',
    effectiveDate: '1 September 1872',
    simpleExplanation:
      'Governs valid agreements, free consent, breach of contract, liquidated damages, indemnity, guarantee, bailment, and agency in personal and commercial transactions.',
    applicableLaw: 'Indian Contract Act, 1872',
    relevantSections: ['Sec. 10 (Essential elements of valid contract)', 'Sec. 27 (Restraint of trade)', 'Sec. 73 & 74 (Compensation for breach)'],
    procedure: [
      'Review dispute resolution, notice, and jurisdiction clauses inside the executed agreement.',
      'Issue a formal Legal Notice calling upon performance or damages prior to filing suit/arbitration.',
    ],
    importantDocuments: ['Signed Agreement / MOU', 'Payment Ledger / Invoices', 'Email & Notice Trail'],
    jurisdiction: 'Civil Court / Commercial Court / Arbitral Tribunal',
    officialSourceLabel: 'India Code — Indian Contract Act, 1872',
    officialSourceUrl: 'https://www.indiacode.nic.in/',
    faqs: [
      {
        q: 'Are digitally signed or click-wrap contracts valid in India?',
        a: 'Yes, electronic contracts satisfying Sec. 10 of the Contract Act and Sec. 10A of the IT Act, 2000 are legally enforceable.',
      },
    ],
    lastReviewedDate: 'November 2026',
  },
  {
    id: 'ni-act',
    category: 'Negotiable Instruments Act',
    title: 'Section 138 Cheque Bounce & Recovery Proceedings',
    legislationStatus: 'Amended Legislation',
    effectiveDate: 'Amended 2018 (Interim Compensation Sec. 143A)',
    simpleExplanation:
      'Provides criminal and compensatory remedy when a cheque issued towards a legally enforceable debt is dishonoured for insufficient funds or account closure.',
    applicableLaw: 'Negotiable Instruments Act, 1881 (Chapter XVII)',
    relevantSections: ['Sec. 138 (Dishonour of cheque)', 'Sec. 142 (Cognizance & limitation)', 'Sec. 143A (Interim compensation up to 20%)'],
    procedure: [
      'Present cheque within 3 months of date on cheque.',
      'Send statutory Legal Demand Notice within 30 days of receiving Bank Return Memo.',
      'Allow 15 days from delivery of notice for drawer to pay; file complaint within 30 days thereafter.',
    ],
    importantDocuments: ['Original Dishonoured Cheque', 'Bank Return Memo', 'Statutory Notice & Postal Tracking'],
    jurisdiction: 'Judicial Magistrate First Class / Metropolitan Magistrate where payee maintains bank account',
    officialSourceLabel: 'India Code — Negotiable Instruments Act, 1881',
    officialSourceUrl: 'https://www.indiacode.nic.in/',
    faqs: [
      {
        q: 'What if the 30-day notice window is missed?',
        a: 'Sec. 138 criminal maintainability requires strict adherence to the 30-day notice window; however, civil money recovery suit remains available within 3 years.',
      },
    ],
    lastReviewedDate: 'November 2026',
  },
  {
    id: 'tpa',
    category: 'Transfer of Property Act',
    title: 'Transfer of Property Act, 1882',
    legislationStatus: 'Current Law',
    effectiveDate: '1 July 1882',
    simpleExplanation:
      'Regulates sale, mortgage, lease, exchange, gift, and actionable claims relating to immovable property in India.',
    applicableLaw: 'Transfer of Property Act, 1882',
    relevantSections: ['Sec. 54 (Sale of immovable property)', 'Sec. 58 (Mortgages)', 'Sec. 105–107 (Leases & termination)'],
    procedure: [
      'Conduct 30-year chain of title and encumbrance verification before executing a sale deed.',
      'Ensure leases exceeding 1 year are executed via registered instrument.',
    ],
    importantDocuments: ['Chain of Title Deeds', 'Encumbrance Certificate', 'Mutation / Property Tax Records'],
    jurisdiction: 'Civil Courts where the immovable property is situated',
    officialSourceLabel: 'India Code — Transfer of Property Act, 1882',
    officialSourceUrl: 'https://www.indiacode.nic.in/',
    faqs: [
      {
        q: 'Does an Agreement to Sell transfer ownership?',
        a: 'No. Under Sec. 54, an Agreement to Sell creates only a right to seek specific performance; ownership passes only via a registered Sale Deed.',
      },
    ],
    lastReviewedDate: 'November 2026',
  },
  {
    id: 'registration-act',
    category: 'Registration Act',
    title: 'Registration Act, 1908',
    legislationStatus: 'Current Law',
    effectiveDate: '1 January 1909',
    simpleExplanation:
      'Specifies documents whose registration before the Sub-Registrar is compulsory (sale deeds, gift deeds of immovable property, leases over 1 year) and consequences of non-registration.',
    applicableLaw: 'Registration Act, 1908',
    relevantSections: ['Sec. 17 (Compulsorily registrable documents)', 'Sec. 23 (Time for presenting—4 months)', 'Sec. 49 (Effect of non-registration)'],
    procedure: [
      'Pay applicable State stamp duty and registration fee.',
      'Present executed instrument before Sub-Registrar within 4 months with witnesses and biometric verification.',
    ],
    importantDocuments: ['Draft Deed on Stamp Paper', 'PAN & Aadhaar of Parties & Witnesses', 'Stamp Duty Challan'],
    jurisdiction: 'Office of Sub-Registrar of Assurances / Civil Courts',
    officialSourceLabel: 'India Code — Registration Act, 1908',
    officialSourceUrl: 'https://www.indiacode.nic.in/',
    faqs: [
      {
        q: 'Is registration of a Will mandatory?',
        a: 'No, registration of a Will is optional under Sec. 18, though registration adds evidentiary credibility.',
      },
    ],
    lastReviewedDate: 'November 2026',
  },
  {
    id: 'rera',
    category: 'RERA',
    title: 'Real Estate (Regulation and Development) Act, 2016 (RERA)',
    legislationStatus: 'Current Law',
    effectiveDate: '1 May 2017 (all provisions notified)',
    simpleExplanation:
      'Protects homebuyers against project delays, structural defects, and unilateral changes by requiring project registration and empowering State RERA Authorities to award refunds, interest, and possession.',
    applicableLaw: 'Real Estate (Regulation and Development) Act, 2016',
    relevantSections: ['Sec. 11 (Functions & duties of promoter)', 'Sec. 14 (Defect liability—5 years)', 'Sec. 18 (Return of amount & compensation for delay)', 'Sec. 31 (Filing complaints)'],
    procedure: [
      'Verify project RERA registration number on the respective State RERA portal.',
      'File Form M/N complaint online with payment receipts and Builder-Buyer Agreement.',
    ],
    importantDocuments: ['Builder-Buyer Agreement', 'Payment Receipts & Ledger', 'Allotment Letter & Demand Letters'],
    jurisdiction: 'State RERA Authority / Adjudicating Officer / REAT',
    officialSourceLabel: 'Ministry of Housing & Urban Affairs — RERA',
    officialSourceUrl: 'https://mohua.gov.in/',
    faqs: [
      {
        q: 'Can a buyer claim interest for delayed possession without cancelling the flat?',
        a: 'Yes, under Sec. 18(1) proviso, a buyer opting to stay in the project can claim prescribed interest for every month of delay.',
      },
    ],
    lastReviewedDate: 'November 2026',
  },
  {
    id: 'consumer-act',
    category: 'Consumer Protection Act',
    title: 'Consumer Protection Act, 2019',
    legislationStatus: 'Current Law',
    effectiveDate: '20 July 2020 (replaced 1986 Act)',
    simpleExplanation:
      'Provides accessible redressal for defective goods, deficiency in service (banking, insurance, e-commerce, medical, housing), unfair trade practices, and product liability.',
    applicableLaw: 'Consumer Protection Act, 2019 (replaced 1986 Act)',
    relevantSections: ['Sec. 2(7) (Definition of Consumer)', 'Sec. 34, 47, 58 (Pecuniary Jurisdiction)', 'Sec. 35 (Filing complaint electronically via E-Daakhil)'],
    procedure: [
      'Send written grievance / legal notice to service provider with proof of payment.',
      'File complaint within 2 years of cause of action before District/State/National Commission based on value paid.',
    ],
    importantDocuments: ['Tax Invoice / Policy Document', 'Written Grievance & Replies', 'Evidence of Deficiency / Loss'],
    jurisdiction: 'District Commission (up to Rs 50 lakh), State Commission (Rs 50L–2 Cr), NCDRC (> Rs 2 Cr)',
    officialSourceLabel: 'Department of Consumer Affairs — E-Daakhil',
    officialSourceUrl: 'https://edaakhil.nic.in/',
    faqs: [
      {
        q: 'Can a consumer file a complaint in the city where they reside?',
        a: 'Yes, under the 2019 Act, complaints can be filed where the complainant resides or personally works for gain.',
      },
    ],
    lastReviewedDate: 'November 2026',
  },
  {
    id: 'pwdva',
    category: 'Domestic Violence Act',
    title: 'Protection of Women from Domestic Violence Act, 2005 (PWDVA)',
    legislationStatus: 'Current Law',
    effectiveDate: '26 October 2006',
    simpleExplanation:
      'Civil remedy protecting women from physical, verbal, emotional, sexual, and economic abuse within a domestic relationship, providing protection orders, residence orders, and monetary relief.',
    applicableLaw: 'Protection of Women from Domestic Violence Act, 2005',
    relevantSections: ['Sec. 12 (Application to Magistrate)', 'Sec. 17 (Right to reside in shared household)', 'Sec. 18–22 (Protection, Residence, Monetary & Custody Orders)'],
    procedure: [
      'Approach a Protection Officer, Service Provider, Police Station, or file directly before the Judicial Magistrate.',
      'Seek immediate ex-parte interim protection/residence relief under Sec. 23 where urgent.',
    ],
    importantDocuments: ['Domestic Incident Report (DIR)', 'Marriage / Shared Household Proof', 'Medical / Police Records if any'],
    jurisdiction: 'Court of Judicial Magistrate First Class / Metropolitan Magistrate',
    officialSourceLabel: 'Ministry of Women & Child Development',
    officialSourceUrl: 'https://wcd.nic.in/',
    faqs: [
      {
        q: 'Is PWDVA a criminal or civil proceeding?',
        a: 'Proceedings under PWDVA are primarily civil in nature; breach of a Protection Order under Sec. 31 constitutes a cognizable criminal offence.',
      },
    ],
    lastReviewedDate: 'November 2026',
  },
  {
    id: 'hma',
    category: 'Hindu Marriage Act',
    title: 'Hindu Marriage Act, 1955',
    legislationStatus: 'Amended Legislation',
    effectiveDate: '18 May 1955',
    simpleExplanation:
      'Regulates marriage registration, judicial separation, restitution of conjugal rights, contested & mutual consent divorce, interim maintenance, and child custody for Hindus, Buddhists, Jains, and Sikhs.',
    applicableLaw: 'Hindu Marriage Act, 1955',
    relevantSections: ['Sec. 13 (Contested Divorce grounds)', 'Sec. 13B (Divorce by mutual consent)', 'Sec. 24 & 25 (Maintenance pendente lite & permanent alimony)', 'Sec. 26 (Custody of children)'],
    procedure: [
      'For mutual consent divorce (Sec. 13B), file First Motion petition jointly after 1 year of separation.',
      'Seek waiver of 6-month cooling-off period in appropriate settled cases per Supreme Court guidelines.',
    ],
    importantDocuments: ['Marriage Card & Photographs', 'Marriage Registration Certificate', 'Income & Asset Affidavit (Rajnesh v. Neha format)'],
    jurisdiction: 'Family Court / District Court',
    officialSourceLabel: 'India Code — Hindu Marriage Act, 1955',
    officialSourceUrl: 'https://www.indiacode.nic.in/',
    faqs: [
      {
        q: 'Is the 6-month cooling-off period under Sec. 13B(2) mandatory?',
        a: 'The Supreme Court (Amardeep Singh v. Harveen Kaur) held it is directory and can be waived if settlement is complete and reconciliation efforts have failed.',
      },
    ],
    lastReviewedDate: 'November 2026',
  },
  {
    id: 'sma',
    category: 'Special Marriage Act',
    title: 'Special Marriage Act, 1954',
    legislationStatus: 'Current Law',
    effectiveDate: '1 January 1955',
    simpleExplanation:
      'Provides a secular civil framework for marriage solemnization and registration across religions/nationalities, along with corresponding divorce, maintenance, and succession remedies.',
    applicableLaw: 'Special Marriage Act, 1954',
    relevantSections: ['Sec. 4–13 (Notice & Solemnization)', 'Sec. 15 (Registration of marriages celebrated in other forms)', 'Sec. 27–28 (Divorce & Mutual Consent)'],
    procedure: [
      'Submit Notice of Intended Marriage before the Marriage Officer where either party resided for 30 days.',
      'Solemnize marriage before Marriage Officer and 3 witnesses after statutory 30-day period.',
    ],
    importantDocuments: ['Age & Residence Proof of Both Parties', 'Affidavit of Marital Status', '3 Witness IDs'],
    jurisdiction: 'Marriage Officer (SDM/District) & Family Court',
    officialSourceLabel: 'India Code — Special Marriage Act, 1954',
    officialSourceUrl: 'https://www.indiacode.nic.in/',
    faqs: [
      {
        q: 'Can already-married couples register under the Special Marriage Act?',
        a: 'Yes, under Sec. 15, provided statutory eligibility conditions are satisfied.',
      },
    ],
    lastReviewedDate: 'November 2026',
  },
  {
    id: 'arbitration',
    category: 'Arbitration and Conciliation Act',
    title: 'Arbitration and Conciliation Act, 1996',
    legislationStatus: 'Amended Legislation',
    effectiveDate: '22 August 1996 (Amended 2015, 2019, 2021)',
    simpleExplanation:
      'Governs private dispute resolution through arbitration clauses, interim court protection (Sec. 9), court appointment of arbitrators (Sec. 11), arbitral awards, and setting-aside challenges (Sec. 34).',
    applicableLaw: 'Arbitration and Conciliation Act, 1996',
    relevantSections: ['Sec. 9 (Interim relief by Court)', 'Sec. 11 (Appointment of Arbitrator)', 'Sec. 29A (12-month award timeline)', 'Sec. 34 (Challenge within 3 months)'],
    procedure: [
      'Invoke arbitration by serving a formal Sec. 21 Notice of Arbitration.',
      'Seek urgent interim protection under Sec. 9 if assets are at risk before tribunal constitution.',
    ],
    importantDocuments: ['Contract containing Arbitration Clause', 'Sec. 21 Invocation Notice', 'Statement of Claim & Exhibits'],
    jurisdiction: 'Commercial Court / High Court (Sec. 11 & Sec. 34) / Arbitral Tribunal',
    officialSourceLabel: 'India Code — Arbitration & Conciliation Act, 1996',
    officialSourceUrl: 'https://www.indiacode.nic.in/',
    faqs: [
      {
        q: 'Can you approach a civil court if the contract has an arbitration clause?',
        a: 'Under Sec. 8, a civil court will refer parties to arbitration unless the agreement is prima facie null or non-existent; however, Sec. 9 interim relief remains available.',
      },
    ],
    lastReviewedDate: 'November 2026',
  },
  {
    id: 'sarfaesi',
    category: 'SARFAESI Act',
    title: 'SARFAESI Act, 2002 (Secured Asset Enforcement)',
    legislationStatus: 'Amended Legislation',
    effectiveDate: '21 June 2002 (Amended 2016)',
    simpleExplanation:
      'Enables banks and NBFCs to enforce security interests over mortgaged NPA assets without court intervention via Sec. 13(2) demand notices and Sec. 13(4) possession measures, subject to borrower challenge before DRT.',
    applicableLaw: 'Securitisation and Reconstruction of Financial Assets and Enforcement of Security Interest Act, 2002',
    relevantSections: ['Sec. 13(2) (60-day Demand Notice)', 'Sec. 13(3A) (Borrower objection & bank reasoned reply)', 'Sec. 13(4) (Possession notice)', 'Sec. 14 (DM/CMM assistance)', 'Sec. 17 (DRT Application within 45 days)'],
    procedure: [
      'Submit written objection under Sec. 13(3A) within 60 days of receiving Sec. 13(2) notice.',
      'File Sec. 17 Securitisation Application before jurisdictional DRT within 45 days of any Sec. 13(4) measure.',
    ],
    importantDocuments: ['Sec. 13(2) & 13(4) Notices', 'Loan Sanction & Statement of Account', 'Sec. 13(3A) Representation & Reply'],
    jurisdiction: 'Debts Recovery Tribunal (DRT) & DRAT (civil courts barred under Sec. 34)',
    officialSourceLabel: 'India Code — SARFAESI Act, 2002',
    officialSourceUrl: 'https://www.indiacode.nic.in/',
    faqs: [
      {
        q: 'What is the limitation period to challenge a bank possession notice?',
        a: '45 days from the date on which possession/auction measure is taken under Sec. 13(4) by filing an application under Sec. 17 before DRT.',
      },
    ],
    lastReviewedDate: 'November 2026',
  },
  {
    id: 'rdb-act',
    category: 'Recovery of Debts legislation',
    title: 'Recovery of Debts and Bankruptcy Act, 1993 (RDB Act)',
    legislationStatus: 'Amended Legislation',
    effectiveDate: '24 June 1993 (Amended 2016)',
    simpleExplanation:
      'Establishes Debts Recovery Tribunals (DRT) and Appellate Tribunals (DRAT) for expeditious adjudication of bank/financial institution recovery claims of Rs 20 lakh and above.',
    applicableLaw: 'Recovery of Debts and Bankruptcy Act, 1993',
    relevantSections: ['Sec. 19 (Original Application by Bank/FI)', 'Sec. 20 (Appeal to DRAT)', 'Sec. 25–28 (Modes of Recovery Certificate execution)'],
    procedure: [
      'File Written Statement and counter-claim within prescribed time upon receiving DRT summons.',
      'Note pre-deposit requirement (ordinarily 50%, reducible to 25%) for appeals before DRAT.',
    ],
    importantDocuments: ['DRT Original Application (OA) Copy', 'Loan & Guarantee Agreements', 'Repayment Ledger'],
    jurisdiction: 'Debts Recovery Tribunal (DRT) & DRAT',
    officialSourceLabel: 'Department of Financial Services — DRT Portal',
    officialSourceUrl: 'https://drt.gov.in/',
    faqs: [
      {
        q: 'What is the minimum debt threshold for a bank to approach DRT?',
        a: 'Currently Rs 20 lakh and above as notified by the Central Government under Sec. 1(4) of the RDB Act.',
      },
    ],
    lastReviewedDate: 'November 2026',
  },
  {
    id: 'labour-employment',
    category: 'Labour and Employment Laws',
    title: 'Labour & Employment Laws in India',
    legislationStatus: 'Amended Legislation',
    effectiveDate: 'Existing Central Acts active alongside phased Labour Code Rules',
    simpleExplanation:
      'Covers unpaid wages, wrongful termination, gratuity, EPF/ESI benefits, standing orders, industrial disputes, and workplace sexual harassment (POSH Act, 2013).',
    applicableLaw: 'Payment of Wages Act, 1936; Industrial Disputes Act, 1947; Payment of Gratuity Act, 1972; POSH Act, 2013; Code on Wages, 2019 & Labour Codes (subject to state rule notifications)',
    relevantSections: ['Sec. 25F Industrial Disputes Act (Retrenchment safeguards)', 'Sec. 4 Payment of Gratuity Act (5 years continuous service)', 'Sec. 9 POSH Act (Internal Committee complaint within 3 months)'],
    procedure: [
      'Preserve appointment letter, payslips, Form 16, PF UAN ledger, and termination communication.',
      'Issue formal demand notice or approach Labour Commissioner / Controlling Authority / Civil Court based on employee category.',
    ],
    importantDocuments: ['Appointment & Termination Letters', 'Salary Slips & Bank Statements', 'EPF / ESI Passbook'],
    jurisdiction: 'Labour Commissioner / Labour Court / Industrial Tribunal / Civil Court',
    officialSourceLabel: 'Ministry of Labour & Employment',
    officialSourceUrl: 'https://labour.gov.in/',
    faqs: [
      {
        q: 'Do managerial employees approach Labour Courts for wrongful termination?',
        a: 'Managerial or supervisory staff earning above statutory thresholds generally pursue civil recovery/breach suits rather than "workman" remedies under the Industrial Disputes Act.',
      },
    ],
    lastReviewedDate: 'November 2026',
  },
  {
    id: 'cyber-laws',
    category: 'Cyber Laws',
    title: 'Information Technology Act, 2000 & Cybercrime Remedies',
    legislationStatus: 'Amended Legislation',
    effectiveDate: '17 October 2000 (read with BNS & DPDP Act, 2023)',
    simpleExplanation:
      'Addresses unauthorized access, identity theft, impersonation, online financial fraud, cyberstalking, blackmail, and intermediary takedown obligations alongside BNS criminal provisions.',
    applicableLaw: 'Information Technology Act, 2000; Bharatiya Nyaya Sanhita, 2023; Digital Personal Data Protection Act, 2023',
    relevantSections: ['Sec. 43 & 66 IT Act (Data damage & computer-related offences)', 'Sec. 66C & 66D IT Act (Identity theft & cheating by personation)', 'Sec. 66E & 67 IT Act (Privacy violation & obscene publication)', 'Sec. 69A & 79 IT Act (Takedown & intermediary rules)'],
    procedure: [
      'For financial cyber fraud, immediately report on National Cyber Crime Reporting Portal (cybercrime.gov.in) or Helpline 1930 to trigger rapid bank lien/freeze.',
      'Preserve URLs, transaction UTR numbers, chats, and bank statements under Sec. 63 BSA.',
    ],
    importantDocuments: ['Bank Transaction / UTR Details', 'Screenshots with URL & Timestamps', 'NCRP Acknowledgement Number'],
    jurisdiction: 'Cyber Crime Police Station / Adjudicating Officer (IT Act Sec. 46) / Magistrate Court',
    officialSourceLabel: 'National Cyber Crime Reporting Portal',
    officialSourceUrl: 'https://cybercrime.gov.in/',
    faqs: [
      {
        q: 'What is the fastest step in case of UPI or online banking fraud?',
        a: 'Report immediately on 1930 and cybercrime.gov.in within the golden hour so banks can mark a hold on the beneficiary trail, followed by formal police complaint.',
      },
    ],
    lastReviewedDate: 'November 2026',
  },
];

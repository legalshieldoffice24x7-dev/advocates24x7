import { ADVOCATES, AdvocateProfile } from './advocates-data';
import { EmergencyIssueType, EmergencyStatus } from './legal-data';

export const ISSUE_TO_PRACTICE_AREA: Record<EmergencyIssueType, string[]> = {
  'Police Station Assistance': ['Criminal Law', 'Constitutional Law'],
  'Arrest or Detention': ['Criminal Law', 'High Court Matters'],
  'FIR Related Assistance': ['Criminal Law', 'High Court Matters'],
  'Criminal Case Assistance': ['Criminal Law', 'High Court Matters'],
  'Bail Assistance': ['Criminal Law', 'High Court Matters', 'Supreme Court Matters'],
  'Family Emergency': ['Family Law', 'Matrimonial Law'],
  'Property Dispute': ['Property Law', 'Civil Law', 'RERA'],
  'Domestic Violence Related Legal Assistance': ['Family Law', 'Criminal Law', 'Matrimonial Law'],
  'Accident and Criminal Liability': ['Motor Accident Claims', 'Criminal Law'],
  'Court Notice or Summons': ['Civil Law', 'Criminal Law', 'Banking Law'],
  'Cyber Crime': ['Cyber Law', 'Criminal Law'],
  'Other Urgent Legal Issue': ['Criminal Law', 'Civil Law'],
};

export interface DispatchRecommendation {
  recommendedAdvocate: AdvocateProfile;
  matchScore: number;
  matchReasons: string[];
  urgencyTier: 'CRITICAL_SLA_15M' | 'HIGH_PRIORITY_30M' | 'STANDARD_60M';
  suggestedStatus: EmergencyStatus;
  estimatedResponseWindow: string;
}

export function computeAutomatedDispatch(params: {
  issueType: string;
  city: string;
  state: string;
  preferredLanguage: string;
  liveOverrides?: Record<string, { availableNow: boolean; locationConsent: boolean }>;
}): DispatchRecommendation {
  const issueKey = params.issueType as EmergencyIssueType;
  const targetAreas = ISSUE_TO_PRACTICE_AREA[issueKey] || ['Criminal Law', 'Civil Law'];
  const cityLower = params.city.trim().toLowerCase();
  const stateLower = params.state.trim().toLowerCase();
  const langLower = params.preferredLanguage.trim().toLowerCase();

  let bestAdvocate = ADVOCATES[0];
  let bestScore = -1;
  let bestReasons: string[] = [];

  for (const adv of ADVOCATES) {
    const override = params.liveOverrides?.[adv.id];
    const isAvailable = override ? override.availableNow : adv.availableNow;
    let score = isAvailable ? 40 : 5;
    const reasons: string[] = [];

    if (isAvailable) reasons.push('Currently On-Duty');

    if (cityLower && adv.city.toLowerCase().includes(cityLower)) {
      score += 35;
      reasons.push(`City Match (${adv.city})`);
    } else if (stateLower && adv.state.toLowerCase().includes(stateLower.split(' ')[0])) {
      score += 20;
      reasons.push(`State Jurisdiction (${adv.state})`);
    }

    const areaMatches = adv.practiceAreas.filter((pa) => targetAreas.includes(pa));
    if (areaMatches.length > 0) {
      score += 20 + areaMatches.length * 4;
      reasons.push(`Practice Match (${areaMatches[0]})`);
    }

    if (
      langLower &&
      (langLower === 'hinglish'
        ? adv.languages.some((l) => l === 'Hindi' || l === 'English')
        : adv.languages.some((l) => l.toLowerCase() === langLower))
    ) {
      score += 12;
      reasons.push(`Language (${params.preferredLanguage})`);
    }

    if (score > bestScore) {
      bestScore = score;
      bestAdvocate = adv;
      bestReasons = reasons;
    }
  }

  const isCritical =
    params.issueType === 'Arrest or Detention' ||
    params.issueType === 'Police Station Assistance' ||
    params.issueType === 'Bail Assistance' ||
    params.issueType === 'Domestic Violence Related Legal Assistance';

  const isHigh =
    params.issueType === 'FIR Related Assistance' ||
    params.issueType === 'Cyber Crime' ||
    params.issueType === 'Accident and Criminal Liability';

  const urgencyTier = isCritical
    ? 'CRITICAL_SLA_15M'
    : isHigh
    ? 'HIGH_PRIORITY_30M'
    : 'STANDARD_60M';

  const estimatedResponseWindow = isCritical
    ? '10–15 minutes priority callback'
    : isHigh
    ? '20–30 minutes callback'
    : '45–60 minutes scheduled callback';

  return {
    recommendedAdvocate: bestAdvocate,
    matchScore: Math.min(100, bestScore),
    matchReasons: bestReasons,
    urgencyTier,
    suggestedStatus: 'ADVOCATE ASSIGNED',
    estimatedResponseWindow,
  };
}

export interface DefaultAutomationRuleSeed {
  ruleId: string;
  name: string;
  triggerEvent:
    | 'EMERGENCY_CASE_CREATED'
    | 'ARREST_DETENTION_SLA'
    | 'ADVOCATE_ENROLMENT_APPROVED'
    | 'DOCUMENT_REQUEST_SUBMITTED'
    | 'WEBHOOK_STATUS_DISPATCH';
  actionSummary: string;
  enabled: boolean;
  priorityOrder: number;
}

export const DEFAULT_AUTOMATION_RULES: DefaultAutomationRuleSeed[] = [
  {
    ruleId: 'rule_auto_dispatch_duty',
    name: 'Auto-Match Duty Advocate on Emergency Intake',
    triggerEvent: 'EMERGENCY_CASE_CREATED',
    actionSummary:
      'Score on-duty verified advocates by jurisdiction, practice area, and language; assign best match and record callback SLA window.',
    enabled: true,
    priorityOrder: 1,
  },
  {
    ruleId: 'rule_arrest_sla_escalation',
    name: 'Arrest & Detention 15-Minute SLA Escalation',
    triggerEvent: 'ARREST_DETENTION_SLA',
    actionSummary:
      'Flag Arrest, Detention, and Police Station emergencies for immediate Control Room callback (<15 min target) and log audit entry.',
    enabled: true,
    priorityOrder: 2,
  },
  {
    ruleId: 'rule_advocate_role_provision',
    name: 'Bar Council Approval -> Advocate RBAC Role Sync',
    triggerEvent: 'ADVOCATE_ENROLMENT_APPROVED',
    actionSummary:
      'Automatically grant verifiedAdvocates RBAC access and update user profile role to advocate upon Admin approval.',
    enabled: true,
    priorityOrder: 3,
  },
  {
    ruleId: 'rule_doc_review_routing',
    name: 'Document Drafting Professional Review Routing',
    triggerEvent: 'DOCUMENT_REQUEST_SUBMITTED',
    actionSummary:
      'Route submitted notices, deeds, and petitions to domain-matched advocate reviewers prior to client delivery.',
    enabled: true,
    priorityOrder: 4,
  },
  {
    ruleId: 'rule_webhook_status_bridge',
    name: 'HMAC-Signed Webhook Dispatch on Case Progression',
    triggerEvent: 'WEBHOOK_STATUS_DISPATCH',
    actionSummary:
      'Emit HTTPS JSON webhook payloads signed with SHA-256 HMAC to registered external legal-ops integrations.',
    enabled: true,
    priorityOrder: 5,
  },
];

import { NextResponse } from 'next/server';
import { ADVOCATES } from '@/lib/advocates-data';
import { SERVICE_VERTICALS } from '@/lib/legal-data';
import { DEFAULT_AUTOMATION_RULES } from '@/lib/automation-engine';
import {
  LEGAL_SHIELD_WHATSAPP_DISPLAY,
  LEGAL_SHIELD_WHATSAPP_E164,
} from '@/lib/whatsapp-config';

export async function GET() {
  const onDutyCount = ADVOCATES.filter((a) => a.availableNow).length;
  return NextResponse.json({
    service: 'LEGAL SHIELD API',
    version: 'v1.0',
    status: 'operational',
    timestamp: new Date().toISOString(),
    metrics: {
      serviceVerticals: SERVICE_VERTICALS.length,
      verifiedAdvocates: ADVOCATES.length,
      dutyAdvocatesOnline: onDutyCount,
      automationRulesConfigured: DEFAULT_AUTOMATION_RULES.length,
      aiTriageReady: Boolean(process.env.GEMINI_API_KEY),
    },
    whatsappDesk: {
      displayNumber: LEGAL_SHIELD_WHATSAPP_DISPLAY,
      e164: LEGAL_SHIELD_WHATSAPP_E164,
      waMeReady: true,
      cloudApiConfigured: Boolean(
        process.env.WHATSAPP_CLOUD_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID
      ),
    },
    compliance: {
      independentPlatform: true,
      barCouncilCompliant: true,
      emergencyDisclaimer: 'Dial 112 for immediate threats to life or physical safety.',
    },
  });
}

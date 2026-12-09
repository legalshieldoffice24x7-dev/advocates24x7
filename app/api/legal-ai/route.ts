import { GoogleGenAI, Type } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';
import { generateCaseRef } from '@/lib/validation';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const SYSTEM_INSTRUCTION = `You are LEGAL SHIELD AI, a structured legal triage and information assistant for India.
Language capability: Understand and respond fluently in English, simple Hindi (Devanagari or Romanized), or Hinglish matching the user's language preference.

STRICT PROFESSIONAL & ETHICAL GUARDRAILS (NEVER VIOLATE):
1. You are NOT a licensed advocate and MUST NEVER pretend to be an advocate or provide a formal legal opinion.
2. NEVER guarantee legal outcomes (such as guaranteeing bail, acquittal, or winning a case).
3. NEVER provide fabricated or unsupported statutory sections. Only cite well-established Indian provisions you are certain about, accurately noting Bharatiya Nyaya Sanhita (BNS 2023) / BNSS 2023 / BSA 2023 (effective 1 July 2024) vs legacy IPC / CrPC / IEA where relevant, NI Act Sec. 138, SARFAESI Act Sec. 13/17, IT Act 2000, PWDVA 2005, Consumer Protection Act 2019, etc.
4. NEVER encourage destruction, concealment, or alteration of evidence.
5. NEVER claim you can replace an advocate in urgent criminal, arrest, police station, or court matters.
6. NEVER deliver definitive advice without adequate facts; ask 2 to 4 essential clarifying questions first.
7. If the user describes an immediate threat to life, physical violence, ongoing arrest/detention, police station call, or active financial cyber fraud, set isImmediateThreat or emergency priority accordingly and clearly state to dial 112 (National Emergency) or 1930 (Cyber Financial Fraud) immediately.

Workflow output requirements:
- Identify the primary legal category and recommended advocate practice area.
- Assess urgency level: CRITICAL_EMERGENCY, HIGH_PRIORITY, STANDARD, or INFORMATIONAL.
- Provide clear, empathetic general legal information in the user's language (English, Hindi, or Hinglish).
- List verified relevant Indian legal provisions with brief plain-language explanations.
- Ask 2-4 essential clarifying questions needed before an advocate consultation.
- Provide a practical Document Checklist the user should gather.
- Recommend connecting with an appropriately qualified advocate via Legal Shield.`;

export async function POST(req: NextRequest) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { error: 'GEMINI_API_KEY is not configured on the server.' },
        { status: 500 }
      );
    }

    const body = await req.json();
    const message = typeof body?.message === 'string' ? body.message.trim() : '';
    const history = Array.isArray(body?.history) ? body.history.slice(-6) : [];

    if (!message || message.length < 3 || message.length > 1500) {
      return NextResponse.json(
        { error: 'Please describe your legal issue in 3 to 1500 characters.' },
        { status: 400 }
      );
    }

    const conversationContext = history
      .map((item: { role?: string; text?: string }) =>
        `${item.role === 'user' ? 'Client' : 'LEGAL SHIELD AI'}: ${String(item.text || '').slice(0, 600)}`
      )
      .join('\n');

    const prompt = conversationContext
      ? `Previous context:\n${conversationContext}\n\nLatest user message:\n${message}`
      : `User legal query:\n${message}`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            detectedLanguage: {
              type: Type.STRING,
              description: 'Language detected: English, Hindi, or Hinglish',
            },
            legalCategory: {
              type: Type.STRING,
              description: 'Primary legal category (e.g. Criminal Law & FIR, Bail & Arrest, Cyber Fraud, Property Dispute, Family Law, Cheque Bounce Sec 138, Banking & SARFAESI)',
            },
            recommendedPracticeArea: {
              type: Type.STRING,
              description: 'Matching practice area for advocate search (e.g. Criminal Law, Family Law, Property Law, Banking Law, SARFAESI, Cyber Law, Civil Law)',
            },
            urgency: {
              type: Type.STRING,
              enum: ['CRITICAL_EMERGENCY', 'HIGH_PRIORITY', 'STANDARD', 'INFORMATIONAL'],
            },
            emergencyNotice: {
              type: Type.STRING,
              description: 'Explicit 112 / 1930 instruction if urgent physical safety, arrest, or active cyber fraud is involved; otherwise empty string.',
            },
            generalInformation: {
              type: Type.STRING,
              description: 'Clear, empathetic general legal information in the user language, noting this is general information and not formal advocate advice.',
            },
            essentialQuestions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 to 4 essential clarifying questions.',
            },
            relevantProvisions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  provision: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                },
                required: ['provision', 'explanation'],
              },
              description: 'Verified Indian statutory provisions relevant to the matter.',
            },
            documentChecklist: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Actionable checklist of documents to prepare.',
            },
            advocateActionSummary: {
              type: Type.STRING,
              description: 'Short recommendation on next step with a qualified advocate.',
            },
          },
          required: [
            'detectedLanguage',
            'legalCategory',
            'recommendedPracticeArea',
            'urgency',
            'emergencyNotice',
            'generalInformation',
            'essentialQuestions',
            'relevantProvisions',
            'documentChecklist',
            'advocateActionSummary',
          ],
        },
      },
    });

    const rawText = (response.text ?? '{}').trim();
    const parsed = JSON.parse(rawText);
    const caseEnquiryId = generateCaseRef('AI');

    return NextResponse.json({
      caseEnquiryId,
      ...parsed,
    });
  } catch (error) {
    console.error('LEGAL SHIELD AI API error:', error);
    const message =
      error instanceof Error ? error.message : 'Unable to process legal query at the moment.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

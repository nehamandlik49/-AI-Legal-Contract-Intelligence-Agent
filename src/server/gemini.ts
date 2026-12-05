import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import crypto from 'node:crypto';
import type {
  Clause,
  CounselMessage,
  DealCategory,
  DealRoom,
  JurisdictionAssessment,
  JurisdictionCode,
  MitigationOption,
  NegotiationPosture,
  RiskSeverity,
} from '../types/contract.ts';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please verify your key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const POSTURE_LABEL: Record<NegotiationPosture, string> = {
  buyer_protective: 'Buyer / Customer Protective (maximize liability caps, strict data protection, narrow indemnities)',
  balanced: 'Balanced Commercial (market-standard mutual risk allocation)',
  seller_protective: 'Seller / Vendor Protective (reasonable commercial caps, operational flexibility)',
};

const JURISDICTION_FRAMEWORK: Record<JurisdictionCode, string> = {
  US: 'United States (Delaware Corporate Law, Federal Antitrust/IP, CCPA/CPRA, US State Privacy Laws)',
  EU: 'European Union (GDPR Art. 5/6/28/44-46, EU Standard Contractual Clauses, EU AI Act, TFEU Art. 101)',
  UK: 'United Kingdom (English Contract Law, UK GDPR & UK IDTA, Unfair Contract Terms Act 1977, UK Bribery Act)',
  India:
    'India (Digital Personal Data Protection Act 2023 / DPDPA, Indian Contract Act 1872 Sec. 27/73/74, FEMA NDI Rules 2019, Indian Copyright Act 1957 Sec. 19, Arbitration & Conciliation Act 1996)',
};

export async function analyzeContractWithGemini(input: {
  dealId: string;
  title: string;
  counterparty: string;
  category: DealCategory;
  rawText: string;
  jurisdictions: JurisdictionCode[];
  posture: NegotiationPosture;
}): Promise<{ executiveSummary: string; clauses: Clause[] }> {
  const ai = getAiClient();
  const activeJurisdictionSpecs = input.jurisdictions
    .map((j) => `- ${j}: ${JURISDICTION_FRAMEWORK[j]}`)
    .join('\n');

  const trimmedText = input.rawText.slice(0, 45000);
  const systemInstruction = `You are a senior cross-border M&A and Enterprise SaaS legal counsel specializing in US, EU, UK, and Indian corporate, commercial, IP, and data protection law.
Analyze the submitted legal agreement under the negotiation posture: ${POSTURE_LABEL[input.posture]}.
Evaluate every clause strictly across the requested jurisdictions:
${activeJurisdictionSpecs}

Instructions:
1. Segment the contract into its distinct numbered sections/clauses (aim for 4 to 14 well-structured clauses; preserve exact verbatim text from the document for each clause's originalText).
2. Assess risk severity accurately: 'critical', 'high', 'medium', 'low', or 'clear'.
3. For each clause, produce assessments for ONLY the requested jurisdictions (${input.jurisdictions.join(', ')}), citing concrete applicable statutes and practical enforceability risks.
4. For any clause with severity 'critical', 'high', or 'medium' (and optionally 'low'), generate 1 to 2 complete, ready-to-insert alternative redline clauses: one 'Protective Counsel' version and one 'Balanced Fallback' version.
5. Keep language authoritative, crisp, and practical for real deal negotiation.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Contract Title: ${input.title}\nCounterparty: ${input.counterparty}\nCategory: ${input.category}\n\nContract Text:\n${trimmedText}`,
    config: {
      systemInstruction,
      thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          executiveSummary: {
            type: Type.STRING,
            description:
              '3-4 sentence executive deal brief summarizing aggregate exposure across the selected jurisdictions and priority redlines.',
          },
          clauses: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                sectionNumber: { type: Type.STRING },
                title: { type: Type.STRING },
                originalText: { type: Type.STRING },
                severity: {
                  type: Type.STRING,
                  description: 'One of: critical, high, medium, low, clear',
                },
                riskSummary: {
                  type: Type.STRING,
                  description: 'Concise 1-sentence risk headline.',
                },
                detailedAnalysis: {
                  type: Type.STRING,
                  description:
                    '2-4 sentences explaining cross-border legal exposure and statutory triggers.',
                },
                jurisdictions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      jurisdiction: {
                        type: Type.STRING,
                        description: 'US, EU, UK, or India',
                      },
                      status: {
                        type: Type.STRING,
                        description:
                          'compliant, caution, non_compliant, or not_applicable',
                      },
                      statuteRef: { type: Type.STRING },
                      finding: { type: Type.STRING },
                      requiredAction: { type: Type.STRING },
                    },
                    required: [
                      'jurisdiction',
                      'status',
                      'statuteRef',
                      'finding',
                      'requiredAction',
                    ],
                  },
                },
                mitigations: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      label: { type: Type.STRING },
                      posture: {
                        type: Type.STRING,
                        description: 'Protective Counsel or Balanced Fallback',
                      },
                      rationale: { type: Type.STRING },
                      proposedText: { type: Type.STRING },
                    },
                    required: ['label', 'posture', 'rationale', 'proposedText'],
                  },
                },
              },
              required: [
                'sectionNumber',
                'title',
                'originalText',
                'severity',
                'riskSummary',
                'detailedAnalysis',
                'jurisdictions',
                'mitigations',
              ],
            },
          },
        },
        required: ['executiveSummary', 'clauses'],
      },
    },
  });

  const rawJson = (response.text ?? '').trim();
  if (!rawJson) {
    throw new Error('Gemini returned an empty contract analysis response.');
  }

  const parsed = JSON.parse(rawJson) as {
    executiveSummary: string;
    clauses: Array<{
      sectionNumber: string;
      title: string;
      originalText: string;
      severity: string;
      riskSummary: string;
      detailedAnalysis: string;
      jurisdictions: Array<{
        jurisdiction: string;
        status: string;
        statuteRef: string;
        finding: string;
        requiredAction: string;
      }>;
      mitigations: Array<{
        label: string;
        posture: string;
        rationale: string;
        proposedText: string;
      }>;
    }>;
  };

  const now = new Date().toISOString();
  const validSeverities = new Set<RiskSeverity>([
    'critical',
    'high',
    'medium',
    'low',
    'clear',
  ]);

  const clauses: Clause[] = parsed.clauses.map((c, idx) => {
    const normalizedSeverity: RiskSeverity = validSeverities.has(
      c.severity as RiskSeverity
    )
      ? (c.severity as RiskSeverity)
      : 'medium';

    const jurisdictions: JurisdictionAssessment[] = c.jurisdictions
      .filter((j) =>
        ['US', 'EU', 'UK', 'India'].includes(j.jurisdiction)
      )
      .map((j) => ({
        jurisdiction: j.jurisdiction as JurisdictionCode,
        status: (['compliant', 'caution', 'non_compliant', 'not_applicable'].includes(
          j.status
        )
          ? j.status
          : 'caution') as JurisdictionAssessment['status'],
        statuteRef: j.statuteRef,
        finding: j.finding,
        requiredAction: j.requiredAction,
      }));

    const mitigations: MitigationOption[] = c.mitigations.map((m) => ({
      id: `mit-${crypto.randomUUID().slice(0, 8)}`,
      label: m.label,
      posture:
        m.posture === 'Balanced Fallback'
          ? 'Balanced Fallback'
          : 'Protective Counsel',
      rationale: m.rationale,
      proposedText: m.proposedText,
    }));

    return {
      id: `cl-${crypto.randomUUID().slice(0, 8)}`,
      dealId: input.dealId,
      orderIndex: idx + 1,
      sectionNumber: c.sectionNumber || `${idx + 1}.1`,
      title: c.title || `Section ${idx + 1}`,
      originalText: c.originalText,
      currentText: c.originalText,
      severity: normalizedSeverity,
      status: normalizedSeverity === 'clear' ? 'accepted' : 'pending',
      riskSummary: c.riskSummary,
      detailedAnalysis: c.detailedAnalysis,
      jurisdictions,
      mitigations,
      updatedBy: null,
      updatedAt: now,
    };
  });

  return {
    executiveSummary: parsed.executiveSummary,
    clauses,
  };
}

export async function generateCustomClauseMitigation(input: {
  deal: DealRoom;
  clause: Clause;
  instruction: string;
}): Promise<MitigationOption> {
  const ai = getAiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Deal: ${input.deal.title} (${input.deal.category})
Active Jurisdictions: ${input.deal.jurisdictions.join(', ')}
Posture: ${POSTURE_LABEL[input.deal.posture]}

Clause ${input.clause.sectionNumber} — ${input.clause.title}:
"${input.clause.currentText}"

Counsel Instruction:
${input.instruction}`,
    config: {
      systemInstruction:
        'Draft a precise, legally enforceable replacement clause satisfying the counsel instruction and multi-jurisdictional compliance requirements (US, EU, UK, India as applicable). Return structured JSON.',
      thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          label: { type: Type.STRING },
          posture: {
            type: Type.STRING,
            description: 'Protective Counsel or Balanced Fallback',
          },
          rationale: { type: Type.STRING },
          proposedText: { type: Type.STRING },
        },
        required: ['label', 'posture', 'rationale', 'proposedText'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    label: string;
    posture: string;
    rationale: string;
    proposedText: string;
  };

  if (!parsed.proposedText) {
    throw new Error('Failed to generate custom clause mitigation.');
  }

  return {
    id: `mit-${crypto.randomUUID().slice(0, 8)}`,
    label: parsed.label || 'Custom Counsel Redline',
    posture:
      parsed.posture === 'Balanced Fallback'
        ? 'Balanced Fallback'
        : 'Protective Counsel',
    rationale: parsed.rationale,
    proposedText: parsed.proposedText,
  };
}

export async function askCounselAgent(input: {
  deal: DealRoom;
  clause: Clause | null;
  question: string;
  history: CounselMessage[];
}): Promise<{
  answer: string;
  suggestedClauseText?: string;
  citedStatutes: string[];
}> {
  const ai = getAiClient();
  const clauseContext = input.clause
    ? `Focused Clause: Section ${input.clause.sectionNumber} — ${input.clause.title}
Current Text:
"${input.clause.currentText}"
Risk Summary: ${input.clause.riskSummary}`
    : 'General agreement context (no single clause focused).';

  const priorTurns = input.history
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'Counsel' : 'LexVanguard'}: ${m.content}`)
    .join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Deal: ${input.deal.title}
Counterparty: ${input.deal.counterparty}
Jurisdictions: ${input.deal.jurisdictions.join(', ')}
Posture: ${POSTURE_LABEL[input.deal.posture]}
Executive Summary: ${input.deal.executiveSummary}

${clauseContext}

${priorTurns ? `Recent Thread:\n${priorTurns}\n` : ''}
Current Question:
${input.question}`,
    config: {
      systemInstruction:
        'You are LexVanguard, an expert cross-border legal intelligence counsel covering US, EU, UK, and India law. Answer concisely with actionable negotiation advice, cite exact statutes where relevant, and if helpful provide ready-to-apply replacement contract wording in suggestedClauseText.',
      thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          answer: {
            type: Type.STRING,
            description: 'Clear, authoritative legal analysis answering the question.',
          },
          suggestedClauseText: {
            type: Type.STRING,
            description:
              'Optional ready-to-insert replacement clause text if the user asked for drafting or a compromise.',
          },
          citedStatutes: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: ['answer', 'citedStatutes'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    answer: string;
    suggestedClauseText?: string;
    citedStatutes?: string[];
  };

  if (!parsed.answer) {
    throw new Error('Counsel assistant returned an empty response.');
  }

  return {
    answer: parsed.answer,
    suggestedClauseText: parsed.suggestedClauseText || undefined,
    citedStatutes: parsed.citedStatutes ?? [],
  };
}

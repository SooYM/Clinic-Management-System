import { z } from 'zod';

export const aiProviders = ['GEMINI', 'OPENAI', 'OPENAI_COMPATIBLE'] as const;
export type AiProvider = (typeof aiProviders)[number];

export const defaultAiModels: Record<AiProvider, string> = {
  GEMINI: 'gemini-2.5-flash',
  OPENAI: 'gpt-4o-mini',
  OPENAI_COMPATIBLE: 'gpt-4o-mini',
};

export const aiProviderLabels: Record<AiProvider, string> = {
  GEMINI: 'Google Gemini',
  OPENAI: 'OpenAI',
  OPENAI_COMPATIBLE: 'OpenAI-Compatible',
};

export const aiSettingsInputSchema = z
  .object({
    provider: z.enum(aiProviders),
    model: z.string().trim().min(1, 'Model name is required.').max(120),
    baseUrl: z
      .string()
      .trim()
      .max(255)
      .optional()
      .transform((v) => v || null),
    apiKey: z
      .string()
      .trim()
      .max(512)
      .optional()
      .transform((v) => v || undefined),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.provider === 'OPENAI_COMPATIBLE') {
      if (!value.baseUrl) {
        ctx.addIssue({
          code: 'custom',
          path: ['baseUrl'],
          message: 'Base URL is required for OpenAI-Compatible providers.',
        });
        return;
      }
      try {
        const parsed = new URL(value.baseUrl);
        if (!['https:', 'http:'].includes(parsed.protocol)) {
          ctx.addIssue({
            code: 'custom',
            path: ['baseUrl'],
            message: 'Base URL must use http or https.',
          });
        }
      } catch {
        ctx.addIssue({
          code: 'custom',
          path: ['baseUrl'],
          message: 'Enter a valid Base URL.',
        });
      }
    }
  });

export const clinicalAiPrescriptionSchema = z
  .object({
    medicine: z.string().trim().min(1).max(200),
    dosage: z.string().trim().max(400).optional().default(''),
    quantity: z.number().finite().positive().max(10000).optional(),
    durationDays: z.number().finite().positive().max(365).optional(),
  })
  .strict();

export const clinicalAiCheckInputSchema = z
  .object({
    doctorConsentConfirmed: z.literal(true, {
      message: 'Explicit doctor consent is required before each AI clinical check.',
    }),
    ageYears: z.number().int().min(0).max(130).nullable().optional(),
    sex: z.string().trim().max(32).nullable().optional(),
    allergies: z.array(z.string().trim().max(120)).max(30).default([]),
    chronicConditions: z.array(z.string().trim().max(160)).max(30).default([]),
    vitals: z
      .object({
        bp: z.string().trim().max(32).optional(),
        temperature: z.string().trim().max(32).optional(),
      })
      .strict()
      .optional(),
    subjective: z.string().trim().max(4000).default(''),
    objective: z.string().trim().max(4000).default(''),
    assessment: z.string().trim().max(4000).default(''),
    plan: z.string().trim().max(4000).default(''),
    prescriptions: z.array(clinicalAiPrescriptionSchema).max(40).default([]),
  })
  .strict()
  .refine(
    (v) =>
      Boolean(
        v.subjective ||
          v.objective ||
          v.assessment ||
          v.plan ||
          v.prescriptions.length,
      ),
    { message: 'Enter clinical findings, diagnosis, or prescriptions before running AI check.' },
  );

export type AiSettingsInput = z.infer<typeof aiSettingsInputSchema>;
export type ClinicalAiCheckInput = z.infer<typeof clinicalAiCheckInputSchema>;

export interface ClinicalAiSettingsView {
  configured: boolean;
  provider: AiProvider;
  model: string;
  baseUrl: string | null;
  maskedKey: string | null;
  updatedAt: string | null;
}

export interface ClinicalAiStatusView {
  configured: boolean;
  provider?: AiProvider;
  model?: string;
}

export interface ClinicalAiCheckResult {
  provider: AiProvider;
  model: string;
  checkedAt: string;
  diagnosisReview: string[];
  redFlags: string[];
  prescriptionReview: string[];
  followUpSuggestions: string[];
  disclaimer: string;
}

export function maskApiKey(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length <= 8) return '••••••••';
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

export const CLINICAL_AI_DISCLAIMER =
  'AI clinical review is decision support only and does not replace medical judgement. The attending GP remains solely responsible for diagnosis, clinical safety, and prescribing.';

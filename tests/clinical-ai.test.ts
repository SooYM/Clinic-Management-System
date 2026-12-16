import { describe, expect, it } from 'vitest';
import {
  aiSettingsInputSchema,
  clinicalAiCheckInputSchema,
  maskApiKey,
} from '../src/shared/clinical-ai.js';
import {
  ClinicalAiSecretCipher,
  buildDeidentifiedPrompt,
  parseClinicalAiResponse,
} from '../src/server/clinical-ai-service.js';

describe('Clinical AI settings & per-use consent', () => {
  it('encrypts and decrypts tenant API keys with AES-256-GCM', () => {
    const cipher = new ClinicalAiSecretCipher('unit-test-secret-key');
    const original = 'sk-test-1234567890abcdef';
    const encrypted = cipher.encrypt(original);
    expect(encrypted).not.toContain(original);
    expect(cipher.decrypt(encrypted)).toBe(original);
  });

  it('masks API keys without exposing full secret', () => {
    expect(maskApiKey('AIzaSyD1234567890XYZ')).toBe('AIza••••0XYZ');
    expect(maskApiKey('short')).toBe('••••••••');
  });

  it('requires baseUrl for OPENAI_COMPATIBLE provider', () => {
    const missing = aiSettingsInputSchema.safeParse({
      provider: 'OPENAI_COMPATIBLE',
      model: 'deepseek-chat',
      apiKey: 'sk-1234567890',
    });
    expect(missing.success).toBe(false);

    const valid = aiSettingsInputSchema.safeParse({
      provider: 'OPENAI_COMPATIBLE',
      model: 'deepseek-chat',
      baseUrl: 'https://api.deepseek.com/v1',
      apiKey: 'sk-1234567890',
    });
    expect(valid.success).toBe(true);
  });

  it('requires explicit doctorConsentConfirmed=true on every AI check', () => {
    const noConsent = clinicalAiCheckInputSchema.safeParse({
      doctorConsentConfirmed: false,
      assessment: 'Acute pharyngitis',
    });
    expect(noConsent.success).toBe(false);

    const consented = clinicalAiCheckInputSchema.safeParse({
      doctorConsentConfirmed: true,
      ageYears: 34,
      sex: 'FEMALE',
      allergies: ['Penicillin'],
      assessment: 'Acute pharyngitis',
      prescriptions: [{ medicine: 'Amoxicillin 500mg', dosage: '1 cap TDS x 5 days' }],
    });
    expect(consented.success).toBe(true);
  });

  it('builds de-identified prompt and parses structured JSON review', () => {
    const prompt = buildDeidentifiedPrompt({
      doctorConsentConfirmed: true,
      ageYears: 42,
      sex: 'MALE',
      allergies: ['Penicillin'],
      chronicConditions: ['Hypertension'],
      vitals: { bp: '148/92', temperature: '38.2' },
      subjective: 'Sore throat for 3 days',
      objective: 'Erythematous pharynx',
      assessment: 'Acute tonsillitis',
      plan: 'Antibiotic and analgesia',
      prescriptions: [{ medicine: 'Amoxicillin 500mg', dosage: 'TDS 5d' }],
    });
    expect(prompt).toContain('Age: 42 years');
    expect(prompt).toContain('Penicillin');
    expect(prompt).toContain('Amoxicillin 500mg');

    const parsed = parseClinicalAiResponse(
      '```json\n{"diagnosisReview":["Consider Centor score"],"redFlags":["Rule out peritonsillar abscess"],"prescriptionReview":["Penicillin allergy conflict with Amoxicillin"],"followUpSuggestions":["Review in 48h"]}\n```',
    );
    expect(parsed.prescriptionReview[0]).toContain('Penicillin allergy');
    expect(parsed.redFlags).toHaveLength(1);
  });
});

import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { pool, type Database } from './db.js';
import type { Context } from './security.js';
import { DomainError } from '../domain/models.js';
import {
  CLINICAL_AI_DISCLAIMER,
  defaultAiModels,
  maskApiKey,
  type AiProvider,
  type AiSettingsInput,
  type ClinicalAiCheckInput,
  type ClinicalAiCheckResult,
  type ClinicalAiSettingsView,
  type ClinicalAiStatusView,
} from '../shared/clinical-ai.js';

/** Encrypts and decrypts tenant AI API keys using AES-256-GCM. */
export class ClinicalAiSecretCipher {
  private readonly key: Buffer;

  constructor(secret = process.env.AI_KEY_SECRET || process.env.SESSION_SECRET || process.env.DATABASE_URL || 'clinic-local-ai-key') {
    this.key = createHash('sha256').update(secret).digest();
  }

  encrypt(plaintext: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
  }

  decrypt(payload: string): string {
    const [ivHex, tagHex, dataHex] = payload.split(':');
    if (!ivHex || !tagHex || !dataHex) {
      throw new DomainError('AI_KEY_INVALID', 'Stored AI API key could not be decrypted. Ask your administrator to re-enter it.', 500);
    }
    const decipher = createDecipheriv('aes-256-gcm', this.key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, 'hex')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  }
}

export interface AiProviderClient {
  review(systemPrompt: string, userPrompt: string, apiKey: string, model: string, baseUrl: string | null): Promise<string>;
}

const AI_TIMEOUT_MS = 25000;

class GeminiAiProvider implements AiProviderClient {
  async review(systemPrompt: string, userPrompt: string, apiKey: string, model: string): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json',
          },
        }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
        const msg = body?.error?.message?.slice(0, 180);
        throw new DomainError(
          'AI_PROVIDER_ERROR',
          `Gemini API error (${response.status})${msg ? `: ${msg}` : '. Check your API key and model name.'}`,
          502,
        );
      }
      const data = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim();
      if (!text) throw new DomainError('AI_EMPTY_RESPONSE', 'AI provider returned an empty response.', 502);
      return text;
    } catch (error) {
      if (error instanceof DomainError) throw error;
      if (error instanceof Error && error.name === 'AbortError') {
        throw new DomainError('AI_TIMEOUT', 'AI review timed out. Please try again.', 504);
      }
      throw new DomainError('AI_NETWORK_ERROR', 'Could not reach Gemini API from server.', 502);
    } finally {
      clearTimeout(timer);
    }
  }
}

class OpenAiCompatibleProvider implements AiProviderClient {
  async review(
    systemPrompt: string,
    userPrompt: string,
    apiKey: string,
    model: string,
    baseUrl: string | null,
  ): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);
    const root = (baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
    const endpoint = root.endsWith('/chat/completions') ? root : `${root}/chat/completions`;
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          temperature: 0.2,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
        const msg = body?.error?.message?.slice(0, 180);
        throw new DomainError(
          'AI_PROVIDER_ERROR',
          `AI provider error (${response.status})${msg ? `: ${msg}` : '. Check your API key, model, and base URL.'}`,
          502,
        );
      }
      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = data.choices?.[0]?.message?.content?.trim();
      if (!text) throw new DomainError('AI_EMPTY_RESPONSE', 'AI provider returned an empty response.', 502);
      return text;
    } catch (error) {
      if (error instanceof DomainError) throw error;
      if (error instanceof Error && error.name === 'AbortError') {
        throw new DomainError('AI_TIMEOUT', 'AI review timed out. Please try again.', 504);
      }
      throw new DomainError('AI_NETWORK_ERROR', 'Could not reach configured AI provider from server.', 502);
    } finally {
      clearTimeout(timer);
    }
  }
}

const SYSTEM_PROMPT = [
  'You are a clinical decision-support assistant reviewing a de-identified GP consultation note and prescription.',
  'Use British English. Be concise, practical, and safety-focused.',
  'Return strictly valid JSON with exactly these four string-array keys:',
  '{"diagnosisReview": string[], "redFlags": string[], "prescriptionReview": string[], "followUpSuggestions": string[]}',
  'Keep each array to 2-5 concise bullet points. Check for drug-allergy conflicts, drug interactions, dosing clarity, missing red flags, and differential diagnoses.',
  'Never claim certainty; advise clinician verification.',
].join('\n');

export function buildDeidentifiedPrompt(input: ClinicalAiCheckInput): string {
  const lines: string[] = ['De-identified patient clinical summary:'];
  if (input.ageYears != null) lines.push(`Age: ${input.ageYears} years`);
  if (input.sex) lines.push(`Gender: ${input.sex}`);
  lines.push(`Recorded allergies: ${input.allergies.length ? input.allergies.join(', ') : 'None recorded'}`);
  if (input.chronicConditions.length) {
    lines.push(`Chronic conditions: ${input.chronicConditions.join(', ')}`);
  }
  if (input.vitals?.bp) lines.push(`Blood pressure: ${input.vitals.bp} mmHg`);
  if (input.vitals?.temperature) lines.push(`Temperature: ${input.vitals.temperature} °C`);
  if (input.subjective) lines.push(`Subjective: ${input.subjective}`);
  if (input.objective) lines.push(`Objective: ${input.objective}`);
  if (input.assessment) lines.push(`Assessment / Diagnosis: ${input.assessment}`);
  if (input.plan) lines.push(`Plan: ${input.plan}`);
  if (input.prescriptions.length) {
    lines.push('Prescribed medicines:');
    for (const rx of input.prescriptions) {
      const parts = [rx.medicine];
      if (rx.dosage) parts.push(rx.dosage);
      if (rx.quantity) parts.push(`qty ${rx.quantity}`);
      if (rx.durationDays) parts.push(`${rx.durationDays} days`);
      lines.push(`- ${parts.join(' | ')}`);
    }
  } else {
    lines.push('Prescribed medicines: None listed');
  }
  return lines.join('\n');
}

function toStringList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((entry) => String(entry || '').trim())
      .filter(Boolean)
      .slice(0, 8);
  }
  if (typeof value === 'string' && value.trim()) return [value.trim()];
  return [];
}

export function parseClinicalAiResponse(raw: string): Pick<
  ClinicalAiCheckResult,
  'diagnosisReview' | 'redFlags' | 'prescriptionReview' | 'followUpSuggestions'
> {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    const parsed = JSON.parse(cleaned) as Record<string, unknown>;
    const diagnosisReview = toStringList(parsed.diagnosisReview);
    const redFlags = toStringList(parsed.redFlags);
    const prescriptionReview = toStringList(parsed.prescriptionReview);
    const followUpSuggestions = toStringList(parsed.followUpSuggestions);
    if (diagnosisReview.length || redFlags.length || prescriptionReview.length || followUpSuggestions.length) {
      return { diagnosisReview, redFlags, prescriptionReview, followUpSuggestions };
    }
  } catch {
    // Fall back to plain-text summary below.
  }
  const fallback = cleaned
    .split(/\r?\n+/)
    .map((line) => line.replace(/^[-*•]\s*/, '').trim())
    .filter(Boolean)
    .slice(0, 8);
  return {
    diagnosisReview: fallback.length ? fallback : ['No structured findings returned by AI provider.'],
    redFlags: [],
    prescriptionReview: [],
    followUpSuggestions: [],
  };
}

export class ClinicalAiService {
  private readonly providers: Record<AiProvider, AiProviderClient>;

  constructor(
    private readonly db: Database = pool,
    private readonly cipher: ClinicalAiSecretCipher = new ClinicalAiSecretCipher(),
    providers?: Partial<Record<AiProvider, AiProviderClient>>,
  ) {
    const openAi = providers?.OPENAI || new OpenAiCompatibleProvider();
    this.providers = {
      GEMINI: providers?.GEMINI || new GeminiAiProvider(),
      OPENAI: openAi,
      OPENAI_COMPATIBLE: providers?.OPENAI_COMPATIBLE || openAi,
    };
  }

  async getAdminSettings(ctx: Context): Promise<ClinicalAiSettingsView> {
    const { rows } = await this.db.query(
      'SELECT provider, model, base_url, api_key_hint, updated_at FROM tenant_ai_settings WHERE tenant_id=$1',
      [ctx.actor.tenantId],
    );
    const row = rows[0];
    if (!row) {
      return {
        configured: false,
        provider: 'GEMINI',
        model: defaultAiModels.GEMINI,
        baseUrl: null,
        maskedKey: null,
        updatedAt: null,
      };
    }
    return {
      configured: true,
      provider: row.provider as AiProvider,
      model: String(row.model),
      baseUrl: row.base_url ? String(row.base_url) : null,
      maskedKey: String(row.api_key_hint),
      updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null,
    };
  }

  async saveAdminSettings(ctx: Context, input: AiSettingsInput): Promise<ClinicalAiSettingsView> {
    const existing = await this.db.query(
      'SELECT id, api_key_encrypted, api_key_hint FROM tenant_ai_settings WHERE tenant_id=$1',
      [ctx.actor.tenantId],
    );
    if (!existing.rows[0] && !input.apiKey) {
      throw new DomainError('AI_KEY_REQUIRED', 'Enter an API key to enable AI clinical review.', 400);
    }
    const encrypted = input.apiKey
      ? this.cipher.encrypt(input.apiKey)
      : String(existing.rows[0].api_key_encrypted);
    const hint = input.apiKey ? maskApiKey(input.apiKey) : String(existing.rows[0].api_key_hint);
    const baseUrl = input.provider === 'OPENAI_COMPATIBLE' ? input.baseUrl : null;
    if (existing.rows[0]) {
      await this.db.query(
        'UPDATE tenant_ai_settings SET provider=$1, model=$2, base_url=$3, api_key_encrypted=$4, api_key_hint=$5, updated_by_user_id=$6, updated_at=UTC_TIMESTAMP(3) WHERE tenant_id=$7',
        [input.provider, input.model, baseUrl, encrypted, hint, ctx.actor.id, ctx.actor.tenantId],
      );
    } else {
      await this.db.query(
        'INSERT INTO tenant_ai_settings(tenant_id, provider, model, base_url, api_key_encrypted, api_key_hint, updated_by_user_id) VALUES($1,$2,$3,$4,$5,$6,$7)',
        [ctx.actor.tenantId, input.provider, input.model, baseUrl, encrypted, hint, ctx.actor.id],
      );
    }
    await this.db.query(
      'INSERT INTO audit_logs(tenant_id,branch_id,actor_id,action,entity_type,entity_id,request_id,metadata) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',
      [ctx.actor.tenantId, ctx.branchId, ctx.actor.id, 'UPDATE_AI_SETTINGS', 'tenant_ai_settings', ctx.actor.tenantId, ctx.requestId, '{}'],
    );
    return this.getAdminSettings(ctx);
  }

  async clearAdminSettings(ctx: Context): Promise<ClinicalAiSettingsView> {
    await this.db.query('DELETE FROM tenant_ai_settings WHERE tenant_id=$1', [ctx.actor.tenantId]);
    await this.db.query(
      'INSERT INTO audit_logs(tenant_id,branch_id,actor_id,action,entity_type,entity_id,request_id,metadata) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',
      [ctx.actor.tenantId, ctx.branchId, ctx.actor.id, 'CLEAR_AI_SETTINGS', 'tenant_ai_settings', ctx.actor.tenantId, ctx.requestId, '{}'],
    );
    return this.getAdminSettings(ctx);
  }

  async getClinicalStatus(ctx: Context): Promise<ClinicalAiStatusView> {
    const { rows } = await this.db.query(
      'SELECT provider, model FROM tenant_ai_settings WHERE tenant_id=$1',
      [ctx.actor.tenantId],
    );
    if (!rows[0]) return { configured: false };
    return {
      configured: true,
      provider: rows[0].provider as AiProvider,
      model: String(rows[0].model),
    };
  }

  async checkConsultation(ctx: Context, input: ClinicalAiCheckInput): Promise<ClinicalAiCheckResult> {
    const { rows } = await this.db.query(
      'SELECT provider, model, base_url, api_key_encrypted FROM tenant_ai_settings WHERE tenant_id=$1',
      [ctx.actor.tenantId],
    );
    const config = rows[0];
    if (!config) {
      throw new DomainError(
        'AI_NOT_CONFIGURED',
        'AI clinical review is not configured. Ask your administrator to enter an API key in Administration -> Clinic settings.',
        400,
      );
    }
    const provider = config.provider as AiProvider;
    const model = String(config.model);
    const baseUrl = config.base_url ? String(config.base_url) : null;
    const apiKey = this.cipher.decrypt(String(config.api_key_encrypted));
    const userPrompt = buildDeidentifiedPrompt(input);
    const raw = await this.providers[provider].review(SYSTEM_PROMPT, userPrompt, apiKey, model, baseUrl);
    const parsed = parseClinicalAiResponse(raw);
    await this.db.query(
      'INSERT INTO audit_logs(tenant_id,branch_id,actor_id,action,entity_type,entity_id,request_id,metadata) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',
      [ctx.actor.tenantId, ctx.branchId, ctx.actor.id, 'CLINICAL_AI_CHECK', 'clinical_ai', ctx.actor.tenantId, ctx.requestId, '{}'],
    );
    return {
      provider,
      model,
      checkedAt: new Date().toISOString(),
      ...parsed,
      disclaimer: CLINICAL_AI_DISCLAIMER,
    };
  }
}

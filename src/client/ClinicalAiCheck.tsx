import { useState, type RefObject } from 'react';
import { AlertTriangle, CheckCircle2, ClipboardCheck, ShieldAlert, Sparkles } from 'lucide-react';
import { api } from './api';
import { ErrorNotice, useResource } from './components';
import { useConfirm } from './Confirmation';
import { dateTime, type Patient } from './types';
import {
  aiProviderLabels,
  type ClinicalAiCheckResult,
  type ClinicalAiStatusView,
} from '../shared/clinical-ai';

interface RecordedPrescription {
  itemId: number;
  itemName?: string;
  dosage: string;
  quantity: number;
  durationDays?: number | null;
}

function ageFromDob(dob?: string): number | null {
  if (!dob) return null;
  const parsed = new Date(dob);
  if (Number.isNaN(parsed.getTime())) return null;
  const diff = Date.now() - parsed.getTime();
  const age = Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000));
  return age >= 0 && age <= 130 ? age : null;
}

export default function ClinicalAiCheck({
  containerRef,
  patient,
  recordedPrescriptions,
  medicines,
  role,
}: {
  containerRef: RefObject<HTMLDivElement | null>;
  patient?: Patient;
  recordedPrescriptions: RecordedPrescription[];
  medicines: Array<{ id: number; name: string }>;
  role: string;
}) {
  const confirm = useConfirm();
  const status = useResource<ClinicalAiStatusView>('/clinical/ai-status');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ClinicalAiCheckResult>();

  if (role !== 'DOCTOR' && role !== 'ADMIN') return null;

  async function runAiCheck() {
    if (busy) return;
    const consented = await confirm({
      title: 'Confirm AI clinical check?',
      message:
        'Only de-identified clinical data (age, gender, allergies, vitals, SOAP notes, and medicines — no patient name, IC/passport, or phone) will be sent to the clinic’s configured AI provider. AI output is decision support only and does not replace your clinical judgement. Confirm your consent for this check?',
      confirmLabel: 'I consent — run AI check',
    });
    if (!consented) return;
    setBusy(true);
    setError('');
    try {
      const form = containerRef.current?.querySelector('form');
      const data = form ? new FormData(form) : new FormData();
      const text = (name: string) => String(data.get(name) || '').trim();

      const unsavedPrescriptions = data.getAll('prescriptionRow').flatMap((rowId) => {
        const prefix = `prescription-${rowId}-`;
        const itemId = Number(text(`${prefix}itemId`));
        if (!itemId) return [];
        const medName =
          medicines.find((m) => m.id === itemId)?.name || `Medicine #${itemId}`;
        const dosage = text(`${prefix}dosage`);
        const durationDays = Number(data.get(`${prefix}durationDays`)) || undefined;
        const quantityPerDose = Number(data.get(`${prefix}quantityPerDose`)) || undefined;
        const frequencyPerDay = Number(data.get(`${prefix}frequencyPerDay`)) || undefined;
        const summary =
          dosage ||
          [
            quantityPerDose ? `${quantityPerDose} per serving` : '',
            frequencyPerDay ? `${frequencyPerDay} times/day` : '',
            durationDays ? `${durationDays} days` : '',
          ]
            .filter(Boolean)
            .join('; ');
        return [{ medicine: medName, dosage: summary, durationDays }];
      });

      const savedPrescriptions = recordedPrescriptions.map((rx) => ({
        medicine:
          rx.itemName ||
          medicines.find((m) => m.id === rx.itemId)?.name ||
          `Medicine #${rx.itemId}`,
        dosage: rx.dosage || '',
        quantity: rx.quantity || undefined,
        durationDays: rx.durationDays || undefined,
      }));

      const bp = text('bp');
      const temperature = text('temperature');

      const review = await api.post<ClinicalAiCheckResult>('/clinical/ai-check', {
        doctorConsentConfirmed: true,
        ageYears: ageFromDob(patient?.dateOfBirth),
        sex: patient?.sex || null,
        allergies: patient?.allergies || [],
        chronicConditions: patient?.conditions || [],
        vitals: bp || temperature ? { bp: bp || undefined, temperature: temperature || undefined } : undefined,
        subjective: text('subjective'),
        objective: text('objective'),
        assessment: text('assessment'),
        plan: text('plan'),
        prescriptions: [...savedPrescriptions, ...unsavedPrescriptions],
      });
      setResult(review);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'AI clinical check failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="ai-review-card" aria-label="AI clinical review">
      <div className="ai-review-head">
        <div>
          <h3>
            <Sparkles size={17} aria-hidden="true" />
            AI diagnosis &amp; prescription check
          </h3>
          <p className="form-help">
            Sends de-identified age, gender, allergies, vitals, SOAP notes, and medicines only (no
            patient name, IC, or phone).
          </p>
        </div>
        <button
          type="button"
          className="btn-prominent"
          disabled={busy || status.loading || !status.data?.configured}
          onClick={() => void runAiCheck()}
        >
          <Sparkles size={16} aria-hidden="true" />
          {busy ? 'Checking with AI…' : 'Check with AI'}
        </button>
      </div>

      {!status.loading && !status.data?.configured && (
        <p className="notice info" role="status">
          AI clinical check is not configured yet. Ask your administrator to enter an API key in{' '}
          <strong>Administration → Clinic settings</strong>.
        </p>
      )}

      {error && <ErrorNotice>{error}</ErrorNotice>}

      {busy && (
        <div className="ai-loading-overlay" role="status" aria-live="polite" aria-busy="true">
          <div className="ai-loading-dialog">
            <div className="ai-loading-orb" aria-hidden="true">
              <Sparkles size={26} />
            </div>
            <h4>Analysing clinical notes with AI…</h4>
            <p>
              Reviewing de-identified vitals, allergies, SOAP notes, and prescriptions for safety
              and diagnosis checks.
            </p>
            <div className="ai-loading-bars" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
          </div>
        </div>
      )}

      {result && (
        <div className="ai-review-body">
          <div className="ai-review-meta">
            <span>
              {aiProviderLabels[result.provider]} · {result.model}
            </span>
            <span>Checked {dateTime(result.checkedAt)}</span>
          </div>
          <div className="ai-review-grid">
            <div className="ai-review-section">
              <h4>
                <ClipboardCheck size={15} aria-hidden="true" />
                Diagnosis review
              </h4>
              <ul>
                {(result.diagnosisReview.length
                  ? result.diagnosisReview
                  : ['No additional diagnosis comments.']
                ).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="ai-review-section danger">
              <h4>
                <ShieldAlert size={15} aria-hidden="true" />
                Red flags &amp; safety
              </h4>
              <ul>
                {(result.redFlags.length
                  ? result.redFlags
                  : ['No critical red flags flagged from entered notes.']
                ).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="ai-review-section">
              <h4>
                <AlertTriangle size={15} aria-hidden="true" />
                Prescription &amp; allergy check
              </h4>
              <ul>
                {(result.prescriptionReview.length
                  ? result.prescriptionReview
                  : ['No prescription conflicts flagged.']
                ).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="ai-review-section">
              <h4>
                <CheckCircle2 size={15} aria-hidden="true" />
                Suggested follow-up
              </h4>
              <ul>
                {(result.followUpSuggestions.length
                  ? result.followUpSuggestions
                  : ['Standard safety-netting and follow-up as clinically indicated.']
                ).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
          <p className="ai-review-disclaimer">{result.disclaimer}</p>
        </div>
      )}
    </section>
  );
}

import { useEffect, useState } from 'react';
import { Sparkles, Trash2 } from 'lucide-react';
import { api } from './api';
import { ErrorNotice, Field, MutationForm, Panel, ResourceState, formText, useResource } from './components';
import { useConfirm } from './Confirmation';
import {
  aiProviderLabels,
  aiProviders,
  defaultAiModels,
  type AiProvider,
  type ClinicalAiSettingsView,
} from '../shared/clinical-ai';

export default function AiSettings() {
  const confirm = useConfirm();
  const settings = useResource<ClinicalAiSettingsView>('/admin/ai-settings');
  const [provider, setProvider] = useState<AiProvider>('GEMINI');
  const [model, setModel] = useState(defaultAiModels.GEMINI);
  const [baseUrl, setBaseUrl] = useState('');
  const [savedMessage, setSavedMessage] = useState('');
  const [clearError, setClearError] = useState('');
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    if (!settings.data) return;
    setProvider(settings.data.provider);
    setModel(settings.data.model);
    setBaseUrl(settings.data.baseUrl || '');
  }, [settings.data]);

  async function removeKey() {
    if (
      !(await confirm({
        title: 'Remove AI API key?',
        message: 'Doctors will no longer be able to run AI clinical checks until a new API key is saved.',
        confirmLabel: 'Remove key',
      }))
    ) {
      return;
    }
    setClearing(true);
    setClearError('');
    setSavedMessage('');
    try {
      await api.delete('/admin/ai-settings');
      settings.refresh();
      setSavedMessage('AI API key removed.');
    } catch (e) {
      setClearError(e instanceof Error ? e.message : 'Could not remove AI API key.');
    } finally {
      setClearing(false);
    }
  }

  return (
    <Panel
      title="AI clinical check"
      action={
        settings.data?.configured ? (
          <button
            type="button"
            className="secondary"
            disabled={clearing}
            onClick={() => void removeKey()}
          >
            <Trash2 size={16} aria-hidden="true" />
            {clearing ? 'Removing…' : 'Remove key'}
          </button>
        ) : undefined
      }
    >
      <p className="form-help">
        Configure an AI provider key so doctors can run de-identified diagnosis and prescription
        checks from Clinical workspace. Keys are encrypted on the server and never returned to
        browsers.
      </p>
      <ResourceState {...settings}>
        {settings.data && (
          <>
            <div className={`notice ${settings.data.configured ? 'success' : 'info'}`} role="status">
              <Sparkles size={16} aria-hidden="true" />
              <span>
                {settings.data.configured
                  ? `Configured: ${aiProviderLabels[settings.data.provider]} (${settings.data.model}) · Key ${settings.data.maskedKey}`
                  : 'Not configured yet. Enter a provider API key below to enable AI checks for doctors.'}
              </span>
            </div>
            <MutationForm
              key={`${settings.data.configured}:${settings.data.updatedAt || 'init'}`}
              label="Save AI settings"
              onSuccess={() => {
                settings.refresh();
                setSavedMessage('AI clinical check settings saved.');
              }}
              onSubmit={(f) => {
                setSavedMessage('');
                setClearError('');
                return api.put('/admin/ai-settings', {
                  provider,
                  model: formText(f, 'model'),
                  baseUrl: provider === 'OPENAI_COMPATIBLE' ? formText(f, 'baseUrl') : undefined,
                  apiKey: formText(f, 'apiKey') || undefined,
                });
              }}
            >
              <div className="form-grid">
                <Field label="AI provider">
                  <select
                    name="provider"
                    required
                    value={provider}
                    onChange={(event) => {
                      const next = event.target.value as AiProvider;
                      setProvider(next);
                      setModel(defaultAiModels[next]);
                    }}
                  >
                    {aiProviders.map((entry) => (
                      <option key={entry} value={entry}>
                        {aiProviderLabels[entry]}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Model name">
                  <input
                    name="model"
                    required
                    maxLength={120}
                    value={model}
                    onChange={(event) => setModel(event.target.value)}
                    placeholder={defaultAiModels[provider]}
                  />
                </Field>
                {provider === 'OPENAI_COMPATIBLE' && (
                  <Field
                    label="Base URL"
                    hint="Example: https://openrouter.ai/api/v1 or https://api.deepseek.com/v1"
                  >
                    <input
                      name="baseUrl"
                      type="url"
                      required
                      maxLength={255}
                      value={baseUrl}
                      onChange={(event) => setBaseUrl(event.target.value)}
                      placeholder="https://api.example.com/v1"
                    />
                  </Field>
                )}
                <Field
                  label={settings.data.configured ? 'Replace API key (optional)' : 'API key'}
                  hint={
                    settings.data.configured
                      ? `Leave blank to keep saved key (${settings.data.maskedKey}).`
                      : 'Stored encrypted on server; never exposed to browser clients.'
                  }
                >
                  <input
                    name="apiKey"
                    type="password"
                    autoComplete="off"
                    required={!settings.data.configured}
                    maxLength={512}
                    placeholder={settings.data.configured ? '••••••••••••' : 'Enter provider API key'}
                  />
                </Field>
              </div>
            </MutationForm>
          </>
        )}
      </ResourceState>
      {clearError && <ErrorNotice>{clearError}</ErrorNotice>}
      {savedMessage && (
        <p className="notice success" role="status">
          {savedMessage}
        </p>
      )}
    </Panel>
  );
}

import { useRef, useState } from 'react';
import { Trash2, Upload } from 'lucide-react';
import { api } from './api';
import { prepareLogo } from './logo-upload';
import { applyLogoBrandPalette } from './logo-palette';
import {
  ErrorNotice,
  Field,
  MutationForm,
  Panel,
  ResourceState,
  formText,
  useResource,
} from './components';
import type { Letterhead } from '../shared/letterhead';

export default function LetterheadSettings({ onSaved }: { onSaved?: () => void }) {
  const resource = useResource<Letterhead & { version: number }>('/admin/letterhead');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [logo, setLogo] = useState<string>();
  const [selectedFileName, setSelectedFileName] = useState('');
  const [error, setError] = useState('');
  const [savedMessage, setSavedMessage] = useState('');
  const [processing, setProcessing] = useState(false);
  const [removing, setRemoving] = useState(false);
  const logoDataUrl = logo ?? resource.data?.logoDataUrl ?? '';

  async function handleRemoveLogo() {
    if (!resource.data || removing || processing) return;
    setError('');
    setSavedMessage('');
    if (!resource.data.logoDataUrl) {
      setLogo('');
      setSelectedFileName('');
      applyLogoBrandPalette(null);
      return;
    }
    setRemoving(true);
    try {
      await api.put('/admin/letterhead', {
        version: resource.data.version,
        logoDataUrl: '',
        header: resource.data.header,
        address: resource.data.address,
        footer: resource.data.footer,
      });
      setLogo('');
      setSelectedFileName('');
      applyLogoBrandPalette(null);
      setSavedMessage('Clinic logo removed.');
      resource.refresh();
      onSaved?.();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not remove clinic logo.');
    } finally {
      setRemoving(false);
    }
  }

  return (
    <Panel title="Document letterhead">
      <ResourceState {...resource}>
        {resource.data && (
          <MutationForm
            key={resource.data.version}
            label="Save letterhead"
            disabled={processing || removing || !!error}
            disabledReason={
              processing
                ? 'Preparing logo…'
                : removing
                  ? 'Removing logo…'
                  : 'Choose a valid logo before saving.'
            }
            onSubmit={(form) =>
              api.put('/admin/letterhead', {
                version: resource.data!.version,
                logoDataUrl,
                header: formText(form, 'header'),
                address: formText(form, 'address'),
                footer: formText(form, 'footer'),
              })
            }
            onSuccess={() => {
              setSavedMessage('Letterhead saved.');
              setLogo(undefined);
              setSelectedFileName('');
              applyLogoBrandPalette(logoDataUrl || null);
              resource.refresh();
              onSaved?.();
            }}
          >
            <p className="form-help">
              New medical certificates, referral letters, lab requests and receipts use these
              clinic-wide details. The saved logo also appears in the staff portal and sets the app
              colour scheme. Issued records keep their saved letterhead.
            </p>
            <div className="field">
              <span>Clinic logo (PNG or JPEG)</span>
              <div className="file-upload-row">
                <input
                  ref={fileInputRef}
                  type="file"
                  className="sr-only"
                  accept="image/png,image/jpeg"
                  disabled={processing || removing}
                  onChange={async (event) => {
                    const file = event.target.files?.[0];
                    setError('');
                    setSavedMessage('');
                    if (!file) return;
                    const input = event.currentTarget;
                    setProcessing(true);
                    try {
                      const value = await prepareLogo(file);
                      setLogo(value);
                      setSelectedFileName(file.name);
                      applyLogoBrandPalette(value);
                    } catch (cause) {
                      setError(
                        cause instanceof Error
                          ? cause.message
                          : 'Logo could not be read. Choose the file again.',
                      );
                    } finally {
                      input.value = '';
                      setProcessing(false);
                    }
                  }}
                />
                <button
                  type="button"
                  className="secondary"
                  disabled={processing || removing}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={16} aria-hidden="true" />
                  {processing ? 'Preparing logo…' : 'Choose clinic logo'}
                </button>
                {selectedFileName && <small>{selectedFileName}</small>}
              </div>
              <small>
                PNG or JPEG, up to 10 MB. Images are resized automatically for document printing.
              </small>
            </div>
            {logoDataUrl && (
              <div className="logo-preview-row">
                <img
                  className="brand-logo"
                  src={logoDataUrl}
                  alt="Clinic logo preview"
                  style={{ maxHeight: 72 }}
                />
                <button
                  type="button"
                  className="secondary"
                  disabled={processing || removing}
                  onClick={() => void handleRemoveLogo()}
                >
                  <Trash2 size={16} aria-hidden="true" />
                  {removing ? 'Removing…' : 'Remove logo'}
                </button>
              </div>
            )}
            {error && <ErrorNotice>{error}</ErrorNotice>}
            <div className="form-grid">
              <Field label="Header / contact details">
                <textarea
                  name="header"
                  maxLength={500}
                  defaultValue={resource.data.header}
                  onChange={() => setSavedMessage('')}
                />
              </Field>
              <Field label="Letterhead address">
                <textarea
                  name="address"
                  maxLength={1000}
                  defaultValue={resource.data.address}
                  onChange={() => setSavedMessage('')}
                />
                <small>Leave blank to use each branch’s address.</small>
              </Field>
              <Field label="Footer">
                <textarea
                  name="footer"
                  maxLength={500}
                  defaultValue={resource.data.footer}
                  onChange={() => setSavedMessage('')}
                />
              </Field>
            </div>
          </MutationForm>
        )}
      </ResourceState>
      {savedMessage && (
        <p className="notice success" role="status">
          {savedMessage}
        </p>
      )}
    </Panel>
  );
}

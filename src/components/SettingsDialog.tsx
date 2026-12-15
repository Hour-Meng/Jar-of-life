import { useState, type ChangeEvent } from 'react';
import { Download, Sparkles, Trash2, Upload } from 'lucide-react';
import type { JarSettings, SurfaceMode } from '../types/jar';
import { NativeDialog } from './NativeDialog';

interface SettingsDialogProps {
  open: boolean;
  onClose: () => void;
  settings: JarSettings;
  year: number;
  hasSampleEntries: boolean;
  onUpdateSettings: (next: JarSettings) => Promise<void>;
  onLoadSampleYear: (fullYear: boolean) => Promise<void>;
  onClearSampleEntries: () => Promise<void>;
  onExportArchive: () => Promise<void>;
  onImportArchive: (rawJson: string) => Promise<number>;
  onEraseAll: () => Promise<void>;
}

export function SettingsDialog({
  open,
  onClose,
  settings,
  year,
  hasSampleEntries,
  onUpdateSettings,
  onLoadSampleYear,
  onClearSampleEntries,
  onExportArchive,
  onImportArchive,
  onEraseAll,
}: SettingsDialogProps) {
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [eraseText, setEraseText] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleImport(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const text = await file.text();
      const count = await onImportArchive(text);
      setStatusMessage(`Imported ${count} entries into your local IndexedDB jar.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to import JSON archive.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  }

  async function handleSample(fullYear: boolean) {
    setBusy(true);
    setErrorMessage(null);
    try {
      await onLoadSampleYear(fullYear);
      setStatusMessage(
        fullYear
          ? `Loaded a complete ${year} demo jar (365/366 filled) so you can inspect full capacity and Wrapped.`
          : `Loaded a 240+ day demo dataset for ${year}.`,
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      titleId="settings-dialog-title"
      title="Archive & Self-Host Settings"
      subtitle="100% local-first browser storage · zero external tracking · portable JSON backups"
      size="medium"
    >
      <div className="settings-stack">
        <section className="settings-group">
          <h2 className="section-subhead">Personalization & Display</h2>
          <div className="composer-row">
            <div className="field">
              <label htmlFor="settings-owner" className="field__label">
                Archivist name (optional)
              </label>
              <input
                id="settings-owner"
                type="text"
                className="field__control"
                value={settings.ownerName}
                placeholder="Shown on your Wrapped poster"
                onChange={(e) =>
                  void onUpdateSettings({ ...settings, ownerName: e.target.value })
                }
              />
            </div>

            <div className="field">
              <label htmlFor="settings-surface" className="field__label">
                Paper surface mode
              </label>
              <select
                id="settings-surface"
                className="field__control"
                value={settings.surfaceMode}
                onChange={(e) =>
                  void onUpdateSettings({
                    ...settings,
                    surfaceMode: e.target.value as SurfaceMode,
                  })
                }
              >
                <option value="auto">Auto (follows seasonal/event calendar)</option>
                <option value="light">Daylight Archival Paper</option>
                <option value="dark">Evening Study Ink</option>
              </select>
            </div>
          </div>

          <label className="checkbox-row" htmlFor="settings-reduce-motion">
            <input
              id="settings-reduce-motion"
              type="checkbox"
              checked={settings.reduceSceneMotion}
              onChange={(e) =>
                void onUpdateSettings({ ...settings, reduceSceneMotion: e.target.checked })
              }
            />
            <span>Reduce 3D ambient particles & glass shatter animation</span>
          </label>
        </section>

        <section className="settings-group">
          <h2 className="section-subhead">Sample Year Demo (for Open-Source Testing)</h2>
          <p className="seasons-panel__hint">
            Want to see a completely filled 3D jar, Polaroid stack, and Jan–Dec Wrapped immediately?
            Load curated sample data below (kept tagged so you can remove it anytime without
            touching your own entries).
          </p>
          <div className="settings-actions">
            <button
              type="button"
              className="btn btn--quiet btn--compact"
              disabled={busy}
              onClick={() => void handleSample(false)}
            >
              <Sparkles size={16} strokeWidth={2} aria-hidden="true" />
              <span>Load 240+ day sample</span>
            </button>
            <button
              type="button"
              className="btn btn--quiet btn--compact"
              disabled={busy}
              onClick={() => void handleSample(true)}
            >
              <span>Fill entire {year} (100%)</span>
            </button>
            {hasSampleEntries && (
              <button
                type="button"
                className="btn btn--quiet btn--compact"
                disabled={busy}
                onClick={() => {
                  void onClearSampleEntries().then(() =>
                    setStatusMessage('Removed sample demo entries; your personal entries remain intact.'),
                  );
                }}
              >
                <span>Clear sample entries</span>
              </button>
            )}
          </div>
        </section>

        <section className="settings-group">
          <h2 className="section-subhead">Portable JSON Backups</h2>
          <div className="settings-actions">
            <button
              type="button"
              className="btn btn--quiet btn--compact"
              onClick={() => void onExportArchive()}
            >
              <Download size={16} strokeWidth={2} aria-hidden="true" />
              <span>Export JSON backup</span>
            </button>

            <label htmlFor="import-json-input" className="btn btn--quiet btn--compact file-btn">
              <Upload size={16} strokeWidth={2} aria-hidden="true" />
              <span>Import JSON backup</span>
              <input
                id="import-json-input"
                type="file"
                accept="application/json,.json"
                className="visually-hidden"
                onChange={handleImport}
              />
            </label>
          </div>
        </section>

        <section className="settings-group">
          <h2 className="section-subhead">Optional LLM Recap Enhancer (BYOK / Local Ollama)</h2>
          <p className="seasons-panel__hint">
            Year-end clustering and judgment work 100% offline using built-in TF-IDF similarity.
            Optionally connect an OpenAI-compatible or local Ollama endpoint for custom prose.
          </p>

          <label className="checkbox-row" htmlFor="settings-ai-enabled">
            <input
              id="settings-ai-enabled"
              type="checkbox"
              checked={settings.aiConfig.enabled}
              onChange={(e) =>
                void onUpdateSettings({
                  ...settings,
                  aiConfig: { ...settings.aiConfig, enabled: e.target.checked },
                })
              }
            />
            <span>Enable optional AI prose refinement in Wrapped Theater</span>
          </label>

          {settings.aiConfig.enabled && (
            <div className="composer-row">
              <div className="field">
                <label htmlFor="ai-endpoint" className="field__label">
                  Chat completions endpoint
                </label>
                <input
                  id="ai-endpoint"
                  type="url"
                  className="field__control"
                  value={settings.aiConfig.endpointUrl}
                  onChange={(e) =>
                    void onUpdateSettings({
                      ...settings,
                      aiConfig: { ...settings.aiConfig, endpointUrl: e.target.value },
                    })
                  }
                />
              </div>

              <div className="field">
                <label htmlFor="ai-model" className="field__label">
                  Model name
                </label>
                <input
                  id="ai-model"
                  type="text"
                  className="field__control"
                  value={settings.aiConfig.model}
                  onChange={(e) =>
                    void onUpdateSettings({
                      ...settings,
                      aiConfig: { ...settings.aiConfig, model: e.target.value },
                    })
                  }
                />
              </div>

              <div className="field">
                <label htmlFor="ai-key" className="field__label">
                  Bearer key (optional for Ollama)
                </label>
                <input
                  id="ai-key"
                  type="password"
                  autoComplete="off"
                  className="field__control"
                  value={settings.aiConfig.apiKey}
                  onChange={(e) =>
                    void onUpdateSettings({
                      ...settings,
                      aiConfig: { ...settings.aiConfig, apiKey: e.target.value },
                    })
                  }
                />
              </div>
            </div>
          )}
        </section>

        <section className="settings-group settings-group--danger">
          <h2 className="section-subhead">Danger Zone</h2>
          <p className="seasons-panel__hint">
            Irreversibly erase every entry and photograph stored in this browser. Type{' '}
            <code>ERASE</code> to confirm.
          </p>
          <div className="danger-row">
            <label htmlFor="erase-confirm" className="visually-hidden">
              Type ERASE to enable wiping all entries
            </label>
            <input
              id="erase-confirm"
              type="text"
              className="field__control"
              value={eraseText}
              placeholder="Type ERASE"
              onChange={(e) => setEraseText(e.target.value)}
            />
            <button
              type="button"
              className="btn btn--quiet"
              disabled={eraseText !== 'ERASE'}
              onClick={() => {
                void onEraseAll().then(() => {
                  setEraseText('');
                  setStatusMessage('Local archive wiped clean.');
                });
              }}
            >
              <Trash2 size={16} strokeWidth={2} aria-hidden="true" />
              <span>Erase local jar</span>
            </button>
          </div>
        </section>

        {statusMessage && (
          <p className="form-success" role="status">
            {statusMessage}
          </p>
        )}
        {errorMessage && (
          <p className="form-error" role="alert">
            {errorMessage}
          </p>
        )}
      </div>
    </NativeDialog>
  );
}

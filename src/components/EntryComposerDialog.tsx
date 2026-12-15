import { useEffect, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from 'react';
import { Crown, ImagePlus, Lock, Trash2 } from 'lucide-react';
import { formatReadableDate, formatShortDate, parsePlainDate } from '../calendar/temporal';
import { processUploadedPhoto } from '../storage/imageProcessor';
import type { ClockState, JarEntry, JarMood, JarPhoto } from '../types/jar';
import { NativeDialog } from './NativeDialog';

const MOOD_OPTIONS: { value: JarMood; label: string }[] = [
  { value: 'craft', label: 'Craft & Work' },
  { value: 'milestone', label: 'Milestone' },
  { value: 'kinship', label: 'Kinship' },
  { value: 'motion', label: 'Movement' },
  { value: 'wonder', label: 'Wonder' },
  { value: 'quiet', label: 'Quiet Note' },
];

interface EntryComposerDialogProps {
  open: boolean;
  onClose: () => void;
  clock: ClockState;
  yearEntries: JarEntry[];
  editingEntry: JarEntry | null;
  initialDate?: string;
  isLocked: boolean;
  onSave: (entry: JarEntry) => Promise<void>;
  onSelectRecent: (entry: JarEntry) => void;
  onOpenChronicle: () => void;
}

export function EntryComposerDialog({
  open,
  onClose,
  clock,
  yearEntries,
  editingEntry,
  initialDate,
  isLocked,
  onSave,
  onSelectRecent,
  onOpenChronicle,
}: EntryComposerDialogProps) {
  const [date, setDate] = useState(initialDate ?? clock.plainDate);
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [mood, setMood] = useState<JarMood>('craft');
  const [isGolden, setIsGolden] = useState(false);
  const [photo, setPhoto] = useState<JarPhoto | undefined>(undefined);
  const [photoAlt, setPhotoAlt] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const uniqueDaysFilled = new Set(yearEntries.map((e) => e.date)).size;
  const fillPercent = Math.min(100, Math.round((uniqueDaysFilled / clock.daysInYear) * 100));
  const recentSlips = yearEntries.toSorted((a, b) => b.date.localeCompare(a.date)).slice(0, 4);

  useEffect(() => {
    if (!open) return;
    if (editingEntry) {
      setDate(editingEntry.date);
      setTitle(editingEntry.title ?? '');
      setText(editingEntry.text);
      setMood(editingEntry.mood);
      setIsGolden(Boolean(editingEntry.isGolden));
      setPhoto(editingEntry.photo);
      setPhotoAlt(editingEntry.photo?.alt ?? '');
    } else {
      setDate(initialDate ?? clock.plainDate);
      setTitle('');
      setText('');
      setMood('craft');
      setIsGolden(false);
      setPhoto(undefined);
      setPhotoAlt('');
    }
    setError(null);
  }, [open, editingEntry, initialDate, clock.plainDate]);

  const minDate = `${clock.year}-01-01`;
  const maxDate = clock.plainDate;

  async function handlePhotoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoLoading(true);
    setError(null);
    try {
      const processed = await processUploadedPhoto(file, photoAlt);
      setPhoto(processed);
      if (!photoAlt.trim()) setPhotoAlt(processed.alt);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not read that image. Try a JPEG, PNG, or WebP photograph.',
      );
    } finally {
      setPhotoLoading(false);
      e.target.value = '';
    }
  }

  async function submitEntry() {
    if (isLocked) {
      setError('This jar is sealed for the New Year countdown and cannot be edited.');
      return;
    }
    const trimmedText = text.trim();
    if (!trimmedText && !photo) {
      setError('Write a paragraph, attach a photograph, or add both before sealing into the jar.');
      return;
    }

    let pd;
    try {
      pd = parsePlainDate(date);
    } catch {
      setError('Enter a valid calendar date inside this year.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const nowIso = new Date().toISOString();
      const updatedPhoto = photo
        ? {
            ...photo,
            alt: photoAlt.trim() || photo.alt,
          }
        : undefined;

      const entry: JarEntry = {
        id: editingEntry?.id ?? `entry-${crypto.randomUUID()}`,
        date: pd.toString(),
        year: pd.year,
        month: pd.month,
        day: pd.day,
        dayOfYear: pd.dayOfYear,
        title: title.trim() || undefined,
        text: trimmedText,
        photo: updatedPhoto,
        mood,
        isGolden: isGolden || undefined,
        isSample: false,
        createdAt: editingEntry?.createdAt ?? nowIso,
        updatedAt: nowIso,
      };
      await onSave(entry);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not save this entry locally. Please try again.',
      );
    } finally {
      setSaving(false);
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    void submitEntry();
  }

  function handleTextareaKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
      e.preventDefault();
      void submitEntry();
    }
  }

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      titleId="composer-dialog-title"
      title={editingEntry ? 'Edit Jar Slip' : 'Add Note to Jar'}
      subtitle={formatReadableDate(date)}
      size="drawer"
    >
      <div className="drawer-stack">
        <div className="ledger__meter">
          <div className="ledger__meter-top">
            <span>{clock.year} jar fill</span>
            <strong className="ledger__meter-count">
              {uniqueDaysFilled} / {clock.daysInYear} days ({fillPercent}%)
            </strong>
          </div>
          <progress
            className="ledger__progress"
            value={uniqueDaysFilled}
            max={clock.daysInYear}
            aria-label="Annual jar fill progress"
          />
        </div>

        {isLocked ? (
          <div className="notice-banner" role="alert">
            <Lock size={18} strokeWidth={2} aria-hidden="true" />
            <p>
              Editing is locked during the final 10-minute countdown to {clock.year + 1}. Your
              archive opens automatically at midnight.
            </p>
          </div>
        ) : (
          <form className="composer-form" onSubmit={handleFormSubmit} noValidate>
            <div className="composer-row">
              <div className="field">
                <label htmlFor="entry-date" className="field__label">
                  Calendar date
                </label>
                <input
                  id="entry-date"
                  type="date"
                  className="field__control"
                  value={date}
                  min={minDate}
                  max={maxDate}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
                <span className="field__hint">Default is today; backfill earlier days in {clock.year}.</span>
              </div>

              <div className="field">
                <label htmlFor="entry-mood" className="field__label">
                  Memory category
                </label>
                <select
                  id="entry-mood"
                  className="field__control"
                  value={mood}
                  onChange={(e) => setMood(e.target.value as JarMood)}
                >
                  {MOOD_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <span className="field__hint">Sets the wax seal color inside the glass.</span>
              </div>
            </div>

            <div className="field">
              <label htmlFor="entry-title" className="field__label">
                Headline (optional)
              </label>
              <input
                id="entry-title"
                type="text"
                className="field__control"
                value={title}
                maxLength={90}
                placeholder="e.g. Finished the autumn trail 10K"
                onChange={(e) => setTitle(e.target.value)}
                autoFocus
              />
              <span className="field__hint">Shown when hovering this slip inside the jar.</span>
            </div>

            <label className={`golden-toggle ${isGolden ? 'is-active' : ''}`} htmlFor="entry-golden">
              <input
                id="entry-golden"
                type="checkbox"
                checked={isGolden}
                onChange={(e) => setIsGolden(e.target.checked)}
              />
              <span className="golden-toggle__copy">
                <span className="golden-toggle__title">
                  <Crown size={16} strokeWidth={2} aria-hidden="true" />
                  <span>Golden Card · Most important memory</span>
                </span>
                <span className="golden-toggle__hint">
                  Gleams in gold inside the 3D jar and appears first in this month’s Wrapped chapter.
                </span>
              </span>
            </label>

            <div className="field">
              <label htmlFor="entry-paragraph" className="field__label">
                What did you achieve or appreciate?
              </label>
              <textarea
                id="entry-paragraph"
                className="field__control field__textarea"
                rows={4}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={handleTextareaKeyDown}
                placeholder="Write a sentence or a full paragraph — or leave blank if uploading only a photograph."
              />
              <span className="field__hint">
                Cmd/Ctrl + Enter drops your slip directly into the jar.
              </span>
            </div>

            <div className="field">
              <span className="field__label">Photograph (optional)</span>
              {photo ? (
                <div className="photo-preview">
                  <img
                    src={photo.dataUrl}
                    alt={photoAlt || photo.alt}
                    width={photo.width}
                    height={photo.height}
                    className="photo-preview__img"
                  />
                  <div className="photo-preview__meta">
                    <label htmlFor="entry-photo-alt" className="field__label">
                      Photo caption / description
                    </label>
                    <input
                      id="entry-photo-alt"
                      type="text"
                      className="field__control"
                      value={photoAlt}
                      onChange={(e) => setPhotoAlt(e.target.value)}
                      placeholder="Describe this photo for your archive and screen readers"
                    />
                    <button
                      type="button"
                      className="btn btn--quiet btn--compact"
                      onClick={() => {
                        setPhoto(undefined);
                        setPhotoAlt('');
                      }}
                    >
                      <Trash2 size={16} strokeWidth={2} aria-hidden="true" />
                      <span>Remove photo</span>
                    </button>
                  </div>
                </div>
              ) : (
                <label htmlFor="entry-photo-input" className="file-drop">
                  <ImagePlus size={20} strokeWidth={2} aria-hidden="true" />
                  <span>{photoLoading ? 'Compressing photograph…' : 'Attach a photograph (JPEG, PNG, WebP)'}</span>
                  <input
                    id="entry-photo-input"
                    type="file"
                    accept="image/*"
                    className="visually-hidden"
                    onChange={handlePhotoUpload}
                    disabled={photoLoading}
                  />
                </label>
              )}
            </div>

            {error && (
              <div className="form-error" role="alert">
                <span aria-hidden="true">!</span>
                <span>{error}</span>
              </div>
            )}

            <div className="composer-actions">
              <button type="button" className="btn btn--quiet" onClick={onClose}>
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn--accent"
                disabled={saving || photoLoading}
              >
                {saving
                  ? 'Sealing…'
                  : editingEntry
                    ? 'Save changes'
                    : 'Drop into jar'}
              </button>
            </div>
          </form>
        )}

        {recentSlips.length > 0 && (
          <div className="ledger__recent">
            <div className="ledger__recent-head">
              <h2 className="ledger__section-label">Recent slips in the glass</h2>
              <button
                type="button"
                className="text-link"
                onClick={() => {
                  onClose();
                  onOpenChronicle();
                }}
              >
                View all ({yearEntries.length})
              </button>
            </div>
            <ul className="recent-list">
              {recentSlips.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`recent-row ${item.isGolden ? 'recent-row--golden' : ''}`}
                    onClick={() => {
                      onClose();
                      onSelectRecent(item);
                    }}
                  >
                    <span className="recent-row__date mono-num">
                      {item.isGolden && <Crown size={12} strokeWidth={2.2} aria-hidden="true" />}{' '}
                      {formatShortDate(item.date)}
                    </span>
                    <span className="recent-row__text">
                      {item.title || item.text.slice(0, 62) || item.photo?.alt || 'Photograph'}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </NativeDialog>
  );
}

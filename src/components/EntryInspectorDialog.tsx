import { Calendar, Crown, Edit3, Lock, Trash2 } from 'lucide-react';
import { formatReadableDate } from '../calendar/temporal';
import type { JarEntry } from '../types/jar';
import { NativeDialog } from './NativeDialog';

interface EntryInspectorDialogProps {
  entry: JarEntry | null;
  onClose: () => void;
  isLocked: boolean;
  onEdit: (entry: JarEntry) => void;
  onDelete: (entry: JarEntry) => void;
}

export function EntryInspectorDialog({
  entry,
  onClose,
  isLocked,
  onEdit,
  onDelete,
}: EntryInspectorDialogProps) {
  return (
    <NativeDialog
      open={Boolean(entry)}
      onClose={onClose}
      titleId="inspector-dialog-title"
      title={entry?.title || (entry ? formatReadableDate(entry.date) : 'Jar Memory')}
      subtitle={entry ? `Day ${entry.dayOfYear} · ${formatReadableDate(entry.date)} · ${entry.mood}` : undefined}
      size="medium"
    >
      {entry && (
        <div className={`inspector ${entry.isGolden ? 'inspector--golden' : ''}`}>
          {entry.photo && (
            <figure className="inspector__figure">
              <img
                src={entry.photo.dataUrl}
                alt={entry.photo.alt}
                width={entry.photo.width}
                height={entry.photo.height}
                className="inspector__img"
              />
              <figcaption className="inspector__caption">{entry.photo.alt}</figcaption>
            </figure>
          )}

          {entry.text.trim() ? (
            <p className="inspector__prose">{entry.text}</p>
          ) : (
            <p className="inspector__prose inspector__prose--muted">
              Photographic entry — no accompanying text paragraph.
            </p>
          )}

          <div className="inspector__meta">
            {entry.isGolden && (
              <span className="golden-badge">
                <Crown size={12} strokeWidth={2.2} aria-hidden="true" />
                <span>Golden Card · Most important</span>
              </span>
            )}
            <span className="inspector__chip">
              <Calendar size={16} strokeWidth={2} aria-hidden="true" />
              <span>{entry.date}</span>
            </span>
            {entry.isSample && <span className="inspector__chip">Sample demo entry</span>}
          </div>

          <div className="inspector__actions">
            {isLocked ? (
              <span className="lock-note">
                <Lock size={16} strokeWidth={2} aria-hidden="true" />
                <span>Sealed for year-end countdown</span>
              </span>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn--quiet"
                  onClick={() => {
                    onClose();
                    onDelete(entry);
                  }}
                >
                  <Trash2 size={16} strokeWidth={2} aria-hidden="true" />
                  <span>Remove</span>
                </button>
                <button
                  type="button"
                  className="btn btn--accent"
                  onClick={() => {
                    onClose();
                    onEdit(entry);
                  }}
                >
                  <Edit3 size={16} strokeWidth={2} aria-hidden="true" />
                  <span>Edit slip</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </NativeDialog>
  );
}

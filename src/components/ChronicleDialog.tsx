import { useMemo, useState } from 'react';
import { Camera, Crown, Plus, Search } from 'lucide-react';
import { formatShortDate, getMonthName, getShortMonthName } from '../calendar/temporal';
import type { ClockState, JarEntry } from '../types/jar';
import { NativeDialog } from './NativeDialog';

interface ChronicleDialogProps {
  open: boolean;
  onClose: () => void;
  entries: JarEntry[];
  clock: ClockState;
  isLocked: boolean;
  onSelectEntry: (entry: JarEntry) => void;
  onCreateForDate: (date: string) => void;
}

export function ChronicleDialog({
  open,
  onClose,
  entries,
  clock,
  isLocked,
  onSelectEntry,
  onCreateForDate,
}: ChronicleDialogProps) {
  const [query, setQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | 'golden' | 'photo' | 'text'>('all');
  const [selectedMonth, setSelectedMonth] = useState<number | 'all'>('all');

  const monthCounts = useMemo(() => {
    const counts = new Array<number>(12).fill(0);
    for (const e of entries) {
      if (e.month >= 1 && e.month <= 12) counts[e.month - 1] += 1;
    }
    return counts;
  }, [entries]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries
      .filter((e) => {
        if (selectedMonth !== 'all' && e.month !== selectedMonth) return false;
        if (kindFilter === 'golden' && !e.isGolden) return false;
        if (kindFilter === 'photo' && !e.photo) return false;
        if (kindFilter === 'text' && e.photo && !e.text.trim()) return false;
        if (q) {
          const hay = `${e.title ?? ''} ${e.text} ${e.date} ${e.mood} ${e.photo?.alt ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .toSorted((a, b) => b.date.localeCompare(a.date));
  }, [entries, query, kindFilter, selectedMonth]);

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      titleId="chronicle-dialog-title"
      title={`${clock.year} Chronicle`}
      subtitle={`${entries.length} of ${clock.daysInYear} days preserved across ${
        monthCounts.filter((c) => c > 0).length
      } months`}
      size="wide"
    >
      <div className="chronicle">
        <div className="chronicle__months" role="group" aria-label="Filter by month">
          <button
            type="button"
            className={`month-chip ${selectedMonth === 'all' ? 'is-active' : ''}`}
            onClick={() => setSelectedMonth('all')}
          >
            All ({entries.length})
          </button>
          {monthCounts.map((count, idx) => {
            const month = idx + 1;
            return (
              <button
                key={month}
                type="button"
                className={`month-chip ${selectedMonth === month ? 'is-active' : ''}`}
                onClick={() => setSelectedMonth(month)}
              >
                <span>{getShortMonthName(month)}</span>
                <span className="mono-num">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="chronicle__toolbar">
          <search className="chronicle__search">
            <label htmlFor="chronicle-search-input" className="visually-hidden">
              Search memories
            </label>
            <Search size={16} strokeWidth={2} aria-hidden="true" className="chronicle__search-icon" />
            <input
              id="chronicle-search-input"
              type="search"
              className="field__control chronicle__search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search words, dates, or photo captions…"
            />
          </search>

          <div className="chronicle__kinds" role="group" aria-label="Entry type filter">
            <button
              type="button"
              className={`btn btn--quiet btn--compact ${kindFilter === 'all' ? 'is-selected' : ''}`}
              onClick={() => setKindFilter('all')}
            >
              All
            </button>
            <button
              type="button"
              className={`btn btn--quiet btn--compact ${kindFilter === 'golden' ? 'is-selected' : ''}`}
              onClick={() => setKindFilter('golden')}
            >
              <Crown size={16} strokeWidth={2} aria-hidden="true" />
              <span>Golden</span>
            </button>
            <button
              type="button"
              className={`btn btn--quiet btn--compact ${kindFilter === 'photo' ? 'is-selected' : ''}`}
              onClick={() => setKindFilter('photo')}
            >
              <Camera size={16} strokeWidth={2} aria-hidden="true" />
              <span>Photos</span>
            </button>
            <button
              type="button"
              className={`btn btn--quiet btn--compact ${kindFilter === 'text' ? 'is-selected' : ''}`}
              onClick={() => setKindFilter('text')}
            >
              <span>Written</span>
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="empty-state">
            <p className="empty-state__title">
              {entries.length === 0 ? `Your ${clock.year} jar is empty.` : 'No entries match this filter.'}
            </p>
            <p className="empty-state__desc">
              {entries.length === 0
                ? 'Start with one honest sentence or photograph from today.'
                : 'Clear the search filter or log a memory for this month.'}
            </p>
            {!isLocked && (
              <button
                type="button"
                className="btn btn--accent"
                onClick={() => {
                  onClose();
                  onCreateForDate(
                    selectedMonth === 'all'
                      ? clock.plainDate
                      : `${clock.year}-${String(selectedMonth).padStart(2, '0')}-01`,
                  );
                }}
              >
                <Plus size={16} strokeWidth={2} aria-hidden="true" />
                <span>
                  {selectedMonth === 'all'
                    ? 'Add today’s entry'
                    : `Log in ${getMonthName(selectedMonth)}`}
                </span>
              </button>
            )}
          </div>
        ) : (
          <ul className="chronicle__list">
            {filtered.map((entry) => (
              <li key={entry.id} className="chronicle__item">
                <button
                  type="button"
                  className={`chronicle__card ${entry.isGolden ? 'chronicle__card--golden' : ''}`}
                  onClick={() => {
                    onClose();
                    onSelectEntry(entry);
                  }}
                >
                  {entry.photo && (
                    <img
                      src={entry.photo.thumbUrl}
                      alt={entry.photo.alt}
                      width={88}
                      height={88}
                      loading="lazy"
                      className="chronicle__thumb"
                    />
                  )}
                  <div className="chronicle__copy">
                    <div className="chronicle__meta">
                      <span className="mono-num">{formatShortDate(entry.date)}</span>
                      <span>{entry.mood}</span>
                      {entry.isGolden && (
                        <span className="golden-badge">
                          <Crown size={12} strokeWidth={2.2} aria-hidden="true" />
                          <span>Golden Card</span>
                        </span>
                      )}
                    </div>
                    {entry.title && <h2 className="chronicle__item-title">{entry.title}</h2>}
                    <p className="chronicle__excerpt">
                      {entry.text.trim() || entry.photo?.alt || 'Photographic entry'}
                    </p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </NativeDialog>
  );
}

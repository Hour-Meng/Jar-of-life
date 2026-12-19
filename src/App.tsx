import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Globe,
  Lock,
  Menu,
  Plus,
  Settings,
  Sparkles,
  Undo2,
  X,
} from 'lucide-react';
import { computeClockState, formatShortDate } from './calendar/temporal';
import { resolveAtmosphereForDate } from './calendar/worldEvents';
import { ChronicleDialog } from './components/ChronicleDialog';
import { EntryComposerDialog } from './components/EntryComposerDialog';
import { EntryInspectorDialog } from './components/EntryInspectorDialog';
import { JarStage } from './components/JarStage';
import { SeasonsDialog } from './components/SeasonsDialog';
import { SettingsDialog } from './components/SettingsDialog';
import { WrappedTheaterDialog } from './components/WrappedTheaterDialog';
import {
  clearAllEntries,
  clearSampleEntries,
  DEFAULT_SETTINGS,
  deleteEntryById,
  exportArchiveJson,
  importArchiveJson,
  loadAllEntries,
  loadExplodedYears,
  loadSettings,
  markYearExploded,
  saveEntry,
  saveManyEntries,
  saveSettings,
  unmarkYearExploded,
} from './storage/jarDb';
import { generateSampleYearEntries } from './storage/sampleYear';
import type { JarEntry, JarSettings } from './types/jar';

type ActiveModal =
  | null
  | 'composer'
  | 'chronicle'
  | 'seasons'
  | 'wrapped'
  | 'settings';

export function App() {
  const [entries, setEntries] = useState<JarEntry[]>([]);
  const [settings, setSettings] = useState<JarSettings>(DEFAULT_SETTINGS);
  const [explodedYears, setExplodedYears] = useState<number[]>([]);
  const [viewingYear, setViewingYear] = useState<number | undefined>(undefined);
  const [loaded, setLoaded] = useState(false);

  const [simOffsetMs, setSimOffsetMs] = useState(0);
  const simBaseTimeRef = useRef<number | null>(null);
  const [tickCount, setTickCount] = useState(0);

  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<JarEntry | null>(null);
  const [composerInitialDate, setComposerInitialDate] = useState<string | undefined>(undefined);
  const [inspectedEntry, setInspectedEntry] = useState<JarEntry | null>(null);
  const inspectedEntryRef = useRef<JarEntry | null>(null);
  inspectedEntryRef.current = inspectedEntry;
  const [newlyAddedId, setNewlyAddedId] = useState<string | undefined>(undefined);

  const [undoEntry, setUndoEntry] = useState<JarEntry | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  const [systemReducedMotion, setSystemReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setSystemReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([loadAllEntries(), loadSettings(), loadExplodedYears()]).then(
      ([loadedEntries, loadedSettings, loadedExploded]) => {
        if (!active) return;
        setEntries(loadedEntries);
        setSettings(loadedSettings);
        setExplodedYears(loadedExploded);
        setLoaded(true);
      },
    );
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (settings.simulatedDateTime) {
      simBaseTimeRef.current = Date.now();
      setSimOffsetMs(0);
    } else {
      simBaseTimeRef.current = null;
      setSimOffsetMs(0);
    }
  }, [settings.simulatedDateTime]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setTickCount((c) => c + 1);
      if (simBaseTimeRef.current !== null) {
        setSimOffsetMs(Date.now() - simBaseTimeRef.current);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const prevPhaseRef = useRef<string>('active');
  const prevYearRef = useRef<number | null>(null);

  const effectiveSimulatedIso = useMemo(() => {
    if (!settings.simulatedDateTime) return null;
    try {
      const baseMs = new Date(settings.simulatedDateTime).getTime();
      if (Number.isNaN(baseMs)) return settings.simulatedDateTime;
      const d = new Date(baseMs + simOffsetMs);
      const pad = (n: number) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    } catch {
      return settings.simulatedDateTime;
    }
  }, [settings.simulatedDateTime, simOffsetMs]);

  const clock = useMemo(() => {
    void tickCount;
    return computeClockState(effectiveSimulatedIso, viewingYear, explodedYears);
  }, [effectiveSimulatedIso, viewingYear, explodedYears, tickCount]);

  useEffect(() => {
    const prevYear = prevYearRef.current;
    const prevPhase = prevPhaseRef.current;
    if (
      prevYear !== null &&
      prevPhase === 'countdown-lock' &&
      clock.year === prevYear + 1 &&
      viewingYear === undefined
    ) {
      setViewingYear(prevYear);
    }
    prevYearRef.current = clock.year;
    prevPhaseRef.current = clock.phase;
  }, [clock.year, clock.phase, viewingYear]);

  const activeYear = viewingYear ?? clock.year;

  const yearEntries = useMemo(
    () => entries.filter((e) => e.year === activeYear),
    [entries, activeYear],
  );

  const uniqueDaysFilled = useMemo(
    () => new Set(yearEntries.map((e) => e.date)).size,
    [yearEntries],
  );

  const fillPercent = Math.min(100, Math.round((uniqueDaysFilled / clock.daysInYear) * 100));

  const todayEntry = useMemo(
    () => yearEntries.find((e) => e.date === clock.plainDate) ?? null,
    [yearEntries, clock.plainDate],
  );

  const availableYears = useMemo(() => {
    const set = new Set<number>([clock.year, ...entries.map((e) => e.year)]);
    return [...set].toSorted((a, b) => b - a);
  }, [clock.year, entries]);

  const activeAtmosphere = useMemo(
    () => resolveAtmosphereForDate(clock.plainDate, settings.previewEventId),
    [clock.plainDate, settings.previewEventId],
  );

  useEffect(() => {
    const root = document.documentElement;
    const resolvedSurface =
      settings.surfaceMode === 'auto'
        ? activeAtmosphere.preferredSurface
        : settings.surfaceMode;
    root.dataset.surface = resolvedSurface;
    root.style.setProperty('--anchor-hue', String(activeAtmosphere.anchorHue));
    root.style.setProperty('--accent-hue', String(activeAtmosphere.accentHue));
  }, [activeAtmosphere, settings.surfaceMode]);

  useEffect(() => {
    if (clock.phase === 'exploded' && !explodedYears.includes(activeYear) && loaded) {
      void markYearExploded(activeYear).then(setExplodedYears);
    }
  }, [clock.phase, activeYear, explodedYears, loaded]);

  const isLocked = clock.phase === 'countdown-lock' || clock.phase === 'exploded';

  const handleUpdateSettings = useCallback(
    async (updater: JarSettings | ((prev: JarSettings) => JarSettings)) => {
      setSettings((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        void saveSettings(next);
        return next;
      });
    },
    [],
  );

  const handleSaveEntry = useCallback(async (entry: JarEntry) => {
    await saveEntry(entry);
    setEntries((prev) => {
      const filtered = prev.filter((e) => e.id !== entry.id);
      return [...filtered, entry].toSorted((a, b) => a.date.localeCompare(b.date));
    });
    setNewlyAddedId(entry.id);
    window.setTimeout(() => setNewlyAddedId(undefined), 1500);
  }, []);

  const handleOptimisticDelete = useCallback((target: JarEntry) => {
    setEntries((prev) => prev.filter((e) => e.id !== target.id));
    setUndoEntry(target);
    if (undoTimerRef.current !== null) window.clearTimeout(undoTimerRef.current);

    void deleteEntryById(target.id);
    undoTimerRef.current = window.setTimeout(() => {
      setUndoEntry(null);
    }, 7000);
  }, []);

  const handleUndoDelete = useCallback(async () => {
    if (!undoEntry) return;
    if (undoTimerRef.current !== null) window.clearTimeout(undoTimerRef.current);
    const restored = undoEntry;
    setUndoEntry(null);
    await saveEntry(restored);
    setEntries((prev) =>
      [...prev.filter((e) => e.id !== restored.id), restored].toSorted((a, b) =>
        a.date.localeCompare(b.date),
      ),
    );
  }, [undoEntry]);

  const handleExplosionFinished = useCallback(() => {
    if (!inspectedEntryRef.current) {
      setActiveModal((currModal) => currModal ?? 'wrapped');
    }
  }, []);

  const openComposerForToday = useCallback(() => {
    if (isLocked) return;
    if (todayEntry) {
      setEditingEntry(todayEntry);
      setComposerInitialDate(todayEntry.date);
    } else {
      setEditingEntry(null);
      setComposerInitialDate(clock.plainDate);
    }
    setActiveModal('composer');
  }, [isLocked, todayEntry, clock.plainDate]);

  const handleExportArchive = useCallback(async () => {
    const payload = await exportArchiveJson();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `jar-of-life-backup-${clock.plainDate}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }, [clock.plainDate]);

  const handleImportArchive = useCallback(async (rawJson: string) => {
    const { importedCount } = await importArchiveJson(rawJson);
    const [freshEntries, freshExploded] = await Promise.all([
      loadAllEntries(),
      loadExplodedYears(),
    ]);
    setEntries(freshEntries);
    setExplodedYears(freshExploded);
    return importedCount;
  }, []);

  const handleLoadSampleYear = useCallback(
    async (fullYear: boolean) => {
      const samples = generateSampleYearEntries(activeYear, fullYear);
      await clearSampleEntries();
      await saveManyEntries(samples);
      const all = await loadAllEntries();
      setEntries(all);
    },
    [activeYear],
  );

  const handleClearSampleEntries = useCallback(async () => {
    await clearSampleEntries();
    const all = await loadAllEntries();
    setEntries(all);
  }, []);

  const handleEraseAll = useCallback(async () => {
    await clearAllEntries();
    setEntries([]);
    const cleared = await unmarkYearExploded(activeYear);
    setExplodedYears(cleared);
  }, [activeYear]);

  const handleSimulateDateTime = useCallback(
    async (isoLocal: string | null) => {
      if (isoLocal === null) {
        setViewingYear(undefined);
        const nextExploded = await unmarkYearExploded(activeYear);
        setExplodedYears(nextExploded);
      } else {
        const simYear = Number(isoLocal.slice(0, 4)) || activeYear;
        setViewingYear(simYear);
        const nextExploded = await unmarkYearExploded(simYear);
        setExplodedYears(nextExploded);
      }
      await handleUpdateSettings((prev) => ({ ...prev, simulatedDateTime: isoLocal }));
    },
    [activeYear, handleUpdateSettings],
  );

  const handleCloseSeasons = useCallback(() => {
    setActiveModal((curr) => (curr === 'seasons' ? null : curr));
  }, []);

  const handleSelectPreviewEvent = useCallback(
    (eventId: string | null) => {
      void handleUpdateSettings((prev) => ({ ...prev, previewEventId: eventId }));
    },
    [handleUpdateSettings],
  );

  const handleSelectSimulatedDateTime = useCallback(
    (iso: string | null) => {
      void handleSimulateDateTime(iso);
    },
    [handleSimulateDateTime],
  );

  const navItems = [
    { id: 'chronicle' as const, label: 'Chronicle', icon: BookOpen },
    { id: 'seasons' as const, label: 'Seasons', icon: Globe },
    { id: 'wrapped' as const, label: 'Wrapped', icon: Sparkles },
    { id: 'settings' as const, label: 'Settings', icon: Settings },
  ];

  return (
    <div className="app-shell">
      <a href="#main-stage" className="skip-link visually-hidden">
        Skip to 3D jar view
      </a>

      {/* N6 · Compact Single-Bar Almanac Masthead (all tools live here, 3D stage owns the rest) */}
      <header className="masthead">
        <div className="masthead__inner">
          <div className="masthead__brand">
            <p className="masthead__issue">
              EDITION {activeYear} · {uniqueDaysFilled}/{clock.daysInYear} DAYS ({fillPercent}%)
            </p>
            <h1 className="masthead__wordmark">Jar of Life</h1>
          </div>

          <nav className="masthead__nav" aria-label="Primary">
            <ul>
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="nav-link"
                      onClick={() => setActiveModal(item.id)}
                    >
                      <Icon size={16} strokeWidth={2} aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="masthead__cta-group">
            {availableYears.length > 1 && (
              <>
                <label htmlFor="year-switcher" className="visually-hidden">
                  Select archive year
                </label>
                <select
                  id="year-switcher"
                  className="year-select mono-num"
                  value={activeYear}
                  onChange={(e) => setViewingYear(Number(e.target.value))}
                >
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </>
            )}

            <button
              type="button"
              className="btn btn--accent btn--compact"
              onClick={openComposerForToday}
              disabled={isLocked}
            >
              {isLocked ? (
                <>
                  <Lock size={16} strokeWidth={2} aria-hidden="true" />
                  <span>Sealed</span>
                </>
              ) : (
                <>
                  <Plus size={16} strokeWidth={2} aria-hidden="true" />
                  <span>{todayEntry ? 'Edit note' : 'Add note'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              className="btn btn--quiet btn--icon masthead__mobile-btn"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((v) => !v)}
            >
              {mobileMenuOpen ? (
                <X size={20} strokeWidth={2} aria-hidden="true" />
              ) : (
                <Menu size={20} strokeWidth={2} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav className="masthead__mobile-drawer" aria-label="Mobile">
            <ul>
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="mobile-drawer__link"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        setActiveModal(item.id);
                      }}
                    >
                      <Icon size={16} strokeWidth={2} aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}

        <hr className="masthead__rule" aria-hidden="true" />
      </header>

      {/* Full-Screen Uninterrupted 3D Jar Canvas */}
      <main id="main-stage" tabIndex={-1} className="full-stage-main">
        <JarStage
          activeYear={activeYear}
          entries={yearEntries}
          clock={clock}
          atmosphere={activeAtmosphere}
          reduceMotion={systemReducedMotion || settings.reduceSceneMotion}
          newlyAddedId={newlyAddedId}
          onSelectEntry={(id) => {
            const found = entries.find((e) => e.id === id);
            if (found) {
              setActiveModal(null);
              setInspectedEntry(found);
            }
          }}
          onExplosionFinished={handleExplosionFinished}
          onOpenWrapped={() => setActiveModal('wrapped')}
        />
      </main>

      {/* Ft2 · Quiet Inline-Rule Colophon Footer */}
      <footer className="colophon">
        <p>
          Jar of Life · Local-first IndexedDB archive · MIT Open Source · Cross-platform Vite + Three.js
        </p>
      </footer>

      {undoEntry && (
        <div className="undo-toast" role="status" aria-live="polite">
          <span>Removed entry from {formatShortDate(undoEntry.date)}.</span>
          <button
            type="button"
            className="btn btn--quiet btn--compact"
            onClick={() => void handleUndoDelete()}
          >
            <Undo2 size={16} strokeWidth={2} aria-hidden="true" />
            <span>Undo</span>
          </button>
        </div>
      )}

      {/* Right-side Slide-Over Add Note Drawer + Composer (only opens when clicked) */}
      <EntryComposerDialog
        open={activeModal === 'composer'}
        onClose={() => {
          setActiveModal(null);
          setEditingEntry(null);
        }}
        clock={clock}
        yearEntries={yearEntries}
        editingEntry={editingEntry}
        initialDate={composerInitialDate}
        isLocked={isLocked}
        onSave={handleSaveEntry}
        onSelectRecent={(entry) => setInspectedEntry(entry)}
        onOpenChronicle={() => setActiveModal('chronicle')}
      />

      <EntryInspectorDialog
        entry={inspectedEntry}
        onClose={() => setInspectedEntry(null)}
        isLocked={isLocked}
        onEdit={(target) => {
          setEditingEntry(target);
          setComposerInitialDate(target.date);
          setActiveModal('composer');
        }}
        onDelete={handleOptimisticDelete}
      />

      <ChronicleDialog
        open={activeModal === 'chronicle'}
        onClose={() => setActiveModal(null)}
        entries={yearEntries}
        clock={clock}
        isLocked={isLocked}
        onSelectEntry={(entry) => setInspectedEntry(entry)}
        onCreateForDate={(dateStr) => {
          setEditingEntry(null);
          setComposerInitialDate(dateStr);
          setActiveModal('composer');
        }}
      />

      <SeasonsDialog
        open={activeModal === 'seasons'}
        onClose={handleCloseSeasons}
        year={clock.year}
        activeAtmosphere={activeAtmosphere}
        previewEventId={settings.previewEventId}
        simulatedDateTime={settings.simulatedDateTime}
        onSelectPreviewEvent={handleSelectPreviewEvent}
        onSimulateDateTime={handleSelectSimulatedDateTime}
      />

      <WrappedTheaterDialog
        open={activeModal === 'wrapped'}
        onClose={() => setActiveModal(null)}
        year={activeYear}
        entries={entries}
        aiConfig={settings.aiConfig}
        ownerName={settings.ownerName}
      />

      <SettingsDialog
        open={activeModal === 'settings'}
        onClose={() => setActiveModal(null)}
        settings={settings}
        year={activeYear}
        hasSampleEntries={entries.some((e) => e.isSample)}
        onUpdateSettings={handleUpdateSettings}
        onLoadSampleYear={handleLoadSampleYear}
        onClearSampleEntries={handleClearSampleEntries}
        onExportArchive={handleExportArchive}
        onImportArchive={handleImportArchive}
        onEraseAll={handleEraseAll}
      />
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Crown,
  Lock,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { formatShortDate } from '../calendar/temporal';
import { JarScene } from '../three/JarScene';
import type { ClockState, JarEntry, SeasonAtmosphere } from '../types/jar';

interface JarStageProps {
  activeYear: number;
  entries: JarEntry[];
  clock: ClockState;
  atmosphere: SeasonAtmosphere;
  reduceMotion: boolean;
  newlyAddedId?: string;
  onSelectEntry: (entryId: string) => void;
  onExplosionFinished: () => void;
  onOpenWrapped?: () => void;
}

export function JarStage({
  activeYear,
  entries,
  clock,
  atmosphere,
  reduceMotion,
  newlyAddedId,
  onSelectEntry,
  onExplosionFinished,
  onOpenWrapped,
}: JarStageProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<JarScene | null>(null);
  const onSelectRef = useRef(onSelectEntry);
  const onExplosionRef = useRef(onExplosionFinished);
  onSelectRef.current = onSelectEntry;
  onExplosionRef.current = onExplosionFinished;

  const [hoveredInfo, setHoveredInfo] = useState<{
    entry: JarEntry;
    x: number;
    y: number;
  } | null>(null);
  const [lidOpen, setLidOpen] = useState(false);

  const entriesMapRef = useRef(new Map<string, JarEntry>());
  useEffect(() => {
    entriesMapRef.current = new Map(entries.map((e) => [e.id, e]));
  }, [entries]);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const scene = new JarScene(el, {
      onSelectEntry: (id) => onSelectRef.current(id),
      onHoverEntry: (id, x, y) => {
        if (!id) {
          setHoveredInfo(null);
          return;
        }
        const found = entriesMapRef.current.get(id);
        if (found) setHoveredInfo({ entry: found, x, y });
      },
      onLidToggle: (open) => setLidOpen(open),
      onExplosionFinished: () => onExplosionRef.current(),
    });

    sceneRef.current = scene;
    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.setReduceMotion(reduceMotion);
  }, [reduceMotion]);

  useEffect(() => {
    sceneRef.current?.applyAtmosphere(atmosphere);
  }, [atmosphere]);

  useEffect(() => {
    sceneRef.current?.syncEntries(entries, clock.daysInYear, newlyAddedId);
  }, [entries, clock.daysInYear, newlyAddedId]);

  useEffect(() => {
    sceneRef.current?.setPhase(clock.phase, clock.secondsUntilNewYear);
  }, [clock.phase, clock.secondsUntilNewYear]);

  return (
    <section className="jar-stage-full" aria-label="Full-screen interactive 3D jar">
      <div
        ref={hostRef}
        className="jar-stage-full__canvas"
        aria-label={`Interactive 3D glass jar holding ${entries.length} of ${clock.daysInYear} daily entries. Drag to orbit, scroll to zoom, click any note or photograph inside to read it.`}
      />

      {/* Minimal top-left atmosphere / countdown overlay pill (never obscures center jar) */}
      <div className="jar-float-top">
        <div className="jar-chip">
          <span className="jar-chip__dot" aria-hidden="true" />
          <span>{atmosphere.name}</span>
          {clock.isSimulated && <span className="jar-chip__tag">Simulated</span>}
        </div>

        {clock.phase === 'countdown-lock' && (
          <div className="jar-countdown-pill" role="status" aria-live="polite">
            <Lock size={16} strokeWidth={2} aria-hidden="true" />
            <span>Sealed before {activeYear + 1}</span>
            <strong className="countdown-digits">{clock.countdownText}</strong>
          </div>
        )}

        {clock.phase === 'exploded' && (
          <div className="jar-countdown-pill" role="status">
            <Sparkles size={16} strokeWidth={2} aria-hidden="true" />
            <span>{activeYear} Jar opened — click any floating slip</span>
            {onOpenWrapped && (
              <button
                type="button"
                className="btn btn--accent btn--compact"
                onClick={onOpenWrapped}
              >
                <span>Open Wrapped</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Bottom-left subtle interaction cue */}
      <p className="jar-float-hint">
        Drag to orbit · Scroll to zoom · Click lid or any slip
      </p>

      {/* Bottom-right compact 3D view controls */}
      <div className="jar-float-controls" role="group" aria-label="3D camera and lid controls">
        <button
          type="button"
          className="btn btn--quiet btn--compact"
          onClick={() => sceneRef.current?.toggleLid()}
          disabled={clock.phase === 'exploded'}
          aria-pressed={lidOpen}
        >
          {lidOpen ? (
            <ChevronDown size={16} strokeWidth={2} aria-hidden="true" />
          ) : (
            <ChevronUp size={16} strokeWidth={2} aria-hidden="true" />
          )}
          <span>{lidOpen ? 'Close lid' : 'Open lid'}</span>
        </button>
        <button
          type="button"
          className="btn btn--quiet btn--compact"
          onClick={() => sceneRef.current?.setCameraPreset('top')}
        >
          <Camera size={16} strokeWidth={2} aria-hidden="true" />
          <span>Top view</span>
        </button>
        <button
          type="button"
          className="btn btn--quiet btn--compact"
          onClick={() => sceneRef.current?.resetCamera()}
        >
          <RotateCcw size={16} strokeWidth={2} aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>

      {hoveredInfo && (
        <div
          className={`jar-stage__tooltip ${hoveredInfo.entry.isGolden ? 'jar-stage__tooltip--golden' : ''}`}
          style={{
            left: `${Math.min(window.innerWidth - 260, Math.max(16, hoveredInfo.x + 14))}px`,
            top: `${Math.max(16, hoveredInfo.y - 12)}px`,
          }}
          role="status"
        >
          <div className="jar-stage__tooltip-head">
            <p className="jar-stage__tooltip-date">{formatShortDate(hoveredInfo.entry.date)}</p>
            {hoveredInfo.entry.isGolden && (
              <span className="golden-badge">
                <Crown size={12} strokeWidth={2.2} aria-hidden="true" />
                <span>Golden Card</span>
              </span>
            )}
          </div>
          <p className="jar-stage__tooltip-title">
            {hoveredInfo.entry.title ||
              hoveredInfo.entry.text.slice(0, 56) ||
              hoveredInfo.entry.photo?.alt ||
              'Daily memory'}
          </p>
          <p className="jar-stage__tooltip-hint">Click to open</p>
        </div>
      )}
    </section>
  );
}

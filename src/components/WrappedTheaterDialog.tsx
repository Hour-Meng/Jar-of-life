import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Crown,
  Download,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { formatShortDate } from '../calendar/temporal';
import { enhanceReportWithOptionalAi } from '../recap/aiRecapClient';
import { buildYearWrappedReport } from '../recap/clusterEngine';
import {
  buildWrappedSlides,
  buildWrappedSubtitle,
  computeTimelineMetrics,
  formatTimelineClock,
  resolveTimelinePosition,
} from '../recap/wrappedTimeline';
import type { AiRecapConfig, JarEntry, YearWrappedReport } from '../types/jar';
import { NativeDialog } from './NativeDialog';

interface WrappedTheaterDialogProps {
  open: boolean;
  onClose: () => void;
  year: number;
  entries: JarEntry[];
  aiConfig: AiRecapConfig;
  ownerName: string;
  onStartFreshYear?: () => void;
}

function downloadWrappedPoster(report: YearWrappedReport, ownerName: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Editorial poster palette
  ctx.fillStyle = '#18161a';
  ctx.fillRect(0, 0, 1080, 1350);

  ctx.strokeStyle = '#d4a359';
  ctx.lineWidth = 3;
  ctx.strokeRect(48, 48, 984, 1254);

  ctx.fillStyle = '#d4a359';
  ctx.font = '600 26px monospace';
  ctx.fillText(
    `JAR OF LIFE · ${report.year} EDITION${ownerName ? ` · ${ownerName.toUpperCase()}` : ''}`,
    88,
    120,
  );

  ctx.fillStyle = '#f4efe6';
  ctx.font = '600 72px Georgia, serif';
  ctx.fillText(report.archivistTitle, 88, 224);

  ctx.fillStyle = '#c8c0b4';
  ctx.font = '400 32px sans-serif';
  const words = report.verdictHeadline.split(' ');
  let line = '';
  let y = 296;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > 900) {
      ctx.fillText(line, 88, y);
      line = word;
      y += 44;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, 88, y);

  // Metrics strip
  const stats = [
    ['DAYS SEALED', `${report.filledDays} / ${report.totalDaysInYear}`],
    ['COMPLETION', `${Math.round(report.completionRate * 100)}%`],
    ['LONGEST STREAK', `${report.longestStreak} DAYS`],
    ['PHOTOGRAPHS', `${report.totalPhotos}`],
  ];
  let sx = 88;
  for (const [k, v] of stats) {
    ctx.fillStyle = '#9b9388';
    ctx.font = '600 18px monospace';
    ctx.fillText(k, sx, 460);
    ctx.fillStyle = '#f4efe6';
    ctx.font = '600 42px monospace';
    ctx.fillText(v, sx, 514);
    sx += 232;
  }

  // Top themes
  ctx.fillStyle = '#d4a359';
  ctx.font = '600 22px monospace';
  ctx.fillText('SIMILAR ACHIEVEMENTS GROUPED', 88, 620);

  let cy = 678;
  for (const cl of report.clusters.slice(0, 5)) {
    ctx.fillStyle = '#252228';
    ctx.fillRect(88, cy - 36, 904, 78);
    ctx.fillStyle = '#f4efe6';
    ctx.font = '600 28px Georgia, serif';
    ctx.fillText(cl.label, 112, cy + 4);
    ctx.fillStyle = '#d4a359';
    ctx.font = '600 24px monospace';
    ctx.fillText(`${cl.count} ${cl.count === 1 ? 'SLIP' : 'SLIPS'}`, 820, cy + 4);
    cy += 98;
  }

  // Footer congrats
  ctx.fillStyle = '#c8c0b4';
  ctx.font = '400 26px sans-serif';
  const cWords = report.congratsNote.split(' ');
  let cLine = '';
  let py = 1190;
  for (const w of cWords) {
    const test = cLine ? `${cLine} ${w}` : w;
    if (ctx.measureText(test).width > 900) {
      ctx.fillText(cLine, 88, py);
      cLine = w;
      py += 36;
      if (py > 1270) break;
    } else {
      cLine = test;
    }
  }
  if (cLine && py <= 1270) ctx.fillText(cLine, 88, py);

  const link = document.createElement('a');
  link.download = `jar-of-life-${report.year}-wrapped.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export function WrappedTheaterDialog({
  open,
  onClose,
  year,
  entries,
  aiConfig,
  ownerName,
  onStartFreshYear,
}: WrappedTheaterDialogProps) {
  const yearEntries = useMemo(() => entries.filter((e) => e.year === year), [entries, year]);
  const baseReport = useMemo(() => buildYearWrappedReport(yearEntries, year), [yearEntries, year]);
  const [aiReport, setAiReport] = useState<YearWrappedReport | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const report = aiReport ?? baseReport;

  useEffect(() => {
    setAiReport(null);
    setAiError(null);
  }, [year, yearEntries.length]);

  const slides = useMemo(() => buildWrappedSlides(report), [report]);
  const subtitle = useMemo(() => buildWrappedSubtitle(report), [report]);
  const timeline = useMemo(() => computeTimelineMetrics(slides), [slides]);

  const [slideIndex, setSlideIndex] = useState(0);
  const [autoAdvance, setAutoAdvance] = useState(false);
  const [displayElapsedMs, setDisplayElapsedMs] = useState(0);
  const [seekVersion, setSeekVersion] = useState(0);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [hoverPreview, setHoverPreview] = useState<{
    leftPct: number;
    label: string;
    durationMs: number;
  } | null>(null);

  const elapsedMsRef = useRef(0);
  const activeSegRef = useRef<HTMLDivElement | null>(null);
  const rangeInputRef = useRef<HTMLInputElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const isScrubbingRef = useRef(false);

  const safeSlideIndex = Math.min(slideIndex, Math.max(0, slides.length - 1));
  const currentSlide = slides[safeSlideIndex] ?? slides[0];
  const currentOffset = timeline.offsets[safeSlideIndex] ?? {
    startMs: 0,
    endMs: currentSlide.durationMs,
    durationMs: currentSlide.durationMs,
  };

  useEffect(() => {
    if (open) {
      elapsedMsRef.current = 0;
      setSlideIndex(0);
      setAutoAdvance(false);
      setDisplayElapsedMs(0);
      setHoverPreview(null);
      setSeekVersion((v) => v + 1);
    } else {
      setAutoAdvance(false);
    }
  }, [open, year]);

  useEffect(() => {
    if (slideIndex !== safeSlideIndex) {
      elapsedMsRef.current = 0;
      setSlideIndex(safeSlideIndex);
      setDisplayElapsedMs(0);
      setSeekVersion((v) => v + 1);
    }
  }, [slideIndex, safeSlideIndex]);

  useEffect(() => {
    stageRef.current?.scrollTo({ top: 0 });
  }, [safeSlideIndex]);

  useLayoutEffect(() => {
    const segEl = activeSegRef.current;
    const progress =
      currentOffset.durationMs > 0
        ? Math.max(0, Math.min(1, elapsedMsRef.current / currentOffset.durationMs))
        : 1;
    if (segEl) {
      segEl.style.setProperty('--seg-progress', String(progress));
    }
    if (rangeInputRef.current && !isScrubbingRef.current) {
      rangeInputRef.current.value = String(Math.round(currentOffset.startMs + elapsedMsRef.current));
    }
    return () => {
      segEl?.style.removeProperty('--seg-progress');
    };
  }, [
    open,
    safeSlideIndex,
    autoAdvance,
    seekVersion,
    currentOffset.durationMs,
    currentOffset.startMs,
  ]);

  const jumpToSlide = useCallback(
    (nextIndex: number) => {
      const clamped = Math.max(0, Math.min(slides.length - 1, nextIndex));
      elapsedMsRef.current = 0;
      setSlideIndex(clamped);
      setDisplayElapsedMs(0);
      setSeekVersion((v) => v + 1);
    },
    [slides.length],
  );

  const goNext = useCallback(() => {
    if (safeSlideIndex < slides.length - 1) {
      jumpToSlide(safeSlideIndex + 1);
    }
  }, [safeSlideIndex, slides.length, jumpToSlide]);

  const goPrev = useCallback(() => {
    if (safeSlideIndex > 0) {
      jumpToSlide(safeSlideIndex - 1);
    }
  }, [safeSlideIndex, jumpToSlide]);

  useEffect(() => {
    if (!open || !autoAdvance) return;

    let rafId = 0;
    let lastFrameTime = performance.now();
    let lastDisplayedSec = Math.floor(elapsedMsRef.current / 1000);

    const step = (now: number) => {
      const dt = Math.min(250, Math.max(0, now - lastFrameTime));
      lastFrameTime = now;

      const nextElapsed = Math.min(currentOffset.durationMs, elapsedMsRef.current + dt);
      elapsedMsRef.current = nextElapsed;

      const progress = currentOffset.durationMs > 0 ? nextElapsed / currentOffset.durationMs : 1;
      if (activeSegRef.current) {
        activeSegRef.current.style.setProperty('--seg-progress', String(progress));
      }
      if (rangeInputRef.current && !isScrubbingRef.current) {
        rangeInputRef.current.value = String(Math.round(currentOffset.startMs + nextElapsed));
      }

      const flooredSec = Math.floor(nextElapsed / 1000);
      if (flooredSec !== lastDisplayedSec) {
        lastDisplayedSec = flooredSec;
        setDisplayElapsedMs(nextElapsed);
      }

      if (nextElapsed >= currentOffset.durationMs) {
        if (safeSlideIndex < slides.length - 1) {
          elapsedMsRef.current = 0;
          setDisplayElapsedMs(0);
          setSlideIndex(safeSlideIndex + 1);
        } else {
          setDisplayElapsedMs(currentOffset.durationMs);
          setAutoAdvance(false);
        }
        return;
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [
    open,
    autoAdvance,
    safeSlideIndex,
    slides.length,
    currentOffset.durationMs,
    currentOffset.startMs,
  ]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (e.key === 'ArrowRight') goNext();
      if (e.key === 'ArrowLeft') goPrev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, goNext, goPrev]);

  const isTourComplete =
    !autoAdvance &&
    safeSlideIndex >= slides.length - 1 &&
    displayElapsedMs >= currentOffset.durationMs;
  const isPausedMidSlide =
    !autoAdvance && displayElapsedMs > 0 && displayElapsedMs < currentOffset.durationMs;

  function handleToggleAutoAdvance() {
    if (autoAdvance) {
      setDisplayElapsedMs(elapsedMsRef.current);
      setAutoAdvance(false);
      return;
    }

    const atLastSlide = safeSlideIndex >= slides.length - 1;
    if (
      atLastSlide &&
      (elapsedMsRef.current === 0 || elapsedMsRef.current >= currentOffset.durationMs)
    ) {
      elapsedMsRef.current = 0;
      setSlideIndex(0);
      setDisplayElapsedMs(0);
      setSeekVersion((v) => v + 1);
    }
    setAutoAdvance(true);
  }

  function handleTimelineSeek(targetTotalMs: number) {
    const pos = resolveTimelinePosition(slides, targetTotalMs);
    elapsedMsRef.current = pos.elapsedInSlideMs;
    setSlideIndex(pos.slideIndex);
    setDisplayElapsedMs(pos.elapsedInSlideMs);
    setSeekVersion((v) => v + 1);

    const lastSlide = slides[slides.length - 1];
    if (
      lastSlide &&
      pos.slideIndex >= slides.length - 1 &&
      pos.elapsedInSlideMs >= lastSlide.durationMs
    ) {
      setAutoAdvance(false);
    }
  }

  function handleTimelinePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === 'touch' || timeline.totalDurationMs <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const hoverMs = ratio * timeline.totalDurationMs;
    const pos = resolveTimelinePosition(slides, hoverMs);
    const hoveredSlide = slides[pos.slideIndex];
    if (!hoveredSlide) return;
    setHoverPreview({
      leftPct: ratio * 100,
      label: hoveredSlide.label,
      durationMs: hoveredSlide.durationMs,
    });
  }

  const totalElapsedMs = Math.min(
    timeline.totalDurationMs,
    currentOffset.startMs + displayElapsedMs,
  );

  const photoEntries = useMemo(
    () =>
      yearEntries
        .filter((e) => Boolean(e.photo))
        .toSorted((a, b) => Number(Boolean(b.isGolden)) - Number(Boolean(a.isGolden)))
        .slice(0, 24),
    [yearEntries],
  );

  async function runOptionalAiPolish() {
    setAiBusy(true);
    setAiError(null);
    try {
      const enhanced = await enhanceReportWithOptionalAi(baseReport, yearEntries, aiConfig);
      setAiReport(enhanced);
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'Optional AI endpoint could not be reached.',
      );
    } finally {
      setAiBusy(false);
    }
  }

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      titleId="wrapped-dialog-title"
      title={`${year} Jar Wrapped`}
      subtitle={subtitle}
      size="wide"
    >
      <div className="wrapped">
        <div className="wrapped__progress" aria-label="Story chapters">
          {slides.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              className={`wrapped__pip ${idx === safeSlideIndex ? 'is-current' : idx < safeSlideIndex ? 'is-done' : ''}`}
              onClick={() => jumpToSlide(idx)}
              aria-label={`Jump to ${s.label} (${Math.round(s.durationMs / 1000)}s)`}
            >
              <span className="wrapped__pip-label">{s.label}</span>
            </button>
          ))}
        </div>

        <div ref={stageRef} className="wrapped__stage">
          {currentSlide.kind === 'opening' && (
            <article className="wrapped-card wrapped-card--opening">
              <div className="wrapped-card__tag">
                <Award size={16} strokeWidth={2} aria-hidden="true" />
                <span>{report.archivistTitle}</span>
                {report.aiEnhanced && <span>· AI Refined</span>}
              </div>
              <h2 className="wrapped-card__headline">{report.verdictHeadline}</h2>
              <p className="wrapped-card__prose">{report.verdictBody}</p>

              <div className="wrapped-stats">
                <div className="wrapped-stat">
                  <span className="wrapped-stat__label">Days filled</span>
                  <strong className="wrapped-stat__value mono-num">
                    {report.filledDays} / {report.totalDaysInYear}
                  </strong>
                </div>
                <div className="wrapped-stat">
                  <span className="wrapped-stat__label">Jar completion</span>
                  <strong className="wrapped-stat__value mono-num">
                    {Math.round(report.completionRate * 100)}%
                  </strong>
                </div>
                <div className="wrapped-stat">
                  <span className="wrapped-stat__label">Longest streak</span>
                  <strong className="wrapped-stat__value mono-num">{report.longestStreak} d</strong>
                </div>
                <div className="wrapped-stat">
                  <span className="wrapped-stat__label">Words · Photos</span>
                  <strong className="wrapped-stat__value mono-num">
                    {report.totalWords.toLocaleString()} · {report.totalPhotos}
                  </strong>
                </div>
              </div>

              <div className="wrapped-congrats">
                <p>{report.congratsNote}</p>
              </div>

              {aiConfig.enabled && !report.aiEnhanced && (
                <div className="wrapped-ai-bar">
                  <button
                    type="button"
                    className="btn btn--quiet btn--compact"
                    onClick={() => void runOptionalAiPolish()}
                    disabled={aiBusy}
                  >
                    <Sparkles size={16} strokeWidth={2} aria-hidden="true" />
                    <span>
                      {aiBusy
                        ? 'Enhancing with your configured LLM…'
                        : 'Polish verdict with configured LLM'}
                    </span>
                  </button>
                  {aiError && <span className="form-error-inline">{aiError}</span>}
                </div>
              )}
            </article>
          )}

          {currentSlide.kind === 'month' &&
            (() => {
              const chapter = report.chapters.find((c) => c.month === currentSlide.month);
              if (!chapter) return null;
              return (
                <article className="wrapped-card">
                  <div className="wrapped-card__month-head">
                    <div>
                      <p className="wrapped-card__event">{chapter.eventBadge}</p>
                      <h2 className="wrapped-card__headline">
                        {chapter.monthName} {year}
                      </h2>
                    </div>
                    <div className="wrapped-month-counts mono-num">
                      <span>
                        {chapter.entryCount} {chapter.entryCount === 1 ? 'entry' : 'entries'}
                      </span>
                      <span>
                        {chapter.photoCount} {chapter.photoCount === 1 ? 'photo' : 'photos'}
                      </span>
                    </div>
                  </div>

                  <p className="wrapped-card__prose">{chapter.verdictLine}</p>

                  {chapter.highlights.length === 0 ? (
                    <div className="wrapped-empty-month">
                      <p>No slips dropped into the jar during {chapter.monthName}.</p>
                    </div>
                  ) : (
                    <div className="wrapped-highlights">
                      {chapter.highlights.map((item) => (
                        <div
                          key={item.id}
                          className={`wrapped-highlight ${item.isGolden ? 'wrapped-highlight--golden' : ''}`}
                        >
                          {item.photo && (
                            <img
                              src={item.photo.thumbUrl}
                              alt={item.photo.alt}
                              width={108}
                              height={108}
                              className="wrapped-highlight__img"
                            />
                          )}
                          <div className="wrapped-highlight__body">
                            <div className="wrapped-highlight__meta">
                              <span className="mono-num wrapped-highlight__date">
                                {formatShortDate(item.date)} · {item.mood}
                              </span>
                              {item.isGolden && (
                                <span className="golden-badge">
                                  <Crown size={12} strokeWidth={2.2} aria-hidden="true" />
                                  <span>Golden Card</span>
                                </span>
                              )}
                            </div>
                            {item.title && <h3>{item.title}</h3>}
                            <p>{item.text || item.photo?.alt}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              );
            })()}

          {currentSlide.kind === 'clusters' && (
            <article className="wrapped-card">
              <div className="wrapped-card__tag">
                <Layers size={16} strokeWidth={2} aria-hidden="true" />
                <span>Grouped Similar Achievements</span>
              </div>
              <h2 className="wrapped-card__headline">What your year gravitated toward</h2>

              {report.clusters.length === 0 ? (
                <p className="wrapped-card__prose">
                  Add entries across the year to reveal semantic clusters of similar achievements.
                </p>
              ) : (
                <div className="clusters-grid">
                  {report.clusters.slice(0, 6).map((cl) => (
                    <section key={cl.id} className="cluster-card">
                      <div className="cluster-card__head">
                        <h3>{cl.label}</h3>
                        <span className="mono-num cluster-card__count">
                          {cl.count} {cl.count === 1 ? 'slip' : 'slips'}
                        </span>
                      </div>
                      <p className="cluster-card__judgment">{cl.summaryJudgment}</p>
                      {cl.keywords.length > 0 && (
                        <p className="cluster-card__keywords">
                          Recurring words: {cl.keywords.join(' · ')}
                        </p>
                      )}
                      {cl.sampleHighlights[0] && (
                        <blockquote className="cluster-card__quote">
                          “{cl.sampleHighlights[0].excerpt}”
                        </blockquote>
                      )}
                    </section>
                  ))}
                </div>
              )}
            </article>
          )}

          {currentSlide.kind === 'photos' && (
            <article className="wrapped-card">
              <div className="wrapped-card__tag">
                <span>
                  Contact Sheet · {report.totalPhotos}{' '}
                  {report.totalPhotos === 1 ? 'Photograph' : 'Photographs'}
                </span>
              </div>
              <h2 className="wrapped-card__headline">Visual memories inside {year}</h2>
              <div className="wrapped-photo-grid">
                {photoEntries.map((item) => (
                  <figure
                    key={item.id}
                    className={`wrapped-polaroid ${item.isGolden ? 'wrapped-polaroid--golden' : ''}`}
                  >
                    <img
                      src={item.photo!.thumbUrl}
                      alt={item.photo!.alt}
                      width={200}
                      height={200}
                      loading="lazy"
                    />
                    <figcaption>
                      <span className="mono-num">{formatShortDate(item.date)}</span>
                      <span>{item.title || item.photo!.alt}</span>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </article>
          )}

          {currentSlide.kind === 'closing' && (
            <article className="wrapped-card wrapped-card--closing">
              <div className="wrapped-card__tag">
                <span>Year Sealed · {year} Complete</span>
              </div>
              <h2 className="wrapped-card__headline">
                {report.filledDays > 0
                  ? `${report.filledDays} ${report.filledDays === 1 ? 'moment' : 'moments'} kept. Well earned.`
                  : `Ready for a fresh jar.`}
              </h2>
              <p className="wrapped-card__prose">{report.congratsNote}</p>

              <div className="wrapped-closing-actions">
                <button
                  type="button"
                  className="btn btn--accent"
                  onClick={() => downloadWrappedPoster(report, ownerName)}
                >
                  <Download size={16} strokeWidth={2} aria-hidden="true" />
                  <span>Download keepsake poster (PNG)</span>
                </button>
                {onStartFreshYear && (
                  <button
                    type="button"
                    className="btn btn--quiet"
                    onClick={() => {
                      onStartFreshYear();
                      onClose();
                    }}
                  >
                    <RotateCcw size={16} strokeWidth={2} aria-hidden="true" />
                    <span>Close recap & inspect jar</span>
                  </button>
                )}
              </div>
            </article>
          )}
        </div>

        <div className="wrapped__dock">
          <div
            className={`wrapped-timeline ${autoAdvance ? 'is-playing' : ''} ${isScrubbing ? 'is-scrubbing' : ''}`}
            onPointerMove={handleTimelinePointerMove}
            onPointerLeave={() => setHoverPreview(null)}
          >
            {hoverPreview && (
              <div
                className="wrapped-timeline__tooltip mono-num"
                style={{ left: `clamp(3.25rem, ${hoverPreview.leftPct}%, calc(100% - 3.25rem))` }}
                aria-hidden="true"
              >
                {hoverPreview.label} · {formatTimelineClock(hoverPreview.durationMs)}
              </div>
            )}

            <div className="wrapped-timeline__segments" aria-hidden="true">
              {slides.map((s, idx) => {
                const stateClass =
                  idx < safeSlideIndex
                    ? 'is-done'
                    : idx === safeSlideIndex
                      ? 'is-current'
                      : 'is-upcoming';
                return (
                  <div
                    key={s.id}
                    ref={idx === safeSlideIndex ? activeSegRef : undefined}
                    className={`wrapped-timeline__segment ${stateClass}`}
                    style={{ flexGrow: s.durationMs }}
                  >
                    <div className="wrapped-timeline__track">
                      <div className="wrapped-timeline__fill" />
                    </div>
                    {idx === safeSlideIndex && (
                      <div className="wrapped-timeline__dot-track">
                        <span className="wrapped-timeline__dot" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <input
              ref={rangeInputRef}
              type="range"
              className="wrapped-timeline__input"
              min={0}
              max={timeline.totalDurationMs}
              step={100}
              defaultValue={0}
              aria-label="Auto-play card timeline"
              aria-valuetext={`${currentSlide.label} (${safeSlideIndex + 1} of ${slides.length}), ${formatTimelineClock(displayElapsedMs)} of ${formatTimelineClock(currentOffset.durationMs)}`}
              onPointerDown={() => {
                isScrubbingRef.current = true;
                setIsScrubbing(true);
              }}
              onPointerUp={() => {
                isScrubbingRef.current = false;
                setIsScrubbing(false);
              }}
              onPointerCancel={() => {
                isScrubbingRef.current = false;
                setIsScrubbing(false);
              }}
              onBlur={() => {
                isScrubbingRef.current = false;
                setIsScrubbing(false);
              }}
              onChange={(e) => handleTimelineSeek(e.currentTarget.valueAsNumber)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  goNext();
                } else if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  goPrev();
                } else if (e.key === 'Home') {
                  e.preventDefault();
                  jumpToSlide(0);
                } else if (e.key === 'End') {
                  e.preventDefault();
                  jumpToSlide(slides.length - 1);
                }
              }}
            />
          </div>

          <div className="wrapped-timeline__meta">
            <span className="wrapped-timeline__now">
              <span
                className={`wrapped-timeline__live-dot ${autoAdvance ? 'is-playing' : ''}`}
                aria-hidden="true"
              />
              <span>{currentSlide.label}</span>
              <span className="mono-num">
                {formatTimelineClock(displayElapsedMs)} /{' '}
                {formatTimelineClock(currentOffset.durationMs)}
              </span>
              {isPausedMidSlide && <span className="wrapped-timeline__state">· Paused</span>}
              {isTourComplete && <span className="wrapped-timeline__state">· Complete</span>}
            </span>

            <span className="wrapped-timeline__total mono-num">
              Tour {formatTimelineClock(totalElapsedMs)} /{' '}
              {formatTimelineClock(timeline.totalDurationMs)} · {safeSlideIndex + 1}/{slides.length}
            </span>
          </div>

          <div className="wrapped__controls">
            <button
              type="button"
              className="btn btn--quiet btn--compact"
              onClick={goPrev}
              disabled={safeSlideIndex === 0}
            >
              <ChevronLeft size={16} strokeWidth={2} aria-hidden="true" />
              <span>Previous</span>
            </button>

            <button
              type="button"
              className="btn btn--quiet btn--compact"
              onClick={handleToggleAutoAdvance}
            >
              {autoAdvance ? (
                <>
                  <Pause size={16} strokeWidth={2} aria-hidden="true" />
                  <span>Pause</span>
                </>
              ) : isTourComplete ? (
                <>
                  <RotateCcw size={16} strokeWidth={2} aria-hidden="true" />
                  <span>Replay</span>
                </>
              ) : isPausedMidSlide ? (
                <>
                  <Play size={16} strokeWidth={2} aria-hidden="true" />
                  <span>Resume</span>
                </>
              ) : (
                <>
                  <Play size={16} strokeWidth={2} aria-hidden="true" />
                  <span>Auto-play</span>
                </>
              )}
            </button>

            <button
              type="button"
              className="btn btn--accent btn--compact"
              onClick={goNext}
              disabled={safeSlideIndex >= slides.length - 1}
            >
              <span>Next</span>
              <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </NativeDialog>
  );
}

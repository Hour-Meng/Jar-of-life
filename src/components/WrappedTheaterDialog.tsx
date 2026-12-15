import { useCallback, useEffect, useMemo, useState } from 'react';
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
import { formatShortDate, getShortMonthName } from '../calendar/temporal';
import { enhanceReportWithOptionalAi } from '../recap/aiRecapClient';
import { buildYearWrappedReport } from '../recap/clusterEngine';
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

type SlideDescriptor =
  | { id: string; kind: 'opening'; label: string }
  | { id: string; kind: 'month'; month: number; label: string }
  | { id: string; kind: 'clusters'; label: string }
  | { id: string; kind: 'photos'; label: string }
  | { id: string; kind: 'closing'; label: string };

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
    ctx.fillText(`${cl.count} SLIPS`, 820, cy + 4);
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

  const slides: SlideDescriptor[] = useMemo(() => {
    const list: SlideDescriptor[] = [{ id: 'opening', kind: 'opening', label: 'Verdict' }];
    for (const ch of report.chapters) {
      list.push({
        id: `m-${ch.month}`,
        kind: 'month',
        month: ch.month,
        label: getShortMonthName(ch.month),
      });
    }
    list.push({ id: 'clusters', kind: 'clusters', label: 'Themes' });
    if (report.totalPhotos > 0) {
      list.push({ id: 'photos', kind: 'photos', label: 'Photos' });
    }
    list.push({ id: 'closing', kind: 'closing', label: 'Keepsake' });
    return list;
  }, [report]);

  const [slideIndex, setSlideIndex] = useState(0);
  const [autoAdvance, setAutoAdvance] = useState(false);

  useEffect(() => {
    if (open) {
      setSlideIndex(0);
      setAutoAdvance(false);
    }
  }, [open]);

  const goNext = useCallback(() => {
    setSlideIndex((prev) => (prev < slides.length - 1 ? prev + 1 : prev));
  }, [slides.length]);

  const goPrev = useCallback(() => {
    setSlideIndex((prev) => (prev > 0 ? prev - 1 : prev));
  }, []);

  useEffect(() => {
    if (!open || !autoAdvance) return;
    if (slideIndex >= slides.length - 1) {
      setAutoAdvance(false);
      return;
    }
    const timer = window.setTimeout(() => goNext(), 4500);
    return () => window.clearTimeout(timer);
  }, [open, autoAdvance, slideIndex, slides.length, goNext]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') goNext();
      if (e.key === 'ArrowLeft') goPrev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, goNext, goPrev]);

  const currentSlide = slides[slideIndex] ?? slides[0];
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
      setAiError(err instanceof Error ? err.message : 'Optional AI endpoint could not be reached.');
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
      subtitle="Chronological January–December review, grouped themes & personal verdict"
      size="wide"
    >
      <div className="wrapped">
        <div className="wrapped__progress" aria-label="Story progress">
          {slides.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              className={`wrapped__pip ${idx === slideIndex ? 'is-current' : idx < slideIndex ? 'is-done' : ''}`}
              onClick={() => setSlideIndex(idx)}
              aria-label={`Jump to ${s.label}`}
            >
              <span className="wrapped__pip-label">{s.label}</span>
            </button>
          ))}
        </div>

        <div className="wrapped__stage">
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
                    <span>{aiBusy ? 'Enhancing with your configured LLM…' : 'Polish verdict with configured LLM'}</span>
                  </button>
                  {aiError && <span className="form-error-inline">{aiError}</span>}
                </div>
              )}
            </article>
          )}

          {currentSlide.kind === 'month' && (() => {
            const chapter = report.chapters[currentSlide.month - 1];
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
                    <span>{chapter.entryCount} entries</span>
                    <span>{chapter.photoCount} photos</span>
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
                        <span className="mono-num cluster-card__count">{cl.count} slips</span>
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
                <span>Contact Sheet · {report.totalPhotos} Photographs</span>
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
                  ? `${report.filledDays} moments kept. Well earned.`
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

        <div className="wrapped__controls">
          <button
            type="button"
            className="btn btn--quiet"
            onClick={goPrev}
            disabled={slideIndex === 0}
          >
            <ChevronLeft size={16} strokeWidth={2} aria-hidden="true" />
            <span>Previous</span>
          </button>

          <button
            type="button"
            className="btn btn--quiet btn--compact"
            onClick={() => setAutoAdvance((v) => !v)}
            aria-pressed={autoAdvance}
          >
            {autoAdvance ? (
              <>
                <Pause size={16} strokeWidth={2} aria-hidden="true" />
                <span>Pause tour</span>
              </>
            ) : (
              <>
                <Play size={16} strokeWidth={2} aria-hidden="true" />
                <span>Auto-advance</span>
              </>
            )}
          </button>

          <button
            type="button"
            className="btn btn--accent"
            onClick={goNext}
            disabled={slideIndex >= slides.length - 1}
          >
            <span>Next</span>
            <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </div>
    </NativeDialog>
  );
}

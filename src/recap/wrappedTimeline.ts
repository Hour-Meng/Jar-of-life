import { getShortMonthName } from '../calendar/temporal';
import type { YearWrappedReport } from '../types/jar';

export type WrappedSlide =
  | { id: string; kind: 'opening'; label: string; durationMs: number }
  | { id: string; kind: 'month'; month: number; label: string; durationMs: number }
  | { id: string; kind: 'clusters'; label: string; durationMs: number }
  | { id: string; kind: 'photos'; label: string; durationMs: number }
  | { id: string; kind: 'closing'; label: string; durationMs: number };

export interface TimelineOffset {
  startMs: number;
  endMs: number;
  durationMs: number;
}

export interface TimelineMetrics {
  totalDurationMs: number;
  offsets: TimelineOffset[];
}

export const DEFAULT_SLIDE_DURATION_MS = 5000;

/**
 * Builds the chronological Wrapped story slides, omitting months that have no entries
 * so users who started mid-year (or logged only a single month) only tour real chapters.
 */
export function buildWrappedSlides(report: YearWrappedReport): WrappedSlide[] {
  const slides: WrappedSlide[] = [
    {
      id: 'opening',
      kind: 'opening',
      label: 'Verdict',
      durationMs: DEFAULT_SLIDE_DURATION_MS,
    },
  ];

  for (const ch of report.chapters) {
    if (ch.entryCount <= 0) continue;
    const durationMs =
      ch.highlights.length >= 3 ? 7000 : ch.highlights.length === 2 ? 6000 : DEFAULT_SLIDE_DURATION_MS;
    slides.push({
      id: `m-${ch.month}`,
      kind: 'month',
      month: ch.month,
      label: getShortMonthName(ch.month),
      durationMs,
    });
  }

  if (report.clusters.length > 0) {
    slides.push({
      id: 'clusters',
      kind: 'clusters',
      label: 'Themes',
      durationMs: report.clusters.length >= 4 ? 7000 : DEFAULT_SLIDE_DURATION_MS,
    });
  }

  if (report.totalPhotos > 0) {
    slides.push({
      id: 'photos',
      kind: 'photos',
      label: 'Photos',
      durationMs: report.totalPhotos >= 8 ? 7000 : DEFAULT_SLIDE_DURATION_MS,
    });
  }

  slides.push({
    id: 'closing',
    kind: 'closing',
    label: 'Keepsake',
    durationMs: DEFAULT_SLIDE_DURATION_MS,
  });

  return slides;
}

/**
 * Generates an accurate dialog subtitle reflecting the months actually present in Wrapped.
 */
export function buildWrappedSubtitle(report: YearWrappedReport): string {
  const active = report.chapters.filter((ch) => ch.entryCount > 0);
  if (active.length === 0) {
    return 'Year-end archive summary & personal verdict';
  }
  if (active.length === 1) {
    return `${active[0].monthName} review, grouped themes & personal verdict`;
  }
  if (active.length === 12) {
    return 'Chronological January–December review, grouped themes & personal verdict';
  }
  return `Chronological review across ${active.length} active months, grouped themes & personal verdict`;
}

export function computeTimelineMetrics(slides: readonly { durationMs: number }[]): TimelineMetrics {
  let cursor = 0;
  const offsets = slides.map((slide) => {
    const startMs = cursor;
    const durationMs = Math.max(1000, slide.durationMs);
    cursor += durationMs;
    return { startMs, endMs: cursor, durationMs };
  });
  return { totalDurationMs: cursor, offsets };
}

export function resolveTimelinePosition(
  slides: readonly { durationMs: number }[],
  targetTotalMs: number,
): { slideIndex: number; elapsedInSlideMs: number } {
  if (slides.length === 0) {
    return { slideIndex: 0, elapsedInSlideMs: 0 };
  }
  const { totalDurationMs, offsets } = computeTimelineMetrics(slides);
  const clamped = Math.max(0, Math.min(totalDurationMs, targetTotalMs));

  for (let i = 0; i < offsets.length; i++) {
    const seg = offsets[i];
    if (clamped < seg.endMs || i === offsets.length - 1) {
      return {
        slideIndex: i,
        elapsedInSlideMs: Math.max(0, Math.min(seg.durationMs, clamped - seg.startMs)),
      };
    }
  }

  const last = offsets[offsets.length - 1];
  return { slideIndex: offsets.length - 1, elapsedInSlideMs: last.durationMs };
}

export function formatTimelineClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

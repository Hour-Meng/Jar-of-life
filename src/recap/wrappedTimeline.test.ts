import { describe, expect, it } from 'vitest';
import type { JarEntry } from '../types/jar';
import { buildYearWrappedReport } from './clusterEngine';
import {
  buildWrappedSlides,
  buildWrappedSubtitle,
  computeTimelineMetrics,
  formatTimelineClock,
  resolveTimelinePosition,
} from './wrappedTimeline';

function makeEntry(overrides: Partial<JarEntry> & { date: string; text: string }): JarEntry {
  const [y, m, d] = overrides.date.split('-').map(Number);
  return {
    id: `test-${overrides.date}-${Math.random().toString(36).slice(2, 7)}`,
    year: y,
    month: m,
    day: d,
    dayOfYear: m * 28 + d,
    mood: 'craft',
    createdAt: `${overrides.date}T18:00:00Z`,
    updatedAt: `${overrides.date}T18:00:00Z`,
    ...overrides,
  };
}

describe('Wrapped slide filtering and timeline utilities', () => {
  it('omits empty months when user only logged a single note in December', () => {
    const entries = [
      makeEntry({
        date: '2026-12-15',
        title: 'First note',
        text: 'Started using the jar in December with one honest reflection.',
      }),
    ];
    const report = buildYearWrappedReport(entries, 2026);
    const slides = buildWrappedSlides(report);

    expect(slides.map((s) => s.id)).toEqual(['opening', 'm-12', 'clusters', 'closing']);
    expect(slides.filter((s) => s.kind === 'month')).toHaveLength(1);
    expect(buildWrappedSubtitle(report)).toBe(
      'December review, grouped themes & personal verdict',
    );
  });

  it('includes only active months in chronological order and adds Photos when present', () => {
    const photo = {
      id: 'p1',
      dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
      thumbUrl: 'data:image/png;base64,iVBORw0KGgo=',
      alt: 'Winter lanterns',
      width: 400,
      height: 400,
    };
    const entries = [
      makeEntry({ date: '2026-03-04', text: 'March note one.' }),
      makeEntry({ date: '2026-03-11', text: 'March note two.' }),
      makeEntry({ date: '2026-12-20', text: 'December note with photo.', photo }),
    ];
    const report = buildYearWrappedReport(entries, 2026);
    const slides = buildWrappedSlides(report);

    expect(slides.map((s) => s.id)).toEqual([
      'opening',
      'm-3',
      'm-12',
      'clusters',
      'photos',
      'closing',
    ]);
    expect(slides.find((s) => s.id === 'm-3')?.durationMs).toBe(6000);
    expect(slides.find((s) => s.id === 'm-12')?.durationMs).toBe(5000);
    expect(buildWrappedSubtitle(report)).toBe(
      'Chronological review across 2 active months, grouped themes & personal verdict',
    );
  });

  it('omits all months and empty Themes when year has zero entries', () => {
    const report = buildYearWrappedReport([], 2026);
    const slides = buildWrappedSlides(report);

    expect(slides.map((s) => s.id)).toEqual(['opening', 'closing']);
    expect(buildWrappedSubtitle(report)).toBe('Year-end archive summary & personal verdict');
  });

  it('includes all 12 months when every month has entries', () => {
    const entries = Array.from({ length: 12 }, (_, idx) => {
      const m = String(idx + 1).padStart(2, '0');
      return makeEntry({ date: `2026-${m}-15`, text: `Entry for month ${idx + 1}` });
    });
    const report = buildYearWrappedReport(entries, 2026);
    const slides = buildWrappedSlides(report);

    expect(slides.filter((s) => s.kind === 'month')).toHaveLength(12);
    expect(buildWrappedSubtitle(report)).toBe(
      'Chronological January–December review, grouped themes & personal verdict',
    );
  });

  it('computes timeline offsets, boundary seeking, and M:SS clock formatting accurately', () => {
    const slides = [
      { durationMs: 5000 },
      { durationMs: 7000 },
      { durationMs: 5000 },
    ];
    const metrics = computeTimelineMetrics(slides);
    expect(metrics.totalDurationMs).toBe(17000);
    expect(metrics.offsets).toEqual([
      { startMs: 0, endMs: 5000, durationMs: 5000 },
      { startMs: 5000, endMs: 12000, durationMs: 7000 },
      { startMs: 12000, endMs: 17000, durationMs: 5000 },
    ]);

    expect(resolveTimelinePosition(slides, -500)).toEqual({ slideIndex: 0, elapsedInSlideMs: 0 });
    expect(resolveTimelinePosition(slides, 2500)).toEqual({ slideIndex: 0, elapsedInSlideMs: 2500 });
    expect(resolveTimelinePosition(slides, 5000)).toEqual({ slideIndex: 1, elapsedInSlideMs: 0 });
    expect(resolveTimelinePosition(slides, 9200)).toEqual({ slideIndex: 1, elapsedInSlideMs: 4200 });
    expect(resolveTimelinePosition(slides, 17000)).toEqual({ slideIndex: 2, elapsedInSlideMs: 5000 });
    expect(resolveTimelinePosition(slides, 99999)).toEqual({ slideIndex: 2, elapsedInSlideMs: 5000 });

    expect(formatTimelineClock(0)).toBe('0:00');
    expect(formatTimelineClock(4999)).toBe('0:04');
    expect(formatTimelineClock(5000)).toBe('0:05');
    expect(formatTimelineClock(65000)).toBe('1:05');
  });
});

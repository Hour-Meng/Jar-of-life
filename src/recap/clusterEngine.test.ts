import { describe, expect, it } from 'vitest';
import type { JarEntry } from '../types/jar';
import { buildYearWrappedReport, clusterAchievements } from './clusterEngine';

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

describe('clusterAchievements and Wrapped report engine', () => {
  it('groups similar achievement paragraphs together meaningfully', () => {
    const entries: JarEntry[] = [
      makeEntry({
        date: '2026-01-12',
        title: 'Morning run',
        text: 'Ran 5 kilometers along the river trail and kept an even running pace.',
        mood: 'motion',
      }),
      makeEntry({
        date: '2026-04-18',
        title: 'Marathon build',
        text: 'Completed a 16 km trail running session preparing for the autumn marathon.',
        mood: 'motion',
      }),
      makeEntry({
        date: '2026-02-05',
        title: 'Release v1',
        text: 'Shipped the open-source TypeScript parser and fixed two build bugs on GitHub.',
        mood: 'craft',
      }),
      makeEntry({
        date: '2026-07-19',
        title: 'Design polish',
        text: 'Built and deployed the GitHub release script with clean TypeScript tests.',
        mood: 'craft',
      }),
      makeEntry({
        date: '2026-11-24',
        title: 'Family dinner',
        text: 'Cooked homemade sourdough and roasted dinner with family and friends.',
        mood: 'kinship',
      }),
    ];

    const clusters = clusterAchievements(entries);
    expect(clusters.length).toBeGreaterThanOrEqual(3);

    const runCluster = clusters.find((c) => c.domainTag.includes('Movement'));
    const buildCluster = clusters.find((c) => c.domainTag.includes('Craft'));
    const familyCluster = clusters.find((c) => c.domainTag.includes('Kinship'));

    expect(runCluster?.count).toBe(2);
    expect(buildCluster?.count).toBe(2);
    expect(familyCluster?.count).toBe(1);
  });

  it('produces chronological January to December chapters and calibrated judgment', () => {
    const entries: JarEntry[] = [
      makeEntry({ date: '2026-01-01', text: 'Started the daily jar habit cleanly.', mood: 'milestone' }),
      makeEntry({ date: '2026-01-02', text: 'Logged day two before sleep.', mood: 'quiet' }),
      makeEntry({ date: '2026-01-03', text: 'Kept the three-day streak going.', mood: 'quiet' }),
      makeEntry({
        date: '2026-10-31',
        text: 'Carved a lantern and hosted neighbors.',
        mood: 'kinship',
        photo: {
          id: 'p1',
          dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
          thumbUrl: 'data:image/png;base64,iVBORw0KGgo=',
          alt: 'Carved pumpkin on porch',
          width: 400,
          height: 400,
        },
      }),
      makeEntry({ date: '2026-12-30', text: 'Finished wrapping the December summary.', mood: 'craft' }),
    ];

    const report = buildYearWrappedReport(entries, 2026);
    expect(report.year).toBe(2026);
    expect(report.filledDays).toBe(5);
    expect(report.longestStreak).toBe(3);
    expect(report.totalPhotos).toBe(1);
    expect(report.chapters).toHaveLength(12);
    expect(report.chapters[0].monthName).toBe('January');
    expect(report.chapters[0].entryCount).toBe(3);
    expect(report.chapters[9].monthName).toBe('October');
    expect(report.chapters[9].photoCount).toBe(1);
    expect(report.chapters[11].monthName).toBe('December');
    expect(report.chapters[11].entryCount).toBe(1);
    expect(report.congratsNote).toContain('Congratulations');
  });

  it('handles an empty year gracefully without fabricated numbers', () => {
    const report = buildYearWrappedReport([], 2026);
    expect(report.filledDays).toBe(0);
    expect(report.completionRate).toBe(0);
    expect(report.longestStreak).toBe(0);
    expect(report.archivistTitle).toBe('Blank Ledger');
    expect(report.chapters).toHaveLength(12);
  });

  it('places Golden Cards first in every month chapter even when shorter than other entries', () => {
    const photo = {
      id: 'p-mar',
      dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
      thumbUrl: 'data:image/png;base64,iVBORw0KGgo=',
      alt: 'March mountain walk',
      width: 400,
      height: 400,
    };

    const entries: JarEntry[] = [
      // March: 3 longer/photo entries + 1 short Golden Card
      makeEntry({
        id: 'mar-photo-long',
        date: '2026-03-04',
        text: 'Long detailed paragraph with a photograph attached that normally dominates score.',
        photo,
      }),
      makeEntry({
        id: 'mar-essay-1',
        date: '2026-03-10',
        text: 'Another very long reflective journal paragraph written after an evening walk.',
      }),
      makeEntry({
        id: 'mar-essay-2',
        date: '2026-03-15',
        text: 'A third detailed journal entry about work and daily craft milestones.',
      }),
      makeEntry({
        id: 'mar-golden',
        date: '2026-03-22',
        title: 'Most important moment',
        text: 'Short golden note.',
        mood: 'milestone',
        isGolden: true,
      }),
      // July: multiple Golden Cards + regular entry
      makeEntry({
        id: 'jul-regular',
        date: '2026-07-02',
        text: 'Very long regular July paragraph that should trail behind every golden card.',
        photo,
      }),
      makeEntry({
        id: 'jul-golden-1',
        date: '2026-07-11',
        text: 'First golden card.',
        isGolden: true,
      }),
      makeEntry({
        id: 'jul-golden-2',
        date: '2026-07-18',
        text: 'Second golden card with more detail.',
        isGolden: true,
      }),
      makeEntry({
        id: 'jul-golden-3',
        date: '2026-07-24',
        text: 'Third golden card.',
        isGolden: true,
      }),
      makeEntry({
        id: 'jul-golden-4',
        date: '2026-07-29',
        text: 'Fourth golden card.',
        isGolden: true,
      }),
    ];

    const report = buildYearWrappedReport(entries, 2026);
    const march = report.chapters[2];
    expect(march.monthName).toBe('March');
    expect(march.highlights).toHaveLength(3);
    expect(march.highlights[0].id).toBe('mar-golden');
    expect(march.highlights[0].isGolden).toBe(true);

    const july = report.chapters[6];
    expect(july.monthName).toBe('July');
    expect(july.highlights).toHaveLength(4);
    expect(july.highlights.every((e) => e.isGolden)).toBe(true);
  });
});

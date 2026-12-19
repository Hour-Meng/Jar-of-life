import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MONTHLY_BASELINES, WORLD_EVENTS } from '../calendar/worldEvents';
import { EventCardArtwork } from './EventCardArtwork';
import { SeasonsDialog } from './SeasonsDialog';

function extractCssBlock(css: string, selector: string): string {
  const idx = css.indexOf(selector);
  expect(idx, `Missing CSS block for ${selector}`).toBeGreaterThanOrEqual(0);
  const openBrace = css.indexOf('{', idx);
  let depth = 0;
  for (let i = openBrace; i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}') {
      depth--;
      if (depth === 0) return css.slice(openBrace + 1, i);
    }
  }
  throw new Error(`Unclosed CSS block for ${selector}`);
}

describe('SeasonsDialog & scroll stability', () => {
  it('renders all 17 worldwide event cards and 12 monthly seasons with unique SVG gradient IDs', () => {
    const html = renderToStaticMarkup(
      createElement(SeasonsDialog, {
        open: true,
        onClose: () => {},
        year: 2026,
        activeAtmosphere: WORLD_EVENTS[10], // Halloween
        previewEventId: 'event-halloween',
        simulatedDateTime: null,
        onSelectPreviewEvent: () => {},
        onSimulateDateTime: () => {},
      }),
    );

    expect(html).toContain(`Worldwide Cultural &amp; Astronomical Events (${WORLD_EVENTS.length})`);
    for (const ev of WORLD_EVENTS) {
      expect(html).toContain(ev.name.replace(/&/g, '&amp;'));
    }
    expect(html).toContain('Active');
    expect(html).toContain('Twelve Monthly Seasons');
    for (const month of MONTHLY_BASELINES) {
      expect(html).toContain(month.name.replace(/&/g, '&amp;'));
    }

    const skyIds = [...html.matchAll(/linearGradient id="([^"]+)"/g)].map((m) => m[1]);
    expect(skyIds.length).toBeGreaterThanOrEqual(WORLD_EVENTS.length * 2);
    expect(new Set(skyIds).size).toBe(skyIds.length);
  });

  it('memoizes SeasonsDialog and EventCardArtwork to skip 1-second clock tick re-renders', () => {
    expect((SeasonsDialog as unknown as { $$typeof?: symbol }).$$typeof).toBe(
      Symbol.for('react.memo'),
    );
    expect((EventCardArtwork as unknown as { $$typeof?: symbol }).$$typeof).toBe(
      Symbol.for('react.memo'),
    );
  });

  it('keeps dialog scrolling immune to hover-induced scroll anchoring and layout shifts', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/styles/app.css'), 'utf8');

    const bodyBlock = extractCssBlock(css, '.jar-dialog__body {');
    expect(bodyBlock).toContain('overflow-y: auto');
    expect(bodyBlock).toContain('overscroll-behavior: contain');
    expect(bodyBlock).toContain('overflow-anchor: none');
    expect(bodyBlock).toContain('scrollbar-gutter: stable');

    const eventTileBlock = extractCssBlock(css, '.season-tile--event {');
    expect(eventTileBlock).toContain('display: flex');
    expect(eventTileBlock).toContain('flex-direction: column');
    expect(eventTileBlock).toContain('overflow: clip');
    expect(eventTileBlock).not.toContain('grid-template-rows');

    const plateBlock = extractCssBlock(css, '.season-tile__plate {');
    expect(plateBlock).toContain('overflow: clip');

    const tileHoverBlock = extractCssBlock(css, '.season-tile:hover {');
    expect(tileHoverBlock).not.toMatch(/transform\s*:/);
    expect(tileHoverBlock).not.toMatch(/translateY\s*\(/);
  });
});

# Contributing to Jar of Life

Thank you for helping improve Jar of Life!

## Development Commands

- `npm install` — Install dependencies
- `npm run dev` — Start local Vite dev server
- `npm test` — Run unit tests (Vitest)
- `npm run build` — Run TypeScript type check and production build

## Adding a New Worldwide Calendar Event

1. Open `src/calendar/worldEvents.ts`.
2. Add a `SeasonAtmosphere` entry to `WORLD_EVENTS` with:
   - Unique `id` (e.g. `event-songkran`)
   - `preferredSurface` (`'light'` or `'dark'`)
   - Valid `anchorHue` and `accentHue` (`0`–`360`) that maintain WCAG AA text contrast in `tokens.css`
   - 3D `scene` colors and `particleStyle`
3. Add its date or calendar resolution check inside `resolveAtmosphereForDate()`.
4. Add unit test coverage in `src/calendar/worldEvents.test.ts` and run `npm test`.

## Design Guidelines

UI tokens live in `tokens.css` and styling rules in `src/styles/app.css`. Please keep all colors in OKLCH tokens, keep clickable labels single-line (`white-space: nowrap`), preserve `:focus-visible` outlines, and test responsive widths down to `320px`.

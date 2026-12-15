# Jar of Life

An open-source, self-hostable 3D interactive daily archive. Write down what you achieved each day — as a paragraph, a photograph, or both — and watch folded paper slips and miniature Polaroid frames stack inside a physical 3D glass jar from January through December.

Ten minutes before the new year (`23:50:00` local time on December 31), the jar seals read-only and begins a live countdown. At midnight, the cork pops, the glass shatters open in 3D, and your memories bloom into a chronological **January–December Wrapped** recap that groups similar achievements together and delivers an honest year-end review.

---

## Features

- **Interactive 3D Glass Jar Home Screen (Three.js)**
  - Orbit 360°, zoom, reset camera, and click the cork/brass lid to open or close it.
  - Every entry becomes a physical 3D object stacked chronologically from bottom to top — folded wax-sealed paper slips for notes and framed Polaroids textured from your real photos.
  - Hover or click any slip or photo inside the jar to read and inspect it.
  - Fills smoothly toward the shoulder as you approach `365/366` days.

- **Paragraphs, Photographs, or Both**
  - Log today’s reflection, upload a photograph (resized & compressed locally in-browser so a full year fits comfortably inside IndexedDB), or combine both.
  - Edit or remove slips freely with an optimistic Undo toast — until the year-end lock begins.

- **Worldwide Seasonal & Cultural Calendar Atmospheres**
  - Automatically adapts the 3D scene lighting, sky gradient, ambient particles, and palette tokens to the current month and **17 worldwide events**, including:
    - **Halloween · Samhain Eve** (Oct 24–31)
    - **Día de los Muertos** (Nov 1–2)
    - **Diwali · Festival of Lights** (Kartika New Moon window)
    - **Lunar New Year** (Chinese lunisolar `M01`)
    - **Holi · Festival of Colors** (March full moon)
    - **Vernal Equinox & Hanami (Cherry Blossom)** (Mar 20 – Apr 10)
    - **Eid al-Fitr** (Shawwal 1–3, where Intl Islamic calendar is supported)
    - **Hanukkah** (Kislev 25 – Tevet 2, where Intl Hebrew calendar is supported)
    - **Tanabata · Star Crossing** (Jul 6–8)
    - **Mid-Autumn Harvest Moon** (Lunar Month 8)
    - **Summer & Winter Solstices**, **Holiday Lights**, and **New Year’s Eve Finale**
  - Plus **12 baseline monthly seasons** and a live **Seasons & Time Simulator** in the UI so you can preview any event or test the countdown immediately.

- **10-Minute Year-End Lock, Glass Shatter & Wrapped Recap**
  - Powered by the `Temporal` API (`temporal-polyfill` bundled locally for cross-browser parity) in the user’s local IANA time zone.
  - From **Dec 31 `23:50:00` to `23:59:59`**, all creation/editing locks read-only and a live `MM:SS` countdown ticks beside and above the jar.
  - At **`00:00:00`**, the glass cylinder shatters into 3D fragments and opens the **January–December Wrapped** story deck:
    - Walks chronologically from **January to December**.
    - Groups similar paragraphs automatically using client-side **TF-IDF + cosine similarity + semantic clustering** (works 100% offline with zero API keys).
    - Judges consistency, streaks, momentum, and themes with personalized congratulations, and exports a downloadable PNG keepsake poster.
    - Optionally connects to a local **Ollama** or OpenAI-compatible endpoint in Settings for custom editorial prose.

- **Local-First Privacy & Portability**
  - Zero mandatory backend, zero database setup, zero telemetry. Everything lives in your browser’s `IndexedDB` with 1-click JSON export/import.

---

## Quick Start (Linux, macOS, Windows)

### Prerequisites

- **Node.js `>= 18`** (tested on Node `18`, `20`, `22`, `26`) and `npm`

### 1. Clone and install

```bash
git clone https://github.com/<your-username>/jar-of-life.git
cd jar-of-life
npm install
```

### 2. Run locally

```bash
npm run dev
```

Open the local URL printed in your terminal (usually `http://localhost:5173`). Works identically on **Windows (PowerShell / CMD / WSL)**, **macOS**, and **Linux**.

### 3. Build for static hosting

```bash
npm run build
```

This generates a standalone static bundle in `dist/` you can deploy anywhere:
- **GitHub Pages** (set `VITE_BASE_PATH=/<repo-name>/` before building if hosting at a subpath)
- **Netlify / Vercel / Cloudflare Pages** (build command: `npm run build`, output directory: `dist`)
- **Any local static server** (`npx serve dist`)

---

## Self-Hosting with Docker (All OS)

Run a single Nginx container with zero manual Node setup:

```bash
docker compose up -d --build
```

Then visit `http://localhost:8080`.

---

## Testing & Previewing Year-End Features Anytime

Because you shouldn’t have to wait until December 31 to verify the app:

1. Open **Settings → Sample Year Demo** and click **Load 240+ day sample** (or **Fill entire year (100%)**).
2. Open **Seasons** to preview **Halloween**, **Lunar New Year**, **Diwali**, **Hanami**, or click **Dec 31 · 10-Min Lock** / **Dec 31 · 8s to Explosion** to watch the live read-only countdown and midnight jar explosion into **Wrapped**.

---

## Automated Tests

```bash
npm test
```

Runs Vitest across the seasonal calendar resolver, 10-minute `Temporal` New Year lock & countdown math, and the TF-IDF similarity clustering & Jan–Dec Wrapped engine.

---

## Tech Stack

- **UI & Build:** React 19, TypeScript, Vite
- **3D Rendering:** Three.js (`LatheGeometry` physical glass, `OrbitControls`, raycasted 3D slips & Polaroid photo textures, procedural shard explosion)
- **Calendar & Timezones:** `Temporal` (`temporal-polyfill` bundled offline)
- **Persistence:** Browser `IndexedDB` + JSON Archive Export/Import
- **Icons:** `lucide-react`

---

## License

MIT License — see [`LICENSE`](LICENSE).

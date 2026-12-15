# Jar of Life

An open-source, local-first 3D daily achievement jar built with React, TypeScript, and Three.js.

Write down a meaningful moment or attach a photograph each day, and watch folded wax-sealed paper slips and miniature Polaroid frames stack inside a physical 3D glass jar across the year. Ten minutes before midnight on December 31 (`23:50:00` local time), the jar seals read-only with a live countdown. At midnight, the cork pops, the glass shatters open in 3D, and your memories unfold into a chronological **Wrapped** recap.

---

## Why I Created Jar of Life

Most of us achieve many meaningful things throughout our lives—big milestones, quiet personal wins, days we showed up when it wasn't easy—yet when someone asks us what we accomplished this year, or when we pause to look back, we often draw a blank or forget them.

Forgetting what you achieved does not mean you never achieved it. More often than not, what makes people feel stuck—or feel as if their days all blur together without progress—isn't a lack of growth. The only thing missing is a tangible reminder of everything you have already built, survived, and accomplished along the way.

I created **Jar of Life** to be that reminder: a quiet place to collect the moments worth keeping, see them accumulate physically day by day, and revisit your own story at the end of the year. I hope this Jar of Life always reminds you of the amazing milestones you have achieved so far.

---

## Features

- **Interactive 3D Glass Jar (`Three.js`)**
  - Orbit 360°, scroll to zoom, switch to **Top view**, or **Reset** the camera anytime.
  - Click the cork/brass lid (or **Open lid**) to unseal and inspect the jar.
  - Every note becomes a folded, wax-sealed 3D paper slip; entries with photos become framed 3D Polaroid cards textured from your images.
  - Hover or click any slip or Polaroid inside the glass to read, edit, or delete it (with an Undo toast).
  - Mark extra-special memories as a **Golden Card** so they gleam in gold inside the jar and appear first in your Wrapped month chapters.

- **Notes, Photographs, or Both**
  - Log a headline, a short sentence, or a full reflection—or attach a photograph (compressed locally in-browser so a full year fits comfortably in `IndexedDB`).
  - Tag each slip with a mood (`milestone`, `craft`, `quiet`, `kinship`, `motion`, `wonder`) that tints its wax seal inside the jar.
  - Backfill any earlier date in the year via the composer or **Chronicle**.

- **Worldwide Seasonal & Cultural Atmospheres**
  - Adapts the 3D sky, lighting, ambient particles, and adaptive light/dark UI tokens to **12 monthly seasons** and **17 worldwide cultural & astronomical events** (including Lunar New Year, Hanami, Holi, Eid al-Fitr, Diwali, Día de los Muertos, Halloween, Hanukkah, Mid-Autumn, Tanabata, Solstices, and New Year's Eve).
  - Includes a built-in **Seasons** time simulator so you can preview any atmosphere or test the year-end countdown without waiting for December 31.

- **Year-End Countdown Lock, 3D Glass Shatter & Wrapped Theater**
  - Uses the `Temporal` API (`temporal-polyfill` bundled offline) in your local IANA time zone.
  - From December 31 `23:50:00` to `23:59:59`, editing locks read-only with a live `MM:SS` countdown.
  - At `00:00:00`, the jar shatters in 3D and unlocks **Wrapped**:
    - Walks chronologically through **only the months you logged entries in** (skipping empty months if you started mid-year), alongside your overall **Verdict**, **Themes**, **Photos** contact sheet, and **Keepsake** card.
    - Groups similar achievements locally using client-side **TF-IDF + cosine similarity + semantic domain clustering** (100% offline, no API key required).
    - Includes a **YouTube-style red auto-play timeline** showing each card's duration, live progress fill, hover chapter previews, click/drag scrubbing, and `Auto-play` / `Pause` / `Resume` / `Replay` controls.
    - Exports a downloadable PNG keepsake poster, with optional BYOK / local **Ollama** prose refinement in **Settings**.

- **Local-First Privacy & Zero Mandatory Backend**
  - No accounts, no tracking, and no external database required. Your notes and photos stay in your browser's `IndexedDB`, with 1-click JSON export and import for backups or moving across devices.

---

## How to Use

1. **Add a note or photo**
   - Click **Add note** in the top bar.
   - Keep today's date (or pick an earlier date in the current year to backfill), choose a memory category, enter a title/reflection and/or attach an image, and optionally check **Golden Card**.
   - Click **Drop into jar** (or press `Cmd/Ctrl + Enter`) to watch your slip drop into the 3D jar.
2. **Explore your jar**
   - Drag around the canvas to orbit 360°, scroll to zoom, and hover or click any floating/stacked card to open the slip inspector.
3. **Search & filter in `Chronicle`**
   - Open **Chronicle** from the top navigation to filter by month, card type (`All`, `Golden`, `Photos`, `Notes`), or search across titles, text, dates, and photo captions.
4. **Preview seasons & year-end countdown in `Seasons`**
   - Open **Seasons** to preview any monthly or global event atmosphere, or try presets like **Dec 31 · 10-Min Lock** and **Dec 31 · 8s to Explosion**. Click **Return to live clock** when finished.
5. **Replay your year in `Wrapped`**
   - Open **Wrapped** anytime (or let it open automatically after the midnight glass shatter).
   - Jump between chapters at the top, press **Auto-play** to watch the red timeline advance through each active card, scrub along the red progress bar, or click **Download keepsake poster (PNG)** on the final card.
6. **Back up & personalize in `Settings`**
   - Add your optional archivist name (printed on your Wrapped PNG poster), switch paper surface mode (`Auto`, `Daylight Archival Paper`, `Evening Study Ink`), load or clear demo sample entries, export/import `.json` backups, or optionally configure an OpenAI-compatible / local Ollama endpoint for AI recap polish.

---

## Setup & Installation

### Prerequisites

- **Node.js `>= 18`** and **`npm`** (works on Linux, macOS, and Windows)
- *Optional:* **Docker** and **Docker Compose** for containerized self-hosting

### 1. Clone and Install

```bash
git clone https://github.com/<your-username>/jar-of-life.git
cd jar-of-life
npm install
```

### 2. Run Locally (Development)

```bash
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`).

### 3. Build for Static Hosting

```bash
npm run build
```

This runs TypeScript type checking (`tsc -b`) and outputs a static production bundle into `dist/` that you can preview locally with:

```bash
npm run preview
```

#### Deploying to GitHub Pages, Netlify, Vercel, or Cloudflare Pages

- **GitHub Pages (subpath deployment):** If hosting at `https://<username>.github.io/<repo-name>/`, set `VITE_BASE_PATH` (see [`.env.example`](.env.example)):

  ```bash
  VITE_BASE_PATH=/jar-of-life/ npm run build
  ```

  Then publish the generated `dist/` folder to GitHub Pages.
- **Root domain hosts (Netlify / Vercel / Cloudflare Pages):** Use build command `npm run build` and publish directory `dist`.

### 4. Self-Hosting with Docker

Run a production Nginx container (serves the built app on port `8080`) with zero manual Node setup:

```bash
docker compose up -d --build
```

Then open `http://localhost:8080`.

---

## Development Scripts & Testing

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the local Vite development server |
| `npm run build` | Type-check with `tsc -b` and create the production bundle in `dist/` |
| `npm run preview` | Preview the production `dist/` build locally |
| `npm test` | Run the Vitest unit test suite once |
| `npm run test:watch` | Run Vitest in watch mode |

Want to preview a brimming jar right away? Open **Settings → Sample Year Demo** and click **Load 240+ day sample** or **Fill entire year (100%)** (tagged separately so you can remove demo entries later without touching your own).

---

## Project Structure

```text
src/
├── calendar/     # Temporal date/countdown math & 17 worldwide + 12 monthly atmospheres
├── components/   # React dialogs & 3D stage wrapper (Composer, Inspector, Chronicle, Seasons, Wrapped, Settings)
├── recap/        # Client-side TF-IDF clustering, optional AI enhancer, and Wrapped slide/timeline logic
├── storage/      # IndexedDB persistence, image compression, JSON backup export/import, and sample data generator
├── styles/       # Application stylesheet (app.css, paired with root tokens.css)
├── three/        # Three.js glass jar scene, raycast pointer selection, particles, and seasonal 3D props
└── types/        # Shared TypeScript domain interfaces
```

---

## Tech Stack

- **UI & Build:** React 19, TypeScript, Vite
- **3D Graphics:** Three.js (`LatheGeometry` glass jar, `OrbitControls`, raycasted 3D slips & Polaroids, procedural shatter animation)
- **Dates & Timezones:** `Temporal` (`temporal-polyfill` bundled locally)
- **Storage:** Browser `IndexedDB` + JSON Archive Export/Import
- **Testing:** Vitest
- **Icons:** `lucide-react`

---

## Contributing & License

Contributions are welcome — see [`CONTRIBUTING.md`](CONTRIBUTING.md) for development commands, design token rules, and instructions on adding new worldwide calendar events.

Licensed under the **MIT License** — see [`LICENSE`](LICENSE).

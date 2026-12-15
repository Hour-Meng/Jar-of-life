import { getTemporal } from '../calendar/temporal';
import type { JarEntry, JarMood, JarPhoto } from '../types/jar';

interface CuratedBeat {
  title: string;
  text: string;
  mood: JarMood;
  photoTitle?: string;
  palette?: [string, string, string];
}

const CURATED_BEATS: CuratedBeat[] = [
  {
    title: 'First 5 km of the year',
    text: 'Ran five slow kilometers along the frozen canal before sunrise and logged my pace cleanly.',
    mood: 'motion',
    photoTitle: 'Canal sunrise frost',
    palette: ['#233447', '#d9915b', '#e9d8be'],
  },
  {
    title: 'Sourdough starter revived',
    text: 'Fed the rye jar after winter break and baked two crusty loaves with neighbors over coffee.',
    mood: 'kinship',
  },
  {
    title: 'Shipped v1 open-source tool',
    text: 'Published the local CLI release on GitHub after squashing three stubborn parser bugs.',
    mood: 'craft',
    photoTitle: 'Desk notebook & espresso',
    palette: ['#262321', '#b8573b', '#ede4d5'],
  },
  {
    title: 'Lantern walk with Maya',
    text: 'Met Maya and Sam for dumplings and lantern dusk downtown; laughed until midnight.',
    mood: 'kinship',
    photoTitle: 'Evening paper lanterns',
    palette: ['#2e1318', '#e3643b', '#f2c06b'],
  },
  {
    title: 'Finished reading Dune',
    text: 'Closed the final chapter in the quiet armchair before rain hit the window glass.',
    mood: 'quiet',
  },
  {
    title: 'Half-marathon milestone',
    text: 'Completed 21.1 km steady negative splits in training without stopping once on the river bridge.',
    mood: 'milestone',
    photoTitle: 'River bridge mile 13',
    palette: ['#284457', '#e6ad5c', '#f2ede2'],
  },
  {
    title: 'Ceramic studio bowl',
    text: 'Trimmed and glazed four stoneware bowls at the pottery wheel without collapsing a rim.',
    mood: 'craft',
  },
  {
    title: 'Cherry blossom morning',
    text: 'Biked early through the park under falling sakura petals and sketched the greenhouse roof.',
    mood: 'wonder',
    photoTitle: 'Sakura avenue at 7 AM',
    palette: ['#5c4e55', '#e5a4b2', '#f7eff0'],
  },
  {
    title: 'Spanish conversation hour',
    text: 'Held a full forty-minute conversation in Spanish with Elena without switching back to English.',
    mood: 'milestone',
  },
  {
    title: 'Mountain ridge hike',
    text: 'Climbed 900 meters above the pine valley; packed soup in a thermos for the windy summit.',
    mood: 'motion',
    photoTitle: 'Pine ridge overlook',
    palette: ['#22382c', '#6c916b', '#ebe8dc'],
  },
  {
    title: 'Cleaned out the studio archive',
    text: 'Cataloged three years of sketches and donated old lenses to a community youth darkroom.',
    mood: 'craft',
  },
  {
    title: 'Family Sunday roast',
    text: 'Cooked garlic rosemary potatoes for Dad and Mom and fixed their slow home printer.',
    mood: 'kinship',
    photoTitle: 'Kitchen table candles',
    palette: ['#38261d', '#d97b45', '#f5e6cf'],
  },
  {
    title: 'Midsummer night swim',
    text: 'Swam out to the wooden dock under the longest golden twilight of June.',
    mood: 'wonder',
    photoTitle: 'June lake reflection',
    palette: ['#1d3247', '#e39e46', '#f2dec0'],
  },
  {
    title: 'Piano prelude memorized',
    text: 'Played the entire Chopin prelude from memory with steady tempo in both hands.',
    mood: 'craft',
  },
  {
    title: 'Autumn marathon medal',
    text: 'Crossed the 42.2 km finish line in crisp October air after sixteen weeks of morning runs.',
    mood: 'milestone',
    photoTitle: 'October finish arch',
    palette: ['#3d231b', '#d9632b', '#f2d9b8'],
  },
  {
    title: 'Marigold vigil & memory tea',
    text: 'Set orange marigolds beside Grandmother’s framed portrait and wrote down her cardamom cake recipe.',
    mood: 'kinship',
    photoTitle: 'Marigolds & warm tea',
    palette: ['#29172e', '#eb8d2d', '#f5cb6c'],
  },
  {
    title: 'Year-end prototype review',
    text: 'Wrapped the December design critique cleanly and left every ticket documented for January.',
    mood: 'craft',
  },
  {
    title: 'First snow quiet walk',
    text: 'Walked twenty quiet minutes in fresh snow without headphones and appreciated how far the year came.',
    mood: 'quiet',
    photoTitle: 'Snowy streetlamps',
    palette: ['#1b232e', '#8aa3bd', '#f0f4f7'],
  },
];

function renderFilmSnapshot(title: string, palette: [string, string, string], seed: number): JarPhoto {
  const [dark, mid, light] = palette;
  const full = document.createElement('canvas');
  full.width = 720;
  full.height = 720;
  const ctx = full.getContext('2d');

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 720);
    grad.addColorStop(0, dark);
    grad.addColorStop(0.55, mid);
    grad.addColorStop(1, light);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 720, 720);

    // Horizon hills / architectural shapes seeded deterministically
    ctx.fillStyle = dark;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.moveTo(0, 480);
    for (let x = 0; x <= 720; x += 60) {
      const y = 440 + Math.sin(x * 0.01 + seed) * 48 + Math.cos(x * 0.023 - seed) * 24;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(720, 720);
    ctx.lineTo(0, 720);
    ctx.closePath();
    ctx.fill();

    // Sun / moon / lantern accent disc
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.arc(210 + ((seed * 97) % 300), 210 + ((seed * 53) % 110), 54, 0, Math.PI * 2);
    ctx.fill();

    // Subtle matte grain bands
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 180; i++) {
      const gx = (i * 137 + seed * 29) % 720;
      const gy = (i * 293 + seed * 61) % 720;
      ctx.fillRect(gx, gy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  const dataUrl = full.toDataURL('image/jpeg', 0.82);

  const thumb = document.createElement('canvas');
  thumb.width = 256;
  thumb.height = 256;
  const tctx = thumb.getContext('2d');
  if (tctx) tctx.drawImage(full, 0, 0, 256, 256);

  return {
    id: `sample-photo-${seed}-${crypto.randomUUID().slice(0, 8)}`,
    dataUrl,
    thumbUrl: thumb.toDataURL('image/jpeg', 0.78),
    alt: title,
    width: 720,
    height: 720,
  };
}

/**
 * Builds a realistic sample year (every 2–3 days across Jan 1 – Dec 31 or up to today)
 * so anyone cloning the open-source repo can preview a brimming 3D jar, countdown,
 * glass explosion, and Jan–Dec Wrapped recap on demand.
 */
export function generateSampleYearEntries(year: number, fillFullYear: boolean = true): JarEntry[] {
  const T = getTemporal();
  const start = T.PlainDate.from({ year, month: 1, day: 1 });
  const totalDays = start.daysInYear;
  const entries: JarEntry[] = [];
  const goldenMonths = new Set<number>();

  for (let d = 0; d < totalDays; d++) {
    // Generate ~220 rich entries across all 12 months (or full 365 if fillFullYear)
    if (!fillFullYear && d % 3 === 1 && d % 5 !== 0) continue;

    const current = start.add({ days: d });
    const beat = CURATED_BEATS[(d * 7 + current.month) % CURATED_BEATS.length];
    const includePhoto = Boolean(beat.photoTitle && d % 9 === 0);

    const variationSuffix =
      d % 4 === 0
        ? ' Kept the evening steady with no screen distractions.'
        : d % 4 === 2
          ? ' Marked this down before turning off the desk lamp.'
          : '';

    const isGolden = beat.mood === 'milestone' && !goldenMonths.has(current.month);
    if (isGolden) {
      goldenMonths.add(current.month);
    }

    entries.push({
      id: `sample-${year}-${current.toString()}`,
      date: current.toString(),
      year: current.year,
      month: current.month,
      day: current.day,
      dayOfYear: current.dayOfYear,
      title: beat.title,
      text: `${beat.text}${variationSuffix}`,
      photo: includePhoto && beat.photoTitle && beat.palette
        ? renderFilmSnapshot(beat.photoTitle, beat.palette, d + 1)
        : undefined,
      mood: beat.mood,
      isGolden: isGolden || undefined,
      isSample: true,
      createdAt: `${current.toString()}T20:15:00Z`,
      updatedAt: `${current.toString()}T20:15:00Z`,
    });
  }

  return entries;
}

import { getTemporal, parsePlainDate } from './temporal';
import type { SeasonAtmosphere } from '../types/jar';

/**
 * Astronomical / lunisolar lookup tables (2024–2035) for global events whose
 * regional calendar conventions vary across browser Intl implementations.
 */
const DIWALI_DATES: Record<number, string> = {
  2024: '2024-11-01',
  2025: '2025-10-20',
  2026: '2026-11-08',
  2027: '2027-10-29',
  2028: '2028-10-17',
  2029: '2029-11-05',
  2030: '2030-10-26',
  2031: '2031-11-14',
  2032: '2032-11-02',
  2033: '2033-10-22',
  2034: '2034-11-10',
  2035: '2035-10-30',
};

const HOLI_DATES: Record<number, string> = {
  2024: '2024-03-25',
  2025: '2025-03-14',
  2026: '2026-03-04',
  2027: '2027-03-22',
  2028: '2028-03-11',
  2029: '2029-03-01',
  2030: '2030-03-20',
  2031: '2031-03-09',
  2032: '2032-03-27',
  2033: '2033-03-16',
  2034: '2034-03-05',
  2035: '2035-03-24',
};

const LUNAR_NEW_YEAR_FALLBACK: Record<number, string> = {
  2024: '2024-02-10',
  2025: '2025-01-29',
  2026: '2026-02-17',
  2027: '2027-02-06',
  2028: '2028-01-26',
  2029: '2029-02-13',
  2030: '2030-02-03',
  2031: '2031-01-23',
  2032: '2032-02-11',
  2033: '2033-01-31',
  2034: '2034-02-19',
  2035: '2035-02-08',
};

const MID_AUTUMN_FALLBACK: Record<number, string> = {
  2024: '2024-09-17',
  2025: '2025-10-06',
  2026: '2026-09-25',
  2027: '2027-09-15',
  2028: '2028-10-03',
  2029: '2029-09-22',
  2030: '2030-09-12',
  2031: '2031-10-01',
  2032: '2032-09-19',
  2033: '2033-09-08',
  2034: '2034-09-27',
  2035: '2035-09-16',
};

function isCalendarSupported(calendarId: string): boolean {
  try {
    return Intl.supportedValuesOf('calendar').includes(calendarId);
  } catch {
    return false;
  }
}

function daysBetweenPlain(aStr: string, bStr: string): number {
  const a = parsePlainDate(aStr);
  const b = parsePlainDate(bStr);
  return a.until(b, { largestUnit: 'day' }).days;
}

function isWithinDays(dateStr: string, centerStr: string | undefined, beforeDays: number, afterDays: number): boolean {
  if (!centerStr) return false;
  const delta = daysBetweenPlain(centerStr, dateStr);
  return delta >= -beforeDays && delta <= afterDays;
}

/**
 * Checks non-Gregorian calendar systems natively via Temporal (`withCalendar`)
 * as prescribed by Modern Web Guidance (`support-global-calendar-systems`),
 * falling back cleanly to curated tables if a runtime lacks a specific calendar.
 */
function checkChineseLunarFestival(dateStr: string): 'lunar-new-year' | 'mid-autumn' | null {
  const pd = parsePlainDate(dateStr);
  if (isCalendarSupported('chinese')) {
    try {
      const ch = pd.withCalendar('chinese');
      if (ch.monthCode === 'M01' && ch.day >= 1 && ch.day <= 5) {
        return 'lunar-new-year';
      }
      // Also catch Lunar New Year's Eve (last day of M12)
      const tomorrow = pd.add({ days: 1 }).withCalendar('chinese');
      if (tomorrow.monthCode === 'M01' && tomorrow.day === 1) {
        return 'lunar-new-year';
      }
      if (ch.monthCode === 'M08' && ch.day >= 13 && ch.day <= 17) {
        return 'mid-autumn';
      }
      return null;
    } catch {
      // Fall through to deterministic lookup table
    }
  }
  if (isWithinDays(dateStr, LUNAR_NEW_YEAR_FALLBACK[pd.year], 1, 4)) return 'lunar-new-year';
  if (isWithinDays(dateStr, MID_AUTUMN_FALLBACK[pd.year], 2, 2)) return 'mid-autumn';
  return null;
}

function checkIslamicFestival(dateStr: string): 'eid-al-fitr' | null {
  const pd = parsePlainDate(dateStr);
  const cal = isCalendarSupported('islamic-umalqura')
    ? 'islamic-umalqura'
    : isCalendarSupported('islamic-civil')
      ? 'islamic-civil'
      : null;
  if (!cal) return null;
  try {
    const islamic = pd.withCalendar(cal);
    // Shawwal (month 10) days 1..3
    if (islamic.month === 10 && islamic.day >= 1 && islamic.day <= 3) {
      return 'eid-al-fitr';
    }
  } catch {
    return null;
  }
  return null;
}

function checkHebrewFestival(dateStr: string): 'hanukkah' | null {
  const pd = parsePlainDate(dateStr);
  if (!isCalendarSupported('hebrew')) return null;
  try {
    const heb = pd.withCalendar('hebrew');
    // Kislev 25 through Tevet 2 (monthCode M03 = Kislev, M04 = Tevet in Temporal Hebrew calendar)
    if ((heb.monthCode === 'M03' && heb.day >= 25) || (heb.monthCode === 'M04' && heb.day <= 2)) {
      return 'hanukkah';
    }
  } catch {
    return null;
  }
  return null;
}

export const WORLD_EVENTS: SeasonAtmosphere[] = [
  {
    id: 'event-new-year-day',
    name: 'New Year Dawn',
    subtitle: 'First light of a clean glass archive',
    regionLabel: 'Worldwide · Jan 1–3',
    windowLabel: 'Jan 1 – Jan 3',
    isGlobalEvent: true,
    preferredSurface: 'dark',
    anchorHue: 255,
    accentHue: 52,
    scene: {
      skyTop: '#111524',
      skyBottom: '#232944',
      horizonGlow: '#d7a952',
      keyLight: '#ffe7ba',
      fillLight: '#7b92c7',
      rimLight: '#f3cb78',
      floorTint: '#181c2e',
      particleColor: '#f6d68f',
      particleSecondary: '#ffffff',
      particleStyle: 'confetti',
      particleCount: 90,
      ambientIntensity: 0.72,
    },
  },
  {
    id: 'event-lunar-new-year',
    name: 'Lunar New Year',
    subtitle: 'Warm silk lanterns & vermilion blessing slips',
    regionLabel: 'East & Southeast Asia · M01',
    windowLabel: 'Lunar Month 1 (Jan–Feb)',
    isGlobalEvent: true,
    preferredSurface: 'dark',
    anchorHue: 25,
    accentHue: 28,
    scene: {
      skyTop: '#1f0e11',
      skyBottom: '#42191c',
      horizonGlow: '#d45a38',
      keyLight: '#ffd1a3',
      fillLight: '#b34636',
      rimLight: '#f2b85b',
      floorTint: '#241114',
      particleColor: '#ef7648',
      particleSecondary: '#f3c168',
      particleStyle: 'lanterns',
      particleCount: 55,
      ambientIntensity: 0.78,
    },
  },
  {
    id: 'event-valentine',
    name: 'Mid-Winter Hearth',
    subtitle: 'Rose-ochre dusk & wax-sealed letters',
    regionLabel: 'Worldwide · Feb 13–15',
    windowLabel: 'Feb 13 – Feb 15',
    isGlobalEvent: true,
    preferredSurface: 'light',
    anchorHue: 20,
    accentHue: 14,
    scene: {
      skyTop: '#f3e7e3',
      skyBottom: '#ead4cd',
      horizonGlow: '#d28e84',
      keyLight: '#fff4ec',
      fillLight: '#d8b7b0',
      rimLight: '#c95c50',
      floorTint: '#e7d5cf',
      particleColor: '#c95f56',
      particleSecondary: '#e5a49a',
      particleStyle: 'petals',
      particleCount: 65,
      ambientIntensity: 0.9,
    },
  },
  {
    id: 'event-holi',
    name: 'Holi · Festival of Colors',
    subtitle: 'Mineral pigment motes in sunlit air',
    regionLabel: 'South Asia & Diaspora · Phalguna',
    windowLabel: 'March Full Moon',
    isGlobalEvent: true,
    preferredSurface: 'light',
    anchorHue: 65,
    accentHue: 342,
    scene: {
      skyTop: '#f6efe4',
      skyBottom: '#eddccf',
      horizonGlow: '#e8a25d',
      keyLight: '#fff9ef',
      fillLight: '#d8b4c9',
      rimLight: '#d95382',
      floorTint: '#e7dcd0',
      particleColor: '#d94d7a',
      particleSecondary: '#e39a32',
      particleStyle: 'pigment',
      particleCount: 110,
      ambientIntensity: 0.95,
    },
  },
  {
    id: 'event-hanami',
    name: 'Vernal Equinox & Hanami',
    subtitle: 'Sakura drift across pale washi skies',
    regionLabel: 'Northern Hemisphere & Japan · Spring',
    windowLabel: 'Mar 20 – Apr 10',
    isGlobalEvent: true,
    preferredSurface: 'light',
    anchorHue: 355,
    accentHue: 350,
    scene: {
      skyTop: '#f5eff0',
      skyBottom: '#eddce0',
      horizonGlow: '#e8b9c2',
      keyLight: '#fff8f5',
      fillLight: '#e3c7ce',
      rimLight: '#d47c8e',
      floorTint: '#ebe0e2',
      particleColor: '#e7a9b6',
      particleSecondary: '#f7dce1',
      particleStyle: 'petals',
      particleCount: 95,
      ambientIntensity: 0.95,
    },
  },
  {
    id: 'event-eid-fitr',
    name: 'Eid al-Fitr Crescent',
    subtitle: 'Evening brass lanterns & starlit peace',
    regionLabel: 'Global Muslim Communities · Shawwal',
    windowLabel: 'Shawwal 1 – 3',
    isGlobalEvent: true,
    preferredSurface: 'dark',
    anchorHue: 225,
    accentHue: 64,
    scene: {
      skyTop: '#0e1924',
      skyBottom: '#1c2e3f',
      horizonGlow: '#c7a45c',
      keyLight: '#ffe8b8',
      fillLight: '#5a7e9e',
      rimLight: '#e4be6c',
      floorTint: '#14212d',
      particleColor: '#e8c46f',
      particleSecondary: '#ffffff',
      particleStyle: 'stars',
      particleCount: 100,
      ambientIntensity: 0.72,
    },
  },
  {
    id: 'event-earth-day',
    name: 'Earth Day Canopy',
    subtitle: 'Botanical moss & quiet morning dew',
    regionLabel: 'Worldwide · Apr 21–23',
    windowLabel: 'Apr 21 – Apr 23',
    isGlobalEvent: true,
    preferredSurface: 'light',
    anchorHue: 142,
    accentHue: 145,
    scene: {
      skyTop: '#eff3ec',
      skyBottom: '#d9e5d4',
      horizonGlow: '#9ec098',
      keyLight: '#fbfff6',
      fillLight: '#b3cbb0',
      rimLight: '#588a5b',
      floorTint: '#dce5d8',
      particleColor: '#75a373',
      particleSecondary: '#b7d4ad',
      particleStyle: 'pollen',
      particleCount: 75,
      ambientIntensity: 0.95,
    },
  },
  {
    id: 'event-solstice-summer',
    name: 'Midsummer Solstice',
    subtitle: 'Longest golden hour of the year',
    regionLabel: 'Worldwide · Jun 20–22',
    windowLabel: 'Jun 20 – Jun 22',
    isGlobalEvent: true,
    preferredSurface: 'light',
    anchorHue: 74,
    accentHue: 45,
    scene: {
      skyTop: '#f8f0dc',
      skyBottom: '#eed8ab',
      horizonGlow: '#e8ad52',
      keyLight: '#fff3d4',
      fillLight: '#dfc18e',
      rimLight: '#d98a2b',
      floorTint: '#e9dcb8',
      particleColor: '#df9c3d',
      particleSecondary: '#f3d48c',
      particleStyle: 'pollen',
      particleCount: 85,
      ambientIntensity: 1.0,
    },
  },
  {
    id: 'event-tanabata',
    name: 'Tanabata · Star Crossing',
    subtitle: 'Summer indigo sky & wish-paper glow',
    regionLabel: 'Japan & Night Skies · Jul 6–8',
    windowLabel: 'Jul 6 – Jul 8',
    isGlobalEvent: true,
    preferredSurface: 'dark',
    anchorHue: 245,
    accentHue: 205,
    scene: {
      skyTop: '#0d1328',
      skyBottom: '#1c294f',
      horizonGlow: '#5d83c7',
      keyLight: '#dbe8ff',
      fillLight: '#5875b5',
      rimLight: '#82b6f5',
      floorTint: '#131b34',
      particleColor: '#b7d4ff',
      particleSecondary: '#f5dc93',
      particleStyle: 'stars',
      particleCount: 120,
      ambientIntensity: 0.72,
    },
  },
  {
    id: 'event-mid-autumn',
    name: 'Mid-Autumn Harvest Moon',
    subtitle: 'Low amber moon & paper-lantern reflection',
    regionLabel: 'East & Southeast Asia · M08',
    windowLabel: 'Lunar Month 8 Day 15',
    isGlobalEvent: true,
    preferredSurface: 'dark',
    anchorHue: 242,
    accentHue: 54,
    scene: {
      skyTop: '#131626',
      skyBottom: '#2b2a42',
      horizonGlow: '#e3a652',
      keyLight: '#ffe2ad',
      fillLight: '#6b759e',
      rimLight: '#f0b85d',
      floorTint: '#1a1d30',
      particleColor: '#efb960',
      particleSecondary: '#f7dca4',
      particleStyle: 'lanterns',
      particleCount: 45,
      ambientIntensity: 0.74,
    },
  },
  {
    id: 'event-halloween',
    name: 'Halloween · Samhain Eve',
    subtitle: 'Obsidian dusk, candlelit pumpkin amber & autumn embers',
    regionLabel: 'Worldwide · Oct 24–31',
    windowLabel: 'Oct 24 – Oct 31',
    isGlobalEvent: true,
    preferredSurface: 'dark',
    anchorHue: 36,
    accentHue: 36,
    scene: {
      skyTop: '#120e16',
      skyBottom: '#2b1814',
      horizonGlow: '#d96324',
      keyLight: '#ffb36b',
      fillLight: '#694e78',
      rimLight: '#f27830',
      floorTint: '#191218',
      particleColor: '#f27c35',
      particleSecondary: '#f7be6d',
      particleStyle: 'embers',
      particleCount: 85,
      ambientIntensity: 0.68,
    },
  },
  {
    id: 'event-dia-muertos',
    name: 'Día de los Muertos',
    subtitle: 'Cempasúchil marigold petals & vigil candlelight',
    regionLabel: 'Mexico & Latin America · Nov 1–2',
    windowLabel: 'Nov 1 – Nov 2',
    isGlobalEvent: true,
    preferredSurface: 'dark',
    anchorHue: 300,
    accentHue: 48,
    scene: {
      skyTop: '#181020',
      skyBottom: '#331d2d',
      horizonGlow: '#e68c2e',
      keyLight: '#ffd28a',
      fillLight: '#7b4d82',
      rimLight: '#f29f33',
      floorTint: '#1f1426',
      particleColor: '#f0942b',
      particleSecondary: '#f7c443',
      particleStyle: 'petals',
      particleCount: 90,
      ambientIntensity: 0.74,
    },
  },
  {
    id: 'event-diwali',
    name: 'Diwali · Festival of Lights',
    subtitle: 'Plum twilight & earthen diya flames',
    regionLabel: 'South Asia & Worldwide · Kartika',
    windowLabel: 'Oct / Nov New Moon',
    isGlobalEvent: true,
    preferredSurface: 'dark',
    anchorHue: 325,
    accentHue: 52,
    scene: {
      skyTop: '#1a101d',
      skyBottom: '#361b2f',
      horizonGlow: '#eb9d3f',
      keyLight: '#ffe0a3',
      fillLight: '#8a527a',
      rimLight: '#f7b64d',
      floorTint: '#211324',
      particleColor: '#f5b84d',
      particleSecondary: '#ffdf9e',
      particleStyle: 'embers',
      particleCount: 95,
      ambientIntensity: 0.76,
    },
  },
  {
    id: 'event-hanukkah',
    name: 'Hanukkah · Festival of Lights',
    subtitle: 'Deep cobalt evening & warm taper glow',
    regionLabel: 'Worldwide · Kislev 25–Tevet 2',
    windowLabel: 'Kislev 25 – Tevet 2',
    isGlobalEvent: true,
    preferredSurface: 'dark',
    anchorHue: 245,
    accentHue: 56,
    scene: {
      skyTop: '#0f1629',
      skyBottom: '#1c2b4a',
      horizonGlow: '#d9b566',
      keyLight: '#ffebc2',
      fillLight: '#5a78ad',
      rimLight: '#e8c472',
      floorTint: '#141d33',
      particleColor: '#f0cb78',
      particleSecondary: '#b3cdf5',
      particleStyle: 'stars',
      particleCount: 80,
      ambientIntensity: 0.74,
    },
  },
  {
    id: 'event-solstice-winter',
    name: 'Winter Solstice · Yule',
    subtitle: 'Deep spruce shadow & hearth ember',
    regionLabel: 'Worldwide · Dec 20–22',
    windowLabel: 'Dec 20 – Dec 22',
    isGlobalEvent: true,
    preferredSurface: 'dark',
    anchorHue: 168,
    accentHue: 40,
    scene: {
      skyTop: '#0e1817',
      skyBottom: '#1c2c29',
      horizonGlow: '#d68949',
      keyLight: '#ffe3c4',
      fillLight: '#5c8279',
      rimLight: '#e8a261',
      floorTint: '#131f1e',
      particleColor: '#e6edf2',
      particleSecondary: '#f0b67d',
      particleStyle: 'snow',
      particleCount: 80,
      ambientIntensity: 0.72,
    },
  },
  {
    id: 'event-christmas',
    name: 'Holiday Lights & Snowfall',
    subtitle: 'Evergreen quiet, wax seal crimson & soft snow',
    regionLabel: 'Worldwide · Dec 23–26',
    windowLabel: 'Dec 23 – Dec 26',
    isGlobalEvent: true,
    preferredSurface: 'dark',
    anchorHue: 158,
    accentHue: 22,
    scene: {
      skyTop: '#101a17',
      skyBottom: '#21312c',
      horizonGlow: '#d46b4b',
      keyLight: '#ffebd1',
      fillLight: '#6b8e80',
      rimLight: '#e89d6b',
      floorTint: '#16221e',
      particleColor: '#f2f5f7',
      particleSecondary: '#f2c883',
      particleStyle: 'snow',
      particleCount: 105,
      ambientIntensity: 0.76,
    },
  },
  {
    id: 'event-nye',
    name: 'New Year’s Eve Finale',
    subtitle: 'Midnight vigil before the glass breaks open',
    regionLabel: 'Worldwide · Dec 31',
    windowLabel: 'Dec 31',
    isGlobalEvent: true,
    preferredSurface: 'dark',
    anchorHue: 255,
    accentHue: 55,
    scene: {
      skyTop: '#0c0f1b',
      skyBottom: '#1c223b',
      horizonGlow: '#e6b85c',
      keyLight: '#fff0cc',
      fillLight: '#6d7fa8',
      rimLight: '#f5c76b',
      floorTint: '#121626',
      particleColor: '#f5cc73',
      particleSecondary: '#ffffff',
      particleStyle: 'stars',
      particleCount: 130,
      ambientIntensity: 0.75,
    },
  },
];

export const MONTHLY_BASELINES: SeasonAtmosphere[] = [
  {
    id: 'month-01',
    name: 'January · Frost Ledger',
    subtitle: 'Crisp winter bone & slate morning light',
    regionLabel: 'Monthly Season · January',
    windowLabel: 'January',
    isGlobalEvent: false,
    preferredSurface: 'light',
    anchorHue: 225,
    accentHue: 228,
    scene: {
      skyTop: '#eef2f6',
      skyBottom: '#d8e1eb',
      horizonGlow: '#b5c6da',
      keyLight: '#ffffff',
      fillLight: '#b3c4d8',
      rimLight: '#7b99bd',
      floorTint: '#dce3ec',
      particleColor: '#ffffff',
      particleSecondary: '#cddbeb',
      particleStyle: 'snow',
      particleCount: 60,
      ambientIntensity: 0.95,
    },
  },
  {
    id: 'month-02',
    name: 'February · Late Thaw',
    subtitle: 'Pale pewter & quiet ink',
    regionLabel: 'Monthly Season · February',
    windowLabel: 'February',
    isGlobalEvent: false,
    preferredSurface: 'light',
    anchorHue: 250,
    accentHue: 255,
    scene: {
      skyTop: '#f0eff4',
      skyBottom: '#dddbe8',
      horizonGlow: '#c0bad4',
      keyLight: '#fdfcff',
      fillLight: '#bdb9d1',
      rimLight: '#887fb5',
      floorTint: '#e0deea',
      particleColor: '#e8e5f2',
      particleSecondary: '#c9c4db',
      particleStyle: 'snow',
      particleCount: 45,
      ambientIntensity: 0.95,
    },
  },
  {
    id: 'month-03',
    name: 'March · First Sprout',
    subtitle: 'Linen paper & emerging birch green',
    regionLabel: 'Monthly Season · March',
    windowLabel: 'March',
    isGlobalEvent: false,
    preferredSurface: 'light',
    anchorHue: 135,
    accentHue: 142,
    scene: {
      skyTop: '#f2f4ee',
      skyBottom: '#dee6d7',
      horizonGlow: '#b8ccb0',
      keyLight: '#fffef7',
      fillLight: '#bfd1ba',
      rimLight: '#6b9a69',
      floorTint: '#e1e8dc',
      particleColor: '#98ba93',
      particleSecondary: '#d8e5cf',
      particleStyle: 'pollen',
      particleCount: 55,
      ambientIntensity: 0.96,
    },
  },
  {
    id: 'month-04',
    name: 'April · Rain & Clay',
    subtitle: 'Cool mist & warm terracotta ink',
    regionLabel: 'Monthly Season · April',
    windowLabel: 'April',
    isGlobalEvent: false,
    preferredSurface: 'light',
    anchorHue: 195,
    accentHue: 28,
    scene: {
      skyTop: '#eef2f3',
      skyBottom: '#d9e3e5',
      horizonGlow: '#cbd3cd',
      keyLight: '#fffaf4',
      fillLight: '#b9cad0',
      rimLight: '#c46c49',
      floorTint: '#dde4e5',
      particleColor: '#9fbcc7',
      particleSecondary: '#d9e7eb',
      particleStyle: 'pollen',
      particleCount: 55,
      ambientIntensity: 0.95,
    },
  },
  {
    id: 'month-05',
    name: 'May · Meadow Ink',
    subtitle: 'Warm stone & botanical clover',
    regionLabel: 'Monthly Season · May',
    windowLabel: 'May',
    isGlobalEvent: false,
    preferredSurface: 'light',
    anchorHue: 105,
    accentHue: 148,
    scene: {
      skyTop: '#f4f3eb',
      skyBottom: '#e2e5d3',
      horizonGlow: '#c9d4b2',
      keyLight: '#fffdf2',
      fillLight: '#c9d2b8',
      rimLight: '#5a8f63',
      floorTint: '#e5e7d8',
      particleColor: '#a6c28e',
      particleSecondary: '#ede7c7',
      particleStyle: 'pollen',
      particleCount: 65,
      ambientIntensity: 0.98,
    },
  },
  {
    id: 'month-06',
    name: 'June · Noon Parchment',
    subtitle: 'Sunlit limestone & dry saffron',
    regionLabel: 'Monthly Season · June',
    windowLabel: 'June',
    isGlobalEvent: false,
    preferredSurface: 'light',
    anchorHue: 82,
    accentHue: 46,
    scene: {
      skyTop: '#f7f3e8',
      skyBottom: '#ece2ca',
      horizonGlow: '#e3c78d',
      keyLight: '#fff8e3',
      fillLight: '#d9cca9',
      rimLight: '#cc8931',
      floorTint: '#eae2ce',
      particleColor: '#e0b35e',
      particleSecondary: '#f5e4b8',
      particleStyle: 'pollen',
      particleCount: 60,
      ambientIntensity: 1.0,
    },
  },
  {
    id: 'month-07',
    name: 'July · Salt & Cobalt',
    subtitle: 'Bright coastal bone & mineral blue',
    regionLabel: 'Monthly Season · July',
    windowLabel: 'July',
    isGlobalEvent: false,
    preferredSurface: 'light',
    anchorHue: 210,
    accentHue: 222,
    scene: {
      skyTop: '#f3f5f7',
      skyBottom: '#dce4ec',
      horizonGlow: '#b9cde0',
      keyLight: '#fffef9',
      fillLight: '#b9cbe0',
      rimLight: '#3f72b8',
      floorTint: '#e1e7ee',
      particleColor: '#8eb1db',
      particleSecondary: '#e3edf7',
      particleStyle: 'pollen',
      particleCount: 55,
      ambientIntensity: 1.0,
    },
  },
  {
    id: 'month-08',
    name: 'August · Goldenrod',
    subtitle: 'Late summer straw & burnt sienna',
    regionLabel: 'Monthly Season · August',
    windowLabel: 'August',
    isGlobalEvent: false,
    preferredSurface: 'light',
    anchorHue: 74,
    accentHue: 36,
    scene: {
      skyTop: '#f6f1e6',
      skyBottom: '#e9dcc2',
      horizonGlow: '#debe85',
      keyLight: '#fff5dd',
      fillLight: '#d8c7a3',
      rimLight: '#c76c34',
      floorTint: '#e8dec9',
      particleColor: '#d99848',
      particleSecondary: '#f0d79e',
      particleStyle: 'pollen',
      particleCount: 65,
      ambientIntensity: 0.98,
    },
  },
  {
    id: 'month-09',
    name: 'September · Equinox',
    subtitle: 'Oat linen & russet bookmark',
    regionLabel: 'Monthly Season · September',
    windowLabel: 'September',
    isGlobalEvent: false,
    preferredSurface: 'light',
    anchorHue: 66,
    accentHue: 30,
    scene: {
      skyTop: '#f5f0e7',
      skyBottom: '#e7dac9',
      horizonGlow: '#d9b592',
      keyLight: '#fff6e8',
      fillLight: '#d1beaa',
      rimLight: '#bf5f39',
      floorTint: '#e6dccf',
      particleColor: '#cf7d4a',
      particleSecondary: '#e5b178',
      particleStyle: 'leaves',
      particleCount: 50,
      ambientIntensity: 0.95,
    },
  },
  {
    id: 'month-10',
    name: 'October · Amber Almanac',
    subtitle: 'Warm parchment & maple foliage',
    regionLabel: 'Monthly Season · October',
    windowLabel: 'October',
    isGlobalEvent: false,
    preferredSurface: 'light',
    anchorHue: 62,
    accentHue: 34,
    scene: {
      skyTop: '#f5efe6',
      skyBottom: '#e8d6c1',
      horizonGlow: '#d99e68',
      keyLight: '#fff2df',
      fillLight: '#d4bca4',
      rimLight: '#c75b2c',
      floorTint: '#e6d8c8',
      particleColor: '#d46a34',
      particleSecondary: '#e39e4b',
      particleStyle: 'leaves',
      particleCount: 70,
      ambientIntensity: 0.94,
    },
  },
  {
    id: 'month-11',
    name: 'November · Slate Study',
    subtitle: 'Cool stone & brass nib',
    regionLabel: 'Monthly Season · November',
    windowLabel: 'November',
    isGlobalEvent: false,
    preferredSurface: 'light',
    anchorHue: 235,
    accentHue: 42,
    scene: {
      skyTop: '#efeff2',
      skyBottom: '#dbdce4',
      horizonGlow: '#c7c2be',
      keyLight: '#fbf8f2',
      fillLight: '#bec2d1',
      rimLight: '#b3753b',
      floorTint: '#dfe0e6',
      particleColor: '#b3895d',
      particleSecondary: '#d1c7bc',
      particleStyle: 'leaves',
      particleCount: 40,
      ambientIntensity: 0.92,
    },
  },
  {
    id: 'month-12',
    name: 'December · Winter Almanac',
    subtitle: 'Archival bone, pine smoke & approaching year-end',
    regionLabel: 'Monthly Season · December',
    windowLabel: 'December',
    isGlobalEvent: false,
    preferredSurface: 'light',
    anchorHue: 78,
    accentHue: 34,
    scene: {
      skyTop: '#f4f1ea',
      skyBottom: '#e4ded3',
      horizonGlow: '#d4be9f',
      keyLight: '#fff8ec',
      fillLight: '#c6c9cf',
      rimLight: '#c45b33',
      floorTint: '#e4dfd6',
      particleColor: '#ffffff',
      particleSecondary: '#dcd6cb',
      particleStyle: 'snow',
      particleCount: 55,
      ambientIntensity: 0.94,
    },
  },
];

export const ALL_ATMOSPHERES: SeasonAtmosphere[] = [...WORLD_EVENTS, ...MONTHLY_BASELINES];

export function getAtmosphereById(id: string | null | undefined): SeasonAtmosphere | undefined {
  if (!id) return undefined;
  return ALL_ATMOSPHERES.find((item) => item.id === id);
}

/**
 * Resolve the active seasonal or worldwide calendar event for any PlainDate (`YYYY-MM-DD`).
 * Priority: exact worldwide cultural/astronomical event windows first, then monthly baseline.
 */
export function resolveAtmosphereForDate(
  dateStr: string,
  previewEventId?: string | null,
): SeasonAtmosphere {
  if (previewEventId) {
    const preview = getAtmosphereById(previewEventId);
    if (preview) return preview;
  }

  const pd = parsePlainDate(dateStr);
  const { year, month, day } = pd;

  // 1. Fixed high-priority dates
  if (month === 12 && day === 31) return getAtmosphereById('event-nye')!;
  if (month === 12 && day >= 23 && day <= 26) return getAtmosphereById('event-christmas')!;
  if (month === 12 && day >= 20 && day <= 22) return getAtmosphereById('event-solstice-winter')!;
  if (month === 1 && day >= 1 && day <= 3) return getAtmosphereById('event-new-year-day')!;
  if (month === 10 && day >= 24 && day <= 31) return getAtmosphereById('event-halloween')!;
  if (month === 11 && (day === 1 || day === 2)) return getAtmosphereById('event-dia-muertos')!;
  if (month === 2 && day >= 13 && day <= 15) return getAtmosphereById('event-valentine')!;
  if (month === 4 && day >= 21 && day <= 23) return getAtmosphereById('event-earth-day')!;
  if (month === 6 && day >= 20 && day <= 22) return getAtmosphereById('event-solstice-summer')!;
  if (month === 7 && day >= 6 && day <= 8) return getAtmosphereById('event-tanabata')!;

  // 2. Lunisolar / global cultural festivals (Temporal non-Gregorian + astronomical fallback)
  const chineseEvent = checkChineseLunarFestival(dateStr);
  if (chineseEvent === 'lunar-new-year') return getAtmosphereById('event-lunar-new-year')!;
  if (chineseEvent === 'mid-autumn') return getAtmosphereById('event-mid-autumn')!;

  if (isWithinDays(dateStr, DIWALI_DATES[year], 2, 2)) {
    return getAtmosphereById('event-diwali')!;
  }
  if (isWithinDays(dateStr, HOLI_DATES[year], 1, 1)) {
    return getAtmosphereById('event-holi')!;
  }
  if (checkIslamicFestival(dateStr) === 'eid-al-fitr') {
    return getAtmosphereById('event-eid-fitr')!;
  }
  if (checkHebrewFestival(dateStr) === 'hanukkah') {
    return getAtmosphereById('event-hanukkah')!;
  }

  // 3. Spring Cherry Blossom / Equinox window
  if ((month === 3 && day >= 20) || (month === 4 && day <= 10)) {
    return getAtmosphereById('event-hanami')!;
  }

  // 4. Fallback to the current month's baseline atmosphere
  const baseline = MONTHLY_BASELINES[month - 1];
  return baseline ?? MONTHLY_BASELINES[11];
}

/**
 * Helper to fetch the representative worldwide event or season badge for a given month (1-12)
 * used inside the January–December Wrapped story deck.
 */
export function getMonthEventSummary(month: number, year: number): string {
  const T = getTemporal();
  const sampleDate = T.PlainDate.from({ year, month, day: 15 }).toString();
  if (month === 1) return 'New Year Dawn & Frost';
  if (month === 2) return 'Lunar New Year & Thaw';
  if (month === 3) return 'Equinox, Holi & First Sprout';
  if (month === 4) return 'Hanami & Earth Canopy';
  if (month === 5) return 'May Meadow';
  if (month === 6) return 'Midsummer Solstice';
  if (month === 7) return 'Tanabata Starlight';
  if (month === 8) return 'Late Summer Goldenrod';
  if (month === 9) return 'Autumn Equinox & Harvest Moon';
  if (month === 10) return 'Amber Foliage & Halloween Eve';
  if (month === 11) return 'Día de los Muertos & Diwali';
  if (month === 12) return 'Solstice, Holiday Lights & Countdown';
  return resolveAtmosphereForDate(sampleDate).name;
}

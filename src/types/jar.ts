export type EntryKind = 'text' | 'photo' | 'both';

export type JarMood =
  | 'milestone'
  | 'craft'
  | 'quiet'
  | 'kinship'
  | 'motion'
  | 'wonder';

export interface JarPhoto {
  /** Unique photo id */
  id: string;
  /** Compressed WebP/JPEG data URL stored in IndexedDB for instant offline + 3D texture loading */
  dataUrl: string;
  /** Downscaled thumbnail data URL used inside 3D Polaroid cards to keep GPU memory tight */
  thumbUrl: string;
  /** Accessible alt caption describing the photo */
  alt: string;
  width: number;
  height: number;
}

export interface JarEntry {
  id: string;
  /** ISO calendar date YYYY-MM-DD in the user's local calendar (no UTC drift) */
  date: string;
  /** Year integer for fast filtering */
  year: number;
  /** Month 1-12 */
  month: number;
  /** Day of month 1-31 */
  day: number;
  /** Day of year 1-366 */
  dayOfYear: number;
  /** Optional short headline */
  title?: string;
  /** Paragraph reflection */
  text: string;
  /** Optional photo attachment */
  photo?: JarPhoto;
  /** Semantic vibe tag (user-selectable or auto-suggested) */
  mood: JarMood;
  /** Marks this entry as a Golden Card — most important card in the jar, pinned first in Wrapped */
  isGolden?: boolean;
  /** Whether this entry was synthesized by the optional "Load sample year" demo */
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type SurfaceMode = 'auto' | 'light' | 'dark';

export interface AiRecapConfig {
  enabled: boolean;
  endpointUrl: string;
  apiKey: string;
  model: string;
}

export interface JarSettings {
  ownerName: string;
  surfaceMode: SurfaceMode;
  reduceSceneMotion: boolean;
  /** Optional simulated ISO local datetime string (e.g. "2026-10-31T21:00:00" or "2026-12-31T23:50:10") */
  simulatedDateTime: string | null;
  /** Optional event ID override for live previewing any worldwide seasonal background */
  previewEventId: string | null;
  aiConfig: AiRecapConfig;
}

export interface SeasonAtmosphere {
  id: string;
  name: string;
  subtitle: string;
  regionLabel: string;
  isGlobalEvent: boolean;
  preferredSurface: 'light' | 'dark';
  /** OKLCH hue for neutrals */
  anchorHue: number;
  /** OKLCH hue for single restrained accent */
  accentHue: number;
  /** 3D scene palette colors (hex strings for Three.js) */
  scene: {
    skyTop: string;
    skyBottom: string;
    horizonGlow: string;
    keyLight: string;
    fillLight: string;
    rimLight: string;
    floorTint: string;
    particleColor: string;
    particleSecondary: string;
    particleStyle:
      | 'snow'
      | 'rain'
      | 'petals'
      | 'embers'
      | 'lanterns'
      | 'stars'
      | 'pollen'
      | 'leaves'
      | 'pigment'
      | 'confetti';
    particleCount: number;
    ambientIntensity: number;
  };
  /** Human-readable window label shown in Seasons calendar */
  windowLabel: string;
}

export type YearEndPhase =
  | 'active'          // Normal year: user can freely write, upload photos, edit, inspect
  | 'countdown-lock'  // Dec 31 23:50:00 -> 23:59:59: read-only locked, 10-min countdown running
  | 'exploded'        // Countdown reached midnight (or year has concluded): jar shattered, Wrapped unlocked!
  ;

export interface ClockState {
  /** ISO date YYYY-MM-DD in active timezone */
  plainDate: string;
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  dayOfYear: number;
  daysInYear: number;
  isLeapYear: boolean;
  isSimulated: boolean;
  timeZone: string;
  /** Current phase of the active jar year */
  phase: YearEndPhase;
  /** Seconds remaining until next year's midnight (0..600 during countdown-lock, 0 once exploded) */
  secondsUntilNewYear: number;
  /** Formatted MM:SS string during the 10-minute lock */
  countdownText: string;
}

export interface AchievementCluster {
  id: string;
  label: string;
  domainTag: string;
  keywords: string[];
  entryIds: string[];
  count: number;
  monthsActive: number[];
  sampleHighlights: {
    date: string;
    title?: string;
    excerpt: string;
  }[];
  summaryJudgment: string;
}

export interface MonthChapter {
  month: number;
  monthName: string;
  eventBadge: string;
  entryCount: number;
  photoCount: number;
  wordCount: number;
  topClusterLabel: string | null;
  highlights: JarEntry[];
  verdictLine: string;
}

export interface YearWrappedReport {
  year: number;
  totalDaysInYear: number;
  filledDays: number;
  completionRate: number;
  longestStreak: number;
  totalWords: number;
  totalPhotos: number;
  dominantMood: JarMood;
  archivistTitle: string;
  verdictHeadline: string;
  verdictBody: string;
  congratsNote: string;
  peakMonth: { month: number; name: string; count: number } | null;
  quietMonth: { month: number; name: string; count: number } | null;
  clusters: AchievementCluster[];
  chapters: MonthChapter[];
  aiEnhanced?: boolean;
}

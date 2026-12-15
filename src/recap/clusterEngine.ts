import { getMonthName, getTemporal, parsePlainDate } from '../calendar/temporal';
import { getMonthEventSummary } from '../calendar/worldEvents';
import type {
  AchievementCluster,
  JarEntry,
  JarMood,
  MonthChapter,
  YearWrappedReport,
} from '../types/jar';

const STOPWORDS = new Set([
  'about', 'above', 'after', 'again', 'against', 'almost', 'alone', 'along', 'already',
  'also', 'always', 'among', 'another', 'around', 'away', 'back', 'because', 'been',
  'before', 'being', 'below', 'between', 'both', 'came', 'come', 'could', 'daily',
  'days', 'did', 'didn', 'does', 'doing', 'done', 'down', 'during', 'each', 'else',
  'even', 'ever', 'every', 'everyone', 'everything', 'felt', 'feel', 'feeling', 'few',
  'finally', 'first', 'found', 'from', 'gave', 'getting', 'give', 'goes', 'going',
  'good', 'great', 'had', 'has', 'have', 'having', 'here', 'hers', 'herself', 'him',
  'himself', 'his', 'hour', 'hours', 'however', 'into', 'just', 'keep', 'kept', 'kind',
  'knew', 'know', 'last', 'late', 'later', 'least', 'less', 'like', 'little', 'long',
  'look', 'looked', 'looking', 'made', 'make', 'making', 'many', 'maybe', 'mine', 'more',
  'morning', 'most', 'much', 'must', 'myself', 'near', 'need', 'needed', 'never', 'next',
  'nice', 'night', 'none', 'nothing', 'once', 'only', 'onto', 'other', 'others', 'ours',
  'over', 'own', 'part', 'past', 'really', 'right', 'said', 'same', 'saw', 'says', 'see',
  'seem', 'seen', 'several', 'shall', 'she', 'should', 'since', 'some', 'someone',
  'something', 'sometimes', 'soon', 'still', 'such', 'sure', 'take', 'taken', 'taking',
  'than', 'that', 'the', 'their', 'theirs', 'them', 'themselves', 'then', 'there',
  'these', 'they', 'thing', 'things', 'think', 'this', 'those', 'though', 'three',
  'through', 'time', 'times', 'today', 'together', 'told', 'tomorrow', 'took', 'toward',
  'tried', 'try', 'trying', 'turn', 'turned', 'under', 'until', 'upon', 'used', 'using',
  'very', 'want', 'wanted', 'was', 'watched', 'week', 'weeks', 'well', 'went', 'were',
  'what', 'when', 'where', 'which', 'while', 'white', 'who', 'whole', 'whom', 'whose',
  'why', 'will', 'with', 'within', 'without', 'word', 'worked', 'working', 'would',
  'year', 'years', 'yesterday', 'yet', 'you', 'your', 'yours', 'yourself',
]);

interface DomainAnchor {
  id: string;
  label: string;
  seeds: string[];
}

const DOMAIN_ANCHORS: DomainAnchor[] = [
  {
    id: 'craft-build',
    label: 'Craft, Code & Building',
    seeds: [
      'ship', 'shipped', 'deploy', 'deployed', 'build', 'built', 'code', 'coded', 'feature',
      'bug', 'fix', 'fixed', 'design', 'designed', 'prototype', 'studio', 'project', 'release',
      'released', 'github', 'commit', 'write', 'wrote', 'essay', 'article', 'draft', 'sketch',
      'paint', 'painted', 'ceramic', 'pottery', 'woodwork', 'craft', 'website', 'app', 'camera',
    ],
  },
  {
    id: 'movement-health',
    label: 'Movement & Physical Endurance',
    seeds: [
      'run', 'ran', 'running', 'marathon', 'kilometer', 'km', 'mile', 'miles', 'gym', 'lift',
      'lifted', 'swim', 'swam', 'cycle', 'cycled', 'bike', 'hike', 'hiked', 'trail', 'summit',
      'yoga', 'stretch', 'workout', 'train', 'training', 'sleep', 'rested', 'meditate',
      'meditation', 'walk', 'walked', 'steps', 'climb', 'climbed',
    ],
  },
  {
    id: 'kinship-people',
    label: 'Kinship & Shared Tables',
    seeds: [
      'family', 'mom', 'dad', 'mother', 'father', 'sister', 'brother', 'friend', 'friends',
      'dinner', 'cooked', 'baked', 'recipe', 'bread', 'sourdough', 'coffee', 'tea', 'birthday',
      'wedding', 'reunion', 'call', 'called', 'hosted', 'gift', 'letter', 'laugh', 'laughed',
      'partner', 'visit', 'visited', 'neighbor',
    ],
  },
  {
    id: 'travel-wonder',
    label: 'Travel, Places & Wonder',
    seeds: [
      'trip', 'travel', 'traveled', 'flight', 'train', 'station', 'museum', 'gallery', 'ocean',
      'sea', 'beach', 'mountain', 'forest', 'park', 'sunset', 'sunrise', 'rain', 'snow',
      'concert', 'festival', 'lantern', 'autumn', 'spring', 'garden', 'planted', 'flower',
      'photography', 'photo', 'lens', 'sky', 'stars',
    ],
  },
  {
    id: 'study-growth',
    label: 'Study, Books & Milestones',
    seeds: [
      'book', 'books', 'read', 'reading', 'finish', 'finished', 'course', 'exam', 'passed',
      'degree', 'certificate', 'learned', 'learn', 'language', 'japanese', 'spanish', 'french',
      'piano', 'guitar', 'practice', 'practiced', 'presentation', 'talk', 'interview', 'offer',
      'promotion', 'launch', 'save', 'saved', 'milestone', 'habit',
    ],
  },
];

function normalizeWord(raw: string): string {
  let w = raw.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (w.length > 5 && w.endsWith('ing')) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith('ed')) w = w.slice(0, -2);
  else if (w.length > 4 && w.endsWith('es')) w = w.slice(0, -2);
  else if (w.length > 4 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
  return w;
}

export function tokenizeText(text: string): string[] {
  const words = text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
  return words.map(normalizeWord).filter((w) => w.length >= 3 && !STOPWORDS.has(w));
}

function extractReadableWords(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
}

function buildTfIdfVectors(docs: string[][]): Map<string, number>[] {
  const df = new Map<string, number>();
  for (const tokens of docs) {
    const unique = new Set(tokens);
    for (const term of unique) {
      df.set(term, (df.get(term) ?? 0) + 1);
    }
  }
  const n = Math.max(1, docs.length);
  return docs.map((tokens) => {
    const tf = new Map<string, number>();
    for (const term of tokens) {
      tf.set(term, (tf.get(term) ?? 0) + 1);
    }
    const vec = new Map<string, number>();
    let normSq = 0;
    for (const [term, count] of tf.entries()) {
      const idf = Math.log((n + 1) / ((df.get(term) ?? 0) + 1)) + 1;
      const weight = (1 + Math.log(count)) * idf;
      vec.set(term, weight);
      normSq += weight * weight;
    }
    const norm = Math.sqrt(normSq) || 1;
    for (const [term, val] of vec.entries()) {
      vec.set(term, val / norm);
    }
    return vec;
  });
}

function cosineSimilarity(a: Map<string, number>, b: Map<string, number>): number {
  if (a.size === 0 || b.size === 0) return 0;
  const [small, large] = a.size <= b.size ? [a, b] : [b, a];
  let dot = 0;
  for (const [term, weight] of small.entries()) {
    const other = large.get(term);
    if (other) dot += weight * other;
  }
  return dot;
}

function detectDomainAnchor(tokens: string[], readable: string[], entryMood?: JarMood): DomainAnchor {
  let bestAnchor = DOMAIN_ANCHORS[0];
  let bestScore = 0;

  for (const anchor of DOMAIN_ANCHORS) {
    let score = 0;
    for (const seed of anchor.seeds) {
      const normSeed = normalizeWord(seed);
      if (readable.includes(seed)) score += 2;
      if (tokens.includes(normSeed)) score += 1.5;
    }
    if (score > bestScore) {
      bestScore = score;
      bestAnchor = anchor;
    }
  }

  if (bestScore > 0) return bestAnchor;

  if (entryMood === 'motion') return DOMAIN_ANCHORS[1];
  if (entryMood === 'kinship') return DOMAIN_ANCHORS[2];
  if (entryMood === 'wonder') return DOMAIN_ANCHORS[3];
  if (entryMood === 'milestone') return DOMAIN_ANCHORS[4];
  return DOMAIN_ANCHORS[0];
}

function titleCase(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function summarizeClusterJudgment(label: string, count: number, months: number[]): string {
  const span = months.length;
  if (span >= 8) {
    return `${count} entries across ${span} months — a year-round pillar of your daily ritual.`;
  }
  if (count >= 12) {
    return `${count} concentrated moments showing deliberate persistence in ${label.toLowerCase()}.`;
  }
  if (span >= 3) {
    return `${count} connected entries resurfacing across ${span} distinct seasons of the year.`;
  }
  return `${count} focused ${count === 1 ? 'entry' : 'entries'} grouped by shared language and intention.`;
}

/**
 * Clusters entries with similar paragraphs/themes using TF-IDF + cosine similarity
 * combined with semantic domain anchoring so both long reflections and concise notes group meaningfully.
 */
export function clusterAchievements(entries: JarEntry[]): AchievementCluster[] {
  if (entries.length === 0) return [];

  const textDocs = entries.map((e) => {
    const combined = `${e.title ?? ''} ${e.text} ${e.photo?.alt ?? ''}`.trim();
    return tokenizeText(combined);
  });
  const readableDocs = entries.map((e) =>
    extractReadableWords(`${e.title ?? ''} ${e.text} ${e.photo?.alt ?? ''}`),
  );
  const vectors = buildTfIdfVectors(textDocs);

  interface WorkingCluster {
    indices: number[];
    centroid: Map<string, number>;
    domain: DomainAnchor;
  }

  const clusters: WorkingCluster[] = [];
  const SIMILARITY_THRESHOLD = 0.22;

  for (let i = 0; i < entries.length; i++) {
    const vec = vectors[i];
    const domain = detectDomainAnchor(textDocs[i], readableDocs[i], entries[i].mood);
    let bestIdx = -1;
    let bestSim = 0;

    for (let c = 0; c < clusters.length; c++) {
      const sim = cosineSimilarity(vec, clusters[c].centroid);
      // Slight semantic nudge when domain anchor matches and vocabulary is sparse
      const domainBonus = clusters[c].domain.id === domain.id ? 0.14 : 0;
      const total = sim + domainBonus;
      if (total >= SIMILARITY_THRESHOLD && total > bestSim) {
        bestSim = total;
        bestIdx = c;
      }
    }

    if (bestIdx >= 0) {
      const target = clusters[bestIdx];
      target.indices.push(i);
      // Update running centroid
      for (const [term, w] of vec.entries()) {
        target.centroid.set(term, (target.centroid.get(term) ?? 0) + w);
      }
    } else {
      clusters.push({
        indices: [i],
        centroid: new Map(vec),
        domain,
      });
    }
  }

  // Merge small singleton clusters into matching domain clusters if > 5 clusters formed
  if (clusters.length > 5) {
    const merged: WorkingCluster[] = [];
    for (const cl of clusters) {
      const existing = merged.find((m) => m.domain.id === cl.domain.id);
      if (existing && (cl.indices.length <= 2 || merged.length >= 5)) {
        existing.indices.push(...cl.indices);
        for (const [term, w] of cl.centroid.entries()) {
          existing.centroid.set(term, (existing.centroid.get(term) ?? 0) + w);
        }
      } else {
        merged.push(cl);
      }
    }
    clusters.splice(0, clusters.length, ...merged);
  }

  // Build readable labels from top cluster terms + domain anchor
  return clusters
    .map((cl, idx): AchievementCluster => {
      const termScores = new Map<string, number>();
      const displayTermMap = new Map<string, string>();
      for (const entryIndex of cl.indices) {
        const readable = readableDocs[entryIndex];
        for (const word of readable) {
          const norm = normalizeWord(word);
          if (!displayTermMap.has(norm)) displayTermMap.set(norm, word);
          termScores.set(norm, (termScores.get(norm) ?? 0) + 1);
        }
      }

      const topKeywords = [...termScores.entries()]
        .toSorted((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([norm]) => displayTermMap.get(norm) ?? norm);

      const clusterEntries = cl.indices.map((i) => entries[i]);
      const monthsActive = [...new Set(clusterEntries.map((e) => e.month))].toSorted((a, b) => a - b);

      const hasPhotoOnly = clusterEntries.every((e) => !e.text.trim() && Boolean(e.photo));
      let label = cl.domain.label;
      if (hasPhotoOnly) {
        label = 'Visual Contact Sheet';
      } else if (topKeywords.length >= 2) {
        const lead = `${titleCase(topKeywords[0])} & ${titleCase(topKeywords[1])}`;
        // Pair crisp top terms with the domain category when distinct
        label = `${cl.domain.label.split('&')[0].trim()} · ${lead}`;
      }

      const highlights = clusterEntries
        .filter((e) => e.text.trim().length > 0 || e.title)
        .toSorted(
          (a, b) =>
            Number(Boolean(b.isGolden)) - Number(Boolean(a.isGolden)) ||
            b.text.length - a.text.length,
        )
        .slice(0, 3)
        .map((e) => ({
          date: e.date,
          title: e.title,
          excerpt: e.text.trim()
            ? e.text.trim().slice(0, 140) + (e.text.trim().length > 140 ? '…' : '')
            : e.photo?.alt ?? 'Captured photograph',
        }));

      return {
        id: `cluster-${idx + 1}-${cl.domain.id}`,
        label,
        domainTag: cl.domain.label,
        keywords: topKeywords,
        entryIds: clusterEntries.map((e) => e.id),
        count: clusterEntries.length,
        monthsActive,
        sampleHighlights: highlights,
        summaryJudgment: summarizeClusterJudgment(label, clusterEntries.length, monthsActive),
      };
    })
    .toSorted((a, b) => b.count - a.count);
}

function computeLongestStreak(entries: JarEntry[]): number {
  if (entries.length === 0) return 0;
  const uniqueDates = [...new Set(entries.map((e) => e.date))].toSorted();
  let best = 1;
  let current = 1;

  for (let i = 1; i < uniqueDates.length; i++) {
    const prev = parsePlainDate(uniqueDates[i - 1]);
    const curr = parsePlainDate(uniqueDates[i]);
    const diff = prev.until(curr, { largestUnit: 'day' }).days;
    if (diff === 1) {
      current += 1;
      if (current > best) best = current;
    } else if (diff > 1) {
      current = 1;
    }
  }
  return best;
}

function buildVerdictAndCongrats(
  year: number,
  filledDays: number,
  totalDays: number,
  streak: number,
  totalPhotos: number,
  clusters: AchievementCluster[],
  chapters: MonthChapter[],
): {
  archivistTitle: string;
  verdictHeadline: string;
  verdictBody: string;
  congratsNote: string;
} {
  const rate = totalDays > 0 ? filledDays / totalDays : 0;
  const activeMonths = chapters.filter((c) => c.entryCount > 0).length;
  const topCluster = clusters[0];
  const secondCluster = clusters[1];
  const peak = [...chapters].toSorted((a, b) => b.entryCount - a.entryCount)[0];

  if (filledDays === 0) {
    return {
      archivistTitle: 'Blank Ledger',
      verdictHeadline: `${year} waited quietly on the shelf.`,
      verdictBody: 'No entries were sealed into this jar before year-end. Every archive begins with a single honest sentence or photograph.',
      congratsNote: 'Here is to filling the next glass from day one.',
    };
  }

  let archivistTitle = 'Quiet Starter';
  let verdictHeadline = '';
  let verdictBody = '';
  let congratsNote = '';

  if (rate >= 0.9) {
    archivistTitle = 'Unbroken Keeper';
    verdictHeadline = `${filledDays} of ${totalDays} days sealed — extraordinary devotion.`;
    verdictBody = `You showed up across ${activeMonths} months with a ${streak}-day longest streak. Your jar didn't just hold highlights; it held the texture of an entire ordinary and remarkable year.`;
  } else if (rate >= 0.55) {
    archivistTitle = 'Steady Chronicler';
    verdictHeadline = `${filledDays} days captured across ${activeMonths} months of ${year}.`;
    verdictBody = `A ${streak}-day run proved you can sustain momentum when life gets busy. ${
      peak && peak.entryCount > 0
        ? `${peak.monthName} was your fiercest chapter (${peak.entryCount} days logged).`
        : ''
    }`;
  } else if (rate >= 0.2) {
    archivistTitle = 'Seasonal Witness';
    verdictHeadline = `${filledDays} deliberate moments kept from ${year}.`;
    verdictBody = `You skipped plenty of ordinary Tuesdays, yet returned whenever something mattered — ${activeMonths} months carry your trace, led by ${
      peak ? `${peak.monthName} (${peak.entryCount} entries)` : 'focused bursts'
    }. Next year, try dropping one line even on quiet days.`;
  } else {
    archivistTitle = 'First Spark';
    verdictHeadline = `${filledDays} ${filledDays === 1 ? 'memory' : 'memories'} preserved before midnight.`;
    verdictBody = `This year's jar stayed mostly light, leaving space on the glass. Even small beginnings deserve honest measurement: you paused ${filledDays} ${
      filledDays === 1 ? 'time' : 'times'
    } to name what mattered.`;
  }

  const themeLine = topCluster
    ? secondCluster
      ? `Your entries gravitated toward "${topCluster.label}" (${topCluster.count} ${topCluster.count === 1 ? 'item' : 'items'}) alongside "${secondCluster.label}" (${secondCluster.count} ${secondCluster.count === 1 ? 'item' : 'items'}).`
      : `Your clearest thread was "${topCluster.label}" (${topCluster.count} ${topCluster.count === 1 ? 'item' : 'items'}).`
    : '';

  const photoLine =
    totalPhotos > 0
      ? ` Plus ${totalPhotos} ${totalPhotos === 1 ? 'photograph' : 'photographs'} pressed into the glass.`
      : '';

  const firstHighlight = topCluster?.sampleHighlights[0];
  const quoteLine = firstHighlight
    ? ` Remember ${firstHighlight.date}: "${firstHighlight.excerpt.slice(0, 90)}${firstHighlight.excerpt.length > 90 ? '…' : ''}"`
    : '';

  congratsNote = `Congratulations on keeping ${year} real. ${themeLine}${photoLine}${quoteLine}`.trim();

  return {
    archivistTitle,
    verdictHeadline,
    verdictBody,
    congratsNote,
  };
}

/**
 * Generates the complete Spotify-Wrapped-style chronological Jan–Dec report,
 * clustering similar achievements and computing an honest judgment & congratulations.
 */
export function buildYearWrappedReport(entries: JarEntry[], year: number): YearWrappedReport {
  const T = getTemporal();
  const yearEntries = entries
    .filter((e) => e.year === year)
    .toSorted((a, b) => a.date.localeCompare(b.date));

  const totalDaysInYear = T.PlainDate.from({ year, month: 1, day: 1 }).daysInYear;
  const uniqueDates = new Set(yearEntries.map((e) => e.date));
  const filledDays = uniqueDates.size;
  const completionRate = Math.min(1, filledDays / totalDaysInYear);
  const longestStreak = computeLongestStreak(yearEntries);

  const totalWords = yearEntries.reduce(
    (sum, e) => sum + (e.text.trim() ? e.text.trim().split(/\s+/).length : 0),
    0,
  );
  const totalPhotos = yearEntries.filter((e) => Boolean(e.photo)).length;

  const moodCounts = new Map<JarMood, number>();
  for (const e of yearEntries) {
    moodCounts.set(e.mood, (moodCounts.get(e.mood) ?? 0) + 1);
  }
  const dominantMood: JarMood =
    [...moodCounts.entries()].toSorted((a, b) => b[1] - a[1])[0]?.[0] ?? 'craft';

  const clusters = clusterAchievements(yearEntries);
  const entryToCluster = new Map<string, string>();
  for (const cl of clusters) {
    for (const id of cl.entryIds) entryToCluster.set(id, cl.label);
  }

  const byMonth = Object.groupBy(yearEntries, (e) => String(e.month));
  const chapters: MonthChapter[] = [];

  for (let m = 1; m <= 12; m++) {
    const list = byMonth[String(m)] ?? [];
    const monthPhotos = list.filter((e) => Boolean(e.photo)).length;
    const monthWords = list.reduce(
      (sum, e) => sum + (e.text.trim() ? e.text.trim().split(/\s+/).length : 0),
      0,
    );

    const clusterFreq = new Map<string, number>();
    for (const e of list) {
      const label = entryToCluster.get(e.id);
      if (label) clusterFreq.set(label, (clusterFreq.get(label) ?? 0) + 1);
    }
    const topClusterLabel =
      [...clusterFreq.entries()].toSorted((a, b) => b[1] - a[1])[0]?.[0] ?? null;

    const sortedMonth = list.toSorted((a, b) => {
      const goldenDiff = Number(Boolean(b.isGolden)) - Number(Boolean(a.isGolden));
      if (goldenDiff !== 0) return goldenDiff;
      const aScore = (a.photo ? 40 : 0) + a.text.length;
      const bScore = (b.photo ? 40 : 0) + b.text.length;
      return bScore - aScore || a.date.localeCompare(b.date);
    });
    const goldenCount = sortedMonth.filter((e) => e.isGolden).length;
    const highlights = sortedMonth.slice(0, Math.max(3, goldenCount));

    const monthName = getMonthName(m);
    let verdictLine = `Quiet ${monthName} — no slips dropped into the jar.`;
    if (list.length >= 20) {
      verdictLine = `Relentless ${monthName}: ${list.length} days sealed${topClusterLabel ? `, anchored by ${topClusterLabel}` : ''}.`;
    } else if (list.length >= 8) {
      verdictLine = `Steady rhythm in ${monthName} (${list.length} entries${monthPhotos ? `, ${monthPhotos} photos` : ''}).`;
    } else if (list.length >= 1) {
      verdictLine = `${list.length} selective ${list.length === 1 ? 'note' : 'notes'} kept during ${monthName}.`;
    }

    chapters.push({
      month: m,
      monthName,
      eventBadge: getMonthEventSummary(m, year),
      entryCount: list.length,
      photoCount: monthPhotos,
      wordCount: monthWords,
      topClusterLabel,
      highlights,
      verdictLine,
    });
  }

  const activeChapters = chapters.filter((c) => c.entryCount > 0);
  const sortedByCount = activeChapters.toSorted((a, b) => b.entryCount - a.entryCount);
  const peakChapter = sortedByCount[0];
  const quietChapter = sortedByCount.at(-1);

  const verdict = buildVerdictAndCongrats(
    year,
    filledDays,
    totalDaysInYear,
    longestStreak,
    totalPhotos,
    clusters,
    chapters,
  );

  return {
    year,
    totalDaysInYear,
    filledDays,
    completionRate,
    longestStreak,
    totalWords,
    totalPhotos,
    dominantMood,
    archivistTitle: verdict.archivistTitle,
    verdictHeadline: verdict.verdictHeadline,
    verdictBody: verdict.verdictBody,
    congratsNote: verdict.congratsNote,
    peakMonth: peakChapter
      ? { month: peakChapter.month, name: peakChapter.monthName, count: peakChapter.entryCount }
      : null,
    quietMonth:
      quietChapter && peakChapter && quietChapter.month !== peakChapter.month
        ? { month: quietChapter.month, name: quietChapter.monthName, count: quietChapter.entryCount }
        : null,
    clusters,
    chapters,
    aiEnhanced: false,
  };
}

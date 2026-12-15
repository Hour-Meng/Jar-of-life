import type { AiRecapConfig, JarEntry, YearWrappedReport } from '../types/jar';

interface AiEnhancementPayload {
  archivistTitle?: string;
  verdictHeadline?: string;
  verdictBody?: string;
  congratsNote?: string;
  clusterRenames?: Record<string, string>;
}

/**
 * Optional, privacy-preserving BYOK / local Ollama enhancer.
 * Never runs unless the user explicitly enables it in Settings with an endpoint/model.
 * Falls back transparently to the built-in local TF-IDF report on timeout or error.
 */
export async function enhanceReportWithOptionalAi(
  baseReport: YearWrappedReport,
  entries: JarEntry[],
  config: AiRecapConfig,
): Promise<YearWrappedReport> {
  if (!config.enabled || !config.endpointUrl.trim()) {
    return baseReport;
  }

  const digest = {
    year: baseReport.year,
    filledDays: baseReport.filledDays,
    totalDaysInYear: baseReport.totalDaysInYear,
    longestStreak: baseReport.longestStreak,
    totalPhotos: baseReport.totalPhotos,
    clusters: baseReport.clusters.slice(0, 6).map((c) => ({
      id: c.id,
      currentLabel: c.label,
      count: c.count,
      samples: c.sampleHighlights.map((h) => h.excerpt),
    })),
    sampleEntries: entries.slice(-18).map((e) => ({ date: e.date, text: e.text.slice(0, 140) })),
  };

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (config.apiKey.trim()) {
    headers.Authorization = `Bearer ${config.apiKey.trim()}`;
  }

  const response = await fetch(config.endpointUrl.trim(), {
    method: 'POST',
    headers,
    signal: AbortSignal.timeout(15_000),
    body: JSON.stringify({
      model: config.model.trim() || 'llama3.2',
      temperature: 0.4,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            'You are an insightful, grounded personal archivist writing an honest year-end review. Return strictly valid JSON with keys: archivistTitle (2-3 words), verdictHeadline (<=14 words), verdictBody (2 concise sentences judging consistency & balance honestly), congratsNote (2 specific sentences congratulating concrete themes), and clusterRenames (map from cluster id to refined 2-4 word label). Avoid hype clichés.',
        },
        {
          role: 'user',
          content: JSON.stringify(digest),
        },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`AI endpoint returned HTTP ${response.status}`);
  }

  const json = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = json.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('AI endpoint returned an empty completion.');
  }

  const parsed = JSON.parse(content) as AiEnhancementPayload;
  return {
    ...baseReport,
    archivistTitle: parsed.archivistTitle || baseReport.archivistTitle,
    verdictHeadline: parsed.verdictHeadline || baseReport.verdictHeadline,
    verdictBody: parsed.verdictBody || baseReport.verdictBody,
    congratsNote: parsed.congratsNote || baseReport.congratsNote,
    clusters: baseReport.clusters.map((c) => ({
      ...c,
      label: parsed.clusterRenames?.[c.id] || c.label,
    })),
    aiEnhanced: true,
  };
}

import type { Locale } from "@/lib/locale";

export const SUMMARY_MAX_CHARS = 4_000;
export const SUMMARY_PREVIEW_CHARS = 200;

export type LessonSummary = {
  el?: string;
  en?: string;
};

function normalizeSummaryText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.replace(/\r\n?/g, "\n").trim();
  if (!text || text.length > SUMMARY_MAX_CHARS) return null;
  return text;
}

export function parseLessonSummary(value: unknown): LessonSummary | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const el = normalizeSummaryText(record.el);
  const en = normalizeSummaryText(record.en);
  if (!el && !en) return null;
  return {
    ...(el ? { el } : {}),
    ...(en ? { en } : {}),
  };
}

export function pickSummaryText(
  summary: LessonSummary,
  locale: Locale,
  primary: Locale,
): { text: string; fallback: boolean } {
  const localized = summary[locale];
  if (localized && localized.trim()) {
    return { text: localized, fallback: false };
  }
  const fallbackText = summary[primary] ?? summary.el ?? summary.en ?? "";
  return { text: fallbackText, fallback: locale !== primary };
}

export function summaryPreview(text: string, max = SUMMARY_PREVIEW_CHARS): string {
  const flattened = text.replace(/\s+/g, " ").trim();
  if (flattened.length <= max) return flattened;
  if (max <= 1) return "…";

  const available = max - 1;
  let cut = flattened.slice(0, available);
  const lastSpace = cut.lastIndexOf(" ");
  if (lastSpace >= Math.floor(available * 0.6)) {
    cut = cut.slice(0, lastSpace);
  }
  cut = cut.replace(/[\s,.;:!?-]+$/u, "");
  return `${cut}…`;
}

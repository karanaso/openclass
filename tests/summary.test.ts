import { describe, expect, it } from "vitest";
import {
  SUMMARY_MAX_CHARS,
  SUMMARY_PREVIEW_CHARS,
  parseLessonSummary,
  pickSummaryText,
  summaryPreview,
  type LessonSummary,
} from "@/lib/summary";

const validSummary: LessonSummary = {
  el: "Η φωτοσύνθεση μετατρέπει την ενέργεια του φωτός σε χημική ενέργεια.",
  en: "Photosynthesis converts light energy into chemical energy.",
};

describe("parseLessonSummary", () => {
  it("parses and trims a valid bilingual summary", () => {
    expect(
      parseLessonSummary({
        el: "  Πρώτη παράγραφος.\n\nΔεύτερη παράγραφος.  ",
        en: "  First paragraph.\r\n\r\nSecond paragraph.  ",
      }),
    ).toEqual({
      el: "Πρώτη παράγραφος.\n\nΔεύτερη παράγραφος.",
      en: "First paragraph.\n\nSecond paragraph.",
    });
  });

  it("treats missing, malformed, and non-object values as absent", () => {
    expect(parseLessonSummary(null)).toBeNull();
    expect(parseLessonSummary(undefined)).toBeNull();
    expect(parseLessonSummary("summary")).toBeNull();
    expect(parseLessonSummary([])).toBeNull();
    expect(parseLessonSummary({})).toBeNull();
    expect(parseLessonSummary({ el: 1, en: 2 })).toBeNull();
  });

  it("keeps a single valid locale variant", () => {
    expect(parseLessonSummary({ el: "Greek only" })).toEqual({ el: "Greek only" });
    expect(parseLessonSummary({ en: "English only" })).toEqual({ en: "English only" });
  });

  it("drops empty or whitespace-only variants while keeping the other locale", () => {
    expect(parseLessonSummary({ el: "Greek", en: "   " })).toEqual({ el: "Greek" });
    expect(parseLessonSummary({ el: "", en: "English" })).toEqual({ en: "English" });
    expect(parseLessonSummary({ el: "   ", en: "" })).toBeNull();
  });

  it("drops an oversized variant while keeping the other locale", () => {
    expect(
      parseLessonSummary({ el: "x".repeat(SUMMARY_MAX_CHARS + 1), en: "English" }),
    ).toEqual({ en: "English" });
    expect(parseLessonSummary({ el: "x".repeat(SUMMARY_MAX_CHARS), en: "English" })).toEqual({
      el: "x".repeat(SUMMARY_MAX_CHARS),
      en: "English",
    });
  });
});

describe("pickSummaryText", () => {
  it("selects the exact locale variant", () => {
    expect(pickSummaryText(validSummary, "el", "el")).toEqual({
      text: validSummary.el,
      fallback: false,
    });
    expect(pickSummaryText(validSummary, "en", "el")).toEqual({
      text: validSummary.en,
      fallback: false,
    });
  });

  it("falls back to the primary locale when the selected variant is unavailable", () => {
    const incomplete: LessonSummary = { el: "Ελληνική σύνοψη" };
    expect(pickSummaryText(incomplete, "en", "el")).toEqual({
      text: "Ελληνική σύνοψη",
      fallback: true,
    });
  });
});

describe("summaryPreview", () => {
  it("keeps short summaries unchanged", () => {
    expect(summaryPreview("A short summary.")).toBe("A short summary.");
  });

  it("flattens whitespace from multi-paragraph summaries", () => {
    expect(summaryPreview("First paragraph.\n\nSecond\tparagraph.")).toBe(
      "First paragraph. Second paragraph.",
    );
  });

  it("truncates long summaries at a word boundary with an ellipsis", () => {
    const preview = summaryPreview("alpha beta gamma", 12);
    expect(preview).toBe("alpha beta…");
    expect(preview.length).toBeLessThanOrEqual(12);
  });

  it("caps a long summary at the configured preview length", () => {
    const preview = summaryPreview("word ".repeat(100));
    expect(preview.length).toBeLessThanOrEqual(SUMMARY_PREVIEW_CHARS);
    expect(preview.endsWith("…")).toBe(true);
    expect(preview.endsWith(" …")).toBe(false);
  });
});

"use client";

import { Sparkles, Star } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import {
  SELF_ASSESSMENT_ITEMS,
  SELF_ASSESSMENT_SECTIONS,
  selfAssessmentItemsForSection,
  type SelfAssessmentItemId,
  type SelfAssessmentRatings,
} from "@/lib/self-assessment";
import { StagePanel } from "./assessment-stage";

const RATING_KEYS = ["one", "two", "three", "four", "five"] as const;
const RATING_VALUES = [1, 2, 3, 4, 5] as const;

type StoredSelfAssessment = {
  ratings: SelfAssessmentRatings;
  locale: string;
  submittedAt: string;
};

type RatingState = Partial<Record<SelfAssessmentItemId, number>>;

function isComplete(ratings: RatingState): ratings is SelfAssessmentRatings {
  return SELF_ASSESSMENT_ITEMS.every((item) => typeof ratings[item.id] === "number");
}

function ratingLabelKey(value: number) {
  return RATING_KEYS[value - 1];
}

export function SelfAssessmentForm({
  token,
  lessonId,
  attemptId,
  embedded = false,
}: {
  token: string;
  lessonId: string;
  attemptId: string;
  embedded?: boolean;
}) {
  const t = useTranslations("student.selfAssessment");
  const locale = useLocale();
  const [ratings, setRatings] = useState<RatingState>({});
  const [existing, setExisting] = useState<StoredSelfAssessment | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [error, setError] = useState<"lookup" | "submit" | null>(null);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      try {
        const response = await fetch(
          `/api/s/${encodeURIComponent(token)}/lessons/${lessonId}/self-assessment?attemptId=${encodeURIComponent(attemptId)}`,
          { cache: "no-store", signal: controller.signal },
        );
        if (!response.ok) {
          if (active) setError("lookup");
          return;
        }
        const data = (await response.json()) as { selfAssessment: StoredSelfAssessment | null };
        if (!active) return;
        if (data.selfAssessment) {
          setExisting(data.selfAssessment);
          setRatings(data.selfAssessment.ratings);
        }
      } catch {
        if (active && !controller.signal.aborted) setError("lookup");
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [attemptId, lessonId, token]);

  function setRating(itemId: SelfAssessmentItemId, value: number) {
    setRatings((current) => ({ ...current, [itemId]: value }));
  }

  async function submit() {
    if (!isComplete(ratings)) return;
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/s/${encodeURIComponent(token)}/lessons/${lessonId}/self-assessment`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ attemptId, locale, ratings }),
        },
      );
      if (!response.ok) {
        setError("submit");
        return;
      }
      const data = (await response.json()) as { selfAssessment: StoredSelfAssessment };
      setExisting(data.selfAssessment);
      setRatings(data.selfAssessment.ratings);
    } catch {
      setError("submit");
    } finally {
      setSubmitting(false);
    }
  }

  if (hidden) return null;

  if (loading) {
    return (
      <StagePanel className="p-5" data-testid="self-assessment-loading">
        <p className="text-sm text-muted-foreground">{t("form.loading")}</p>
      </StagePanel>
    );
  }

  if (existing) {
    return (
      <StagePanel className="space-y-4 p-5" data-testid="self-assessment-confirmation">
        <div className="flex items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300">
            <Sparkles className="h-4 w-4" aria-hidden />
          </span>
          <div>
            <h3 className="font-bold">{t("form.thanks")}</h3>
            <p className="text-sm text-muted-foreground">{t("form.thanksBody")}</p>
          </div>
        </div>

        <div className="space-y-3">
          <h4 className="stage-eyebrow">{t("form.yourRatings")}</h4>
          {SELF_ASSESSMENT_SECTIONS.map((section) => (
            <section key={section} className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t(`sections.${section}`)}
              </p>
              {selfAssessmentItemsForSection(section).map((item) => {
                const value = existing.ratings[item.id];
                const label = t(`ratings.${ratingLabelKey(value)}`);
                return (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2"
                    data-testid={`self-assessment-stored-${item.id}`}
                  >
                    <span className="text-sm">{t(`items.${item.id}`)}</span>
                    <span
                      className="inline-flex items-center gap-1"
                      aria-label={t("form.ratingAria", {
                        statement: t(`items.${item.id}`),
                        value,
                        label,
                      })}
                    >
                      {RATING_VALUES.map((star) => (
                        <Star
                          key={star}
                          className={cn(
                            "h-4 w-4",
                            star <= value ? "fill-current stage-gold-text" : "text-muted-foreground/40",
                          )}
                          aria-hidden
                        />
                      ))}
                      <span className="ml-1 text-xs font-medium text-muted-foreground">{label}</span>
                    </span>
                  </div>
                );
              })}
            </section>
          ))}
        </div>
      </StagePanel>
    );
  }

  const complete = isComplete(ratings);

  return (
    <StagePanel className="space-y-4 p-5" data-testid="self-assessment-form">
      {!embedded ? (
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="font-bold">{t("form.title")}</h3>
            <p className="text-sm text-muted-foreground">{t("form.intro")}</p>
          </div>
          <Badge variant="secondary" className="rounded-full">
            {t("form.optional")}
          </Badge>
        </div>
      ) : null}

      {error === "lookup" ? <Alert variant="warning">{t("form.lookupFailed")}</Alert> : null}
      {error === "submit" ? <Alert variant="error">{t("form.failed")}</Alert> : null}

      <div className="space-y-4">
        {SELF_ASSESSMENT_SECTIONS.map((section) => (
          <section key={section} className="space-y-2">
            <h4 className="stage-eyebrow">{t(`sections.${section}`)}</h4>
            <div className="space-y-2">
              {selfAssessmentItemsForSection(section).map((item) => {
                const statement = t(`items.${item.id}`);
                const value = ratings[item.id];
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border bg-card px-3 py-2"
                    data-testid={`self-assessment-item-${item.id}`}
                  >
                    <p className="text-sm font-medium">{statement}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1" role="radiogroup" aria-label={statement}>
                      {RATING_VALUES.map((star) => {
                        const label = t(`ratings.${ratingLabelKey(star)}`);
                        return (
                          <button
                            key={star}
                            type="button"
                            role="radio"
                            aria-checked={value === star}
                            aria-label={t("form.ratingAria", { statement, value: star, label })}
                            onClick={() => setRating(item.id, star)}
                            className={cn(
                              "grid h-8 w-8 place-items-center rounded-full border transition-colors",
                              value === star
                                ? "border-accent bg-accent/10"
                                : "border-border bg-card hover:bg-secondary",
                            )}
                            data-testid={`self-assessment-rating-${item.id}-${star}`}
                          >
                            <Star
                              className={cn(
                                "h-4 w-4",
                                value !== undefined && star <= value
                                  ? "fill-current stage-gold-text"
                                  : "text-muted-foreground/50",
                              )}
                              aria-hidden
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          onClick={submit}
          disabled={submitting || !complete}
          data-testid="self-assessment-submit"
        >
          {submitting ? t("form.submitting") : t("form.submit")}
        </Button>
        {!embedded ? (
          <Button variant="ghost" onClick={() => setHidden(true)} data-testid="self-assessment-skip">
            {t("form.skip")}
          </Button>
        ) : null}
        {!complete ? <p className="text-xs text-muted-foreground">{t("form.incomplete")}</p> : null}
      </div>
    </StagePanel>
  );
}

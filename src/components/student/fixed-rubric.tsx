"use client";

import { BookOpen, Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  SELF_ASSESSMENT_SECTIONS,
  selfAssessmentItemsForSection,
} from "@/lib/self-assessment";
import { SelfAssessmentForm } from "./self-assessment-form";

const RATING_KEYS = ["one", "two", "three", "four", "five"] as const;

export function FixedRubric({
  token,
  lessonId,
  attemptId,
}: {
  token: string;
  lessonId: string;
  attemptId?: string | null;
}) {
  const t = useTranslations("student.selfAssessment");

  return (
    <div className="space-y-4" data-testid="fixed-rubric">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <BookOpen className="h-5 w-5" aria-hidden />
            {t("rubric.title")}
          </CardTitle>
          <p className="text-sm font-medium">{t("rubric.intro")}</p>
          <p className="text-sm text-muted-foreground">{t("rubric.guidance")}</p>
          {attemptId ? <p className="text-sm font-medium">{t("rubric.attemptContext")}</p> : null}
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="rounded-xl border bg-secondary/30 p-3">
            <p className="text-sm font-medium">{t("rubric.scale")}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {RATING_KEYS.map((key, index) => (
                <span
                  key={key}
                  className="inline-flex items-center gap-1 rounded-full border bg-card px-2.5 py-1 text-xs"
                >
                  <Star className="h-3.5 w-3.5 stage-gold-text" aria-hidden />
                  <span className="font-bold">{index + 1}</span>
                  <span className="text-muted-foreground">{t(`ratings.${key}`)}</span>
                </span>
              ))}
            </div>
          </div>

          {attemptId ? (
            <SelfAssessmentForm token={token} lessonId={lessonId} attemptId={attemptId} embedded />
          ) : (
            <>
              {SELF_ASSESSMENT_SECTIONS.map((section) => (
                <section key={section} className="space-y-2" data-testid={`fixed-rubric-section-${section}`}>
                  <h3 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
                    {t(`sections.${section}`)}
                  </h3>
                  <ol className="space-y-2">
                    {selfAssessmentItemsForSection(section).map((item, index) => (
                      <li
                        key={item.id}
                        className="flex items-start gap-3 rounded-xl border bg-card p-3"
                        data-testid={`fixed-rubric-item-${item.id}`}
                      >
                        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-secondary text-xs font-bold">
                          {index + 1}
                        </span>
                        <span className="text-sm font-medium">{t(`items.${item.id}`)}</span>
                      </li>
                    ))}
                  </ol>
                </section>
              ))}

              <p className="rounded-xl border border-dashed bg-secondary/30 p-3 text-sm font-medium">
                {t("rubric.noAttempt")}
              </p>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

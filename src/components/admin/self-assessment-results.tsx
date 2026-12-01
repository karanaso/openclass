import { BarChart3, Star } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  SELF_ASSESSMENT_SECTIONS,
  selfAssessmentItemsForSection,
} from "@/lib/self-assessment";
import type {
  SelfAssessmentActivityStat,
  SelfAssessmentStats,
} from "@/server/services/results";

function activityLabel(
  activity: SelfAssessmentActivityStat,
  t: Awaited<ReturnType<typeof getTranslations<"results">>>,
) {
  switch (activity.key) {
    case "overall":
      return t("selfAssessmentOverall");
    case "questionnaire":
      return t("selfAssessmentQuiz");
    case "game":
      return t("selfAssessmentGame");
    case "MILLIONAIRE":
      return t("kindMillionaire");
    case "SPEED_ROUND":
      return t("kindSpeed");
    case "SURVIVAL":
      return t("kindSurvival");
    case "MEMORY_MATCH":
      return t("kindMemory");
  }
}

export async function SelfAssessmentResults({ stats }: { stats: SelfAssessmentStats }) {
  const t = await getTranslations("results");
  const ts = await getTranslations("student.selfAssessment");

  if (stats.submitted === 0) {
    return (
      <Card data-testid="self-assessment-results">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4" aria-hidden />
            {t("selfAssessmentTitle")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground" data-testid="self-assessment-empty">
            {t("selfAssessmentEmpty")}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card data-testid="self-assessment-results">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4" aria-hidden />
          {t("selfAssessmentTitle")}
        </CardTitle>
        <p className="text-sm text-muted-foreground">{t("selfAssessmentIntro")}</p>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border bg-secondary/30 p-3" data-testid="self-assessment-submitted">
            <p className="text-xs font-medium text-muted-foreground">{t("selfAssessmentSubmitted")}</p>
            <p className="text-2xl font-black">{stats.submitted}</p>
          </div>
          <div className="rounded-xl border bg-secondary/30 p-3" data-testid="self-assessment-eligible">
            <p className="text-xs font-medium text-muted-foreground">{t("selfAssessmentEligible")}</p>
            <p className="text-2xl font-black">{stats.eligibleAttempts}</p>
          </div>
          <div className="rounded-xl border bg-secondary/30 p-3" data-testid="self-assessment-rate">
            <p className="text-xs font-medium text-muted-foreground">{t("selfAssessmentRate")}</p>
            <p className="text-2xl font-black">{stats.participation === null ? "—" : `${stats.participation}%`}</p>
          </div>
        </div>

        <div className="space-y-4">
          {SELF_ASSESSMENT_SECTIONS.map((section) => (
            <section
              key={section}
              className="space-y-2"
              data-testid={`self-assessment-section-${section}`}
            >
              <h3 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
                {section === "learning" ? t("selfAssessmentLearning") : t("selfAssessmentExperience")}
              </h3>
              <div className="space-y-2">
                {selfAssessmentItemsForSection(section).map((item) => {
                  const stat = stats.items.find((candidate) => candidate.id === item.id);
                  if (!stat) return null;
                  const max = Math.max(1, ...stat.distribution);
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border p-3"
                      data-testid={`self-assessment-stat-${item.id}`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <p className="text-sm font-medium">{ts(`items.${item.id}`)}</p>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span>
                            {t("selfAssessmentAverage")}: <strong className="text-foreground">{stat.average ?? "—"}</strong>
                          </span>
                          <span>
                            {t("selfAssessmentResponses")}: <strong className="text-foreground">{stat.responses}</strong>
                          </span>
                        </div>
                      </div>
                      <div className="mt-2 space-y-1">
                        {stat.distribution.map((count, index) => (
                          <div
                            key={index}
                            className="flex items-center gap-2 text-xs"
                            data-testid={`self-assessment-distribution-${item.id}-${index + 1}`}
                          >
                            <span className="flex w-8 items-center gap-0.5 font-medium">
                              {index + 1}
                              <Star className="h-3 w-3 stage-gold-text" aria-hidden />
                            </span>
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                              <div
                                className="h-full bg-primary"
                                style={{ width: `${Math.round((count / max) * 100)}%` }}
                              />
                            </div>
                            <span className="w-8 text-right text-muted-foreground">{count}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
            {t("selfAssessmentByActivity")}
          </h3>
          <div className="flex flex-wrap gap-2" data-testid="self-assessment-activities">
            {stats.byActivity.map((activity) => (
              <Badge key={activity.key} variant="secondary" data-testid={`self-assessment-activity-${activity.key}`}>
                {activityLabel(activity, t)}: {activity.responses} · {activity.average ?? "—"}
              </Badge>
            ))}
          </div>
        </div>

        <p className="text-xs text-muted-foreground" data-testid="self-assessment-privacy">
          {t("selfAssessmentPrivacy")}
        </p>
      </CardContent>
    </Card>
  );
}

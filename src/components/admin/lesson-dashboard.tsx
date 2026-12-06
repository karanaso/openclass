import { ArrowRight, BarChart3 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { LessonDashboardSummary } from "@/server/services/results";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

function percent(value: number | null): string {
  return value === null ? "—" : `${value}%`;
}

export async function LessonDashboard({
  lessonId,
  summary,
}: {
  lessonId: string;
  summary: LessonDashboardSummary;
}) {
  const t = await getTranslations("results");
  const resultsHref = `/admin/lessons/${lessonId}/results`;

  if (summary.attempts === 0) {
    return (
      <Card data-testid="lesson-dashboard">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <BarChart3 className="h-4 w-4" aria-hidden />
            {t("dashboardTitle")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground" data-testid="lesson-dashboard-empty">
            {t("dashboardEmpty")}
          </p>
          <Link href={resultsHref}>
            <Button variant="outline" size="sm">
              {t("dashboardOpen")}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  const metrics = [
    { key: "attempts", label: t("dashboardAttempts"), value: String(summary.attempts) },
    { key: "students", label: t("dashboardStudents"), value: String(summary.uniqueStudents) },
    { key: "average", label: t("dashboardAverage"), value: percent(summary.average) },
    { key: "pass-rate", label: t("dashboardPassRate"), value: percent(summary.passRate) },
    { key: "practice", label: t("dashboardPractice"), value: String(summary.practiceCount) },
    {
      key: "participation",
      label: t("dashboardParticipation"),
      value: percent(summary.selfAssessment.participation),
    },
  ];

  return (
    <Card data-testid="lesson-dashboard">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <BarChart3 className="h-4 w-4" aria-hidden />
          {t("dashboardTitle")}
        </CardTitle>
        <p className="text-sm text-muted-foreground">{t("dashboardIntro")}</p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          {metrics.map((metric) => (
            <div
              key={metric.key}
              className="rounded-xl border bg-secondary/30 p-3"
              data-testid={`lesson-dashboard-${metric.key}`}
            >
              <p className="text-xs font-medium text-muted-foreground">{metric.label}</p>
              <p className="text-2xl font-black">{metric.value}</p>
            </div>
          ))}
        </div>
        <Link href={resultsHref}>
          <Button variant="outline" size="sm">
            {t("dashboardOpen")}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Button>
        </Link>
      </CardContent>
    </Card>
  );
}

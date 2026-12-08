"use client";

import { Award, BookOpen, FileText, Gamepad2, Link2, ListChecks, LogOut, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { CardDeck } from "@/components/student/card-deck";
import { FixedRubric } from "@/components/student/fixed-rubric";
import { GameArcade } from "@/components/student/game-arcade";
import { LessonResources } from "@/components/student/lesson-resources";
import { LessonSummary } from "@/components/student/lesson-summary";
import { PdfViewer } from "@/components/student/pdf-viewer";
import { Questionnaire } from "@/components/student/questionnaire";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { clearStudentIdentity } from "@/lib/student-identity";
import type { StudentLessonData } from "@/server/student/lesson-data";

type Tab = "summary" | "pdf" | "cards" | "resources" | "game" | "quiz" | "rubric";

export function LessonTabs({
  token,
  studentName,
  studentSchool = "",
  studentId,
  data,
}: {
  token: string;
  studentName: string;
  studentSchool?: string;
  studentId?: string;
  data: StudentLessonData;
}) {
  const t = useTranslations("student");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const requested = searchParams.get("tab") as Tab | null;

  const gameAvailable = data.game.length > 0 || data.cards.length >= 4;
  const quizAvailable = data.questionnaire.length > 0;
  const available: Record<Tab, boolean> = {
    summary: Boolean(data.summary),
    pdf: Boolean(data.sourceDocument),
    cards: data.cards.length > 0,
    resources: data.resources.length > 0,
    game: gameAvailable,
    quiz: quizAvailable,
    rubric: gameAvailable || quizAvailable,
  };
  const tabOrder: Tab[] = ["summary", "pdf", "cards", "resources", "game", "quiz", "rubric"];
  const firstAvailable = tabOrder.find((tab) => available[tab]) ?? "cards";
  const [active, setActive] = useState<Tab>(requested && available[requested] ? requested : firstAvailable);
  const requestedActiveTab = requested && available[requested] ? requested : null;
  const activeAvailable = available[active];

  useEffect(() => {
    if (requestedActiveTab) {
      setActive(requestedActiveTab);
      return;
    }
    if (!activeAvailable) setActive(firstAvailable);
  }, [requestedActiveTab, activeAvailable, firstAvailable]);

  function select(tab: Tab) {
    setActive(tab);
    const query = new URLSearchParams(searchParams.toString());
    query.set("tab", tab);
    router.replace(`${pathname}?${query.toString()}`, { scroll: false });
  }

  async function changeName() {
    clearStudentIdentity();
    await fetch(`/api/s/${encodeURIComponent(token)}/session`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">{data.lesson.className}</p>
          <h1 className="text-2xl font-black sm:text-3xl">{data.lesson.title}</h1>
          <p
            className="mt-1 max-w-full break-words text-sm text-muted-foreground"
            data-testid="student-identity"
          >
            {studentSchool ? (
              <>
                <span aria-label={t("schoolLabel")} data-testid="student-header-school">
                  {studentSchool}
                </span>
                <span aria-hidden> · </span>
              </>
            ) : null}
            <span data-testid="student-header-name">{t("welcome", { name: studentName })}</span>
            {studentId ? (
              <>
                <span aria-hidden> · </span>
                <span data-testid="student-header-id">{t("studentIdShort", { studentId })}</span>
              </>
            ) : null}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <LocaleSwitcher />
          <Button variant="ghost" size="sm" onClick={changeName} data-testid="change-name">
            <LogOut className="h-4 w-4" aria-hidden />
            {studentId ? t("signOutAccount") : t("changeName")}
          </Button>
        </div>
      </div>

      {data.fallbackUsed ? <Alert variant="warning">{t("fallbackNotice")}</Alert> : null}

      <div role="tablist" className="flex flex-wrap gap-2">
        {tabOrder.map((tab) => {
          if (!available[tab]) return null;
          const icons = {
            summary: Sparkles,
            pdf: FileText,
            cards: BookOpen,
            resources: Link2,
            game: Gamepad2,
            quiz: ListChecks,
            rubric: Award,
          };
          const Icon = icons[tab];
          return (
            <button
              key={tab}
              role="tab"
              aria-selected={active === tab}
              data-testid={`tab-${tab}`}
              onClick={() => select(tab)}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold ${
                active === tab ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-secondary"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden />
              {t(`tabs.${tab}`)}
            </button>
          );
        })}
      </div>

      <div>
        {active === "summary" && data.summary ? <LessonSummary text={data.summary.text} /> : null}

        {active === "pdf" && data.sourceDocument ? (
          <PdfViewer token={token} url={data.sourceDocument.url} />
        ) : null}

        {active === "cards" && available.cards ? (
          <CardDeck
            token={token}
            lessonId={data.lesson.id}
            cards={data.cards}
            initiallyViewed={data.deckViewed}
          />
        ) : null}

        {active === "resources" && available.resources ? (
          <LessonResources resources={data.resources} />
        ) : null}

        {active === "game" && available.game ? (
          <GameArcade
            token={token}
            lessonId={data.lesson.id}
            locale={data.contentLocale as "el" | "en"}
            hasQuestions={data.game.length > 0}
            hasCards={data.cards.length >= 4}
          />
        ) : null}

        {active === "quiz" && available.quiz ? (
          <Questionnaire
            token={token}
            lessonId={data.lesson.id}
            questions={data.questionnaire}
            locale={data.contentLocale as "el" | "en"}
            initialAnswers={data.draftAnswers}
            existingResult={data.existingResult}
          />
        ) : null}

        {active === "rubric" && available.rubric ? <FixedRubric /> : null}
      </div>
    </div>
  );
}

"use client";

import { CheckCircle2, MinusCircle, RotateCcw, XCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { AssessmentStage, StagePanel } from "./assessment-stage";
import type { GameFailure } from "./game-failure";
import type { ArcadeReviewItem } from "./arcade-types";

export function ArcadeFailure({
  failure,
  loading,
  token,
  locale,
  onRetry,
}: {
  failure: GameFailure;
  loading: boolean;
  token: string;
  locale: string;
  onRetry: () => void;
}) {
  const t = useTranslations("student");

  if (failure.kind === "session") {
    return (
      <AssessmentStage className="text-center" data-testid="arcade-session-expired">
        <div className="mx-auto max-w-md space-y-4 py-10">
          <p className="text-muted-foreground">{t("gameSessionExpired")}</p>
          <a
            href={`/${locale}/s/${encodeURIComponent(token)}`}
            data-testid="arcade-reenter-name"
            className="inline-flex h-11 items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            {t("gameReenterName")}
          </a>
        </div>
      </AssessmentStage>
    );
  }

  if (failure.kind === "not_ready") {
    return (
      <AssessmentStage className="text-center" data-testid="arcade-not-ready">
        <div className="mx-auto max-w-md space-y-4 py-10">
          <p className="text-muted-foreground">{t("gameNotReady")}</p>
          <Button onClick={onRetry} disabled={loading} data-testid="arcade-retry">
            {t("gameRetry")}
          </Button>
        </div>
      </AssessmentStage>
    );
  }

  if (failure.kind === "no_questions") {
    return (
      <AssessmentStage className="text-center" data-testid="arcade-no-questions">
        <p className="py-10 text-sm text-muted-foreground">{t("gameNoQuestions")}</p>
      </AssessmentStage>
    );
  }

  if (failure.kind === "no_cards") {
    return (
      <AssessmentStage className="text-center" data-testid="arcade-no-cards">
        <p className="py-10 text-sm text-muted-foreground">{t("arcade.noCards")}</p>
      </AssessmentStage>
    );
  }

  if (failure.kind === "ended") {
    return (
      <AssessmentStage className="text-center" data-testid="arcade-ended-notice">
        <div className="mx-auto max-w-md space-y-4 py-8">
          <Alert variant="warning">{t("gameEnded")}</Alert>
          <Button onClick={onRetry} disabled={loading}>
            {t("playAgain")}
          </Button>
        </div>
      </AssessmentStage>
    );
  }

  return (
    <AssessmentStage className="text-center" data-testid="arcade-unexpected">
      <div className="mx-auto max-w-md space-y-4 py-8">
        <Alert variant="error">{t("gameUnexpected")}</Alert>
        <Button onClick={onRetry} disabled={loading}>
          {t("gameRetry")}
        </Button>
      </div>
    </AssessmentStage>
  );
}

export function ArcadePlayAgain({ onPlayAgain, disabled }: { onPlayAgain: () => void; disabled?: boolean }) {
  const t = useTranslations("student");
  return (
    <Button className="rounded-full" onClick={onPlayAgain} disabled={disabled} data-testid="arcade-play-again">
      <RotateCcw className="h-4 w-4" aria-hidden />
      {t("playAgain")}
    </Button>
  );
}

export function ArcadeReview({ items }: { items: ArcadeReviewItem[] }) {
  const t = useTranslations("student");
  return (
    <div className="space-y-2.5">
      <h3 className="stage-eyebrow px-1">{t("review")}</h3>
      {items.map((item) => {
        const selected = item.options.find((option) => option.id === item.selectedOptionId);
        const correct = item.options.find((option) => option.id === item.correctOptionId);
        const unanswered = item.answered === false || item.selectedOptionId === null;
        return (
          <StagePanel key={item.questionId} className="p-4">
            <div className="flex items-start gap-3">
              <span
                className={cn(
                  "mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full border",
                  item.isCorrect
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                    : unanswered
                      ? "border-border bg-secondary text-muted-foreground"
                      : "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-300",
                )}
              >
                {item.isCorrect ? (
                  <CheckCircle2 className="h-4 w-4" aria-hidden />
                ) : unanswered ? (
                  <MinusCircle className="h-4 w-4" aria-hidden />
                ) : (
                  <XCircle className="h-4 w-4" aria-hidden />
                )}
              </span>
              <div className="min-w-0 space-y-1.5">
                <p className="font-medium leading-snug">{item.prompt}</p>
                {unanswered ? (
                  <p className="text-sm text-muted-foreground">{t("arcade.notReached")}</p>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {t("yourAnswer")}: {selected?.text ?? "—"}
                  </p>
                )}
                {!item.isCorrect && !unanswered ? (
                  <p className="text-sm text-emerald-700 dark:text-emerald-300">
                    {t("correctAnswer")}: {correct?.text}
                  </p>
                ) : null}
                <p className="text-sm leading-relaxed">{item.explanation}</p>
                <p className="text-xs text-muted-foreground">{t("sourcePage", { page: item.sourcePage })}</p>
              </div>
            </div>
          </StagePanel>
        );
      })}
    </div>
  );
}

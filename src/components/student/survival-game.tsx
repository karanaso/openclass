"use client";

import { motion, useReducedMotion } from "framer-motion";
import { CheckCircle2, Flame, Heart, Play, Trophy, Volume2, VolumeX, XCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { AssessmentAnswer, AssessmentStage, StagePanel } from "./assessment-stage";
import { ArcadeFailure, ArcadePlayAgain, ArcadeReview } from "./arcade-ui";
import { SelfAssessmentForm } from "./self-assessment-form";
import type { SurvivalState } from "./arcade-types";
import { BalloonCelebration } from "./balloon-celebration";
import { useArcadeSession } from "./use-arcade-session";
import { useStudentSound } from "./use-student-sound";

type Feedback = {
  isCorrect: boolean;
  selectedOptionId: string;
  correctOptionId: string;
  explanation: string;
  sourcePage: number;
  lives: number;
  streak: number;
  bestStreak: number;
};

export function SurvivalGame({
  token,
  lessonId,
  locale,
  hasQuestions,
}: {
  token: string;
  lessonId: string;
  locale: "el" | "en";
  hasQuestions: boolean;
}) {
  const t = useTranslations("student");
  const reduceMotion = useReducedMotion();
  const { state, setState, failure, loading, start, action } = useArcadeSession<SurvivalState>({
    token,
    lessonId,
    kind: "SURVIVAL",
    locale,
  });
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const { muted, toggleMute, startAmbience, stopAmbience, playTone } = useStudentSound();

  async function begin() {
    setFeedback(null);
    setSelectedOptionId(null);
    const next = await start();
    if (next?.status === "ACTIVE") {
      startAmbience();
      playTone(440);
    }
  }

  async function answer(optionId: string) {
    if (!state || state.status !== "ACTIVE" || !state.question || feedback) return;
    setSelectedOptionId(optionId);
    const data = await action("answer", {
      attemptId: state.attemptId,
      questionId: state.question.id,
      optionId,
    });
    if (!data) {
      setSelectedOptionId(null);
      return;
    }
    const result = data.result as Feedback;
    setFeedback(result);
    playTone(result.isCorrect ? 660 : 180, 0.3, result.isCorrect ? "sine" : "sawtooth");
    const delay = reduceMotion ? 0 : 1200;
    window.setTimeout(() => {
      const next = data.state as SurvivalState;
      setState(next);
      setFeedback(null);
      setSelectedOptionId(null);
      if (next.status === "ACTIVE") {
        playTone(440);
      } else {
        stopAmbience();
      }
    }, delay);
  }

  if (!hasQuestions) {
    return <p className="py-10 text-center text-sm text-muted-foreground">{t("gameNoQuestions")}</p>;
  }

  if (failure) {
    return <ArcadeFailure failure={failure} loading={loading} token={token} locale={locale} onRetry={begin} />;
  }

  if (!state) {
    return (
      <AssessmentStage className="text-center" data-testid="survival-game">
        <div className="mx-auto flex max-w-lg flex-col items-center py-10 sm:py-14">
          <div className="stage-score-ring h-28 w-28">
            <Heart className="h-12 w-12 text-[hsl(var(--assessment-gold-ink))]" aria-hidden />
          </div>
          <h2 className="mt-6 text-3xl font-black sm:text-4xl">{t("arcade.survival.title")}</h2>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">{t("arcade.survival.intro")}</p>
          <Button
            size="lg"
            variant="accent"
            className="mt-7 min-w-48 rounded-full shadow-lg shadow-amber-500/20"
            onClick={begin}
            disabled={loading}
            data-testid="survival-start"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden />
            {t("arcade.survival.start")}
          </Button>
        </div>
      </AssessmentStage>
    );
  }

  if (state.status === "EXPIRED") {
    return (
      <AssessmentStage className="text-center" data-testid="survival-expired">
        <div className="mx-auto max-w-md space-y-4 py-8">
          <Alert variant="warning">{t("gameExpired")}</Alert>
          <ArcadePlayAgain onPlayAgain={begin} disabled={loading} />
        </div>
      </AssessmentStage>
    );
  }

  if (state.status === "COMPLETED" || state.status === "ENDED") {
    return (
      <div className="space-y-4" data-testid="survival-ended">
        <BalloonCelebration />
        <AssessmentStage>
          <div className="mx-auto max-w-3xl space-y-4 py-2">
            <StagePanel className="p-6 text-center sm:p-8">
              <div className="stage-score-ring mx-auto h-32 w-32">
                <Trophy className="h-14 w-14 text-amber-400" aria-hidden />
              </div>
              <p className="stage-eyebrow mt-5">
                {state.status === "COMPLETED" ? t("arcade.survival.survived") : t("arcade.survival.outOfLives")}
              </p>
              <p className="mt-1 text-5xl font-black tabular-nums tracking-tight">
                {state.score}/{state.maxScore}
              </p>
              <p className="mt-1 text-lg font-semibold text-muted-foreground">{state.percentage}%</p>
              <div className="mt-3 flex items-center justify-center gap-4 text-sm">
                <span className="inline-flex items-center gap-1">
                  <Heart className="h-4 w-4 text-red-500" aria-hidden />
                  {t("arcade.survival.lives")}: <strong>{state.lives}</strong>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Flame className="h-4 w-4 stage-gold-text" aria-hidden />
                  {t("arcade.survival.bestStreak")}: <strong>{state.bestStreak}</strong>
                </span>
              </div>
              <div className="mt-6 flex justify-center">
                <ArcadePlayAgain onPlayAgain={begin} disabled={loading} />
              </div>
            </StagePanel>
            <SelfAssessmentForm token={token} lessonId={lessonId} attemptId={state.attemptId} />
            <ArcadeReview items={state.review} />
          </div>
        </AssessmentStage>
      </div>
    );
  }

  const question = state.question;
  if (!question) {
    return (
      <AssessmentStage className="text-center">
        <Alert variant="error">{t("gameUnexpected")}</Alert>
      </AssessmentStage>
    );
  }

  function tone(optionId: string) {
    if (feedback) {
      if (feedback.correctOptionId === optionId) return "correct" as const;
      if (selectedOptionId === optionId) return "incorrect" as const;
      return "muted" as const;
    }
    return selectedOptionId === optionId ? ("selected" as const) : ("idle" as const);
  }

  return (
    <div className="space-y-4" data-testid="survival-game">
      <BalloonCelebration />
      <AssessmentStage>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="stage-chip">
                <Heart className="h-3.5 w-3.5 text-red-500" aria-hidden />
                {t("arcade.survival.lives")}: <strong className="font-black" data-testid="survival-lives">{state.lives}</strong>
              </span>
              <span className="stage-chip" data-testid="survival-score">
                <Trophy className="h-3.5 w-3.5 stage-gold-text" aria-hidden />
                {t("score")}: <strong className="font-black">{state.score}</strong>
              </span>
              <span className="stage-chip" data-testid="survival-streak">
                <Flame className="h-3.5 w-3.5 stage-gold-text" aria-hidden />
                {t("arcade.survival.streak")}: <strong className="font-black">{state.streak}</strong>
              </span>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="rounded-full bg-transparent"
              onClick={toggleMute}
              aria-label={muted ? t("unmute") : t("mute")}
              data-testid="survival-mute"
            >
              {muted ? <VolumeX className="h-4 w-4" aria-hidden /> : <Volume2 className="h-4 w-4" aria-hidden />}
            </Button>
          </div>

          <motion.div
            key={question.id}
            initial={reduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <StagePanel className="p-5 sm:p-7">
              <span className="mb-4 block h-1 w-12 rounded-full bg-accent" aria-hidden />
              <p className="text-xl font-semibold leading-snug sm:text-2xl" data-testid="survival-question">
                {question.prompt}
              </p>
              <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
                {question.options.map((option) => (
                  <AssessmentAnswer
                    key={option.id}
                    letter={option.id.toUpperCase()}
                    tone={tone(option.id)}
                    disabled={loading || Boolean(feedback)}
                    aria-pressed={selectedOptionId === option.id}
                    onClick={() => answer(option.id)}
                    data-testid={`survival-option-${option.id}`}
                  >
                    <span className="block text-sm font-medium leading-snug sm:text-[0.95rem]">{option.text}</span>
                  </AssessmentAnswer>
                ))}
              </div>
            </StagePanel>
          </motion.div>

          {feedback ? (
            <motion.div
              role="status"
              aria-live="polite"
              initial={reduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              className={cn(
                "stage-panel flex items-start gap-3 p-4",
                feedback.isCorrect ? "border-emerald-500/40" : "border-red-500/40",
              )}
              data-testid="survival-feedback"
            >
              <span
                className={cn(
                  "mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full border",
                  feedback.isCorrect
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                    : "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-300",
                )}
              >
                {feedback.isCorrect ? (
                  <CheckCircle2 className="h-4 w-4" aria-hidden />
                ) : (
                  <XCircle className="h-4 w-4" aria-hidden />
                )}
              </span>
              <div className="min-w-0">
                <p className="font-semibold">{feedback.isCorrect ? t("correct") : t("incorrect")}</p>
                <p className="mt-1 text-sm leading-relaxed">{feedback.explanation}</p>
                <p className="mt-1.5 text-xs text-muted-foreground">{t("sourcePage", { page: feedback.sourcePage })}</p>
              </div>
            </motion.div>
          ) : null}
        </div>
      </AssessmentStage>
    </div>
  );
}

"use client";

import { motion, useReducedMotion } from "framer-motion";
import { CheckCircle2, Clock3, Play, Timer, Trophy, Volume2, VolumeX, XCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { AssessmentAnswer, AssessmentStage, StagePanel } from "./assessment-stage";
import { ArcadeFailure, ArcadePlayAgain, ArcadeReview } from "./arcade-ui";
import { SelfAssessmentForm } from "./self-assessment-form";
import type { SpeedState } from "./arcade-types";
import { BalloonCelebration } from "./balloon-celebration";
import { useArcadeSession } from "./use-arcade-session";
import { useStudentSound } from "./use-student-sound";

type Feedback = {
  isCorrect: boolean;
  selectedOptionId: string;
  correctOptionId: string;
  explanation: string;
  sourcePage: number;
  points: number;
  speedBonus: number;
};

export function SpeedRoundGame({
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
  const { state, setState, failure, loading, start, action, refresh } = useArcadeSession<SpeedState>({
    token,
    lessonId,
    kind: "SPEED_ROUND",
    locale,
  });
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [remainingMs, setRemainingMs] = useState<number | null>(null);
  const expiryRequested = useRef<string | null>(null);
  const { muted, toggleMute, startAmbience, stopAmbience, playTone } = useStudentSound();

  useEffect(() => {
    if (!state || state.status !== "ACTIVE") {
      setRemainingMs(null);
      return;
    }
    const deadline = Date.now() + state.remainingMs;
    setRemainingMs(state.remainingMs);
    const interval = window.setInterval(() => {
      const left = Math.max(0, deadline - Date.now());
      setRemainingMs(left);
      if (left <= 0) {
        const key = `${state.attemptId}:${state.level}`;
        if (expiryRequested.current === key) return;
        expiryRequested.current = key;
        void refresh(state.attemptId).then((next) => {
          if (next && next.status !== "ACTIVE") stopAmbience();
        });
      }
    }, 200);
    return () => window.clearInterval(interval);
  }, [state, refresh, stopAmbience]);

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
      const next = data.state as SpeedState;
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
    return (
      <ArcadeFailure failure={failure} loading={loading} token={token} locale={locale} onRetry={begin} />
    );
  }

  if (!state) {
    return (
      <AssessmentStage className="text-center" data-testid="speed-game">
        <div className="mx-auto flex max-w-lg flex-col items-center py-10 sm:py-14">
          <div className="stage-score-ring h-28 w-28">
            <Timer className="h-12 w-12 text-[hsl(var(--assessment-gold-ink))]" aria-hidden />
          </div>
          <h2 className="mt-6 text-3xl font-black sm:text-4xl">{t("arcade.speed.title")}</h2>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">{t("arcade.speed.intro")}</p>
          <Button
            size="lg"
            variant="accent"
            className="mt-7 min-w-48 rounded-full shadow-lg shadow-amber-500/20"
            onClick={begin}
            disabled={loading}
            data-testid="speed-start"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden />
            {t("arcade.speed.start")}
          </Button>
        </div>
      </AssessmentStage>
    );
  }

  if (state.status === "EXPIRED") {
    return (
      <AssessmentStage className="text-center" data-testid="speed-expired">
        <div className="mx-auto max-w-md space-y-4 py-8">
          <Alert variant="warning">{t("gameExpired")}</Alert>
          <ArcadePlayAgain onPlayAgain={begin} disabled={loading} />
        </div>
      </AssessmentStage>
    );
  }

  if (state.status === "COMPLETED" || state.status === "ENDED") {
    return (
      <div className="space-y-4" data-testid="speed-ended">
        <BalloonCelebration />
        <AssessmentStage>
          <div className="mx-auto max-w-3xl space-y-4 py-2">
            <StagePanel className="p-6 text-center sm:p-8">
              <div className="stage-score-ring mx-auto h-32 w-32">
                <Trophy className="h-14 w-14 text-amber-400" aria-hidden />
              </div>
              <p className="stage-eyebrow mt-5">
                {state.reason === "timeout" ? t("arcade.speed.timeUp") : t("arcade.speed.complete")}
              </p>
              <p className="mt-1 text-5xl font-black tabular-nums tracking-tight">
                {state.score}/{state.maxScore}
              </p>
              <p className="mt-1 text-lg font-semibold text-muted-foreground">{state.percentage}%</p>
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

  const seconds = Math.ceil((remainingMs ?? state.remainingMs) / 1000);

  function tone(optionId: string) {
    if (feedback) {
      if (feedback.correctOptionId === optionId) return "correct" as const;
      if (selectedOptionId === optionId) return "incorrect" as const;
      return "muted" as const;
    }
    return selectedOptionId === optionId ? ("selected" as const) : ("idle" as const);
  }

  return (
    <div className="space-y-4" data-testid="speed-game">
      <BalloonCelebration />
      <AssessmentStage>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="stage-chip">
                <Clock3 className="h-3.5 w-3.5 stage-gold-text" aria-hidden />
                {t("questionOf", { current: state.level + 1, total: state.total })}
              </span>
              <span className="stage-chip" data-testid="speed-timer">
                <Timer className="h-3.5 w-3.5 stage-gold-text" aria-hidden />
                {t("time")}: <strong className="font-black tabular-nums">{Math.max(0, seconds)}s</strong>
              </span>
              <span className="stage-chip" data-testid="speed-score">
                <Trophy className="h-3.5 w-3.5 stage-gold-text" aria-hidden />
                {t("score")}: <strong className="font-black">{state.score}</strong>
              </span>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="rounded-full bg-transparent"
              onClick={toggleMute}
              aria-label={muted ? t("unmute") : t("mute")}
              data-testid="speed-mute"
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
              <p className="text-xl font-semibold leading-snug sm:text-2xl" data-testid="speed-question">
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
                    data-testid={`speed-option-${option.id}`}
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
              data-testid="speed-feedback"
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
                <p className="font-semibold">
                  {feedback.isCorrect ? t("correct") : t("incorrect")}
                  {feedback.isCorrect ? (
                    <span className="ml-2 text-xs font-bold stage-gold-text">
                      +{feedback.points} ({t("arcade.speed.bonus", { points: feedback.speedBonus })})
                    </span>
                  ) : null}
                </p>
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

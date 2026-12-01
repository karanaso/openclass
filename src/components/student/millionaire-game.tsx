"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  Check,
  CheckCircle2,
  Crown,
  HelpCircle,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  XCircle,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { useRouter } from "@/i18n/navigation";
import { BalloonCelebration } from "./balloon-celebration";
import {
  AssessmentAnswer,
  AssessmentStage,
  StagePanel,
  type AssessmentAnswerTone,
} from "./assessment-stage";
import { readGameFailure, UNEXPECTED_GAME_FAILURE, type GameFailure } from "./game-failure";
import { SelfAssessmentForm } from "./self-assessment-form";
import { useStudentSound } from "./use-student-sound";

type Option = { id: string; text: string };
type Question = { id: string; type: string; prompt: string; options: Option[] };
type Lifelines = { fiftyFifty: boolean; askAudience: boolean };
type ReviewItem = {
  questionId: string;
  prompt: string;
  options: Option[];
  selectedOptionId: string | null;
  correctOptionId: string;
  isCorrect: boolean;
  explanation: string;
  sourcePage: number;
};
type ActiveState = {
  status: "ACTIVE";
  attemptId: string;
  score: number;
  level: number;
  total: number;
  lifelines: Lifelines;
  question: Question | null;
};
type EndedState = {
  status: "ENDED" | "COMPLETED";
  attemptId: string;
  score: number;
  total: number;
  percentage: number;
  passed: boolean;
  lifelines: Lifelines;
  review: ReviewItem[];
};
type ExpiredState = { status: "EXPIRED"; attemptId: string };
type GameState = ActiveState | EndedState | ExpiredState;

export function MillionaireGame({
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
  const pageLocale = useLocale();
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const [state, setState] = useState<GameState | null>(null);
  const [feedback, setFeedback] = useState<{
    isCorrect: boolean;
    correctOptionId: string;
    explanation: string;
    sourcePage: number;
  } | null>(null);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [removedOptions, setRemovedOptions] = useState<string[]>([]);
  const [audience, setAudience] = useState<Record<string, number> | null>(null);
  const [failure, setFailure] = useState<GameFailure | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(false);
  const { muted, toggleMute, startAmbience, stopAmbience, playTone } = useStudentSound();

  function refreshLessonData() {
    setRefreshing(true);
    router.refresh();
    window.setTimeout(() => setRefreshing(false), 600);
  }

  function handleFailure(next: GameFailure) {
    setFailure(next);
    if (next.kind === "not_ready" || next.kind === "no_questions") refreshLessonData();
  }

  function retry() {
    setFailure(null);
    if (!state) void start();
  }

  async function start() {
    setLoading(true);
    setFailure(null);
    try {
      const response = await fetch(`/api/s/${encodeURIComponent(token)}/lessons/${lessonId}/game/start`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ locale }),
      });
      if (!response.ok) {
        handleFailure(await readGameFailure(response));
        return;
      }
      const data = await response.json();
      setState(data.state);
      setFeedback(null);
      setSelectedOptionId(null);
      setRemovedOptions([]);
      setAudience(null);
      if (data.state.status === "ACTIVE") {
        startAmbience();
        playTone(440);
      }
    } catch {
      handleFailure(UNEXPECTED_GAME_FAILURE);
    } finally {
      setLoading(false);
    }
  }

  async function answer(optionId: string) {
    if (!state || state.status !== "ACTIVE" || !state.question || feedback) return;
    setLoading(true);
    setFailure(null);
    setSelectedOptionId(optionId);
    try {
      const response = await fetch(`/api/s/${encodeURIComponent(token)}/lessons/${lessonId}/game/answer`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          attemptId: state.attemptId,
          questionId: state.question.id,
          optionId,
          locale,
        }),
      });
      if (!response.ok) {
        setSelectedOptionId(null);
        handleFailure(await readGameFailure(response));
        return;
      }
      const data = await response.json();
      setFeedback(data.result);
      playTone(data.result.isCorrect ? 660 : 180, 0.3, data.result.isCorrect ? "sine" : "sawtooth");
      const delay = reduceMotion ? 0 : 1400;
      window.setTimeout(() => {
        setState(data.state);
        setFeedback(null);
        setSelectedOptionId(null);
        setRemovedOptions([]);
        setAudience(null);
        if (data.state.status === "ACTIVE") playTone(440);
        if (data.state.status === "COMPLETED") {
          stopAmbience();
          playTone(523);
          window.setTimeout(() => playTone(659), 150);
          window.setTimeout(() => playTone(784), 300);
        } else if (data.state.status === "ENDED") {
          stopAmbience();
        }
      }, delay);
    } catch {
      setSelectedOptionId(null);
      handleFailure(UNEXPECTED_GAME_FAILURE);
    } finally {
      setLoading(false);
    }
  }

  async function lifeline(kind: "fiftyFifty" | "askAudience") {
    if (!state || state.status !== "ACTIVE") return;
    setFailure(null);
    try {
      const response = await fetch(`/api/s/${encodeURIComponent(token)}/lessons/${lessonId}/game/lifeline`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ attemptId: state.attemptId, lifeline: kind, locale }),
      });
      if (!response.ok) {
        handleFailure(await readGameFailure(response));
        return;
      }
      const data = await response.json();
      setState((current) =>
        current && current.status === "ACTIVE" ? { ...current, lifelines: data.lifelines } : current,
      );
      if (kind === "fiftyFifty") {
        setRemovedOptions(data.removedOptionIds ?? []);
        playTone(300, 0.2, "triangle");
      } else {
        setAudience(data.distribution ?? {});
        playTone(520, 0.2, "triangle");
      }
    } catch {
      handleFailure(UNEXPECTED_GAME_FAILURE);
    }
  }

  if (!hasQuestions) {
    return (
      <AssessmentStage className="text-center" data-testid="game-no-questions">
        <p className="py-10 text-sm text-muted-foreground">{t("gameNoQuestions")}</p>
      </AssessmentStage>
    );
  }

  if (failure?.kind === "session") {
    return (
      <AssessmentStage className="text-center" data-testid="game-session-expired">
        <div className="mx-auto max-w-md space-y-4 py-10">
          <p className="text-muted-foreground">{t("gameSessionExpired")}</p>
          <a
            href={`/${pageLocale}/s/${encodeURIComponent(token)}`}
            data-testid="game-reenter-name"
            className="inline-flex h-11 items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            {t("gameReenterName")}
          </a>
        </div>
      </AssessmentStage>
    );
  }

  if (failure?.kind === "not_ready") {
    return (
      <AssessmentStage className="text-center" data-testid="game-not-ready">
        <div className="mx-auto max-w-md space-y-4 py-10">
          <p className="text-muted-foreground">{t("gameNotReady")}</p>
          <Button onClick={retry} disabled={loading || refreshing} data-testid="game-retry">
            {t("gameRetry")}
          </Button>
        </div>
      </AssessmentStage>
    );
  }

  if (failure?.kind === "no_questions") {
    return (
      <AssessmentStage className="text-center" data-testid="game-no-questions">
        <p className="py-10 text-sm text-muted-foreground">{t("gameNoQuestions")}</p>
      </AssessmentStage>
    );
  }

  if (failure?.kind === "ended") {
    return (
      <AssessmentStage className="text-center" data-testid="game-ended-notice">
        <div className="mx-auto max-w-md space-y-4 py-8">
          <Alert variant="warning">{t("gameEnded")}</Alert>
          <Button onClick={start} disabled={loading}>
            {t("playAgain")}
          </Button>
        </div>
      </AssessmentStage>
    );
  }

  if (!state) {
    return (
      <div className="space-y-4">
        {failure ? <Alert variant="error">{t("gameUnexpected")}</Alert> : null}
        <AssessmentStage className="text-center">
          <div className="mx-auto flex max-w-lg flex-col items-center py-10 sm:py-14">
            <div className="stage-score-ring h-28 w-28">
              <Trophy className="h-12 w-12 text-[hsl(var(--assessment-gold-ink))]" aria-hidden />
            </div>
            <h2 className="mt-6 text-3xl font-black sm:text-4xl">{t("startGame")}</h2>
            <Button
              size="lg"
              variant="accent"
              className="mt-7 min-w-48 rounded-full shadow-lg shadow-amber-500/20"
              onClick={start}
              disabled={loading}
              data-testid="game-start"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden />
              {t("startGame")}
            </Button>
          </div>
        </AssessmentStage>
      </div>
    );
  }

  if (state.status === "EXPIRED") {
    return (
      <AssessmentStage className="text-center" data-testid="game-expired">
        <div className="mx-auto max-w-md space-y-4 py-8">
          <Alert variant="warning">{t("gameExpired")}</Alert>
          <Button onClick={start} disabled={loading}>
            {t("playAgain")}
          </Button>
        </div>
      </AssessmentStage>
    );
  }

  if (state.status === "ENDED" || state.status === "COMPLETED") {
    const completed = state.status === "COMPLETED";
    return (
      <div className="space-y-4" data-testid="game-ended">
        <AssessmentStage>
          <div className="mx-auto max-w-3xl space-y-4 py-2">
            <StagePanel className="p-6 text-center sm:p-8">
              <div className="stage-score-ring mx-auto h-32 w-32">
                <Trophy
                  className={cn(
                    "h-14 w-14",
                    completed ? "text-amber-400" : "text-muted-foreground",
                  )}
                  aria-hidden
                />
              </div>
              <p className="stage-eyebrow mt-5">{completed ? t("youWon") : t("gameOver")}</p>
              <p className="mt-1 text-5xl font-black tabular-nums tracking-tight">
                {state.score}/{state.total}
              </p>
              <p className="mt-1 text-lg font-semibold text-muted-foreground">{state.percentage}%</p>
              <Button className="mt-6 rounded-full" onClick={start} data-testid="game-play-again">
                <RotateCcw className="h-4 w-4" aria-hidden />
                {t("playAgain")}
              </Button>
            </StagePanel>

            <SelfAssessmentForm token={token} lessonId={lessonId} attemptId={state.attemptId} />

            <div className="space-y-2.5">
              <h3 className="stage-eyebrow px-1">{t("review")}</h3>
              {state.review.map((item) => {
                const selected = item.options.find((option) => option.id === item.selectedOptionId);
                const correct = item.options.find((option) => option.id === item.correctOptionId);
                return (
                  <StagePanel key={item.questionId} className="p-4">
                    <div className="flex items-start gap-3">
                      <span
                        className={cn(
                          "mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full border",
                          item.isCorrect
                            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                            : "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-300",
                        )}
                      >
                        {item.isCorrect ? (
                          <CheckCircle2 className="h-4 w-4" aria-hidden />
                        ) : (
                          <XCircle className="h-4 w-4" aria-hidden />
                        )}
                      </span>
                      <div className="min-w-0 space-y-1.5">
                        <p className="font-medium leading-snug">{item.prompt}</p>
                        <p className="text-sm text-muted-foreground">
                          {t("yourAnswer")}: {selected?.text ?? "—"}
                        </p>
                        {!item.isCorrect ? (
                          <p className="text-sm text-emerald-700 dark:text-emerald-300">
                            {t("correctAnswer")}: {correct?.text}
                          </p>
                        ) : null}
                        <p className="text-sm leading-relaxed">{item.explanation}</p>
                        <p className="text-xs text-muted-foreground">
                          {t("sourcePage", { page: item.sourcePage })}
                        </p>
                      </div>
                    </div>
                  </StagePanel>
                );
              })}
            </div>
          </div>
        </AssessmentStage>
      </div>
    );
  }

  const activeState = state as ActiveState;
  const question = activeState.question;
  if (!question) {
    return (
      <AssessmentStage className="text-center" data-testid="game-missing-question">
        <div className="mx-auto max-w-md space-y-4 py-8">
          <Alert variant="error">{t("gameUnexpected")}</Alert>
          <Button onClick={start} disabled={loading}>
            {t("gameRetry")}
          </Button>
        </div>
      </AssessmentStage>
    );
  }

  function answerTone(optionId: string): AssessmentAnswerTone {
    if (feedback) {
      if (feedback.correctOptionId === optionId) return "correct";
      if (selectedOptionId === optionId) return "incorrect";
      return "muted";
    }
    return selectedOptionId === optionId ? "selected" : "idle";
  }

  function answerTrailing(optionId: string) {
    const tone = answerTone(optionId);
    if (tone === "correct") {
      return (
        <span className="flex items-center gap-1 text-[0.65rem] font-bold text-emerald-600 dark:text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
          {t("correct")}
        </span>
      );
    }
    if (tone === "incorrect") {
      return (
        <span className="flex items-center gap-1 text-[0.65rem] font-bold text-red-600 dark:text-red-300">
          <XCircle className="h-3.5 w-3.5" aria-hidden />
          {t("incorrect")}
        </span>
      );
    }
    if (tone === "selected") {
      return (
        <span className="flex items-center gap-1 text-[0.65rem] font-bold stage-gold-text">
          <Check className="h-3.5 w-3.5" aria-hidden />
          {t("selected")}
        </span>
      );
    }
    return null;
  }

  return (
    <div className="space-y-4" data-testid="game">
      <BalloonCelebration />
      {failure ? <Alert variant="error">{t("gameUnexpected")}</Alert> : null}
      <AssessmentStage>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="stage-chip">
                <Sparkles className="h-3.5 w-3.5 stage-gold-text" aria-hidden />
                {t("questionOf", { current: activeState.level + 1, total: activeState.total })}
              </span>
              <span className="stage-chip" data-testid="game-score">
                <Trophy className="h-3.5 w-3.5 stage-gold-text" aria-hidden />
                {t("score")}: <strong className="font-black">{activeState.score}</strong>
              </span>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="rounded-full bg-transparent"
              onClick={toggleMute}
              aria-label={muted ? t("unmute") : t("mute")}
              data-testid="game-mute"
            >
              {muted ? <VolumeX className="h-4 w-4" aria-hidden /> : <Volume2 className="h-4 w-4" aria-hidden />}
            </Button>
          </div>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_220px]">
            <div className="space-y-4">
              <motion.div
                key={question.id}
                initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <StagePanel className="p-5 sm:p-7">
                  <span className="mb-4 block h-1 w-12 rounded-full bg-accent" aria-hidden />
                  <p
                    className="text-xl font-semibold leading-snug sm:text-2xl"
                    data-testid="game-question"
                  >
                    {question.prompt}
                  </p>
                  <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
                    {question.options.map((option) => {
                      if (removedOptions.includes(option.id)) return null;
                      const percentage = audience?.[option.id];
                      return (
                        <AssessmentAnswer
                          key={option.id}
                          letter={option.id.toUpperCase()}
                          tone={answerTone(option.id)}
                          fillPercent={percentage}
                          trailing={answerTrailing(option.id)}
                          disabled={loading || Boolean(feedback)}
                          aria-pressed={selectedOptionId === option.id}
                          onClick={() => answer(option.id)}
                          data-testid={`game-option-${option.id}`}
                        >
                          <span className="block text-sm font-medium leading-snug sm:text-[0.95rem]">
                            {option.text}
                          </span>
                          {percentage !== undefined ? (
                            <span className="mt-1 block text-xs text-muted-foreground">
                              {percentage}%
                            </span>
                          ) : null}
                        </AssessmentAnswer>
                      );
                    })}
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
                  data-testid="game-feedback"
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
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      {t("sourcePage", { page: feedback.sourcePage })}
                    </p>
                  </div>
                </motion.div>
              ) : null}

              <div className="flex flex-wrap items-center gap-4 px-1">
                <span className="stage-eyebrow hidden sm:inline">{t("lifelines")}</span>
                <button
                  type="button"
                  disabled={activeState.lifelines.fiftyFifty || Boolean(feedback)}
                  onClick={() => lifeline("fiftyFifty")}
                  data-testid="game-fifty"
                  data-state={activeState.lifelines.fiftyFifty ? "spent" : "available"}
                  aria-label={
                    activeState.lifelines.fiftyFifty
                      ? `${t("fiftyFifty")} — ${t("used")}`
                      : undefined
                  }
                  className="stage-lifeline"
                >
                  <span className="stage-lifeline__circle">
                    {activeState.lifelines.fiftyFifty ? (
                      <Check className="h-5 w-5" aria-hidden />
                    ) : (
                      <HelpCircle className="h-5 w-5" aria-hidden />
                    )}
                  </span>
                  <span>{t("fiftyFifty")}</span>
                </button>
                <button
                  type="button"
                  disabled={activeState.lifelines.askAudience || Boolean(feedback)}
                  onClick={() => lifeline("askAudience")}
                  data-testid="game-audience"
                  data-state={activeState.lifelines.askAudience ? "spent" : "available"}
                  aria-label={
                    activeState.lifelines.askAudience
                      ? `${t("askAudience")} — ${t("used")}`
                      : undefined
                  }
                  className="stage-lifeline"
                >
                  <span className="stage-lifeline__circle">
                    {activeState.lifelines.askAudience ? (
                      <Check className="h-5 w-5" aria-hidden />
                    ) : (
                      <Users className="h-5 w-5" aria-hidden />
                    )}
                  </span>
                  <span>{t("askAudience")}</span>
                </button>
              </div>
            </div>

            <StagePanel className="p-3">
              <div className="flex items-center justify-between gap-2 border-b border-border/50 px-2 pb-2.5">
                <span className="flex items-center gap-2">
                  <Crown className="h-4 w-4 stage-gold-text" aria-hidden />
                  <span className="stage-eyebrow">{t("ladder")}</span>
                </span>
                <span className="text-[0.65rem] font-semibold text-muted-foreground">
                  {activeState.level + 1}/{activeState.total}
                </span>
              </div>
              <div className="mt-2 space-y-0.5">
                {Array.from({ length: activeState.total }, (_, index) => activeState.total - index).map(
                  (level) => {
                    const current = level === activeState.level + 1;
                    const complete = level <= activeState.level;
                    return (
                      <div
                        key={level}
                        aria-current={current ? "step" : undefined}
                        aria-label={t("level", { level })}
                        data-testid={current ? "game-ladder-current" : undefined}
                        className="stage-ladder__row"
                      >
                        <span>{level}</span>
                        <span className="flex items-center gap-1">
                          {complete ? <Check className="h-3 w-3" aria-hidden /> : null}
                          {current ? <Crown className="h-3.5 w-3.5" aria-hidden /> : null}
                        </span>
                      </div>
                    );
                  },
                )}
              </div>
            </StagePanel>
          </div>
        </div>
      </AssessmentStage>
    </div>
  );
}

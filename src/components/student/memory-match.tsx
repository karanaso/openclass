"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Check, Grid2X2, Play, Trophy } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { AssessmentStage, StagePanel } from "./assessment-stage";
import { ArcadeFailure, ArcadePlayAgain } from "./arcade-ui";
import { SelfAssessmentForm } from "./self-assessment-form";
import type { MemoryState } from "./arcade-types";
import { BalloonCelebration } from "./balloon-celebration";
import { useArcadeSession } from "./use-arcade-session";
import { useStudentSound } from "./use-student-sound";

function formatSeconds(ms: number): string {
  return `${Math.max(0, Math.round(ms / 1000))}s`;
}

export function MemoryMatchGame({
  token,
  lessonId,
  locale,
  hasCards,
}: {
  token: string;
  lessonId: string;
  locale: "el" | "en";
  hasCards: boolean;
}) {
  const t = useTranslations("student");
  const reduceMotion = useReducedMotion();
  const { state, setState, failure, loading, start, action } = useArcadeSession<MemoryState>({
    token,
    lessonId,
    kind: "MEMORY_MATCH",
    locale,
  });
  const [flipped, setFlipped] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  const turn = useRef(0);
  const elapsedAnchor = useRef<number | null>(null);
  const { startAmbience, stopAmbience, playTone } = useStudentSound();

  useEffect(() => {
    if (!state || state.status !== "ACTIVE") {
      elapsedAnchor.current = null;
      return;
    }
    if (elapsedAnchor.current === null) elapsedAnchor.current = Date.now() - state.elapsedMs;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [state]);

  async function begin() {
    setFlipped([]);
    setBusy(false);
    elapsedAnchor.current = null;
    const next = await start();
    if (next?.status === "ACTIVE") {
      startAmbience();
      playTone(440);
    }
  }

  async function flip(tileId: string) {
    if (!state || state.status !== "ACTIVE" || busy || flipped.length >= 2) return;
    const tile = state.tiles.find((item) => item.id === tileId);
    if (!tile || tile.matched || flipped.includes(tileId)) return;
    const nextFlipped = [...flipped, tileId];
    setFlipped(nextFlipped);
    playTone(520, 0.12, "triangle");
    if (nextFlipped.length < 2) return;

    setBusy(true);
    turn.current += 1;
    const data = await action("flip", {
      attemptId: state.attemptId,
      tileIds: nextFlipped,
      turnId: `${state.attemptId}-${turn.current}`,
    });
    if (!data) {
      setFlipped([]);
      setBusy(false);
      return;
    }
    const result = data.result as { match: boolean; completed: boolean };
    setState(data.state as MemoryState);
    if (result.match) {
      playTone(660, 0.2);
      setFlipped([]);
      setBusy(false);
      if (result.completed) stopAmbience();
      return;
    }
    playTone(180, 0.2, "sawtooth");
    window.setTimeout(
      () => {
        setFlipped([]);
        setBusy(false);
      },
      reduceMotion ? 0 : 900,
    );
  }

  if (!hasCards) {
    return <p className="py-10 text-center text-sm text-muted-foreground">{t("arcade.noCards")}</p>;
  }

  if (failure) {
    return <ArcadeFailure failure={failure} loading={loading} token={token} locale={locale} onRetry={begin} />;
  }

  if (!state) {
    return (
      <AssessmentStage className="text-center" data-testid="memory-game">
        <div className="mx-auto flex max-w-lg flex-col items-center py-10 sm:py-14">
          <div className="stage-score-ring h-28 w-28">
            <Grid2X2 className="h-12 w-12 text-[hsl(var(--assessment-gold-ink))]" aria-hidden />
          </div>
          <h2 className="mt-6 text-3xl font-black sm:text-4xl">{t("arcade.memory.title")}</h2>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">{t("arcade.memory.intro")}</p>
          <Button
            size="lg"
            variant="accent"
            className="mt-7 min-w-48 rounded-full shadow-lg shadow-amber-500/20"
            onClick={begin}
            disabled={loading}
            data-testid="memory-start"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden />
            {t("arcade.memory.start")}
          </Button>
        </div>
      </AssessmentStage>
    );
  }

  if (state.status === "EXPIRED") {
    return (
      <AssessmentStage className="text-center" data-testid="memory-expired">
        <div className="mx-auto max-w-md space-y-4 py-8">
          <Alert variant="warning">{t("gameExpired")}</Alert>
          <ArcadePlayAgain onPlayAgain={begin} disabled={loading} />
        </div>
      </AssessmentStage>
    );
  }

  if (state.status === "COMPLETED" || state.status === "ENDED") {
    return (
      <div className="space-y-4" data-testid="memory-ended">
        <BalloonCelebration />
        <AssessmentStage>
          <div className="mx-auto max-w-xl space-y-4 py-2">
            <StagePanel className="p-6 text-center sm:p-8">
              <div className="stage-score-ring mx-auto h-32 w-32">
                <Trophy className="h-14 w-14 text-amber-400" aria-hidden />
              </div>
              <p className="stage-eyebrow mt-5">
                {state.status === "COMPLETED" ? t("arcade.memory.complete") : t("arcade.memory.ended")}
              </p>
              <p className="mt-1 text-5xl font-black tabular-nums tracking-tight">
                {state.matchedCount}/{state.pairs}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">{t("arcade.memory.practice")}</p>
              <div className="mt-3 flex items-center justify-center gap-4 text-sm">
                <span>
                  {t("arcade.memory.moves")}: <strong>{state.moves}</strong>
                </span>
                <span>
                  {t("arcade.memory.time")}: <strong>{formatSeconds(state.elapsedMs)}</strong>
                </span>
              </div>
              <div className="mt-6 flex justify-center">
                <ArcadePlayAgain onPlayAgain={begin} disabled={loading} />
              </div>
            </StagePanel>
            <SelfAssessmentForm token={token} lessonId={lessonId} attemptId={state.attemptId} />
          </div>
        </AssessmentStage>
      </div>
    );
  }

  const elapsedMs = elapsedAnchor.current === null ? state.elapsedMs : now - elapsedAnchor.current;
  const faceUp = (tileId: string) => flipped.includes(tileId) || state.tiles.find((tile) => tile.id === tileId)?.matched;

  return (
    <div className="space-y-4" data-testid="memory-game">
      <BalloonCelebration />
      <AssessmentStage>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="stage-chip" data-testid="memory-pairs">
              <Grid2X2 className="h-3.5 w-3.5 stage-gold-text" aria-hidden />
              {t("arcade.memory.pairs")}: <strong className="font-black">{state.pairs}</strong>
            </span>
            <span className="stage-chip" data-testid="memory-moves">
              {t("arcade.memory.moves")}: <strong className="font-black">{state.moves}</strong>
            </span>
            <span className="stage-chip" data-testid="memory-time">
              {t("arcade.memory.time")}: <strong className="font-black tabular-nums">{formatSeconds(elapsedMs)}</strong>
            </span>
          </div>

          {state.fallback ? <Alert variant="warning">{t("fallbackNotice")}</Alert> : null}

          <StagePanel className="p-4 sm:p-6">
            <p className="mb-4 text-sm text-muted-foreground">{t("arcade.memory.hint")}</p>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4" data-testid="memory-board">
              {state.tiles.map((tile) => {
                const revealed = Boolean(faceUp(tile.id));
                return (
                  <motion.button
                    key={tile.id}
                    type="button"
                    onClick={() => flip(tile.id)}
                    disabled={busy || tile.matched || loading}
                    aria-label={revealed ? tile.text : t("arcade.memory.hiddenTile")}
                    aria-pressed={revealed}
                    data-testid={`memory-tile-${tile.id}`}
                    data-state={tile.matched ? "matched" : revealed ? "revealed" : "hidden"}
                    initial={false}
                    animate={reduceMotion ? undefined : { rotateY: revealed ? 0 : 180 }}
                    transition={{ duration: 0.25 }}
                    className={cn(
                      "stage-panel flex min-h-24 items-center justify-center p-3 text-center text-sm font-semibold leading-snug transition-colors sm:min-h-28",
                      tile.matched && "border-emerald-500/50 bg-emerald-500/10",
                      revealed && !tile.matched && "border-primary/60 bg-primary/10",
                      !revealed && "text-muted-foreground",
                    )}
                  >
                    <span className="flex flex-col items-center gap-1">
                      {tile.matched ? <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-300" aria-hidden /> : null}
                      <span className={cn(!revealed && "select-none")}>{revealed ? tile.text : "?"}</span>
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </StagePanel>
        </div>
      </AssessmentStage>
    </div>
  );
}

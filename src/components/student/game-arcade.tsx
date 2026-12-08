"use client";

import { Crown, Grid2X2, Heart, Maximize2, Minimize2, Timer } from "lucide-react";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { MillionaireGame } from "./millionaire-game";
import { SpeedRoundGame } from "./speed-round";
import { SurvivalGame } from "./survival-game";
import { MemoryMatchGame } from "./memory-match";

export type ArcadeMode = "millionaire" | "speed" | "survival" | "memory";

const MODES: Array<{ id: ArcadeMode; icon: typeof Crown; labelKey: string; requiresQuestions: boolean }> = [
  { id: "millionaire", icon: Crown, labelKey: "millionaire", requiresQuestions: true },
  { id: "speed", icon: Timer, labelKey: "speed", requiresQuestions: true },
  { id: "survival", icon: Heart, labelKey: "survival", requiresQuestions: true },
  { id: "memory", icon: Grid2X2, labelKey: "memory", requiresQuestions: false },
];

export function GameArcade({
  token,
  lessonId,
  locale,
  hasQuestions,
  hasCards,
}: {
  token: string;
  lessonId: string;
  locale: "el" | "en";
  hasQuestions: boolean;
  hasCards: boolean;
}) {
  const t = useTranslations("student");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const available = MODES.filter((mode) => (mode.requiresQuestions ? hasQuestions : hasCards));
  const requested = searchParams.get("mode") as ArcadeMode | null;
  const fallback = hasQuestions ? "millionaire" : "memory";
  const [mode, setMode] = useState<ArcadeMode>(
    requested && available.some((item) => item.id === requested) ? requested : fallback,
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [canFullscreen, setCanFullscreen] = useState(false);

  useEffect(() => {
    setCanFullscreen(Boolean(document.fullscreenEnabled && document.documentElement.requestFullscreen));
    const onChange = () => setFullscreen(document.fullscreenElement === containerRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  useEffect(() => {
    if (requested && available.some((item) => item.id === requested) && requested !== mode) {
      setMode(requested);
      return;
    }
    if (!available.some((item) => item.id === mode) && available.length > 0) {
      setMode(fallback);
    }
  }, [requested, available, mode, fallback]);

  function select(next: ArcadeMode) {
    setMode(next);
    const query = new URLSearchParams(searchParams.toString());
    query.set("tab", "game");
    query.set("mode", next);
    router.replace(`${pathname}?${query.toString()}`, { scroll: false });
  }

  async function toggleFullscreen() {
    const element = containerRef.current;
    if (!element) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return;
      }
      if (!document.fullscreenEnabled || !element.requestFullscreen) throw new Error("unsupported");
      await element.requestFullscreen();
    } catch {
      // Keep the game playable inline when fullscreen is unavailable or rejected.
    }
  }

  return (
    <div
      ref={containerRef}
      className={cn(
        fullscreen
          ? "flex h-screen w-screen flex-col gap-4 overflow-y-auto bg-background p-4"
          : "space-y-4",
      )}
      data-testid="game-arcade"
      data-fullscreen={fullscreen ? "true" : "false"}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        {available.length > 1 ? (
          <div role="group" aria-label={t("arcade.chooseMode")} className="flex flex-wrap gap-2">
            {available.map((item) => {
              const Icon = item.icon;
              const active = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => select(item.id)}
                  aria-pressed={active}
                  data-testid={`game-mode-${item.id}`}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition-colors",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-card hover:bg-secondary",
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden />
                  {t(`arcade.modes.${item.labelKey}`)}
                </button>
              );
            })}
          </div>
        ) : null}

        {canFullscreen ? (
          <Button
            variant="outline"
            size="sm"
            onClick={toggleFullscreen}
            aria-pressed={fullscreen}
            data-testid="game-fullscreen"
            className="ml-auto"
          >
            {fullscreen ? <Minimize2 className="h-4 w-4" aria-hidden /> : <Maximize2 className="h-4 w-4" aria-hidden />}
            {fullscreen ? t("arcade.exitFullscreen") : t("arcade.fullscreen")}
          </Button>
        ) : null}
      </div>

      {mode === "millionaire" && hasQuestions ? (
        <MillionaireGame token={token} lessonId={lessonId} locale={locale} hasQuestions />
      ) : null}
      {mode === "speed" && hasQuestions ? (
        <SpeedRoundGame token={token} lessonId={lessonId} locale={locale} hasQuestions />
      ) : null}
      {mode === "survival" && hasQuestions ? (
        <SurvivalGame token={token} lessonId={lessonId} locale={locale} hasQuestions />
      ) : null}
      {mode === "memory" && hasCards ? (
        <MemoryMatchGame token={token} lessonId={lessonId} locale={locale} hasCards />
      ) : null}
    </div>
  );
}

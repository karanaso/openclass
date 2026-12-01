"use client";

import { useCallback, useState } from "react";
import { readGameFailure, UNEXPECTED_GAME_FAILURE, type GameFailure } from "./game-failure";

type ArcadeKind = "MILLIONAIRE" | "SPEED_ROUND" | "SURVIVAL" | "MEMORY_MATCH";

export function useArcadeSession<T>({
  token,
  lessonId,
  kind,
  locale,
}: {
  token: string;
  lessonId: string;
  kind: ArcadeKind;
  locale: "el" | "en";
}) {
  const [state, setState] = useState<T | null>(null);
  const [failure, setFailure] = useState<GameFailure | null>(null);
  const [loading, setLoading] = useState(false);

  const handleFailure = useCallback((next: GameFailure) => {
    setFailure(next);
  }, []);

  const start = useCallback(async () => {
    setLoading(true);
    setFailure(null);
    try {
      const response = await fetch(`/api/s/${encodeURIComponent(token)}/lessons/${lessonId}/game/start`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ locale, kind }),
      });
      if (!response.ok) {
        handleFailure(await readGameFailure(response));
        return null;
      }
      const data = await response.json();
      setState(data.state as T);
      return data.state as T;
    } catch {
      handleFailure(UNEXPECTED_GAME_FAILURE);
      return null;
    } finally {
      setLoading(false);
    }
  }, [handleFailure, kind, lessonId, locale, token]);

  const action = useCallback(
    async (path: "answer" | "flip", body: Record<string, unknown>) => {
      setLoading(true);
      setFailure(null);
      try {
        const response = await fetch(`/api/s/${encodeURIComponent(token)}/lessons/${lessonId}/game/${path}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ...body, locale }),
        });
        if (!response.ok) {
          handleFailure(await readGameFailure(response));
          return null;
        }
        return (await response.json()) as Record<string, unknown>;
      } catch {
        handleFailure(UNEXPECTED_GAME_FAILURE);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [handleFailure, lessonId, locale, token],
  );

  const refresh = useCallback(
    async (attemptId: string) => {
      try {
        const response = await fetch(
          `/api/s/${encodeURIComponent(token)}/lessons/${lessonId}/game/state?attemptId=${encodeURIComponent(attemptId)}&locale=${locale}`,
          { cache: "no-store" },
        );
        if (!response.ok) {
          handleFailure(await readGameFailure(response));
          return null;
        }
        const data = await response.json();
        setState(data.state as T);
        return data.state as T;
      } catch {
        handleFailure(UNEXPECTED_GAME_FAILURE);
        return null;
      }
    },
    [handleFailure, lessonId, locale, token],
  );

  return { state, setState, failure, setFailure, loading, start, action, refresh };
}

import type { GameKind, PrismaClient } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { getPrisma } from "@/server/db";
import {
  answerMillionaire,
  consumeMillionaireLifeline,
  getMillionaireState,
  startMillionaire,
  type Lifelines,
} from "./games/millionaire";
import { answerSpeed, getSpeedState, startSpeed } from "./games/speed";
import { answerSurvival, getSurvivalState, startSurvival } from "./games/survival";
import { flipMemory, getMemoryState, startMemory } from "./games/memory";
import { loadGameAttempt } from "./games/shared";

export type { Lifelines };

export type GameStartKind = GameKind;

type StartGameBase = {
  lessonId: string;
  studentName: string;
  normalizedStudentName: string;
  studentSchool: string;
  locale: "el" | "en";
  db?: PrismaClient;
};
type MillionaireStartState = Awaited<ReturnType<typeof startMillionaire>>;
type SpeedStartState = Awaited<ReturnType<typeof startSpeed>>;
type SurvivalStartState = Awaited<ReturnType<typeof startSurvival>>;
type MemoryStartState = Awaited<ReturnType<typeof startMemory>>;

export function startGame(input: StartGameBase & { kind?: "MILLIONAIRE" }): Promise<MillionaireStartState>;
export function startGame(input: StartGameBase & { kind: "SPEED_ROUND" }): Promise<SpeedStartState>;
export function startGame(input: StartGameBase & { kind: "SURVIVAL" }): Promise<SurvivalStartState>;
export function startGame(input: StartGameBase & { kind: "MEMORY_MATCH" }): Promise<MemoryStartState>;
export function startGame(
  input: StartGameBase & { kind?: GameStartKind },
): Promise<MillionaireStartState | SpeedStartState | SurvivalStartState | MemoryStartState>;
export async function startGame(input: StartGameBase & { kind?: GameStartKind }) {
  const db = input.db ?? (await getPrisma());
  const kind = input.kind ?? "MILLIONAIRE";
  switch (kind) {
    case "MILLIONAIRE":
      return startMillionaire({ ...input, db });
    case "SPEED_ROUND":
      return startSpeed({ ...input, db });
    case "SURVIVAL":
      return startSurvival({ ...input, db });
    case "MEMORY_MATCH":
      return startMemory({ ...input, db });
    default:
      throw new AppError("invalid_game_kind", "Unknown game kind", 422);
  }
}

async function kindForAttempt(
  attemptId: string,
  normalizedStudentName: string,
  lessonId: string,
  db: PrismaClient,
): Promise<GameKind> {
  const attempt = await db.attempt.findUnique({
    where: { id: attemptId },
    select: {
      id: true,
      lessonId: true,
      normalizedStudentName: true,
      mode: true,
      gameKind: true,
    },
  });
  if (
    !attempt ||
    attempt.lessonId !== lessonId ||
    attempt.normalizedStudentName !== normalizedStudentName ||
    attempt.mode !== "GAME"
  ) {
    throw new AppError("not_found", "Game session not found", 404);
  }
  return attempt.gameKind ?? "MILLIONAIRE";
}

export async function getGameState(
  attemptId: string,
  normalizedStudentName: string,
  lessonId: string,
  locale: "el" | "en",
  db?: PrismaClient,
) {
  db = db ?? (await getPrisma());
  const kind = await kindForAttempt(attemptId, normalizedStudentName, lessonId, db);
  switch (kind) {
    case "MILLIONAIRE":
      return getMillionaireState(attemptId, normalizedStudentName, lessonId, locale, db);
    case "SPEED_ROUND":
      return getSpeedState(attemptId, normalizedStudentName, lessonId, locale, db);
    case "SURVIVAL":
      return getSurvivalState(attemptId, normalizedStudentName, lessonId, locale, db);
    case "MEMORY_MATCH":
      return getMemoryState(attemptId, normalizedStudentName, lessonId, locale, db);
    default:
      throw new AppError("invalid_game_kind", "Unknown game kind", 500);
  }
}

export async function answerGame(input: {
  attemptId: string;
  lessonId: string;
  normalizedStudentName: string;
  questionId: string;
  optionId: string;
  locale: "el" | "en";
  db?: PrismaClient;
}) {
  const db = input.db ?? (await getPrisma());
  const kind = await kindForAttempt(input.attemptId, input.normalizedStudentName, input.lessonId, db);
  switch (kind) {
    case "MILLIONAIRE":
      return answerMillionaire({ ...input, db });
    case "SPEED_ROUND":
      return answerSpeed({ ...input, db });
    case "SURVIVAL":
      return answerSurvival({ ...input, db });
    case "MEMORY_MATCH":
      throw new AppError("invalid_action", "Memory Match does not accept question answers", 409);
    default:
      throw new AppError("invalid_game_kind", "Unknown game kind", 500);
  }
}

export async function consumeLifeline(input: {
  attemptId: string;
  lessonId: string;
  normalizedStudentName: string;
  lifeline: "fiftyFifty" | "askAudience";
  locale: "el" | "en";
  db?: PrismaClient;
}) {
  const db = input.db ?? (await getPrisma());
  const attempt = await loadGameAttempt(input.attemptId, input.normalizedStudentName, input.lessonId, db);
  if ((attempt.gameKind ?? "MILLIONAIRE") !== "MILLIONAIRE") {
    throw new AppError("invalid_action", "Lifelines are only available in Millionaire", 409);
  }
  return consumeMillionaireLifeline({ ...input, db });
}

export async function flipMemoryTiles(input: {
  attemptId: string;
  lessonId: string;
  normalizedStudentName: string;
  tileIds: [string, string];
  turnId: string;
  locale: "el" | "en";
  db?: PrismaClient;
}) {
  const db = input.db ?? (await getPrisma());
  const kind = await kindForAttempt(input.attemptId, input.normalizedStudentName, input.lessonId, db);
  if (kind !== "MEMORY_MATCH") {
    throw new AppError("invalid_action", "This is not a Memory Match", 409);
  }
  return flipMemory({ ...input, db });
}

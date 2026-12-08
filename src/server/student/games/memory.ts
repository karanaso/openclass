import { randomUUID } from "node:crypto";
import type { Card, CardTranslation, PrismaClient } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { pickTranslation } from "../lesson-data";
import { parseGameState, toPublicMemoryState, type MemoryState } from "./state";
import {
  isExpired,
  kindOf,
  loadActiveAttempt,
  loadGameAttempt,
  orderOf,
  percentageOf,
  shuffle,
  type GameAttempt,
} from "./shared";

const MIN_CARDS = 4;
const MAX_CARDS = 8;

type CardWithTranslations = Card & { translations: CardTranslation[] };

function memoryState(attempt: GameAttempt): MemoryState {
  const state = parseGameState("MEMORY_MATCH", attempt.state);
  if (!state || !("tiles" in state)) throw new AppError("invalid_state", "The Memory Match state is invalid", 500);
  return state;
}

function tileTextMap(
  cards: CardWithTranslations[],
  state: MemoryState,
  locale: "el" | "en",
  lessonLocale: string,
): { text: Map<string, string>; fallback: boolean } {
  const byId = new Map(cards.map((card) => [card.id, card]));
  let fallback = false;
  const text = new Map<string, string>();
  for (const tile of state.tiles) {
    const card = byId.get(tile.cardId);
    if (!card) {
      text.set(tile.id, "");
      continue;
    }
    const picked = pickTranslation(card.translations, locale, lessonLocale);
    fallback ||= picked.fallback;
    text.set(tile.id, picked.translation ? (tile.side === "prompt" ? picked.translation.prompt : picked.translation.answer) : "");
  }
  return { text, fallback };
}

async function loadCards(db: PrismaClient, lessonId: string, ids: string[]): Promise<CardWithTranslations[]> {
  return db.card.findMany({
    where: { lessonId, id: { in: ids } },
    include: { translations: true },
  });
}

export async function startMemory(input: {
  lessonId: string;
  studentAccountId?: string;
  studentName: string;
  normalizedStudentName: string;
  studentSchool: string;
  locale: "el" | "en";
  db: PrismaClient;
}) {
  const lesson = await input.db.lesson.findUnique({
    where: { id: input.lessonId },
    include: {
      cards: { orderBy: { position: "asc" }, include: { translations: true } },
    },
  });
  if (!lesson) throw new AppError("not_found", "Lesson not found", 404);
  if (lesson.status !== "READY") throw new AppError("not_ready", "Lesson is not ready", 409);
  if (lesson.cards.length < MIN_CARDS) throw new AppError("no_cards", "This lesson does not have enough cards for Memory Match", 409);

  const active = await loadActiveAttempt(input.lessonId, input.normalizedStudentName, "MEMORY_MATCH", input.db);
  if (active) {
    if (!isExpired(active)) {
      return getMemoryState(active.id, input.normalizedStudentName, input.lessonId, input.locale, input.db);
    }
    await input.db.attempt.update({
      where: { id: active.id },
      data: { gameStatus: "ENDED", completedAt: new Date() },
    });
  }

  const selected = shuffle(lesson.cards).slice(0, MAX_CARDS);
  const tiles = shuffle(
    selected.flatMap((card) => [
      { id: randomUUID(), cardId: card.id, side: "prompt" as const },
      { id: randomUUID(), cardId: card.id, side: "answer" as const },
    ]),
  );
  const state: MemoryState = { tiles, matchedTileIds: [], moves: 0 };
  const attempt = await input.db.attempt.create({
    data: {
      lessonId: input.lessonId,
      studentAccountId: input.studentAccountId ?? null,
      studentName: input.studentName,
      normalizedStudentName: input.normalizedStudentName,
      studentSchool: input.studentSchool,
      mode: "GAME",
      gameKind: "MEMORY_MATCH",
      locale: input.locale,
      score: 0,
      maxScore: selected.length,
      percentage: 0,
      passed: false,
      durationMs: 0,
      gameStatus: "ACTIVE",
      questionOrder: selected.map((card) => card.id),
      currentIndex: 0,
      state,
      lastActivityAt: new Date(),
    },
  });
  return getMemoryState(attempt.id, input.normalizedStudentName, input.lessonId, input.locale, input.db);
}

export async function getMemoryState(
  attemptId: string,
  normalizedStudentName: string,
  lessonId: string,
  locale: "el" | "en",
  db: PrismaClient,
) {
  const attempt = await loadGameAttempt(attemptId, normalizedStudentName, lessonId, db);
  if (kindOf(attempt) !== "MEMORY_MATCH") throw new AppError("invalid_action", "This is not a Memory Match", 409);
  const lesson = await db.lesson.findUniqueOrThrow({ where: { id: lessonId }, select: { sourceLocale: true } });
  const state = memoryState(attempt);
  const cards = await loadCards(db, lessonId, orderOf(attempt));
  const cardsById = new Map(cards.map((card) => [card.id, card]));

  if (attempt.gameStatus !== "ACTIVE") {
    return endedMemoryState(attempt, state, cards, lesson.sourceLocale, locale);
  }

  if (isExpired(attempt)) {
    await db.attempt.update({ where: { id: attempt.id }, data: { gameStatus: "ENDED", completedAt: new Date() } });
    return { status: "EXPIRED" as const, attemptId: attempt.id };
  }

  if (state.tiles.some((tile) => !cardsById.has(tile.cardId))) {
    const ended = await endMemory(attempt, state, cards, lesson.sourceLocale, locale, db, "ENDED", "content_changed");
    return ended;
  }

  const { text, fallback } = tileTextMap(cards, state, locale, lesson.sourceLocale);
  const publicState = toPublicMemoryState(state, text);
  return {
    kind: "MEMORY_MATCH" as const,
    status: "ACTIVE" as const,
    attemptId: attempt.id,
    ...publicState,
    elapsedMs: Date.now() - attempt.startedAt.getTime(),
    fallback,
  };
}

async function endMemory(
  attempt: GameAttempt,
  state: MemoryState,
  cards: CardWithTranslations[],
  lessonLocale: string,
  locale: "el" | "en",
  db: PrismaClient,
  status: "COMPLETED" | "ENDED",
  reason?: "completed" | "content_changed",
) {
  const completedAt = new Date();
  const pairs = state.tiles.length / 2;
  const matched = state.matchedTileIds.length / 2;
  const updated = await db.attempt.update({
    where: { id: attempt.id },
    data: {
      gameStatus: status,
      completedAt,
      score: matched,
      maxScore: pairs,
      percentage: percentageOf(matched, pairs),
      passed: status === "COMPLETED",
      durationMs: completedAt.getTime() - attempt.startedAt.getTime(),
      lastActivityAt: completedAt,
    },
  });
  return endedMemoryState(updated, state, cards, lessonLocale, locale, reason);
}

async function endedMemoryState(
  attempt: GameAttempt,
  state: MemoryState,
  cards: CardWithTranslations[],
  lessonLocale: string,
  locale: "el" | "en",
  reason?: "completed" | "content_changed",
) {
  const { text, fallback } = tileTextMap(cards, state, locale, lessonLocale);
  const publicState = toPublicMemoryState(state, text);
  return {
    kind: "MEMORY_MATCH" as const,
    status: attempt.gameStatus === "COMPLETED" ? ("COMPLETED" as const) : ("ENDED" as const),
    attemptId: attempt.id,
    ...publicState,
    elapsedMs: (attempt.completedAt ?? new Date()).getTime() - attempt.startedAt.getTime(),
    percentage: attempt.percentage,
    passed: attempt.passed,
    practice: true as const,
    reason,
    fallback,
  };
}

export async function flipMemory(input: {
  attemptId: string;
  lessonId: string;
  normalizedStudentName: string;
  tileIds: [string, string];
  turnId: string;
  locale: "el" | "en";
  db: PrismaClient;
}) {
  const attempt = await loadGameAttempt(input.attemptId, input.normalizedStudentName, input.lessonId, input.db);
  if (kindOf(attempt) !== "MEMORY_MATCH") throw new AppError("invalid_action", "This is not a Memory Match", 409);
  const state = memoryState(attempt);
  if (attempt.gameStatus !== "ACTIVE") {
    if (state.lastTurnId === input.turnId) {
      return {
        result: { repeated: true as const, match: false as const, moves: state.moves, completed: true },
        state: await getMemoryState(attempt.id, input.normalizedStudentName, input.lessonId, input.locale, input.db),
      };
    }
    throw new AppError("game_ended", "This board has ended", 409);
  }

  if (isExpired(attempt)) {
    await input.db.attempt.update({ where: { id: attempt.id }, data: { gameStatus: "ENDED", completedAt: new Date() } });
    return {
      result: { expired: true as const },
      state: { status: "EXPIRED" as const, attemptId: attempt.id },
    };
  }

  if (state.lastTurnId === input.turnId) {
    return {
      result: { repeated: true as const, match: false as const, moves: state.moves, completed: false },
      state: await getMemoryState(attempt.id, input.normalizedStudentName, input.lessonId, input.locale, input.db),
    };
  }

  const [firstId, secondId] = input.tileIds;
  if (!firstId || !secondId || firstId === secondId) {
    throw new AppError("invalid_turn", "Choose two different tiles", 422);
  }
  const first = state.tiles.find((tile) => tile.id === firstId);
  const second = state.tiles.find((tile) => tile.id === secondId);
  if (!first || !second) throw new AppError("invalid_turn", "Those tiles are not on this board", 422);
  const matched = new Set(state.matchedTileIds);
  if (matched.has(first.id) || matched.has(second.id)) {
    throw new AppError("invalid_turn", "Those tiles are already matched", 422);
  }

  const isMatch = first.cardId === second.cardId;
  const matchedTileIds = isMatch ? [...state.matchedTileIds, first.id, second.id] : state.matchedTileIds;
  const nextState: MemoryState = {
    ...state,
    matchedTileIds,
    moves: state.moves + 1,
    lastTurnId: input.turnId,
  };
  const completed = matchedTileIds.length === state.tiles.length;
  const now = new Date();

  await input.db.attempt.update({
    where: { id: attempt.id },
    data: {
      state: nextState,
      score: matchedTileIds.length / 2,
      maxScore: state.tiles.length / 2,
      percentage: percentageOf(matchedTileIds.length / 2, state.tiles.length / 2),
      lastActivityAt: now,
      ...(completed
        ? {
            gameStatus: "COMPLETED",
            completedAt: now,
            passed: true,
            durationMs: now.getTime() - attempt.startedAt.getTime(),
          }
        : {}),
    },
  });

  return {
    result: {
      match: isMatch,
      matchedTileIds: isMatch ? [first.id, second.id] : [],
      moves: nextState.moves,
      completed,
    },
    state: await getMemoryState(attempt.id, input.normalizedStudentName, input.lessonId, input.locale, input.db),
  };
}

import type { PrismaClient } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { pickTranslation } from "../lesson-data";
import { parseGameState, type SpeedState } from "./state";
import {
  buildReview,
  isExpired,
  kindOf,
  loadActiveAttempt,
  loadGameAttempt,
  loadQuestionsByIds,
  orderOf,
  percentageOf,
  questionAt,
  SPEED_BASE_POINTS,
  SPEED_MAX_BONUS,
  SPEED_QUESTION_LIMIT_MS,
  translationOptions,
  type GameAttempt,
  type QuestionWithTranslations,
} from "./shared";

const MAX_SCORE_PER_QUESTION = SPEED_BASE_POINTS + SPEED_MAX_BONUS;

function speedState(attempt: GameAttempt): SpeedState {
  const state = parseGameState("SPEED_ROUND", attempt.state);
  if (!state || !("deadlineAt" in state)) throw new AppError("invalid_state", "The Speed Round state is invalid", 500);
  return state;
}

export async function startSpeed(input: {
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
      questions: { where: { mode: "GAME" }, orderBy: { position: "asc" }, include: { translations: true } },
    },
  });
  if (!lesson) throw new AppError("not_found", "Lesson not found", 404);
  if (lesson.status !== "READY") throw new AppError("not_ready", "Lesson is not ready", 409);
  if (lesson.questions.length === 0) throw new AppError("no_game", "No game questions are available", 409);

  const active = await loadActiveAttempt(input.lessonId, input.normalizedStudentName, "SPEED_ROUND", input.db);
  if (active) {
    if (!isExpired(active)) {
      return getSpeedState(active.id, input.normalizedStudentName, input.lessonId, input.locale, input.db);
    }
    await input.db.attempt.update({
      where: { id: active.id },
      data: { gameStatus: "ENDED", completedAt: new Date() },
    });
  }

  const now = new Date();
  const order = lesson.questions.map((question) => question.id);
  const attempt = await input.db.attempt.create({
    data: {
      lessonId: input.lessonId,
      studentAccountId: input.studentAccountId ?? null,
      studentName: input.studentName,
      normalizedStudentName: input.normalizedStudentName,
      studentSchool: input.studentSchool,
      mode: "GAME",
      gameKind: "SPEED_ROUND",
      locale: input.locale,
      score: 0,
      maxScore: order.length * MAX_SCORE_PER_QUESTION,
      percentage: 0,
      passed: false,
      durationMs: 0,
      gameStatus: "ACTIVE",
      questionOrder: order,
      currentIndex: 0,
      state: {
        questionStartedAt: now.toISOString(),
        deadlineAt: new Date(now.getTime() + SPEED_QUESTION_LIMIT_MS).toISOString(),
      },
      lastActivityAt: now,
    },
  });
  return getSpeedState(attempt.id, input.normalizedStudentName, input.lessonId, input.locale, input.db);
}

export async function getSpeedState(
  attemptId: string,
  normalizedStudentName: string,
  lessonId: string,
  locale: "el" | "en",
  db: PrismaClient,
) {
  const attempt = await loadGameAttempt(attemptId, normalizedStudentName, lessonId, db);
  if (kindOf(attempt) !== "SPEED_ROUND") throw new AppError("invalid_action", "This is not a Speed Round", 409);
  const lesson = await db.lesson.findUniqueOrThrow({ where: { id: lessonId }, select: { sourceLocale: true } });
  const questions = await loadQuestionsByIds(db, lessonId, orderOf(attempt));
  const maxScore = attempt.maxScore || questions.length * MAX_SCORE_PER_QUESTION;

  if (attempt.gameStatus !== "ACTIVE") {
    return endedSpeedState(attempt, questions, lesson.sourceLocale, locale, db, maxScore);
  }

  if (isExpired(attempt)) {
    await db.attempt.update({ where: { id: attempt.id }, data: { gameStatus: "ENDED", completedAt: new Date() } });
    return { status: "EXPIRED" as const, attemptId: attempt.id };
  }

  const state = speedState(attempt);
  const now = Date.now();
  if (now >= new Date(state.deadlineAt).getTime()) {
    return endSpeed(attempt, questions, lesson.sourceLocale, locale, db, "ENDED", "timeout");
  }

  const question = questions[attempt.currentIndex];
  if (!question) {
    const completed = await endSpeed(attempt, questions, lesson.sourceLocale, locale, db, "COMPLETED", "completed");
    return completed;
  }

  return {
    kind: "SPEED_ROUND" as const,
    status: "ACTIVE" as const,
    attemptId: attempt.id,
    score: attempt.score,
    maxScore,
    level: attempt.currentIndex,
    total: questions.length,
    remainingMs: Math.max(0, new Date(state.deadlineAt).getTime() - now),
    question: questionAt(questions, attempt.currentIndex, locale, lesson.sourceLocale),
  };
}

async function endSpeed(
  attempt: GameAttempt,
  questions: QuestionWithTranslations[],
  lessonLocale: string,
  locale: "el" | "en",
  db: PrismaClient,
  status: "COMPLETED" | "ENDED",
  reason: "completed" | "timeout",
) {
  const completedAt = new Date();
  const maxScore = attempt.maxScore || questions.length * MAX_SCORE_PER_QUESTION;
  const updated = await db.attempt.update({
    where: { id: attempt.id },
    data: {
      gameStatus: status,
      completedAt,
      percentage: percentageOf(attempt.score, maxScore),
      passed: status === "COMPLETED",
      durationMs: completedAt.getTime() - attempt.startedAt.getTime(),
      lastActivityAt: completedAt,
    },
  });
  return endedSpeedState(updated, questions, lessonLocale, locale, db, maxScore, reason);
}

async function endedSpeedState(
  attempt: GameAttempt,
  questions: QuestionWithTranslations[],
  lessonLocale: string,
  locale: "el" | "en",
  db: PrismaClient,
  maxScore: number,
  reason?: "completed" | "timeout",
) {
  return {
    kind: "SPEED_ROUND" as const,
    status: attempt.gameStatus === "COMPLETED" ? ("COMPLETED" as const) : ("ENDED" as const),
    attemptId: attempt.id,
    score: attempt.score,
    maxScore,
    total: questions.length,
    percentage: attempt.percentage,
    passed: attempt.passed,
    reason,
    review: await buildReview(attempt, questions, lessonLocale, locale, db),
  };
}

export async function answerSpeed(input: {
  attemptId: string;
  lessonId: string;
  normalizedStudentName: string;
  questionId: string;
  optionId: string;
  locale: "el" | "en";
  db: PrismaClient;
}) {
  const attempt = await loadGameAttempt(input.attemptId, input.normalizedStudentName, input.lessonId, input.db);
  if (kindOf(attempt) !== "SPEED_ROUND") throw new AppError("invalid_action", "This is not a Speed Round", 409);
  if (attempt.gameStatus !== "ACTIVE") throw new AppError("game_ended", "This round has ended", 409);

  if (isExpired(attempt)) {
    await input.db.attempt.update({ where: { id: attempt.id }, data: { gameStatus: "ENDED", completedAt: new Date() } });
    return {
      result: { timedOut: true as const },
      state: { status: "EXPIRED" as const, attemptId: attempt.id },
    };
  }

  const questions = await loadQuestionsByIds(input.db, input.lessonId, orderOf(attempt));
  const expected = questions[attempt.currentIndex];
  if (!expected || expected.id !== input.questionId) {
    throw new AppError("invalid_question", "That is not the current question", 422);
  }

  const lesson = await input.db.lesson.findUniqueOrThrow({
    where: { id: input.lessonId },
    select: { sourceLocale: true },
  });
  const state = speedState(attempt);
  const now = Date.now();
  const deadline = new Date(state.deadlineAt).getTime();
  if (now >= deadline) {
    const ended = await endSpeed(attempt, questions, lesson.sourceLocale, input.locale, input.db, "ENDED", "timeout");
    return { result: { timedOut: true as const }, state: ended };
  }

  const options = translationOptions(expected, input.locale, lesson.sourceLocale);
  if (!options.some((option) => option.id === input.optionId)) {
    throw new AppError("invalid_answer", "Unknown option", 422);
  }

  const isCorrect = input.optionId === expected.correctOptionId;
  const remainingMs = Math.max(0, deadline - now);
  const speedBonus = Math.round((SPEED_MAX_BONUS * remainingMs) / SPEED_QUESTION_LIMIT_MS);
  const points = isCorrect ? SPEED_BASE_POINTS + speedBonus : 0;
  const nextIndex = attempt.currentIndex + 1;
  const completed = nextIndex >= questions.length;
  const score = attempt.score + points;
  const maxScore = attempt.maxScore || questions.length * MAX_SCORE_PER_QUESTION;
  const nextState = {
    questionStartedAt: new Date(now).toISOString(),
    deadlineAt: new Date(now + SPEED_QUESTION_LIMIT_MS).toISOString(),
  };

  try {
    await input.db.$transaction([
      input.db.attemptAnswer.create({
        data: {
          attemptId: attempt.id,
          questionId: expected.id,
          selectedOptionId: input.optionId,
          isCorrect,
        },
      }),
      input.db.attempt.update({
        where: { id: attempt.id },
        data: {
          score,
          currentIndex: nextIndex,
          reachedLevel: nextIndex,
          percentage: percentageOf(score, maxScore),
          lastActivityAt: new Date(now),
          ...(completed
            ? {
                gameStatus: "COMPLETED",
                completedAt: new Date(now),
                passed: true,
                durationMs: now - attempt.startedAt.getTime(),
              }
            : {
                state: nextState,
              }),
        },
      }),
    ]);
  } catch (error) {
    if (error instanceof Error && "code" in error && (error as { code: string }).code === "P2002") {
      throw new AppError("already_answered", "This question was already answered", 409);
    }
    throw error;
  }

  const explanation = pickTranslation(expected.translations, input.locale, lesson.sourceLocale).translation?.explanation ?? "";
  return {
    result: {
      isCorrect,
      selectedOptionId: input.optionId,
      correctOptionId: expected.correctOptionId,
      explanation,
      sourcePage: expected.sourcePage,
      points,
      speedBonus,
      timedOut: false as const,
    },
    state: await getSpeedState(attempt.id, input.normalizedStudentName, input.lessonId, input.locale, input.db),
  };
}

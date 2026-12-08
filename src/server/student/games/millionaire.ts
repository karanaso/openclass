import type { PrismaClient } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { pickTranslation } from "../lesson-data";
import {
  buildReview,
  getAttemptLifelines,
  isExpired,
  kindOf,
  loadActiveAttempt,
  loadGameAttempt,
  loadQuestionsByIds,
  questionAt,
  translationOptions,
  type GameAttempt,
  type QuestionWithTranslations,
} from "./shared";

export type Lifelines = { fiftyFifty: boolean; askAudience: boolean };

export async function startMillionaire(input: {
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

  const active = await loadActiveAttempt(input.lessonId, input.normalizedStudentName, "MILLIONAIRE", input.db);
  if (active) {
    if (!isExpired(active)) {
      return getMillionaireState(active.id, input.normalizedStudentName, input.lessonId, input.locale, input.db);
    }
    await input.db.attempt.update({
      where: { id: active.id },
      data: { gameStatus: "ENDED", completedAt: new Date() },
    });
  }

  const order = lesson.questions.map((question) => question.id);
  const attempt = await input.db.attempt.create({
    data: {
      lessonId: input.lessonId,
      studentAccountId: input.studentAccountId ?? null,
      studentName: input.studentName,
      normalizedStudentName: input.normalizedStudentName,
      studentSchool: input.studentSchool,
      mode: "GAME",
      gameKind: "MILLIONAIRE",
      locale: input.locale,
      score: 0,
      maxScore: order.length,
      percentage: 0,
      passed: false,
      durationMs: 0,
      gameStatus: "ACTIVE",
      questionOrder: order,
      currentIndex: 0,
      lifelines: { fiftyFifty: false, askAudience: false },
      lastActivityAt: new Date(),
    },
  });
  return getMillionaireState(attempt.id, input.normalizedStudentName, input.lessonId, input.locale, input.db);
}

export async function getMillionaireState(
  attemptId: string,
  normalizedStudentName: string,
  lessonId: string,
  locale: "el" | "en",
  db: PrismaClient,
) {
  const attempt = await loadGameAttempt(attemptId, normalizedStudentName, lessonId, db);
  if (kindOf(attempt) !== "MILLIONAIRE") throw new AppError("invalid_action", "This is not a Millionaire game", 409);
  const lesson = await db.lesson.findUniqueOrThrow({ where: { id: lessonId }, select: { sourceLocale: true } });
  const questions = await loadQuestionsByIds(db, lessonId, orderOfAttempt(attempt));
  const lifelines = getAttemptLifelines(attempt);

  if (attempt.gameStatus !== "ACTIVE") {
    return endedState(attempt, questions, lesson.sourceLocale, locale, lifelines, db);
  }

  if (isExpired(attempt)) {
    await db.attempt.update({ where: { id: attempt.id }, data: { gameStatus: "ENDED", completedAt: new Date() } });
    return { status: "EXPIRED" as const, attemptId: attempt.id };
  }

  const question = questions[attempt.currentIndex];
  if (!question) {
    await db.attempt.update({
      where: { id: attempt.id },
      data: { gameStatus: "COMPLETED", completedAt: new Date(), percentage: 100, passed: true },
    });
    return endedState({ ...attempt, gameStatus: "COMPLETED" }, questions, lesson.sourceLocale, locale, lifelines, db);
  }

  return {
    kind: "MILLIONAIRE" as const,
    status: "ACTIVE" as const,
    attemptId: attempt.id,
    score: attempt.score,
    level: attempt.currentIndex,
    total: questions.length,
    lifelines,
    question: questionAt(questions, attempt.currentIndex, locale, lesson.sourceLocale),
  };
}

async function endedState(
  attempt: GameAttempt,
  questions: QuestionWithTranslations[],
  lessonLocale: string,
  locale: string,
  lifelines: Lifelines,
  db: PrismaClient,
) {
  return {
    kind: "MILLIONAIRE" as const,
    status: attempt.gameStatus === "COMPLETED" ? ("COMPLETED" as const) : ("ENDED" as const),
    attemptId: attempt.id,
    score: attempt.score,
    total: questions.length,
    percentage: attempt.percentage,
    passed: attempt.passed,
    lifelines,
    review: await buildReview(attempt, questions, lessonLocale, locale, db),
  };
}

export async function answerMillionaire(input: {
  attemptId: string;
  lessonId: string;
  normalizedStudentName: string;
  questionId: string;
  optionId: string;
  locale: "el" | "en";
  db: PrismaClient;
}) {
  const attempt = await loadGameAttempt(input.attemptId, input.normalizedStudentName, input.lessonId, input.db);
  if (kindOf(attempt) !== "MILLIONAIRE") throw new AppError("invalid_action", "This is not a Millionaire game", 409);
  if (attempt.gameStatus !== "ACTIVE") throw new AppError("game_ended", "This game has ended", 409);
  const questions = await loadQuestionsByIds(input.db, input.lessonId, orderOfAttempt(attempt));
  const expected = questions[attempt.currentIndex];
  if (!expected || expected.id !== input.questionId) {
    throw new AppError("invalid_question", "That is not the current question", 422);
  }

  const lesson = await input.db.lesson.findUniqueOrThrow({
    where: { id: input.lessonId },
    select: { sourceLocale: true, passThreshold: true },
  });
  const translation = pickTranslation(expected.translations, input.locale, lesson.sourceLocale).translation;
  const options = translationOptions(expected, input.locale, lesson.sourceLocale);
  if (!options.some((option) => option.id === input.optionId)) {
    throw new AppError("invalid_answer", "Unknown option", 422);
  }

  const isCorrect = input.optionId === expected.correctOptionId;
  const nextIndex = attempt.currentIndex + 1;
  const completed = isCorrect && nextIndex >= questions.length;
  const score = attempt.score + (isCorrect ? 1 : 0);
  const now = new Date();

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
          currentIndex: isCorrect ? nextIndex : attempt.currentIndex,
          reachedLevel: score,
          lastActivityAt: now,
          ...(isCorrect && !completed
            ? {}
            : {
                gameStatus: completed ? "COMPLETED" : "ENDED",
                completedAt: now,
                percentage: Math.round((score / questions.length) * 100),
                passed: completed,
                durationMs: now.getTime() - attempt.startedAt.getTime(),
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

  return {
    result: {
      isCorrect,
      selectedOptionId: input.optionId,
      correctOptionId: expected.correctOptionId,
      explanation: translation?.explanation ?? "",
      sourcePage: expected.sourcePage,
    },
    state: await getMillionaireState(attempt.id, input.normalizedStudentName, input.lessonId, input.locale, input.db),
  };
}

export function audienceDistribution(optionIds: string[], correctOptionId: string, seed: number): Record<string, number> {
  const correctShare = 50 + (seed % 21);
  const remaining = 100 - correctShare;
  const wrong = optionIds.filter((id) => id !== correctOptionId);
  const distribution: Record<string, number> = { [correctOptionId]: correctShare };
  if (wrong.length === 0) return { [correctOptionId]: 100 };
  let assigned = 0;
  wrong.forEach((id, index) => {
    const share =
      index === wrong.length - 1 ? remaining - assigned : Math.floor(remaining / wrong.length) + ((seed + index) % 5) - 2;
    const safeShare = Math.max(0, share);
    distribution[id] = safeShare;
    assigned += safeShare;
  });
  return distribution;
}

export async function consumeMillionaireLifeline(input: {
  attemptId: string;
  lessonId: string;
  normalizedStudentName: string;
  lifeline: "fiftyFifty" | "askAudience";
  locale: "el" | "en";
  db: PrismaClient;
}) {
  const attempt = await loadGameAttempt(input.attemptId, input.normalizedStudentName, input.lessonId, input.db);
  if (kindOf(attempt) !== "MILLIONAIRE") throw new AppError("invalid_action", "Lifelines are only available in Millionaire", 409);
  if (attempt.gameStatus !== "ACTIVE") throw new AppError("game_ended", "This game has ended", 409);
  const lifelines = getAttemptLifelines(attempt);
  if (lifelines[input.lifeline]) throw new AppError("lifeline_used", "That lifeline was already used", 409);

  const questions = await loadQuestionsByIds(input.db, input.lessonId, orderOfAttempt(attempt));
  const current = questions[attempt.currentIndex];
  if (!current) throw new AppError("no_question", "No active question", 409);
  const lesson = await input.db.lesson.findUniqueOrThrow({ where: { id: input.lessonId }, select: { sourceLocale: true } });
  const options = translationOptions(current, input.locale, lesson.sourceLocale);
  const optionIds = options.map((option) => option.id);

  const updated = { ...lifelines, [input.lifeline]: true };
  await input.db.attempt.update({
    where: { id: attempt.id },
    data: { lifelines: updated, lastActivityAt: new Date() },
  });

  if (input.lifeline === "fiftyFifty") {
    const wrong = optionIds.filter((id) => id !== current.correctOptionId).slice(0, 2);
    return { lifelines: updated, removedOptionIds: wrong };
  }

  const seed = attempt.id.split("").reduce((sum, char) => sum + char.charCodeAt(0), attempt.currentIndex);
  return { lifelines: updated, distribution: audienceDistribution(optionIds, current.correctOptionId, seed) };
}

function orderOfAttempt(attempt: GameAttempt): string[] {
  return Array.isArray(attempt.questionOrder) ? (attempt.questionOrder as string[]) : [];
}

export { loadGameAttempt, pickTranslation };
export type { GameAttempt, QuestionWithTranslations };

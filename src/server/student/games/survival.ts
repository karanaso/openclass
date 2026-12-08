import type { PrismaClient } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { pickTranslation } from "../lesson-data";
import { parseGameState, type SurvivalState } from "./state";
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
  shuffle,
  translationOptions,
  type GameAttempt,
  type QuestionWithTranslations,
} from "./shared";

const STARTING_LIVES = 3;

function survivalState(attempt: GameAttempt): SurvivalState {
  const state = parseGameState("SURVIVAL", attempt.state);
  if (!state || !("lives" in state)) throw new AppError("invalid_state", "The Survival state is invalid", 500);
  return state;
}

export async function startSurvival(input: {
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

  const active = await loadActiveAttempt(input.lessonId, input.normalizedStudentName, "SURVIVAL", input.db);
  if (active) {
    if (!isExpired(active)) {
      return getSurvivalState(active.id, input.normalizedStudentName, input.lessonId, input.locale, input.db);
    }
    await input.db.attempt.update({
      where: { id: active.id },
      data: { gameStatus: "ENDED", completedAt: new Date() },
    });
  }

  const order = shuffle(lesson.questions.map((question) => question.id));
  const attempt = await input.db.attempt.create({
    data: {
      lessonId: input.lessonId,
      studentAccountId: input.studentAccountId ?? null,
      studentName: input.studentName,
      normalizedStudentName: input.normalizedStudentName,
      studentSchool: input.studentSchool,
      mode: "GAME",
      gameKind: "SURVIVAL",
      locale: input.locale,
      score: 0,
      maxScore: order.length,
      percentage: 0,
      passed: false,
      durationMs: 0,
      gameStatus: "ACTIVE",
      questionOrder: order,
      currentIndex: 0,
      state: { lives: STARTING_LIVES, streak: 0, bestStreak: 0 },
      lastActivityAt: new Date(),
    },
  });
  return getSurvivalState(attempt.id, input.normalizedStudentName, input.lessonId, input.locale, input.db);
}

export async function getSurvivalState(
  attemptId: string,
  normalizedStudentName: string,
  lessonId: string,
  locale: "el" | "en",
  db: PrismaClient,
) {
  const attempt = await loadGameAttempt(attemptId, normalizedStudentName, lessonId, db);
  if (kindOf(attempt) !== "SURVIVAL") throw new AppError("invalid_action", "This is not a Survival run", 409);
  const lesson = await db.lesson.findUniqueOrThrow({ where: { id: lessonId }, select: { sourceLocale: true } });
  const questions = await loadQuestionsByIds(db, lessonId, orderOf(attempt));
  const state = survivalState(attempt);

  if (attempt.gameStatus !== "ACTIVE") {
    return endedSurvivalState(attempt, questions, lesson.sourceLocale, locale, state, db);
  }

  if (isExpired(attempt)) {
    await db.attempt.update({ where: { id: attempt.id }, data: { gameStatus: "ENDED", completedAt: new Date() } });
    return { status: "EXPIRED" as const, attemptId: attempt.id };
  }

  const question = questions[attempt.currentIndex];
  if (!question) {
    return endSurvival(attempt, questions, lesson.sourceLocale, locale, state, db);
  }

  return {
    kind: "SURVIVAL" as const,
    status: "ACTIVE" as const,
    attemptId: attempt.id,
    score: attempt.score,
    maxScore: questions.length,
    level: attempt.currentIndex,
    total: questions.length,
    lives: state.lives,
    streak: state.streak,
    bestStreak: state.bestStreak,
    question: questionAt(questions, attempt.currentIndex, locale, lesson.sourceLocale),
  };
}

async function endSurvival(
  attempt: GameAttempt,
  questions: QuestionWithTranslations[],
  lessonLocale: string,
  locale: "el" | "en",
  state: SurvivalState,
  db: PrismaClient,
  status: "COMPLETED" | "ENDED" = "COMPLETED",
) {
  const completedAt = new Date();
  const updated = await db.attempt.update({
    where: { id: attempt.id },
    data: {
      gameStatus: status,
      completedAt,
      percentage: percentageOf(attempt.score, questions.length),
      passed: status === "COMPLETED",
      durationMs: completedAt.getTime() - attempt.startedAt.getTime(),
      lastActivityAt: completedAt,
    },
  });
  return endedSurvivalState(updated, questions, lessonLocale, locale, state, db);
}

async function endedSurvivalState(
  attempt: GameAttempt,
  questions: QuestionWithTranslations[],
  lessonLocale: string,
  locale: "el" | "en",
  state: SurvivalState,
  db: PrismaClient,
) {
  return {
    kind: "SURVIVAL" as const,
    status: attempt.gameStatus === "COMPLETED" ? ("COMPLETED" as const) : ("ENDED" as const),
    attemptId: attempt.id,
    score: attempt.score,
    maxScore: questions.length,
    total: questions.length,
    percentage: attempt.percentage,
    passed: attempt.passed,
    lives: state.lives,
    streak: state.streak,
    bestStreak: state.bestStreak,
    review: await buildReview(attempt, questions, lessonLocale, locale, db),
  };
}

export async function answerSurvival(input: {
  attemptId: string;
  lessonId: string;
  normalizedStudentName: string;
  questionId: string;
  optionId: string;
  locale: "el" | "en";
  db: PrismaClient;
}) {
  const attempt = await loadGameAttempt(input.attemptId, input.normalizedStudentName, input.lessonId, input.db);
  if (kindOf(attempt) !== "SURVIVAL") throw new AppError("invalid_action", "This is not a Survival run", 409);
  if (attempt.gameStatus !== "ACTIVE") throw new AppError("game_ended", "This run has ended", 409);

  if (isExpired(attempt)) {
    await input.db.attempt.update({ where: { id: attempt.id }, data: { gameStatus: "ENDED", completedAt: new Date() } });
    return {
      result: { expired: true as const },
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
  const options = translationOptions(expected, input.locale, lesson.sourceLocale);
  if (!options.some((option) => option.id === input.optionId)) {
    throw new AppError("invalid_answer", "Unknown option", 422);
  }

  const current = survivalState(attempt);
  const isCorrect = input.optionId === expected.correctOptionId;
  const score = attempt.score + (isCorrect ? 1 : 0);
  const streak = isCorrect ? current.streak + 1 : 0;
  const bestStreak = Math.max(current.bestStreak, streak);
  const lives = isCorrect ? current.lives : current.lives - 1;
  const nextIndex = attempt.currentIndex + 1;
  const exhausted = nextIndex >= questions.length;
  const outOfLives = lives <= 0;
  const status = outOfLives ? "ENDED" : exhausted ? "COMPLETED" : "ACTIVE";
  const nextState = { lives: Math.max(0, lives), streak, bestStreak };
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
          currentIndex: nextIndex,
          reachedLevel: score,
          percentage: percentageOf(score, questions.length),
          state: nextState,
          lastActivityAt: now,
          ...(status === "ACTIVE"
            ? {}
            : {
                gameStatus: status,
                completedAt: now,
                passed: status === "COMPLETED",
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

  const translation = pickTranslation(expected.translations, input.locale, lesson.sourceLocale).translation;
  return {
    result: {
      isCorrect,
      selectedOptionId: input.optionId,
      correctOptionId: expected.correctOptionId,
      explanation: translation?.explanation ?? "",
      sourcePage: expected.sourcePage,
      lives: nextState.lives,
      streak: nextState.streak,
      bestStreak: nextState.bestStreak,
    },
    state: await getSurvivalState(attempt.id, input.normalizedStudentName, input.lessonId, input.locale, input.db),
  };
}

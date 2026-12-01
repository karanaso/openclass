import type { Attempt, Prisma, PrismaClient } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { pickTranslation, toStudentQuestion, type StudentQuestion } from "../lesson-data";

export const GAME_TTL_MS = 4 * 60 * 60 * 1000;
export const SPEED_QUESTION_LIMIT_MS = 15_000;
export const SPEED_BASE_POINTS = 100;
export const SPEED_MAX_BONUS = 100;

export type GameAttempt = Attempt;
export type AttemptLifelines = { fiftyFifty: boolean; askAudience: boolean };
export type QuestionWithTranslations = Prisma.QuestionGetPayload<{ include: { translations: true } }>;
export type ReviewItem = {
  questionId: string;
  prompt: string;
  options: Array<{ id: string; text: string }>;
  selectedOptionId: string | null;
  correctOptionId: string;
  isCorrect: boolean;
  answered: boolean;
  explanation: string;
  sourcePage: number;
};

export function kindOf(attempt: GameAttempt) {
  return attempt.gameKind ?? "MILLIONAIRE";
}

export function getAttemptLifelines(attempt: GameAttempt): AttemptLifelines {
  const value = attempt.lifelines as Partial<AttemptLifelines> | null;
  return { fiftyFifty: Boolean(value?.fiftyFifty), askAudience: Boolean(value?.askAudience) };
}

export function orderOf(attempt: GameAttempt): string[] {
  return Array.isArray(attempt.questionOrder) ? (attempt.questionOrder as string[]) : [];
}

export function percentageOf(score: number, maxScore: number): number {
  return maxScore <= 0 ? 0 : Math.round((score / maxScore) * 100);
}

export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

export async function loadGameAttempt(
  attemptId: string,
  normalizedStudentName: string,
  lessonId: string,
  db: PrismaClient,
): Promise<GameAttempt> {
  const attempt = await db.attempt.findUnique({ where: { id: attemptId } });
  if (!attempt || attempt.lessonId !== lessonId || attempt.normalizedStudentName !== normalizedStudentName || attempt.mode !== "GAME") {
    throw new AppError("not_found", "Game session not found", 404);
  }
  return attempt;
}

export async function loadActiveAttempt(
  lessonId: string,
  normalizedStudentName: string,
  kind: "MILLIONAIRE" | "SPEED_ROUND" | "SURVIVAL" | "MEMORY_MATCH",
  db: PrismaClient,
): Promise<GameAttempt | null> {
  return db.attempt.findFirst({
    where: {
      lessonId,
      normalizedStudentName,
      mode: "GAME",
      gameStatus: "ACTIVE",
      ...(kind === "MILLIONAIRE"
        ? { OR: [{ gameKind: "MILLIONAIRE" }, { gameKind: null }] }
        : { gameKind: kind }),
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function loadGameQuestions(db: PrismaClient, lessonId: string): Promise<QuestionWithTranslations[]> {
  return db.question.findMany({
    where: { lessonId, mode: "GAME" },
    orderBy: { position: "asc" },
    include: { translations: true },
  });
}

export async function loadQuestionsByIds(
  db: PrismaClient,
  lessonId: string,
  ids: string[],
): Promise<QuestionWithTranslations[]> {
  const questions = await db.question.findMany({
    where: { lessonId, id: { in: ids } },
    include: { translations: true },
  });
  const byId = new Map(questions.map((question) => [question.id, question]));
  return ids
    .map((id) => byId.get(id))
    .filter((question): question is QuestionWithTranslations => Boolean(question));
}

export function questionAt(
  questions: QuestionWithTranslations[],
  index: number,
  locale: string,
  lessonLocale: string,
): StudentQuestion | null {
  const question = questions[index];
  if (!question) return null;
  return toStudentQuestion(question, locale, lessonLocale)?.question ?? null;
}

export function translationOptions(
  question: QuestionWithTranslations,
  locale: string,
  lessonLocale: string,
): Array<{ id: string; text: string }> {
  const translation = pickTranslation(question.translations, locale, lessonLocale).translation;
  return Array.isArray(translation?.options) ? (translation.options as Array<{ id: string; text: string }>) : [];
}

export async function buildReview(
  attempt: GameAttempt,
  questions: QuestionWithTranslations[],
  lessonLocale: string,
  locale: string,
  db: PrismaClient,
): Promise<ReviewItem[]> {
  const answers = await db.attemptAnswer.findMany({ where: { attemptId: attempt.id } });
  return questions.map((question) => {
    const answer = answers.find((item) => item.questionId === question.id);
    const translation = pickTranslation(question.translations, locale, lessonLocale).translation;
    return {
      questionId: question.id,
      prompt: translation?.prompt ?? "",
      options: Array.isArray(translation?.options) ? (translation.options as Array<{ id: string; text: string }>) : [],
      selectedOptionId: answer?.selectedOptionId ?? null,
      correctOptionId: question.correctOptionId,
      isCorrect: answer?.isCorrect ?? false,
      answered: Boolean(answer),
      explanation: translation?.explanation ?? "",
      sourcePage: question.sourcePage,
    };
  });
}

export function expiredState(attempt: GameAttempt) {
  return { status: "EXPIRED" as const, attemptId: attempt.id };
}

export function isExpired(attempt: GameAttempt, now = Date.now()): boolean {
  return now - attempt.lastActivityAt.getTime() > GAME_TTL_MS;
}

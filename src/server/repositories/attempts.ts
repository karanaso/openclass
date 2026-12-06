import type { AttemptMode, PrismaClient } from "@prisma/client";
import { getPrisma } from "../db";
import { isPrismaError } from "../prisma-errors";

export type AttemptAnswerInput = {
  questionId: string;
  selectedOptionId: string;
  isCorrect: boolean;
};

export type CreateAttemptInput = {
  lessonId: string;
  studentName: string;
  normalizedStudentName: string;
  studentSchool: string;
  mode: AttemptMode;
  locale: string;
  score: number;
  maxScore: number;
  percentage: number;
  passed: boolean;
  durationMs: number;
  reachedLevel?: number;
  idempotencyKey?: string;
  answers: AttemptAnswerInput[];
  startedAt?: Date;
};

export async function listCompletedQuestionnairePercentages(
  lessonId: string,
  db?: PrismaClient,
): Promise<number[]> {
  db = db ?? (await getPrisma());
  const attempts = await db.attempt.findMany({
    where: { lessonId, mode: "QUESTIONNAIRE", completedAt: { not: null } },
    select: { percentage: true },
  });
  return attempts.map((attempt) => attempt.percentage);
}

export async function createAttempt(input: CreateAttemptInput, db?: PrismaClient) {
  db = db ?? (await getPrisma());
  try {
    return await db.$transaction(async (tx) => {
      const attempt = await tx.attempt.create({
        data: {
          lessonId: input.lessonId,
          studentName: input.studentName,
          normalizedStudentName: input.normalizedStudentName,
          studentSchool: input.studentSchool,
          mode: input.mode,
          locale: input.locale,
          score: input.score,
          maxScore: input.maxScore,
          percentage: input.percentage,
          passed: input.passed,
          durationMs: input.durationMs,
          reachedLevel: input.reachedLevel,
          idempotencyKey: input.idempotencyKey,
          startedAt: input.startedAt ?? new Date(),
          completedAt: new Date(),
          lastActivityAt: new Date(),
          answers: {
            create: input.answers.map((answer) => ({
              questionId: answer.questionId,
              selectedOptionId: answer.selectedOptionId,
              isCorrect: answer.isCorrect,
            })),
          },
        },
        include: { answers: true },
      });
      return attempt;
    });
  } catch (error) {
    if (isPrismaError(error, "P2002") && input.idempotencyKey) {
      const existing = await db.attempt.findFirst({
        where: { lessonId: input.lessonId, idempotencyKey: input.idempotencyKey },
        include: { answers: true },
      });
      if (existing) return existing;
    }
    throw error;
  }
}

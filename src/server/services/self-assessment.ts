import type { PrismaClient } from "@prisma/client";
import { AppError, NotFoundError, ValidationError } from "@/lib/errors";
import {
  parseSelfAssessmentRatings,
  selfAssessmentRatingsSchema,
  type SelfAssessmentRatings,
} from "@/lib/self-assessment";
import { getPrisma } from "@/server/db";

export type StoredSelfAssessment = {
  ratings: SelfAssessmentRatings;
  locale: string;
  submittedAt: string;
};

function toStored(row: {
  ratings: unknown;
  locale: string;
  createdAt: Date;
}): StoredSelfAssessment | null {
  const ratings = parseSelfAssessmentRatings(row.ratings);
  if (!ratings) return null;
  return {
    ratings,
    locale: row.locale,
    submittedAt: row.createdAt.toISOString(),
  };
}

export async function getSelfAssessmentForStudent(
  lessonId: string,
  attemptId: string,
  normalizedStudentName: string,
  db?: PrismaClient,
): Promise<StoredSelfAssessment | null> {
  db = db ?? (await getPrisma());
  const attempt = await db.attempt.findFirst({
    where: { id: attemptId, lessonId, normalizedStudentName, completedAt: { not: null } },
    select: { id: true },
  });
  if (!attempt) throw new NotFoundError("Attempt not found");

  const response = await db.selfAssessment.findUnique({ where: { attemptId: attempt.id } });
  if (!response) return null;

  const stored = toStored(response);
  if (!stored) throw new AppError("invalid_self_assessment", "Stored self-assessment is invalid", 500);
  return stored;
}

export async function submitSelfAssessment(input: {
  lessonId: string;
  attemptId: string;
  normalizedStudentName: string;
  locale: string;
  ratings: unknown;
  db?: PrismaClient;
}): Promise<StoredSelfAssessment> {
  const db = input.db ?? (await getPrisma());
  const parsed = selfAssessmentRatingsSchema.safeParse(input.ratings);
  if (!parsed.success) {
    throw new ValidationError("All ten ratings from 1 to 5 are required");
  }

  const attempt = await db.attempt.findFirst({
    where: {
      id: input.attemptId,
      lessonId: input.lessonId,
      normalizedStudentName: input.normalizedStudentName,
    },
    select: { id: true, mode: true, completedAt: true },
  });
  if (!attempt) throw new NotFoundError("Attempt not found");
  if (!attempt.completedAt || (attempt.mode !== "QUESTIONNAIRE" && attempt.mode !== "GAME")) {
    throw new ValidationError("Self-assessment is available only after a completed quiz or game");
  }

  const existing = await db.selfAssessment.findUnique({ where: { attemptId: attempt.id } });
  if (existing) {
    const stored = toStored(existing);
    if (!stored) throw new AppError("invalid_self_assessment", "Stored self-assessment is invalid", 500);
    return stored;
  }

  try {
    const created = await db.selfAssessment.create({
      data: {
        attemptId: attempt.id,
        lessonId: input.lessonId,
        locale: input.locale,
        ratings: parsed.data,
      },
    });
    const stored = toStored(created);
    if (!stored) throw new AppError("invalid_self_assessment", "Stored self-assessment is invalid", 500);
    return stored;
  } catch (error) {
    const code = error instanceof Error && "code" in error ? (error as { code: string }).code : null;
    if (code === "P2002") {
      const current = await db.selfAssessment.findUnique({ where: { attemptId: attempt.id } });
      const stored = current ? toStored(current) : null;
      if (stored) return stored;
    }
    throw error;
  }
}

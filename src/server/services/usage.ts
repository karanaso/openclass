import type { PrismaClient } from "@prisma/client";
import { getPrisma } from "@/server/db";
import { requireOwnedClass } from "@/server/repositories/ownership";

export type UsageSummary = {
  inputTokens: number;
  outputTokens: number;
  tokens: number;
  estimatedCostUsd: number;
};

export async function getLessonUsage(
  ownerId: string,
  lessonId: string,
  db?: PrismaClient,
): Promise<UsageSummary> {
  db = db ?? (await getPrisma());
  const jobs = await db.generationJob.findMany({
    where: { lessonId, lesson: { class: { ownerId } } },
    select: { inputTokens: true, outputTokens: true, estimatedCostUsd: true },
  });
  const inputTokens = jobs.reduce((sum, job) => sum + job.inputTokens, 0);
  const outputTokens = jobs.reduce((sum, job) => sum + job.outputTokens, 0);
  return {
    inputTokens,
    outputTokens,
    tokens: inputTokens + outputTokens,
    estimatedCostUsd: jobs.reduce((sum, job) => sum + job.estimatedCostUsd, 0),
  };
}

export async function getClassUsage(
  ownerId: string,
  classId: string,
  db?: PrismaClient,
) {
  db = db ?? (await getPrisma());
  await requireOwnedClass(ownerId, classId, db);
  const lessons = await db.lesson.findMany({
    where: { classId },
    select: {
      id: true,
      title: true,
      jobs: { select: { inputTokens: true, outputTokens: true, estimatedCostUsd: true } },
    },
  });

  const perLesson = lessons.map((lesson) => {
    const inputTokens = lesson.jobs.reduce((sum, job) => sum + job.inputTokens, 0);
    const outputTokens = lesson.jobs.reduce((sum, job) => sum + job.outputTokens, 0);
    return {
      lessonId: lesson.id,
      title: lesson.title,
      inputTokens,
      outputTokens,
      tokens: inputTokens + outputTokens,
      estimatedCostUsd: lesson.jobs.reduce((sum, job) => sum + job.estimatedCostUsd, 0),
    };
  });

  return {
    inputTokens: perLesson.reduce((sum, lesson) => sum + lesson.inputTokens, 0),
    outputTokens: perLesson.reduce((sum, lesson) => sum + lesson.outputTokens, 0),
    tokens: perLesson.reduce((sum, lesson) => sum + lesson.tokens, 0),
    estimatedCostUsd: perLesson.reduce((sum, lesson) => sum + lesson.estimatedCostUsd, 0),
    lessons: perLesson,
  };
}

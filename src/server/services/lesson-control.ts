import type { PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "@/server/db";
import { enqueueStage, removeJobsForLesson } from "@/server/queue";
import { getStorage, type LocalStorage } from "@/server/storage";
import { requireOwnedLesson } from "@/server/repositories/ownership";

export async function retryLesson(
  ownerId: string,
  lessonId: string,
  db: PrismaClient = defaultPrisma,
  queue: { enqueue: typeof enqueueStage; remove: typeof removeJobsForLesson } = {
    enqueue: enqueueStage,
    remove: removeJobsForLesson,
  },
) {
  const lesson = await requireOwnedLesson(ownerId, lessonId, db);

  const version = lesson.jobVersion + 1;
  const updated = await db.lesson.update({
    where: { id: lessonId },
    data: { status: "QUEUED", failureReason: null, jobVersion: version, readyAt: null },
  });
  await queue.enqueue({ lessonId, stage: "extract", version });
  return updated;
}

export async function cancelLesson(
  ownerId: string,
  lessonId: string,
  db: PrismaClient = defaultPrisma,
  storage: LocalStorage = getStorage(),
) {
  await requireOwnedLesson(ownerId, lessonId, db);
  const lesson = await db.lesson.findUniqueOrThrow({ where: { id: lessonId } });

  await removeJobsForLesson(lessonId, lesson.jobVersion);
  const updated = await db.lesson.update({
    where: { id: lessonId },
    data: { status: "CANCELLED", failureReason: null },
  });

  await storage.deletePrefix(`lessons/${lessonId}/pages`).catch(() => undefined);
  await storage.deletePrefix(`lessons/${lessonId}/audio`).catch(() => undefined);
  await storage.deletePrefix(`lessons/${lessonId}/video`).catch(() => undefined);
  await storage.deletePrefix(`lessons/${lessonId}/visual`).catch(() => undefined);
  await db.card.deleteMany({ where: { lessonId } });
  await db.question.deleteMany({ where: { lessonId } });

  return updated;
}

export async function deleteLesson(
  ownerId: string,
  lessonId: string,
  db: PrismaClient = defaultPrisma,
  storage: LocalStorage = getStorage(),
) {
  await requireOwnedLesson(ownerId, lessonId, db);
  await db.lesson.delete({ where: { id: lessonId } });
  await storage.deletePrefix(`lessons/${lessonId}`);
  return { ok: true };
}

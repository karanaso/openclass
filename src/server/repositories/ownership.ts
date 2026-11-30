import type { PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "@/server/db";
import { NotFoundError } from "@/lib/errors";

export async function requireOwnedClass(
  ownerId: string,
  classId: string,
  db: PrismaClient = defaultPrisma,
) {
  const classroom = await db.class.findFirst({ where: { id: classId, ownerId } });
  if (!classroom) throw new NotFoundError("Class not found");
  return classroom;
}

export async function requireOwnedLesson(
  ownerId: string,
  lessonId: string,
  db: PrismaClient = defaultPrisma,
) {
  const lesson = await db.lesson.findFirst({
    where: { id: lessonId, class: { ownerId } },
  });
  if (!lesson) throw new NotFoundError("Lesson not found");
  return lesson;
}

export async function requireOwnedAttempt(
  ownerId: string,
  attemptId: string,
  db: PrismaClient = defaultPrisma,
) {
  const attempt = await db.attempt.findFirst({
    where: { id: attemptId, lesson: { class: { ownerId } } },
  });
  if (!attempt) throw new NotFoundError("Attempt not found");
  return attempt;
}

export async function requireOwnedShareLink(
  ownerId: string,
  shareLinkId: string,
  db: PrismaClient = defaultPrisma,
) {
  const link = await db.shareLink.findFirst({
    where: {
      id: shareLinkId,
      OR: [{ class: { ownerId } }, { lesson: { class: { ownerId } } }],
    },
  });
  if (!link) throw new NotFoundError("Share link not found");
  return link;
}

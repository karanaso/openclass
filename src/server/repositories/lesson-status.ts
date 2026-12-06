import type { LessonStatus, Prisma, PrismaClient } from "@prisma/client";
import { getPrisma } from "../db";

export async function setLessonStatus(
  lessonId: string,
  status: LessonStatus,
  data: Prisma.LessonUpdateInput = {},
  db?: PrismaClient,
) {
  db = db ?? (await getPrisma());
  return db.lesson.update({
    where: { id: lessonId },
    data: {
      status,
      ...data,
      ...(status === "READY" ? { readyAt: new Date(), failureReason: null } : {}),
      ...(status === "FAILED" ? { readyAt: null } : {}),
    },
  });
}

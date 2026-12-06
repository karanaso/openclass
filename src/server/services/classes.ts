import { z } from "zod";
import type { PrismaClient } from "@prisma/client";
import { getPrisma } from "@/server/db";
import { getStorage, type LocalStorage } from "@/server/storage";
import { NotFoundError, ValidationError } from "@/lib/errors";
import { requireOwnedClass, requireOwnedLesson } from "@/server/repositories/ownership";

export const classInputSchema = z.object({
  name: z.string().trim().min(1, "Class name is required").max(120),
  description: z.string().trim().max(500).optional().nullable(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Color must be a hex value")
    .optional()
    .default("#2563eb"),
});

export const classUpdateSchema = classInputSchema.partial();

export const lessonTitleSchema = z
  .string()
  .trim()
  .min(1, "Lesson title is required")
  .max(200, "Lesson title must be 200 characters or fewer");

export const lessonTitleUpdateSchema = z.object({ title: lessonTitleSchema });

export async function listClasses(ownerId: string, db?: PrismaClient) {
  db = db ?? (await getPrisma());
  return db.class.findMany({
    where: { ownerId },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    include: { _count: { select: { lessons: true } } },
  });
}

export async function createClass(ownerId: string, input: unknown, db?: PrismaClient) {
  db = db ?? (await getPrisma());
  const parsed = classInputSchema.parse(input);
  const aggregate = await db.class.aggregate({
    where: { ownerId },
    _max: { position: true },
  });
  return db.class.create({
    data: {
      ownerId,
      name: parsed.name,
      description: parsed.description || null,
      color: parsed.color,
      position: (aggregate._max.position ?? -1) + 1,
    },
  });
}

export async function updateClass(
  ownerId: string,
  id: string,
  input: unknown,
  db?: PrismaClient,
) {
  db = db ?? (await getPrisma());
  const parsed = classUpdateSchema.parse(input);
  const existing = await requireOwnedClass(ownerId, id, db);
  return db.class.update({
    where: { id: existing.id },
    data: {
      ...(parsed.name !== undefined ? { name: parsed.name } : {}),
      ...(parsed.description !== undefined ? { description: parsed.description || null } : {}),
      ...(parsed.color !== undefined ? { color: parsed.color } : {}),
    },
  });
}

export async function reorderClasses(
  ownerId: string,
  ids: string[],
  db?: PrismaClient,
) {
  db = db ?? (await getPrisma());
  if (!Array.isArray(ids) || ids.length === 0 || new Set(ids).size !== ids.length) {
    throw new ValidationError("Order must contain unique class ids");
  }
  const classes = await db.class.findMany({ where: { ownerId }, select: { id: true } });
  const existing = new Set(classes.map((item) => item.id));
  if (ids.length !== classes.length || ids.some((id) => !existing.has(id))) {
    throw new ValidationError("Order must include every class exactly once");
  }
  await db.$transaction(ids.map((id, position) => db.class.update({ where: { id }, data: { position } })));
  return listClasses(ownerId, db);
}

export async function deleteClass(
  ownerId: string,
  id: string,
  db?: PrismaClient,
  storage?: LocalStorage,
) {
  db = db ?? (await getPrisma());
  storage = storage ?? (await getStorage());
  const existing = await db.class.findFirst({
    where: { id, ownerId },
    include: { lessons: { select: { id: true } } },
  });
  if (!existing) throw new NotFoundError("Class not found");

  await db.$transaction(async (tx) => {
    await tx.class.delete({ where: { id } });
  });

  for (const lesson of existing.lessons) {
    await storage.deletePrefix(`lessons/${lesson.id}`);
  }

  return { deletedLessonIds: existing.lessons.map((lesson) => lesson.id) };
}

export async function getClassWithLessons(
  ownerId: string,
  id: string,
  db?: PrismaClient,
) {
  db = db ?? (await getPrisma());
  const classroom = await db.class.findFirst({
    where: { id, ownerId },
    include: {
      shareLinks: true,
      lessons: {
        orderBy: { createdAt: "desc" },
        include: {
          _count: { select: { attempts: true, cards: true, questions: true } },
          jobs: {
            select: { stage: true, status: true, inputTokens: true, outputTokens: true, estimatedCostUsd: true },
          },
        },
      },
    },
  });
  if (!classroom) throw new NotFoundError("Class not found");
  return classroom;
}

export async function getLessonDetail(
  ownerId: string,
  id: string,
  db?: PrismaClient,
) {
  db = db ?? (await getPrisma());
  const lesson = await db.lesson.findFirst({
    where: { id, class: { ownerId } },
    include: {
      class: true,
      jobs: { orderBy: { createdAt: "asc" } },
      shareLinks: true,
      pages: { select: { pageNumber: true }, orderBy: { pageNumber: "asc" } },
      _count: { select: { cards: true, questions: true, attempts: true, deckViews: true, resources: true } },
    },
  });
  if (!lesson) throw new NotFoundError("Lesson not found");
  return lesson;
}

export async function updateLessonTitle(
  ownerId: string,
  id: string,
  input: unknown,
  db?: PrismaClient,
) {
  db = db ?? (await getPrisma());
  const parsed = lessonTitleUpdateSchema.parse(input);
  const existing = await requireOwnedLesson(ownerId, id, db);
  return db.lesson.update({ where: { id: existing.id }, data: { title: parsed.title } });
}

export async function listLessonsForClass(
  ownerId: string,
  classId: string,
  db?: PrismaClient,
) {
  db = db ?? (await getPrisma());
  await requireOwnedClass(ownerId, classId, db);
  return db.lesson.findMany({
    where: { classId },
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { attempts: true } } },
  });
}

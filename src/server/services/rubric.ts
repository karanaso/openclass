import { Prisma, type PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "@/server/db";
import { NotFoundError, ValidationError } from "@/lib/errors";
import {
  normalizeGeneratedRubric,
  parseLessonRubric,
  rubricUpdateSchema,
  type LessonRubric,
} from "@/lib/rubric";
import { requireOwnedLesson } from "@/server/repositories/ownership";

export async function getLessonRubric(
  ownerId: string,
  lessonId: string,
  db: PrismaClient = defaultPrisma,
): Promise<LessonRubric | null> {
  const lesson = await db.lesson.findFirst({
    where: { id: lessonId, class: { ownerId } },
    select: { rubric: true },
  });
  if (!lesson) throw new NotFoundError("Lesson not found");
  return parseLessonRubric(lesson.rubric);
}

export async function updateLessonRubric(
  ownerId: string,
  lessonId: string,
  input: unknown,
  db: PrismaClient = defaultPrisma,
): Promise<LessonRubric | null> {
  const parsed = rubricUpdateSchema.parse(input);
  const lesson = await requireOwnedLesson(ownerId, lessonId, db);

  const empty = parsed.criteria.length === 0 && parsed.levels.length === 0;
  const rubric = empty ? null : normalizeGeneratedRubric(parsed);
  if (!empty && !rubric) {
    throw new ValidationError("The rubric could not be saved");
  }

  await db.lesson.update({
    where: { id: lesson.id },
    data: { rubric: rubric ?? Prisma.DbNull, rubricEdited: true },
  });
  return rubric;
}

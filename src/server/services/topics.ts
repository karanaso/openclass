import { z } from "zod";
import type { PrismaClient } from "@prisma/client";
import { getPrisma } from "@/server/db";
import { NotFoundError } from "@/lib/errors";
import {
  MAX_TOPICS_PER_LOCALE,
  TOPIC_MAX,
  normalizeLessonTopics,
  parseLessonTopics,
  topicKey,
  type LessonTopics,
} from "@/lib/topics";
import { requireOwnedLesson } from "@/server/repositories/ownership";

const topicListSchema = z
  .array(z.string().trim().min(1).max(TOPIC_MAX))
  .max(MAX_TOPICS_PER_LOCALE)
  .superRefine((topics, context) => {
    const seen = new Set<string>();
    topics.forEach((topic, index) => {
      const key = topicKey(topic);
      if (seen.has(key)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: [index],
          message: "Duplicate topic",
        });
      }
      seen.add(key);
    });
  });

export const lessonTopicsUpdateSchema = z.object({
  el: topicListSchema,
  en: topicListSchema,
});

export type LessonTopicsUpdate = z.infer<typeof lessonTopicsUpdateSchema>;

export async function getLessonTopics(
  ownerId: string,
  lessonId: string,
  db?: PrismaClient,
): Promise<LessonTopics> {
  db = db ?? (await getPrisma());
  const lesson = await db.lesson.findFirst({
    where: { id: lessonId, class: { ownerId } },
    select: { topics: true },
  });
  if (!lesson) throw new NotFoundError("Lesson not found");
  return parseLessonTopics(lesson.topics);
}

export async function updateLessonTopics(
  ownerId: string,
  lessonId: string,
  input: unknown,
  db?: PrismaClient,
): Promise<LessonTopics> {
  db = db ?? (await getPrisma());
  const parsed = lessonTopicsUpdateSchema.parse(input);
  const lesson = await requireOwnedLesson(ownerId, lessonId, db);

  const topics = normalizeLessonTopics(parsed);
  await db.lesson.update({
    where: { id: lesson.id },
    data: { topics, topicsEdited: true },
  });
  return topics;
}

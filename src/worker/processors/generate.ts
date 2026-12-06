import { generateLessonContent } from "@/server/generation/orchestrator";
import type { PrismaClient } from "@prisma/client";
import type { PipelineJob } from "@/server/queue";

export async function processGenerate(
  data: PipelineJob,
  { db }: { db: PrismaClient },
): Promise<void> {
  await generateLessonContent(data.lessonId, { db });
}

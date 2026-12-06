import { readFile } from "node:fs/promises";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { detectContentLocale } from "@/lib/locale";
import type { PrismaClient } from "@prisma/client";
import { extractPdfPages } from "@/server/pdf/extract";
import { discoverResourceCandidates } from "@/server/pdf/resources";
import { enqueueStage, type PipelineJob } from "@/server/queue";
import { setLessonStatus } from "@/server/repositories/lesson-status";
import { createSuggestedResources } from "@/server/services/resources";
import type { LocalStorage } from "@/server/storage";

export type ExtractDependencies = { db: PrismaClient; storage: LocalStorage };

export async function processExtract(data: PipelineJob, { db, storage }: ExtractDependencies): Promise<void> {
  const lesson = await db.lesson.findUnique({
    where: { id: data.lessonId },
    include: { class: { select: { ownerId: true } } },
  });
  if (!lesson || lesson.status === "CANCELLED") return;

  await setLessonStatus(lesson.id, "EXTRACTING", {}, db);
  const bytes = new Uint8Array(await readFile(storage.getAbsolutePath(lesson.storageKey)));
  const pages = await extractPdfPages(bytes);
  const usable = pages.filter((page) => page.text.replace(/\s/g, "").length > 20);

  if (usable.length === 0) {
    throw new AppError(
      "unsupported_pdf",
      "This PDF contains no selectable text. Scanned or image-only PDFs are not supported.",
      422,
    );
  }

  const sourceLocale = detectContentLocale(pages.map((page) => page.text).join("\n"), lesson.sourceLocale as "el" | "en");

  await db.$transaction([
    db.lessonPage.deleteMany({ where: { lessonId: lesson.id } }),
    db.lessonPage.createMany({
      data: pages.map((page) => ({ lessonId: lesson.id, pageNumber: page.pageNumber, text: page.text })),
    }),
    db.lesson.update({ where: { id: lesson.id }, data: { pageCount: pages.length, sourceLocale } }),
  ]);

  try {
    const candidates = await discoverResourceCandidates(bytes, pages);
    if (candidates.length > 0) {
      await createSuggestedResources(lesson.class.ownerId, lesson.id, candidates, db);
    }
  } catch (error) {
    logger.warn({ lessonId: lesson.id, err: error }, "resource discovery failed");
  }

  await setLessonStatus(lesson.id, "GENERATING", {}, db);
  await enqueueStage({
    tenantId: data.tenantId ?? "main",
    lessonId: lesson.id,
    stage: "generate",
    version: data.version,
  });
}

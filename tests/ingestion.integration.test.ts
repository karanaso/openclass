import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient, User } from "@prisma/client";
import type { Worker } from "bullmq";
import { startTestInfra, type TestInfra } from "./helpers/infra";
import { makeTestPdf } from "./helpers/pdf";
import { resetEnvCache } from "@/lib/env";
import { resetStorage, getStorage } from "@/server/storage";

let infra: TestInfra;
let prisma: PrismaClient;
let storageRoot: string;
let cookie: string;
let owner: User;
let accounts: typeof import("./helpers/accounts");
let pdfBytes: Uint8Array;
let ingestion: typeof import("@/server/services/ingestion");
let control: typeof import("@/server/services/lesson-control");
let uploadRoute: typeof import("@/app/api/admin/classes/[classId]/lessons/route");
let eventsRoute: typeof import("@/app/api/admin/lessons/[lessonId]/events/route");
let queueModule: typeof import("@/server/queue");
let worker: Worker | null = null;

function authRequest(pathname: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("cookie", cookie);
  headers.set("origin", "http://localhost:3000");
  return new Request(`http://localhost:3000${pathname}`, { ...init, headers });
}

beforeAll(async () => {
  infra = await startTestInfra();
  storageRoot = await mkdtemp(path.join(os.tmpdir(), "lessonlab-ingest-"));
  process.env.DATABASE_URL = infra.databaseUrl;
  process.env.REDIS_URL = infra.redisUrl;
  process.env.AUTH_SECRET = "a".repeat(40);
  process.env.AI_PROVIDER = "mock";
  process.env.STORAGE_ROOT = storageRoot;
  process.env.GENERATION_MAX_ATTEMPTS = "1";
  process.env.MAX_UPLOAD_BYTES = String(2 * 1024 * 1024);
  process.env.MAX_PDF_PAGES = "20";
  process.env.DEFAULT_PASS_THRESHOLD = "60";
  resetEnvCache();
  resetStorage();

  const redis = await import("@/server/redis");
  await redis.closeRedis();
  queueModule = await import("@/server/queue");
  await queueModule.closeLessonQueue();
  prisma = (await import("@/server/db")).getPostgresClientForTests();
  accounts = await import("./helpers/accounts");
  owner = await accounts.createTestUser(prisma);
  cookie = await accounts.sessionCookieFor(owner);
  ingestion = await import("@/server/services/ingestion");
  control = await import("@/server/services/lesson-control");
  uploadRoute = await import("@/app/api/admin/classes/[classId]/lessons/route");
  eventsRoute = await import("@/app/api/admin/lessons/[lessonId]/events/route");
  pdfBytes = await makeTestPdf();
}, 120_000);

afterAll(async () => {
  if (worker) await worker.close();
  await queueModule?.closeLessonQueue();
  const redis = await import("@/server/redis");
  await redis.closeRedis();
  await prisma?.$disconnect();
  await rm(storageRoot, { recursive: true, force: true });
  await infra?.stop();
});

async function createClass(name: string) {
  return accounts.createOwnedClass(prisma, owner.id, { name });
}

function pdfFile(name = "lesson.pdf") {
  const bytes = pdfBytes.slice();
  return new File([bytes.buffer as ArrayBuffer], name, { type: "application/pdf" });
}

describe("upload ingestion", () => {
  it("accepts a PDF and rejects a non-PDF in the same batch", async () => {
    const classroom = await createClass("Ingest class");
    const results = await ingestion.ingestUploads(owner.id, classroom.id, [
      pdfFile("photosynthesis.pdf"),
      new File(["not a pdf"], "notes.txt", { type: "text/plain" }),
    ]);

    expect(results[0].status, results[0].reason).toBe("accepted");
    expect(results[1].status).toBe("rejected");

    const lesson = await prisma.lesson.findUniqueOrThrow({ where: { id: results[0].lessonId! } });
    expect(lesson.status).toBe("QUEUED");
    expect(lesson.title).toBe("photosynthesis");
    expect(lesson.accessCode).toMatch(/^[1-9]\d{8}$/);
    expect(await (await getStorage()).exists(lesson.storageKey)).toBe(true);

    const job = await queueModule.getLessonQueue().getJob(queueModule.jobIdFor({ lessonId: lesson.id, stage: "extract", version: 0 }));
    expect(job).toBeTruthy();
  });

  it("rejects uploads and lesson control for another owner's class", async () => {
    const otherOwner = await accounts.createTestUser(prisma);
    const classroom = await accounts.createOwnedClass(prisma, owner.id, { name: "Owned elsewhere" });

    await expect(
      ingestion.ingestUploads(otherOwner.id, classroom.id, [pdfFile("foreign.pdf")]),
    ).rejects.toMatchObject({ code: "not_found" });
    expect(await prisma.lesson.count({ where: { classId: classroom.id } })).toBe(0);

    const uploaded = await ingestion.ingestUploads(owner.id, classroom.id, [pdfFile("owned.pdf")]);
    await expect(control.cancelLesson(otherOwner.id, uploaded[0].lessonId!)).rejects.toMatchObject({
      code: "not_found",
    });
    expect((await prisma.lesson.findUniqueOrThrow({ where: { id: uploaded[0].lessonId! } })).status).toBe(
      "QUEUED",
    );
  });

  it("rejects a corrupt PDF and an oversized file", async () => {
    const classroom = await createClass("Invalid class");
    const corrupt = await ingestion.ingestUploads(owner.id, classroom.id, [
      new File([new TextEncoder().encode("%PDF-1.7 broken")], "broken.pdf", { type: "application/pdf" }),
    ]);
    expect(corrupt[0].status).toBe("rejected");

    const original = process.env.MAX_UPLOAD_BYTES;
    process.env.MAX_UPLOAD_BYTES = "10";
    resetEnvCache();
    const oversized = await ingestion.ingestUploads(owner.id, classroom.id, [pdfFile()]);
    expect(oversized[0].status).toBe("rejected");
    expect(oversized[0].reason).toMatch(/limit/i);
    process.env.MAX_UPLOAD_BYTES = original;
    resetEnvCache();
  });

  it("assigns a unique nine-digit code to every accepted lesson", async () => {
    const classroom = await createClass("Codes class");
    const results = await ingestion.ingestUploads(
      owner.id,
      classroom.id,
      [
        pdfFile("first.pdf"),
        pdfFile("second.pdf"),
        new File(["not a pdf"], "rejected.txt", { type: "text/plain" }),
      ],
      { allowDuplicates: true },
    );

    const accepted = results.filter((result) => result.status === "accepted");
    expect(accepted).toHaveLength(2);
    const lessons = await prisma.lesson.findMany({
      where: { id: { in: accepted.map((result) => result.lessonId!) } },
    });
    expect(new Set(lessons.map((lesson) => lesson.accessCode)).size).toBe(2);
    for (const lesson of lessons) {
      expect(lesson.accessCode).toMatch(/^[1-9]\d{8}$/);
    }
    expect(await prisma.lesson.count({ where: { classId: classroom.id } })).toBe(2);
  });

  it("warns about duplicates within a class but not across classes", async () => {
    const a = await createClass("Duplicate A");
    const b = await createClass("Duplicate B");
    const first = await ingestion.ingestUploads(owner.id, a.id, [pdfFile("same.pdf")]);
    expect(first[0].status).toBe("accepted");

    const afterFirst = await prisma.lesson.count({ where: { classId: a.id } });
    const duplicate = await ingestion.ingestUploads(owner.id, a.id, [pdfFile("same.pdf")]);
    expect(duplicate[0].status).toBe("duplicate");
    expect(await prisma.lesson.count({ where: { classId: a.id } })).toBe(afterFirst);

    const otherClass = await ingestion.ingestUploads(owner.id, b.id, [pdfFile("same.pdf")]);
    expect(otherClass[0].status).toBe("accepted");

    const kept = await ingestion.ingestUploads(owner.id, a.id, [pdfFile("same.pdf")], { allowDuplicates: true });
    expect(kept[0].status).toBe("accepted");
  });

  it("supports the multipart upload API", async () => {
    const classroom = await createClass("API upload");
    const form = new FormData();
    form.append("files", pdfFile("api.pdf"));
    const response = await uploadRoute.POST(
      authRequest(`/api/admin/classes/${classroom.id}/lessons`, { method: "POST", body: form }),
      { params: Promise.resolve({ classId: classroom.id }) },
    );
    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.results[0].status).toBe("accepted");
  });
});

describe("lesson control", () => {
  it("cancels a lesson, removes its generated files, and allows retry", async () => {
    const classroom = await createClass("Control class");
    const uploaded = await ingestion.ingestUploads(owner.id, classroom.id, [pdfFile("control.pdf")]);
    const lessonId = uploaded[0].lessonId!;
    const storedLesson = await prisma.lesson.findUniqueOrThrow({ where: { id: lessonId } });
    await (await getStorage()).put(`lessons/${lessonId}/pages/1.png`, "page");

    const cancelled = await control.cancelLesson(owner.id, lessonId);
    expect(cancelled.status).toBe("CANCELLED");
    expect(await (await getStorage()).exists(`lessons/${lessonId}/pages/1.png`)).toBe(false);
    expect(await (await getStorage()).exists(storedLesson.storageKey)).toBe(true);

    const retried = await control.retryLesson(owner.id, lessonId);
    expect(retried.status).toBe("QUEUED");
    expect(retried.jobVersion).toBe(1);
    await control.cancelLesson(owner.id, lessonId);

    const deleted = await control.deleteLesson(owner.id, lessonId);
    expect(deleted.ok).toBe(true);
    expect(await prisma.lesson.findUnique({ where: { id: lessonId } })).toBeNull();
    expect(await (await getStorage()).exists(storedLesson.storageKey)).toBe(false);
  });

  it("moves a queued lesson through stages to a terminal state with the worker", async () => {
    const classroom = await createClass("Worker class");
    const uploaded = await ingestion.ingestUploads(owner.id, classroom.id, [pdfFile("worker.pdf")]);
    const lessonId = uploaded[0].lessonId!;

    const { createPipelineWorker } = await import("@/worker/index");
    worker = createPipelineWorker();

    let finalStatus = "QUEUED";
    for (let attempt = 0; attempt < 240; attempt += 1) {
      const lesson = await prisma.lesson.findUniqueOrThrow({ where: { id: lessonId } });
      finalStatus = lesson.status;
      if (["READY", "FAILED", "CANCELLED"].includes(finalStatus)) break;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    expect(["READY", "FAILED"]).toContain(finalStatus);
    const pages = await prisma.lessonPage.count({ where: { lessonId } });
    expect(pages).toBeGreaterThan(0);

    await worker.close();
    worker = null;
  });

  it("streams a terminal status over SSE", async () => {
    const classroom = await createClass("SSE class");
    const uploaded = await ingestion.ingestUploads(owner.id, classroom.id, [pdfFile("sse.pdf")]);
    const lessonId = uploaded[0].lessonId!;
    await prisma.lesson.update({ where: { id: lessonId }, data: { status: "FAILED", failureReason: "Test failure" } });

    const response = await eventsRoute.GET(authRequest(`/api/admin/lessons/${lessonId}/events`), {
      params: Promise.resolve({ lessonId }),
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    const text = await response.text();
    expect(text).toContain("FAILED");
    expect(text).toContain("Test failure");
  });
});

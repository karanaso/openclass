import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { startTestInfra, type TestInfra } from "./helpers/infra";
import { createOwnedClass, createTestUser } from "./helpers/accounts";
import { nextTestAccessCode } from "./helpers/access-code";
import { resetEnvCache } from "@/lib/env";
import { closeRedis } from "@/server/redis";

let infra: TestInfra;
let prisma: PrismaClient;
let ownerA: { id: string };
let ownerB: { id: string };
let superAdmin: { id: string };
let classA: { id: string };
let lessonA: { id: string; accessCode: string };
let cardA: { id: string };
let questionA: { id: string };
let resourceA: { id: string };

let classes: typeof import("@/server/services/classes");
let cards: typeof import("@/server/services/cards");
let questions: typeof import("@/server/services/questions");
let resources: typeof import("@/server/services/resources");
let results: typeof import("@/server/services/results");
let accessCodes: typeof import("@/server/services/lesson-access-codes");
let lessonControl: typeof import("@/server/services/lesson-control");
let shareLinks: typeof import("@/server/services/share-links");
let studentAccess: typeof import("@/server/services/student-access");

beforeAll(async () => {
  infra = await startTestInfra();
  process.env.DATABASE_URL = infra.databaseUrl;
  process.env.REDIS_URL = infra.redisUrl;
  process.env.AUTH_SECRET = "a".repeat(40);
  process.env.AI_PROVIDER = "mock";
  process.env.APP_BASE_URL = "http://localhost:3000";
  resetEnvCache();
  await closeRedis();

  prisma = (await import("@/server/db")).getPostgresClientForTests();
  classes = await import("@/server/services/classes");
  cards = await import("@/server/services/cards");
  questions = await import("@/server/services/questions");
  resources = await import("@/server/services/resources");
  results = await import("@/server/services/results");
  accessCodes = await import("@/server/services/lesson-access-codes");
  lessonControl = await import("@/server/services/lesson-control");
  shareLinks = await import("@/server/services/share-links");
  studentAccess = await import("@/server/services/student-access");

  ownerA = await createTestUser(prisma, { username: "owner_a" });
  ownerB = await createTestUser(prisma, { username: "owner_b" });
  superAdmin = await createTestUser(prisma, { username: "tenant_super", superAdmin: true });
  classA = await createOwnedClass(prisma, ownerA.id, { name: "A class" });
  lessonA = await prisma.lesson.create({
    data: {
      classId: classA.id,
      accessCode: nextTestAccessCode(),
      title: "A lesson",
      originalFilename: "a.pdf",
      storageKey: "lessons/a/original.pdf",
      checksum: `a-${Date.now()}`,
      sizeBytes: 100,
      pageCount: 1,
      status: "READY",
    },
  });
  cardA = await prisma.card.create({
    data: { lessonId: lessonA.id, itemKey: "a-card", position: 0, sourcePage: 1 },
  });
  questionA = await prisma.question.create({
    data: {
      lessonId: lessonA.id,
      mode: "QUESTIONNAIRE",
      itemKey: "a-question",
      position: 0,
      type: "TRUE_FALSE",
      correctOptionId: "a",
      sourcePage: 1,
    },
  });
  resourceA = await prisma.lessonResource.create({
    data: {
      lessonId: lessonA.id,
      kind: "LINK",
      status: "APPROVED",
      source: "MANUAL",
      title: "A resource",
      url: "https://example.com/a",
      fingerprint: "a-resource",
      position: 0,
    },
  });
}, 180_000);

afterAll(async () => {
  await closeRedis();
  await prisma?.$disconnect();
  await infra?.stop();
});

describe("tenant content isolation", () => {
  it("lists only the owner's classes", async () => {
    await createOwnedClass(prisma, ownerB.id, { name: "B class" });
    const listA = await classes.listClasses(ownerA.id, prisma);
    const listB = await classes.listClasses(ownerB.id, prisma);
    expect(listA.map((item) => item.name)).toEqual(["A class"]);
    expect(listB.map((item) => item.name)).toEqual(["B class"]);
  });

  it("returns not found for cross-tenant reads", async () => {
    await expect(classes.getClassWithLessons(ownerB.id, classA.id, prisma)).rejects.toMatchObject({ code: "not_found" });
    await expect(classes.getLessonDetail(ownerB.id, lessonA.id, prisma)).rejects.toMatchObject({ code: "not_found" });
    await expect(classes.getLessonDetail(superAdmin.id, lessonA.id, prisma)).rejects.toMatchObject({ code: "not_found" });
  });

  it("returns not found for cross-tenant mutations", async () => {
    await expect(
      cards.updateCardTranslations(ownerB.id, lessonA.id, cardA.id, {
        translations: {
          el: { prompt: "x", answer: "y" },
          en: { prompt: "x", answer: "y" },
        },
      }, prisma),
    ).rejects.toMatchObject({ code: "not_found" });

    await expect(
      questions.updateQuestion(ownerB.id, lessonA.id, questionA.id, {
        correctOptionId: "a",
        sourcePage: 1,
        translations: {
          el: { prompt: "x", options: [{ id: "a", text: "A" }, { id: "b", text: "B" }], explanation: "x" },
          en: { prompt: "x", options: [{ id: "a", text: "A" }, { id: "b", text: "B" }], explanation: "x" },
        },
      }, prisma),
    ).rejects.toMatchObject({ code: "not_found" });

    await expect(
      resources.updateResource(ownerB.id, lessonA.id, resourceA.id, { title: "hijack" }, prisma),
    ).rejects.toMatchObject({ code: "not_found" });

    await expect(results.getLessonResults(ownerB.id, lessonA.id, prisma)).rejects.toMatchObject({ code: "not_found" });
    await expect(accessCodes.regenerateAccessCode(ownerB.id, lessonA.id, prisma)).rejects.toMatchObject({ code: "not_found" });
    await expect(lessonControl.retryLesson(ownerB.id, lessonA.id, prisma)).rejects.toMatchObject({ code: "not_found" });
    await expect(shareLinks.createShareLink(ownerB.id, { lessonId: lessonA.id }, prisma)).rejects.toMatchObject({ code: "not_found" });
  });

  it("keeps public student access working across tenants", async () => {
    const share = await shareLinks.createShareLink(ownerA.id, { lessonId: lessonA.id }, prisma);
    const byShare = await studentAccess.resolveStudentAccess(share.token, prisma);
    expect(byShare.lessonId).toBe(lessonA.id);

    const byCode = await studentAccess.resolveStudentAccess(lessonA.accessCode, prisma);
    expect(byCode.lessonId).toBe(lessonA.id);
  });

  it("still exposes no content to the super admin", async () => {
    await expect(cards.listLessonCards(superAdmin.id, lessonA.id, prisma)).rejects.toMatchObject({ code: "not_found" });
    await expect(resources.listLessonResources(superAdmin.id, lessonA.id, prisma)).rejects.toMatchObject({ code: "not_found" });
  });
});

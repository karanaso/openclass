import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient, User } from "@prisma/client";
import { nextTestAccessCode } from "./helpers/access-code";
import { startTestInfra, type TestInfra } from "./helpers/infra";
import { resetEnvCache } from "@/lib/env";
import type { SelfAssessmentRatings } from "@/lib/self-assessment";

let infra: TestInfra;
let prisma: PrismaClient;
let owner: User;
let accounts: typeof import("./helpers/accounts");
let shareService: typeof import("@/server/services/share-links");
let studentAuth: typeof import("@/server/auth/student");
let results: typeof import("@/server/services/results");
let route: typeof import("@/app/api/s/[token]/lessons/[lessonId]/self-assessment/route");

beforeAll(async () => {
  infra = await startTestInfra();
  process.env.DATABASE_URL = infra.databaseUrl;
  process.env.AUTH_SECRET = "a".repeat(40);
  process.env.AI_PROVIDER = "mock";
  resetEnvCache();
  prisma = (await import("@/server/db")).getPostgresClientForTests();
  accounts = await import("./helpers/accounts");
  shareService = await import("@/server/services/share-links");
  studentAuth = await import("@/server/auth/student");
  results = await import("@/server/services/results");
  route = await import("@/app/api/s/[token]/lessons/[lessonId]/self-assessment/route");
  owner = await accounts.createTestUser(prisma);
}, 180_000);

afterAll(async () => {
  await prisma?.$disconnect();
  await infra?.stop();
});

function ratings(overrides: Partial<SelfAssessmentRatings> = {}): SelfAssessmentRatings {
  return {
    learningTask: 4,
    learningContent: 3,
    learningFocus: 5,
    learningPerseverance: 2,
    learningExplain: 4,
    experienceInstructions: 5,
    experienceDifficulty: 3,
    experienceLearning: 4,
    experienceEnjoyment: 5,
    experienceAgain: 4,
    ...overrides,
  };
}

async function createLesson(classId: string, title = "Self assessment") {
  return prisma.lesson.create({
    data: {
      classId,
      accessCode: nextTestAccessCode(),
      title,
      originalFilename: "lesson.pdf",
      storageKey: `lessons/${randomUUID()}/original.pdf`,
      checksum: `checksum-${randomUUID()}`,
      sizeBytes: 100,
      pageCount: 1,
      sourceLocale: "en",
      status: "READY",
      readyAt: new Date(),
    },
  });
}

async function createClassroom() {
  return accounts.createOwnedClass(prisma, owner.id, { name: `Self assessment ${randomUUID()}` });
}

async function createAttempt(
  lessonId: string,
  options: {
    name?: string;
    normalizedName?: string;
    completed?: boolean;
    mode?: "QUESTIONNAIRE" | "GAME";
  } = {},
) {
  const name = options.name ?? "Maria";
  return prisma.attempt.create({
    data: {
      lessonId,
      studentName: name,
      normalizedStudentName: options.normalizedName ?? name.toLowerCase(),
      studentSchool: "Test School",
      mode: options.mode ?? "QUESTIONNAIRE",
      locale: "en",
      score: 1,
      maxScore: 1,
      percentage: 100,
      passed: true,
      durationMs: 1000,
      completedAt: options.completed === false ? null : new Date(),
    },
  });
}

async function studentCookie(token: string, name = "Maria") {
  const jwt = await studentAuth.createStudentSessionToken({
    name,
    normalizedName: name.toLowerCase(),
    school: "Test School",
    tokenHash: shareService.hashShareToken(token),
  });
  return `student_session=${jwt}`;
}

function request(
  pathname: string,
  cookie: string,
  init: RequestInit = {},
) {
  const headers = new Headers(init.headers);
  headers.set("cookie", cookie);
  if (init.body) headers.set("content-type", "application/json");
  return new Request(`http://localhost:3000${pathname}`, { ...init, headers });
}

function routeContext(token: string, lessonId: string) {
  return { params: Promise.resolve({ token, lessonId }) };
}

async function submit(
  token: string,
  lessonId: string,
  cookie: string,
  body: unknown,
) {
  return route.POST(
    request(`/api/s/${encodeURIComponent(token)}/lessons/${lessonId}/self-assessment`, cookie, {
      method: "POST",
      body: JSON.stringify(body),
    }),
    routeContext(token, lessonId),
  );
}

async function read(token: string, lessonId: string, cookie: string, attemptId: string) {
  return route.GET(
    request(
      `/api/s/${encodeURIComponent(token)}/lessons/${lessonId}/self-assessment?attemptId=${encodeURIComponent(attemptId)}`,
      cookie,
    ),
    routeContext(token, lessonId),
  );
}

describe("self-assessment API", () => {
  it("submits and reads back a complete response", async () => {
    const classroom = await createClassroom();
    const lesson = await createLesson(classroom.id);
    const attempt = await createAttempt(lesson.id);
    const link = await shareService.createShareLink(owner.id, { lessonId: lesson.id });
    const cookie = await studentCookie(link.token);

    const before = await read(link.token, lesson.id, cookie, attempt.id);
    expect(before.status).toBe(200);
    expect((await before.json()).selfAssessment).toBeNull();

    const first = ratings();
    const response = await submit(link.token, lesson.id, cookie, {
      attemptId: attempt.id,
      locale: "en",
      ratings: first,
    });
    expect(response.status).toBe(200);
    const created = (await response.json()).selfAssessment;
    expect(created.ratings).toEqual(first);
    expect(created.locale).toBe("en");
    expect(created.submittedAt).toEqual(expect.any(String));

    const after = await read(link.token, lesson.id, cookie, attempt.id);
    expect(after.status).toBe(200);
    expect((await after.json()).selfAssessment).toMatchObject({ ratings: first, locale: "en" });

    const stored = await prisma.selfAssessment.findUniqueOrThrow({ where: { attemptId: attempt.id } });
    expect(stored.locale).toBe("en");
    expect(stored.ratings).toEqual(first);
  });

  it("rejects incomplete, extra, and out-of-range ratings without storing anything", async () => {
    const classroom = await createClassroom();
    const lesson = await createLesson(classroom.id);
    const attempt = await createAttempt(lesson.id);
    const link = await shareService.createShareLink(owner.id, { lessonId: lesson.id });
    const cookie = await studentCookie(link.token);

    const incomplete = ratings();
    delete (incomplete as Partial<SelfAssessmentRatings>).experienceAgain;
    expect((await submit(link.token, lesson.id, cookie, {
      attemptId: attempt.id,
      locale: "en",
      ratings: incomplete,
    })).status).toBe(422);
    expect((await submit(link.token, lesson.id, cookie, {
      attemptId: attempt.id,
      locale: "en",
      ratings: { ...ratings(), unrelated: 4 },
    })).status).toBe(422);
    expect((await submit(link.token, lesson.id, cookie, {
      attemptId: attempt.id,
      locale: "en",
      ratings: { ...ratings(), learningTask: 9 },
    })).status).toBe(422);

    expect(await prisma.selfAssessment.count({ where: { attemptId: attempt.id } })).toBe(0);
  });

  it("returns the original response on a repeated submission", async () => {
    const classroom = await createClassroom();
    const lesson = await createLesson(classroom.id);
    const attempt = await createAttempt(lesson.id);
    const link = await shareService.createShareLink(owner.id, { lessonId: lesson.id });
    const cookie = await studentCookie(link.token);

    const original = ratings();
    const first = await submit(link.token, lesson.id, cookie, {
      attemptId: attempt.id,
      locale: "en",
      ratings: original,
    });
    expect(first.status).toBe(200);

    const changed = ratings({ learningTask: 1, experienceAgain: 1 });
    const second = await submit(link.token, lesson.id, cookie, {
      attemptId: attempt.id,
      locale: "el",
      ratings: changed,
    });
    expect(second.status).toBe(200);
    const repeated = (await second.json()).selfAssessment;
    expect(repeated.ratings).toEqual(original);
    expect(repeated.locale).toBe("en");
    expect(await prisma.selfAssessment.count({ where: { attemptId: attempt.id } })).toBe(1);
  });

  it("rejects an unfinished attempt", async () => {
    const classroom = await createClassroom();
    const lesson = await createLesson(classroom.id);
    const attempt = await createAttempt(lesson.id, { completed: false });
    const link = await shareService.createShareLink(owner.id, { lessonId: lesson.id });
    const cookie = await studentCookie(link.token);

    const response = await submit(link.token, lesson.id, cookie, {
      attemptId: attempt.id,
      locale: "en",
      ratings: ratings(),
    });
    expect(response.status).toBe(422);
    expect(await prisma.selfAssessment.count({ where: { attemptId: attempt.id } })).toBe(0);
  });

  it("does not expose or accept another student's attempt", async () => {
    const classroom = await createClassroom();
    const lesson = await createLesson(classroom.id);
    const attempt = await createAttempt(lesson.id, { name: "Maria" });
    const link = await shareService.createShareLink(owner.id, { lessonId: lesson.id });
    const maria = await studentCookie(link.token, "Maria");
    const nikos = await studentCookie(link.token, "Nikos");

    expect((await read(link.token, lesson.id, nikos, attempt.id)).status).toBe(404);
    expect((await submit(link.token, lesson.id, nikos, {
      attemptId: attempt.id,
      locale: "en",
      ratings: ratings(),
    })).status).toBe(404);

    const accepted = await submit(link.token, lesson.id, maria, {
      attemptId: attempt.id,
      locale: "en",
      ratings: ratings(),
    });
    expect(accepted.status).toBe(200);
    expect((await read(link.token, lesson.id, nikos, attempt.id)).status).toBe(404);
  });

  it("rejects an attempt from another lesson even when the class share permits both lessons", async () => {
    const classroom = await createClassroom();
    const lessonA = await createLesson(classroom.id, "Lesson A");
    const lessonB = await createLesson(classroom.id, "Lesson B");
    const attempt = await createAttempt(lessonA.id);
    const link = await shareService.createShareLink(owner.id, { classId: classroom.id });
    const cookie = await studentCookie(link.token);

    const response = await submit(link.token, lessonB.id, cookie, {
      attemptId: attempt.id,
      locale: "en",
      ratings: ratings(),
    });
    expect(response.status).toBe(404);
    expect(await prisma.selfAssessment.count({ where: { attemptId: attempt.id } })).toBe(0);
  });

  it("cascades deletion when the teacher deletes the attempt", async () => {
    const classroom = await createClassroom();
    const lesson = await createLesson(classroom.id);
    const attempt = await createAttempt(lesson.id);
    const link = await shareService.createShareLink(owner.id, { lessonId: lesson.id });
    const cookie = await studentCookie(link.token);
    await submit(link.token, lesson.id, cookie, {
      attemptId: attempt.id,
      locale: "en",
      ratings: ratings(),
    });
    expect(await prisma.selfAssessment.count({ where: { attemptId: attempt.id } })).toBe(1);

    await results.deleteAttempt(owner.id, attempt.id);
    expect(await prisma.selfAssessment.count({ where: { attemptId: attempt.id } })).toBe(0);
  });
});

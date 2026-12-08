import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { nextTestAccessCode } from "./helpers/access-code";
import { SignJWT } from "jose";
import type { PrismaClient, User } from "@prisma/client";
import { startTestInfra, type TestInfra } from "./helpers/infra";
import { resetEnvCache } from "@/lib/env";
import type { MemoryState } from "@/server/student/games/state";
import { getStorage, resetStorage } from "@/server/storage";

let infra: TestInfra;
let prisma: PrismaClient;
let storageRoot: string;
let owner: User;
let accounts: typeof import("./helpers/accounts");
let share: typeof import("@/server/services/share-links");
let studentAccess: typeof import("@/server/services/student-access");
let studentGuard: typeof import("@/server/student/guard");
let questionnaire: typeof import("@/server/student/questionnaire");
let game: typeof import("@/server/student/game");
let lessonData: typeof import("@/server/student/lesson-data");
let session: typeof import("@/server/auth/student");
let sessionRoute: typeof import("@/app/api/s/[token]/session/route");
let codeRoute: typeof import("@/app/api/s/code/route");
let gameStartRoute: typeof import("@/app/api/s/[token]/lessons/[lessonId]/game/start/route");
let queueModule: typeof import("@/server/queue");
let attemptsRepository: typeof import("@/server/repositories/attempts");
let classSummary: typeof import("@/server/student/class-summary");
let accountService: typeof import("@/server/student/accounts");
let accountCreateRoute: typeof import("@/app/api/s/[token]/account/create/route");
let accountLoginRoute: typeof import("@/app/api/s/[token]/account/login/route");

beforeAll(async () => {
  infra = await startTestInfra();
  storageRoot = await mkdtemp(path.join(os.tmpdir(), "lessonlab-student-"));
  process.env.DATABASE_URL = infra.databaseUrl;
  process.env.REDIS_URL = infra.redisUrl;
  process.env.AUTH_SECRET = "a".repeat(40);
  process.env.AI_PROVIDER = "mock";
  process.env.STORAGE_ROOT = storageRoot;
  resetEnvCache();
  resetStorage();

  const redis = await import("@/server/redis");
  await redis.closeRedis();
  queueModule = await import("@/server/queue");
  await queueModule.closeLessonQueue();
  prisma = (await import("@/server/db")).prisma;
  accounts = await import("./helpers/accounts");
  owner = await accounts.createTestUser(prisma);
  share = await import("@/server/services/share-links");
  studentAccess = await import("@/server/services/student-access");
  studentGuard = await import("@/server/student/guard");
  questionnaire = await import("@/server/student/questionnaire");
  game = await import("@/server/student/game");
  lessonData = await import("@/server/student/lesson-data");
  session = await import("@/server/auth/student");
  sessionRoute = await import("@/app/api/s/[token]/session/route");
  codeRoute = await import("@/app/api/s/code/route");
  gameStartRoute = await import("@/app/api/s/[token]/lessons/[lessonId]/game/start/route");
  attemptsRepository = await import("@/server/repositories/attempts");
  classSummary = await import("@/server/student/class-summary");
  accountService = await import("@/server/student/accounts");
  accountCreateRoute = await import("@/app/api/s/[token]/account/create/route");
  accountLoginRoute = await import("@/app/api/s/[token]/account/login/route");
}, 120_000);

afterAll(async () => {
  await queueModule?.closeLessonQueue();
  const redis = await import("@/server/redis");
  await redis.closeRedis();
  await prisma?.$disconnect();
  await rm(storageRoot, { recursive: true, force: true });
  await infra?.stop();
});

async function createLessonFixture(options: { includeEnglish?: boolean } = {}) {
  const includeEnglish = options.includeEnglish ?? true;
  const classroom = await accounts.createOwnedClass(prisma, owner.id, {
    name: `Student ${Math.random()}`,
  });
  const lesson = await prisma.lesson.create({
    data: {
      classId: classroom.id,
      accessCode: nextTestAccessCode(),
      title: "Photosynthesis",
      originalFilename: "photosynthesis.pdf",
      storageKey: `lessons/test/${Math.random()}.pdf`,
      checksum: `student-${Math.random()}`,
      sizeBytes: 100,
      pageCount: 2,
      sourceLocale: "el",
      status: "READY",
      passThreshold: 60,
    },
  });

  for (let index = 0; index < 2; index += 1) {
    await prisma.card.create({
      data: {
        lessonId: lesson.id,
        itemKey: `card-${index + 1}`,
        position: index,
        sourcePage: index + 1,
        translations: {
          create: [
            { locale: "el", prompt: `Κάρτα ${index + 1}`, answer: `Απάντηση ${index + 1}` },
            ...(includeEnglish ? [{ locale: "en", prompt: `Card ${index + 1}`, answer: `Answer ${index + 1}` }] : []),
          ],
        },
      },
    });
  }

  for (const mode of ["QUESTIONNAIRE", "GAME"] as const) {
    const count = mode === "QUESTIONNAIRE" ? 3 : 2;
    for (let index = 0; index < count; index += 1) {
      const options = ["a", "b", "c", "d"].map((id) => ({ id, text: `${mode} option ${id} ${index}` }));
      await prisma.question.create({
        data: {
          lessonId: lesson.id,
          mode,
          itemKey: `${mode}-${index + 1}`,
          position: index,
          type: "MULTIPLE_CHOICE",
          correctOptionId: "a",
          sourcePage: 1,
          translations: {
            create: [
              {
                locale: "el",
                prompt: `Ερώτηση ${mode} ${index + 1}`,
                options,
                explanation: `Εξήγηση ${index + 1}`,
              },
              ...(includeEnglish
                ? [
                    {
                      locale: "en",
                      prompt: `Question ${mode} ${index + 1}`,
                      options,
                      explanation: `Explanation ${index + 1}`,
                    },
                  ]
                : []),
            ],
          },
        },
      });
    }
  }

  return { classroom, lesson };
}

async function addGameQuestions(lessonId: string, count: number) {
  const existing = await prisma.question.count({ where: { lessonId, mode: "GAME" } });
  for (let index = 0; index < count; index += 1) {
    const suffix = `${Date.now()}-${index}-${Math.random().toString(36).slice(2)}`;
    const options = ["a", "b", "c", "d"].map((id) => ({ id, text: `extra option ${id} ${suffix}` }));
    await prisma.question.create({
      data: {
        lessonId,
        mode: "GAME",
        itemKey: `extra-game-${suffix}`,
        position: existing + index,
        type: "MULTIPLE_CHOICE",
        correctOptionId: "a",
        sourcePage: 1,
        translations: {
          create: [
            { locale: "el", prompt: `Extra ερώτηση ${suffix}`, options, explanation: `Extra εξήγηση ${suffix}` },
            { locale: "en", prompt: `Extra question ${suffix}`, options, explanation: `Extra explanation ${suffix}` },
          ],
        },
      },
    });
  }
}

async function addCards(lessonId: string, count: number) {
  const existing = await prisma.card.count({ where: { lessonId } });
  for (let index = 0; index < count; index += 1) {
    const suffix = `${Date.now()}-${index}-${Math.random().toString(36).slice(2)}`;
    await prisma.card.create({
      data: {
        lessonId,
        itemKey: `extra-card-${suffix}`,
        position: existing + index,
        sourcePage: 1,
        translations: {
          create: [
            { locale: "el", prompt: `Extra κάρτα ${suffix}`, answer: `Extra απάντηση ${suffix}` },
            { locale: "en", prompt: `Extra card ${suffix}`, answer: `Extra answer ${suffix}` },
          ],
        },
      },
    });
  }
}

describe("lesson source document", () => {
  it("exposes a share-scoped source URL when the PDF exists", async () => {
    const { lesson } = await createLessonFixture();
    await getStorage().put(lesson.storageKey, new Uint8Array([37, 80, 68, 70]));

    const data = await lessonData.loadLessonForStudent({
      lessonId: lesson.id,
      locale: "el",
      token: "raw-token",
      normalizedStudentName: "maria",
    });

    expect(data?.sourceDocument).toEqual({
      url: `/api/s/raw-token/lessons/${lesson.id}/source`,
      filename: "photosynthesis.pdf",
    });
    expect(data?.sourceDocument?.url).not.toContain(lesson.storageKey);
    expect(JSON.stringify(data)).not.toContain(lesson.storageKey);
  });

  it("returns null when the stored PDF is missing", async () => {
    const { lesson } = await createLessonFixture();
    const data = await lessonData.loadLessonForStudent({
      lessonId: lesson.id,
      locale: "el",
      token: "raw-token",
      normalizedStudentName: "maria",
    });

    expect(data?.sourceDocument).toBeNull();
  });
});

describe("share links", () => {
  it("creates hashed tokens that resolve by raw token", async () => {
    const { lesson } = await createLessonFixture();
    const created = await share.createShareLink(owner.id, { lessonId: lesson.id });
    expect(created.token).toHaveLength(43);
    const stored = await prisma.shareLink.findUniqueOrThrow({ where: { id: created.link.id } });
    expect(stored.tokenHash).not.toBe(created.token);
    expect(stored.token).toBe(created.token);
    const resolved = await share.resolveShareToken(created.token);
    expect(resolved.lessonId).toBe(lesson.id);
  });

  it("lists share links with their token for admin copying", async () => {
    const { lesson } = await createLessonFixture();
    const created = await share.createShareLink(owner.id, { lessonId: lesson.id });
    const listed = await share.listShareLinks(owner.id, { lessonId: lesson.id });
    expect(listed.find((link) => link.id === created.link.id)?.token).toBe(created.token);
  });

  it("denies revoked and expired links", async () => {
    const { lesson } = await createLessonFixture();
    const created = await share.createShareLink(owner.id, { lessonId: lesson.id });
    await share.revokeShareLink(owner.id, created.link.id);
    await expect(share.resolveShareToken(created.token)).rejects.toMatchObject({ code: "invalid_token" });

    const expired = await share.createShareLink(owner.id, {
      lessonId: lesson.id,
      expiresAt: new Date(Date.now() - 60_000).toISOString(),
    });
    await expect(share.resolveShareToken(expired.token)).rejects.toMatchObject({ code: "expired_token" });
  });

  it("rejects share links for another owner's class or lesson", async () => {
    const otherOwner = await accounts.createTestUser(prisma);
    const { classroom, lesson } = await createLessonFixture();

    await expect(
      share.createShareLink(otherOwner.id, { lessonId: lesson.id }),
    ).rejects.toMatchObject({ code: "not_found" });
    await expect(
      share.createShareLink(otherOwner.id, { classId: classroom.id }),
    ).rejects.toMatchObject({ code: "not_found" });
    await expect(
      share.listShareLinks(otherOwner.id, { lessonId: lesson.id }),
    ).rejects.toMatchObject({ code: "not_found" });
  });

  it("scopes class links to the class's ready lessons", async () => {
    const { classroom, lesson } = await createLessonFixture();
    const created = await share.createShareLink(owner.id, { classId: classroom.id });
    const resolved = await share.resolveShareToken(created.token);
    expect(resolved.class?.lessons.map((item) => item.id)).toContain(lesson.id);
  });
});

describe("student access codes", () => {
  it("resolves a lesson number to its lesson without a share link", async () => {
    const { lesson } = await createLessonFixture();
    const resolved = await studentAccess.resolveStudentAccess(lesson.accessCode);

    expect(resolved.kind).toBe("code");
    expect(resolved.lessonId).toBe(lesson.id);
    expect(resolved.classId).toBe(lesson.classId);
    expect(resolved.lesson?.title).toBe("Photosynthesis");
    expect(resolved.class).toBeNull();
  });

  it("rejects an unused number with an invalid-code error", async () => {
    await expect(studentAccess.resolveStudentAccess("999999999")).rejects.toMatchObject({
      code: "invalid_code",
      status: 404,
    });
  });

  it("scopes numeric lesson access to the owning lesson", async () => {
    const first = await createLessonFixture();
    const second = await createLessonFixture();
    const resolved = await studentAccess.resolveStudentAccess(first.lesson.accessCode);

    expect(() => studentGuard.assertLessonInShare(resolved, first.lesson.id)).not.toThrow();
    expect(() => studentGuard.assertLessonInShare(resolved, second.lesson.id)).toThrow();
  });

  it("applies the shared lockout to repeated numeric lookups", async () => {
    const { lesson } = await createLessonFixture();
    const ip = `203.0.113.${Math.floor(Math.random() * 200) + 1}`;

    for (let attempt = 0; attempt < 5; attempt += 1) {
      await expect(
        studentAccess.resolveAccessCodeWithThrottle("999999999", ip),
      ).rejects.toMatchObject({ code: "invalid_code" });
    }
    await expect(
      studentAccess.resolveAccessCodeWithThrottle(lesson.accessCode, ip),
    ).rejects.toMatchObject({ code: "rate_limited" });

    const redis = await import("@/server/redis");
    await redis.getRedis().del(`lesson-code:fail:${ip}`, `lesson-code:lock:${ip}`);

    await expect(
      studentAccess.resolveAccessCodeWithThrottle(lesson.accessCode, ip),
    ).resolves.toMatchObject({ kind: "code", lessonId: lesson.id });
  });

  it("creates a session scoped to the number and rejects another number", async () => {
    const first = await createLessonFixture();
    const second = await createLessonFixture();
    const response = await sessionRoute.POST(
      new Request(`http://localhost:3000/api/s/${first.lesson.accessCode}/session`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "Maria", school: "1ο Γυμνάσιο" }),
      }),
      { params: Promise.resolve({ token: first.lesson.accessCode }) },
    );

    expect(response.status).toBe(200);
    expect(((await response.json()) as { lessonId: string }).lessonId).toBe(first.lesson.id);
    const cookie = response.headers
      .get("set-cookie")
      ?.match(new RegExp(`${session.STUDENT_COOKIE}=([^;]+)`))?.[1];
    expect(cookie).toBeTruthy();

    const request = (identifier: string) =>
      new Request(`http://localhost:3000/api/s/${identifier}/lessons/${first.lesson.id}/deck-view`, {
        method: "POST",
        headers: { cookie: `${session.STUDENT_COOKIE}=${cookie}` },
      });

    await expect(studentGuard.requireStudentContext(request(first.lesson.accessCode), first.lesson.accessCode)).resolves.toMatchObject({
      session: { name: "Maria" },
    });
    await expect(studentGuard.requireStudentContext(request(second.lesson.accessCode), second.lesson.accessCode)).rejects.toMatchObject({
      code: "unauthorized",
    });
  });
});

describe("public code lookup route", () => {
  const request = (code: string, ip: string) =>
    codeRoute.POST(
      new Request("http://localhost:3000/api/s/code", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": ip },
        body: JSON.stringify({ code }),
      }),
    );

  it("rejects malformed numbers before lookup", async () => {
    const response = await request("123", "198.51.100.10");
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ error: { code: "validation_error" } });
  });

  it("returns the lesson id for a valid number", async () => {
    const { lesson } = await createLessonFixture();
    const response = await request(lesson.accessCode, "198.51.100.11");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ lessonId: lesson.id });
  });

  it("reports an unknown number as not found", async () => {
    const response = await request("999999999", "198.51.100.12");
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ error: { code: "code_not_found" } });
  });

  it("locks out after five unknown numbers and blocks a valid number", async () => {
    const { lesson } = await createLessonFixture();
    const ip = "198.51.100.13";
    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect((await request("999999999", ip)).status).toBe(404);
    }

    const blocked = await request(lesson.accessCode, ip);
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBeTruthy();
    expect(await blocked.json()).toMatchObject({
      error: { code: "code_rate_limited", details: { retryAfter: expect.any(Number) } },
    });
  });

  it("clears the failure count after a successful lookup", async () => {
    const { lesson } = await createLessonFixture();
    const ip = "198.51.100.14";
    for (let attempt = 0; attempt < 4; attempt += 1) {
      expect((await request("999999999", ip)).status).toBe(404);
    }
    expect((await request(lesson.accessCode, ip)).status).toBe(200);

    for (let attempt = 0; attempt < 4; attempt += 1) {
      expect((await request("999999999", ip)).status).toBe(404);
    }
    expect((await request(lesson.accessCode, ip)).status).toBe(200);
  });
});

describe("student session", () => {
  it("round-trips and rejects tampered sessions", async () => {
    const token = await session.createStudentSessionToken({
      name: "Maria",
      normalizedName: "maria",
      school: "1ο Γυμνάσιο",
      tokenHash: share.hashShareToken("abc"),
    });
    const parsed = await session.verifyStudentSessionToken(token);
    expect(parsed?.name).toBe("Maria");
    expect(parsed?.school).toBe("1ο Γυμνάσιο");
    expect(await session.verifyStudentSessionToken(`${token}x`)).toBeNull();
  });

  it("round-trips optional account claims and keeps legacy tokens valid", async () => {
    const accountToken = await session.createStudentSessionToken({
      name: "Maria",
      normalizedName: "maria",
      school: "1ο Γυμνάσιο",
      tokenHash: share.hashShareToken("abc"),
      studentAccountId: "acct_1",
      studentId: "12345678",
    });
    const parsed = await session.verifyStudentSessionToken(accountToken);
    expect(parsed).toMatchObject({
      name: "Maria",
      school: "1ο Γυμνάσιο",
      studentAccountId: "acct_1",
      studentId: "12345678",
    });

    const legacyToken = await session.createStudentSessionToken({
      name: "Nikos",
      normalizedName: "nikos",
      school: "2ο Γυμνάσιο",
      tokenHash: share.hashShareToken("abc"),
    });
    const legacy = await session.verifyStudentSessionToken(legacyToken);
    expect(legacy).toMatchObject({ name: "Nikos", school: "2ο Γυμνάσιο" });
    expect(legacy?.studentAccountId).toBeUndefined();
    expect(legacy?.studentId).toBeUndefined();
  });

  it("rejects a session token without a school", async () => {
    const token = await new SignJWT({
      role: "student",
      name: "Maria",
      normalizedName: "maria",
      tokenHash: share.hashShareToken("abc"),
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setIssuer("lessonlab")
      .setAudience("student")
      .setExpirationTime("3600s")
      .sign(new TextEncoder().encode("a".repeat(40)));
    expect(await session.verifyStudentSessionToken(token)).toBeNull();
  });
});

describe("student session route", () => {
  it("requires a valid school and stores it in the session", async () => {
    const { lesson } = await createLessonFixture();
    const link = await share.createShareLink(owner.id, { lessonId: lesson.id });
    const post = (body: unknown) =>
      sessionRoute.POST(
        new Request(`http://localhost:3000/api/s/${link.token}/session`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        }),
        { params: Promise.resolve({ token: link.token }) },
      );

    const accepted = await post({ name: "Maria", school: "  1ο   Γυμνάσιο  " });
    expect(accepted.status).toBe(200);
    const payload = (await accepted.json()) as { name: string; school: string };
    expect(payload).toMatchObject({ name: "Maria", school: "1ο Γυμνάσιο" });
    const acceptedCookies = (
      accepted as unknown as {
        cookies: {
          get(name: string): { value: string; maxAge?: number } | undefined;
        };
      }
    ).cookies;
    const sessionToken = acceptedCookies.get("student_session")?.value;
    expect((await session.verifyStudentSessionToken(sessionToken!))?.school).toBe("1ο Γυμνάσιο");
    expect(acceptedCookies.get("student_name")).toMatchObject({ value: "", maxAge: 0 });
    expect(acceptedCookies.get("student_school")).toMatchObject({ value: "", maxAge: 0 });

    expect((await post({ name: "Maria", school: "   " })).status).toBe(422);
    expect((await post({ name: "Maria", school: "a".repeat(121) })).status).toBe(422);
  });

  it("clears the session and legacy identity cookies on logout", async () => {
    const response = await sessionRoute.DELETE();
    expect(response.status).toBe(200);
    const responseCookies = (
      response as unknown as {
        cookies: { getAll(): Array<{ name: string; maxAge: number }>; get(name: string): { maxAge: number } | undefined };
      }
    ).cookies;
    expect(responseCookies.getAll().map((cookie) => cookie.name)).toEqual(
      expect.arrayContaining(["student_session", "student_name", "student_school"]),
    );
    expect(responseCookies.get("student_session")?.maxAge).toBe(0);
    expect(responseCookies.get("student_name")?.maxAge).toBe(0);
    expect(responseCookies.get("student_school")?.maxAge).toBe(0);
  });
});

describe("questionnaire class summary data", () => {
  it("reads only completed questionnaire percentages for the lesson", async () => {
    const { lesson } = await createLessonFixture();
    const attemptBase = {
      lessonId: lesson.id,
      studentName: "Maria",
      normalizedStudentName: "maria",
      studentSchool: "Test School",
      locale: "el",
      score: 4,
      maxScore: 5,
      percentage: 80,
      passed: true,
      durationMs: 1000,
    };

    await prisma.attempt.create({ data: { ...attemptBase, mode: "QUESTIONNAIRE", completedAt: new Date() } });
    await prisma.attempt.create({ data: { ...attemptBase, mode: "QUESTIONNAIRE", completedAt: null } });
    await prisma.attempt.create({ data: { ...attemptBase, mode: "GAME", completedAt: new Date() } });
    await prisma.attemptDraft.create({
      data: {
        lessonId: lesson.id,
        normalizedStudentName: "maria",
        locale: "el",
        answers: {},
        expiresAt: new Date(Date.now() + 60_000),
      },
    });

    const percentages = await attemptsRepository.listCompletedQuestionnairePercentages(lesson.id);
    expect(percentages).toEqual([80]);
  });

  it("computes aggregate statistics and bands from completed attempts, counting retakes", async () => {
    const { lesson } = await createLessonFixture();
    const percentages = [100, 75, 50, 20];
    for (const [index, percentage] of percentages.entries()) {
      await prisma.attempt.create({
        data: {
          lessonId: lesson.id,
          studentName: "Maria",
          normalizedStudentName: "maria",
          mode: "QUESTIONNAIRE",
          locale: "el",
          score: Math.round(percentage / 20),
          maxScore: 5,
          percentage,
          passed: percentage >= 60,
          durationMs: 1000,
          completedAt: new Date(Date.now() + index),
        },
      });
    }

    const summary = await classSummary.getLessonQuestionnaireSummary(lesson.id, 75);
    expect(summary).not.toBeNull();
    expect(summary?.attempts).toBe(4);
    expect(summary?.average).toBe(61);
    expect(summary?.highest).toBe(100);
    expect(summary?.lowest).toBe(20);
    expect(summary?.currentBand).toBe("60-79");
    expect(summary?.distribution).toEqual([
      { band: "0-19", count: 0 },
      { band: "20-39", count: 1 },
      { band: "40-59", count: 1 },
      { band: "60-79", count: 1 },
      { band: "80-100", count: 1 },
    ]);
  });

  it("suppresses the summary below three completed attempts", async () => {
    const { lesson } = await createLessonFixture();
    await prisma.attempt.create({
      data: {
        lessonId: lesson.id,
        studentName: "Maria",
        normalizedStudentName: "maria",
        mode: "QUESTIONNAIRE",
        locale: "el",
        score: 3,
        maxScore: 5,
        percentage: 60,
        passed: true,
        durationMs: 1000,
        completedAt: new Date(),
      },
    });
    await prisma.attempt.create({
      data: {
        lessonId: lesson.id,
        studentName: "Nikos",
        normalizedStudentName: "nikos",
        mode: "QUESTIONNAIRE",
        locale: "el",
        score: 4,
        maxScore: 5,
        percentage: 80,
        passed: true,
        durationMs: 1000,
        completedAt: new Date(),
      },
    });

    expect(await classSummary.getLessonQuestionnaireSummary(lesson.id, 60)).toBeNull();
  });
});

describe("questionnaire grading", () => {
  it("grades answers, returns feedback, and allows retakes with idempotent submissions", async () => {
    const { lesson } = await createLessonFixture();
    const questions = await prisma.question.findMany({ where: { lessonId: lesson.id, mode: "QUESTIONNAIRE" }, orderBy: { position: "asc" } });
    const result = await questionnaire.submitQuestionnaire({
      lessonId: lesson.id,
      studentName: "Maria",
      normalizedStudentName: "maria",
      studentSchool: "Test School",
      locale: "en",
      answers: questions.map((question) => ({ questionId: question.id, optionId: "a" })),
      durationMs: 5000,
      idempotencyKey: "submit-1",
      passThreshold: 60,
    });
    expect(result.score).toBe(3);
    expect(result.percentage).toBe(100);
    expect(result.feedback).toHaveLength(3);
    const stored = await prisma.attempt.findUniqueOrThrow({ where: { id: result.attemptId } });
    expect(stored.studentSchool).toBe("Test School");

    const duplicate = await questionnaire.submitQuestionnaire({
      lessonId: lesson.id,
      studentName: "Maria",
      normalizedStudentName: "maria",
      studentSchool: "Test School",
      locale: "en",
      answers: [],
      durationMs: 1,
      idempotencyKey: "submit-1",
      passThreshold: 60,
    });
    expect(duplicate.attemptId).toBe(result.attemptId);
    expect(duplicate.score).toBe(3);

    const secondAttempt = await questionnaire.submitQuestionnaire({
      lessonId: lesson.id,
      studentName: "Maria",
      normalizedStudentName: "maria",
      studentSchool: "Test School",
      locale: "en",
      answers: questions.map((question) => ({ questionId: question.id, optionId: "a" })),
      durationMs: 1,
      idempotencyKey: "submit-2",
      passThreshold: 60,
    });
    expect(secondAttempt.attemptId).not.toBe(result.attemptId);
  });

  it("keeps the school supplied for each attempt", async () => {
    const { lesson } = await createLessonFixture();
    const questions = await prisma.question.findMany({ where: { lessonId: lesson.id, mode: "QUESTIONNAIRE" }, orderBy: { position: "asc" } });
    const submit = (school: string, idempotencyKey: string) =>
      questionnaire.submitQuestionnaire({
        lessonId: lesson.id,
        studentName: "Sofia",
        normalizedStudentName: "sofia",
        studentSchool: school,
        locale: "el",
        answers: [{ questionId: questions[0].id, optionId: "a" }],
        durationMs: 1000,
        idempotencyKey,
        passThreshold: 60,
      });

    const first = await submit("School A", "school-1");
    const second = await submit("School B", "school-2");
    const rows = await prisma.attempt.findMany({
      where: { lessonId: lesson.id, normalizedStudentName: "sofia" },
      orderBy: { createdAt: "asc" },
      select: { id: true, studentSchool: true },
    });
    expect(rows.map((row) => row.studentSchool)).toEqual(["School A", "School B"]);
    expect(rows.find((row) => row.id === first.attemptId)?.studentSchool).toBe("School A");
    expect(rows.find((row) => row.id === second.attemptId)?.studentSchool).toBe("School B");
  });

  it("allows retakes with a new attempt and keeps idempotent submissions", async () => {
    const { lesson } = await createLessonFixture();
    const questions = await prisma.question.findMany({ where: { lessonId: lesson.id, mode: "QUESTIONNAIRE" }, orderBy: { position: "asc" } });
    const first = await questionnaire.submitQuestionnaire({
      lessonId: lesson.id,
      studentName: "Nikos",
      normalizedStudentName: "nikos",
      studentSchool: "Test School",
      locale: "el",
      answers: [{ questionId: questions[0].id, optionId: "a" }],
      durationMs: 1000,
      idempotencyKey: "retake-1",
      passThreshold: 60,
    });
    expect(first.score).toBe(1);
    expect(first.percentage).toBe(33);

    const same = await questionnaire.submitQuestionnaire({
      lessonId: lesson.id,
      studentName: "Nikos",
      normalizedStudentName: "nikos",
      studentSchool: "Test School",
      locale: "el",
      answers: [{ questionId: questions[0].id, optionId: "b" }],
      durationMs: 1000,
      idempotencyKey: "retake-1",
      passThreshold: 60,
    });
    expect(same.attemptId).toBe(first.attemptId);

    const newAttempt = await questionnaire.submitQuestionnaire({
      lessonId: lesson.id,
      studentName: "Nikos",
      normalizedStudentName: "nikos",
      studentSchool: "Test School",
      locale: "el",
      answers: questions.map((question) => ({ questionId: question.id, optionId: "a" })),
      durationMs: 1000,
      idempotencyKey: "retake-2",
      passThreshold: 60,
    });
    expect(newAttempt.attemptId).not.toBe(first.attemptId);
  });

  it("returns the same class summary from submission and a reloaded result", async () => {
    const { lesson } = await createLessonFixture();
    const questions = await prisma.question.findMany({
      where: { lessonId: lesson.id, mode: "QUESTIONNAIRE" },
      orderBy: { position: "asc" },
    });

    for (const [name, normalizedName, percentage] of [
      ["Nikos", "nikos", 60],
      ["Eleni", "eleni", 20],
    ] as const) {
      await prisma.attempt.create({
        data: {
          lessonId: lesson.id,
          studentName: name,
          normalizedStudentName: normalizedName,
          studentSchool: "Test School",
          mode: "QUESTIONNAIRE",
          locale: "el",
          score: Math.round((percentage / 100) * questions.length),
          maxScore: questions.length,
          percentage,
          passed: percentage >= 60,
          durationMs: 1000,
          completedAt: new Date(),
        },
      });
    }

    const submitted = await questionnaire.submitQuestionnaire({
      lessonId: lesson.id,
      studentName: "Maria",
      normalizedStudentName: "maria",
      studentSchool: "Test School",
      locale: "el",
      answers: questions.map((question) => ({ questionId: question.id, optionId: "a" })),
      durationMs: 1000,
      idempotencyKey: "class-summary-1",
      passThreshold: 60,
    });

    expect(submitted.classSummary).toEqual({
      attempts: 3,
      average: 60,
      highest: 100,
      lowest: 20,
      distribution: [
        { band: "0-19", count: 0 },
        { band: "20-39", count: 1 },
        { band: "40-59", count: 0 },
        { band: "60-79", count: 1 },
        { band: "80-100", count: 1 },
      ],
      currentBand: "80-100",
    });

    const loaded = await lessonData.loadLessonForStudent({
      lessonId: lesson.id,
      locale: "el",
      token: "test-token",
      normalizedStudentName: "maria",
    });
    expect(loaded?.existingResult?.classSummary).toEqual(submitted.classSummary);

    const summaryPayload = JSON.stringify(submitted.classSummary);
    expect(summaryPayload).not.toContain("Maria");
    expect(summaryPayload).not.toContain("maria");
    expect(summaryPayload).not.toContain("Nikos");
    expect(summaryPayload).not.toContain("nikos");
    expect(summaryPayload).not.toContain("Eleni");
    expect(summaryPayload).not.toContain("eleni");
    expect(summaryPayload).not.toContain("attemptId");
    expect(summaryPayload).not.toContain("studentName");
    expect(summaryPayload).not.toContain("normalizedStudentName");
    expect(summaryPayload).not.toContain("answers");
    expect(Object.keys(submitted.classSummary ?? {}).sort()).toEqual(
      ["attempts", "average", "currentBand", "distribution", "highest", "lowest"].sort(),
    );
  });
});

describe("millionaire game", () => {
  it("never exposes answer keys in active state and supports lifelines, resume, and review", async () => {
    const { lesson } = await createLessonFixture();
    const started = await game.startGame({
      lessonId: lesson.id,
      studentName: "Maria",
      normalizedStudentName: "maria",
      studentSchool: "Test School",
      locale: "en",
    });
    expect(started.status).toBe("ACTIVE");
    expect((await prisma.attempt.findUniqueOrThrow({ where: { id: started.attemptId } })).studentSchool).toBe(
      "Test School",
    );
    const activeJson = JSON.stringify(started);
    expect(activeJson).not.toContain("correctOptionId");
    expect(activeJson).not.toContain("explanation");
    const firstQuestion = (started as Extract<typeof started, { status: "ACTIVE" }>).question!;

    const resumed = await game.startGame({
      lessonId: lesson.id,
      studentName: "Maria",
      normalizedStudentName: "maria",
      studentSchool: "Test School",
      locale: "en",
    });
    expect(resumed.attemptId).toBe(started.attemptId);

    const lifeline = await game.consumeLifeline({
      attemptId: started.attemptId,
      lessonId: lesson.id,
      normalizedStudentName: "maria",
      lifeline: "fiftyFifty",
      locale: "en",
    });
    expect(lifeline.removedOptionIds?.length).toBe(2);
    await expect(
      game.consumeLifeline({
        attemptId: started.attemptId,
        lessonId: lesson.id,
        normalizedStudentName: "maria",
        lifeline: "fiftyFifty",
        locale: "en",
      }),
    ).rejects.toMatchObject({ code: "lifeline_used" });

    const correct = await game.answerGame({
      attemptId: started.attemptId,
      lessonId: lesson.id,
      normalizedStudentName: "maria",
      questionId: firstQuestion.id,
      optionId: "a",
      locale: "en",
    });
    expect(correct.result.isCorrect).toBe(true);
    expect(correct.state.status).toBe("ACTIVE");
    const correctState = correct.state as Extract<typeof correct.state, { status: "ACTIVE" }>;
    expect(correctState.score).toBe(1);

    const second = correctState.question!;
    const wrong = await game.answerGame({
      attemptId: started.attemptId,
      lessonId: lesson.id,
      normalizedStudentName: "maria",
      questionId: second.id,
      optionId: "b",
      locale: "en",
    });
    expect(wrong.state.status).toBe("ENDED");
    if (wrong.state.status === "ENDED") {
      expect(wrong.state.score).toBe(1);
      expect(wrong.state.review).toHaveLength(2);
      expect(wrong.state.review[1].correctOptionId).toBe("a");
    }
  });

  it("expires an abandoned session and starts a new one", async () => {
    const { lesson } = await createLessonFixture();
    const started = await game.startGame({
      lessonId: lesson.id,
      studentName: "Eleni",
      normalizedStudentName: "eleni",
      studentSchool: "Test School",
      locale: "el",
    });
    await prisma.attempt.update({
      where: { id: started.attemptId },
      data: { lastActivityAt: new Date(Date.now() - 5 * 60 * 60 * 1000) },
    });
    const restarted = await game.startGame({
      lessonId: lesson.id,
      studentName: "Eleni",
      normalizedStudentName: "eleni",
      studentSchool: "Test School",
      locale: "el",
    });
    expect(restarted.attemptId).not.toBe(started.attemptId);
    expect((await prisma.attempt.findUniqueOrThrow({ where: { id: started.attemptId } })).gameStatus).toBe("ENDED");
  });
});

describe("speed round", () => {
  it("awards more points to earlier correct answers and never exposes answer keys", async () => {
    const { lesson } = await createLessonFixture();
    const fast = await game.startGame({
      lessonId: lesson.id,
      studentName: "Fast",
      normalizedStudentName: "fast",
      studentSchool: "Test School",
      locale: "en",
      kind: "SPEED_ROUND",
    });
    expect(fast.kind).toBe("SPEED_ROUND");
    expect(fast.status).toBe("ACTIVE");
    const activeJson = JSON.stringify(fast);
    expect(activeJson).not.toContain("correctOptionId");
    expect(activeJson).not.toContain("explanation");

    const fastQuestion = (fast as Extract<typeof fast, { status: "ACTIVE" }>).question!;
    await prisma.attempt.update({
      where: { id: fast.attemptId },
      data: {
        state: {
          questionStartedAt: new Date().toISOString(),
          deadlineAt: new Date(Date.now() + 14_000).toISOString(),
        },
      },
    });
    const fastAnswer = (await game.answerGame({
      attemptId: fast.attemptId,
      lessonId: lesson.id,
      normalizedStudentName: "fast",
      questionId: fastQuestion.id,
      optionId: "a",
      locale: "en",
    })) as any;
    expect(fastAnswer.result.isCorrect).toBe(true);
    expect(fastAnswer.result.points).toBeGreaterThan(100);

    const slow = await game.startGame({
      lessonId: lesson.id,
      studentName: "Slow",
      normalizedStudentName: "slow",
      studentSchool: "Test School",
      locale: "en",
      kind: "SPEED_ROUND",
    });
    const slowQuestion = (slow as Extract<typeof slow, { status: "ACTIVE" }>).question!;
    await prisma.attempt.update({
      where: { id: slow.attemptId },
      data: {
        state: {
          questionStartedAt: new Date().toISOString(),
          deadlineAt: new Date(Date.now() + 1_000).toISOString(),
        },
      },
    });
    const slowAnswer = (await game.answerGame({
      attemptId: slow.attemptId,
      lessonId: lesson.id,
      normalizedStudentName: "slow",
      questionId: slowQuestion.id,
      optionId: "a",
      locale: "en",
    })) as any;
    expect(slowAnswer.result.points).toBeLessThan(fastAnswer.result.points);
  });

  it("ends on a missed deadline and does not store a late answer", async () => {
    const { lesson } = await createLessonFixture();
    const started = await game.startGame({
      lessonId: lesson.id,
      studentName: "Late",
      normalizedStudentName: "late",
      studentSchool: "Test School",
      locale: "en",
      kind: "SPEED_ROUND",
    });
    const question = (started as Extract<typeof started, { status: "ACTIVE" }>).question!;
    await prisma.attempt.update({
      where: { id: started.attemptId },
      data: {
        state: {
          questionStartedAt: new Date(Date.now() - 20_000).toISOString(),
          deadlineAt: new Date(Date.now() - 5_000).toISOString(),
        },
      },
    });

    const late = await game.answerGame({
      attemptId: started.attemptId,
      lessonId: lesson.id,
      normalizedStudentName: "late",
      questionId: question.id,
      optionId: "a",
      locale: "en",
    });
    expect((late.result as { timedOut?: boolean }).timedOut).toBe(true);
    expect(late.state.status).toBe("ENDED");
    expect(await prisma.attemptAnswer.count({ where: { attemptId: started.attemptId } })).toBe(0);
  });

  it("rejects a duplicate answer without changing the score", async () => {
    const { lesson } = await createLessonFixture();
    const started = await game.startGame({
      lessonId: lesson.id,
      studentName: "Double",
      normalizedStudentName: "double",
      studentSchool: "Test School",
      locale: "en",
      kind: "SPEED_ROUND",
    });
    const question = (started as Extract<typeof started, { status: "ACTIVE" }>).question!;
    await prisma.attemptAnswer.create({
      data: {
        attemptId: started.attemptId,
        questionId: question.id,
        selectedOptionId: "b",
        isCorrect: false,
      },
    });

    await expect(
      game.answerGame({
        attemptId: started.attemptId,
        lessonId: lesson.id,
        normalizedStudentName: "double",
        questionId: question.id,
        optionId: "a",
        locale: "en",
      }),
    ).rejects.toMatchObject({ code: "already_answered" });
    expect((await prisma.attempt.findUniqueOrThrow({ where: { id: started.attemptId } })).score).toBe(0);
  });
});

describe("survival game", () => {
  it("tracks lives and streaks, then ends at zero lives", async () => {
    const { lesson } = await createLessonFixture();
    await addGameQuestions(lesson.id, 3);
    const started = await game.startGame({
      lessonId: lesson.id,
      studentName: "Survivor",
      normalizedStudentName: "survivor",
      studentSchool: "Test School",
      locale: "en",
      kind: "SURVIVAL",
    });
    expect(started.kind).toBe("SURVIVAL");
    expect(started.status).toBe("ACTIVE");
    expect(started.lives).toBe(3);
    expect(started.streak).toBe(0);
    expect(JSON.stringify(started)).not.toContain("correctOptionId");

    const order = (await prisma.attempt.findUniqueOrThrow({ where: { id: started.attemptId } })).questionOrder;
    const resumed = await game.startGame({
      lessonId: lesson.id,
      studentName: "Survivor",
      normalizedStudentName: "survivor",
      studentSchool: "Test School",
      locale: "en",
      kind: "SURVIVAL",
    });
    expect(resumed.attemptId).toBe(started.attemptId);
    expect((await prisma.attempt.findUniqueOrThrow({ where: { id: resumed.attemptId } })).questionOrder).toEqual(order);

    let state: any = started;
    const firstQuestion = (state as Extract<typeof started, { status: "ACTIVE" }>).question!;
    const correct = await game.answerGame({
      attemptId: started.attemptId,
      lessonId: lesson.id,
      normalizedStudentName: "survivor",
      questionId: firstQuestion.id,
      optionId: "a",
      locale: "en",
    });
    state = correct.state;
    expect((state as Extract<typeof started, { status: "ACTIVE" }>).score).toBe(1);
    expect((state as Extract<typeof started, { status: "ACTIVE" }>).streak).toBe(1);
    expect((state as Extract<typeof started, { status: "ACTIVE" }>).bestStreak).toBe(1);

    for (let index = 0; index < 3; index += 1) {
      const active = state as Extract<typeof started, { status: "ACTIVE" }>;
      const question = active.question!;
      const wrong = await game.answerGame({
        attemptId: started.attemptId,
        lessonId: lesson.id,
        normalizedStudentName: "survivor",
        questionId: question.id,
        optionId: "b",
        locale: "en",
      });
      state = wrong.state;
    }

    expect(state.status).toBe("ENDED");
    expect(state.lives).toBe(0);
    expect(state.bestStreak).toBe(1);
    expect(state.review.length).toBeGreaterThan(0);
  });

  it("completes when the question bank is exhausted", async () => {
    const { lesson } = await createLessonFixture();
    await addGameQuestions(lesson.id, 3);
    let state: any = await game.startGame({
      lessonId: lesson.id,
      studentName: "Exhaust",
      normalizedStudentName: "exhaust",
      studentSchool: "Test School",
      locale: "en",
      kind: "SURVIVAL",
    });

    for (let index = 0; index < 5 && state.status === "ACTIVE"; index += 1) {
      const active = state as Extract<typeof state, { status: "ACTIVE" }>;
      const answer = await game.answerGame({
        attemptId: state.attemptId,
        lessonId: lesson.id,
        normalizedStudentName: "exhaust",
        questionId: active.question!.id,
        optionId: "a",
        locale: "en",
      });
      state = answer.state as typeof state;
    }

    expect(state.status).toBe("COMPLETED");
    expect((state as Extract<typeof state, { status: "COMPLETED" }>).percentage).toBe(100);
  });

  it("rejects Millionaire lifelines", async () => {
    const { lesson } = await createLessonFixture();
    const started = await game.startGame({
      lessonId: lesson.id,
      studentName: "NoLife",
      normalizedStudentName: "nolife",
      studentSchool: "Test School",
      locale: "en",
      kind: "SURVIVAL",
    });

    await expect(
      game.consumeLifeline({
        attemptId: started.attemptId,
        lessonId: lesson.id,
        normalizedStudentName: "nolife",
        lifeline: "fiftyFifty",
        locale: "en",
      }),
    ).rejects.toMatchObject({ code: "invalid_action" });
  });
});

describe("memory match", () => {
  it("matches pairs, counts moves, resumes, and completes as practice", async () => {
    const { lesson } = await createLessonFixture();
    await addCards(lesson.id, 2);
    const started: any = await game.startGame({
      lessonId: lesson.id,
      studentName: "Memory",
      normalizedStudentName: "memory",
      studentSchool: "Test School",
      locale: "en",
      kind: "MEMORY_MATCH",
    });
    expect(started.kind).toBe("MEMORY_MATCH");
    expect(started.status).toBe("ACTIVE");
    expect(started.pairs).toBe(4);
    expect(started.tiles).toHaveLength(8);
    expect(JSON.stringify(started)).not.toContain("cardId");

    const initial = await prisma.attempt.findUniqueOrThrow({ where: { id: started.attemptId } });
    const initialState = initial.state as unknown as MemoryState;
    const pair = initialState.tiles.filter((tile) => tile.cardId === initialState.tiles[0].cardId);
    const matched: any = await game.flipMemoryTiles({
      attemptId: started.attemptId,
      lessonId: lesson.id,
      normalizedStudentName: "memory",
      tileIds: [pair[0].id, pair[1].id],
      turnId: "turn-1",
      locale: "en",
    });
    expect(matched.result.match).toBe(true);
    expect(matched.result.moves).toBe(1);
    expect(matched.state.status).toBe("ACTIVE");
    expect(matched.state.matchedCount).toBe(1);

    const repeated = await game.flipMemoryTiles({
      attemptId: started.attemptId,
      lessonId: lesson.id,
      normalizedStudentName: "memory",
      tileIds: [pair[0].id, pair[1].id],
      turnId: "turn-1",
      locale: "en",
    });
    expect((repeated.result as { repeated?: boolean }).repeated).toBe(true);
    expect((await prisma.attempt.findUniqueOrThrow({ where: { id: started.attemptId } })).state).toMatchObject({
      moves: 1,
    });

    const afterFirst = await prisma.attempt.findUniqueOrThrow({ where: { id: started.attemptId } });
    const stateAfterFirst = afterFirst.state as unknown as MemoryState;
    const unmatched = stateAfterFirst.tiles.filter((tile) => !stateAfterFirst.matchedTileIds.includes(tile.id));
    const mismatch = unmatched.find((tile) => tile.cardId !== unmatched[0].cardId)!;
    const mismatched: any = await game.flipMemoryTiles({
      attemptId: started.attemptId,
      lessonId: lesson.id,
      normalizedStudentName: "memory",
      tileIds: [unmatched[0].id, mismatch.id],
      turnId: "turn-2",
      locale: "en",
    });
    expect(mismatched.result.match).toBe(false);
    expect(mismatched.result.moves).toBe(2);

    await expect(
      game.flipMemoryTiles({
        attemptId: started.attemptId,
        lessonId: lesson.id,
        normalizedStudentName: "memory",
        tileIds: [unmatched[0].id, unmatched[0].id],
        turnId: "turn-invalid",
        locale: "en",
      }),
    ).rejects.toMatchObject({ code: "invalid_turn" });

    const resumed: any = await game.startGame({
      lessonId: lesson.id,
      studentName: "Memory",
      normalizedStudentName: "memory",
      studentSchool: "Test School",
      locale: "en",
      kind: "MEMORY_MATCH",
    });
    expect(resumed.attemptId).toBe(started.attemptId);
    expect(resumed.matchedCount).toBe(1);

    let state: any = resumed;
    let turn = 3;
    while (state.status === "ACTIVE") {
      const current = await prisma.attempt.findUniqueOrThrow({ where: { id: started.attemptId } });
      const currentState = current.state as unknown as MemoryState;
      const available = currentState.tiles.filter((tile) => !currentState.matchedTileIds.includes(tile.id));
      const first = available[0];
      const second = available.find((tile) => tile.cardId === first.cardId && tile.id !== first.id)!;
      const flipped: any = await game.flipMemoryTiles({
        attemptId: started.attemptId,
        lessonId: lesson.id,
        normalizedStudentName: "memory",
        tileIds: [first.id, second.id],
        turnId: `turn-${turn}`,
        locale: "en",
      });
      state = flipped.state;
      turn += 1;
    }

    expect(state.status).toBe("COMPLETED");
    expect(state.percentage).toBe(100);
    expect(state.practice).toBe(true);
    expect(JSON.stringify(state)).not.toContain("cardId");

    const replay = await game.startGame({
      lessonId: lesson.id,
      studentName: "Memory",
      normalizedStudentName: "memory",
      studentSchool: "Test School",
      locale: "en",
      kind: "MEMORY_MATCH",
    });
    expect(replay.attemptId).not.toBe(started.attemptId);
  });

  it("ends a board whose selected card was removed", async () => {
    const { lesson } = await createLessonFixture();
    await addCards(lesson.id, 2);
    const started = await game.startGame({
      lessonId: lesson.id,
      studentName: "Deleted",
      normalizedStudentName: "deleted",
      studentSchool: "Test School",
      locale: "en",
      kind: "MEMORY_MATCH",
    });
    const attempt = await prisma.attempt.findUniqueOrThrow({ where: { id: started.attemptId } });
    const state = attempt.state as unknown as MemoryState;
    await prisma.card.delete({ where: { id: state.tiles[0].cardId } });

    const ended = await game.getGameState(started.attemptId, "deleted", lesson.id, "en");
    expect(ended.status).toBe("ENDED");
    expect((ended as { reason?: string }).reason).toBe("content_changed");
  });
});

describe("arcade session isolation", () => {
  it("keeps game kinds independent, enforces ownership, and expires each kind", async () => {
    const { lesson } = await createLessonFixture();
    const millionaire = await game.startGame({
      lessonId: lesson.id,
      studentName: "Both",
      normalizedStudentName: "both",
      studentSchool: "Test School",
      locale: "en",
    });
    const survival = await game.startGame({
      lessonId: lesson.id,
      studentName: "Both",
      normalizedStudentName: "both",
      studentSchool: "Test School",
      locale: "en",
      kind: "SURVIVAL",
    });
    expect(survival.attemptId).not.toBe(millionaire.attemptId);

    await expect(game.getGameState(millionaire.attemptId, "someone-else", lesson.id, "en")).rejects.toMatchObject({
      code: "not_found",
    });
    await expect(
      game.flipMemoryTiles({
        attemptId: survival.attemptId,
        lessonId: lesson.id,
        normalizedStudentName: "both",
        tileIds: ["a", "b"],
        turnId: "turn",
        locale: "en",
      }),
    ).rejects.toMatchObject({ code: "invalid_action" });

    await prisma.attempt.update({
      where: { id: survival.attemptId },
      data: { lastActivityAt: new Date(Date.now() - 5 * 60 * 60 * 1000) },
    });
    const restarted = await game.startGame({
      lessonId: lesson.id,
      studentName: "Both",
      normalizedStudentName: "both",
      studentSchool: "Test School",
      locale: "en",
      kind: "SURVIVAL",
    });
    expect(restarted.attemptId).not.toBe(survival.attemptId);
    expect((await prisma.attempt.findUniqueOrThrow({ where: { id: survival.attemptId } })).gameStatus).toBe("ENDED");
    expect((await prisma.attempt.findUniqueOrThrow({ where: { id: millionaire.attemptId } })).gameStatus).toBe("ACTIVE");
  });

  it("rejects Memory Match without enough cards", async () => {
    const { lesson } = await createLessonFixture();
    await prisma.card.deleteMany({ where: { lessonId: lesson.id } });
    await expect(
      game.startGame({
        lessonId: lesson.id,
        studentName: "NoCards",
        normalizedStudentName: "nocards",
        studentSchool: "Test School",
        locale: "en",
        kind: "MEMORY_MATCH",
      }),
    ).rejects.toMatchObject({ code: "no_cards" });
  });
});

describe("millionaire game start errors", () => {
  it("rejects a lesson that is not ready", async () => {
    const { lesson } = await createLessonFixture();
    await prisma.lesson.update({ where: { id: lesson.id }, data: { status: "GENERATING" } });

    await expect(
      game.startGame({
        lessonId: lesson.id,
        studentName: "Maria",
        normalizedStudentName: "maria",
        studentSchool: "Test School",
        locale: "el",
      }),
    ).rejects.toMatchObject({ code: "not_ready" });
  });

  it("rejects a ready lesson with no game questions", async () => {
    const { lesson } = await createLessonFixture();
    await prisma.question.deleteMany({ where: { lessonId: lesson.id, mode: "GAME" } });

    await expect(
      game.startGame({
        lessonId: lesson.id,
        studentName: "Maria",
        normalizedStudentName: "maria",
        studentSchool: "Test School",
        locale: "el",
      }),
    ).rejects.toMatchObject({ code: "no_game" });
  });

  it("requires a matching student session on the start route", async () => {
    const { lesson } = await createLessonFixture();
    const link = await share.createShareLink(owner.id, { lessonId: lesson.id });

    const response = await gameStartRoute.POST(
      new Request(`http://localhost:3000/api/s/${link.token}/lessons/${lesson.id}/game/start`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ locale: "el" }),
      }),
      { params: Promise.resolve({ token: link.token, lessonId: lesson.id }) },
    );

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: { code: "unauthorized" } });
    expect(await prisma.attempt.count({ where: { lessonId: lesson.id, mode: "GAME" } })).toBe(0);
  });
});

describe("lesson summary data", () => {
  it("returns the summary variant for the selected locale", async () => {
    const { lesson } = await createLessonFixture();
    await prisma.lesson.update({
      where: { id: lesson.id },
      data: { summary: { el: "Ελληνική σύνοψη", en: "English summary" } },
    });

    const data = await lessonData.loadLessonForStudent({
      lessonId: lesson.id,
      locale: "en",
      token: "test-token",
      normalizedStudentName: "maria",
    });

    expect(data?.summary).toEqual({ text: "English summary" });
    expect(data?.fallbackUsed).toBe(false);
  });

  it("returns no summary when the lesson has none", async () => {
    const { lesson } = await createLessonFixture();
    const data = await lessonData.loadLessonForStudent({
      lessonId: lesson.id,
      locale: "en",
      token: "test-token",
      normalizedStudentName: "maria",
    });

    expect(data?.summary).toBeNull();
  });

  it("falls back to the primary language when the selected variant is unavailable", async () => {
    const { lesson } = await createLessonFixture();
    await prisma.lesson.update({
      where: { id: lesson.id },
      data: { summary: { el: "Ελληνική σύνοψη" } },
    });

    const data = await lessonData.loadLessonForStudent({
      lessonId: lesson.id,
      locale: "en",
      token: "test-token",
      normalizedStudentName: "maria",
    });

    expect(data?.summary).toEqual({ text: "Ελληνική σύνοψη" });
    expect(data?.fallbackUsed).toBe(true);
  });
});

describe("student content", () => {
  it("exposes only approved resources in stable order", async () => {
    const { lesson } = await createLessonFixture();
    await prisma.lessonResource.createMany({
      data: [
        {
          lessonId: lesson.id,
          kind: "LINK",
          status: "APPROVED",
          source: "MANUAL",
          title: "Second",
          description: "Second description",
          url: "https://example.com/second",
          fingerprint: `student-resource-second-${lesson.id}`,
          position: 2,
        },
        {
          lessonId: lesson.id,
          kind: "YOUTUBE",
          status: "APPROVED",
          source: "TEXT",
          title: "First",
          url: "https://youtu.be/dQw4w9WgXcQ",
          youtubeId: "dQw4w9WgXcQ",
          sourcePage: 1,
          fingerprint: `student-resource-first-${lesson.id}`,
          position: 1,
        },
        {
          lessonId: lesson.id,
          kind: "LINK",
          status: "SUGGESTED",
          source: "AI",
          title: "Suggested",
          url: "https://example.com/suggested",
          fingerprint: `student-resource-suggested-${lesson.id}`,
          position: 3,
        },
        {
          lessonId: lesson.id,
          kind: "LINK",
          status: "DISMISSED",
          source: "ANNOTATION",
          title: "Dismissed",
          url: "https://example.com/dismissed",
          fingerprint: `student-resource-dismissed-${lesson.id}`,
          position: 4,
        },
      ],
    });

    await prisma.lesson.update({
      where: { id: lesson.id },
      data: { topics: { el: ["Μυστικό θέμα"], en: ["Secret topic"] }, topicsEdited: true },
    });

    const data = await lessonData.loadLessonForStudent({
      lessonId: lesson.id,
      locale: "en",
      token: "test-token",
      normalizedStudentName: "maria",
    });

    expect(data?.lesson).not.toHaveProperty("topics");
    expect(JSON.stringify(data)).not.toContain("Secret topic");
    expect(data?.resources.map((resource) => resource.title)).toEqual(["First", "Second"]);
    expect(data?.resources[0]).toMatchObject({
      kind: "YOUTUBE",
      youtubeId: "dQw4w9WgXcQ",
      sourcePage: 1,
    });
    const serialized = JSON.stringify(data?.resources);
    expect(serialized).not.toContain("fingerprint");
    expect(serialized).not.toContain("SUGGESTED");
    expect(serialized).not.toContain("DISMISSED");
  });

  it("does not expose questionnaire answer keys and falls back to the primary locale", async () => {
    const { lesson } = await createLessonFixture({ includeEnglish: false });
    const data = await lessonData.loadLessonForStudent({
      lessonId: lesson.id,
      locale: "en",
      token: "test-token",
      normalizedStudentName: "maria",
    });
    expect(data?.fallbackUsed).toBe(true);
    expect(data?.questionnaire[0].prompt).toContain("Ερώτηση");
    expect(JSON.stringify(data?.questionnaire)).not.toContain("correctOptionId");
    expect(JSON.stringify(data?.questionnaire)).not.toContain("explanation");
  });
});

class AccountRateLimitStore {
  values = new Map<string, number>();
  expirations = new Map<string, number>();

  async get(key: string) {
    return this.expirations.has(key) && this.expirations.get(key)! < Date.now()
      ? null
      : String(this.values.get(key) ?? 0);
  }
  async incr(key: string) {
    const value = (this.values.get(key) ?? 0) + 1;
    this.values.set(key, value);
    return value;
  }
  async expire(key: string, seconds: number) {
    this.expirations.set(key, Date.now() + seconds * 1000);
    return 1;
  }
  async ttl(key: string) {
    const exp = this.expirations.get(key);
    if (!exp) return -1;
    const remaining = Math.round((exp - Date.now()) / 1000);
    return remaining > 0 ? remaining : -1;
  }
  async del(key: string) {
    this.values.delete(key);
    this.expirations.delete(key);
    return 1;
  }
}

function cookieFrom(response: Response): string {
  const cookies = (
    response as unknown as {
      cookies: { get(name: string): { value: string } | undefined };
    }
  ).cookies;
  return `${session.STUDENT_COOKIE}=${cookies.get(session.STUDENT_COOKIE)!.value}`;
}

describe("student accounts", () => {
  it("creates an account with numeric codes and stores only a PIN hash", async () => {
    const created = await accountService.createStudentAccount({
      name: "  Μαρία   Παπαδοπούλου ",
      school: "  1ο   Γυμνάσιο ",
    });

    expect(created.pin).toMatch(/^\d{6}$/);
    expect(created.account.studentId).toMatch(/^\d{8}$/);
    expect(created.account.name).toBe("Μαρία Παπαδοπούλου");
    expect(created.account.school).toBe("1ο Γυμνάσιο");
    expect(created.account.normalizedName).toBe("μαρία παπαδοπούλου");
    expect(created.account.pinHash).not.toContain(created.pin);
    expect(created.account.pinHash).not.toBe(created.pin);
  });

  it("rejects invalid names and schools", async () => {
    await expect(
      accountService.createStudentAccount({ name: "   ", school: "School" }),
    ).rejects.toMatchObject({ code: "invalid_name" });
    await expect(
      accountService.createStudentAccount({ name: "Maria", school: "a".repeat(121) }),
    ).rejects.toMatchObject({ code: "invalid_school" });
  });

  it("retries a Student ID collision", async () => {
    const existing = await accountService.createStudentAccount({ name: "Maria", school: "School" });
    const ids = [existing.account.studentId, "87654321"];
    const created = await accountService.createStudentAccount(
      { name: "Nikos", school: "School" },
      prisma,
      { generateId: () => ids.shift()!, maxIdAttempts: 3 },
    );
    expect(created.account.studentId).toBe("87654321");
  });

  it("logs in with the issued codes and updates lastLoginAt", async () => {
    const created = await accountService.createStudentAccount({ name: "Maria", school: "School" });
    const store = new AccountRateLimitStore();

    const loggedIn = await accountService.loginStudentAccount(
      { studentId: created.account.studentId, pin: created.pin, ip: "203.0.113.10" },
      prisma,
      { store },
    );

    expect(loggedIn.id).toBe(created.account.id);
    expect(loggedIn.lastLoginAt).toBeTruthy();
  });

  it("rejects a wrong PIN or unknown ID with a generic error and records a failure", async () => {
    const created = await accountService.createStudentAccount({ name: "Maria", school: "School" });
    const store = new AccountRateLimitStore();

    await expect(
      accountService.loginStudentAccount(
        { studentId: created.account.studentId, pin: "000000", ip: "203.0.113.11" },
        prisma,
        { store },
      ),
    ).rejects.toMatchObject({ code: "invalid_credentials", message: "Invalid Student ID or PIN" });

    await expect(
      accountService.loginStudentAccount(
        { studentId: "12345678", pin: "000000", ip: "203.0.113.11" },
        prisma,
        { store },
      ),
    ).rejects.toMatchObject({ code: "invalid_credentials" });

    expect(await store.get("student:fail:ip:203.0.113.11")).toBe("2");
  });

  it("creates and logs in through the account routes and never returns the PIN on login", async () => {
    const { lesson } = await createLessonFixture();
    const link = await share.createShareLink(owner.id, { lessonId: lesson.id });

    const createResponse = await accountCreateRoute.POST(
      new Request(`http://localhost:3000/api/s/${link.token}/account/create`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "Maria", school: "1ο Γυμνάσιο" }),
      }),
      { params: Promise.resolve({ token: link.token }) },
    );
    expect(createResponse.status).toBe(200);
    const created = (await createResponse.json()) as {
      ok: boolean;
      studentId: string;
      pin: string;
      name: string;
      school: string;
    };
    expect(created).toMatchObject({ ok: true, name: "Maria", school: "1ο Γυμνάσιο" });
    expect(created.studentId).toMatch(/^\d{8}$/);
    expect(created.pin).toMatch(/^\d{6}$/);

    const sessionFromCreate = await session.verifyStudentSessionToken(cookieFrom(createResponse).split("=")[1]);
    expect(sessionFromCreate).toMatchObject({
      studentAccountId: expect.any(String),
      studentId: created.studentId,
    });

    const loginResponse = await accountLoginRoute.POST(
      new Request(`http://localhost:3000/api/s/${link.token}/account/login`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ studentId: created.studentId, pin: created.pin }),
      }),
      { params: Promise.resolve({ token: link.token }) },
    );
    expect(loginResponse.status).toBe(200);
    const loggedIn = (await loginResponse.json()) as Record<string, unknown>;
    expect(loggedIn).toMatchObject({ ok: true, studentId: created.studentId, name: "Maria" });
    expect(loggedIn).not.toHaveProperty("pin");

    const invalid = await accountLoginRoute.POST(
      new Request(`http://localhost:3000/api/s/${link.token}/account/login`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ studentId: created.studentId, pin: "000000" }),
      }),
      { params: Promise.resolve({ token: link.token }) },
    );
    expect(invalid.status).toBe(401);
    expect(((await invalid.json()) as { error: { code: string } }).error.code).toBe("invalid_credentials");
  });

  it("links account attempts and leaves guest attempts unlinked", async () => {
    const { lesson } = await createLessonFixture();
    const created = await accountService.createStudentAccount({ name: "Maria", school: "School" });
    const questions = await prisma.question.findMany({
      where: { lessonId: lesson.id, mode: "QUESTIONNAIRE" },
      orderBy: { position: "asc" },
    });

    await questionnaire.submitQuestionnaire({
      lessonId: lesson.id,
      studentAccountId: created.account.id,
      studentName: created.account.name,
      normalizedStudentName: created.account.normalizedName,
      studentSchool: created.account.school,
      locale: "en",
      answers: [{ questionId: questions[0].id, optionId: "a" }],
      durationMs: 1000,
      idempotencyKey: `account-${Date.now()}`,
      passThreshold: 60,
    });
    await questionnaire.submitQuestionnaire({
      lessonId: lesson.id,
      studentName: "Guest",
      normalizedStudentName: "guest",
      studentSchool: "School",
      locale: "en",
      answers: [{ questionId: questions[0].id, optionId: "a" }],
      durationMs: 1000,
      idempotencyKey: `guest-${Date.now()}`,
      passThreshold: 60,
    });

    const accountAttempt = await prisma.attempt.findFirstOrThrow({
      where: { lessonId: lesson.id, normalizedStudentName: created.account.normalizedName },
      orderBy: { createdAt: "desc" },
    });
    const guestAttempt = await prisma.attempt.findFirstOrThrow({
      where: { lessonId: lesson.id, normalizedStudentName: "guest" },
      orderBy: { createdAt: "desc" },
    });
    expect(accountAttempt.studentAccountId).toBe(created.account.id);
    expect(guestAttempt.studentAccountId).toBeNull();
  });
});

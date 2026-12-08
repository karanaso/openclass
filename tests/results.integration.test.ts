import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { nextTestAccessCode } from "./helpers/access-code";
import type { PrismaClient, User } from "@prisma/client";
import { startTestInfra, type TestInfra } from "./helpers/infra";
import { resetEnvCache } from "@/lib/env";
import {
  SELF_ASSESSMENT_ITEM_IDS,
  type SelfAssessmentRatings,
} from "@/lib/self-assessment";

let infra: TestInfra;
let prisma: PrismaClient;
let owner: User;
let accounts: typeof import("./helpers/accounts");
let results: typeof import("@/server/services/results");
let storageRoot: string;

beforeAll(async () => {
  infra = await startTestInfra();
  storageRoot = await mkdtemp(path.join(os.tmpdir(), "lessonlab-results-"));
  process.env.DATABASE_URL = infra.databaseUrl;
  process.env.AUTH_SECRET = "a".repeat(40);
  process.env.AI_PROVIDER = "mock";
  process.env.STORAGE_ROOT = storageRoot;
  resetEnvCache();
  prisma = (await import("@/server/db")).prisma;
  accounts = await import("./helpers/accounts");
  owner = await accounts.createTestUser(prisma);
  results = await import("@/server/services/results");
}, 120_000);

afterAll(async () => {
  await prisma?.$disconnect();
  await rm(storageRoot, { recursive: true, force: true });
  await infra?.stop();
});

function ratings(value: number): SelfAssessmentRatings {
  return Object.fromEntries(SELF_ASSESSMENT_ITEM_IDS.map((id) => [id, value])) as SelfAssessmentRatings;
}

async function createGameAttempt(
  lessonId: string,
  input: {
    studentName: string;
    normalizedStudentName: string;
    gameKind: "MILLIONAIRE" | "SPEED_ROUND" | "SURVIVAL" | "MEMORY_MATCH";
    percentage?: number;
  },
) {
  const percentage = input.percentage ?? 80;
  return prisma.attempt.create({
    data: {
      lessonId,
      studentName: input.studentName,
      normalizedStudentName: input.normalizedStudentName,
      studentSchool: "School A",
      mode: "GAME",
      gameKind: input.gameKind,
      locale: "en",
      score: percentage,
      maxScore: 100,
      percentage,
      passed: true,
      durationMs: 30_000,
      gameStatus: "COMPLETED",
      completedAt: new Date(),
    },
  });
}

async function createSelfAssessment(
  lessonId: string,
  attemptId: string,
  value: number,
) {
  return prisma.selfAssessment.create({
    data: {
      lessonId,
      attemptId,
      locale: "en",
      ratings: ratings(value),
    },
  });
}

async function seed() {
  const classroom = await accounts.createOwnedClass(prisma, owner.id, { name: "Class Results" });
  const lessonA = await prisma.lesson.create({
    data: {
      classId: classroom.id,
      accessCode: nextTestAccessCode(),
      title: "Lesson A",
      originalFilename: "a.pdf",
      storageKey: "lessons/a/original.pdf",
      checksum: `a-${Math.random()}`,
      sizeBytes: 1,
      pageCount: 1,
      status: "READY",
      sourceLocale: "en",
    },
  });
  const lessonB = await prisma.lesson.create({
    data: {
      classId: classroom.id,
      accessCode: nextTestAccessCode(),
      title: "Lesson B",
      originalFilename: "b.pdf",
      storageKey: "lessons/b/original.pdf",
      checksum: `b-${Math.random()}`,
      sizeBytes: 1,
      pageCount: 1,
      status: "READY",
      sourceLocale: "en",
    },
  });

  const questions = [];
  for (const [index, correctOptionId] of ["a", "b"].entries()) {
    questions.push(
      await prisma.question.create({
        data: {
          lessonId: lessonA.id,
          mode: "QUESTIONNAIRE",
          itemKey: `q-${index + 1}`,
          position: index,
          type: "MULTIPLE_CHOICE",
          correctOptionId,
          sourcePage: 1,
          translations: {
            create: [
              {
                locale: "en",
                prompt: `Question ${index + 1}`,
                options: ["a", "b", "c", "d"].map((id) => ({ id, text: `Option ${id}` })),
                explanation: "Because",
              },
            ],
          },
        },
      }),
    );
  }

  const createAttempt = (
    lessonId: string,
    name: string,
    normalizedName: string,
    school: string,
    percentage: number,
    passed: boolean,
    answers: Array<{ questionId: string; selectedOptionId: string; isCorrect: boolean }>,
  ) =>
    prisma.attempt.create({
      data: {
        lessonId,
        studentName: name,
        normalizedStudentName: normalizedName,
        studentSchool: school,
        mode: "QUESTIONNAIRE",
        locale: "en",
        score: answers.filter((answer) => answer.isCorrect).length,
        maxScore: answers.length,
        percentage,
        passed,
        durationMs: 60_000,
        completedAt: new Date(),
        answers: { create: answers },
      },
    });

  await createAttempt(lessonA.id, 'Maria "M", Test', "maria", "School A", 100, true, [
    { questionId: questions[0].id, selectedOptionId: "a", isCorrect: true },
    { questionId: questions[1].id, selectedOptionId: "b", isCorrect: true },
  ]);
  await createAttempt(lessonA.id, "Nikos", "nikos", "School B", 50, false, [
    { questionId: questions[0].id, selectedOptionId: "a", isCorrect: true },
    { questionId: questions[1].id, selectedOptionId: "a", isCorrect: false },
  ]);
  await createAttempt(lessonA.id, "Eleni", "eleni", "School A", 0, false, [
    { questionId: questions[0].id, selectedOptionId: "c", isCorrect: false },
    { questionId: questions[1].id, selectedOptionId: "a", isCorrect: false },
  ]);
  await createAttempt(lessonB.id, "Maria", "maria", "School C", 70, true, []);

  await prisma.attempt.create({
    data: {
      lessonId: lessonA.id,
      studentName: "Incomplete",
      normalizedStudentName: "incomplete",
      studentSchool: "School A",
      mode: "QUESTIONNAIRE",
      locale: "en",
      score: 0,
      maxScore: 2,
      percentage: 0,
      passed: false,
      durationMs: 0,
      completedAt: null,
    },
  });

  await prisma.deckView.create({ data: { lessonId: lessonA.id, normalizedStudentName: "maria" } });

  return { classroom, lessonA, lessonB };
}

describe("results analytics", () => {
  it("computes lesson statistics and sorts weak questions first", async () => {
    const { lessonA } = await seed();
    const report = await results.getLessonResults(owner.id, lessonA.id);

    expect(report.stats.count).toBe(3);
    expect(report.stats.average).toBe(50);
    expect(report.stats.median).toBe(50);
    expect(report.stats.passRate).toBe(33);
    expect(report.stats.uniqueStudents).toBe(3);
    expect(report.scoreDistribution).toEqual([
      { band: "0-20", count: 1 },
      { band: "21-40", count: 0 },
      { band: "41-60", count: 1 },
      { band: "61-80", count: 0 },
      { band: "81-100", count: 1 },
    ]);
    expect(report.modeStats).toEqual([
      { mode: "QUESTIONNAIRE", count: 3, average: 50 },
      { mode: "GAME", count: 0, average: null },
    ]);
    expect(report.students.find((student) => student.normalizedName === "maria")).toMatchObject({
      attempts: 1,
      best: 100,
      average: 100,
    });
    expect(report.deckViews).toBe(1);
    expect(report.questions).toHaveLength(2);
    expect(report.questions[0].prompt).toBe("Question 2");
    expect(report.questions[0].correctRate).toBe(33);
    expect(report.questions[1].correctRate).toBe(67);
    expect(report.questions[0].options.find((option) => option.id === "a")?.count).toBe(2);
    expect(report.attempts.find((attempt) => attempt.studentName === "Nikos")?.studentSchool).toBe("School B");
  });

  it("breaks down mixed quiz and game attempts", async () => {
    const { lessonA } = await seed();
    await prisma.attempt.create({
      data: {
        lessonId: lessonA.id,
        studentName: "Maria",
        normalizedStudentName: "maria",
        studentSchool: "School A",
        mode: "GAME",
        locale: "en",
        score: 8,
        maxScore: 10,
        percentage: 80,
        passed: true,
        durationMs: 30_000,
        reachedLevel: 5,
        gameStatus: "COMPLETED",
        completedAt: new Date(),
      },
    });

    const report = await results.getLessonResults(owner.id, lessonA.id);
    expect(report.stats.count).toBe(4);
    expect(report.stats.uniqueStudents).toBe(3);
    expect(report.modeStats).toEqual([
      { mode: "QUESTIONNAIRE", count: 3, average: 50 },
      { mode: "GAME", count: 1, average: 80 },
    ]);
    expect(report.scoreDistribution.find((band) => band.band === "61-80")?.count).toBe(1);
    expect(report.students.find((student) => student.normalizedName === "maria")).toMatchObject({
      attempts: 2,
      best: 100,
      average: 90,
    });
  });

  it("separates game kinds and keeps Memory Match practice out of graded aggregates", async () => {
    const { classroom, lessonA } = await seed();
    const gameAttempts = [
      { studentName: "Maria", normalizedStudentName: "maria", gameKind: "MILLIONAIRE" as const, percentage: 80, passed: true },
      { studentName: "Nikos", normalizedStudentName: "nikos", gameKind: "SPEED_ROUND" as const, percentage: 60, passed: true },
      { studentName: "Eleni", normalizedStudentName: "eleni", gameKind: "SURVIVAL" as const, percentage: 40, passed: false },
      { studentName: "Maria", normalizedStudentName: "maria", gameKind: "MEMORY_MATCH" as const, percentage: 100, passed: true },
    ];
    for (const attempt of gameAttempts) {
      await prisma.attempt.create({
        data: {
          lessonId: lessonA.id,
          studentName: attempt.studentName,
          normalizedStudentName: attempt.normalizedStudentName,
          studentSchool: "School A",
          mode: "GAME",
          gameKind: attempt.gameKind,
          locale: "en",
          score: attempt.percentage,
          maxScore: 100,
          percentage: attempt.percentage,
          passed: attempt.passed,
          durationMs: 30_000,
          gameStatus: "COMPLETED",
          completedAt: new Date(),
        },
      });
    }

    const report = await results.getLessonResults(owner.id, lessonA.id);
    expect(report.stats.count).toBe(7);
    expect(report.stats.gameCount).toBe(4);
    expect(report.stats.practiceCount).toBe(1);
    expect(report.stats.average).toBe(55);
    expect(report.stats.median).toBe(55);
    expect(report.stats.passRate).toBe(50);
    expect(report.modeStats).toEqual([
      { mode: "QUESTIONNAIRE", count: 3, average: 50 },
      { mode: "GAME", count: 3, average: 60 },
    ]);
    expect(report.gameKinds).toEqual([
      { kind: "MILLIONAIRE", count: 1, average: 80, practice: false },
      { kind: "SPEED_ROUND", count: 1, average: 60, practice: false },
      { kind: "SURVIVAL", count: 1, average: 40, practice: false },
      { kind: "MEMORY_MATCH", count: 1, average: null, practice: true },
    ]);
    expect(report.students.find((student) => student.normalizedName === "maria")).toMatchObject({
      attempts: 2,
      best: 100,
      average: 90,
    });
    expect(report.attempts.find((attempt) => attempt.gameKind === "MEMORY_MATCH")?.practice).toBe(true);

    const classReport = await results.getClassResults(owner.id, classroom.id);
    expect(classReport.stats.practiceCount).toBe(1);
    expect(classReport.lessons.find((lesson) => lesson.id === lessonA.id)?.practiceCount).toBe(1);
    expect(classReport.students.find((student) => student.normalizedName === "maria")?.average).toBe(83);

    const csv = await results.exportLessonCsv(owner.id, lessonA.id);
    expect(csv).toContain("MEMORY_MATCH,true");
    expect(csv).toContain("MILLIONAIRE,false");
  });

  it("computes class summaries and per-student averages", async () => {
    const { classroom } = await seed();
    const report = await results.getClassResults(owner.id, classroom.id);
    expect(report.stats.attempts).toBe(4);
    expect(report.stats.students).toBe(3);
    expect(report.stats.average).toBe(45);
    expect(report.lessons.find((lesson) => lesson.title === "Lesson A")?.average).toBe(50);
    expect(report.lessons.find((lesson) => lesson.title === "Lesson B")?.average).toBe(70);
    expect(report.students.find((student) => student.normalizedName === "maria")?.average).toBe(85);
    expect(report.students.find((student) => student.normalizedName === "maria")?.lessons).toBe(2);
  });

  it("exports lesson and class CSVs with escaping", async () => {
    const { classroom, lessonA } = await seed();
    const lessonCsv = await results.exportLessonCsv(owner.id, lessonA.id);
    expect(lessonCsv.split("\r\n")[0]).toBe(
      "lesson,student,student_id,school,mode,game_kind,practice,score,max_score,percentage,passed,duration_ms,completed_at",
    );
    expect(lessonCsv).toContain('"Maria ""M"", Test"');
    expect(lessonCsv).toContain("School A");
    expect(lessonCsv).toContain("School B");
    expect(lessonCsv.split("\r\n")).toHaveLength(4);

    const classCsv = await results.exportClassCsv(owner.id, classroom.id);
    expect(classCsv).toContain("Class Results");
    expect(classCsv).toContain("School C");
    expect(classCsv.split("\r\n")).toHaveLength(5);
  });

  it("deletes attempts and updates statistics", async () => {
    const { lessonA } = await seed();
    const before = await results.getLessonResults(owner.id, lessonA.id);
    const target = before.attempts.find((attempt) => attempt.percentage === 0)!;
    await results.deleteAttempt(owner.id, target.id);
    const after = await results.getLessonResults(owner.id, lessonA.id);
    expect(after.stats.count).toBe(2);
    expect(after.attempts.some((attempt) => attempt.id === target.id)).toBe(false);
  });

  it("scopes an attempt to its own student", async () => {
    const { lessonA } = await seed();
    const attempt = await prisma.attempt.findFirstOrThrow({ where: { lessonId: lessonA.id, normalizedStudentName: "maria" } });
    await expect(results.getAttemptForStudent(lessonA.id, attempt.id, "maria")).resolves.toBeTruthy();
    await expect(results.getAttemptForStudent(lessonA.id, attempt.id, "nikos")).rejects.toMatchObject({ code: "not_found" });
  });
});

describe("self-assessment analytics", () => {
  it("shows an empty state and ten zeroed statements when no responses exist", async () => {
    const { lessonA } = await seed();
    const report = await results.getLessonResults(owner.id, lessonA.id);

    expect(report.selfAssessment.submitted).toBe(0);
    expect(report.selfAssessment.eligibleAttempts).toBe(3);
    expect(report.selfAssessment.participation).toBeNull();
    expect(report.selfAssessment.items).toHaveLength(10);
    expect(report.selfAssessment.items.every((item) => item.responses === 0 && item.average === null)).toBe(true);
    expect(report.selfAssessment.items.every((item) => item.distribution.every((count) => count === 0))).toBe(true);
    expect(report.selfAssessment.byActivity).toEqual([]);
  });

  it("aggregates participation, statement averages, distributions, and activity breakdowns", async () => {
    const { lessonA } = await seed();
    const maria = await prisma.attempt.findFirstOrThrow({
      where: { lessonId: lessonA.id, normalizedStudentName: "maria" },
    });
    const nikos = await prisma.attempt.findFirstOrThrow({
      where: { lessonId: lessonA.id, normalizedStudentName: "nikos" },
    });
    const millionaire = await createGameAttempt(lessonA.id, {
      studentName: "Maria",
      normalizedStudentName: "maria",
      gameKind: "MILLIONAIRE",
    });
    const memory = await createGameAttempt(lessonA.id, {
      studentName: "Nikos",
      normalizedStudentName: "nikos",
      gameKind: "MEMORY_MATCH",
      percentage: 100,
    });

    await createSelfAssessment(lessonA.id, maria.id, 5);
    await createSelfAssessment(lessonA.id, nikos.id, 3);
    await createSelfAssessment(lessonA.id, millionaire.id, 4);
    await createSelfAssessment(lessonA.id, memory.id, 2);

    const report = await results.getLessonResults(owner.id, lessonA.id);
    expect(report.selfAssessment.submitted).toBe(4);
    expect(report.selfAssessment.eligibleAttempts).toBe(5);
    expect(report.selfAssessment.participation).toBe(80);
    expect(report.selfAssessment.items.every((item) => item.responses === 4)).toBe(true);
    expect(report.selfAssessment.items.every((item) => item.average === 3.5)).toBe(true);
    expect(report.selfAssessment.items[0].distribution).toEqual([0, 1, 1, 1, 1]);
    expect(report.selfAssessment.byActivity).toEqual([
      { key: "overall", responses: 4, average: 3.5 },
      { key: "questionnaire", responses: 2, average: 4 },
      { key: "game", responses: 2, average: 3 },
      { key: "MILLIONAIRE", responses: 1, average: 4 },
      { key: "MEMORY_MATCH", responses: 1, average: 2 },
    ]);
  });

  it("skips invalid stored ratings and keeps the rest of the dashboard working", async () => {
    const { lessonA } = await seed();
    const maria = await prisma.attempt.findFirstOrThrow({
      where: { lessonId: lessonA.id, normalizedStudentName: "maria" },
    });
    await prisma.selfAssessment.create({
      data: {
        lessonId: lessonA.id,
        attemptId: maria.id,
        locale: "en",
        ratings: { ...ratings(4), learningTask: 9 },
      },
    });

    const report = await results.getLessonResults(owner.id, lessonA.id);
    expect(report.selfAssessment.submitted).toBe(0);
    expect(report.selfAssessment.participation).toBeNull();
    expect(report.selfAssessment.items.every((item) => item.responses === 0)).toBe(true);
  });

  it("does not change grading statistics or CSV output and excludes deleted attempts", async () => {
    const { lessonA } = await seed();
    const before = await results.getLessonResults(owner.id, lessonA.id);
    const beforeCsv = await results.exportLessonCsv(owner.id, lessonA.id);
    const maria = await prisma.attempt.findFirstOrThrow({
      where: { lessonId: lessonA.id, normalizedStudentName: "maria" },
    });
    await createSelfAssessment(lessonA.id, maria.id, 4);

    const withResponse = await results.getLessonResults(owner.id, lessonA.id);
    expect(withResponse.stats).toEqual(before.stats);
    expect(withResponse.scoreDistribution).toEqual(before.scoreDistribution);
    expect(withResponse.modeStats).toEqual(before.modeStats);
    expect(withResponse.questions).toEqual(before.questions);
    expect(await results.exportLessonCsv(owner.id, lessonA.id)).toBe(beforeCsv);
    expect(withResponse.selfAssessment.submitted).toBe(1);

    await results.deleteAttempt(owner.id, maria.id);
    const afterDelete = await results.getLessonResults(owner.id, lessonA.id);
    expect(afterDelete.selfAssessment.submitted).toBe(0);
    expect(afterDelete.selfAssessment.eligibleAttempts).toBe(2);
    expect(afterDelete.selfAssessment.items.every((item) => item.responses === 0)).toBe(true);
  });
});

describe("student identity in results", () => {
  async function createAccount(studentId: string) {
    return prisma.studentAccount.create({
      data: {
        studentId,
        pinHash: "not-used",
        name: "Account Maria",
        normalizedName: "account maria",
        school: "School A",
      },
    });
  }

  it("groups attempts by account, reports the Student ID, and counts the student once", async () => {
    const { lessonA } = await seed();
    const account = await createAccount("12345678");

    for (const [studentName, normalizedName, percentage] of [
      ["Account Maria", "account-maria-1", 100],
      ["M. Papadopoulou", "account-maria-2", 60],
    ] as const) {
      await prisma.attempt.create({
        data: {
          lessonId: lessonA.id,
          studentAccountId: account.id,
          studentName,
          normalizedStudentName: normalizedName,
          studentSchool: "School A",
          mode: "QUESTIONNAIRE",
          locale: "en",
          score: percentage,
          maxScore: 100,
          percentage,
          passed: true,
          durationMs: 1000,
          completedAt: new Date(),
        },
      });
    }

    const report = await results.getLessonResults(owner.id, lessonA.id);
    expect(report.stats.uniqueStudents).toBe(4);
    expect(report.attempts.every((attempt) => typeof attempt.studentId === "string" || attempt.studentId === null)).toBe(true);
    expect(report.attempts.filter((attempt) => attempt.studentId === "12345678")).toHaveLength(2);
    expect(report.students.find((student) => student.studentId === "12345678")).toMatchObject({
      attempts: 2,
      best: 100,
      average: 80,
    });
  });

  it("filters lesson and class results by Student ID", async () => {
    const { classroom, lessonA } = await seed();
    const account = await createAccount("22334455");
    await prisma.attempt.create({
      data: {
        lessonId: lessonA.id,
        studentAccountId: account.id,
        studentName: "Account Maria",
        normalizedStudentName: "account-maria",
        studentSchool: "School A",
        mode: "QUESTIONNAIRE",
        locale: "en",
        score: 100,
        maxScore: 100,
        percentage: 100,
        passed: true,
        durationMs: 1000,
        completedAt: new Date(),
      },
    });

    const filtered = await results.getLessonResults(owner.id, lessonA.id, undefined, { studentId: "22334455" });
    expect(filtered.stats.count).toBe(1);
    expect(filtered.attempts[0]).toMatchObject({ studentId: "22334455", percentage: 100 });

    const unknown = await results.getLessonResults(owner.id, lessonA.id, undefined, { studentId: "99999999" });
    expect(unknown.stats.count).toBe(0);
    expect(unknown.attempts).toEqual([]);
    expect(unknown.students).toEqual([]);

    const cleared = await results.getLessonResults(owner.id, lessonA.id, undefined, { studentId: "" });
    expect(cleared.stats.count).toBe(4);

    const classFiltered = await results.getClassResults(owner.id, classroom.id, undefined, { studentId: "22334455" });
    expect(classFiltered.students).toHaveLength(1);
    expect(classFiltered.students[0].studentId).toBe("22334455");
    expect(classFiltered.lessons.find((lesson) => lesson.id === lessonA.id)?.attempts).toBe(1);
  });

  it("exports the Student ID and leaves guest rows blank", async () => {
    const { lessonA, classroom } = await seed();
    const account = await createAccount("33445566");
    await prisma.attempt.create({
      data: {
        lessonId: lessonA.id,
        studentAccountId: account.id,
        studentName: "Account Maria",
        normalizedStudentName: "account-maria",
        studentSchool: "School A",
        mode: "QUESTIONNAIRE",
        locale: "en",
        score: 100,
        maxScore: 100,
        percentage: 100,
        passed: true,
        durationMs: 1000,
        completedAt: new Date(),
      },
    });

    const lessonCsv = await results.exportLessonCsv(owner.id, lessonA.id);
    expect(lessonCsv.split("\r\n")[0]).toContain("student_id");
    expect(lessonCsv).toContain(",33445566,");
    const guestRow = lessonCsv.split("\r\n").find((row) => row.includes("Nikos"))!;
    expect(guestRow).toContain(",,");

    const classCsv = await results.exportClassCsv(owner.id, classroom.id);
    expect(classCsv.split("\r\n")[0]).toContain("student_id");
    expect(classCsv).toContain(",33445566,");
  });
});

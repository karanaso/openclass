import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { nextTestAccessCode } from "./helpers/access-code";
import type { PrismaClient, User } from "@prisma/client";
import { startTestInfra, type TestInfra } from "./helpers/infra";
import { resetEnvCache } from "@/lib/env";

let infra: TestInfra;
let prisma: PrismaClient;
let ownerA: User;
let ownerB: User;
let accounts: typeof import("./helpers/accounts");
let directory: typeof import("@/server/services/student-directory");

beforeAll(async () => {
  infra = await startTestInfra();
  process.env.DATABASE_URL = infra.databaseUrl;
  process.env.AUTH_SECRET = "a".repeat(40);
  process.env.AI_PROVIDER = "mock";
  resetEnvCache();
  prisma = (await import("@/server/db")).prisma;
  accounts = await import("./helpers/accounts");
  directory = await import("@/server/services/student-directory");
  ownerA = await accounts.createTestUser(prisma);
  ownerB = await accounts.createTestUser(prisma);
}, 120_000);

afterAll(async () => {
  await prisma?.$disconnect();
  await infra?.stop();
});

async function createLesson(ownerId: string, title: string) {
  const classroom = await accounts.createOwnedClass(prisma, ownerId, { name: `${title} class` });
  const lesson = await prisma.lesson.create({
    data: {
      classId: classroom.id,
      accessCode: nextTestAccessCode(),
      title,
      originalFilename: `${title}.pdf`,
      storageKey: `lessons/${title}/original.pdf`,
      checksum: `${title}-${Math.random()}`,
      sizeBytes: 1,
      pageCount: 1,
      status: "READY",
      sourceLocale: "en",
    },
  });
  return { classroom, lesson };
}

async function createAccount(studentId: string, name: string, normalizedName: string) {
  return prisma.studentAccount.create({
    data: { studentId, pinHash: "not-used", name, normalizedName, school: "School A" },
  });
}

function attempt(
  lessonId: string,
  input: {
    studentAccountId?: string;
    studentName: string;
    normalizedStudentName: string;
    percentage: number;
    gameKind?: "MILLIONAIRE" | "MEMORY_MATCH";
  },
) {
  return prisma.attempt.create({
    data: {
      lessonId,
      studentAccountId: input.studentAccountId,
      studentName: input.studentName,
      normalizedStudentName: input.normalizedStudentName,
      studentSchool: "School A",
      mode: input.gameKind ? "GAME" : "QUESTIONNAIRE",
      gameKind: input.gameKind,
      locale: "en",
      score: input.percentage,
      maxScore: 100,
      percentage: input.percentage,
      passed: true,
      durationMs: 1000,
      completedAt: new Date(),
    },
  });
}

describe("teacher student directory", () => {
  it("finds a student by exact Student ID within the teacher's own classes", async () => {
    const own = await createLesson(ownerA.id, "Own lesson");
    const other = await createLesson(ownerB.id, "Other lesson");
    const account = await createAccount("11112222", "Maria Papadopoulou", "μαρία παπαδοπούλου");
    await attempt(own.lesson.id, {
      studentAccountId: account.id,
      studentName: "Maria Papadopoulou",
      normalizedStudentName: "μαρία παπαδοπούλου",
      percentage: 80,
    });
    await attempt(other.lesson.id, {
      studentAccountId: account.id,
      studentName: "Maria Papadopoulou",
      normalizedStudentName: "μαρία παπαδοπούλου",
      percentage: 20,
    });

    const rows = await directory.searchStudents(ownerA.id, "11112222");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      studentId: "11112222",
      name: "Maria Papadopoulou",
      attempts: 1,
      lessons: 1,
      average: 80,
    });
    expect(rows[0].classes.map((item) => item.name)).toEqual(["Own lesson class"]);
  });

  it("matches names regardless of case and spacing and includes guest students", async () => {
    const own = await createLesson(ownerA.id, "Guest lesson");
    await createAccount("33334444", "Eleni", "eleni");
    await attempt(own.lesson.id, {
      studentName: "Eleni",
      normalizedStudentName: "eleni",
      percentage: 70,
    });
    await attempt(own.lesson.id, {
      studentName: "Nikos Guest",
      normalizedStudentName: "nikos guest",
      percentage: 50,
    });

    const eleni = await directory.searchStudents(ownerA.id, "  ELENI ");
    expect(eleni).toHaveLength(1);
    expect(eleni[0].studentId).toBeNull();

    const guest = await directory.searchStudents(ownerA.id, "nikos");
    expect(guest).toHaveLength(1);
    expect(guest[0]).toMatchObject({ studentId: null, name: "Nikos Guest" });
  });

  it("excludes Memory Match practice from counts and averages", async () => {
    const own = await createLesson(ownerA.id, "Practice lesson");
    const account = await createAccount("55556666", "Practice Maria", "practice maria");
    await attempt(own.lesson.id, {
      studentAccountId: account.id,
      studentName: "Practice Maria",
      normalizedStudentName: "practice maria",
      percentage: 80,
    });
    await attempt(own.lesson.id, {
      studentAccountId: account.id,
      studentName: "Practice Maria",
      normalizedStudentName: "practice maria",
      percentage: 100,
      gameKind: "MEMORY_MATCH",
    });

    const rows = await directory.searchStudents(ownerA.id, "55556666");
    expect(rows[0]).toMatchObject({ attempts: 1, average: 80 });
  });

  it("returns nothing for an empty or unknown query", async () => {
    expect(await directory.searchStudents(ownerA.id, "   ")).toEqual([]);
    expect(await directory.searchStudents(ownerA.id, "99999999")).toEqual([]);
    expect(await directory.searchStudents(ownerA.id, "nobody")).toEqual([]);
  });

  it("does not reveal another teacher's student by name or ID", async () => {
    const other = await createLesson(ownerB.id, "Private lesson");
    const account = await createAccount("77778888", "Private Student", "private student");
    await attempt(other.lesson.id, {
      studentAccountId: account.id,
      studentName: "Private Student",
      normalizedStudentName: "private student",
      percentage: 90,
    });

    expect(await directory.searchStudents(ownerA.id, "77778888")).toEqual([]);
    expect(await directory.searchStudents(ownerA.id, "Private Student")).toEqual([]);
  });
});

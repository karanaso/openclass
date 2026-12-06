import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { startTestInfra, type TestInfra } from "./helpers/infra";
import { nextTestAccessCode } from "./helpers/access-code";
import { resetEnvCache } from "@/lib/env";
import { closeRedis } from "@/server/redis";

let infra: TestInfra;
let prisma: PrismaClient;
let login: typeof import("@/app/api/auth/login/route").POST;

beforeAll(async () => {
  infra = await startTestInfra();
  process.env.DATABASE_URL = infra.databaseUrl;
  process.env.AUTH_SECRET = "a".repeat(40);
  process.env.AI_PROVIDER = "mock";
  process.env.REDIS_URL = infra.redisUrl;
  process.env.APP_BASE_URL = "http://localhost:3000";
  resetEnvCache();
  await closeRedis();

  prisma = (await import("@/server/db")).getPostgresClientForTests();
  login = (await import("@/app/api/auth/login/route")).POST;
}, 180_000);

afterAll(async () => {
  await closeRedis();
  await prisma?.$disconnect();
  await infra?.stop();
});

function loginRequest(username: string, ip: string) {
  return new Request("http://localhost:3000/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify({ username, password: "correct-horse", confirmPassword: "correct-horse" }),
  });
}

describe("legacy data claim", () => {
  it("gives pre-existing classes and super-admin status to exactly one concurrent first account", async () => {
    await prisma.user.create({
      data: {
        id: "legacy_unclaimed_owner",
        username: "legacy:unclaimed",
        usernameNormalized: "legacy:unclaimed",
        passwordHash: "!",
      },
    });
    const classroom = await prisma.class.create({
      data: { ownerId: "legacy_unclaimed_owner", name: "Legacy class", position: 0 },
    });
    await prisma.lesson.create({
      data: {
        classId: classroom.id,
        accessCode: nextTestAccessCode(),
        title: "Legacy lesson",
        originalFilename: "legacy.pdf",
        storageKey: "lessons/legacy/original.pdf",
        checksum: `legacy-${Date.now()}`,
        sizeBytes: 100,
        pageCount: 1,
      },
    });

    const [first, second] = await Promise.all([
      login(loginRequest("first_claim", "10.9.0.1")),
      login(loginRequest("second_claim", "10.9.0.2")),
    ]);
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);

    const users = await prisma.user.findMany({
      where: { usernameNormalized: { in: ["first_claim", "second_claim"] } },
      include: { classes: { select: { id: true } } },
    });
    expect(users).toHaveLength(2);

    const settings = await prisma.appSetting.findUniqueOrThrow({ where: { id: "singleton" } });
    expect(users.filter((user) => user.id === settings.superAdminId)).toHaveLength(1);

    const owners = users.filter((user) => user.classes.some((item) => item.id === classroom.id));
    expect(owners).toHaveLength(1);
    expect(owners[0].classes).toHaveLength(1);

    const other = users.find((user) => user.id !== owners[0].id);
    expect(other?.classes).toHaveLength(0);

    expect(await prisma.user.findUnique({ where: { id: "legacy_unclaimed_owner" } })).toBeNull();
    const stored = await prisma.class.findUniqueOrThrow({ where: { id: classroom.id } });
    expect(stored.ownerId).toBe(owners[0].id);
  });
});

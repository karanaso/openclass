import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { startTestInfra, type TestInfra } from "./helpers/infra";
import { resetEnvCache } from "@/lib/env";
import { closeRedis } from "@/server/redis";

let infra: TestInfra;
let prisma: PrismaClient;
let login: typeof import("@/app/api/auth/login/route").POST;
let adminSession: typeof import("@/app/api/admin/session/route").GET;
let createSessionToken: typeof import("@/server/auth/session").createSessionToken;
let createRegistrationInvite: typeof import("@/server/services/registration-invites").createRegistrationInvite;
let getRegistrationSettings: typeof import("@/server/services/registration-settings").getRegistrationSettings;
let setRegistrationEnabled: typeof import("@/server/services/registration-settings").setRegistrationEnabled;
let clearLoginFailures: typeof import("@/server/auth/rate-limit").clearLoginFailures;

beforeAll(async () => {
  infra = await startTestInfra();
  process.env.DATABASE_URL = infra.databaseUrl;
  process.env.AUTH_SECRET = "a".repeat(40);
  process.env.AI_PROVIDER = "mock";
  process.env.REDIS_URL = infra.redisUrl;
  process.env.APP_BASE_URL = "http://localhost:3000";
  process.env.LOGIN_MAX_FAILURES = "3";
  process.env.LOGIN_WINDOW_SECONDS = "60";
  resetEnvCache();
  await closeRedis();

  prisma = (await import("@/server/db")).getPostgresClientForTests();
  login = (await import("@/app/api/auth/login/route")).POST;
  adminSession = (await import("@/app/api/admin/session/route")).GET;
  createSessionToken = (await import("@/server/auth/session")).createSessionToken;
  createRegistrationInvite = (await import("@/server/services/registration-invites")).createRegistrationInvite;
  const settingsModule = await import("@/server/services/registration-settings");
  getRegistrationSettings = settingsModule.getRegistrationSettings;
  setRegistrationEnabled = settingsModule.setRegistrationEnabled;
  clearLoginFailures = (await import("@/server/auth/rate-limit")).clearLoginFailures;
}, 180_000);

afterAll(async () => {
  await closeRedis();
  await prisma?.$disconnect();
  await infra?.stop();
});

function loginRequest(
  body: { username: string; password: string; confirmPassword?: string; inviteToken?: string },
  ip = "10.0.0.1",
) {
  return new Request("http://localhost:3000/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify({ confirmPassword: body.password, ...body }),
  });
}

function cookieFrom(response: Response): string {
  return (response.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
}

describe("login and registration", () => {
  it("registers the first account, makes it super admin, and signs it in", async () => {
    const response = await login(loginRequest({ username: "founder", password: "correct-horse" }));
    expect(response.status).toBe(200);
    const cookie = cookieFrom(response);
    expect(cookie).toContain("teacher_session=");

    const settings = await getRegistrationSettings(prisma);
    const user = await prisma.user.findUniqueOrThrow({ where: { usernameNormalized: "founder" } });
    expect(settings.superAdminId).toBe(user.id);

    const session = await adminSession(
      new Request("http://localhost:3000/api/admin/session", { headers: { cookie } }),
    );
    expect(session.status).toBe(200);
    const body = (await session.json()) as { user: { username: string; isSuperAdmin: boolean } };
    expect(body.user).toMatchObject({ username: "founder", isSuperAdmin: true });
  });

  it("signs in an existing account case-insensitively", async () => {
    const response = await login(loginRequest({ username: "FOUNDER", password: "correct-horse" }));
    expect(response.status).toBe(200);
  });

  it("rejects a wrong password without revealing details", async () => {
    const response = await login(loginRequest({ username: "founder", password: "wrong-password" }, "10.0.0.2"));
    expect(response.status).toBe(401);
    const body = (await response.json()) as { error: { code: string } };
    expect(body.error.code).toBe("invalid_credentials");
  });

  it("rejects a password confirmation mismatch", async () => {
    const response = await login(
      loginRequest({ username: "mismatch", password: "correct-horse", confirmPassword: "different" }, "10.0.0.3"),
    );
    expect(response.status).toBe(422);
    expect(await prisma.user.findUnique({ where: { usernameNormalized: "mismatch" } })).toBeNull();
  });

  it("blocks public registration when the switch is disabled but keeps existing sign-in", async () => {
    await setRegistrationEnabled(false, prisma);
    const blocked = await login(loginRequest({ username: "latecomer", password: "correct-horse" }, "10.0.0.4"));
    expect(blocked.status).toBe(403);
    expect(((await blocked.json()) as { error: { code: string } }).error.code).toBe("registration_disabled");
    expect(await prisma.user.findUnique({ where: { usernameNormalized: "latecomer" } })).toBeNull();

    const existing = await login(loginRequest({ username: "founder", password: "correct-horse" }));
    expect(existing.status).toBe(200);
  });

  it("lets a single-use invite bypass a disabled switch and cannot be reused", async () => {
    const founder = await prisma.user.findUniqueOrThrow({ where: { usernameNormalized: "founder" } });
    const created = await createRegistrationInvite(founder.id, prisma);

    const invited = await login(
      loginRequest(
        { username: "invited", password: "correct-horse", inviteToken: created.token },
        "10.0.0.5",
      ),
    );
    expect(invited.status).toBe(200);
    expect(await prisma.user.findUnique({ where: { usernameNormalized: "invited" } })).not.toBeNull();

    const reused = await login(
      loginRequest(
        { username: "another", password: "correct-horse", inviteToken: created.token },
        "10.0.0.6",
      ),
    );
    expect(reused.status).toBe(422);
    expect(await prisma.user.findUnique({ where: { usernameNormalized: "another" } })).toBeNull();
  });

  it("rejects a disabled account", async () => {
    await prisma.user.update({
      where: { usernameNormalized: "invited" },
      data: { disabledAt: new Date() },
    });
    const response = await login(loginRequest({ username: "invited", password: "correct-horse" }, "10.0.0.7"));
    expect(response.status).toBe(403);
    expect(((await response.json()) as { error: { code: string } }).error.code).toBe("account_disabled");
  });

  it("rate-limits repeated failures", async () => {
    await setRegistrationEnabled(true, prisma);
    await clearLoginFailures("10.0.0.8", "founder");
    for (let index = 0; index < 3; index += 1) {
      const response = await login(loginRequest({ username: "founder", password: "wrong-password" }, "10.0.0.8"));
      expect(response.status).toBe(401);
    }
    const blocked = await login(loginRequest({ username: "founder", password: "wrong-password" }, "10.0.0.8"));
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBeTruthy();
  });

  it("rejects a session for a deleted account", async () => {
    const user = await prisma.user.create({
      data: {
        username: "temporary",
        usernameNormalized: "temporary",
        passwordHash: "not-a-hash",
      },
    });
    const token = await createSessionToken({ userId: user.id, username: user.username });
    await prisma.user.delete({ where: { id: user.id } });
    const response = await adminSession(
      new Request("http://localhost:3000/api/admin/session", {
        headers: { cookie: `teacher_session=${token}` },
      }),
    );
    expect(response.status).toBe(401);
  });
});

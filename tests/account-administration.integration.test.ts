import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { startTestInfra, type TestInfra } from "./helpers/infra";
import { createOwnedClass, createTestUser, sessionCookieFor } from "./helpers/accounts";
import { nextTestAccessCode } from "./helpers/access-code";
import { resetEnvCache } from "@/lib/env";
import { resetStorage } from "@/server/storage";

let infra: TestInfra;
let prisma: PrismaClient;
let storageRoot: string;
let superAdminCookie: string;
let regularCookie: string;
let superAdminId: string;
let regularId: string;
let usersRoute: typeof import("@/app/api/admin/users/route");
let userRoute: typeof import("@/app/api/admin/users/[userId]/route");
let registrationRoute: typeof import("@/app/api/admin/registration/route");
let invitesRoute: typeof import("@/app/api/admin/invites/route");
let inviteRoute: typeof import("@/app/api/admin/invites/[id]/route");
let linkRoute: typeof import("@/app/api/admin/invites/[id]/link/route");
let login: typeof import("@/app/api/auth/login/route").POST;
let adminSession: typeof import("@/app/api/admin/session/route").GET;

function request(pathname: string, init: RequestInit = {}, cookie?: string) {
  const headers = new Headers(init.headers);
  if (cookie) headers.set("cookie", cookie);
  headers.set("origin", "http://localhost:3000");
  if (init.body) headers.set("content-type", "application/json");
  return new Request(`http://localhost:3000${pathname}`, { ...init, headers });
}

function loginRequest(username: string, password: string, inviteToken?: string) {
  return new Request("http://localhost:3000/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": `10.1.0.${Math.floor(Math.random() * 200) + 1}` },
    body: JSON.stringify({ username, password, confirmPassword: password, inviteToken }),
  });
}

beforeAll(async () => {
  infra = await startTestInfra();
  storageRoot = await mkdtemp(path.join(os.tmpdir(), "lessonlab-admin-"));
  process.env.DATABASE_URL = infra.databaseUrl;
  process.env.AUTH_SECRET = "a".repeat(40);
  process.env.AI_PROVIDER = "mock";
  process.env.REDIS_URL = infra.redisUrl;
  process.env.APP_BASE_URL = "http://localhost:3000";
  process.env.STORAGE_ROOT = storageRoot;
  resetEnvCache();
  resetStorage();

  prisma = (await import("@/server/db")).getPostgresClientForTests();
  const superAdmin = await createTestUser(prisma, { username: "super_admin", superAdmin: true });
  const regular = await createTestUser(prisma, { username: "regular_user" });
  superAdminId = superAdmin.id;
  regularId = regular.id;
  superAdminCookie = await sessionCookieFor(superAdmin);
  regularCookie = await sessionCookieFor(regular);

  usersRoute = await import("@/app/api/admin/users/route");
  userRoute = await import("@/app/api/admin/users/[userId]/route");
  registrationRoute = await import("@/app/api/admin/registration/route");
  invitesRoute = await import("@/app/api/admin/invites/route");
  inviteRoute = await import("@/app/api/admin/invites/[id]/route");
  linkRoute = await import("@/app/api/admin/invites/[id]/link/route");
  login = (await import("@/app/api/auth/login/route")).POST;
  adminSession = (await import("@/app/api/admin/session/route")).GET;
}, 180_000);

afterAll(async () => {
  await prisma?.$disconnect();
  await rm(storageRoot, { recursive: true, force: true });
  await infra?.stop();
});

describe("account administration", () => {
  it("restricts the user directory to the super admin", async () => {
    const anonymous = await usersRoute.GET(request("/api/admin/users"));
    expect(anonymous.status).toBe(401);

    const regular = await usersRoute.GET(request("/api/admin/users", {}, regularCookie));
    expect(regular.status).toBe(403);

    const superAdmin = await usersRoute.GET(request("/api/admin/users", {}, superAdminCookie));
    expect(superAdmin.status).toBe(200);
    const body = (await superAdmin.json()) as {
      users: Array<{ username: string; isSuperAdmin: boolean }>;
      registrationEnabled: boolean;
    };
    expect(body.registrationEnabled).toBe(true);
    expect(body.users.find((user) => user.username === "super_admin")?.isSuperAdmin).toBe(true);
    expect(body.users.some((user) => user.username === "regular_user")).toBe(true);
  });

  it("lets only the super admin change the registration switch", async () => {
    const regular = await registrationRoute.PATCH(
      request("/api/admin/registration", { method: "PATCH", body: JSON.stringify({ enabled: false }) }, regularCookie),
    );
    expect(regular.status).toBe(403);

    const disabled = await registrationRoute.PATCH(
      request("/api/admin/registration", { method: "PATCH", body: JSON.stringify({ enabled: false }) }, superAdminCookie),
    );
    expect(disabled.status).toBe(200);

    const blocked = await login(loginRequest("closed_user", "correct-horse"));
    expect(blocked.status).toBe(403);

    const enabled = await registrationRoute.PATCH(
      request("/api/admin/registration", { method: "PATCH", body: JSON.stringify({ enabled: true }) }, superAdminCookie),
    );
    expect(enabled.status).toBe(200);
  });

  it("creates, revokes, and consumes single-use invites", async () => {
    const created = await invitesRoute.POST(request("/api/admin/invites", { method: "POST" }, superAdminCookie));
    expect(created.status).toBe(201);
    const createdBody = (await created.json()) as { invite: { id: string }; url: string };
    const token = new URL(createdBody.url).searchParams.get("invite");
    expect(token).toBeTruthy();

    const listed = await invitesRoute.GET(request("/api/admin/invites", {}, superAdminCookie));
    const listedBody = (await listed.json()) as { invites: Array<{ id: string; status: string }> };
    expect(listedBody.invites.find((invite) => invite.id === createdBody.invite.id)?.status).toBe("pending");

    await registrationRoute.PATCH(
      request("/api/admin/registration", { method: "PATCH", body: JSON.stringify({ enabled: false }) }, superAdminCookie),
    );
    const invited = await login(loginRequest("invited_admin_user", "correct-horse", token ?? undefined));
    expect(invited.status).toBe(200);

    const reused = await login(loginRequest("other_invited_user", "correct-horse", token ?? undefined));
    expect(reused.status).toBe(422);

    const second = await invitesRoute.POST(request("/api/admin/invites", { method: "POST" }, superAdminCookie));
    const secondBody = (await second.json()) as { invite: { id: string } };
    const revoked = await inviteRoute.DELETE(
      request(`/api/admin/invites/${secondBody.invite.id}`, { method: "DELETE" }, superAdminCookie),
      { params: Promise.resolve({ id: secondBody.invite.id }) },
    );
    expect(revoked.status).toBe(200);
  });

  it("copies the original pending invite link without exposing tokens in listings", async () => {
    const created = await invitesRoute.POST(request("/api/admin/invites", { method: "POST" }, superAdminCookie));
    expect(created.status).toBe(201);
    const createdBody = (await created.json()) as {
      invite: { id: string; canCopyLink: boolean };
      url: string;
    };
    expect(createdBody.invite.canCopyLink).toBe(true);
    const token = new URL(createdBody.url).searchParams.get("invite");
    expect(token).toBeTruthy();

    const raw = await prisma.registrationInvite.findUniqueOrThrow({
      where: { id: createdBody.invite.id },
      select: { tokenHash: true, tokenEncrypted: true },
    });
    expect(raw.tokenEncrypted).toBeTruthy();
    expect(raw.tokenEncrypted).not.toBe(token);

    const listed = await invitesRoute.GET(request("/api/admin/invites", {}, superAdminCookie));
    const listedBody = (await listed.json()) as {
      invites: Array<{ id: string; canCopyLink: boolean; tokenEncrypted?: string; url?: string }>;
    };
    const listedInvite = listedBody.invites.find((invite) => invite.id === createdBody.invite.id);
    expect(listedInvite).toMatchObject({ canCopyLink: true });
    expect(listedInvite?.tokenEncrypted).toBeUndefined();
    expect(listedInvite?.url).toBeUndefined();
    expect(JSON.stringify(listedBody)).not.toContain(token);

    const copied = await linkRoute.GET(
      request(`/api/admin/invites/${createdBody.invite.id}/link`, {}, superAdminCookie),
      { params: Promise.resolve({ id: createdBody.invite.id }) },
    );
    expect(copied.status).toBe(200);
    expect(((await copied.json()) as { url: string }).url).toBe(createdBody.url);

    const stillPending = await prisma.registrationInvite.findUniqueOrThrow({
      where: { id: createdBody.invite.id },
    });
    expect(stillPending.usedAt).toBeNull();
    expect(stillPending.revokedAt).toBeNull();

    const anonymous = await linkRoute.GET(
      request(`/api/admin/invites/${createdBody.invite.id}/link`),
      { params: Promise.resolve({ id: createdBody.invite.id }) },
    );
    expect(anonymous.status).toBe(401);

    const regular = await linkRoute.GET(
      request(`/api/admin/invites/${createdBody.invite.id}/link`, {}, regularCookie),
      { params: Promise.resolve({ id: createdBody.invite.id }) },
    );
    expect(regular.status).toBe(403);

    await prisma.registrationInvite.update({
      where: { id: createdBody.invite.id },
      data: { usedAt: new Date() },
    });
    const used = await linkRoute.GET(
      request(`/api/admin/invites/${createdBody.invite.id}/link`, {}, superAdminCookie),
      { params: Promise.resolve({ id: createdBody.invite.id }) },
    );
    expect(used.status).toBe(409);
    expect(((await used.json()) as { error: { code: string } }).error.code).toBe("invite_not_pending");

    const legacy = await prisma.registrationInvite.create({
      data: { tokenHash: `legacy-${Date.now()}`, createdById: superAdminId },
    });
    const legacyCopy = await linkRoute.GET(
      request(`/api/admin/invites/${legacy.id}/link`, {}, superAdminCookie),
      { params: Promise.resolve({ id: legacy.id }) },
    );
    expect(legacyCopy.status).toBe(409);
    expect(((await legacyCopy.json()) as { error: { code: string } }).error.code).toBe("invite_link_unavailable");

    const tampered = await prisma.registrationInvite.create({
      data: {
        tokenHash: `tampered-${Date.now()}`,
        tokenEncrypted: "v1.invalid.invalid.invalid",
        createdById: superAdminId,
      },
    });
    const tamperedCopy = await linkRoute.GET(
      request(`/api/admin/invites/${tampered.id}/link`, {}, superAdminCookie),
      { params: Promise.resolve({ id: tampered.id }) },
    );
    expect(tamperedCopy.status).toBe(409);
    expect(((await tamperedCopy.json()) as { error: { code: string } }).error.code).toBe("invite_link_unavailable");
  });

  it("disables and re-enables an account, invalidating its session", async () => {
    const target = await createTestUser(prisma, { username: "toggle_user" });
    const targetCookie = await sessionCookieFor(target);

    const disabled = await userRoute.PATCH(
      request(
        `/api/admin/users/${target.id}`,
        { method: "PATCH", body: JSON.stringify({ disabled: true }) },
        superAdminCookie,
      ),
      { params: Promise.resolve({ userId: target.id }) },
    );
    expect(disabled.status).toBe(200);

    const blockedLogin = await login(loginRequest("toggle_user", "test-password"));
    expect(blockedLogin.status).toBe(403);

    const blockedSession = await adminSession(request("/api/admin/session", {}, targetCookie));
    expect(blockedSession.status).toBe(401);

    const enabled = await userRoute.PATCH(
      request(
        `/api/admin/users/${target.id}`,
        { method: "PATCH", body: JSON.stringify({ disabled: false }) },
        superAdminCookie,
      ),
      { params: Promise.resolve({ userId: target.id }) },
    );
    expect(enabled.status).toBe(200);
  });

  it("prevents self-disable and self-delete", async () => {
    const disable = await userRoute.PATCH(
      request(
        `/api/admin/users/${superAdminId}`,
        { method: "PATCH", body: JSON.stringify({ disabled: true }) },
        superAdminCookie,
      ),
      { params: Promise.resolve({ userId: superAdminId }) },
    );
    expect(disable.status).toBe(403);

    const remove = await userRoute.DELETE(
      request(
        `/api/admin/users/${superAdminId}`,
        { method: "DELETE", body: JSON.stringify({ confirm: true }) },
        superAdminCookie,
      ),
      { params: Promise.resolve({ userId: superAdminId }) },
    );
    expect(remove.status).toBe(403);
  });

  it("deletes another account and its workspace", async () => {
    const target = await createTestUser(prisma, { username: "delete_user" });
    const classroom = await createOwnedClass(prisma, target.id, { name: "Delete me" });
    const lesson = await prisma.lesson.create({
      data: {
        classId: classroom.id,
        accessCode: nextTestAccessCode(),
        title: "Delete lesson",
        originalFilename: "delete.pdf",
        storageKey: "lessons/delete/original.pdf",
        checksum: `delete-${Date.now()}`,
        sizeBytes: 100,
        pageCount: 1,
      },
    });
    const targetCookie = await sessionCookieFor(target);

    const removed = await userRoute.DELETE(
      request(
        `/api/admin/users/${target.id}`,
        { method: "DELETE", body: JSON.stringify({ confirm: true }) },
        superAdminCookie,
      ),
      { params: Promise.resolve({ userId: target.id }) },
    );
    expect(removed.status).toBe(200);
    expect(await prisma.user.findUnique({ where: { id: target.id } })).toBeNull();
    expect(await prisma.class.findUnique({ where: { id: classroom.id } })).toBeNull();
    expect(await prisma.lesson.findUnique({ where: { id: lesson.id } })).toBeNull();

    const oldSession = await adminSession(request("/api/admin/session", {}, targetCookie));
    expect(oldSession.status).toBe(401);

    expect(regularId).not.toBe(target.id);
  });
});

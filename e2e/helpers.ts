import { readFileSync } from "node:fs";
import { PrismaClient, type Prisma } from "@prisma/client";
import { expect, type Page } from "@playwright/test";
import { hashPassword } from "../src/server/auth/password";
import { normalizeUsername } from "../src/server/auth/username";

// Matches prisma/seed.ts so the seeded Demo Class and Demo Lesson stay reachable.
export const E2E_USERNAME = "demo";
export const E2E_PASSWORD = "demo-password";

export function databaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const envFile = readFileSync(".env", "utf8");
  const match = envFile.match(/^DATABASE_URL=(.+)$/m);
  if (!match) throw new Error("DATABASE_URL is not configured");
  return match[1].trim();
}

export function prismaClient() {
  return new PrismaClient({ datasources: { db: { url: databaseUrl() } } });
}

export async function ensureE2eTeacher(prisma: PrismaClient) {
  const username = E2E_USERNAME.trim();
  const passwordHash = await hashPassword(E2E_PASSWORD);
  const user = await prisma.user.upsert({
    where: { usernameNormalized: normalizeUsername(username) },
    update: { username, passwordHash, disabledAt: null },
    create: { username, usernameNormalized: normalizeUsername(username), passwordHash },
    select: { id: true, username: true },
  });

  const settings = await prisma.appSetting.findUnique({
    where: { id: "singleton" },
    select: { superAdminId: true },
  });
  if (!settings) {
    await prisma.appSetting.create({ data: { id: "singleton", superAdminId: user.id } });
  } else if (!settings.superAdminId) {
    await prisma.appSetting.update({ where: { id: "singleton" }, data: { superAdminId: user.id } });
  }

  return user;
}

async function e2eTeacher(prisma: PrismaClient) {
  const existing = await prisma.user.findUnique({
    where: { usernameNormalized: normalizeUsername(E2E_USERNAME) },
    select: { id: true, username: true },
  });
  return existing ?? ensureE2eTeacher(prisma);
}

/**
 * Creates a class owned by the shared e2e teacher so seeded lessons are reachable
 * through the admin UI after signing in as that teacher.
 */
export async function createOwnedClass(
  prisma: PrismaClient,
  data: Omit<Prisma.ClassUncheckedCreateInput, "ownerId">,
) {
  const owner = await e2eTeacher(prisma);
  return prisma.class.create({ data: { ...data, ownerId: owner.id } });
}

/**
 * Signs in with the shared account, registering it through the form when the
 * database has not been seeded yet (for example in the Compose e2e setup).
 */
export async function loginAsTeacher(page: Page) {
  await page.goto("/el/login");
  await page.getByLabel("Όνομα χρήστη").fill(E2E_USERNAME);
  await page.getByLabel("Κωδικός πρόσβασης", { exact: true }).fill(E2E_PASSWORD);
  await page.getByLabel("Επιβεβαίωση κωδικού").fill(E2E_PASSWORD);
  await page.getByTestId("login-submit").click();
  await expect(page).toHaveURL(/\/el\/admin/);
}

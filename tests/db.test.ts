import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { resetEnvCache } from "@/lib/env";
import {
  createSqliteClient,
  getPrismaForHost,
  getPrismaForTenant,
  resetPrismaClients,
} from "@/server/db";

const directories: string[] = [];
const originalEnv = { ...process.env };

async function sqliteEnvironment(): Promise<string> {
  const directory = await mkdtemp(path.join(tmpdir(), "lessonlab-db-"));
  directories.push(directory);
  process.env.DB_PROVIDER = "sqlite";
  process.env.SQLITE_DATA_DIR = directory;
  process.env.TENANT_BASE_DOMAIN = "localhost";
  process.env.APP_BASE_URL = "http://localhost:3000";
  process.env.AUTH_SECRET = "a".repeat(40);
  process.env.AI_PROVIDER = "mock";
  delete process.env.DATABASE_URL;
  resetEnvCache();
  return directory;
}

afterEach(async () => {
  await resetPrismaClients();
  for (const key of Object.keys(process.env)) {
    if (!(key in originalEnv)) delete process.env[key];
  }
  Object.assign(process.env, originalEnv);
  resetEnvCache();
  await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
});

describe("Prisma tenant clients", () => {
  it("reuses one client per tenant and keeps tenants separate", async () => {
    await sqliteEnvironment();
    const first = getPrismaForTenant("app1");
    const second = getPrismaForTenant("app1");
    const other = getPrismaForTenant("app2");
    expect(first).toBe(second);

    const [app1, app2] = await Promise.all([first, other]);
    await app1.user.create({
      data: { username: "teacher", usernameNormalized: "teacher", passwordHash: "hash" },
    });
    expect(await app1.user.count()).toBe(1);
    expect(await app2.user.count()).toBe(0);
  });

  it("resolves the database from the request host", async () => {
    const directory = await sqliteEnvironment();
    const client = await getPrismaForHost("app1.localhost:3000");
    expect(client).toBeDefined();
    expect(await readdir(directory)).toContain("app1.db");
  });

  it("rejects a nested tenant host without creating files", async () => {
    const directory = await sqliteEnvironment();
    await expect(getPrismaForHost("deep.app1.localhost")).rejects.toMatchObject({ status: 400 });
    expect(await readdir(directory)).toEqual([]);
  });

  it("handles concurrent writes from two clients without a busy failure", async () => {
    await sqliteEnvironment();
    const first = (await createSqliteClient("app1")) as Awaited<ReturnType<typeof createSqliteClient>>;
    const second = (await createSqliteClient("app1")) as Awaited<ReturnType<typeof createSqliteClient>>;
    try {
      await Promise.all([
        first.user.create({ data: { username: "one", usernameNormalized: "one", passwordHash: "hash" } }),
        second.user.create({ data: { username: "two", usernameNormalized: "two", passwordHash: "hash" } }),
      ]);
      expect(await first.user.count()).toBe(2);
    } finally {
      await first.$disconnect();
      await second.$disconnect();
    }
  });
});

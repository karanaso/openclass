import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { resetEnvCache } from "@/lib/env";
import { getStorageForTenant, resetStorage } from "@/server/storage";

const directories: string[] = [];
const originalEnv = { ...process.env };

async function configure(provider: "postgresql" | "sqlite"): Promise<string> {
  const directory = await mkdtemp(path.join(tmpdir(), "lessonlab-storage-"));
  directories.push(directory);
  process.env.DB_PROVIDER = provider;
  process.env.STORAGE_ROOT = directory;
  process.env.AI_PROVIDER = "mock";
  process.env.AUTH_SECRET = "a".repeat(40);
  if (provider === "postgresql") {
    process.env.DATABASE_URL = "postgresql://user:pass@localhost:5432/db";
  } else {
    delete process.env.DATABASE_URL;
  }
  resetEnvCache();
  resetStorage();
  return directory;
}

afterEach(async () => {
  resetStorage();
  for (const key of Object.keys(process.env)) {
    if (!(key in originalEnv)) delete process.env[key];
  }
  Object.assign(process.env, originalEnv);
  resetEnvCache();
  await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
});

describe("tenant storage", () => {
  it("keeps the flat storage root for PostgreSQL", async () => {
    const directory = await configure("postgresql");
    expect(getStorageForTenant("app1").getRoot()).toBe(path.resolve(directory));
    expect(getStorageForTenant("app2").getRoot()).toBe(path.resolve(directory));
  });

  it("isolates SQLite tenants under separate roots", async () => {
    const directory = await configure("sqlite");
    const app1 = getStorageForTenant("app1");
    const app2 = getStorageForTenant("app2");
    expect(app1.getRoot()).toBe(path.join(path.resolve(directory), "tenants", "app1"));
    expect(app2.getRoot()).toBe(path.join(path.resolve(directory), "tenants", "app2"));

    await app1.put("lessons/one/file.pdf", "app1");
    expect(await app1.exists("lessons/one/file.pdf")).toBe(true);
    expect(await app2.exists("lessons/one/file.pdf")).toBe(false);
  });

  it("rejects traversal keys", async () => {
    await configure("sqlite");
    const storage = getStorageForTenant("app1");
    await expect(storage.put("../escape.txt", "x")).rejects.toThrow(/Path traversal/);
  });
});

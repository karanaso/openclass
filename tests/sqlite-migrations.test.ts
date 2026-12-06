import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { PrismaClient as SqlitePrismaClient } from "@prisma/client-sqlite";
import { afterEach, describe, expect, it } from "vitest";
import {
  applySqliteMigrations,
  provisionSqliteDatabase,
  splitSqlStatements,
  type SqliteMigration,
} from "@/server/sqlite/migrations";

const directories: string[] = [];

async function tempDatabase(): Promise<{ directory: string; databasePath: string }> {
  const directory = await mkdtemp(path.join(tmpdir(), "lessonlab-sqlite-"));
  directories.push(directory);
  return { directory, databasePath: path.join(directory, "app1.db") };
}

function clientFor(databasePath: string): InstanceType<typeof SqlitePrismaClient> {
  return new SqlitePrismaClient({ datasourceUrl: `file:${databasePath}` });
}

afterEach(async () => {
  await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
});

describe("splitSqlStatements", () => {
  it("keeps semicolons inside quotes and skips comments", () => {
    const statements = splitSqlStatements(`
      -- comment with ; inside
      CREATE TABLE "A" ("value" TEXT);
      INSERT INTO "A" ("value") VALUES ('a;b');
      /* block ; comment */
      CREATE INDEX "A_value_idx" ON "A"("value");
    `);
    expect(statements).toHaveLength(3);
    expect(statements[1]).toContain("'a;b'");
  });
});

describe("SQLite tenant provisioning", () => {
  it("creates the schema and records migrations", async () => {
    const { databasePath } = await tempDatabase();
    const client = clientFor(databasePath);
    try {
      await provisionSqliteDatabase(client as never, databasePath);
      const tables = await client.$queryRawUnsafe<Array<{ name: string }>>(
        `SELECT "name" FROM sqlite_master WHERE type = 'table' ORDER BY "name"`,
      );
      const names = tables.map((table) => table.name);
      expect(names).toContain("User");
      expect(names).toContain("Lesson");
      expect(names).toContain("_tenant_migrations");

      const migrations = await client.$queryRawUnsafe<Array<{ name: string }>>(
        `SELECT "name" FROM "_tenant_migrations"`,
      );
      expect(migrations).toEqual([{ name: "0001_init" }]);

      await provisionSqliteDatabase(client as never, databasePath);
      expect(await client.user.count()).toBe(0);
    } finally {
      await client.$disconnect();
    }
  });

  it("rejects a changed checksum for an applied migration", async () => {
    const { databasePath } = await tempDatabase();
    const client = clientFor(databasePath);
    try {
      await provisionSqliteDatabase(client as never, databasePath);
      const changed: SqliteMigration[] = [{ name: "0001_init", checksum: "different", sql: "SELECT 1;" }];
      await expect(applySqliteMigrations(client as never, changed)).rejects.toThrow(/changed after it was applied/);
    } finally {
      await client.$disconnect();
    }
  });

  it("rolls back a failed migration", async () => {
    const { databasePath } = await tempDatabase();
    const client = clientFor(databasePath);
    try {
      const migration: SqliteMigration[] = [
        {
          name: "0001_broken",
          checksum: "broken",
          sql: `CREATE TABLE "ShouldRollback" ("id" TEXT PRIMARY KEY);\nTHIS IS NOT SQL;`,
        },
      ];
      await expect(applySqliteMigrations(client as never, migration)).rejects.toThrow();
      const tables = await client.$queryRawUnsafe<Array<{ name: string }>>(
        `SELECT "name" FROM sqlite_master WHERE type = 'table' AND "name" = 'ShouldRollback'`,
      );
      expect(tables).toHaveLength(0);
    } finally {
      await client.$disconnect();
    }
  });

  it("converges when two clients provision the same tenant", async () => {
    const { databasePath } = await tempDatabase();
    const first = clientFor(databasePath);
    const second = clientFor(databasePath);
    try {
      await Promise.all([
        provisionSqliteDatabase(first as never, databasePath),
        provisionSqliteDatabase(second as never, databasePath),
      ]);
      const migrations = await first.$queryRawUnsafe<Array<{ name: string }>>(
        `SELECT "name" FROM "_tenant_migrations"`,
      );
      expect(migrations).toEqual([{ name: "0001_init" }]);
    } finally {
      await first.$disconnect();
      await second.$disconnect();
    }
  });
});

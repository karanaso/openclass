import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";

export const MIGRATIONS_DIR = path.resolve(process.cwd(), "prisma/sqlite/migrations");
const MIGRATION_TABLE = "_tenant_migrations";
const LOCK_STALE_MS = 60_000;
const LOCK_TIMEOUT_MS = 20_000;

export type SqliteMigration = {
  name: string;
  checksum: string;
  sql: string;
};

type MigrationRow = { name: string; checksum: string };

type SqlClient = {
  $executeRawUnsafe: (query: string, ...values: unknown[]) => Promise<number>;
  $queryRawUnsafe: <T = unknown>(query: string, ...values: unknown[]) => Promise<T>;
  $transaction: <T>(fn: (tx: SqlClient) => Promise<T>) => Promise<T>;
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function splitSqlStatements(sql: string): string[] {
  const statements: string[] = [];
  let current = "";
  let quote: "'" | '"' | "`" | "]" | null = null;

  for (let index = 0; index < sql.length; index += 1) {
    const char = sql[index];
    const next = sql[index + 1];

    if (quote) {
      current += char;
      if (char === quote) {
        if (next === quote) {
          current += next;
          index += 1;
        } else {
          quote = null;
        }
      }
      continue;
    }

    if (char === "'" || char === '"' || char === "`") {
      quote = char;
      current += char;
      continue;
    }
    if (char === "[") {
      quote = "]";
      current += char;
      continue;
    }
    if (char === "-" && next === "-") {
      const newline = sql.indexOf("\n", index);
      if (newline === -1) break;
      index = newline - 1;
      current += "\n";
      continue;
    }
    if (char === "/" && next === "*") {
      const end = sql.indexOf("*/", index + 2);
      index = end === -1 ? sql.length : end + 1;
      current += " ";
      continue;
    }
    if (char === ";") {
      const statement = current.trim();
      if (statement) statements.push(statement);
      current = "";
      continue;
    }
    current += char;
  }

  const tail = current.trim();
  if (tail) statements.push(tail);
  return statements;
}

export async function loadSqliteMigrations(directory = MIGRATIONS_DIR): Promise<SqliteMigration[]> {
  let entries;
  try {
    entries = await fs.readdir(directory, { withFileTypes: true });
  } catch (error) {
    throw new Error(`SQLite migrations directory is unavailable: ${directory}`, { cause: error });
  }

  const migrations: SqliteMigration[] = [];
  for (const entry of entries.filter((item) => item.isDirectory()).sort((a, b) => a.name.localeCompare(b.name))) {
    const file = path.join(directory, entry.name, "migration.sql");
    const sql = await fs.readFile(file, "utf8");
    migrations.push({
      name: entry.name,
      checksum: createHash("sha256").update(sql).digest("hex"),
      sql,
    });
  }
  return migrations;
}

export async function applySqliteMigrations(
  client: SqlClient,
  migrations?: SqliteMigration[],
): Promise<void> {
  const pendingMigrations = migrations ?? (await loadSqliteMigrations());
  await client.$executeRawUnsafe(
    `CREATE TABLE IF NOT EXISTS "${MIGRATION_TABLE}" ("name" TEXT NOT NULL PRIMARY KEY, "checksum" TEXT NOT NULL, "appliedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  );
  const applied = await client.$queryRawUnsafe<MigrationRow[]>(
    `SELECT "name", "checksum" FROM "${MIGRATION_TABLE}" ORDER BY "name"`,
  );
  const appliedByName = new Map(applied.map((row) => [row.name, row.checksum]));

  for (const migration of pendingMigrations) {
    const existing = appliedByName.get(migration.name);
    if (existing) {
      if (existing !== migration.checksum) {
        throw new Error(`SQLite migration ${migration.name} has changed after it was applied`);
      }
      continue;
    }

    const statements = splitSqlStatements(migration.sql);
    await client.$transaction(async (tx) => {
      for (const statement of statements) {
        await tx.$executeRawUnsafe(statement);
      }
      await tx.$executeRawUnsafe(
        `INSERT INTO "${MIGRATION_TABLE}" ("name", "checksum") VALUES (?, ?)`,
        migration.name,
        migration.checksum,
      );
    });
  }
}

async function acquireProvisionLock(lockPath: string): Promise<() => Promise<void>> {
  const startedAt = Date.now();
  for (;;) {
    try {
      const handle = await fs.open(lockPath, "wx");
      await handle.writeFile(`${process.pid}\n`);
      return async () => {
        await handle.close();
        await fs.rm(lockPath, { force: true });
      };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;

      try {
        const stats = await fs.stat(lockPath);
        if (Date.now() - stats.mtimeMs > LOCK_STALE_MS) {
          await fs.rm(lockPath, { force: true });
          continue;
        }
      } catch {
        continue;
      }

      if (Date.now() - startedAt > LOCK_TIMEOUT_MS) {
        throw new Error(`Timed out waiting for SQLite tenant provisioning lock: ${lockPath}`);
      }
      await sleep(100);
    }
  }
}

export async function provisionSqliteDatabase(client: SqlClient, databasePath: string): Promise<void> {
  await fs.mkdir(path.dirname(databasePath), { recursive: true });
  const release = await acquireProvisionLock(`${databasePath}.provision.lock`);
  try {
    await client.$queryRawUnsafe("PRAGMA busy_timeout = 5000");
    await applySqliteMigrations(client);
    await client.$queryRawUnsafe("PRAGMA journal_mode = WAL");
  } finally {
    await release();
  }
}

import { promises as fs } from "node:fs";
import { getEnv, validateSqliteDataDir } from "@/lib/env";
import { getPrismaForTenant, resetPrismaClients } from "@/server/db";

export async function main(): Promise<void> {
  const env = getEnv();
  if (env.DB_PROVIDER !== "sqlite") {
    console.log("migrate-sqlite-tenants: DB_PROVIDER is not sqlite; nothing to do");
    return;
  }

  validateSqliteDataDir(env);
  await fs.mkdir(env.SQLITE_DATA_DIR, { recursive: true });

  let tenants: string[] = [];
  try {
    const entries = await fs.readdir(env.SQLITE_DATA_DIR, { withFileTypes: true });
    tenants = entries
      .filter((entry) => entry.isFile() && entry.name.endsWith(".db"))
      .map((entry) => entry.name.slice(0, -".db".length))
      .sort();
  } catch {
    tenants = [];
  }

  if (tenants.length === 0) tenants = ["main"];

  try {
    for (const tenantId of tenants) {
      await getPrismaForTenant(tenantId);
      console.log(`migrate-sqlite-tenants: ready ${tenantId}`);
    }
  } finally {
    await resetPrismaClients();
  }
}

void main().catch((error) => {
  console.error("migrate-sqlite-tenants: failed");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

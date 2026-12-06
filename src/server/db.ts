import { PrismaClient } from "@prisma/client";
import { PrismaClient as SqlitePrismaClient } from "@prisma/client-sqlite";
import { getEnv } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { provisionSqliteDatabase } from "@/server/sqlite/migrations";
import {
  isValidTenantId,
  resolveTenantFromHost,
  tenantBaseDomain,
  tenantDatabasePath,
  type DatabaseProvider,
} from "@/server/tenancy";

type SqliteClientPromise = Promise<PrismaClient>;

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  sqliteClients?: Map<string, SqliteClientPromise>;
};

function logOptions() {
  return process.env.NODE_ENV === "development" ? (["warn", "error"] as const) : (["error"] as const);
}

function getPostgresClient(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = new PrismaClient({ log: [...logOptions()] });
  }
  return globalForPrisma.prisma;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isSqliteBusy(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const record = error as { code?: unknown; message?: unknown };
  if (record.code === "P2034") return true;
  return (
    typeof record.message === "string" &&
    (record.message.includes("SQLITE_BUSY") || record.message.includes("database is locked"))
  );
}

export async function createSqliteClient(tenantId: string): Promise<PrismaClient> {
  const env = getEnv();
  const databasePath = tenantDatabasePath(tenantId, env.SQLITE_DATA_DIR);
  const base = new SqlitePrismaClient({
    datasourceUrl: `file:${databasePath}`,
    log: [...logOptions()],
  });

  try {
    await provisionSqliteDatabase(base as never, databasePath);
  } catch (error) {
    await base.$disconnect().catch(() => undefined);
    throw error;
  }

  const retrying = base.$extends({
    query: {
      $allModels: {
        async $allOperations({ args, query }) {
          let lastError: unknown;
          for (let attempt = 0; attempt < 4; attempt += 1) {
            try {
              return await query(args);
            } catch (error) {
              lastError = error;
              if (!isSqliteBusy(error) || attempt === 3) throw error;
              await sleep(25 * 2 ** attempt);
            }
          }
          throw lastError;
        },
      },
    },
  });

  return retrying as unknown as PrismaClient;
}

function provider(): DatabaseProvider {
  return getEnv().DB_PROVIDER;
}

export function getPrismaForTenant(tenantId: string): Promise<PrismaClient> {
  if (provider() === "postgresql") return Promise.resolve(getPostgresClient());
  if (!isValidTenantId(tenantId)) {
    return Promise.reject(new AppError("invalid_tenant", "Invalid tenant identifier", 400));
  }

  const clients = (globalForPrisma.sqliteClients ??= new Map());
  const existing = clients.get(tenantId);
  if (existing) return existing;

  const created = createSqliteClient(tenantId);
  clients.set(tenantId, created);
  void created.catch(() => {
    if (clients.get(tenantId) === created) clients.delete(tenantId);
  });
  return created;
}

export function getPrismaForHost(host: string): Promise<PrismaClient> {
  if (provider() === "postgresql") return Promise.resolve(getPostgresClient());
  const env = getEnv();
  const tenantId = resolveTenantFromHost(host, {
    provider: env.DB_PROVIDER,
    baseDomain: tenantBaseDomain(env),
  });
  if (tenantId === null) {
    return Promise.reject(new AppError("invalid_tenant_host", "Unsupported tenant host", 400));
  }
  return getPrismaForTenant(tenantId);
}

function requestHost(headersValue: Headers): string {
  const forwarded = headersValue.get("x-forwarded-host");
  if (forwarded) return forwarded.split(",")[0].trim();
  return headersValue.get("host") ?? "";
}

export async function getRequestTenantId(): Promise<string> {
  if (provider() === "postgresql") return "main";
  const { headers: nextHeaders } = await import("next/headers");
  const env = getEnv();
  const tenantId = resolveTenantFromHost(requestHost(await nextHeaders()), {
    provider: env.DB_PROVIDER,
    baseDomain: tenantBaseDomain(env),
  });
  if (tenantId === null) {
    throw new AppError("invalid_tenant_host", "Unsupported tenant host", 400);
  }
  return tenantId;
}

export async function getPrisma(): Promise<PrismaClient> {
  if (provider() === "postgresql") return getPostgresClient();
  return getPrismaForTenant(await getRequestTenantId());
}

/** Test-only access to the singleton PostgreSQL client. */
export function getPostgresClientForTests(): PrismaClient {
  if (provider() !== "postgresql") {
    throw new Error("getPostgresClientForTests requires DB_PROVIDER=postgresql");
  }
  return getPostgresClient();
}

export async function resetPrismaClients(): Promise<void> {
  const clients = globalForPrisma.sqliteClients;
  globalForPrisma.sqliteClients = undefined;
  if (clients) {
    await Promise.allSettled(
      [...clients.values()].map(async (clientPromise) => {
        const client = await clientPromise;
        await client.$disconnect();
      }),
    );
  }
  if (globalForPrisma.prisma) {
    await globalForPrisma.prisma.$disconnect().catch(() => undefined);
    globalForPrisma.prisma = undefined;
  }
}

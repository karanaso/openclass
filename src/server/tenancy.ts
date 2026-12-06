import path from "node:path";
import { isValidTenantId, tenantBaseDomain as baseDomain } from "@/lib/tenant-host";
import type { Env } from "@/lib/env";

export {
  MAIN_TENANT,
  isValidTenantId,
  normalizeHostname,
  resolveTenantFromHost,
  type DatabaseProvider,
} from "@/lib/tenant-host";

export function tenantBaseDomain(env: Pick<Env, "APP_BASE_URL" | "TENANT_BASE_DOMAIN">): string {
  return baseDomain(env);
}

export function tenantDatabasePath(tenantId: string, dataDir: string): string {
  if (!isValidTenantId(tenantId)) {
    throw new Error(`Invalid tenant identifier: ${tenantId}`);
  }
  const root = path.resolve(dataDir);
  const databasePath = path.resolve(root, `${tenantId}.db`);
  const relative = path.relative(root, databasePath);
  if (relative.startsWith("..") || path.isAbsolute(relative) || relative.includes(path.sep)) {
    throw new Error(`Tenant database escapes the configured directory: ${tenantId}`);
  }
  return databasePath;
}

export function tenantStorageRoot(storageRoot: string, tenantId: string): string {
  if (!isValidTenantId(tenantId)) {
    throw new Error(`Invalid tenant identifier: ${tenantId}`);
  }
  return path.join(path.resolve(storageRoot), "tenants", tenantId);
}

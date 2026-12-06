import { NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import { getPrismaForHost } from "@/server/db";
import { getRedis } from "@/server/redis";
import { getStorageForTenant } from "@/server/storage";
import { resolveTenantFromHost, tenantBaseDomain } from "@/server/tenancy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

export async function GET(request: Request) {
  const checks = {
    env: false,
    database: false,
    redis: false,
    storage: false,
  };

  let env;
  try {
    env = getEnv();
    checks.env = true;
  } catch {
    checks.env = false;
    return NextResponse.json(
      { status: "degraded", checks, backend: "unknown", timestamp: new Date().toISOString() },
      { status: 503 },
    );
  }

  const forwarded = request.headers.get("x-forwarded-host");
  const host = forwarded?.split(",")[0].trim() || request.headers.get("host") || "";
  const tenant = resolveTenantFromHost(host, {
    provider: env.DB_PROVIDER,
    baseDomain: tenantBaseDomain(env),
  });
  if (tenant === null) {
    return NextResponse.json(
      {
        status: "error",
        error: "invalid_tenant_host",
        backend: env.DB_PROVIDER,
        timestamp: new Date().toISOString(),
      },
      { status: 400 },
    );
  }

  try {
    const db = await getPrismaForHost(host);
    await withTimeout(db.$queryRaw`SELECT 1`, 3000);
    checks.database = true;
  } catch {
    checks.database = false;
  }

  try {
    checks.redis = (await withTimeout(getRedis().ping(), 2000)) === "PONG";
  } catch {
    checks.redis = false;
  }

  try {
    const storage = getStorageForTenant(tenant);
    const key = `.health/${Date.now()}-${Math.random().toString(36).slice(2)}`;
    await withTimeout(storage.put(key, "ok"), 2000);
    await withTimeout(storage.delete(key), 2000);
    checks.storage = true;
  } catch {
    checks.storage = false;
  }

  const ok = Object.values(checks).every(Boolean);
  return NextResponse.json(
    {
      status: ok ? "ok" : "degraded",
      checks,
      backend: env.DB_PROVIDER,
      tenant,
      timestamp: new Date().toISOString(),
    },
    { status: ok ? 200 : 503 },
  );
}

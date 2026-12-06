import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetEnvCache } from "@/lib/env";

const mocks = vi.hoisted(() => ({
  getPrismaForHost: vi.fn(),
  ping: vi.fn(),
  storage: {
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock("@/server/db", () => ({ getPrismaForHost: mocks.getPrismaForHost }));
vi.mock("@/server/redis", () => ({ getRedis: () => ({ ping: mocks.ping }) }));
vi.mock("@/server/storage", () => ({ getStorageForTenant: () => mocks.storage }));

import { GET } from "@/app/api/health/route";

function healthRequest(host: string): Request {
  return new Request(`http://${host}/api/health`, { headers: { "x-forwarded-host": host } });
}

const originalEnv = { ...process.env };

function configure(provider: "postgresql" | "sqlite") {
  process.env.DB_PROVIDER = provider;
  process.env.APP_BASE_URL = "http://localhost:3000";
  process.env.TENANT_BASE_DOMAIN = "localhost";
  process.env.AUTH_SECRET = "a".repeat(40);
  process.env.AI_PROVIDER = "mock";
  process.env.STORAGE_ROOT = "./data";
  if (provider === "postgresql") {
    process.env.DATABASE_URL = "postgresql://user:pass@localhost:5432/db";
  } else {
    delete process.env.DATABASE_URL;
  }
  resetEnvCache();
}

beforeEach(() => {
  mocks.getPrismaForHost.mockReset().mockResolvedValue({ $queryRaw: vi.fn(async () => [1]) });
  mocks.ping.mockReset().mockResolvedValue("PONG");
  mocks.storage.put.mockReset().mockResolvedValue(undefined);
  mocks.storage.delete.mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
  Object.assign(process.env, originalEnv);
  resetEnvCache();
});

describe("health endpoint", () => {
  it("reports the SQLite backend and resolved tenant", async () => {
    configure("sqlite");
    const response = await GET(healthRequest("app1.localhost"));
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.backend).toBe("sqlite");
    expect(body.tenant).toBe("app1");
    expect(body.checks).toEqual({ env: true, database: true, redis: true, storage: true });
  });

  it("degrades when the SQLite storage is not writable", async () => {
    configure("sqlite");
    mocks.storage.put.mockRejectedValueOnce(new Error("read-only"));
    const response = await GET(healthRequest("app1.localhost"));
    const body = await response.json();
    expect(response.status).toBe(503);
    expect(body.checks.storage).toBe(false);
  });

  it("rejects an unsupported tenant host", async () => {
    configure("sqlite");
    const response = await GET(healthRequest("deep.app1.localhost"));
    expect(response.status).toBe(400);
  });

  it("reports the PostgreSQL backend as main", async () => {
    configure("postgresql");
    const response = await GET(healthRequest("app1.localhost"));
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.backend).toBe("postgresql");
    expect(body.tenant).toBe("main");
  });
});

import { afterEach, describe, expect, it } from "vitest";
import { resetEnvCache } from "@/lib/env";
import { assertSameOrigin } from "@/server/auth/guard";

const originalEnv = { ...process.env };

function request(origin: string, url = "http://app1.localhost/api/admin/classes"): Request {
  return new Request(url, { method: "POST", headers: { origin } });
}

function configure(provider: "postgresql" | "sqlite") {
  process.env.DB_PROVIDER = provider;
  process.env.APP_BASE_URL = "http://app2.localhost";
  process.env.AUTH_SECRET = "a".repeat(40);
  process.env.AI_PROVIDER = "mock";
  if (provider === "postgresql") {
    process.env.DATABASE_URL = "postgresql://user:pass@localhost:5432/db";
  } else {
    delete process.env.DATABASE_URL;
  }
  resetEnvCache();
}

afterEach(() => {
  Object.assign(process.env, originalEnv);
  resetEnvCache();
});

describe("same-origin checks", () => {
  it("accepts only the request origin in SQLite host mode", () => {
    configure("sqlite");
    expect(() => assertSameOrigin(request("http://app1.localhost"))).not.toThrow();
    expect(() => assertSameOrigin(request("http://app2.localhost"))).toThrow(/Cross-origin/);
  });

  it("still accepts the configured base URL in PostgreSQL mode", () => {
    configure("postgresql");
    expect(() => assertSameOrigin(request("http://app2.localhost"))).not.toThrow();
  });
});

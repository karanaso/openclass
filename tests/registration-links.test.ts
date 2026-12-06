import { afterEach, describe, expect, it } from "vitest";
import { resetEnvCache } from "@/lib/env";
import { registrationUrlForToken } from "@/server/services/registration-invites";

const originalEnv = { ...process.env };

afterEach(() => {
  Object.assign(process.env, originalEnv);
  resetEnvCache();
});

describe("registration links", () => {
  it("uses the active request origin", () => {
    process.env.APP_BASE_URL = "http://localhost:3000";
    process.env.DEFAULT_LOCALE = "el";
    process.env.AUTH_SECRET = "a".repeat(40);
    process.env.AI_PROVIDER = "mock";
    process.env.DB_PROVIDER = "sqlite";
    resetEnvCache();

    expect(registrationUrlForToken("token", "http://app1.localhost:3000")).toBe(
      "http://app1.localhost:3000/el/login?invite=token",
    );
    expect(registrationUrlForToken("token", "http://app2.localhost:3000")).toBe(
      "http://app2.localhost:3000/el/login?invite=token",
    );
  });

  it("falls back to APP_BASE_URL", () => {
    process.env.APP_BASE_URL = "https://lessons.example.com";
    process.env.DB_PROVIDER = "postgresql";
    process.env.DATABASE_URL = "postgresql://user:pass@localhost:5432/db";
    process.env.DEFAULT_LOCALE = "en";
    process.env.AUTH_SECRET = "a".repeat(40);
    process.env.AI_PROVIDER = "mock";
    resetEnvCache();

    expect(registrationUrlForToken("token")).toBe("https://lessons.example.com/en/login?invite=token");
  });
});

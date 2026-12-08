import { beforeEach, describe, expect, it } from "vitest";
import { resetEnvCache } from "@/lib/env";
import { UnauthorizedError } from "@/lib/errors";
import { assertSameOrigin } from "@/server/auth/guard";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import {
  assertLoginAllowed,
  clearLoginFailures,
  recordLoginFailure,
  assertCodeLookupAllowed,
  clearCodeFailures,
  recordCodeFailure,
  assertStudentLoginAllowed,
  clearStudentLoginFailures,
  recordStudentLoginFailure,
  type RateLimitStore,
} from "@/server/auth/rate-limit";
import { createSessionToken, verifySessionToken } from "@/server/auth/session";
import { normalizeUsername, usernameSchema } from "@/server/auth/username";

const baseEnv = {
  DATABASE_URL: "postgresql://user:pass@localhost:5432/db",
  AUTH_SECRET: "a".repeat(40),
  AI_PROVIDER: "mock",
  LOGIN_MAX_FAILURES: "3",
  LOGIN_WINDOW_SECONDS: "60",
};

function setEnv(overrides: Record<string, string | undefined> = {}) {
  for (const key of Object.keys(process.env)) {
    if (key.startsWith("TEACHER_") || key === "AUTH_SECRET" || key === "DATABASE_URL") {
      delete process.env[key];
    }
  }
  Object.assign(process.env, { ...baseEnv, ...overrides });
  resetEnvCache();
}

beforeEach(() => {
  setEnv();
});

describe("username validation", () => {
  it("normalizes case and whitespace", () => {
    expect(normalizeUsername("  Maria_1 ")).toBe("maria_1");
  });

  it("accepts valid usernames", () => {
    expect(usernameSchema.parse("maria-1")).toBe("maria-1");
    expect(usernameSchema.parse("a_b")).toBe("a_b");
  });

  it("rejects invalid usernames", () => {
    expect(() => usernameSchema.parse("ab")).toThrow();
    expect(() => usernameSchema.parse("maria@example.com")).toThrow();
    expect(() => usernameSchema.parse("a".repeat(33))).toThrow();
  });
});

describe("password hashing", () => {
  it("accepts the correct password and rejects others", async () => {
    const hash = await hashPassword("correct-horse-battery");
    expect(hash).not.toContain("correct-horse-battery");
    expect(await verifyPassword(hash, "correct-horse-battery")).toBe(true);
    expect(await verifyPassword(hash, "wrong")).toBe(false);
  });

  it("rejects malformed stored hashes without throwing", async () => {
    expect(await verifyPassword("not-a-hash", "anything")).toBe(false);
  });
});

describe("teacher session", () => {
  it("round-trips a user-bound token", async () => {
    const token = await createSessionToken({ userId: "user_1", username: "maria" });
    expect(await verifySessionToken(token)).toEqual({
      role: "teacher",
      userId: "user_1",
      username: "maria",
    });
  });

  it("rejects tampered and expired tokens", async () => {
    const token = await createSessionToken({ userId: "user_1", username: "maria" });
    expect(await verifySessionToken(`${token}x`)).toBeNull();
    const expired = await createSessionToken({ userId: "user_1", username: "maria" }, -1);
    expect(await verifySessionToken(expired)).toBeNull();
  });
});

class FakeStore implements RateLimitStore {
  values = new Map<string, number>();
  expirations = new Map<string, number>();

  async get(key: string) {
    return this.expirations.has(key) && this.expirations.get(key)! < Date.now()
      ? null
      : String(this.values.get(key) ?? 0);
  }
  async incr(key: string) {
    const value = (this.values.get(key) ?? 0) + 1;
    this.values.set(key, value);
    return value;
  }
  async expire(key: string, seconds: number) {
    this.expirations.set(key, Date.now() + seconds * 1000);
    return 1;
  }
  async ttl(key: string) {
    const exp = this.expirations.get(key);
    if (!exp) return -1;
    const remaining = Math.round((exp - Date.now()) / 1000);
    return remaining > 0 ? remaining : -1;
  }
  async del(key: string) {
    this.values.delete(key);
    this.expirations.delete(key);
    return 1;
  }
}

describe("login throttling", () => {
  it("locks out by address and clears on success", async () => {
    const store = new FakeStore();
    await recordLoginFailure("1.2.3.4", "maria", store);
    await recordLoginFailure("1.2.3.4", "maria", store);
    await assertLoginAllowed("1.2.3.4", "maria", store);
    await recordLoginFailure("1.2.3.4", "maria", store);
    await expect(assertLoginAllowed("1.2.3.4", "maria", store)).rejects.toThrow(/Too many/);
    await clearLoginFailures("1.2.3.4", "maria", store);
    await expect(assertLoginAllowed("1.2.3.4", "maria", store)).resolves.toBeUndefined();
  });

  it("locks one username independently of other usernames", async () => {
    const store = new FakeStore();
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await recordLoginFailure("9.9.9.9", "maria", store);
    }
    await expect(assertLoginAllowed("9.9.9.9", "maria", store)).rejects.toThrow(/Too many/);
    await expect(assertLoginAllowed("9.9.9.10", "maria", store)).rejects.toThrow(/Too many/);
    await expect(assertLoginAllowed("9.9.9.10", "john", store)).resolves.toBeUndefined();
  });
});

describe("student login throttling", () => {
  it("locks out by address and ID and clears on success", async () => {
    const store = new FakeStore();
    await recordStudentLoginFailure("1.2.3.4", "12345678", store);
    await recordStudentLoginFailure("1.2.3.4", "12345678", store);
    await assertStudentLoginAllowed("1.2.3.4", "12345678", store);
    await recordStudentLoginFailure("1.2.3.4", "12345678", store);
    await expect(assertStudentLoginAllowed("1.2.3.4", "12345678", store)).rejects.toThrow(/Too many/);
    await clearStudentLoginFailures("1.2.3.4", "12345678", store);
    await expect(assertStudentLoginAllowed("1.2.3.4", "12345678", store)).resolves.toBeUndefined();
  });

  it("locks one Student ID independently of other IDs", async () => {
    const store = new FakeStore();
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await recordStudentLoginFailure("9.9.9.9", "12345678", store);
    }
    await expect(assertStudentLoginAllowed("9.9.9.9", "12345678", store)).rejects.toThrow(/Too many/);
    await expect(assertStudentLoginAllowed("9.9.9.10", "12345678", store)).rejects.toThrow(/Too many/);
    await expect(assertStudentLoginAllowed("9.9.9.10", "87654321", store)).resolves.toBeUndefined();
  });

  it("does not share lockouts with teacher logins", async () => {
    const store = new FakeStore();
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await recordLoginFailure("9.9.9.11", "maria", store);
    }
    await expect(assertLoginAllowed("9.9.9.11", "maria", store)).rejects.toThrow(/Too many/);
    await expect(assertStudentLoginAllowed("9.9.9.11", "maria", store)).resolves.toBeUndefined();
  });
});

describe("access code throttling", () => {  it("allows four failures and locks after the fifth", async () => {
    const store = new FakeStore();
    for (let attempt = 0; attempt < 4; attempt += 1) {
      await recordCodeFailure("5.6.7.8", store);
    }
    await expect(assertCodeLookupAllowed("5.6.7.8", store)).resolves.toBeUndefined();

    await recordCodeFailure("5.6.7.8", store);
    await expect(assertCodeLookupAllowed("5.6.7.8", store)).rejects.toMatchObject({ code: "rate_limited" });
  });

  it("reports the remaining lockout time", async () => {
    const store = new FakeStore();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await recordCodeFailure("5.6.7.8", store);
    }

    await expect(assertCodeLookupAllowed("5.6.7.8", store)).rejects.toMatchObject({
      retryAfterSeconds: expect.any(Number),
    });
  });

  it("lets the client retry after the lockout expires", async () => {
    const store = new FakeStore();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await recordCodeFailure("5.6.7.8", store);
    }
    for (const key of store.expirations.keys()) {
      store.expirations.set(key, Date.now() - 1);
    }
    await expect(assertCodeLookupAllowed("5.6.7.8", store)).resolves.toBeUndefined();
  });

  it("clears failures after a successful lookup", async () => {
    const store = new FakeStore();
    for (let attempt = 0; attempt < 4; attempt += 1) {
      await recordCodeFailure("5.6.7.8", store);
    }
    await clearCodeFailures("5.6.7.8", store);

    for (let attempt = 0; attempt < 4; attempt += 1) {
      await recordCodeFailure("5.6.7.8", store);
    }
    await expect(assertCodeLookupAllowed("5.6.7.8", store)).resolves.toBeUndefined();
  });
});

describe("origin checks", () => {
  it("rejects a cross-origin mutation", () => {
    const request = new Request("http://localhost:3000/api/admin/classes", {
      method: "POST",
      headers: { origin: "https://evil.example" },
    });
    expect(() => assertSameOrigin(request)).toThrow(UnauthorizedError);
  });

  it("allows same-origin mutations and safe reads", () => {
    expect(() =>
      assertSameOrigin(new Request("http://localhost:3000/api/admin/classes", { method: "POST", headers: { origin: "http://localhost:3000" } })),
    ).not.toThrow();
    expect(() =>
      assertSameOrigin(new Request("http://localhost:3000/api/admin/classes", { method: "GET", headers: { origin: "https://evil.example" } })),
    ).not.toThrow();
  });
});

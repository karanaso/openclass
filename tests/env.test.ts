import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseEnv, validateSqliteDataDir } from "@/lib/env";

const base = {
  DATABASE_URL: "postgresql://user:pass@localhost:5432/db",
  AUTH_SECRET: "a".repeat(40),
  AI_PROVIDER: "mock",
};

describe("parseEnv", () => {
  it("accepts a valid mock configuration without an OpenAI key", () => {
    const env = parseEnv(base);
    expect(env.DEFAULT_LOCALE).toBe("el");
    expect(env.AI_PROVIDER).toBe("mock");
    expect(env.DB_PROVIDER).toBe("postgresql");
  });

  it("rejects a missing database URL in PostgreSQL mode", () => {
    expect(() => parseEnv({ ...base, DATABASE_URL: undefined })).toThrow(/DATABASE_URL/);
  });

  it("accepts SQLite without a database URL", () => {
    const env = parseEnv({ ...base, DB_PROVIDER: "sqlite", DATABASE_URL: undefined });
    expect(env.DB_PROVIDER).toBe("sqlite");
    expect(env.SQLITE_DATA_DIR).toBe("./data/sqlite");
    expect(env.DATABASE_URL).toBeUndefined();
  });

  it("rejects an unsupported database provider", () => {
    expect(() => parseEnv({ ...base, DB_PROVIDER: "mysql" })).toThrow(/DB_PROVIDER/);
  });

  it("validates a writable SQLite directory", () => {
    const dir = mkdtempSync(join(tmpdir(), "lessonlab-sqlite-"));
    try {
      expect(() => validateSqliteDataDir(parseEnv({ ...base, DB_PROVIDER: "sqlite", SQLITE_DATA_DIR: dir }))).not.toThrow();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("rejects an unusable SQLite directory", () => {
    const dir = mkdtempSync(join(tmpdir(), "lessonlab-sqlite-file-"));
    const file = join(dir, "not-a-directory");
    writeFileSync(file, "x");
    try {
      expect(() =>
        validateSqliteDataDir(parseEnv({ ...base, DB_PROVIDER: "sqlite", SQLITE_DATA_DIR: file })),
      ).toThrow(/SQLITE_DATA_DIR/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("rejects a short auth secret", () => {
    expect(() => parseEnv({ ...base, AUTH_SECRET: "short" })).toThrow(/AUTH_SECRET/);
  });

  it("accepts a configuration without any teacher password", () => {
    const env = parseEnv(base);
    expect(env.AUTH_SECRET).toHaveLength(40);
  });

  it("requires an OpenAI key when the OpenAI provider is selected", () => {
    expect(() => parseEnv({ ...base, AI_PROVIDER: "openai" })).toThrow(/OPENAI_API_KEY/);
  });

  it("uses the configured text model", () => {
    expect(parseEnv(base).OPENAI_TEXT_MODEL).toBe("gpt-4.1-mini");
    expect(parseEnv({ ...base, OPENAI_TEXT_MODEL: "gpt-test" }).OPENAI_TEXT_MODEL).toBe("gpt-test");
  });

  it("accepts every supported reasoning effort", () => {
    for (const effort of ["none", "low", "medium", "high", "xhigh", "max"] as const) {
      expect(parseEnv({ ...base, OPENAI_REASONING_EFFORT: effort }).OPENAI_REASONING_EFFORT).toBe(effort);
    }
  });

  it("leaves reasoning effort unset by default", () => {
    expect(parseEnv(base).OPENAI_REASONING_EFFORT).toBeUndefined();
  });

  it("rejects an unsupported reasoning effort", () => {
    expect(() => parseEnv({ ...base, OPENAI_REASONING_EFFORT: "extreme" })).toThrow(/OPENAI_REASONING_EFFORT/);
  });

  it("rejects inverted content ranges", () => {
    expect(() => parseEnv({ ...base, CARD_MIN: "20", CARD_MAX: "5" })).toThrow(/CARD_MIN/);
  });
});

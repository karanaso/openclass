import { describe, expect, it } from "vitest";
import { isValidTenantId, normalizeHostname, resolveTenantFromHost, tenantBaseDomain, tenantDatabasePath } from "@/server/tenancy";

const sqlite = { provider: "sqlite" as const, baseDomain: "localhost" };

describe("resolveTenantFromHost", () => {
  it("maps the first subdomain label to a tenant", () => {
    expect(resolveTenantFromHost("app1.localhost", sqlite)).toBe("app1");
    expect(resolveTenantFromHost("app2.localhost", sqlite)).toBe("app2");
  });

  it("uses main for the bare base domain", () => {
    expect(resolveTenantFromHost("localhost", sqlite)).toBe("main");
    expect(resolveTenantFromHost("www.localhost", sqlite)).toBe("main");
    expect(resolveTenantFromHost("localhost:3000", sqlite)).toBe("main");
  });

  it("uses main for hosts outside the configured base domain", () => {
    expect(resolveTenantFromHost("example.com", sqlite)).toBe("main");
  });

  it("normalizes case, ports, and trailing dots", () => {
    expect(resolveTenantFromHost("APP1.LOCALHOST.:3000", sqlite)).toBe("app1");
    expect(normalizeHostname("App1.Localhost.")).toBe("app1.localhost");
  });

  it("rejects nested labels and invalid identifiers", () => {
    expect(resolveTenantFromHost("deep.app1.localhost", sqlite)).toBeNull();
    expect(resolveTenantFromHost("app_1.localhost", sqlite)).toBeNull();
    expect(resolveTenantFromHost("..localhost", sqlite)).toBeNull();
    expect(resolveTenantFromHost("app1/evil.localhost", sqlite)).toBeNull();
    expect(resolveTenantFromHost("app1\\evil.localhost", sqlite)).toBeNull();
  });

  it("supports IDN labels after ASCII conversion", () => {
    expect(resolveTenantFromHost("münchen.localhost", sqlite)).toBe("xn--mnchen-3ya");
  });

  it("always uses main in PostgreSQL mode", () => {
    expect(resolveTenantFromHost("app1.localhost", { provider: "postgresql", baseDomain: "localhost" })).toBe(
      "main",
    );
  });
});

describe("tenant helpers", () => {
  it("derives the base domain from APP_BASE_URL", () => {
    expect(tenantBaseDomain({ APP_BASE_URL: "http://localhost:3000" } as never)).toBe("localhost");
    expect(
      tenantBaseDomain({ APP_BASE_URL: "https://app.example.com", TENANT_BASE_DOMAIN: "example.com" } as never),
    ).toBe("example.com");
  });

  it("builds database paths inside the configured directory", () => {
    expect(tenantDatabasePath("app1", "./data/sqlite")).toBe(
      `${process.cwd()}/data/sqlite/app1.db`.replace(/\\/g, "/"),
    );
  });

  it("rejects path traversal in tenant identifiers", () => {
    expect(() => tenantDatabasePath("../escape", "./data/sqlite")).toThrow(/Invalid tenant/);
    expect(isValidTenantId("../escape")).toBe(false);
    expect(isValidTenantId("main")).toBe(true);
  });
});

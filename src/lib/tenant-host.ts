export type DatabaseProvider = "postgresql" | "sqlite";

const TENANT_ID_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
export const MAIN_TENANT = "main";

export function isValidTenantId(value: string): boolean {
  return value === MAIN_TENANT || TENANT_ID_RE.test(value);
}

export function normalizeHostname(value: string): string | null {
  let host = value.trim().toLowerCase();
  if (!host) return null;
  if (host.includes("://")) {
    try {
      host = new URL(host).hostname;
    } catch {
      return null;
    }
  }

  if (!host.startsWith("[")) {
    const lastColon = host.lastIndexOf(":");
    if (lastColon > 0 && /^\d+$/.test(host.slice(lastColon + 1))) {
      host = host.slice(0, lastColon);
    }
  }

  host = host.replace(/\.+$/, "");
  if (!host || host.includes("..") || host.includes("/") || host.includes("\\") || host.includes("\0")) {
    return null;
  }

  try {
    host = new URL(`http://${host}`).hostname;
  } catch {
    return null;
  }
  return host.toLowerCase();
}

export function tenantBaseDomain(input: {
  APP_BASE_URL?: string;
  TENANT_BASE_DOMAIN?: string;
}): string {
  let configured = input.TENANT_BASE_DOMAIN;
  if (!configured && input.APP_BASE_URL) {
    try {
      configured = new URL(input.APP_BASE_URL).hostname;
    } catch {
      configured = undefined;
    }
  }
  return normalizeHostname(configured ?? "localhost") ?? "localhost";
}

export function resolveTenantFromHost(
  host: string,
  options: { provider: DatabaseProvider; baseDomain: string },
): string | null {
  if (options.provider !== "sqlite") return MAIN_TENANT;

  const normalizedHost = normalizeHostname(host);
  const baseDomain = normalizeHostname(options.baseDomain);
  if (!normalizedHost) return null;
  if (!baseDomain) return MAIN_TENANT;
  if (normalizedHost === baseDomain || normalizedHost === `www.${baseDomain}`) return MAIN_TENANT;

  const suffix = `.${baseDomain}`;
  if (!normalizedHost.endsWith(suffix)) return MAIN_TENANT;

  const prefix = normalizedHost.slice(0, -suffix.length);
  if (!prefix || prefix.includes(".")) return null;
  if (prefix === "www") return MAIN_TENANT;
  return isValidTenantId(prefix) ? prefix : null;
}

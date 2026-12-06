import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";
import { resolveTenantFromHost, tenantBaseDomain } from "./lib/tenant-host";

const intlMiddleware = createMiddleware(routing);

export default function middleware(request: NextRequest) {
  const forwarded = request.headers.get("x-forwarded-host");
  const host = forwarded?.split(",")[0].trim() || request.headers.get("host") || "";
  const baseDomain = tenantBaseDomain({
    APP_BASE_URL: process.env.APP_BASE_URL,
    TENANT_BASE_DOMAIN: process.env.TENANT_BASE_DOMAIN,
  });
  if (resolveTenantFromHost(host, { provider: "sqlite", baseDomain }) === null) {
    return new NextResponse("Unsupported tenant host", { status: 400 });
  }
  return intlMiddleware(request);
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};

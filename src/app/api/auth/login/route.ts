import { NextResponse } from "next/server";
import { z } from "zod";
import { AppError, RateLimitError } from "@/lib/errors";
import { authenticateAccount, isUniqueUsernameError, registerAccount } from "@/server/auth/accounts";
import { assertLoginAllowed, clearLoginFailures, clientIpFromHeaders, recordLoginFailure } from "@/server/auth/rate-limit";
import { createSessionToken, sessionCookieOptions, TEACHER_COOKIE } from "@/server/auth/session";
import { clientIp } from "@/server/auth/guard";
import { normalizeUsername, passwordSchema, usernameSchema } from "@/server/auth/username";

export const runtime = "nodejs";

const bodySchema = z
  .object({
    username: usernameSchema,
    password: passwordSchema,
    confirmPassword: z.string().min(1).max(128),
    inviteToken: z.string().min(1).max(500).optional(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

function errorResponse(status: number, code: string, message: string, headers?: Record<string, string>) {
  return NextResponse.json({ error: { code, message } }, { status, headers });
}

export async function POST(request: Request) {
  const ip = clientIp(request) || clientIpFromHeaders(request.headers);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    await recordLoginFailure(ip);
    return errorResponse(422, "validation_error", "Invalid request");
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    await recordLoginFailure(ip);
    return errorResponse(422, "validation_error", "Invalid request");
  }

  const username = normalizeUsername(parsed.data.username);
  try {
    await assertLoginAllowed(ip, username);
  } catch (error) {
    if (error instanceof RateLimitError) {
      return errorResponse(429, "rate_limited", "Too many attempts", {
        "Retry-After": String(error.retryAfterSeconds),
      });
    }
    throw error;
  }

  let user;
  try {
    const authentication = await authenticateAccount(username, parsed.data.password);
    if (authentication.kind === "invalid") {
      await recordLoginFailure(ip, username);
      return errorResponse(401, "invalid_credentials", "Invalid credentials");
    }
    if (authentication.kind === "ok") {
      user = authentication.user;
    }
  } catch (error) {
    if (error instanceof AppError) {
      return errorResponse(error.status, error.code, error.message);
    }
    throw error;
  }

  if (!user) {
    try {
      user = await registerAccount({
        username: parsed.data.username,
        password: parsed.data.password,
        inviteToken: parsed.data.inviteToken,
      });
    } catch (error) {
      if (isUniqueUsernameError(error)) {
        const authentication = await authenticateAccount(username, parsed.data.password);
        if (authentication.kind === "ok") {
          user = authentication.user;
        } else {
          await recordLoginFailure(ip, username);
          return errorResponse(401, "invalid_credentials", "Invalid credentials");
        }
      } else if (error instanceof AppError) {
        if (error.code === "invalid_invite" || error.code === "registration_disabled") {
          await recordLoginFailure(ip, username);
        }
        return errorResponse(error.status, error.code, error.message);
      } else {
        throw error;
      }
    }
  }

  if (!user) {
    await recordLoginFailure(ip, username);
    return errorResponse(401, "invalid_credentials", "Invalid credentials");
  }

  await clearLoginFailures(ip, username);
  const response = NextResponse.json({ ok: true, user: { username: user.username } });
  response.cookies.set(
    TEACHER_COOKIE,
    await createSessionToken({ userId: user.id, username: user.username }),
    sessionCookieOptions(),
  );
  return response;
}

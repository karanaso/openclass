import { jwtVerify, SignJWT, type JWTPayload } from "jose";
import { cookies } from "next/headers";
import { cache } from "react";
import { getEnv } from "@/lib/env";
import { getPrisma } from "@/server/db";

export const TEACHER_COOKIE = "teacher_session";
export const TEACHER_SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

export type TeacherToken = { role: "teacher"; userId: string; username: string };
export type TeacherSession = TeacherToken & { isSuperAdmin: boolean };

export type CreateSessionInput = { userId: string; username: string };

function secret(): Uint8Array {
  return new TextEncoder().encode(getEnv().AUTH_SECRET);
}

export async function createSessionToken(
  input: CreateSessionInput,
  ttlSeconds = TEACHER_SESSION_TTL_SECONDS,
): Promise<string> {
  return new SignJWT({ role: "teacher", username: input.username })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(input.userId)
    .setIssuedAt()
    .setIssuer("lessonlab")
    .setAudience("teacher")
    .setExpirationTime(`${ttlSeconds}s`)
    .sign(secret());
}

export async function verifySessionToken(token: string): Promise<TeacherToken | null> {
  try {
    const result = await jwtVerify(token, secret(), { issuer: "lessonlab", audience: "teacher" });
    const payload: JWTPayload = result.payload;
    if (payload.role !== "teacher") return null;
    if (typeof payload.sub !== "string" || payload.sub.length === 0) return null;
    if (typeof payload.username !== "string" || payload.username.length === 0) return null;
    return { role: "teacher", userId: payload.sub, username: payload.username };
  } catch {
    return null;
  }
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: TEACHER_SESSION_TTL_SECONDS,
  };
}

const resolveSession = cache(async (token: string): Promise<TeacherSession | null> => {
  const parsed = await verifySessionToken(token);
  if (!parsed) return null;

  const db = await getPrisma();
  const [user, settings] = await Promise.all([
    db.user.findUnique({
      where: { id: parsed.userId },
      select: { id: true, username: true, disabledAt: true },
    }),
    db.appSetting.findUnique({
      where: { id: "singleton" },
      select: { superAdminId: true },
    }),
  ]);

  if (!user || user.disabledAt) return null;

  return {
    role: "teacher",
    userId: user.id,
    username: user.username,
    isSuperAdmin: settings?.superAdminId === user.id,
  };
});

export async function getTeacherSession(): Promise<TeacherSession | null> {
  const store = await cookies();
  const token = store.get(TEACHER_COOKIE)?.value;
  if (!token) return null;
  return resolveSession(token);
}

export function cookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const [rawKey, ...rest] = part.trim().split("=");
    if (rawKey === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

export async function getTeacherSessionFromRequest(request: Request): Promise<TeacherSession | null> {
  const token = cookieValue(request.headers.get("cookie"), TEACHER_COOKIE);
  if (!token) return null;
  return resolveSession(token);
}

import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import type { PrismaClient } from "@prisma/client";
import { getPrisma } from "@/server/db";
import { AppError, ValidationError } from "@/lib/errors";
import { requireOwnedShareLink } from "@/server/repositories/ownership";

export const shareLinkInputSchema = z
  .object({
    classId: z.string().min(1).optional(),
    lessonId: z.string().min(1).optional(),
    expiresAt: z.string().datetime().optional().nullable(),
  })
  .refine((value) => Boolean(value.classId) !== Boolean(value.lessonId), {
    message: "Provide exactly one of classId or lessonId",
  });

export function hashShareToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function newShareToken(): string {
  return randomBytes(32).toString("base64url");
}

export async function createShareLink(
  ownerId: string,
  input: unknown,
  db?: PrismaClient,
) {
  db = db ?? (await getPrisma());
  const parsed = shareLinkInputSchema.parse(input);
  if (parsed.classId) {
    const classroom = await db.class.findFirst({
      where: { id: parsed.classId, ownerId },
      select: { id: true },
    });
    if (!classroom) throw new AppError("not_found", "Class not found", 404);
  }
  if (parsed.lessonId) {
    const lesson = await db.lesson.findFirst({
      where: { id: parsed.lessonId, class: { ownerId } },
      select: { id: true },
    });
    if (!lesson) throw new AppError("not_found", "Lesson not found", 404);
  }

  const token = newShareToken();
  const link = await db.shareLink.create({
    data: {
      token,
      tokenHash: hashShareToken(token),
      classId: parsed.classId ?? null,
      lessonId: parsed.lessonId ?? null,
      expiresAt: parsed.expiresAt ? new Date(parsed.expiresAt) : null,
    },
  });

  return { link, token };
}

export async function listShareLinks(
  ownerId: string,
  input: { classId?: string; lessonId?: string },
  db?: PrismaClient,
) {
  db = db ?? (await getPrisma());
  if (!input.classId && !input.lessonId) {
    throw new ValidationError("Provide classId or lessonId");
  }
  if (input.classId) {
    const classroom = await db.class.findFirst({
      where: { id: input.classId, ownerId },
      select: { id: true },
    });
    if (!classroom) throw new AppError("not_found", "Class not found", 404);
  }
  if (input.lessonId) {
    const lesson = await db.lesson.findFirst({
      where: { id: input.lessonId, class: { ownerId } },
      select: { id: true },
    });
    if (!lesson) throw new AppError("not_found", "Lesson not found", 404);
  }
  return db.shareLink.findMany({
    where: {
      ...(input.classId ? { classId: input.classId } : {}),
      ...(input.lessonId ? { lessonId: input.lessonId } : {}),
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function revokeShareLink(
  ownerId: string,
  id: string,
  db?: PrismaClient,
) {
  db = db ?? (await getPrisma());
  const link = await requireOwnedShareLink(ownerId, id, db);
  return db.shareLink.update({ where: { id: link.id }, data: { revokedAt: new Date() } });
}

export async function resolveShareToken(token: string, db?: PrismaClient) {
  db = db ?? (await getPrisma());
  const link = await db.shareLink.findUnique({
    where: { tokenHash: hashShareToken(token) },
    include: {
      class: { include: { lessons: { where: { status: "READY" }, orderBy: { createdAt: "desc" } } } },
      lesson: { include: { class: true } },
    },
  });
  if (!link) throw new AppError("invalid_token", "This link is not valid", 404);
  if (link.revokedAt) throw new AppError("invalid_token", "This link has been revoked", 410);
  if (link.expiresAt && link.expiresAt.getTime() < Date.now()) {
    throw new AppError("expired_token", "This link has expired", 410);
  }
  await db.shareLink.update({ where: { id: link.id }, data: { lastAccessedAt: new Date() } });
  return link;
}

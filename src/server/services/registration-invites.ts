import { createHash, randomBytes } from "node:crypto";
import { Prisma, type PrismaClient } from "@prisma/client";
import { AppError, ConflictError, NotFoundError } from "@/lib/errors";
import { getEnv } from "@/lib/env";
import { getPrisma } from "@/server/db";
import { decryptSecret, encryptSecret } from "@/server/auth/secret-box";

export function hashInviteToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function newInviteToken(): string {
  return randomBytes(32).toString("base64url");
}

export function registrationUrlForToken(token: string, origin?: string): string {
  const env = getEnv();
  const base = env.DB_PROVIDER === "sqlite" ? (origin ?? env.APP_BASE_URL) : env.APP_BASE_URL;
  const url = new URL(`/${env.DEFAULT_LOCALE}/login`, base);
  url.searchParams.set("invite", token);
  return url.toString();
}

function inviteSummary(invite: {
  id: string;
  createdAt: Date;
  usedAt: Date | null;
  revokedAt: Date | null;
  tokenEncrypted?: string | null;
  usedBy?: { username: string } | null;
}) {
  const pending = !invite.usedAt && !invite.revokedAt;
  return {
    id: invite.id,
    createdAt: invite.createdAt.toISOString(),
    usedAt: invite.usedAt?.toISOString() ?? null,
    revokedAt: invite.revokedAt?.toISOString() ?? null,
    usedByUsername: invite.usedBy?.username ?? null,
    status: invite.usedAt ? ("used" as const) : invite.revokedAt ? ("revoked" as const) : ("pending" as const),
    canCopyLink: pending && Boolean(invite.tokenEncrypted),
  };
}

export async function createRegistrationInvite(createdById: string, db?: PrismaClient, origin?: string) {
  db = db ?? (await getPrisma());
  const token = newInviteToken();
  const invite = await db.registrationInvite.create({
    data: {
      tokenHash: hashInviteToken(token),
      tokenEncrypted: encryptSecret(token),
      createdById,
    },
  });
  return { invite: inviteSummary(invite), token, url: registrationUrlForToken(token, origin) };
}

export async function listRegistrationInvites(db?: PrismaClient) {
  db = db ?? (await getPrisma());
  const invites = await db.registrationInvite.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      createdAt: true,
      usedAt: true,
      revokedAt: true,
      tokenEncrypted: true,
      usedBy: { select: { username: true } },
    },
  });
  return invites.map(inviteSummary);
}

export async function revokeRegistrationInvite(id: string, db?: PrismaClient) {
  db = db ?? (await getPrisma());
  const invite = await db.registrationInvite.findUnique({ where: { id } });
  if (!invite) throw new NotFoundError("Invite not found");
  if (invite.usedAt) throw new ConflictError("This invite has already been used");
  if (invite.revokedAt) return inviteSummary(invite);
  const updated = await db.registrationInvite.update({
    where: { id },
    data: { revokedAt: new Date() },
    include: { usedBy: { select: { username: true } } },
  });
  return inviteSummary(updated);
}

export async function getRegistrationInviteLink(id: string, db?: PrismaClient, origin?: string) {
  db = db ?? (await getPrisma());
  const invite = await db.registrationInvite.findUnique({ where: { id } });
  if (!invite) throw new NotFoundError("Invite not found");
  if (invite.usedAt || invite.revokedAt) {
    throw new AppError("invite_not_pending", "This invite is no longer pending", 409);
  }
  if (!invite.tokenEncrypted) {
    throw new AppError("invite_link_unavailable", "This invite link cannot be recovered", 409);
  }

  let token: string;
  try {
    token = decryptSecret(invite.tokenEncrypted);
  } catch {
    throw new AppError("invite_link_unavailable", "This invite link cannot be recovered", 409);
  }

  return { url: registrationUrlForToken(token, origin), invite: inviteSummary(invite) };
}

export async function findUsableInvite(
  tx: Prisma.TransactionClient,
  token: string,
) {
  const invite = await tx.registrationInvite.findUnique({
    where: { tokenHash: hashInviteToken(token) },
  });
  if (!invite || invite.usedAt || invite.revokedAt) return null;
  return invite;
}

export async function consumeInvite(
  tx: Prisma.TransactionClient,
  inviteId: string,
  usedById: string,
): Promise<boolean> {
  const result = await tx.registrationInvite.updateMany({
    where: { id: inviteId, usedAt: null, revokedAt: null },
    data: { usedAt: new Date(), usedById },
  });
  return result.count === 1;
}

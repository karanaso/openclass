import { Prisma, type PrismaClient, type User } from "@prisma/client";
import { prisma as defaultPrisma } from "@/server/db";
import { AppError } from "@/lib/errors";
import { hashPassword, verifyPassword } from "./password";
import { normalizeUsername } from "./username";
import { consumeInvite, findUsableInvite } from "@/server/services/registration-invites";
import { lockRegistrationSettings } from "@/server/services/registration-settings";

export const LEGACY_OWNER_ID = "legacy_unclaimed_owner";

export type RegisterAccountInput = {
  username: string;
  password: string;
  inviteToken?: string;
};

export type AuthenticationResult =
  | { kind: "ok"; user: User }
  | { kind: "missing" }
  | { kind: "invalid" };

export async function authenticateAccount(
  username: string,
  password: string,
  db: PrismaClient = defaultPrisma,
): Promise<AuthenticationResult> {
  const user = await db.user.findUnique({
    where: { usernameNormalized: normalizeUsername(username) },
  });
  if (!user) return { kind: "missing" };
  if (user.disabledAt) {
    throw new AppError("account_disabled", "This account is disabled", 403);
  }
  return (await verifyPassword(user.passwordHash, password))
    ? { kind: "ok", user }
    : { kind: "invalid" };
}

export async function registerAccount(
  input: RegisterAccountInput,
  db: PrismaClient = defaultPrisma,
): Promise<User> {
  const passwordHash = await hashPassword(input.password);
  const username = input.username.trim();
  const usernameNormalized = normalizeUsername(username);

  return db.$transaction(async (tx) => {
    const settings = await lockRegistrationSettings(tx);

    let inviteId: string | null = null;
    if (input.inviteToken) {
      const invite = await findUsableInvite(tx, input.inviteToken);
      if (!invite) {
        throw new AppError("invalid_invite", "This invite is not valid", 422);
      }
      inviteId = invite.id;
    } else if (!settings.registrationEnabled) {
      throw new AppError("registration_disabled", "Registration is currently disabled", 403);
    }

    const user = await tx.user.create({
      data: { username, usernameNormalized, passwordHash },
    });

    if (!settings.superAdminId) {
      await tx.appSetting.update({
        where: { id: "singleton" },
        data: { superAdminId: user.id },
      });
    }

    await tx.class.updateMany({
      where: { ownerId: LEGACY_OWNER_ID },
      data: { ownerId: user.id },
    });
    await tx.user.deleteMany({ where: { id: LEGACY_OWNER_ID } });

    if (inviteId) {
      const consumed = await consumeInvite(tx, inviteId, user.id);
      if (!consumed) {
        throw new AppError("invalid_invite", "This invite is not valid", 422);
      }
    }

    return user;
  });
}

export function isUniqueUsernameError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

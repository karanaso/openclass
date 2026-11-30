import { randomUUID } from "node:crypto";
import type { PrismaClient, User } from "@prisma/client";
import { hashPassword } from "@/server/auth/password";

export async function createTestUser(
  db: PrismaClient,
  options: { username?: string; superAdmin?: boolean; disabled?: boolean } = {},
): Promise<User> {
  const username = options.username ?? `user_${randomUUID().slice(0, 8)}`;
  const user = await db.user.create({
    data: {
      username,
      usernameNormalized: username.toLowerCase(),
      passwordHash: await hashPassword("test-password"),
      disabledAt: options.disabled ? new Date() : null,
    },
  });
  if (options.superAdmin) {
    await db.appSetting.upsert({
      where: { id: "singleton" },
      create: { id: "singleton", superAdminId: user.id },
      update: { superAdminId: user.id },
    });
  }
  return user;
}

export async function createOwnedClass(
  db: PrismaClient,
  ownerId: string,
  data: { name?: string; description?: string; color?: string; position?: number } = {},
) {
  return db.class.create({
    data: {
      ownerId,
      name: data.name ?? `Class ${randomUUID().slice(0, 8)}`,
      description: data.description,
      color: data.color,
      position: data.position ?? 0,
    },
  });
}

export async function sessionCookieFor(user: Pick<User, "id" | "username">): Promise<string> {
  const { createSessionToken } = await import("@/server/auth/session");
  return `teacher_session=${await createSessionToken({ userId: user.id, username: user.username })}`;
}

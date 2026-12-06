import type { PrismaClient } from "@prisma/client";
import { getPrisma } from "@/server/db";
import { ForbiddenError, NotFoundError } from "@/lib/errors";
import { getStorage, type LocalStorage } from "@/server/storage";
import { removeJobsForLesson } from "@/server/queue";
import { getRegistrationSettings } from "@/server/services/registration-settings";

export type AccountSummary = {
  id: string;
  username: string;
  createdAt: string;
  disabledAt: string | null;
  status: "active" | "disabled";
  isSuperAdmin: boolean;
};

async function assertSuperAdmin(actorId: string, db: PrismaClient): Promise<string | null> {
  const settings = await getRegistrationSettings(db);
  if (settings.superAdminId !== actorId) {
    throw new ForbiddenError("Super admin access required");
  }
  return settings.superAdminId;
}

export async function listAccounts(db?: PrismaClient): Promise<AccountSummary[]> {
  db = db ?? (await getPrisma());
  const settings = await getRegistrationSettings(db);
  const users = await db.user.findMany({
    orderBy: { createdAt: "asc" },
    select: { id: true, username: true, createdAt: true, disabledAt: true },
  });
  return users.map((user) => ({
    id: user.id,
    username: user.username,
    createdAt: user.createdAt.toISOString(),
    disabledAt: user.disabledAt?.toISOString() ?? null,
    status: user.disabledAt ? "disabled" : "active",
    isSuperAdmin: user.id === settings.superAdminId,
  }));
}

export async function setAccountDisabled(
  actorId: string,
  userId: string,
  disabled: boolean,
  db?: PrismaClient,
): Promise<AccountSummary> {
  db = db ?? (await getPrisma());
  const superAdminId = await assertSuperAdmin(actorId, db);
  if (userId === superAdminId) {
    throw new ForbiddenError("The super admin cannot disable its own account");
  }
  const target = await db.user.findUnique({ where: { id: userId } });
  if (!target) throw new NotFoundError("Account not found");

  const updated = await db.user.update({
    where: { id: userId },
    data: { disabledAt: disabled ? new Date() : null },
  });
  return {
    id: updated.id,
    username: updated.username,
    createdAt: updated.createdAt.toISOString(),
    disabledAt: updated.disabledAt?.toISOString() ?? null,
    status: updated.disabledAt ? "disabled" : "active",
    isSuperAdmin: false,
  };
}

export async function deleteAccount(
  actorId: string,
  userId: string,
  db?: PrismaClient,
  storage?: LocalStorage,
) {
  db = db ?? (await getPrisma());
  storage = storage ?? (await getStorage());
  const superAdminId = await assertSuperAdmin(actorId, db);
  if (userId === superAdminId) {
    throw new ForbiddenError("The super admin cannot delete its own account");
  }

  const target = await db.user.findUnique({
    where: { id: userId },
    include: {
      classes: {
        select: {
          lessons: { select: { id: true, jobVersion: true } },
        },
      },
    },
  });
  if (!target) throw new NotFoundError("Account not found");

  const lessons = target.classes.flatMap((classroom) => classroom.lessons);
  for (const lesson of lessons) {
    await removeJobsForLesson(lesson.id, lesson.jobVersion).catch(() => undefined);
  }

  await db.user.delete({ where: { id: target.id } });

  for (const lesson of lessons) {
    await storage.deletePrefix(`lessons/${lesson.id}`).catch(() => undefined);
  }

  return { deletedLessonIds: lessons.map((lesson) => lesson.id) };
}

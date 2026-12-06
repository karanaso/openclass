import { Prisma, type PrismaClient } from "@prisma/client";
import { getPrisma } from "@/server/db";

export const APP_SETTINGS_ID = "singleton";

export type RegistrationSettings = {
  registrationEnabled: boolean;
  superAdminId: string | null;
};

export async function getRegistrationSettings(
  db?: PrismaClient,
): Promise<RegistrationSettings> {
  db = db ?? (await getPrisma());
  await db.appSetting.upsert({
    where: { id: APP_SETTINGS_ID },
    create: { id: APP_SETTINGS_ID },
    update: {},
  });
  const settings = await db.appSetting.findUniqueOrThrow({ where: { id: APP_SETTINGS_ID } });
  return {
    registrationEnabled: settings.registrationEnabled,
    superAdminId: settings.superAdminId,
  };
}

export async function lockRegistrationSettings(
  tx: Prisma.TransactionClient,
): Promise<RegistrationSettings> {
  await tx.$executeRaw`
    INSERT INTO "AppSetting" ("id", "registrationEnabled")
    VALUES ('singleton', true)
    ON CONFLICT ("id") DO NOTHING
  `;
  await tx.$queryRaw`SELECT "id" FROM "AppSetting" WHERE "id" = 'singleton' FOR UPDATE`;
  const settings = await tx.appSetting.findUniqueOrThrow({ where: { id: APP_SETTINGS_ID } });
  return {
    registrationEnabled: settings.registrationEnabled,
    superAdminId: settings.superAdminId,
  };
}

export async function setRegistrationEnabled(
  enabled: boolean,
  db?: PrismaClient,
): Promise<RegistrationSettings> {
  db = db ?? (await getPrisma());
  return db.$transaction(async (tx) => {
    await lockRegistrationSettings(tx);
    const settings = await tx.appSetting.update({
      where: { id: APP_SETTINGS_ID },
      data: { registrationEnabled: enabled },
    });
    return {
      registrationEnabled: settings.registrationEnabled,
      superAdminId: settings.superAdminId,
    };
  });
}

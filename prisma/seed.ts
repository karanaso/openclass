import { randomInt } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/server/auth/password";

const prisma = new PrismaClient();

async function main() {
  if (process.env.NODE_ENV === "production") {
    console.log("Seed skipped: demo data is development-only.");
    return;
  }

  const owner = await prisma.user.upsert({
    where: { usernameNormalized: "demo" },
    update: {},
    create: {
      username: "demo",
      usernameNormalized: "demo",
      passwordHash: await hashPassword("demo-password"),
    },
  });

  await prisma.appSetting.upsert({
    where: { id: "singleton" },
    create: { id: "singleton", superAdminId: owner.id },
    update: {},
  });
  const settings = await prisma.appSetting.findUniqueOrThrow({ where: { id: "singleton" } });
  if (!settings.superAdminId) {
    await prisma.appSetting.update({
      where: { id: "singleton" },
      data: { superAdminId: owner.id },
    });
  }

  const existingClass = await prisma.class.findFirst({
    where: { name: "Demo Class", ownerId: owner.id },
  });
  const demoClass =
    existingClass ??
    (await prisma.class.create({
      data: {
        ownerId: owner.id,
        name: "Demo Class",
        description: "A development class",
        color: "#2563eb",
        position: 0,
      },
    }));

  const existingLesson = await prisma.lesson.findFirst({
    where: { classId: demoClass.id, title: "Demo Lesson" },
  });

  if (!existingLesson) {
    await prisma.lesson.create({
      data: {
        classId: demoClass.id,
        accessCode: String(randomInt(100_000_000, 1_000_000_000)),
        title: "Demo Lesson",
        originalFilename: "demo.pdf",
        storageKey: `lessons/demo/original.pdf`,
        checksum: "demo-checksum",
        sizeBytes: 1024,
        pageCount: 1,
        sourceLocale: "el",
        status: "READY",
        readyAt: new Date(),
      },
    });
  }

  console.log("Seed complete");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

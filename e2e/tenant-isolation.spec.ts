import { expect, test } from "@playwright/test";
import { createOwnedClass, ensureE2eTeacher, loginAsTeacher, prismaClient } from "./helpers";

test.use({ trace: "off" });

let originalSettings: { superAdminId: string | null; registrationEnabled: boolean } | null = null;

test.afterEach(async () => {
  if (!originalSettings) return;
  const prisma = prismaClient();
  try {
    await prisma.appSetting.update({ where: { id: "singleton" }, data: originalSettings });
  } finally {
    await prisma.$disconnect();
    originalSettings = null;
  }
});

test("two accounts have isolated workspaces and the first is super admin", async ({ page, browser }) => {
  const suffix = Date.now().toString(36);
  const className = `Isolated ${suffix}`;
  let classId = "";

  const prisma = prismaClient();
  try {
    const current = await prisma.appSetting.findUnique({ where: { id: "singleton" } });
    originalSettings = {
      superAdminId: current?.superAdminId ?? null,
      registrationEnabled: current?.registrationEnabled ?? true,
    };
    const user = await ensureE2eTeacher(prisma);
    await prisma.appSetting.upsert({
      where: { id: "singleton" },
      create: { id: "singleton", superAdminId: user.id },
      update: { superAdminId: user.id },
    });
    await prisma.appSetting.update({ where: { id: "singleton" }, data: { registrationEnabled: true } });
    const classroom = await createOwnedClass(prisma, { name: className });
    classId = classroom.id;
  } finally {
    await prisma.$disconnect();
  }

  await loginAsTeacher(page);
  await expect(page.getByRole("link", { name: "Χρήστες" })).toBeVisible();
  await page.goto(`/el/admin/classes/${classId}`);
  await expect(page.getByRole("heading", { name: className })).toBeVisible();

  const secondContext = await browser.newContext({ baseURL: "http://localhost:3000", locale: "el-GR" });
  const secondPage = await secondContext.newPage();
  const secondUsername = `second_${suffix}`;
  await secondPage.goto("/el/login");
  await secondPage.getByLabel("Όνομα χρήστη").fill(secondUsername);
  await secondPage.getByLabel("Κωδικός πρόσβασης", { exact: true }).fill("correct-horse");
  await secondPage.getByLabel("Επιβεβαίωση κωδικού").fill("correct-horse");
  await secondPage.getByTestId("login-submit").click();
  await expect(secondPage).toHaveURL(/\/el\/admin/);
  await expect(secondPage.getByRole("link", { name: "Χρήστες" })).toHaveCount(0);
  await expect(secondPage.getByText(className)).toHaveCount(0);

  const forbidden = await secondPage.goto(`/el/admin/classes/${classId}`);
  expect(forbidden?.status()).toBe(404);

  const cleanup = prismaClient();
  try {
    await cleanup.class.deleteMany({ where: { id: classId } });
    await cleanup.user.deleteMany({ where: { usernameNormalized: secondUsername } });
  } finally {
    await cleanup.$disconnect();
  }
});

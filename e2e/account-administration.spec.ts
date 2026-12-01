import { expect, test, request as apiRequest } from "@playwright/test";
import { ensureE2eTeacher, loginAsTeacher, prismaClient } from "./helpers";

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

test("super admin controls registration, invites, account status, and deletion", async ({ page }) => {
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
  } finally {
    await prisma.$disconnect();
  }

  await loginAsTeacher(page);
  await page.goto("/el/admin/users");
  await expect(page.getByRole("heading", { name: "Διαχείριση λογαριασμών" })).toBeVisible();

  await page.request.patch("/api/admin/registration", { data: { enabled: true } });
  await page.reload();
  await page.getByTestId("registration-toggle").click();
  await expect(page.getByText("Κλειστές", { exact: true })).toBeVisible();

  const anonymous = await apiRequest.newContext({ baseURL: "http://localhost:3000" });
  const suffix = Date.now().toString(36);
  const blockedUsername = `blocked_${suffix}`;
  const blocked = await anonymous.post("/api/auth/login", {
    data: { username: blockedUsername, password: "correct-horse", confirmPassword: "correct-horse" },
  });
  expect(blocked.status()).toBe(403);

  await page.getByTestId("create-invite").click();
  const inviteInput = page.locator("input[readonly]");
  await expect(inviteInput).toBeVisible();
  const inviteUrl = await inviteInput.inputValue();

  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.reload();
  const pendingRow = page
    .locator("tr[data-invite-id]")
    .filter({ hasText: "Σε εκκρεμότητα" })
    .first();
  await expect(pendingRow).toBeVisible();
  await pendingRow.getByRole("button", { name: "Αντιγραφή συνδέσμου" }).click();
  await expect(pendingRow.getByRole("button", { name: "Αντιγράφηκε" })).toBeVisible();
  const copiedInviteUrl = await page.evaluate(() => navigator.clipboard.readText());
  expect(copiedInviteUrl).toBe(inviteUrl);

  const token = new URL(copiedInviteUrl).searchParams.get("invite");
  expect(token).toBeTruthy();

  const inviteeUsername = `invitee_${suffix}`;
  const invited = await anonymous.post("/api/auth/login", {
    data: {
      username: inviteeUsername,
      password: "correct-horse",
      confirmPassword: "correct-horse",
      inviteToken: token,
    },
  });
  expect(invited.status()).toBe(200);

  const reused = await anonymous.post("/api/auth/login", {
    data: {
      username: `reuse_${suffix}`,
      password: "correct-horse",
      confirmPassword: "correct-horse",
      inviteToken: token,
    },
  });
  expect(reused.status()).toBe(422);

  await page.reload();
  const row = page.locator(`tr[data-username="${inviteeUsername}"]`);
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: "Απενεργοποίηση" }).click();
  await expect(row.getByText("Απενεργοποιημένος", { exact: true })).toBeVisible();
  await row.getByRole("button", { name: "Ενεργοποίηση" }).click();
  await expect(row.getByText("Ενεργός", { exact: true })).toBeVisible();

  await row.getByRole("button", { name: "Διαγραφή" }).click();
  await page.getByTestId("delete-confirm-input").fill(inviteeUsername);
  await page.getByTestId("confirm-delete-user").click();
  await expect(page.locator(`tr[data-username="${inviteeUsername}"]`)).toHaveCount(0);

  await page.request.patch("/api/admin/registration", { data: { enabled: true } });
  await anonymous.dispose();
});

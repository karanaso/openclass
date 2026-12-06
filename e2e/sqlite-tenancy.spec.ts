import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { PrismaClient } from "@prisma/client-sqlite";
import { expect, test } from "@playwright/test";
import { hashShareToken } from "../src/server/services/share-links";

const suffix = Date.now().toString(36);
const username = `sqlite_${suffix}`;
const secondUsername = `sqlite_second_${suffix}`;
const mainUsername = `sqlite_main_${suffix}`;
const className = `SQLite class ${suffix}`;
const lessonId = `lesson-${suffix}`;
const accessCode = "123456789";
const shareToken = `share-${suffix}`;
const storageRoot = path.resolve("./data/e2e-storage");

async function register(page: import("@playwright/test").Page, name: string) {
  await page.goto("/el/login");
  await page.getByLabel("Όνομα χρήστη").fill(name);
  await page.getByLabel("Κωδικός πρόσβασης", { exact: true }).fill("correct-horse");
  await page.getByLabel("Επιβεβαίωση κωδικού").fill("correct-horse");
  await page.getByTestId("login-submit").click();
  await expect(page).toHaveURL(/\/el\/admin/);
}

test("SQLite tenants keep accounts, lessons, codes, links, and media isolated", async ({ browser }) => {
  const app1 = await browser.newContext({ baseURL: "http://app1.localhost:3000", locale: "el-GR" });
  const app2 = await browser.newContext({ baseURL: "http://app2.localhost:3000", locale: "el-GR" });
  const main = await browser.newContext({ baseURL: "http://localhost:3000", locale: "el-GR" });

  try {
    const page1 = await app1.newPage();
    await register(page1, username);

    const createdResponse = await app1.request.post("/api/admin/classes", { data: { name: className } });
    expect(createdResponse.status()).toBe(201);
    const created = (await createdResponse.json()) as { class: { id: string } };
    const classId = created.class.id;

    const database = new PrismaClient({ datasourceUrl: `file:${path.resolve("./data/e2e-sqlite/app1.db")}` });
    try {
      const lesson = await database.lesson.create({
        data: {
          id: lessonId,
          classId,
          accessCode,
          title: `Isolated lesson ${suffix}`,
          originalFilename: "original.pdf",
          storageKey: `lessons/${lessonId}/original.pdf`,
          checksum: `checksum-${suffix}`,
          sizeBytes: 3,
          pageCount: 1,
          status: "READY",
          readyAt: new Date(),
        },
      });
      await database.shareLink.create({
        data: { token: shareToken, tokenHash: hashShareToken(shareToken), lessonId: lesson.id },
      });
    } finally {
      await database.$disconnect();
    }

    const mediaDir = path.join(storageRoot, "tenants", "app1", "lessons", lessonId);
    await mkdir(mediaDir, { recursive: true });
    await writeFile(path.join(mediaDir, "original.pdf"), "%PDF-1.4\n");

    // App1 resolves its own lesson code and share link.
    const app1Code = await app1.request.post("/api/s/code", { data: { code: accessCode } });
    expect(app1Code.status()).toBe(200);
    expect(await app1Code.json()).toEqual({ lessonId });

    const app1Session = await app1.request.post(`/api/s/${shareToken}/session`, {
      data: { name: "Student One", school: "School One" },
    });
    expect(app1Session.status()).toBe(200);
    const app1Source = await app1.request.get(`/api/s/${shareToken}/lessons/${lessonId}/source`);
    expect(app1Source.status()).toBe(200);

    // App2 and main cannot resolve the same code or share link.
    for (const context of [app2, main]) {
      const code = await context.request.post("/api/s/code", { data: { code: accessCode } });
      expect(code.status()).toBe(404);
      const session = await context.request.post(`/api/s/${shareToken}/session`, {
        data: { name: "Student Two", school: "School Two" },
      });
      expect(session.status()).toBe(404);
    }

    // A second account on app2 cannot see app1's class.
    const page2 = await app2.newPage();
    await register(page2, secondUsername);
    const crossClass = await app2.request.get(`/api/admin/classes/${classId}`);
    expect(crossClass.status()).toBe(404);
    const app2Classes = (await (await app2.request.get("/api/admin/classes")).json()) as {
      classes: Array<{ name: string }>;
    };
    expect(app2Classes.classes.some((item) => item.name === className)).toBe(false);

    // The bare host is a separate tenant as well.
    const mainPage = await main.newPage();
    await register(mainPage, mainUsername);
    const mainCrossClass = await main.request.get(`/api/admin/classes/${classId}`);
    expect(mainCrossClass.status()).toBe(404);
  } finally {
    await Promise.all([app1.close(), app2.close(), main.close()]);
  }
});

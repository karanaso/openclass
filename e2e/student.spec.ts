import { createHash, randomBytes } from "node:crypto";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { Prisma } from "@prisma/client";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { createOwnedClass, loginAsTeacher, prismaClient } from "./helpers";

async function makePdf(filePath: string, title: string) {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  for (let index = 0; index < 2; index += 1) {
    const page = document.addPage([600, 400]);
    page.drawText(`${title} page ${index + 1}`, { x: 40, y: 340, size: 18, font });
    page.drawText("Photosynthesis converts light energy into chemical energy.", { x: 40, y: 300, size: 13, font });
    page.drawText("Plants use chlorophyll to absorb light. Mitochondria produce ATP.", { x: 40, y: 270, size: 13, font });
  }
  await writeFile(filePath, await document.save());
}

test("students can learn, play, and be assessed from a share link", async ({ page }) => {
  test.setTimeout(300_000);
  const suffix = Date.now().toString(36);
  const dir = await mkdtemp(path.join(os.tmpdir(), "lessonlab-student-e2e-"));
  const pdfPath = path.join(dir, `${suffix}-lesson.pdf`);
  await makePdf(pdfPath, `Student lesson ${suffix}`);

  await loginAsTeacher(page);

  const className = `Student class ${suffix}`;
  await page.getByTestId("new-class-name").fill(className);
  await page.getByTestId("create-class").click();
  await page.locator(`[data-class-name="${className}"]`).getByRole("link", { name: "Άνοιγμα τάξης" }).click();
  await expect(page).toHaveURL(/\/el\/admin\/classes\//);
  const classId = page.url().split("/").pop()!;

  await page.getByTestId("lesson-file-input").setInputFiles([pdfPath]);
  await expect(page.getByTestId("lesson-status")).toHaveAttribute("data-status", "READY", { timeout: 45_000 });

  await page.getByRole("link", { name: "Άνοιγμα μαθήματος" }).first().click();
  await expect(page).toHaveURL(/\/el\/admin\/lessons\//);

  await page.getByTestId("create-share-link").click();
  const shareUrl = await page.getByTestId("share-url").inputValue();
  expect(shareUrl).toContain("/el/s/");
  const shareToken = shareUrl.split("/s/")[1];

  const blankName = await page.request.post(`/api/s/${shareToken}/session`, {
    data: { name: "   ", school: "1ο Γυμνάσιο" },
  });
  expect(blankName.status()).toBe(422);
  const blankSchool = await page.request.post(`/api/s/${shareToken}/session`, {
    data: { name: "Μαθήτρια", school: "   " },
  });
  expect(blankSchool.status()).toBe(422);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(shareUrl);
  const schoolField = page.getByTestId("student-school");
  const nameField = page.getByTestId("student-name");
  await expect(schoolField).toBeVisible();
  await expect(nameField).toBeVisible();
  const schoolBox = await schoolField.boundingBox();
  const nameBox = await nameField.boundingBox();
  expect(schoolBox!.y).toBeLessThan(nameBox!.y);
  await schoolField.fill("1ο Γυμνάσιο");
  await nameField.fill(`Μαθήτρια ${suffix}`);
  await page.getByTestId("student-start").click();
  await page.setViewportSize({ width: 1280, height: 800 });

  await expect(page).toHaveURL(/\/el\/s\/.+\/lesson\//);
  const lessonUrl = page.url();
  const token = lessonUrl.split("/s/")[1].split("/")[0];
  const lessonId = lessonUrl.split("/lesson/")[1];

  const identity = page.getByTestId("student-identity");
  await expect(identity).toContainText("1ο Γυμνάσιο");
  await expect(identity).toContainText(`Μαθήτρια ${suffix}`);

  // The generated Summary is the first tab and opens by default for a new lesson.
  const sourceUrl = `/api/s/${token}/lessons/${lessonId}/source`;
  await expect(page.getByRole("tab").first()).toHaveAttribute("data-testid", "tab-summary");
  await expect(page.getByTestId("tab-summary")).toHaveAttribute("aria-selected", "true");
  expect((await page.getByTestId("lesson-summary").innerText()).trim().length).toBeGreaterThan(0);

  // The source PDF remains available as the second tab.
  await page.getByTestId("tab-pdf").click();
  await expect(page).toHaveURL(/[?&]tab=pdf/);
  await expect(page.getByTestId("tab-pdf")).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("pdf-frame")).toHaveAttribute("src", sourceUrl);
  await expect(page.getByTestId("pdf-fullscreen")).toBeVisible();
  await expect(page.getByTestId("pdf-open")).toHaveAttribute("href", sourceUrl);

  const prisma = prismaClient();
  try {
    for (const [label, percentage] of [
      ["Classmate A", 40],
      ["Classmate B", 80],
    ] as const) {
      await prisma.attempt.create({
        data: {
          lessonId,
          studentName: `${label} ${suffix}`,
          normalizedStudentName: `${label.toLowerCase().replace(" ", "-")}-${suffix}`,
          studentSchool: "1ο Γυμνάσιο",
          mode: "QUESTIONNAIRE",
          locale: "el",
          score: Math.round((percentage / 100) * 5),
          maxScore: 5,
          percentage,
          passed: percentage >= 60,
          durationMs: 1000,
          completedAt: new Date(),
        },
      });
    }
  } finally {
    await prisma.$disconnect();
  }

  // Cards
  await page.getByTestId("tab-cards").click();
  await expect(page).toHaveURL(/[?&]tab=cards/);
  await expect(identity).toContainText("1ο Γυμνάσιο");
  await expect(identity).toContainText(`Μαθήτρια ${suffix}`);
  await expect(page.getByTestId("card-deck")).toBeVisible();
  const firstCard = await page.getByTestId("card-text").textContent();
  await page.getByTestId("card-face").click();
  await expect(page.getByTestId("card-text")).not.toHaveText(firstCard ?? "");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("card-deck")).toContainText("Κάρτα 2");
  for (let index = 0; index < 20; index += 1) {
    const next = page.getByTestId("card-deck").getByRole("button", { name: "Επόμενο" });
    if (!(await next.isEnabled())) break;
    await next.click();
  }
  await page.getByTestId("card-deck").getByRole("button", { name: "Ολοκλήρωση" }).click();
  await expect(page.getByTestId("card-deck")).toContainText("Ολοκλήρωσες τις κάρτες!");

  // No answer keys in the game payload
  const gameStart = await page.request.post(`/api/s/${token}/lessons/${lessonId}/game/start`, {
    data: { locale: "el" },
  });
  expect(gameStart.status()).toBe(200);
  const gameJson = await gameStart.text();
  expect(gameJson).not.toContain("correctOptionId");
  expect(gameJson).not.toContain("explanation");

  // Game
  const ambienceRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/audio/student-ambience.mp3")) ambienceRequests.push(request.url());
  });
  await page.clock.install();
  await page.evaluate(() => {
    Math.random = () => 0.5;
  });

  await page.getByTestId("tab-game").click();
  await expect(page.getByTestId("game-start")).toBeVisible();
  expect(ambienceRequests).toHaveLength(0);

  await page.getByTestId("game-start").click();
  await expect(page.getByTestId("game-question")).toBeVisible();
  await expect.poll(() => ambienceRequests.length).toBe(1);

  await page.getByTestId("game-mute").click();
  await expect.poll(() => page.evaluate(() => window.localStorage.getItem("lessonlab:muted"))).toBe("1");
  await page.getByTestId("game-fifty").click();
  await expect(page.locator("[data-testid^=game-option-]")).toHaveCount(2);

  // Deterministic Math.random makes the first balloon due at 22.5 seconds.
  await page.clock.fastForward(22_500);
  await expect(page.getByTestId("celebration-balloon")).toBeVisible();
  await page.getByTestId("game-option-a").click();
  await page.clock.resume();
  await expect(page.getByTestId("game-score")).toContainText("1", { timeout: 10_000 });

  // Questionnaire
  await page.getByTestId("tab-quiz").click();
  await expect(page.getByTestId("quiz")).toBeVisible();
  await expect(page.getByTestId("quiz-mute")).toHaveAttribute("aria-label", "Ήχος");
  page.on("dialog", (dialog) => dialog.accept());
  for (let index = 0; index < 25; index += 1) {
    if ((await page.getByTestId("quiz-question").count()) === 0) break;
    await page.getByTestId("quiz-option-a").click();
    const next = page.getByRole("button", { name: "Επόμενο" });
    if ((await next.count()) > 0) {
      await next.click();
    } else {
      break;
    }
  }
  await page.getByTestId("quiz-submit").first().click();
  await expect(page.getByTestId("quiz-result")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId("quiz-celebration")).toBeVisible();

  const classSummary = page.getByTestId("quiz-class-summary");
  await expect(classSummary).toBeVisible();
  await expect(classSummary).toContainText("Προσπάθειες: 3");
  await expect(classSummary).toContainText("Μέσος όρος");
  await expect(classSummary).toContainText("Υψηλότερο");
  await expect(classSummary).toContainText("Χαμηλότερο");
  await expect(classSummary).toContainText("Κατανομή βαθμολογιών");
  await expect(classSummary).not.toContainText("Classmate A");
  await expect(classSummary).not.toContainText("Classmate B");

  // Reopening shows the completed result; Retake creates a second stored attempt.
  await page.reload();
  await expect(page.getByTestId("quiz-result")).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Επανάληψη αξιολόγησης" }).click();
  await expect(page.getByTestId("quiz-result")).not.toBeVisible();
  for (let index = 0; index < 25; index += 1) {
    if ((await page.getByTestId("quiz-question").count()) === 0) break;
    await page.getByTestId("quiz-option-a").click();
    const next = page.getByRole("button", { name: "Επόμενο" });
    if ((await next.count()) > 0) {
      await next.click();
    } else {
      break;
    }
  }
  await page.getByTestId("quiz-submit").first().click();
  await expect(page.getByTestId("quiz-result")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId("quiz-class-summary")).toContainText("Προσπάθειες: 4");

  // Locale switch keeps the lesson and tab
  await page.getByRole("combobox", { name: "Γλώσσα" }).selectOption("en");
  await expect(page).toHaveURL(/\/en\/s\/.+\/lesson\//);
  await expect(page.getByTestId("tab-cards")).toContainText("Cards");
  await expect(page.getByTestId("tab-quiz")).toContainText("Quiz");
  await page.reload();
  await expect(page.getByTestId("tab-cards")).toContainText("Cards");

  // Locale switching keeps the PDF tab and the same source document.
  await page.getByTestId("tab-pdf").click();
  await expect(page).toHaveURL(/[?&]tab=pdf/);
  await expect(page.getByTestId("tab-pdf")).toHaveAttribute("aria-selected", "true");
  await page.getByRole("combobox", { name: "Language" }).selectOption("el");
  await expect(page).toHaveURL(/\/el\/s\/.+\/lesson\//);
  await expect(page.getByTestId("tab-pdf")).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("pdf-frame")).toHaveAttribute("src", sourceUrl);

  // Mobile layout
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 820, height: 1180 },
  ]) {
    await page.setViewportSize(viewport);
    await expect(page.getByTestId("tab-game")).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    expect(overflow).toBe(true);
  }

  // The identity is stored in localStorage, and the legacy name/school cookies are gone.
  expect(await page.evaluate(() => window.localStorage.getItem("lessonlab:student-identity"))).toBe(
    JSON.stringify({ name: `Μαθήτρια ${suffix}`, school: "1ο Γυμνάσιο" }),
  );
  const studentCookies = await page.context().cookies();
  expect(studentCookies.some((cookie) => cookie.name === "student_school")).toBe(false);
  expect(studentCookies.some((cookie) => cookie.name === "student_name")).toBe(false);

  // A returning browser is offered the stored name and school even after the session cookie is gone.
  await page.context().clearCookies({ name: "student_session" });
  await page.goto(shareUrl);
  await expect(page.getByTestId("student-name")).toHaveValue(`Μαθήτρια ${suffix}`);
  await expect(page.getByTestId("student-school")).toHaveValue("1ο Γυμνάσιο");

  // Teacher results dashboards
  await page.goto(`/el/admin/lessons/${lessonId}/results`);
  await expect(page.getByText(`Μαθήτρια ${suffix}`).first()).toBeVisible();
  await expect(page.getByText("1ο Γυμνάσιο").first()).toBeVisible();
  await expect(page.getByText("Ανά ερώτηση")).toBeVisible();
  const csv = await page.request.get(`/api/admin/lessons/${lessonId}/results/export`);
  expect(csv.status()).toBe(200);
  const csvText = await csv.text();
  expect(csvText.split("\r\n")[0]).toContain("school");
  expect(csvText).toContain("1ο Γυμνάσιο");
  const quizRows = csvText
    .split("\r\n")
    .filter((line) => line.includes(`Μαθήτρια ${suffix}`) && line.includes("QUESTIONNAIRE"));
  expect(quizRows).toHaveLength(2);

  await page.goto(`/el/admin/classes/${classId}/results`);
  await expect(page.getByText("Σύνοψη τάξης")).toBeVisible();
  await expect(page.getByText(`Μαθήτρια ${suffix}`).first()).toBeVisible();

  // Teacher cleanup (the teacher session from the start of the test is still valid)
  await page.goto("/el/admin");
  await expect(page).toHaveURL(/\/el\/admin/);
  await page.request.delete(`/api/admin/classes/${classId}`, { data: { confirm: true } });
});

test("requires the school above the name and remembers it", async ({ page }) => {
  test.setTimeout(120_000);
  const suffix = Date.now().toString(36);
  const prisma = prismaClient();
  let classId: string;
  let lessonId: string;
  try {
    const classroom = await createOwnedClass(prisma, { name: `Entry class ${suffix}` });
    const lesson = await prisma.lesson.create({
      data: {
        classId: classroom.id,
        accessCode: String(100000000 + Math.floor(Math.random() * 900000000)),
        title: `Entry lesson ${suffix}`,
        originalFilename: `${suffix}.pdf`,
        storageKey: `lessons/${suffix}/original.pdf`,
        checksum: `entry-${suffix}`,
        sizeBytes: 100,
        pageCount: 1,
        sourceLocale: "el",
        status: "READY",
        passThreshold: 60,
      },
    });
    classId = classroom.id;
    lessonId = lesson.id;
  } finally {
    await prisma.$disconnect();
  }

  await loginAsTeacher(page);
  await page.goto(`/el/admin/lessons/${lessonId}`);
  await page.getByTestId("create-share-link").click();
  const shareUrl = await page.getByTestId("share-url").inputValue();
  const token = shareUrl.split("/s/")[1];

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(shareUrl);
  const school = page.getByTestId("student-school");
  const name = page.getByTestId("student-name");
  await expect(school).toBeVisible();
  await expect(name).toBeVisible();
  const schoolBox = await school.boundingBox();
  const nameBox = await name.boundingBox();
  expect(schoolBox!.y).toBeLessThan(nameBox!.y);

  // The required attribute blocks a blank school before the form submits.
  await name.fill("Μαθήτρια");
  await page.getByTestId("student-start").click();
  expect(page.url()).toContain(`/s/${token}`);
  expect(await school.evaluate((element) => (element as HTMLInputElement).validity.valueMissing)).toBe(true);

  const blankSchool = await page.request.post(`/api/s/${token}/session`, {
    data: { name: "Μαθήτρια", school: "   " },
  });
  expect(blankSchool.status()).toBe(422);

  await school.fill("1ο Γυμνάσιο");
  await page.getByTestId("student-start").click();
  await expect(page).toHaveURL(new RegExp(`/s/${token}/lesson/${lessonId}`));

  await page.context().clearCookies({ name: "student_session" });
  await page.goto(shareUrl);
  await expect(page.getByTestId("student-school")).toHaveValue("1ο Γυμνάσιο");
  await expect(page.getByTestId("student-name")).toHaveValue("Μαθήτρια");

  // The lesson header shows both identity values.
  await page.getByTestId("student-start").click();
  await expect(page).toHaveURL(new RegExp(`/s/${token}/lesson/${lessonId}`));
  const identity = page.getByTestId("student-identity");
  await expect(identity).toContainText("1ο Γυμνάσιο");
  await expect(identity).toContainText("Μαθήτρια");

  // Change name forgets the saved identity and returns to an empty form.
  await page.getByTestId("change-name").click();
  await expect(page).toHaveURL(new RegExp(`/s/${token}$`));
  await expect(page.getByTestId("student-school")).toHaveValue("");
  await expect(page.getByTestId("student-name")).toHaveValue("");
  expect(await page.evaluate(() => window.localStorage.getItem("lessonlab:student-identity"))).toBeNull();
  const cookies = await page.context().cookies();
  expect(cookies.some((cookie) => cookie.name === "student_session")).toBe(false);

  // Re-entering saves a new identity, and long values stay inside the phone layout.
  const longSchool = "Σ".repeat(120);
  const longName = "Μ".repeat(80);
  await page.getByTestId("student-school").fill(longSchool);
  await page.getByTestId("student-name").fill(longName);
  await page.getByTestId("student-start").click();
  await expect(page).toHaveURL(new RegExp(`/s/${token}/lesson/${lessonId}`));
  await expect(page.getByTestId("student-header-school")).toHaveText(longSchool);
  await expect(page.getByTestId("student-header-name")).toContainText(longName);
  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  expect(overflow).toBe(true);
  expect(await page.evaluate(() => window.localStorage.getItem("lessonlab:student-identity"))).toBe(
    JSON.stringify({ name: longName, school: longSchool }),
  );

  await page.request.delete(`/api/admin/classes/${classId}`, { data: { confirm: true } });
});

test("recovers a stale student session on the game tab", async ({ page }) => {
  test.setTimeout(120_000);
  const suffix = Date.now().toString(36);
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const prisma = prismaClient();
  let classId: string | null = null;
  try {
    const classroom = await createOwnedClass(prisma, { name: `Game session class ${suffix}` });
    classId = classroom.id;
    const lesson = await prisma.lesson.create({
      data: {
        classId: classroom.id,
        accessCode: String(100000000 + Math.floor(Math.random() * 900000000)),
        title: `Game session lesson ${suffix}`,
        originalFilename: `${suffix}.pdf`,
        storageKey: `lessons/${suffix}/original.pdf`,
        checksum: `game-session-${suffix}`,
        sizeBytes: 100,
        pageCount: 1,
        sourceLocale: "el",
        status: "READY",
        passThreshold: 60,
      },
    });
    await prisma.question.create({
      data: {
        lessonId: lesson.id,
        mode: "GAME",
        itemKey: `game-${suffix}`,
        position: 0,
        type: "MULTIPLE_CHOICE",
        correctOptionId: "a",
        sourcePage: 1,
        translations: {
          create: [
            {
              locale: "el",
              prompt: "Ποια είναι η σωστή απάντηση;",
              options: [
                { id: "a", text: "Σωστή" },
                { id: "b", text: "Λάθος" },
              ],
              explanation: "Η πρώτη επιλογή είναι σωστή.",
            },
          ],
        },
      },
    });
    await prisma.shareLink.create({ data: { lessonId: lesson.id, token, tokenHash } });

    await page.goto(`/el/s/${token}`);
    await page.getByTestId("student-school").fill("1ο Γυμνάσιο");
    await page.getByTestId("student-name").fill("Μαθήτρια");
    await page.getByTestId("student-start").click();
    await expect(page).toHaveURL(/\/el\/s\/.+\/lesson\//);

    await page.getByTestId("tab-game").click();
    await expect(page.getByTestId("game-start")).toBeVisible();

    // The tab keeps rendering after the session is gone, but the game API rejects it.
    await page.context().clearCookies({ name: "student_session" });
    await page.getByTestId("game-start").click();

    const expired = page.getByTestId("game-session-expired");
    await expect(expired).toBeVisible();
    await expect(expired).toContainText("Η συνεδρία σου έληξε");
    await expect(page.getByTestId("game-reenter-name")).toHaveAttribute("href", `/el/s/${token}`);
    await expect(page.getByText("Αυτό το περιεχόμενο δεν είναι διαθέσιμο ακόμη.")).toHaveCount(0);

    await page.getByTestId("game-reenter-name").click();
    await expect(page.getByTestId("student-name")).toBeVisible();
  } finally {
    if (classId) await prisma.class.delete({ where: { id: classId } }).catch(() => undefined);
    await prisma.$disconnect();
  }
});

test("keeps the PDF first for a lesson without a summary", async ({ page }) => {
  test.setTimeout(120_000);
  const suffix = Date.now().toString(36);
  const prisma = prismaClient();
  let classId: string | null = null;

  try {
    const classroom = await createOwnedClass(prisma, { name: `No summary class ${suffix}` });
    classId = classroom.id;
    const storageKey = `lessons/${suffix}/original.pdf`;
    const lesson = await prisma.lesson.create({
      data: {
        classId: classroom.id,
        accessCode: String(100000000 + Math.floor(Math.random() * 900000000)),
        title: `No summary lesson ${suffix}`,
        originalFilename: `${suffix}.pdf`,
        storageKey,
        checksum: `no-summary-${suffix}`,
        sizeBytes: 100,
        pageCount: 1,
        sourceLocale: "en",
        status: "READY",
        passThreshold: 60,
        summary: { el: "Προσωρινή σύνοψη", en: "Temporary summary" },
      },
    });
    await prisma.lesson.update({ where: { id: lesson.id }, data: { summary: Prisma.DbNull } });

    const storageRoot = process.env.STORAGE_ROOT || "./data";
    const pdfPath = path.join(storageRoot, storageKey);
    await mkdir(path.dirname(pdfPath), { recursive: true });
    await writeFile(pdfPath, "%PDF-1.4\n%%EOF\n");

    await loginAsTeacher(page);
    const response = await page.request.post("/api/admin/share-links", { data: { lessonId: lesson.id } });
    expect(response.ok()).toBeTruthy();
    const { token } = (await response.json()) as { token: string };

    await page.goto(`/el/s/${token}`);
    await page.getByTestId("student-school").fill("1ο Γυμνάσιο");
    await page.getByTestId("student-name").fill("Μαθήτρια");
    await page.getByTestId("student-start").click();
    await expect(page).toHaveURL(/\/el\/s\/.+\/lesson\//);

    await expect(page.getByTestId("tab-summary")).toHaveCount(0);
    await expect(page.getByRole("tab").first()).toHaveAttribute("data-testid", "tab-pdf");
    await expect(page.getByTestId("tab-pdf")).toHaveAttribute("aria-selected", "true");
    await expect(page.getByTestId("pdf-frame")).toBeVisible();
  } finally {
    if (classId) await prisma.class.delete({ where: { id: classId } }).catch(() => undefined);
    await prisma.$disconnect();
  }
});

test("copies an existing lesson share link after a reload", async ({ page }) => {
  const suffix = Date.now().toString(36);
  const prisma = prismaClient();
  let lessonId: string;
  try {
    const classroom = await createOwnedClass(prisma, { name: `Copy link class ${suffix}` });
    const lesson = await prisma.lesson.create({
      data: {
        classId: classroom.id,
        accessCode: String(100000000 + Math.floor(Math.random() * 900000000)),
        title: `Copy link lesson ${suffix}`,
        originalFilename: `${suffix}.pdf`,
        storageKey: `lessons/${suffix}/original.pdf`,
        checksum: `copy-link-${suffix}`,
        sizeBytes: 100,
        pageCount: 1,
        sourceLocale: "en",
        status: "READY",
        passThreshold: 60,
      },
    });
    lessonId = lesson.id;
  } finally {
    await prisma.$disconnect();
  }

  await loginAsTeacher(page);

  await page.goto(`/el/admin/lessons/${lessonId}`);
  await page.getByTestId("create-share-link").click();
  const shareUrl = await page.getByTestId("share-url").inputValue();
  expect(shareUrl).toContain("/el/s/");

  await page.reload();
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"], {
    origin: "http://localhost:3000",
  });
  await page.getByTestId("copy-share-link").first().click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toBe(shareUrl);

  await page.goto(copied);
  await expect(page.getByTestId("student-school")).toBeVisible();
  await expect(page.getByTestId("student-name")).toBeVisible();
});

test("students can create an account, keep the codes, and log in again", async ({ page }) => {
  test.setTimeout(300_000);
  const suffix = Date.now().toString(36);
  const dir = await mkdtemp(path.join(os.tmpdir(), "lessonlab-account-e2e-"));
  const pdfPath = path.join(dir, `${suffix}-account.pdf`);
  await makePdf(pdfPath, `Account lesson ${suffix}`);

  await loginAsTeacher(page);
  await expect(page.getByRole("link", { name: "Μαθητές" })).toBeVisible();
  await page.getByRole("link", { name: "Μαθητές" }).click();
  await expect(page).toHaveURL(/\/el\/admin\/students/);
  await expect(page.getByTestId("student-search-input")).toBeVisible();
  await page.goto("/el/admin");

  const className = `Account class ${suffix}`;
  await page.getByTestId("new-class-name").fill(className);
  await page.getByTestId("create-class").click();
  await page.locator(`[data-class-name="${className}"]`).getByRole("link", { name: "Άνοιγμα τάξης" }).click();
  await expect(page).toHaveURL(/\/el\/admin\/classes\//);

  await page.getByTestId("lesson-file-input").setInputFiles([pdfPath]);
  await expect(page.getByTestId("lesson-status")).toHaveAttribute("data-status", "READY", { timeout: 45_000 });
  await page.getByRole("link", { name: "Άνοιγμα μαθήματος" }).first().click();
  await expect(page).toHaveURL(/\/el\/admin\/lessons\//);
  await page.getByTestId("create-share-link").click();
  const shareUrl = await page.getByTestId("share-url").inputValue();
  expect(shareUrl).toContain("/el/s/");

  await page.goto(shareUrl);
  await page.getByTestId("student-school").fill("1ο Γυμνάσιο");
  await page.getByTestId("student-name").fill(`Μαθητής ${suffix}`);
  await page.getByTestId("student-account-create").click();
  await page.getByTestId("student-account-create-submit").click();

  const studentId = (await page.getByTestId("student-account-id").textContent())!.trim();
  const pin = (await page.getByTestId("student-account-pin").textContent())!.trim();
  expect(studentId).toMatch(/^\d{8}$/);
  expect(pin).toMatch(/^\d{6}$/);
  await expect(page.getByTestId("student-account-issued")).toContainText("μόνο μία φορά");

  await page.getByTestId("student-account-continue").click();
  await expect(page).toHaveURL(/\/el\/s\/.+\/lesson\//);
  const lessonUrl = page.url();
  await expect(page.getByTestId("student-header-id")).toContainText(studentId);
  await expect(page.getByTestId("change-name")).toContainText("Αποσύνδεση");

  await page.getByTestId("change-name").click();
  await expect(page.getByTestId("student-account-login")).toBeVisible();
  await expect(page.getByTestId("student-account-login")).toBeVisible();

  await page.getByTestId("student-account-login").click();
  await page.getByTestId("student-login-id").fill(studentId);
  await page.getByTestId("student-login-pin").fill(pin);
  await page.getByTestId("student-login-submit").click();

  await expect(page).toHaveURL(lessonUrl);
  await expect(page.getByTestId("student-header-id")).toContainText(studentId);
});

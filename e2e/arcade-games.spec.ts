import { createHash, randomBytes } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createOwnedClass, prismaClient } from "./helpers";

test("students can switch between all four game modes", async ({ page }) => {
  test.setTimeout(180_000);
  const suffix = Date.now().toString(36);
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const prisma = prismaClient();
  let classId: string | null = null;

  try {
    const classroom = await createOwnedClass(prisma, { name: `Arcade class ${suffix}` });
    classId = classroom.id;
    const lesson = await prisma.lesson.create({
      data: {
        classId: classroom.id,
        accessCode: String(100000000 + Math.floor(Math.random() * 900000000)),
        title: `Arcade lesson ${suffix}`,
        originalFilename: `${suffix}.pdf`,
        storageKey: `lessons/arcade-${suffix}/original.pdf`,
        checksum: `arcade-${suffix}`,
        sizeBytes: 100,
        pageCount: 1,
        sourceLocale: "en",
        status: "READY",
        passThreshold: 60,
      },
    });

    for (let index = 0; index < 4; index += 1) {
      await prisma.card.create({
        data: {
          lessonId: lesson.id,
          itemKey: `arcade-card-${index}`,
          position: index,
          sourcePage: 1,
          translations: {
            create: [
              { locale: "en", prompt: `Prompt ${index + 1}`, answer: `Answer ${index + 1}` },
              { locale: "el", prompt: `Ερώτηση ${index + 1}`, answer: `Απάντηση ${index + 1}` },
            ],
          },
        },
      });
    }

    for (let index = 0; index < 4; index += 1) {
      await prisma.question.create({
        data: {
          lessonId: lesson.id,
          mode: "GAME",
          itemKey: `arcade-game-${index}`,
          position: index,
          type: "MULTIPLE_CHOICE",
          correctOptionId: "a",
          sourcePage: 1,
          translations: {
            create: [
              {
                locale: "en",
                prompt: `Arcade question ${index + 1}`,
                options: ["a", "b", "c", "d"].map((id) => ({ id, text: `Option ${id} ${index + 1}` })),
                explanation: `Explanation ${index + 1}`,
              },
              {
                locale: "el",
                prompt: `Ερώτηση παιχνιδιού ${index + 1}`,
                options: ["a", "b", "c", "d"].map((id) => ({ id, text: `Επιλογή ${id} ${index + 1}` })),
                explanation: `Εξήγηση ${index + 1}`,
              },
            ],
          },
        },
      });
    }

    await prisma.shareLink.create({ data: { lessonId: lesson.id, token, tokenHash } });

    await page.goto(`/el/s/${token}`);
    await page.getByTestId("student-school").fill("1ο Γυμνάσιο");
    await page.getByTestId("student-name").fill(`Μαθήτρια ${suffix}`);
    await page.getByTestId("student-start").click();
    await expect(page).toHaveURL(/\/el\/s\/.+\/lesson\//);

    // Millionaire remains the default mode and its existing start screen is intact.
    await page.getByTestId("tab-game").click();
    await expect(page.getByTestId("game-start")).toBeVisible();
    await expect(page.getByTestId("game-mode-millionaire")).toHaveAttribute("aria-pressed", "true");

    // Fullscreen: the control is available and expanding the game keeps the active mode.
    await expect(page.getByTestId("game-fullscreen")).toBeVisible();
    await page.getByTestId("game-fullscreen").click();
    await expect(page.getByTestId("game-mode-millionaire")).toHaveAttribute("aria-pressed", "true");
    if (await page.evaluate(() => Boolean(document.fullscreenElement))) {
      await page.evaluate(() => document.exitFullscreen());
    }

    // Speed Round: answer one question correctly.
    await page.getByTestId("game-mode-speed").click();
    await page.getByTestId("speed-start").click();
    await expect(page.getByTestId("speed-question")).toBeVisible();
    await page.getByTestId("speed-option-a").click();
    await expect(page.getByTestId("speed-feedback")).toBeVisible();
    await expect(page.getByTestId("speed-score")).toContainText(/\d{3}/);

    // Survival: a wrong answer costs a life.
    await page.getByTestId("game-mode-survival").click();
    await page.getByTestId("survival-start").click();
    await expect(page.getByTestId("survival-question")).toBeVisible();
    await page.getByTestId("survival-option-b").click();
    await expect(page.getByTestId("survival-feedback")).toBeVisible();
    await expect(page.getByTestId("survival-lives")).toHaveText("2");

    // Memory Match: read the server-held board and match every pair.
    await page.getByTestId("game-mode-memory").click();
    await page.getByTestId("memory-start").click();
    await expect(page.getByTestId("memory-board")).toBeVisible();
    const attempt = await prisma.attempt.findFirstOrThrow({
      where: { lessonId: lesson.id, gameKind: "MEMORY_MATCH", gameStatus: "ACTIVE" },
      orderBy: { createdAt: "desc" },
    });
    const state = attempt.state as {
      tiles: Array<{ id: string; cardId: string }>;
    };
    const pairs = new Map<string, string[]>();
    for (const tile of state.tiles) {
      pairs.set(tile.cardId, [...(pairs.get(tile.cardId) ?? []), tile.id]);
    }

    const pairEntries = [...pairs.values()];
    for (const [index, tileIds] of pairEntries.entries()) {
      const first = page.getByTestId(`memory-tile-${tileIds[0]}`);
      const second = page.getByTestId(`memory-tile-${tileIds[1]}`);
      await first.click();
      await expect(first).toHaveAttribute("data-state", "revealed");
      await second.click();
      if (index < pairEntries.length - 1) {
        await expect(first).toHaveAttribute("data-state", "matched");
      }
    }

    await expect(page.getByTestId("memory-ended")).toBeVisible();
    await expect(page.getByTestId("arcade-play-again")).toBeVisible();
  } finally {
    if (classId) await prisma.class.delete({ where: { id: classId } }).catch(() => undefined);
    await prisma.$disconnect();
  }
});

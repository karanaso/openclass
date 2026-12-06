import { createHash, randomBytes } from "node:crypto";
import { expect, test } from "@playwright/test";
import { SELF_ASSESSMENT_ITEM_IDS } from "../src/lib/self-assessment";
import { createOwnedClass, loginAsTeacher, prismaClient } from "./helpers";

test("students rate the fixed rubric and teachers see aggregate self-assessment stats", async ({ page }) => {
  test.setTimeout(180_000);
  const suffix = Date.now().toString(36);
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const prisma = prismaClient();
  let classId: string | null = null;

  try {
    const classroom = await createOwnedClass(prisma, { name: `Self-assessment class ${suffix}` });
    classId = classroom.id;
    const lesson = await prisma.lesson.create({
      data: {
        classId: classroom.id,
        accessCode: String(100000000 + Math.floor(Math.random() * 900000000)),
        title: `Self-assessment lesson ${suffix}`,
        originalFilename: `${suffix}.pdf`,
        storageKey: `lessons/self-assessment-${suffix}/original.pdf`,
        checksum: `self-assessment-${suffix}`,
        sizeBytes: 100,
        pageCount: 1,
        sourceLocale: "en",
        status: "READY",
        passThreshold: 60,
        readyAt: new Date(),
      },
    });

    for (let index = 0; index < 4; index += 1) {
      await prisma.question.create({
        data: {
          lessonId: lesson.id,
          mode: "GAME",
          itemKey: `self-assessment-game-${index}`,
          position: index,
          type: "MULTIPLE_CHOICE",
          correctOptionId: "a",
          sourcePage: 1,
          translations: {
            create: [
              {
                locale: "en",
                prompt: `Self-assessment question ${index + 1}`,
                options: ["a", "b", "c", "d"].map((id) => ({ id, text: `Option ${id} ${index + 1}` })),
                explanation: `Explanation ${index + 1}`,
              },
              {
                locale: "el",
                prompt: `Ερώτηση αυτοαξιολόγησης ${index + 1}`,
                options: ["a", "b", "c", "d"].map((id) => ({ id, text: `Επιλογή ${id} ${index + 1}` })),
                explanation: `Εξήγηση ${index + 1}`,
              },
            ],
          },
        },
      });
    }

    await prisma.question.create({
      data: {
        lessonId: lesson.id,
        mode: "QUESTIONNAIRE",
        itemKey: "self-assessment-quiz-0",
        position: 0,
        type: "MULTIPLE_CHOICE",
        correctOptionId: "a",
        sourcePage: 1,
        translations: {
          create: [
            {
              locale: "en",
              prompt: "Which option is correct?",
              options: ["a", "b", "c", "d"].map((id) => ({ id, text: `Option ${id}` })),
              explanation: "Option A is correct.",
            },
            {
              locale: "el",
              prompt: "Ποια επιλογή είναι σωστή;",
              options: ["a", "b", "c", "d"].map((id) => ({ id, text: `Επιλογή ${id}` })),
              explanation: "Η επιλογή Α είναι σωστή.",
            },
          ],
        },
      },
    });

    await prisma.shareLink.create({ data: { lessonId: lesson.id, token, tokenHash } });

    await page.goto(`/el/s/${token}`);
    await page.getByTestId("student-school").fill("1ο Γυμνάσιο");
    await page.getByTestId("student-name").fill(`Μαθήτρια ${suffix}`);
    await page.getByTestId("student-start").click();
    await expect(page).toHaveURL(/\/el\/s\/.+\/lesson\//);

    // The Rubric tab shows the fixed content in both locales and no generated rubric data.
    await page.getByTestId("tab-rubric").click();
    await expect(page.getByTestId("fixed-rubric")).toBeVisible();
    await expect(page.locator("[data-testid^='fixed-rubric-item-']")).toHaveCount(10);
    await expect(page.getByTestId("fixed-rubric")).toContainText("Ολοκλήρωσε ένα κουίζ ή παιχνίδι");
    await expect(page.getByTestId("self-assessment-form")).toHaveCount(0);
    await expect(page.getByTestId("fixed-rubric-section-learning")).toContainText("Αυτοαξιολόγηση μάθησης");
    await expect(page.getByTestId("fixed-rubric-section-experience")).toContainText("Εμπειρία δραστηριότητας");

    await page.getByLabel("Γλώσσα").selectOption("en");
    await expect(page).toHaveURL(/\/en\/s\/.+\/lesson\//);
    await page.getByTestId("tab-rubric").click();
    await expect(page.getByTestId("fixed-rubric-section-learning")).toContainText("Learning self-assessment");
    await expect(page.getByTestId("fixed-rubric-section-experience")).toContainText("Activity experience");
    await page.getByLabel("Language").selectOption("el");
    await expect(page).toHaveURL(/\/el\/s\/.+\/lesson\//);
    await page.getByTestId("tab-rubric").click();
    await expect(page.getByTestId("fixed-rubric-section-learning")).toContainText("Αυτοαξιολόγηση μάθησης");

    // Finish a Millionaire game with a wrong answer so the result screen appears.
    await page.getByTestId("tab-game").click();
    await page.getByTestId("game-start").click();
    await expect(page.getByTestId("game-question")).toBeVisible();
    await page.getByTestId("game-option-b").click();
    await expect(page.getByTestId("game-ended")).toBeVisible({ timeout: 15_000 });

    // The self-assessment is optional; skip it on the result, then submit it from the Rubric tab.
    await expect(page.getByTestId("self-assessment-form")).toBeVisible();
    await page.getByTestId("self-assessment-skip").click();
    await page.getByTestId("tab-rubric").click();
    await expect(page.getByTestId("self-assessment-form")).toBeVisible();
    for (const itemId of SELF_ASSESSMENT_ITEM_IDS) {
      await page.getByTestId(`self-assessment-rating-${itemId}-5`).click();
    }
    await expect(page.getByTestId("self-assessment-submit")).toBeEnabled();
    await page.getByTestId("self-assessment-submit").click();
    await expect(page.getByTestId("self-assessment-confirmation")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("self-assessment-confirmation")).toContainText("Ευχαριστούμε");

    // Finish the quiz, submit its self-assessment, then reload to verify the stored
    // submission is shown when the completed result is reopened.
    await page.getByTestId("tab-quiz").click();
    await page.getByTestId("quiz-option-a").click();
    await page.getByTestId("quiz-submit").first().click();
    await expect(page.getByTestId("quiz-result")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("self-assessment-form")).toBeVisible();
    for (const itemId of SELF_ASSESSMENT_ITEM_IDS) {
      await page.getByTestId(`self-assessment-rating-${itemId}-4`).click();
    }
    await page.getByTestId("self-assessment-submit").click();
    await expect(page.getByTestId("self-assessment-confirmation")).toBeVisible({ timeout: 15_000 });

    await page.reload();
    await expect(page.getByTestId("quiz-result")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("self-assessment-confirmation")).toBeVisible({ timeout: 15_000 });

    const stored = await prisma.selfAssessment.findMany({
      where: { lessonId: lesson.id },
    });
    expect(stored).toHaveLength(2);
    for (const response of stored) {
      expect(Object.keys(response.ratings as Record<string, number>)).toHaveLength(10);
    }

    // The teacher sees the aggregate statistics and no rubric editor remains.
    await loginAsTeacher(page);
    await page.goto(`/el/admin/lessons/${lesson.id}/results`);
    await expect(page.getByTestId("self-assessment-results")).toBeVisible();
    await expect(page.getByTestId("self-assessment-submitted")).toContainText("2");
    await expect(page.getByTestId("self-assessment-eligible")).toContainText("2");
    await expect(page.getByTestId("self-assessment-rate")).toContainText("100%");
    await expect(page.getByTestId("self-assessment-stat-learningTask")).toBeVisible();
    await expect(page.getByTestId("self-assessment-activity-overall")).toBeVisible();
    await expect(page.getByTestId("self-assessment-privacy")).toBeVisible();

    await page.goto(`/el/admin/lessons/${lesson.id}`);
    await expect(page.getByTestId("lesson-rubric-editor")).toHaveCount(0);
  } finally {
    if (classId) await prisma.class.delete({ where: { id: classId } }).catch(() => undefined);
    await prisma.$disconnect();
  }
});

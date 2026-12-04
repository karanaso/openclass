import { expect, test } from "@playwright/test";
import { nextTestAccessCode } from "../tests/helpers/access-code";
import { createOwnedClass, loginAsTeacher, prismaClient } from "./helpers";

function longSummary(label: string) {
  return Array.from(
    { length: 14 },
    (_, index) => `${label} paragraph ${index + 1} explains the lesson's key concepts and conclusions.`,
  ).join(" ");
}

test("class share link shows localized summary previews and the full summary", async ({ page }) => {
  test.setTimeout(180_000);
  const suffix = Date.now().toString(36);
  const prisma = prismaClient();
  let classId: string | null = null;

  const longEl = longSummary("Η μακροσκελής ελληνική σύνοψη");
  const longEn = longSummary("The long English summary");

  try {
    const classroom = await createOwnedClass(prisma, { name: `Summary class ${suffix}` });
    classId = classroom.id;

    const longLesson = await prisma.lesson.create({
      data: {
        classId: classroom.id,
        accessCode: nextTestAccessCode(),
        title: `Long summary lesson ${suffix}`,
        originalFilename: `long-${suffix}.pdf`,
        storageKey: `lessons/${suffix}/long.pdf`,
        checksum: `long-${suffix}`,
        sizeBytes: 100,
        pageCount: 4,
        sourceLocale: "el",
        status: "READY",
        summary: { el: longEl, en: longEn },
      },
    });
    const shortLesson = await prisma.lesson.create({
      data: {
        classId: classroom.id,
        accessCode: nextTestAccessCode(),
        title: `Short summary lesson ${suffix}`,
        originalFilename: `short-${suffix}.pdf`,
        storageKey: `lessons/${suffix}/short.pdf`,
        checksum: `short-${suffix}`,
        sizeBytes: 100,
        pageCount: 2,
        sourceLocale: "el",
        status: "READY",
        summary: { el: "Σύντομη σύνοψη μαθήματος.", en: "Short lesson summary." },
      },
    });
    const noSummaryLesson = await prisma.lesson.create({
      data: {
        classId: classroom.id,
        accessCode: nextTestAccessCode(),
        title: `No summary lesson ${suffix}`,
        originalFilename: `none-${suffix}.pdf`,
        storageKey: `lessons/${suffix}/none.pdf`,
        checksum: `none-${suffix}`,
        sizeBytes: 100,
        pageCount: 1,
        sourceLocale: "el",
        status: "READY",
      },
    });

    await loginAsTeacher(page);
    await page.goto(`/el/admin/classes/${classroom.id}`);
    await page.getByTestId("create-share-link").click();
    const shareUrl = await page.getByTestId("share-url").inputValue();
    expect(shareUrl).toContain("/el/s/");

    await page.goto(shareUrl);
    await page.getByTestId("student-school").fill("1ο Γυμνάσιο");
    await page.getByTestId("student-name").fill(`Μαθήτρια ${suffix}`);
    await page.getByTestId("student-start").click();

    await expect(page.getByTestId(`class-lesson-${longLesson.id}`)).toBeVisible();
    await expect(page.getByTestId(`class-lesson-${shortLesson.id}`)).toBeVisible();
    await expect(page.getByTestId(`class-lesson-${noSummaryLesson.id}`)).toBeVisible();

    const longPreview = page.getByTestId(`class-lesson-summary-${longLesson.id}`);
    await expect(longPreview).toContainText("Η μακροσκελής ελληνική σύνοψη");
    const previewText = await longPreview.innerText();
    expect(previewText.length).toBeLessThanOrEqual(200);
    expect(previewText.endsWith("…")).toBe(true);
    await expect(page.getByTestId(`class-lesson-summary-${shortLesson.id}`)).toHaveText(
      "Σύντομη σύνοψη μαθήματος.",
    );
    await expect(page.getByTestId(`class-lesson-summary-${noSummaryLesson.id}`)).toHaveCount(0);

    await page.getByRole("combobox", { name: "Γλώσσα" }).selectOption("en");
    await expect(page).toHaveURL(/\/en\/s\//);
    await expect(page.getByTestId(`class-lesson-summary-${longLesson.id}`)).toContainText(
      "The long English summary",
    );
    await expect(page.getByTestId(`class-lesson-summary-${shortLesson.id}`)).toHaveText(
      "Short lesson summary.",
    );

    await page.getByTestId(`class-lesson-${longLesson.id}`).click();
    await expect(page).toHaveURL(/\/en\/s\/.+\/lesson\//);
    await expect(page.getByRole("tab").first()).toHaveAttribute("data-testid", "tab-summary");
    await expect(page.getByTestId("tab-summary")).toHaveAttribute("aria-selected", "true");
    await expect(page.getByTestId("lesson-summary")).toContainText(longEn);
  } finally {
    if (classId) await prisma.class.delete({ where: { id: classId } }).catch(() => undefined);
    await prisma.$disconnect();
  }
});

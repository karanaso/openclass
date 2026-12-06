import { expect, test } from "@playwright/test";
import { loginAsTeacher } from "./helpers";

test("teacher can create, rename, reorder, and delete classes", async ({ page }) => {
  const suffix = Date.now().toString(36);
  const nameA = `Class A ${suffix}`;
  const nameB = `Class B ${suffix}`;

  await loginAsTeacher(page);

  const classesResponse = await page.request.get("/api/admin/classes");
  const classesBody = (await classesResponse.json()) as { classes: Array<{ id: string; name: string }> };
  const demoClass = classesBody.classes.find((item) => item.name === "Demo Class");
  expect(demoClass).toBeTruthy();
  const demoLessonsResponse = await page.request.get(`/api/admin/classes/${demoClass!.id}/lessons`);
  const demoLessons = (await demoLessonsResponse.json()) as { lessons: Array<{ id: string; title: string }> };
  const demoLesson = demoLessons.lessons.find((item) => item.title === "Demo Lesson");
  expect(demoLesson).toBeTruthy();
  await page.goto(`/el/admin/lessons/${demoLesson!.id}`);
  await expect(page.getByRole("heading", { name: "Demo Lesson" })).toBeVisible();
  await expect(page.getByText("Παραγόμενο περιεχόμενο")).toBeVisible();

  await page.getByTestId("delete-lesson").click();
  await expect(page.getByTestId("lesson-action-dialog")).toBeVisible();
  await expect(page.getByTestId("lesson-action-dialog-title")).toContainText("Demo Lesson");
  await page.getByTestId("lesson-action-dialog-cancel").click();
  await expect(page.getByTestId("lesson-action-dialog")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Demo Lesson" })).toBeVisible();

  const renamedTitle = `Demo Lesson ${suffix}`;
  try {
    await page.getByTestId("edit-lesson-title").click();
    await page.getByTestId("lesson-title-input").fill(renamedTitle);
    await page.getByTestId("save-lesson-title").click();
    await expect(page.getByRole("heading", { name: renamedTitle })).toBeVisible();

    const renamedResponse = await page.request.get(`/api/admin/lessons/${demoLesson!.id}`);
    expect(renamedResponse.status()).toBe(200);
    const renamedBody = (await renamedResponse.json()) as {
      lesson: { title: string; originalFilename: string };
    };
    expect(renamedBody.lesson.title).toBe(renamedTitle);
    expect(renamedBody.lesson.originalFilename).toBe("demo.pdf");

    await page.reload();
    await expect(page.getByRole("heading", { name: renamedTitle })).toBeVisible();
  } finally {
    const restore = await page.request.patch(`/api/admin/lessons/${demoLesson!.id}`, {
      data: { title: "Demo Lesson" },
    });
    expect(restore.ok()).toBeTruthy();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Demo Lesson" })).toBeVisible();
  }

  await page.goto("/el/admin");

  await page.getByTestId("new-class-name").fill(nameA);
  await page.getByTestId("create-class").click();
  await expect(page.locator(`[data-class-name="${nameA}"]`)).toBeVisible();

  await page.locator(`[data-class-name="${nameA}"]`).getByRole("link", { name: "Άνοιγμα τάξης" }).click();
  await expect(page.getByRole("heading", { name: nameA })).toBeVisible();
  await expect(page.getByText("Δεν υπάρχουν μαθήματα σε αυτή την τάξη.")).toBeVisible();
  await page.getByRole("link", { name: "Πίσω στις τάξεις" }).click();
  await expect(page).toHaveURL(/\/el\/admin$/);

  await page.getByTestId("new-class-name").fill(nameB);
  await page.getByTestId("create-class").click();
  await expect(page.locator(`[data-class-name="${nameB}"]`)).toBeVisible();

  const cardA = page.locator(`[data-class-name="${nameA}"]`);
  const idA = await cardA.getAttribute("data-class-id");
  expect(idA).toBeTruthy();

  await page.getByTestId(`edit-class-${idA}`).click();
  const renamed = `${nameA} renamed`;
  await cardA.getByLabel("Όνομα τάξης").fill(renamed);
  await cardA.getByRole("button", { name: "Αποθήκευση" }).click();
  await expect(page.locator(`[data-class-name="${renamed}"]`)).toBeVisible();

  await page.reload();
  await expect(page.locator(`[data-class-name="${renamed}"]`)).toBeVisible();

  const renamedCard = page.locator(`[data-class-name="${renamed}"]`);
  const cardB = page.locator(`[data-class-name="${nameB}"]`);
  const reorderSaved = page.waitForResponse(
    (response) =>
      response.url().includes("/api/admin/classes/order") &&
      response.request().method() === "PUT",
  );
  const dataTransfer = await page.evaluateHandle(() => new DataTransfer());
  await cardB.dispatchEvent("dragstart", { dataTransfer });
  await page.waitForTimeout(100);
  await renamedCard.dispatchEvent("dragover", { dataTransfer });
  await renamedCard.dispatchEvent("drop", { dataTransfer });
  await cardB.dispatchEvent("dragend", { dataTransfer });
  const reorderResponse = await reorderSaved;
  expect(reorderResponse.ok()).toBeTruthy();

  await expect
    .poll(async () => {
      const names = await page
        .locator("[data-testid=class-list] [data-class-id]")
        .evaluateAll((elements) => elements.map((element) => element.getAttribute("data-class-name")));
      const bIndex = names.indexOf(nameB);
      const aIndex = names.indexOf(renamed);
      return bIndex >= 0 && aIndex >= 0 && bIndex < aIndex;
    })
    .toBe(true);
  const orderAfterDrop = await page
    .locator("[data-testid=class-list] [data-class-id]")
    .evaluateAll((elements) => elements.map((element) => element.getAttribute("data-class-name")));
  expect(orderAfterDrop.indexOf(nameB)).toBeLessThan(orderAfterDrop.indexOf(renamed));

  await page.reload();
  const orderAfterReload = await page
    .locator("[data-testid=class-list] [data-class-id]")
    .evaluateAll((elements) => elements.map((element) => element.getAttribute("data-class-name")));
  expect(orderAfterReload.indexOf(nameB)).toBeLessThan(orderAfterReload.indexOf(renamed));

  const idB = await cardB.getAttribute("data-class-id");
  await page.getByTestId(`delete-class-${idB}`).click();
  await expect(page.getByTestId("delete-class-dialog")).toBeVisible();
  await expect(page.getByTestId("delete-class-dialog-title")).toContainText(nameB);
  await page.getByTestId("delete-class-dialog-confirm").click();
  await expect(page.locator(`[data-class-name="${nameB}"]`)).toHaveCount(0);

  const idRenamed = await renamedCard.getAttribute("data-class-id");
  await page.getByTestId(`delete-class-${idRenamed}`).click();
  await expect(page.getByTestId("delete-class-dialog")).toBeVisible();
  await page.getByTestId("delete-class-dialog-confirm").click();
  await expect(page.locator(`[data-class-name="${renamed}"]`)).toHaveCount(0);
});

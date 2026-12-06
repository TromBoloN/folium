import { expect, type Page, test } from "@playwright/test";
import { expectNoLayoutBreaks, localDate, narrowScreen, signUp, waitForContent, waitForHydration } from "./helpers";

const toast = (page: Page) => page.getByRole("region", { name: "Notifications" });
const isoWeekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay() || 7;

/** A fresh user with one course that meets tomorrow 10:00–11:40. Returns tomorrow's date. */
async function setUp(page: Page) {
  await signUp(page);
  await page.goto("/courses/new");
  await page.getByLabel("Name").fill("Physics I");
  await page.getByLabel("Code").fill("FIS101");
  await page.getByRole("button", { name: "Add course" }).click();
  await expect(page).toHaveURL(/\/courses\/[0-9a-f-]{36}$/);
  const tomorrow = localDate(1);
  await page.goto(`/courses/timetable/new?weekday=${isoWeekday(tomorrow)}&start=10:00&week=${tomorrow}`);
  await page.getByRole("button", { name: "Add class time" }).click();
  await expect(page).toHaveURL(/view=week/);
  return tomorrow;
}

async function openDay(page: Page, date: string) {
  await page.goto(`/courses?view=day&week=${date}`);
  await waitForContent(page);
  await waitForHydration(page);
}

const row = (page: Page, status: string) => page.locator(`main a[data-status="${status}"]`, { hasText: "Physics I" });

test("cancel a class in one tap from the by-day list, then undo", async ({ page }) => {
  const tomorrow = await setUp(page);
  await openDay(page, tomorrow);
  await row(page, "scheduled").first().click();
  const sheet = page.getByRole("dialog", { name: "Class" });
  await sheet.getByRole("button", { name: "Cancelled" }).click();
  await expect(toast(page)).toContainText("Cancelled FIS101");
  await expect(row(page, "cancelled").first()).toContainText("Cancelled");
  await toast(page).getByRole("button", { name: "Undo" }).click();
  await expect(row(page, "scheduled").first()).toBeVisible();
  await expect(row(page, "cancelled")).toHaveCount(0);
});

test("move a class this week only: the end follows, the week shows where it came from", async ({ page }) => {
  const tomorrow = await setUp(page);
  await openDay(page, tomorrow);
  await row(page, "scheduled").first().click();
  const sheet = page.getByRole("dialog", { name: "Class" });
  await sheet.getByRole("button", { name: "Moved" }).click();
  await sheet.getByLabel("Starts").fill("13:00");
  await expect(sheet.getByLabel("Ends")).toHaveValue("14:40");
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(toast(page)).toContainText("Moved FIS101");
  await expect(row(page, "moved").first()).toContainText("Moved from 10:00");
  // Only that date: the week after is untouched.
  await openDay(page, localDate(8));
  await expect(row(page, "scheduled").first()).toContainText("10:00–11:40");
});

test("typed commands in Ctrl+K and a break range", async ({ page }) => {
  const tomorrow = await setUp(page);
  await openDay(page, tomorrow);
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox").fill("cancel physics tomorrow");
  await expect(page.getByRole("option", { name: /Cancel FIS101/ })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(toast(page)).toContainText("Cancelled FIS101");
  await expect(row(page, "cancelled").first()).toBeVisible();

  // A break next week cancels the class there too.
  const next = localDate(8);
  await page.goto(`/courses/breaks/new?from=${next}`);
  await page.getByLabel("Name").fill("Exam week");
  await page.getByRole("button", { name: "Add break" }).click();
  await expect(page).toHaveURL(/view=day/);
  await waitForContent(page);
  await expect(row(page, "cancelled").first()).toContainText("Cancelled · Exam week");
});

test("the view is remembered, the timetable URL redirects, and the calendar exports", async ({ page }) => {
  await setUp(page);
  await page.goto("/courses");
  await waitForHydration(page);
  await page.getByRole("link", { name: "By day" }).click();
  await expect(page).toHaveURL(/view=day/);
  await expect(page.getByRole("link", { name: "By day" })).toHaveAttribute("aria-current", "page");
  await expect
    .poll(async () => {
      await page.goto("/courses");
      return page.getByRole("link", { name: "By day" }).getAttribute("aria-current");
    })
    .toBe("page");

  await page.goto("/courses/timetable");
  await expect(page).toHaveURL(/\/courses\?view=week/);

  const ics = await page.request.get("/courses/calendar.ics");
  expect(ics.headers()["content-type"]).toContain("text/calendar");
  expect(await ics.text()).toContain("SUMMARY:Physics I");
});

test("the Courses views fit a 320px screen with larger text, and a long course name stays in its card", async ({
  page,
}) => {
  const tomorrow = await setUp(page);
  await page.goto("/courses/new");
  await page
    .getByLabel("Name")
    .fill("Introduction to Computational Linguistics and Natural Language Processing Seminar");
  await page.getByRole("button", { name: "Add course" }).click();
  await expect(page).toHaveURL(/\/courses\/[0-9a-f-]{36}$/);
  for (const path of [
    "/courses?view=cards",
    `/courses?view=day&week=${tomorrow}`,
    // Last week: its classes are over, so each row carries Attended / Skipped / Rescheduled / Cancelled.
    `/courses?view=day&week=${localDate(-7)}`,
    `/courses?view=week&week=${tomorrow}`,
  ]) {
    await page.goto(path);
    await narrowScreen(page);
    await waitForContent(page);
    await expectNoLayoutBreaks(page);
  }
});

test("a class that's over has big, well-spaced buttons, and only this week has a next class", async ({ page }) => {
  await setUp(page);
  await page.goto(`/courses?view=day&week=${localDate(-7)}`);
  await narrowScreen(page);
  await waitForContent(page);
  const buttons = page
    .getByRole("group", { name: /^Attendance:/ })
    .first()
    .getByRole("button");
  await expect(buttons.first()).toBeVisible();
  const boxes = await Promise.all((await buttons.all()).map((button) => button.boundingBox()));
  expect(boxes.length).toBeGreaterThanOrEqual(2);
  for (const [i, box] of boxes.entries()) {
    expect(box, `button ${i} is on screen`).not.toBeNull();
    expect(box?.width, `button ${i} is wide enough to tap`).toBeGreaterThanOrEqual(36);
    expect(box?.height, `button ${i} is tall enough to tap`).toBeGreaterThanOrEqual(36);
    const next = boxes[i + 1];
    if (box && next) {
      const sameRow = Math.abs(box.y - next.y) < 2;
      const gap = sameRow ? next.x - (box.x + box.width) : next.y - (box.y + box.height);
      expect(gap, `buttons ${i} and ${i + 1} are apart`).toBeGreaterThanOrEqual(7.5);
    }
  }

  // A future week has classes but no "next" one: its first class isn't picked out.
  await page.goto(`/courses?view=day&week=${localDate(14)}`);
  await waitForContent(page);
  await expect(row(page, "scheduled").first()).toBeVisible();
  await expect(page.locator("main .tile-solid")).toHaveCount(0);
});

test("a course with no class times gets the empty-timetable prompt in By day, and Copy to new semester sits below the cards", async ({
  page,
}) => {
  await signUp(page);
  await page.goto("/courses/new");
  await page.getByLabel("Name").fill("Physics I");
  await page.getByRole("button", { name: "Add course" }).click();
  await expect(page).toHaveURL(/\/courses\/[0-9a-f-]{36}$/);

  await page.goto("/courses?view=day");
  await waitForContent(page);
  await expect(page.getByRole("heading", { name: "Your timetable is empty" })).toBeVisible();

  await page.goto("/courses?view=cards");
  await waitForContent(page);
  await expect(page.locator('[data-slot="course-card"]')).toHaveCount(1);
  const copyIsAfterCards = await page.evaluate(() => {
    const card = document.querySelector('[data-slot="course-card"]');
    const copy = [...document.querySelectorAll("a")].find((a) => a.textContent?.includes("Copy to new semester"));
    return Boolean(card && copy && card.compareDocumentPosition(copy) & Node.DOCUMENT_POSITION_FOLLOWING);
  });
  expect(copyIsAfterCards).toBe(true);
});

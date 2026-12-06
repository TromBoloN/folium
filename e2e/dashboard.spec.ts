import { expect, type Page, test } from "@playwright/test";
import { localDate, signUp, waitForContent, waitForHydration } from "./helpers";

const TZ = "Asia/Makassar";
/** The default order, showing only default-on widgets that have something (a task due today) to show. */
const WITH_DATA = ["Next up", "Due soon"];

/** Current local time in the default zone, shifted by some minutes, as "HH:MM". */
function localTime(offsetMinutes: number) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(Date.now() + offsetMinutes * 60_000));
}

function widget(page: Page, title: string) {
  return page.getByRole("region", { name: title });
}

async function widgetTitles(page: Page) {
  return page.locator("section[aria-labelledby^='widget-'] h2").allInnerTexts();
}

test("sign up, add a task due today, see it on the dashboard", async ({ page }) => {
  await signUp(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Good (morning|afternoon|evening)/);
  // Nothing yet: one welcome prompt, no grid of empty cards.
  await expect(page.getByRole("region", { name: "Today fills itself in" })).toBeVisible();
  expect(await widgetTitles(page)).toEqual([]);

  await page.goto("/tasks/new");
  await page.getByLabel("Title").fill("Hand in essay");
  await page.getByLabel("Date").fill(localDate(0));
  await page.getByRole("button", { name: "Add task" }).click();
  await expect(page.getByRole("heading", { name: "Hand in essay" })).toBeVisible();

  await page.goto("/");
  await expect(widget(page, "Due soon")).toContainText("Hand in essay");
  await expect(widget(page, "Due soon")).toContainText("Today");
  // Cards come with their first data point; the ones with nothing to show (or off by default) stay away.
  await expect(widget(page, "Overdue")).toHaveCount(0);
  await expect(widget(page, "Today's classes")).toHaveCount(0);
});

test("today's classes highlight what's on now and next", async ({ page }) => {
  const minutes = Number(localTime(0).slice(0, 2)) * 60 + Number(localTime(0).slice(3));
  test.skip(minutes < 60 || minutes > 21 * 60, "needs room before and after now on the same local day");

  await signUp(page);
  await page.goto("/courses/new");
  await waitForHydration(page);
  await page.getByLabel("Name").fill("Calculus");
  await page.getByRole("button", { name: "Add course" }).click();
  await expect(page).toHaveURL(/\/courses\/[0-9a-f-]{36}$/);
  const courseUrl = page.url();

  const weekday = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "long" }).format(new Date());
  for (const [start, end] of [
    [localTime(-30), localTime(30)],
    [localTime(90), localTime(150)],
  ]) {
    await page.goto(`${courseUrl}/slots/new`);
    // Weekday chips (Monday is picked by default); each chip's label carries the full day name.
    if (weekday !== "Monday") {
      await page.getByTitle("Monday").click();
      await page.getByTitle(weekday).click();
    }
    await page.getByLabel("Starts").fill(start);
    await page.getByLabel("Ends").fill(end);
    await page.getByRole("button", { name: "Add class time" }).click();
    await expect(page).toHaveURL(courseUrl);
  }

  await page.goto("/");
  const classes = widget(page, "Today's classes");
  await expect(classes.getByRole("listitem")).toHaveCount(2);
  await expect(classes.getByRole("listitem").nth(0)).toContainText("Now");
  await expect(classes.getByRole("listitem").nth(1)).toContainText("Next");
});

test("customize: hide and reorder widgets, saved across reloads", async ({ page }) => {
  await signUp(page);
  // A task due today gives Next up, At a glance, This week, Due soon and Quick add something to show.
  await page.goto("/tasks/new");
  await page.getByLabel("Title").fill("Hand in essay");
  await page.getByLabel("Date").fill(localDate(0));
  await page.getByRole("button", { name: "Add task" }).click();
  await expect(page.getByRole("heading", { name: "Hand in essay" })).toBeVisible();
  await page.goto("/");
  await waitForContent(page);
  expect(await widgetTitles(page)).toEqual(WITH_DATA);

  await page.getByRole("link", { name: "Customize" }).click();
  await expect(page.getByRole("heading", { name: "Customize your dashboard" })).toBeVisible();
  // The editor is a client component; wait until it has hydrated before clicking.
  await page.locator("form[data-ready]").waitFor();

  // Enable "Quick add" (off by default) and move it to the top with the buttons.
  await page.getByLabel("Show Quick add").check();
  for (let i = 0; i < 8; i++) await page.getByRole("button", { name: "Move Quick add up" }).click();
  await expect(page.getByRole("button", { name: "Move Quick add up" })).toBeDisabled();

  // Keyboard drag: pick up "Due soon", move it up one place, drop.
  // Wait for each screen-reader announcement, so keys aren't pressed faster than dnd-kit handles them.
  await page.getByRole("button", { name: "Reorder Due soon" }).focus();
  await page.keyboard.press("Space");
  // The live region keeps only the latest message; picking up reports the starting position.
  await expect(page.getByText("Due soon is now at position 6 of 9.")).toBeAttached();
  await page.keyboard.press("ArrowUp");
  await expect(page.getByText("Due soon is now at position 5 of 9.")).toBeAttached();
  await page.keyboard.press("Space");
  await expect(page.getByText("Due soon dropped at position 5.")).toBeAttached();
  const rows = page.locator("form ul > li");
  await expect(rows.nth(4)).toContainText("Due soon");

  await page.getByRole("button", { name: "Save layout" }).click();
  await expect(page).toHaveURL(/\/$/);
  const expected = ["Quick add", "Next up", "Due soon"];
  await expect.poll(() => widgetTitles(page)).toEqual(expected);

  await page.reload();
  await expect.poll(() => widgetTitles(page)).toEqual(expected);

  // Reset brings everything back in the default order.
  await page.getByRole("link", { name: "Customize" }).click();
  await page.getByRole("button", { name: "Reset to default" }).click();
  await page.getByRole("button", { name: "Save layout" }).click();
  await expect.poll(() => widgetTitles(page)).toEqual(WITH_DATA);
});

test("Folium's drifting leaves show with motion on, and go when the device asks for reduced motion", async ({
  page,
}) => {
  await signUp(page);
  await page.goto("/");
  await waitForHydration(page);
  // Decoration only: the whole background is hidden from assistive technology.
  await expect(page.locator('[data-slot="ambient"]')).toHaveAttribute("aria-hidden", "true");
  await expect(page.locator('[data-slot="theme-effects"] .default-leaf').first()).toBeAttached();

  // The layer follows the setting live, without a reload.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator('[data-slot="theme-effects"]')).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(page.locator('[data-slot="theme-effects"] .default-leaf').first()).toBeAttached();
});

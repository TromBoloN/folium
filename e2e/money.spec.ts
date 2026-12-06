import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { expectNoLayoutBreaks, localDate, narrowScreen, signUp, waitForContent, waitForHydration } from "./helpers";

const LIVIN = "Livin' by Mandiri";
const card = (page: import("@playwright/test").Page) =>
  page.getByRole("link", { name: new RegExp(`^${LIVIN}\\s*, Bank, balance`) });

test("adding an expense lowers that account's balance by exactly that amount", async ({ page }) => {
  await signUp(page);
  // First visit seeds the default accounts (all at Rp 0).
  await page.goto("/money");
  await waitForContent(page);
  await expect(card(page)).toHaveAccessibleName(/balance\s*Rp 0$/);

  await page.goto("/money/new");
  await waitForContent(page);
  await page.getByLabel("Amount", { exact: true }).fill("32.500");
  // Accounts are chips (radios) showing their balance.
  await page
    .getByRole("group", { name: "Account" })
    .getByRole("radio", { name: new RegExp(LIVIN) })
    .check();
  await page.getByLabel("Payee").fill("GoFood");
  await page.getByRole("button", { name: "Add transaction" }).click();

  await expect(page).toHaveURL(/\/money$/);
  await waitForContent(page);
  await expect(card(page)).toHaveAccessibleName(/balance\s*-Rp 32\.500$/);
  await expect(page.getByRole("link", { name: /GoFood/ }).first()).toBeVisible();
});

test("/money has no axe violations (WCAG 2.2 A/AA)", async ({ page }) => {
  await signUp(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/money");
  await waitForContent(page);
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
});

test("a recurring bill can be added and marked paid, and every Money tab opens", async ({ page }) => {
  await signUp(page);
  // Nothing recurring yet: no row of zeros, just the way in.
  await page.goto("/money/recurring");
  await waitForContent(page);
  await expect(page.getByRole("heading", { name: "Nothing recurring yet" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Still to pay this month" })).toHaveCount(0);
  await page.goto("/money/recurring/new?template=kos");
  await waitForContent(page);
  await page.getByLabel("Amount", { exact: true }).fill("900k");
  await page.getByLabel("Starts").fill(await page.evaluate(() => new Date().toISOString().slice(0, 10)));
  await page.getByLabel("Due day").fill(String(new Date().getDate()));
  await page.getByRole("button", { name: "Add", exact: true }).click();

  await expect(page).toHaveURL(/\/money\/recurring$/);
  await waitForContent(page);
  await expect(page.getByRole("heading", { name: "Still to pay this month" })).toBeVisible();
  await page
    .getByRole("button", { name: /Mark paid\s*:\s*Kos/ })
    .first()
    .click();
  await expect(page.getByText(/Paid: Kos/).first()).toBeVisible();

  for (const [path, heading] of [
    ["/money/budgets", /No budgets for this month|Set a budget/],
    ["/money/goals", /No goals yet|New goal/],
    ["/money/debts", /Split a bill/],
    ["/money/reports", /In and out|Nothing to report yet/],
    ["/money/import", /Import a CSV/],
    ["/money/categories", /Categories/],
  ] as const) {
    await page.goto(path);
    await waitForContent(page);
    await expect(page.getByRole("heading", { name: heading }).first()).toBeVisible();
    await expect(page.getByText("Something went wrong")).toHaveCount(0);
  }
});

test("every Money tab fits a 320px screen with larger text, and More opens without being clipped", async ({ page }) => {
  await signUp(page);
  for (const path of [
    "/money",
    "/money/transactions",
    "/money/recurring",
    "/money/budgets",
    "/money/goals",
    "/money/debts",
    "/money/reports",
  ]) {
    await page.goto(path);
    await narrowScreen(page);
    await waitForContent(page);
    await expectNoLayoutBreaks(page);
  }
  await page.goto("/money");
  await narrowScreen(page);
  await waitForContent(page);
  await waitForHydration(page);
  await page.locator('[data-slot="section-tabs"] summary').click();
  const reports = page.getByRole("link", { name: "Reports" });
  await expect(reports).toBeVisible();
  const [panel, viewport] = [await reports.boundingBox(), page.viewportSize()];
  expect((panel?.x ?? -1) >= 0 && (panel?.x ?? 0) + (panel?.width ?? 0) <= (viewport?.width ?? 0)).toBe(true);
  await expectNoLayoutBreaks(page);
  await reports.click();
  await expect(page).toHaveURL(/\/money\/reports$/);
  // Open a page behind More: the trigger names the page and the menu closes.
  await expect(page.locator('[data-slot="section-tabs"] summary')).toContainText("Reports");
  await expect(page.locator('[data-slot="section-tabs"] details')).not.toHaveAttribute("open", "");
});

test("Reset to Rp 0 zeroes the balances, Undo brings them back, and the history stays", async ({ page }) => {
  await signUp(page);
  await page.goto("/money/new");
  await waitForContent(page);
  await page.getByLabel("Amount", { exact: true }).fill("32.500");
  await page
    .getByRole("group", { name: "Account" })
    .getByRole("radio", { name: new RegExp(LIVIN) })
    .check();
  await page.getByLabel("Payee").fill("GoFood");
  await page.getByRole("button", { name: "Add transaction" }).click();
  await expect(page).toHaveURL(/\/money$/);
  await waitForContent(page);
  await waitForHydration(page);
  await expect(card(page)).toHaveAccessibleName(/balance\s*-Rp 32\.500$/);

  const reset = page.locator("summary", { hasText: "Reset to Rp 0" });
  const toast = page.getByRole("region", { name: "Notifications" });
  await reset.click();
  await page.getByRole("button", { name: "Reset 1 account" }).click();
  await expect(toast).toContainText("Reset 1 account to Rp 0");
  await expect(card(page)).toHaveAccessibleName(/balance\s*Rp 0$/);
  // Nothing is left to reset, so the control goes away.
  await expect(reset).toHaveCount(0);

  await toast.getByRole("button", { name: "Undo" }).click();
  await expect(card(page)).toHaveAccessibleName(/balance\s*-Rp 32\.500$/);
  await expect(reset).toBeVisible();

  // Reset again: the transaction itself is still in the history.
  await reset.click();
  await page.getByRole("button", { name: "Reset 1 account" }).click();
  await expect(card(page)).toHaveAccessibleName(/balance\s*Rp 0$/);
  await page.goto("/money/transactions");
  await waitForContent(page);
  await expect(page.getByRole("link", { name: /GoFood/ }).first()).toBeVisible();
});

test("wide screens show every Money tab; phones keep Goals, Debts and Reports behind More", async ({ page }) => {
  await signUp(page);
  await page.goto("/money");
  await waitForContent(page);
  const tabs = page.getByRole("navigation", { name: "Money" });
  const more = tabs.locator("summary");
  const reports = tabs.getByRole("link", { name: "Reports" });
  if (test.info().project.name === "desktop") {
    await expect(reports).toBeVisible();
    await expect(more).toBeHidden();
  } else {
    await expect(reports).toBeHidden();
    await expect(more).toBeVisible();
  }
});

test("a balance you set is pinned: an older transaction doesn't move it, and the balance sheet shows what wasn't tracked", async ({
  page,
}) => {
  await signUp(page);
  await page.goto("/money/sync");
  await waitForContent(page);
  await waitForHydration(page);
  await page.getByLabel(LIVIN, { exact: true }).fill("1.000.000");
  await page.getByRole("button", { name: "Update 1 account" }).click();
  await expect(page).toHaveURL(/\/money$/);
  await waitForContent(page);
  await expect(card(page)).toHaveAccessibleName(/balance\s*Rp 1\.000\.000$/);

  // A transaction from two months ago: the history changes, today's balance doesn't.
  await page.goto("/money/new");
  await waitForContent(page);
  await page.getByLabel("Amount", { exact: true }).fill("77.000");
  await page
    .getByRole("group", { name: "Account" })
    .getByRole("radio", { name: new RegExp(LIVIN) })
    .check();
  await page.getByLabel("Date", { exact: true }).fill(localDate(-62));
  await page.getByRole("button", { name: "Add transaction" }).click();
  await expect(page).toHaveURL(/\/money$/);
  await waitForContent(page);
  await expect(card(page)).toHaveAccessibleName(/balance\s*Rp 1\.000\.000$/);

  // The balance sheet says how much of this month's opening wasn't tracked.
  await page.goto("/money/reports");
  await waitForContent(page);
  const sheet = page.getByRole("region", { name: /balance sheet$/ });
  await expect(sheet).toContainText("Not tracked");
  await expect(sheet).toContainText("Rp 1.000.000");

  await narrowScreen(page);
  await waitForContent(page);
  await expectNoLayoutBreaks(page);
});

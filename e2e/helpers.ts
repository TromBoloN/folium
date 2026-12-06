import { expect, type Page } from "@playwright/test";

const MAILPIT = process.env.E2E_MAILPIT_URL ?? "http://127.0.0.1:54324";
export const TEST_PASSWORD = "correct-horse-1";

/** The first link in the newest email to `email` whose subject contains `subject`. Polls Mailpit. */
export async function emailLink(email: string, subject: string): Promise<string> {
  let link: string | undefined;
  await expect
    .poll(
      async () => {
        const query = encodeURIComponent(`to:${email} subject:"${subject}"`);
        const search = await (await fetch(`${MAILPIT}/api/v1/search?query=${query}`)).json();
        if (!search.messages.length) return false;
        const msg = await (await fetch(`${MAILPIT}/api/v1/message/${search.messages[0].ID}`)).json();
        link = msg.HTML.match(/href="([^"]+)"/)[1].replaceAll("&amp;", "&");
        return true;
      },
      { timeout: 15_000 },
    )
    .toBe(true);
  return link as string;
}

/** Signs up a fresh user and confirms the email through Mailpit, leaving the page signed in. */
export async function signUp(page: Page) {
  const email = `e2e-${crypto.randomUUID().slice(0, 8)}@test.local`;
  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Check your email")).toBeVisible();

  await page.goto(await emailLink(email, "Confirm"));
  await expect(page).toHaveURL(/\/$/);
  // The link points at the configured site URL, which may not be the server under test.
  await page.goto("/");
  return email;
}

/** Today's date (YYYY-MM-DD) in the default user time zone, offset by some days. */
export function localDate(offsetDays: number, timeZone = "Asia/Makassar") {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(Date.now() + offsetDays * 86_400_000),
  );
}

/**
 * Waits until no loading skeletons remain (every Suspense boundary has streamed in). A skeleton is a
 * status that either is labelled "Loading…" or holds pulsing blocks (the app's nav curtain looks for the same).
 */
export async function waitForContent(page: Page) {
  await expect(
    page.locator('main [role="status"][aria-label^="Loading"], main [role="status"]:has(.animate-pulse)'),
  ).toHaveCount(0, { timeout: 15_000 });
}

/**
 * Puts the page at the narrowest phone width with text a quarter larger (large-text settings,
 * and a stand-in for translations, which run 20-30% longer than English). Call after each `goto`:
 * the text size lives in the document.
 */
export async function narrowScreen(page: Page) {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.addStyleTag({ content: "html { font-size: 125%; }" });
}

/**
 * Fails when the screen breaks at this width: it scrolls sideways, or the text of a button,
 * link, summary, label or pill sticks out of its own box. Text cut off on purpose with an
 * ellipsis (truncate) is fine, and so is a tab bar that scrolls inside its own container.
 */
export async function expectNoLayoutBreaks(page: Page, label = page.url()) {
  const problems = await page.evaluate(() => {
    const found: string[] = [];
    const scroller = document.scrollingElement;
    if (scroller && scroller.scrollWidth > scroller.clientWidth + 1) {
      found.push(`the page scrolls sideways (${scroller.scrollWidth}px in ${scroller.clientWidth}px)`);
    }
    const targets = document.querySelectorAll<HTMLElement>("main :is(a, button, summary, label, [data-slot='pill'])");
    for (const el of targets) {
      if (el.closest(".sr-only, [aria-hidden='true']")) continue;
      const box = el.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;
      const truncates = [el, ...el.querySelectorAll<HTMLElement>("*")].some(
        (node) => getComputedStyle(node).textOverflow === "ellipsis",
      );
      if (truncates) continue;
      // The visible text only: a screen-reader-only copy (.sr-only) is clipped to 1px and may be wider than its button.
      let left = Number.POSITIVE_INFINITY;
      let right = Number.NEGATIVE_INFINITY;
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!node.nodeValue?.trim() || node.parentElement?.closest(".sr-only")) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        const rect = range.getBoundingClientRect();
        if (rect.width === 0) continue;
        left = Math.min(left, rect.left);
        right = Math.max(right, rect.right);
      }
      const over = Math.max(right - box.right, box.left - left);
      if (over > 1) {
        found.push(
          `${el.tagName.toLowerCase()} "${(el.textContent ?? "").trim().slice(0, 40)}" sticks out by ${Math.round(over)}px`,
        );
      }
    }
    return found;
  });
  expect(problems, label).toEqual([]);
}

/** Waits until the app's client code is running, so clicks use the JS paths (toasts, sheets, undo). */
export async function waitForHydration(page: Page) {
  await page.locator("html[data-hydrated]").waitFor({ state: "attached", timeout: 15_000 });
}

import type { Page } from '@playwright/test';

/**
 * FLAKY-SWEEP-2480: the page-load wait. A spec that asserted a lazy route screen with a 5 s `expect(...).toBeVisible()` right after
 * `page.goto` was measuring the cold start of the whole application (the entry chunk, the session, the settings, the screen's chunk)
 * against a budget meant for a UI reaction; on a gate runner at load 30-60 that start alone took 5-10 s and the spec failed in the full
 * run and passed alone (the gate reports of 19.11 counted ~40 such cases). The shell already says when the first load is over:
 * `sw-app[data-shell-ready]` is set once the session is known, the product settings are applied and no route screen chunk is still in
 * flight (shell/sw-app.ts updated(), shell/lazy-screens.ts pendingScreens). Waiting for it is waiting for the real condition; the
 * assertions that follow keep their short budget for what the screen itself does.
 *
 * No timeout of its own: a page load is bounded by the test's timeout (as `page.goto` is), not by an assertion budget.
 */
export async function appReady(page: Page): Promise<void> {
  await page.locator('sw-app[data-shell-ready]').waitFor({ state: 'attached', timeout: 0 });
}

/** `page.goto(url)` and the shell's first load (see `appReady`). */
export async function gotoApp(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await appReady(page);
}

/** LAYOUT-BOOT-LIMIT-2820: how long the application may take to draw anything at all. */
export const BOOT_LIMIT_MS = 60_000;

/**
 * The application has started: `<sw-app>` is drawn. For the sweeps whose own limit is many minutes: when the entry chunk did not load,
 * `<sw-app>` stayed empty, and `waitForSelector('sw-app')` waited until the limit of the whole test (30 minutes in the gate of 2.81).
 * It fails after a minute, and says what happened. It does not open the page again: a start that failed stays a failure.
 */
export async function appBoots(page: Page): Promise<void> {
  try {
    await page.waitForSelector('sw-app', { timeout: BOOT_LIMIT_MS });
  } catch (e) {
    if (!(e instanceof Error) || e.name !== 'TimeoutError') throw e;
    const there = await page.locator('sw-app').count().catch(() => 0);
    throw new Error(`the application did not start within ${BOOT_LIMIT_MS / 1000} s: <sw-app> is ${there ? 'on the page and empty' : 'not on the page'} (its code did not load?) at ${page.url()}`);
  }
}

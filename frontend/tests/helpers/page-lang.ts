import { expect, type Page } from '@playwright/test';

/**
 * LANG-LOADS-ONCE-2830: a page in English for a spec that is not about the switch of the language.
 *
 * When the language comes from the server alone, the application opens in Hebrew, reads `ui.lang` and loads a second time. `page.goto` has
 * ended by then, so the whole second load ran inside the few seconds of the first `expect`, and on a busy machine that check failed in
 * English only. Here the browser has its copy of the language from the start, as after a first visit, so there is one load and `goto` waits
 * for it. Nothing here makes a time longer.
 *
 * Not for a spec that checks the switch itself, or that the server's language arrives. A page that was made English stays so: the copy is
 * put back at each load, so do not answer Hebrew to the same page afterwards.
 */
const UI_LANG_COPY = 'sw.ui.lang'; // UI_LANG_MIRROR of src/i18n/ui-lang-boot.ts

/** This browser knows that the page is in English. For a mock that answers `me/prefs` itself. */
export async function knowsEnglish(page: Page): Promise<void> {
  await page.addInitScript((key) => {
    try {
      localStorage.setItem(key, 'en');
    } catch {
      /* about:blank has no storage */
    }
  }, UI_LANG_COPY);
}

/** The person's language is English: the browser knows it, and the server says the same. After the other routes of the spec. */
export async function english(page: Page): Promise<void> {
  await knowsEnglish(page);
  await page.route(/\/me\/prefs$/, (r) => r.fulfill({ json: { prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'] } }));
}

/** The page is in this language. Straight after `goto`, before the first check of the screen. */
export async function inLang(page: Page, lang: string): Promise<void> {
  await expect(page.locator('html')).toHaveAttribute('lang', lang);
}

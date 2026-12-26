import { expect, type Page } from '@playwright/test';

/**
 * TENANTS-NOSCROLL-WIDTH-CHECK-2750: the "nothing scrolls" evidence checks only read the vertical overflow and a sideways overflow
 * with a one pixel allowance (`<= 1`), so one element a pixel too wide went through. This reads the document's width against the
 * window's: the document must not be wider than the window by even one pixel (no sideways scroll), at whatever size and language the
 * calling spec runs. A page with a classic vertical scroll bar has a narrower client width than the window, so the comparison is
 * against `innerWidth` (what the owner calls "the window") and it is `scrollWidth <= innerWidth`, never "equal or wider".
 */
export interface DocumentWidth {
  /** `document.documentElement.scrollWidth` (the widest thing the page lays out, rounded by the browser). */
  scrollWidth: number;
  /** `document.scrollingElement.scrollWidth`, the same number on a standard page; read apart so a quirks page is caught as well. */
  scrollingWidth: number;
  /** `window.innerWidth`. */
  innerWidth: number;
}

export const documentWidth = (page: Page): Promise<DocumentWidth> =>
  page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    scrollingWidth: (document.scrollingElement ?? document.documentElement).scrollWidth,
    innerWidth: window.innerWidth,
  }));

/** The page is never wider than the window: no sideways scroll, with no pixel of allowance. */
export async function expectNoSidewaysScroll(page: Page, where = 'the page'): Promise<void> {
  const w = await documentWidth(page);
  expect(w.scrollWidth, `${where}: the document is not wider than the window (no sideways scroll)`).toBeLessThanOrEqual(w.innerWidth);
  expect(w.scrollingWidth, `${where}: the scrolling element is not wider than the window`).toBeLessThanOrEqual(w.innerWidth);
}

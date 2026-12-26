import { appendFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

// METERS-WIDTH-2820: the helper of NO-SIDE-SCROLL-PROOF-2830 as it is, under a name of its own, for unit-meters-width-pages-2820.spec.ts alone: no-sideways-scroll.ts
// would make other tests stricter, which did not run with it. 2.83 makes the two one and removes this file.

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

/** One area of the page and by how many pixels its content is wider than it. */
export interface SidewaysArea {
  area: string;
  over: number;
}

/**
 * NO-SIDE-SCROLL-PROOF-2830: in the shell the document never gets wider, whatever a screen does: `<main>` scrolls (shell/sw-app.ts, `overflow: auto`), so
 * content that is too wide widens `<main>`. The home interface and the wall are fixed frames that cut what is too wide. This measures the document and
 * whichever of these the page has, and the boxes between `<main>` and the screen that scroll or cut by themselves. A page with no shell (the residents'
 * app, the public report page) has the document alone. The shell stands before its screen does: the measure waits for the screen for up to five seconds,
 * and a shell with nothing to measure is an error and not a pass.
 * Not seen here: an area inside the screen that scrolls by itself, such as a table or a dialog (`innerSideways`).
 */
export async function sidewaysAreas(page: Page): Promise<SidewaysArea[]> {
  for (const end = Date.now() + 5000; ; await page.waitForTimeout(100)) {
    const all = await measure(page);
    if (all) return all;
    if (Date.now() > end) throw new Error('no-sideways-scroll: the shell is there, and none of the areas that hold a screen');
  }
}

/** null: the shell is there and its screen is not, yet. */
const measure = (page: Page): Promise<SidewaysArea[] | null> =>
  page.evaluate(() => {
    const out: SidewaysArea[] = [];
    const add = (area: string, el: Element | null | undefined): void => {
      if (el && el.clientWidth) out.push({ area, over: el.scrollWidth - el.clientWidth });
    };
    add('document', document.documentElement);
    const app = document.querySelector('sw-app');
    if (!app) return out;
    const root = app.shadowRoot;
    const main = root?.querySelector('main');
    const home = root?.querySelector('sw-home')?.shadowRoot;
    add('main', main);
    let box: Element | null | undefined = main?.querySelector(':scope > .screen');
    for (; box; box = box.lastElementChild) if (getComputedStyle(box).overflowX !== 'visible') add(`main ${box.localName}`, box);
    add('home frame', home?.querySelector('.hs'));
    add('home main', home?.querySelector('#main'));
    add('wall', root?.querySelector('sw-wall'));
    return out.length > 1 ? out : null;
  });

/** SW_SIDEWAYS=<folder>: what is too wide is written there with a picture, and only the document is judged, as before. For making a list, not for a gate. */
const REPORT = process.env.SW_SIDEWAYS ?? '';
export async function reportSideways(page: Page, wide: readonly SidewaysArea[], name = test.info().title): Promise<void> {
  const file = `${name} ${test.info().project.name}`.replace(/[^\w\u0590-\u05ff-]+/g, '_').slice(0, 120);
  mkdirSync(REPORT || test.info().outputDir, { recursive: true });
  await page.screenshot({ path: path.join(REPORT || test.info().outputDir, `${file}.png`) });
  const row = { spec: path.basename(test.info().file), test: name, project: test.info().project.name, at: page.url().replace(/^[^#]*/, ''), width: page.viewportSize()?.width, wide, picture: `${file}.png` };
  appendFileSync(path.join(REPORT || test.info().outputDir, 'sideways.jsonl'), `${JSON.stringify(row)}\n`);
}

/** By how many pixels the widest of these areas is too wide; 0 when nothing is. A test that fails names the area in its annotations. */
export async function sidewaysOver(page: Page): Promise<number> {
  const all = await sidewaysAreas(page);
  const wide = all.filter((a) => a.over > 0);
  if (!wide.length) return 0;
  test.info().annotations.push({ type: 'sideways', description: `${page.url().replace(/^[^#]*/, '')} ${wide.map((a) => `${a.area} +${a.over}`).join(', ')}` });
  if (REPORT) await reportSideways(page, wide);
  return Math.max(0, ...(REPORT ? all.slice(0, 1) : wide).map((a) => a.over));
}

/** The page is never wider than the window, and no screen is wider than its place in the shell: no sideways scroll, with no pixel of allowance. */
export async function expectNoSidewaysScroll(page: Page, where = 'the page'): Promise<void> {
  const w = await documentWidth(page);
  expect(w.scrollWidth, `${where}: the document is not wider than the window (no sideways scroll)`).toBeLessThanOrEqual(w.innerWidth);
  expect(w.scrollingWidth, `${where}: the scrolling element is not wider than the window`).toBeLessThanOrEqual(w.innerWidth);
  expect(await sidewaysOver(page), `${where}: no screen is wider than its place in the shell`).toBe(0);
}

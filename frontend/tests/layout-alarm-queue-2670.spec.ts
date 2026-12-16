import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installQueue, longQueue, type StatsOpts } from './alarm-stats-mocks';
import { phoneSkipDesktopShot } from './helpers/phone-skip-shots';

// ALARM-STATS-2670 stage 2: the queue on the incidents page (the REAL build, fake server) - what needs somebody first, how long it waits and
// who handles it; nothing scrolls at any size, in Hebrew and in English; with the procedure off the page is the list it was.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/layout-alarm-queue-2670.spec.ts --project=desktop
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/evidence/alarm-stats-2670');
const LIST = '/investigate/incidents';
const SIZES = [{ w: 1440, h: 900 }, { w: 1366, h: 768 }, { w: 1280, h: 720 }, { w: 1024, h: 768 }, { w: 768, h: 1024 }, { w: 390, h: 844 }, { w: 375, h: 667 }];
const scr = (page: Page) => page.locator('sw-app investigate-incidents');

async function open(page: Page, w: number, h: number, o: StatsOpts = {}, scheme = 'light', query = '') {
  await page.setViewportSize({ width: w, height: h });
  const calls = await installQueue(page, o);
  await page.goto(`/?design=a&skin=classic&scheme=${scheme}${query}#${LIST}`);
  await expect(scr(page).locator('[data-incidents-list]')).toBeVisible();
  return calls;
}

/** The shell's main and the document hold everything; the panel's content ends inside the panel; a page holds the rows that fit. */
async function fits(page: Page, label: string) {
  const measure = () => page.evaluate(() => {
    const app = document.querySelector('sw-app')!.shadowRoot!;
    const main = app.querySelector('main')!;
    const panel = app.querySelector('investigate-incidents')!.shadowRoot!.querySelector<HTMLElement>('.listwrap')!;
    const box = panel.getBoundingClientRect();
    const view = main.getBoundingClientRect();
    // a page the measure made shorter than the first guess holds every row that fits: the room left between the list and the pager is less
    // than one more row (with no cut the guess is the page)
    const host = panel.querySelector<HTMLElement>('incident-queue');
    const queue = host?.shadowRoot;
    const cut = Number((host ?? panel).dataset.fitCut ?? 0);
    const pager = queue ? queue.querySelector<HTMLElement>('sw-pager') : panel.querySelector<HTMLElement>(':scope > sw-pager');
    const list = [...(queue ? queue.querySelectorAll<HTMLElement>('.cards, sw-table') : panel.querySelectorAll<HTMLElement>(':scope > .cards, :scope > sw-table'))]
      .find((e) => e.getClientRects().length > 0);
    const rows = !list ? [] : list.matches('.cards') ? ([...list.children] as HTMLElement[]) : [...(list.shadowRoot?.querySelectorAll<HTMLElement>('tbody tr') ?? [])];
    const roomLeft = cut > 0 && pager && list && rows.length ? pager.getBoundingClientRect().top - list.getBoundingClientRect().bottom - Math.max(...rows.map((r) => r.offsetHeight)) : 0;
    return { roomLeft, v: main.scrollHeight - main.clientHeight, side: main.scrollWidth - main.clientWidth, over: panel.scrollHeight - panel.clientHeight, oside: panel.scrollWidth - panel.clientWidth, below: box.bottom - view.bottom,
      doc: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  // the measured page settles within a few frames (rows taken away, or given back)
  await expect.poll(async () => { const m = await measure(); return Math.max(m.roomLeft, m.over); }, { message: `${label}: the page settles` }).toBeLessThanOrEqual(1);
  const m = await measure();
  for (const [k, v] of Object.entries(m)) expect(v, `${label}: ${k}`).toBeLessThanOrEqual(1);
}

test('the queue comes first: urgency, waiting, the handler; a row opens the incident', async ({ page }) => {
  await open(page, 1366, 768);
  const s = scr(page);
  await expect(s.locator('[data-incidents-view] [data-view="queue"]')).toHaveAttribute('aria-pressed', 'true');
  const rows = s.locator('[data-queue-row]');
  await expect(rows).toHaveCount(6);
  expect(await rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-queue-row')))).toEqual(['i1', 'q2', 'q3', 'q4', 'q5', 'q6']);
  await expect(rows.nth(0)).toContainText('אש');
  await expect(rows.nth(0)).toContainText('ממתין לתגובה');
  await expect(rows.nth(0)).toContainText('אין מטפל');
  await expect(rows.nth(1)).toContainText('ראו, אין מטפל');
  await expect(rows.nth(2)).toContainText('מיכל · לא זמין');
  await expect(rows.nth(3)).toContainText('בטיפול');
  await expect(rows.nth(3)).toContainText('דנה (אני)');
  await expect(rows.nth(5)).toContainText('25:00:'); // a wait of a day and an hour
  await expect(s.locator('[data-incidents-list]')).toHaveAttribute('subheading', '6 אירועים פתוחים · 4 בלי מטפל · 3 ממתינים לתגובה');
  await rows.nth(0).click();
  await expect(s.locator('[data-incident="i1"]')).toBeVisible();
});

test('the closed incidents are one press away, by pages', async ({ page }) => {
  await open(page, 1366, 768);
  const s = scr(page);
  await s.locator('[data-incidents-view] [data-view="closed"]').click();
  await expect(s.locator('[data-incidents-table] [data-incident-row]')).toHaveCount(8);
  await expect(s.locator('[data-queue-row]')).toHaveCount(0);
  await s.locator('sw-pager button').last().click();
  await expect(s.locator('[data-incident-row="c9"]')).toBeVisible();
  await fits(page, 'closed');
});

test('a phone loses no closed incident between two pages', async ({ page }) => {
  await open(page, 390, 844, { closed: 11 });
  const s = scr(page);
  await s.locator('[data-incidents-view] [data-view="closed"]').click();
  await expect(s.locator('[data-incident-card]').first()).toBeVisible();
  const seen = await s.locator('[data-incident-card]').evaluateAll((e) => e.map((x) => x.getAttribute('data-incident-card')));
  await s.locator('sw-pager button').last().click();
  await expect(s.locator('[data-incident-card="c11"]')).toBeVisible();
  seen.push(...await s.locator('[data-incident-card]').evaluateAll((e) => e.map((x) => x.getAttribute('data-incident-card'))));
  expect(seen).toEqual(Array.from({ length: 11 }, (_, i) => `c${i + 1}`));
});

test('nothing open: the closed ones are shown, the queue says so', async ({ page }) => {
  await open(page, 1366, 768, { rows: [] });
  const s = scr(page);
  await expect(s.locator('[data-incidents-view] [data-view="closed"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(s.locator('[data-incidents-table] [data-incident-row]').first()).toBeVisible();
  await s.locator('[data-incidents-view] [data-view="queue"]').click();
  await expect(s.locator('[data-queue-empty]')).toBeVisible();
  await fits(page, 'empty queue');
});

test('more open incidents than the queue lists: the counts are of all of them, the note says what is listed (review M1)', async ({ page }) => {
  await open(page, 1366, 768, { queueOpen: 520 });
  const s = scr(page);
  await expect(s.locator('[data-incidents-list]')).toHaveAttribute('subheading', '520 אירועים פתוחים · 518 בלי מטפל · 517 ממתינים לתגובה');
  await expect(s.locator('[data-incidents-note]')).toHaveText('מוצגים 6 הראשונים בתור');
  await expect(s.locator('[data-incidents-view] [data-view="queue"] .n')).toHaveText('520'); // the tab counts them all too
});

test('the closed view says when it holds only the latest ones, and the list asks for them by number (review L6)', async ({ page }) => {
  const calls = await open(page, 1366, 768, { closed: 50 });
  expect(calls.at(-1)).toContain('limit=50');
  const s = scr(page);
  await s.locator('[data-incidents-view] [data-view="closed"]').click();
  await expect(s.locator('[data-incidents-note]')).toHaveText('מוצגים 50 האחרונים · נשמרים 365 ימים');
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await page.goto('about:blank');
  await open(page, 1366, 768, { closed: 23 });
  await s.locator('[data-incidents-view] [data-view="closed"]').click();
  await expect(s.locator('[data-incidents-note]')).toHaveText('נשמרים 365 ימים');
});

/** The list on screen (the queue's, or the closed incidents'), and what scrolls: the page must not, the list may. */
const scrolls = (page: Page) => page.evaluate(() => {
  const app = document.querySelector('sw-app')!.shadowRoot!;
  const main = app.querySelector('main')!;
  const scr = app.querySelector('investigate-incidents')!.shadowRoot!;
  const q = scr.querySelector('incident-queue')?.shadowRoot;
  const list = [...(q ? q.querySelectorAll<HTMLElement>('sw-table, .cards') : scr.querySelectorAll<HTMLElement>('.listwrap sw-table[data-incidents-table], .listwrap .cards'))].find((e) => e.getClientRects().length > 0);
  return { page: main.scrollHeight - main.clientHeight, side: main.scrollWidth - main.clientWidth, doc: document.documentElement.scrollHeight - document.documentElement.clientHeight,
    inner: list ? list.scrollHeight - list.clientHeight : 0, overflowY: list ? getComputedStyle(list).overflowY : '' };
});

for (const { w, h } of [{ w: 1366, h: 768 }, { w: 390, h: 844 }]) {
  test(`long lists set to scroll at ${w}x${h}: every incident, the list scrolls inside its panel, the page does not`, async ({ page }) => {
    await open(page, w, h, { rows: longQueue('he', 40), closed: 50 }, 'light', '&long_lists=scroll');
    const s = scr(page);
    await expect(s.locator(w < 768 ? '[data-queue-card]' : '[data-queue-row]')).toHaveCount(40);
    await expect(s.locator('incident-queue sw-pager')).toHaveCount(0);
    let m = await scrolls(page);
    expect(Math.max(m.page, m.side, m.doc), `queue: the page does not scroll ${JSON.stringify(m)}`).toBeLessThanOrEqual(1);
    expect(m.overflowY).toBe('auto');
    expect(m.inner, 'queue: the list scrolls inside its panel').toBeGreaterThan(8);
    await s.locator('[data-incidents-view] [data-view="closed"]').click();
    await expect(s.locator(w < 768 ? '[data-incident-card]' : '[data-incidents-table] [data-incident-row]')).toHaveCount(50);
    await expect(s.locator('.listwrap > sw-pager')).toHaveCount(0);
    m = await scrolls(page);
    expect(Math.max(m.page, m.side, m.doc), `closed: the page does not scroll ${JSON.stringify(m)}`).toBeLessThanOrEqual(1);
    expect(m.overflowY).toBe('auto');
    expect(m.inner, 'closed: the list scrolls inside its panel').toBeGreaterThan(8);
  });
}

test('with the procedure off the page is the list it was', async ({ page }) => {
  await open(page, 1366, 768, { proceduresOn: false });
  const s = scr(page);
  await expect(s.locator('[data-incidents-view]')).toHaveCount(0);
  await expect(s.locator('[data-queue-row]')).toHaveCount(0);
  await expect(s.locator('[data-incidents-table] [data-incident-row]')).toHaveCount(8);
  await expect(s.locator('[data-incidents-list]')).toHaveAttribute('subheading', '6 אירועים פעילים');
});

for (const lang of ['he', 'en'] as const) {
  for (const { w, h } of SIZES) {
    test(`fits ${w}x${h} ${lang}: the queue, the longest names, the closed ones`, async ({ page }) => {
      fs.mkdirSync(OUT, { recursive: true });
      await open(page, w, h, { lang }, w === 1440 ? 'dark' : 'light');
      const s = scr(page);
      await expect(s.locator(w < 768 ? '[data-queue-card]' : '[data-queue-row]').first()).toBeVisible();
      await page.waitForTimeout(300);
      await fits(page, 'queue');
      if (!phoneSkipDesktopShot(page)) await page.screenshot({ path: path.join(OUT, `queue-${lang}-${w}x${h}.png`) });
      await s.locator('[data-incidents-view] [data-view="closed"]').click();
      await page.waitForTimeout(200);
      await fits(page, 'closed');
      await page.unrouteAll({ behavior: 'ignoreErrors' });
      await page.goto('about:blank');
      await open(page, w, h, { lang, rows: longQueue(lang), closed: 50 });
      await expect(s.locator(w < 768 ? '[data-queue-card]' : '[data-queue-row]').first()).toBeVisible();
      await page.waitForTimeout(300);
      await fits(page, 'the longest names');
      if (w === 390 || w === 1024) await page.screenshot({ path: path.join(OUT, `queue-worst-${lang}-${w}x${h}.png`) });
    });
  }
}

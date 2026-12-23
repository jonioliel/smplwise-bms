import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installStats } from './alarm-stats-mocks';
import { gotoApp } from './helpers/app-ready';
import { phoneSkipDesktopShot } from './helpers/phone-skip-shots';

// ALARM-STATS-2670 stage 3: the statistics view of the incidents page (the REAL build, fake server) - which detector to look at, what was
// measured and what was not, operators only when the server sent them; nothing scrolls at any size, in Hebrew and in English.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/layout-alarm-stats-2670.spec.ts --project=desktop
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/evidence/alarm-stats-2670');
const SIZES = [{ w: 1440, h: 900 }, { w: 1366, h: 768 }, { w: 1280, h: 720 }, { w: 1024, h: 768 }, { w: 768, h: 1024 }, { w: 390, h: 844 }, { w: 375, h: 667 }];
const view = (page: Page) => page.locator('sw-app investigate-incidents incident-stats');

async function open(page: Page, w: number, h: number, o: Parameters<typeof installStats>[1] = {}, scheme = 'light', query = '') {
  await page.setViewportSize({ width: w, height: h });
  await page.clock.setFixedTime(new Date('2027-01-18T10:00:00Z')); // the fake answer's day: the 30 days it holds end today
  const asked = await installStats(page, o);
  // FLAKY-LOAD-2790: the whole application starts here, twice in a test; the 5 s below are for what the statistics themselves do
  await gotoApp(page, `/?design=a&skin=classic&scheme=${scheme}${query}#/investigate/incidents?view=stats`);
  await expect(view(page).locator('[data-stats-advice]')).toBeVisible();
  return asked;
}

async function fits(page: Page, label: string) {
  await page.waitForTimeout(150);
  const measure = () => page.evaluate(() => {
    const app = document.querySelector('sw-app')!.shadowRoot!;
    const main = app.querySelector('main')!;
    const scr = app.querySelector('investigate-incidents')!.shadowRoot!;
    const panel = scr.querySelector<HTMLElement>('.listwrap')!;
    const stats = scr.querySelector('incident-stats')!;
    const body = stats.shadowRoot!.querySelector<HTMLElement>('.body')!;
    const tail = stats.shadowRoot!.querySelector<HTMLElement>('.tail')!.getBoundingClientRect();
    const table = stats.shadowRoot!.querySelector<HTMLElement>('sw-table');
    // a page the measure made shorter than the first guess holds every row that fits: the room left under the table is less than one more
    // row (with no cut the guess is the page; the guess never asks for more rows than a screen of its height holds)
    const rowH = Math.max(0, ...[...(table?.shadowRoot?.querySelectorAll<HTMLElement>('tbody tr') ?? [])].map((r) => r.offsetHeight));
    const room = table ? tail.top - table.getBoundingClientRect().bottom - (parseFloat(getComputedStyle(body).rowGap) || 0) : 0;
    const roomLeft = table && Number(body.dataset.fitCut ?? 0) > 0 ? room - rowH : 0;
    return { roomLeft, v: main.scrollHeight - main.clientHeight, side: main.scrollWidth - main.clientWidth, panel: panel.scrollHeight - panel.clientHeight, pside: panel.scrollWidth - panel.clientWidth, body: body.scrollHeight - body.clientHeight,
      tail: tail.bottom - panel.getBoundingClientRect().bottom, tableOverFoot: table ? table.getBoundingClientRect().bottom - tail.top : 0, tableSide: table ? table.scrollWidth - table.clientWidth : 0 };
  });
  // the measured page settles within a few frames (rows taken away, or given back)
  await expect.poll(async () => { const m = await measure(); return Math.max(m.roomLeft, m.body); }, { message: `${label}: the page settles` }).toBeLessThanOrEqual(1);
  const m = await measure();
  for (const [k, v] of Object.entries(m)) expect(v, `${label}: ${k}`).toBeLessThanOrEqual(1);
}

test('the detector to look at is the first thing the page says', async ({ page }) => {
  await open(page, 1366, 768);
  const v = view(page);
  await expect(v.locator('[data-stats-advice="look"]')).toContainText('כדאי לבדוק: גלאי שער כניסה (7 אזעקות שווא מתוך 8)');
  await expect(v.locator('[data-stats-advice="look"]')).toContainText('גלאי גג (3 תקלות מתוך 3)');
  const rows = v.locator('[data-stats-row]');
  await expect(rows).toHaveCount(5);
  await expect(rows.nth(0)).toContainText('לבדוק');
  await expect(rows.nth(0)).toContainText('88%');
  await expect(rows.nth(4)).toContainText('הגלאי לא נרשם');
  await expect(v.locator('[data-stats-fig="seen"]')).toContainText('0:01:12');
  await expect(v.locator('[data-stats-fig="seen"]')).toContainText('1 בלי תגובה');
  await expect(v.locator('[data-stats-since]')).toHaveText('נתונים מ־02.11.2026');
});

test('false alarms and faults of one detector are said together, as the rule counts them (review L5)', async ({ page }) => {
  await open(page, 1366, 768, { mixed: true });
  await expect(view(page).locator('[data-stats-advice="look"]')).toContainText('גלאי מחסן (3 אזעקות שווא או תקלות מתוך 5)');
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await page.goto('about:blank');
  await open(page, 1366, 768, { mixed: true, lang: 'en' });
  await expect(view(page).locator('[data-stats-advice="look"]')).toContainText('Storage sensor (3 false alarms or faults of 5)');
});

test('a refused place and a request to wait: the choices go back to the question in force, the answer stays (review L7, L2)', async ({ page }) => {
  await open(page, 1366, 768, { refuse: (q) => (q.get('area') === 'floor:fr' ? 'המקום לא נמצא.' : null), wait: (q) => (q.get('from') === '2026-10-21' ? 'נשאלו הרבה דוחות ארוכים בזמן קצר.' : null) });
  const v = view(page);
  const area = v.locator('[data-stats-area]');
  await area.selectOption('floor:f0');
  await expect(area).toHaveValue('floor:f0');
  await area.selectOption('floor:fr');
  await expect(v.locator('[data-stats-note]')).toContainText('המקום לא נמצא');
  await expect(area).toHaveValue('floor:f0');
  await v.locator('[data-stats-preset="90"]').click();
  await expect(v.locator('[data-stats-note]')).toContainText('נשאלו הרבה דוחות');
  await expect(v.locator('[data-stats-advice="look"]')).toBeVisible();
  await expect(v.locator('[data-stats-preset="30"]')).toHaveAttribute('aria-checked', 'true');
});

for (const { w, h } of [{ w: 1366, h: 768 }, { w: 390, h: 844 }]) {
  test(`long lists set to scroll at ${w}x${h}: every row, the table scrolls inside, the page does not`, async ({ page }) => {
    await open(page, w, h, { worst: true }, 'light', '&long_lists=scroll');
    const v = view(page);
    await expect(v.locator('[data-stats-row]')).toHaveCount(34);
    await expect(v.locator('sw-pager')).toHaveCount(0);
    const m = await page.evaluate(() => {
      const app = document.querySelector('sw-app')!.shadowRoot!;
      const main = app.querySelector('main')!;
      const table = app.querySelector('investigate-incidents')!.shadowRoot!.querySelector('incident-stats')!.shadowRoot!.querySelector<HTMLElement>('sw-table')!;
      return { page: main.scrollHeight - main.clientHeight, side: main.scrollWidth - main.clientWidth, inner: table.scrollHeight - table.clientHeight, overflowY: getComputedStyle(table).overflowY };
    });
    expect(Math.max(m.page, m.side), `the page does not scroll ${JSON.stringify(m)}`).toBeLessThanOrEqual(1);
    expect(m.overflowY).toBe('auto');
    expect(m.inner, 'the table scrolls inside its panel').toBeGreaterThan(8);
  });
}

test('days nobody measured say so, and the foot says what makes the numbers partial', async ({ page }) => {
  await open(page, 1366, 768, { partial: true });
  const v = view(page);
  await v.locator('[data-stats-tab="time"]').click();
  const rows = v.locator('[data-stats-row]');
  await expect(rows.nth(0)).toHaveAttribute('data-measured', 'none');
  await expect(rows.nth(0).locator('td:not(:first-child)')).toHaveText(['לא נמדד', '–', '–', '–', '–']);
  await expect(rows.nth(2)).toContainText('(חלקי)');
  await expect(v.locator('[data-stats-warn]')).toHaveText(['המודול היה כבוי בחלק מהתקופה', 'אזעקה לא פותחת אירוע לבד, לכן נספרים רק אירועים שאנשים פתחו']);
});

test('nothing measured: no number at all', async ({ page }) => {
  await open(page, 1366, 768, { none: true });
  const v = view(page);
  await expect(v.locator('[data-stats-advice="nothing"]')).toBeVisible();
  for (const fig of ['incidents', 'false', 'seen', 'close', 'unclassified']) await expect(v.locator(`[data-stats-fig="${fig}"] b`)).toHaveText('אין נתונים');
  await expect(v.locator('[data-stats-empty]')).toBeVisible();
  await expect(v.locator('[data-stats-since]')).toHaveText('עוד לא נרשמו אירועים');
});

test('operators only when the server sent them', async ({ page }) => {
  await open(page, 1366, 768, { people: false });
  await expect(view(page).locator('[data-stats-tab]')).toHaveCount(3);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await page.goto('about:blank');
  await open(page, 1366, 768);
  await view(page).locator('[data-stats-tab="people"]').click();
  await expect(view(page).locator('[data-stats-row="u1"]')).toContainText('דנה כהן');
  await expect(view(page).locator('[data-stats-row="u1"]')).toContainText('0:00:55');
  await expect(view(page).locator('[data-stats-foot]')).toContainText('הצפייה נרשמת ביומן');
});

test('the question: a preset, a place, a range with its two days, a refusal keeps the answer', async ({ page }) => {
  const asked = await open(page, 1366, 768, { refuse: (q) => (q.get('from') === '2026-10-21' ? 'בתקופה הזו יש יותר מדי אירועים לדוח אחד.' : null) });
  const v = view(page);
  expect(asked).toEqual(['']);
  await v.locator('[data-stats-preset="7"]').click();
  await expect.poll(() => asked.at(-1)).toBe('from=2027-01-12&to=2027-01-18');
  await v.locator('[data-stats-area]').selectOption('floor:f0');
  await expect.poll(() => asked.at(-1)).toBe('from=2027-01-12&to=2027-01-18&area=floor%3Af0');
  await v.locator('[data-stats-preset="90"]').click();
  await expect(v.locator('[data-stats-note]')).toContainText('יותר מדי אירועים');
  await expect(v.locator('[data-stats-preset="7"]')).toHaveAttribute('aria-checked', 'true');
  await v.locator('[data-stats-preset="custom"]').click();
  await v.locator('[data-stats-day="from"]').fill('2027-01-20');
  await v.locator('[data-stats-day="from"]').blur();
  await expect(v.locator('[data-stats-note]')).toContainText('תאריך ההתחלה מאוחר');
  const n = asked.length;
  await v.locator('[data-stats-day="from"]').fill('2027-01-02');
  await v.locator('[data-stats-day="from"]').blur();
  await expect.poll(() => asked.at(-1)).toBe('from=2027-01-02&to=2027-01-18&area=floor%3Af0');
  expect(asked.length).toBe(n + 1);
});

for (const lang of ['he', 'en'] as const) {
  for (const { w, h } of SIZES) {
    test(`fits ${w}x${h} ${lang}: every table, a range, the longest names`, async ({ page }) => {
      fs.mkdirSync(OUT, { recursive: true });
      await open(page, w, h, { lang }, w === 1440 ? 'dark' : 'light');
      await fits(page, 'detectors');
      const shot = async (name: string) => { if (!phoneSkipDesktopShot(page)) await page.screenshot({ path: path.join(OUT, `${name}-${lang}-${w}x${h}.png`) }); };
      await shot('stats');
      for (const tab of ['areas', 'time', 'people']) {
        await view(page).locator(`[data-stats-tab="${tab}"]`).click();
        await fits(page, tab);
        if (w === 1366 || w === 390) await shot(`stats-${tab}`);
      }
      await page.unrouteAll({ behavior: 'ignoreErrors' });
      await page.goto('about:blank');
      await open(page, w, h, { lang, worst: true, partial: true });
      await fits(page, 'the longest names');
      if (w === 390 || w === 1024) await shot('stats-worst');
      if (w < 768) await view(page).locator('[data-stats-period]').selectOption('custom');
      else await view(page).locator('[data-stats-preset="custom"]').click();
      await expect(view(page).locator('[data-stats-day]')).toHaveCount(2);
      await fits(page, 'a range');
    });
  }
}

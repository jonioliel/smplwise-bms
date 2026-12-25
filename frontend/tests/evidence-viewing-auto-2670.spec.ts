import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { url } from './generator-mocks';
import { settle } from './helpers/settle';
import { installViewing as install, viewingBase as base, viewingRunning as running } from './shift-auto-2670-mocks';

// SHIFT-AUTO-2670 (second part) evidence: the camera viewing report inside the monthly delivery card of הגדרות › תשתיות › תובנות ודוחות, in the REAL
// build against the wire contract of routers/insights.py. Fake data only: nothing is ever sent. Every project (desktop 1440x900, tablet
// 1024x768, phone 390x844): the card has no scroll of its own and nothing is wider than the page.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-viewing-auto-2670.spec.ts --workers=2
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/evidence/SHIFT-AUTO-2670');
const CARD = '[data-delivery]';
async function open(page: Page) {
  await page.goto(url('/system/infra/insights'));
  await expect(page.locator(CARD)).toBeVisible();
  await settle(page);
}

/** Nothing in the card scrolls by itself and nothing is wider than the window. */
async function fits(page: Page) {
  const bad = await page.locator(CARD).evaluate((card) => {
    const out: string[] = [];
    const walk = (el: Element) => {
      const s = getComputedStyle(el);
      if (/(auto|scroll)/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 1) out.push(`y ${el.tagName}.${el.className}`);
      if (/(auto|scroll)/.test(s.overflowX) && el.scrollWidth > el.clientWidth + 1) out.push(`x ${el.tagName}.${el.className}`);
      for (const c of [...el.children, ...(el.shadowRoot?.children ?? [])]) walk(c);
    };
    walk(card);
    const r = card.getBoundingClientRect();
    if (r.left < -1 || r.right > innerWidth + 1) out.push('card outside the window');
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push('page wider than the window');
    return out;
  });
  expect(bad).toEqual([]);
}

/** The part is a section of the card, not a page: its heading starts where the card's own sub-headings start (the delivery log's), and it
 * adds no page margin below itself. */
async function aligned(page: Page) {
  const m = await page.locator(CARD).evaluate((card) => {
    const part = card.querySelector('viewing-delivery') ?? card.shadowRoot?.querySelector('viewing-delivery');
    const own = part?.shadowRoot?.querySelector('h3');
    const subs = [...card.querySelectorAll('.ch-h.sub h3')].filter((h) => !part?.contains(h));
    const log = subs[subs.length - 1];
    if (!own || !log || !part) return { found: false, start: 999, bottom: 999 };
    const rtl = getComputedStyle(card).direction === 'rtl';
    const edge = (el: Element) => (rtl ? el.getBoundingClientRect().right : el.getBoundingClientRect().left);
    const s = getComputedStyle(part);
    return { found: true, start: Math.round(Math.abs(edge(own) - edge(log))), bottom: parseFloat(s.paddingBottom) + parseFloat(s.paddingTop) };
  });
  expect(m, JSON.stringify(m)).toEqual({ found: true, start: 0, bottom: 0 });
}

/** The card is taller than the window and the page scrolls inside the app shell: the window grows to hold it, for the picture only. */
async function shot(page: Page, name: string) {
  fs.mkdirSync(OUT, { recursive: true });
  const size = page.viewportSize()!;
  const part = page.locator('viewing-delivery');
  const box = await page.locator(CARD).boundingBox();
  await page.setViewportSize({ width: size.width, height: Math.max(size.height, Math.ceil((box?.height ?? 0) + 300)) });
  await part.scrollIntoViewIfNeeded();
  await settle(page);
  await page.locator(CARD).screenshot({ path: path.join(OUT, `${name}.png`) });
  await page.setViewportSize(size);
}

test('off by default: the part says what it sends and what is missing, and its switch is locked', async ({ page }, info) => {
  await install(page);
  await open(page);
  await expect(page.locator('[data-viewing-state]')).toHaveText('כבויה');
  await expect(page.locator('[data-viewing-switch]')).toHaveAttribute('disabled', '');
  await expect(page.locator('[data-viewing-problems]')).toContainText('לבחור נמען אחד לפחות');
  await expect(page.locator('[data-viewing-what]')).toContainText('בהודעה נפרדת');
  await expect(page.locator('[data-viewing-user="avi"]')).toHaveAttribute('disabled', '');
  await expect(page.locator('[data-viewing-ineligible]')).toContainText('5');
  await fits(page);
  await shot(page, `viewing-off-${info.project.name}`);
});

test('whoever may not open the report sees nothing of it', async ({ page }) => {
  await install(page, { view: { ...base(), viewing: null } });
  await open(page);
  await expect(page.locator('viewing-delivery')).toHaveCount(0);
  await expect(page.locator(CARD)).not.toContainText('דוח צפייה');
});

test('people are picked and saved, then it is switched on and off at once', async ({ page }) => {
  const calls = await install(page);
  await open(page);
  await page.locator('[data-viewing-user="dana"]').click();
  await page.locator('[data-viewing-user="yossi"]').click();
  await expect(page.locator('[data-viewing-switch]')).toHaveAttribute('disabled', '');
  await page.locator('[data-delivery-save]').click();
  await expect(page.locator('[data-viewing-problems]')).toHaveCount(0);
  await page.locator('[data-viewing-switch]').click();
  await expect(page.locator('[data-viewing-state]')).toHaveText('פעילה');
  await expect(page.locator('[data-delivery-note]')).toContainText('שליחת דוח הצפייה הופעלה');
  await expect(page.locator('[data-viewing-next]')).toBeVisible();
  await page.locator('[data-viewing-switch]').click();
  await expect(page.locator('[data-viewing-state]')).toHaveText('כבויה');
  expect(calls.map((c) => c.body)).toEqual([
    { changes: { viewing_users: ['dana', 'yossi'] }, was: { viewing_users: [] } }, { changes: { viewing: true }, was: { viewing: false } }, { changes: { viewing: false }, was: { viewing: true } }]);
});

test('the test goes to me alone and its result stays', async ({ page }) => {
  const calls = await install(page);
  await open(page);
  await page.locator('[data-viewing-test-send]').click();
  await expect(page.locator('[data-viewing-test-result="sent"]')).toContainText('d***@example.com');
  expect(calls).toEqual([{ method: 'POST', path: 'reports/building/delivery/test', body: { to: 'me', document: 'viewing' } }]);
  await expect(page.locator('[data-test-result]')).toHaveCount(0); // the building report's own test line is not touched
  await page.reload();
  await expect(page.locator('[data-viewing-test-last]')).toContainText('בדיקה אחרונה');
});

test('a refused test says why in plain words', async ({ page }) => {
  await install(page, { refuse: 'viewing_too_large' });
  await open(page);
  await page.locator('[data-viewing-test-send]').click();
  await expect(page.locator('[data-viewing-test-result="error"]')).toHaveText('החודש גדול מדי לדוח אחד');
});

test('on, with a month sent: the last result and the log name the report', async ({ page }, info) => {
  await install(page, { view: running() });
  await open(page);
  await expect(page.locator('[data-viewing-last]')).toContainText('2 נשלחו');
  await expect(page.locator('[data-log-row="1"] [data-log-document="viewing"]')).toHaveText('דוח צפייה במצלמות');
  await expect(page.locator('[data-log-row="4"] [data-log-document]')).toHaveCount(0);
  await expect(page.locator('[data-log-row="3"]')).toContainText('אין הרשאה לדוח הצפייה');
  await expect(page.locator('[data-log-retry="2026-09"]')).toBeVisible();
  await fits(page);
  await aligned(page);
  await shot(page, `viewing-on-${info.project.name}`);
});

test('the same in English, left to right', async ({ page }, info) => {
  await install(page, { en: true, view: running() });
  await open(page);
  await expect(page.locator('[data-viewing-state]')).toHaveText('On');
  await expect(page.locator('[data-viewing-last]')).toContainText('2 sent');
  await fits(page);
  await aligned(page);
  await shot(page, `viewing-on-en-${info.project.name}`);
});

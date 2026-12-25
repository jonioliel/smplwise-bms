import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { url } from './generator-mocks';
import { settle } from './helpers/settle';
import { ON, installShift as install } from './shift-auto-2670-mocks';

// SHIFT-AUTO-2670 evidence: the "send the summary automatically" card of הגדרות › אבטחה › סיכום ומסירת משמרת in the REAL build against the wire
// contract of routers/shift_handover.py (/shift-handovers/delivery). Fake data only: nothing is ever sent. Every project (desktop 1440x900,
// tablet 1024x768, phone 390x844): neither the page nor a card nor a sheet scrolls.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-shift-auto-2670.spec.ts --workers=2
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/evidence/SHIFT-AUTO-2670');
const card = (page: Page) => page.locator('sw-app system-security shift-delivery-card');
async function open(page: Page) {
  await page.goto('about:blank');
  await page.goto(url('/system/security/shift'));
  const pane = page.locator('sw-app system-security shift-settings-page [data-shift-settings-panes]');
  await expect(page.locator('sw-app system-security shift-settings-form [data-shift-settings]')).toBeVisible({ timeout: 30_000 });
  if (await pane.isVisible()) await pane.locator('[data-pane="auto"]').click();
  await page.evaluate(() => document.fonts.ready);
  await settle(page);
}
const shot = (page: Page, name: string) => page.screenshot({ path: path.join(OUT, `${name}-${test.info().project.name}.png`) });
/** How far each place that must not scroll overflows (px): the document, the card, the body of an open sheet - down and sideways - and how
 * far the card reaches below the shell's main (`below`: content that only a scroll would show). The shell's main itself is not measured by
 * its scroll height: on the security tabs the page frame (sw-page, min-height 100%) sits under the sub-tab strip, so main always has the
 * strip's height (46 px) of EMPTY room to scroll - the same on this tab before the row and on the other security tabs; it holds no content. */
async function expectNoScroll(page: Page, what: string) {
  const o = await page.evaluate(() => {
    const main = document.querySelector('sw-app')?.shadowRoot?.querySelector('main');
    const c = main?.querySelector('system-security')?.shadowRoot?.querySelector('shift-settings-page')?.shadowRoot?.querySelector('shift-delivery-card')?.shadowRoot;
    const down = (el: Element | null | undefined) => (el ? el.scrollHeight - el.clientHeight : 0);
    const side = (el: Element | null | undefined) => (el ? el.scrollWidth - el.clientWidth : 0);
    const sheet = (t: string) => c?.querySelector(t)?.shadowRoot?.querySelector('sw-sheet')?.shadowRoot?.querySelector('.body');
    const cardEl = c?.querySelector('.card');
    const below = cardEl && main ? Math.max(0, Math.ceil(cardEl.getBoundingClientRect().bottom - main.getBoundingClientRect().bottom)) : 0;
    return {
      page: down(document.scrollingElement), below, card: down(cardEl), people: down(sheet('shift-delivery-people')), result: down(sheet('shift-delivery-result')),
      pageX: side(document.scrollingElement), mainX: side(main), cardX: side(cardEl), peopleX: side(sheet('shift-delivery-people')), resultX: side(sheet('shift-delivery-result')), found: c ? 0 : 999,
    };
  });
  expect(Math.max(...Object.values(o)), `${what} ${JSON.stringify(o)}`).toBeLessThanOrEqual(1);
}

/** In a sheet's table every name starts at the column's start edge, whatever its script: a Latin name in the Hebrew table (or a Hebrew one
 * in the English table) is not pushed to the far side of its cell. Returns how far each name's text sits from its cell's start edge. */
async function expectNamesAligned(page: Page, sheet: 'shift-delivery-people' | 'shift-delivery-result') {
  const off = await page.evaluate((tag) => {
    const c = document.querySelector('sw-app')?.shadowRoot?.querySelector('main')?.querySelector('system-security')?.shadowRoot
      ?.querySelector('shift-settings-page')?.shadowRoot?.querySelector('shift-delivery-card')?.shadowRoot;
    const table = c?.querySelector(tag)?.shadowRoot?.querySelector('sw-table');
    const names = [...(table?.shadowRoot?.querySelectorAll('.t1') ?? [])];
    const rtl = table ? getComputedStyle(table).direction === 'rtl' : false;
    return names.map((el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      const t = r.getBoundingClientRect();
      const b = el.getBoundingClientRect();
      return { name: el.textContent?.trim() ?? '', off: Math.round(rtl ? b.right - t.right : t.left - b.left) };
    });
  }, sheet);
  expect(off.length, sheet).toBeGreaterThan(0);
  expect(off.filter((n) => n.off > 1), `${sheet} ${JSON.stringify(off)}`).toEqual([]);
}

test.describe('shift delivery evidence', () => {
  test.beforeAll(() => fs.mkdirSync(OUT, { recursive: true }));

  test('off as shipped: the card says what is missing; choosing people and turning it on is one save', async ({ page }) => {
    const calls = await install(page);
    await open(page);
    const c = card(page);
    await expect(c.locator('[data-delivery-state="off"]')).toHaveText('להפעלה חסר: נמענים');
    await expect(c.locator('[data-last="none"]')).toHaveText('עוד לא נשלח סיכום');
    await expect(c.locator('[data-delivery-save] button')).toBeDisabled(); // the inner button: an sw-button host never reports itself disabled
    await expectNoScroll(page, 'off');
    await shot(page, 'off');
    await c.locator('sw-toggle[data-delivery="enabled"]').click();
    await expect(c.locator('[data-delivery-missing]')).toBeVisible();
    await expect(c.locator('[data-delivery-save] button')).toBeDisabled(); // the inner button: an sw-button host never reports itself disabled
    await c.locator('[data-delivery-choose]').click();
    await expect(c.locator('[data-person="u0"]')).toBeVisible();
    await settle(page);
    await expect(c.locator('[data-pick-mail="u3"]')).toHaveAttribute('disabled', '');
    await expect(c.locator('[data-ineligible]')).toHaveText('ל־4 משתמשים אין הרשאה לסיכום המשמרת');
    await c.locator('[data-pick-mail="u0"]').click();
    await c.locator('[data-pick-wa="u0"]').click();
    await c.locator('[data-pick-mail="u1"]').click();
    await expectNoScroll(page, 'people');
    await expectNamesAligned(page, 'shift-delivery-people');
    await shot(page, 'people');
    await c.locator('[data-people-done]').click();
    await expect(c.locator('[data-chosen]')).toHaveText('דנה כהן, יוסי לוי');
    await c.locator('[data-when="morning"]').click();
    await c.locator('[data-delivery="at"]').fill('06:30');
    await c.locator('[data-delivery="at"]').dispatchEvent('change');
    await c.locator('sw-toggle[data-delivery="unattended"]').click();
    await c.locator('[data-delivery-save]').click();
    await expect.poll(() => calls.length).toBe(1);
    expect(calls[0]).toEqual({ method: 'PATCH', path: 'shift-handovers/delivery', body: {
      changes: { email_users: ['u0', 'u1'], whatsapp_users: ['u0'], when: 'morning', at: '06:30', unattended: true, enabled: true },
      was: { email_users: [], whatsapp_users: [], when: 'handover', at: '07:00', unattended: false, enabled: false } } });
    await expect(c.locator('[data-delivery-state="on"]')).toContainText('נשלח כל בוקר ב־06:30');
  });

  test('on: the next sending, the last result and its details by name; pages instead of scrolling', async ({ page }) => {
    await install(page, { view: ON });
    await open(page);
    const c = card(page);
    await expect(c.locator('[data-delivery-state="on"]')).toContainText('נשלח כל בוקר ב־07:00');
    await expect(c.locator('[data-last="planned"]')).toContainText('נשלח ל־3, ממתין ל־1, לא נשלח ל־3');
    await expect(c.locator('[data-chosen]')).toHaveText('דנה כהן, יוסי לוי ועוד 4');
    await expectNoScroll(page, 'on');
    await shot(page, 'on');
    await c.locator('[data-delivery-details]').click();
    await expect(c.locator('[data-delivery-result]')).toBeVisible();
    await settle(page);
    await expect(c.locator('[data-delivery-result] [data-status]')).toHaveCount(6);
    await expectNoScroll(page, 'result');
    await expectNamesAligned(page, 'shift-delivery-result');
    await shot(page, 'result');
    await c.locator('[data-result-close]').click();
    await c.locator('[data-delivery-choose]').click();
    await c.locator('[data-people-pager] button').last().click();
    await expect(c.locator('[data-person="u6"]')).toBeVisible();
    await settle(page);
    await expectNoScroll(page, 'people, page 2');
  });

  test('a test goes out at once and says what happened', async ({ page }) => {
    const calls = await install(page, { view: ON });
    await open(page);
    const c = card(page);
    await c.locator('[data-test-send="email"]').click();
    await expect(c.locator('[data-test-result="sent"]')).toHaveText('הבדיקה נשלחה אל d***@example.com');
    await c.locator('[data-test-send="whatsapp"]').click();
    await expect(c.locator('[data-test-result="sent"]')).toHaveText('הבדיקה נשלחה בוואטסאפ');
    expect(calls.map((x) => x.body)).toEqual([{ channel: 'email' }, { channel: 'whatsapp' }]);
    await shot(page, 'test-sent');
  });

  test('a test that failed, and one too many, are said in words', async ({ page }) => {
    await install(page, { view: ON, test: 'failed' });
    await open(page);
    await card(page).locator('[data-test-send="email"]').click();
    await expect(card(page).locator('[data-test-result="failed"]')).toHaveText('הבדיקה לא נשלחה: אין חיבור לשרת הדואר');
    await install(page, { view: ON, test: 'limited' });
    await open(page);
    await card(page).locator('[data-test-send="email"]').click();
    await expect(card(page).locator('[data-test-result="failed"]')).toContainText('יותר מדי בדיקות');
  });

  test('a refused save keeps the edits; a failed load offers to try again', async ({ page }) => {
    await install(page, { view: ON, fail: 'save' });
    await open(page);
    const c = card(page);
    await c.locator('[data-when="handover"]').click();
    await c.locator('[data-delivery-save]').click();
    await expect(c.locator('.foot .err')).toContainText('ההגדרה לא הושלמה');
    await expect(c.locator('[data-delivery-save] button')).toBeEnabled();
    await install(page, { fail: 'load' });
    await open(page);
    await expect(card(page).locator('sw-state-panel[state="error"]')).toBeVisible();
    await shot(page, 'error');
  });

  test('English (LTR)', async ({ page }) => {
    await install(page, { en: true, view: ON });
    await open(page);
    const c = card(page);
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(c.locator('[data-delivery-state="on"]')).toContainText('Sent every morning at 07:00');
    await expectNoScroll(page, 'en');
    await shot(page, 'on-en');
    await c.locator('[data-delivery-choose]').click();
    await expect(c.locator('[data-person="u0"]')).toBeVisible();
    await settle(page);
    await expectNoScroll(page, 'people en');
    await expectNamesAligned(page, 'shift-delivery-people');
    await shot(page, 'people-en');
  });
});

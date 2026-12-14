import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock, url } from './generator-mocks';
import { settle } from './helpers/settle';
import type { ShiftDeliveryRecipient, ShiftDeliveryView } from '../src/api/shift-handover';

// SHIFT-AUTO-2670 evidence: the "send the summary automatically" card of הגדרות › אבטחה › סיכום ומסירת משמרת in the REAL build against the wire
// contract of routers/shift_handover.py (/shift-handovers/delivery). Fake data only: nothing is ever sent. Every project (desktop 1440x900,
// tablet 1024x768, phone 390x844): neither the page nor a card nor a sheet scrolls.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-shift-auto-2670.spec.ts --workers=2
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/evidence/SHIFT-AUTO-2670');
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const err = (route: Route, status: number, code: string, msg: string, details: unknown = {}) => json(route, { code, user_message: msg, retryable: false, correlation_id: 'mock', details }, status);

const NAMES = ['דנה כהן', 'יוסי לוי', 'מיכל אברהמי־רוזנצווייג', 'אבי ביטון', 'Christopher Montgomery', 'נועה שפירא', 'רון מזרחי', 'שירה גולן', 'עומר דיין', 'ליאת פרץ', 'גיא נחום', 'תמר אדלר', 'איתי ברק', 'הדס רביב'];
const PEOPLE: ShiftDeliveryRecipient[] = NAMES.map((name, i) => ({
  id: `u${i}`, name, roles: [i % 3 ? 'מפעיל' : 'מנהל מערכת'], email_reach: i === 3 ? 'no_address' : 'ok', email_hint: i === 3 ? null : `${'dymalnrs'[i % 8]}***@example.com`,
  reach: i === 5 ? 'no_consent' : i % 4 === 1 ? 'no_address' : 'ok',
}));
const VIEW: ShiftDeliveryView = {
  config: { enabled: false, when: 'handover', at: '07:00', unattended: false, email_users: [], whatsapp_users: [] }, problems: ['no_recipients'], email_ready: true, recipients: PEOPLE,
  ineligible: 4, zone: 'Asia/Jerusalem', next_send: null, shift_hours: 12, last: null, last_test: null, me: { email: 'd***@example.com', whatsapp: 'ok' },
};
const ROWS: NonNullable<ShiftDeliveryView['last']>['rows'] = [
  { recipient: 'דנה כהן', channel: 'email', status: 'sent', reason: null, at: '2026-10-12T04:01:00Z' },
  { recipient: 'דנה כהן', channel: 'whatsapp', status: 'sent', reason: null, at: '2026-10-12T04:01:00Z' },
  { recipient: 'יוסי לוי', channel: 'email', status: 'failed', reason: 'unknown_outcome', at: '2026-10-12T04:01:00Z' },
  { recipient: 'מיכל אברהמי־רוזנצווייג', channel: 'email', status: 'sent', reason: null, at: '2026-10-12T04:01:00Z' },
  { recipient: 'אבי ביטון', channel: 'email', status: 'skipped', reason: 'no_address', at: '2026-10-12T04:01:00Z' },
  { recipient: 'Christopher Montgomery', channel: 'email', status: 'skipped', reason: 'not_permitted', at: '2026-10-12T04:01:00Z' },
  { recipient: 'רון מזרחי', channel: 'whatsapp', status: 'held', reason: 'send_hours', at: '2026-10-12T04:01:00Z' },
];
const ON: ShiftDeliveryView = {
  ...VIEW, problems: [], next_send: '2026-10-13T04:00:00Z',
  config: { enabled: true, when: 'morning', at: '07:00', unattended: false, email_users: ['u0', 'u1', 'u2', 'u3', 'u4'], whatsapp_users: ['u0', 'u6'] },
  last: { kind: 'morning', from: '2026-10-11T04:00:00Z', to: '2026-10-12T04:00:00Z', outcome: 'planned', at: '2026-10-12T04:00:30Z', counts: { sent: 3, waiting: 1, failed: 1, skipped: 2 }, rows: ROWS },
  last_test: { status: 'sent', reason: null, channel: 'email', to: 'd***@example.com', at: '2026-10-11T09:20:00Z', by: 'דנה כהן' },
};

interface Opts { en?: boolean; view?: ShiftDeliveryView; fail?: 'load' | 'save'; test?: 'sent' | 'failed' | 'limited' }

async function install(page: Page, o: Opts = {}) {
  const calls: { method: string; path: string; body: unknown }[] = [];
  let view = structuredClone(o.view ?? VIEW);
  await page.addInitScript((en) => {
    if (en) localStorage.setItem('sw.ui.lang', 'en');
    else localStorage.removeItem('sw.ui.lang');
  }, !!o.en);
  await installGeneratorMock(page, { perms: ['system.configure', 'reports.shift'], count: 0, modules: { tickets: false, shift: true } as unknown as { tickets: boolean } });
  if (o.en) await page.route('**/api/v1/me/prefs', (route) => json(route, { prefs: { 'nav.order': [], 'ui.lang': 'en' }, stored: [], updated_at: null }));
  await page.route('**/api/v1/shift-handovers/**', async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    const body = req.method() === 'GET' ? null : req.postDataJSON();
    if (req.method() !== 'GET') calls.push({ method: req.method(), path: p, body });
    if (p === 'shift-handovers/pending') return json(route, { enabled: true, pending: false, latest_id: null });
    if (p === 'shift-handovers/settings') return json(route, { values: { enabled: true, default_hours: 12, keep_days: 365 }, ranges: { hours: [8, 12, 24], keep_days: { default: 365, min: 30, max: 1095 } } });
    if (p === 'shift-handovers/delivery/test') {
      if (o.test === 'limited') return err(route, 429, 'rate_limited', 'יותר מדי בדיקות. אפשר לנסות שוב מאוחר יותר.');
      const channel = (body as { channel: 'email' | 'whatsapp' }).channel;
      const bad = o.test === 'failed';
      return json(route, { status: bad ? 'failed' : 'sent', reason: bad ? 'connect' : null, channel, to: channel === 'email' ? 'd***@example.com' : null, at: '2026-10-12T09:20:00Z' });
    }
    if (p === 'shift-handovers/delivery') {
      if (req.method() === 'GET') return o.fail === 'load' ? err(route, 500, 'internal', 'שגיאה פנימית') : json(route, view);
      if (o.fail === 'save') return err(route, 422, 'setup_incomplete', 'ההגדרה לא הושלמה.', { fields: ['email_not_configured'] });
      const b = body as { config: Partial<ShiftDeliveryView['config']>; enabled?: boolean };
      view = { ...view, problems: [], config: { ...view.config, ...b.config, ...(b.enabled === undefined ? {} : { enabled: b.enabled }) } };
      return json(route, view);
    }
    return err(route, 404, 'not_found', 'הפריט לא נמצא.');
  });
  return calls;
}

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
/** How far each place that must not scroll overflows (px): the document, the shell's main, the card, the body of an open sheet - down and sideways. */
async function expectNoScroll(page: Page, what: string) {
  const o = await page.evaluate(() => {
    const main = document.querySelector('sw-app')?.shadowRoot?.querySelector('main');
    const c = main?.querySelector('system-security')?.shadowRoot?.querySelector('shift-settings-page')?.shadowRoot?.querySelector('shift-delivery-card')?.shadowRoot;
    const down = (el: Element | null | undefined) => (el ? el.scrollHeight - el.clientHeight : 0);
    const side = (el: Element | null | undefined) => (el ? el.scrollWidth - el.clientWidth : 0);
    const sheet = (t: string) => c?.querySelector(t)?.shadowRoot?.querySelector('sw-sheet')?.shadowRoot?.querySelector('.body');
    return {
      page: down(document.scrollingElement), main: down(main), card: down(c?.querySelector('.card')), people: down(sheet('shift-delivery-people')), result: down(sheet('shift-delivery-result')),
      pageX: side(document.scrollingElement), cardX: side(c?.querySelector('.card')), peopleX: side(sheet('shift-delivery-people')), resultX: side(sheet('shift-delivery-result')), found: c ? 0 : 999,
    };
  });
  expect(Math.max(...Object.values(o)), `${what} ${JSON.stringify(o)}`).toBeLessThanOrEqual(1);
}

test.describe('shift delivery evidence', () => {
  test.beforeAll(() => fs.mkdirSync(OUT, { recursive: true }));

  test('off as shipped: the card says what is missing; choosing people and turning it on is one save', async ({ page }) => {
    const calls = await install(page);
    await open(page);
    const c = card(page);
    await expect(c.locator('[data-delivery-state="off"]')).toHaveText('להפעלה חסר: נמענים');
    await expect(c.locator('[data-last="none"]')).toHaveText('עוד לא נשלח סיכום');
    await expect(c.locator('[data-delivery-save]')).toBeDisabled();
    await expectNoScroll(page, 'off');
    await shot(page, 'off');
    await c.locator('sw-toggle[data-delivery="enabled"]').click();
    await expect(c.locator('[data-delivery-missing]')).toBeVisible();
    await expect(c.locator('[data-delivery-save]')).toBeDisabled();
    await c.locator('[data-delivery-choose]').click();
    await expect(c.locator('[data-person="u0"]')).toBeVisible();
    await settle(page);
    await expect(c.locator('[data-pick-mail="u3"]')).toHaveAttribute('disabled', '');
    await expect(c.locator('[data-ineligible]')).toHaveText('ל־4 משתמשים אין הרשאה לסיכום המשמרת');
    await c.locator('[data-pick-mail="u0"]').click();
    await c.locator('[data-pick-wa="u0"]').click();
    await c.locator('[data-pick-mail="u1"]').click();
    await expectNoScroll(page, 'people');
    await shot(page, 'people');
    await c.locator('[data-people-done]').click();
    await expect(c.locator('[data-chosen]')).toHaveText('דנה כהן, יוסי לוי');
    await c.locator('[data-when="morning"]').click();
    await c.locator('[data-delivery="at"]').fill('06:30');
    await c.locator('[data-delivery="at"]').dispatchEvent('change');
    await c.locator('sw-toggle[data-delivery="unattended"]').click();
    await c.locator('[data-delivery-save]').click();
    await expect.poll(() => calls.length).toBe(1);
    expect(calls[0]).toEqual({ method: 'PUT', path: 'shift-handovers/delivery', body: { config: { email_users: ['u0', 'u1'], whatsapp_users: ['u0'], when: 'morning', at: '06:30', unattended: true }, enabled: true } });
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
    await expect(c.locator('[data-delivery-save]')).toBeEnabled();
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
    await shot(page, 'people-en');
  });
});

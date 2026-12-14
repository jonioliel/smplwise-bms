import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock, url } from './generator-mocks';
import { settle } from './helpers/settle';
import type { DeliveryAnswer, DeliveryRecipient } from '../src/api/insights';

// SHIFT-AUTO-2670 (second part) evidence: the camera viewing report inside the monthly delivery card of הגדרות › תשתיות › תובנות ודוחות, in the REAL
// build against the wire contract of routers/insights.py. Fake data only: nothing is ever sent. Every project (desktop 1440x900, tablet
// 1024x768, phone 390x844): the card has no scroll of its own and nothing is wider than the page.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-viewing-auto-2670.spec.ts --workers=2
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/evidence/SHIFT-AUTO-2670');
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const err = (route: Route, status: number, code: string, msg: string, details: unknown = {}) => json(route, { code, user_message: msg, retryable: false, correlation_id: 'mock', details }, status);

const SECS = ['summary', 'tickets', 'energy'];
const SETTINGS = {
  settings: { doors: { before_s: 30, after_s: 10, min_open_s: 2, pairs: [] },
    waste: { empty_after_min: 20, min_waste_min: 30, night_min_min: 60, energy_factor: 1.5, energy_min_kwh: 1, baseline_weeks: 4, baseline_min_coverage: 0.8, domains: ['light'], night_from: '22:00', night_to: '06:00' },
    generator: { min_run_s: 60 }, report: { sections: SECS, generator_runs: 'report_readers' } },
  switches: { 'insights.doors.enabled': false, 'insights.waste.enabled': false, 'reports.building.enabled': true }, can_switch: true, sections: SECS, domains: ['light'],
};
const person = (id: string, name: string, o: Partial<DeliveryRecipient> = {}): DeliveryRecipient => ({ id, name, reach: 'ok', email_reach: 'ok', email_hint: `${id[0]}***@example.com`, roles: ['מנהל מערכת'], ...o });
const READERS = [person('dana', 'דנה כהן'), person('yossi', 'יוסי לוי'), person('avi', 'אבי ביטון', { email_reach: 'no_address', email_hint: null }), person('maya', 'מיכל אברהמי־רוזנצווייג')];
const base = (): DeliveryAnswer => ({
  config: { enabled: false, enabled_at: null, dom: 1, at: '08:00', lang: 'he', email: false, whatsapp: false, users: [], email_users: [], attach_pdf: true, attach_certificate: false },
  problems: ['no_channel'], email_ready: true, recipients: [person('dana', 'דנה כהן')], ineligible: 6, held_sections: [], planned_month: null, last: null, log: [], last_test: null, addresses: [], next_send: null,
  can_enable: true, me_email: 'd***@example.com', certificate_available: false, can_certificate: true,
  viewing: { enabled: false, users: [], problems: ['viewing_no_recipients'], recipients: READERS, ineligible: 5, last: null, last_test: null, next_send: null },
});
const running = (): DeliveryAnswer => {
  const v = base();
  const at = '2026-10-01T05:00:20Z';
  const r = { month: '2026-09', channel: 'email' as const, recipient_kind: 'user' as const, at, late: false, attempts: 1 };
  return { ...v, config: { ...v.config, enabled: true, email_users: ['dana'] }, problems: [], next_send: '2026-11-01T06:00:00Z', last: { month: '2026-09', counts: { sent: 1 }, unknown: 0 },
    viewing: { ...v.viewing!, enabled: true, users: ['dana', 'yossi', 'maya'], problems: [], last: { month: '2026-09', counts: { sent: 2, skipped: 1 }, unknown: 0 }, next_send: '2026-11-01T06:00:00Z',
      last_test: { status: 'sent', reason: null, attached: true, month: '2026-08', to: 'd***@example.com', at: '2026-09-20T09:00:00Z', by: 'דנה כהן' } },
    log: [{ ...r, id: '1', document: 'viewing', recipient: 'דנה כהן', status: 'sent', reason: null, retryable: false }, { ...r, id: '2', document: 'viewing', recipient: 'יוסי לוי', status: 'sent', reason: null, retryable: false },
      { ...r, id: '3', document: 'viewing', recipient: 'מיכל אברהמי־רוזנצווייג', status: 'skipped', reason: 'viewing_not_permitted', retryable: true }, { ...r, id: '4', document: 'building', recipient: 'דנה כהן', status: 'sent', reason: null, retryable: false }] };
};

interface Opts { en?: boolean; view?: DeliveryAnswer; refuse?: string }

async function install(page: Page, o: Opts = {}) {
  const calls: { method: string; path: string; body: unknown }[] = [];
  let view = structuredClone(o.view ?? base());
  await page.addInitScript((en) => {
    if (en) localStorage.setItem('sw.ui.lang', 'en');
    else localStorage.removeItem('sw.ui.lang');
  }, !!o.en);
  await installGeneratorMock(page, { perms: ['system.configure', 'reports.building', 'insights.read', 'insights.manage', 'audit.read'], count: 0 });
  if (o.en) await page.route('**/api/v1/me/prefs', (route) => json(route, { prefs: { 'nav.order': [], 'ui.lang': 'en' }, stored: [], updated_at: null }));
  await page.route('**/api/v1/insights/**', (route) => json(route, route.request().url().includes('insights/status') ? { doors: false, waste: false, report: true } : SETTINGS));
  await page.route('**/api/v1/reports/building/delivery**', async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    const body = req.method() === 'GET' ? null : req.postDataJSON();
    if (req.method() !== 'GET') calls.push({ method: req.method(), path: p, body });
    if (p.endsWith('/test')) {
      if (o.refuse) return err(route, 422, o.refuse, 'לא');
      const ans = { status: 'sent', reason: null, attached: true, month: '2026-09', to: 'd***@example.com', at: '2026-10-12T09:00:00Z' };
      view = { ...view, viewing: { ...view.viewing!, last_test: { ...ans, by: 'דנה כהן' } } };
      return json(route, ans);
    }
    if (req.method() === 'PUT') {
      const c = (body as { config?: { viewing?: boolean; viewing_users?: string[] } }).config ?? {};
      const v = { ...view.viewing! };
      if (c.viewing_users) Object.assign(v, { users: c.viewing_users, problems: c.viewing_users.length ? [] : ['viewing_no_recipients'] });
      if (c.viewing === true && v.problems.length) return err(route, 422, 'setup_incomplete', 'ההגדרה לא הושלמה.', { fields: v.problems });
      if (c.viewing !== undefined) Object.assign(v, { enabled: c.viewing, next_send: c.viewing ? '2026-11-01T06:00:00Z' : null });
      view = { ...view, viewing: v };
    }
    return json(route, view);
  });
  return calls;
}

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
  expect(calls.map((c) => JSON.stringify(c.body))).toEqual(['{"config":{"viewing_users":["dana","yossi"]}}', '{"config":{"viewing":true}}', '{"config":{"viewing":false}}']);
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
  await shot(page, `viewing-on-${info.project.name}`);
});

test('the same in English, left to right', async ({ page }, info) => {
  await install(page, { en: true, view: running() });
  await open(page);
  await expect(page.locator('[data-viewing-state]')).toHaveText('On');
  await expect(page.locator('[data-viewing-last]')).toContainText('2 sent');
  await fits(page);
  await shot(page, `viewing-on-en-${info.project.name}`);
});

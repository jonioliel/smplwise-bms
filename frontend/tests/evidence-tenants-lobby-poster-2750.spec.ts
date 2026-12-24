import { test, expect, type Page, type Route, type TestInfo } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock } from './generator-mocks';
import { gotoApp } from './helpers/app-ready';
import { named } from './helpers/unit-types';

// TENANTS-LOBBY-QR-2750: the lobby poster on the residents' app link dialog (Tenant Relations), every project (desktop 1440x900, tablet
// 1024x768, phone 390x844), against a mocked API: the poster line (the live poster code), the print view (one A4 poster: the building,
// Hebrew then English, the join QR - the same code as the dialog's - with the site under it, the steps, the poster code), the PDF key
// (the server's file under its ASCII name), the warning after the link is replaced (the posters made before no longer work), a poster
// that cannot be made, and the keys in English. Invented data only; the site is `res.example.test`.
// Pictures: docs/design/evidence/TENANTS-LOBBY-QR-2750/.

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '../../docs/design/evidence/TENANTS-LOBBY-QR-2750');
// UNIT-TYPES-2780: every unit of an answer carries its type and its name, as the server sends them
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(named(body)) });
const LINK = 'AbCdEfGhIjKlMnOpQrStUvWxYz012345';
const LINK2 = 'ZyXwVuTsRqPoNmLkJiHgFeDcBa987654';
const SITE = 'https://res.example.test';
const NAME = 'מגדל הים';

interface Opts { stale?: boolean; made?: boolean; pdfFails?: boolean; notice?: string; en?: boolean }
interface Calls { posters: number; pdfs: number; replaces: number }

const unit = (id: string, floor: string, label: string, cards: number) =>
  ({ id, floor_id: floor, label, kind: 'apartment', entrance: '', sort_order: 0, cards, state: cards ? 'occupied' : 'empty', revision: 1 });
const FLOORS = [2, 1].map((lv) => ({ id: `f${lv}`, name: `קומה ${lv}`, level: lv, units: [unit(`u${lv}-1`, `f${lv}`, String(lv * 2 - 1), 1)] }));

const texts = (code: string) => ({
  he: {
    title: 'הצטרפו לדף הדיירים של הבניין', lead: 'סורקים את הקוד בטלפון ונכנסים עם מספר הטלפון שרשום אצל ההנהלה.', how: 'איך מצטרפים',
    steps: ['סורקים את הקוד במצלמת הטלפון. הוא מוביל לאתר שכתובתו מודפסת מתחתיו.', 'באנדרואיד מתקינים את האפליקציה לפי ההוראות בדף. באייפון הדף נפתח בדפדפן.',
      'מקלידים את מספר הטלפון ומקבלים קוד חד־פעמי בוואטסאפ.'],
    note: 'אף אחד מההנהלה לא יבקש מכם את הקוד החד־פעמי. כרזה שהקוד שלה הוחלף כבר לא פותחת דבר.', foot: `קוד הכרזה ${code} · 19.12.2026`, privacy: 'הודעת פרטיות:',
  },
  en: {
    title: "Join the building's residents' page", lead: 'Scan the code with your phone and sign in with the phone number the management has on file.',
    how: 'How to join', steps: ["Scan the code with your phone's camera. It leads to the site whose address is printed under it.",
      'On Android, install the app as the page shows. On an iPhone, the page opens in the browser.', 'Type your phone number and get a one-time code on WhatsApp.'],
    note: 'Nobody from the management will ask you for the one-time code. A poster whose code was replaced no longer opens anything.',
    foot: `Poster code ${code} · 19.12.2026`, privacy: 'Privacy notice:',
  },
});

function linkView(value: string, poster: { code: string; stale: boolean; last_made_at: string | null }, o: Opts) {
  return {
    building_id: 'b1', building: { id: 'b1', name: NAME }, url: `${SITE}/home/d#${value}`, address_ready: true, gate_on: true, page_ready: true,
    can_replace: true, privacy_notice_url: o.notice ?? '', counts: { cards: 14, paired: 5, sent_not_paired: 3, not_sent: 6 },
    release: { available: true, version_code: 3, version_name: '1.0.2', size: 15 * 1024 * 1024, sha256: '3f'.repeat(32), problem: null },
    poster: { code: poster.code, since: '2026-12-01T08:00:00Z', last_made_at: poster.last_made_at, stale: poster.stale },
  };
}

function posterModel(value: string, code: string, o: Opts) {
  return {
    building: { id: 'b1', name: NAME }, url: `${SITE}/home/d#${value}`, site: 'res.example.test', code, since: '2026-12-01T08:00:00Z',
    made_at: '2026-12-19T10:00:00Z', day: '19.12.2026', privacy_notice_url: o.notice ?? '', ...texts(code),
  };
}

async function install(page: Page, o: Opts = {}): Promise<Calls> {
  await installGeneratorMock(page, { perms: ['tenants.view', 'tenants.manage', 'notices.view'], count: 0,
    modules: { tickets: false, notices: true, tenants: true, tenants_kind: 'residential' } as unknown as { tickets: boolean } });
  if (o.en) {
    // the user's own language preference on the server too, the same as this browser's copy (else the page reloads to reconcile them)
    await page.addInitScript(() => localStorage.setItem('sw.ui.lang', 'en'));
    await page.route('**/api/v1/me/prefs', (route) => json(route, { prefs: { 'ui.lang': 'en' }, stored: [], updated_at: null }));
  }
  const calls: Calls = { posters: 0, pdfs: 0, replaces: 0 };
  let value = LINK;
  let code = 'KMR-TWX';
  let lastMade: string | null = o.made || o.stale ? '2026-12-18T09:00:00Z' : null;
  let stale = o.stale ?? false;
  await page.route('**/api/v1/tenants/**', async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    const m = req.method();
    if (p === 'tenants/summary') {
      return json(route, { kind: 'residential', can: { view: true, manage: true, structure: true, phones: true, file: false, file_export: false, reveal: false, messages_send: false,
        messages_urgent: false, receipts: false, inbox: false, inbox_committee: false, payments_view: false, payments_manage: false, committee: false, configure: true },
        buildings: [{ id: 'b1', name: NAME, site_id: 's1', site_name: 'האתר', kind: 'residential', floors: 2, units: 2, cards: 2, committee: false, can_manage: true, sees_phones: true }] });
    }
    if (p === 'tenants/buildings/b1/structure') return json(route, { building_id: 'b1', revision: 'r1', floors: FLOORS });
    if (p === 'tenants/buildings/b1/residents') {
      return json(route, { building_id: 'b1', limits: { phones_per_unit: 4, devices_per_phone: 2 }, sees_phones: true, can_manage: true, committee: false,
        counts: { units: 2, cards: 2, app: 1, wa: 1, none: 0, link_sent: 0, former: 0 }, floors: FLOORS.map((f) => ({ id: f.id, cards: f.units.reduce((n, u) => n + u.cards, 0) })),
        units: FLOORS.flatMap((f) => f.units).map((u) => ({ id: u.id, reach: 'wa', cards: u.cards, phones: u.cards, former: 0 })) });
    }
    if (/^tenants\/units\/[^/]+\/cards$/.test(p)) return json(route, { unit: FLOORS[0].units[0], cards: [] });
    if (p === 'tenants/buildings/b1/link' && m === 'GET') return json(route, linkView(value, { code, stale, last_made_at: lastMade }, o));
    if (p === 'tenants/buildings/b1/link/replace' && m === 'POST') {
      calls.replaces += 1;
      value = LINK2;
      code = 'PRD-NEW';
      stale = lastMade !== null;
      return json(route, linkView(value, { code, stale, last_made_at: lastMade }, o));
    }
    if (p === 'tenants/buildings/b1/link/poster' && m === 'GET') {
      calls.posters += 1;
      lastMade = '2026-12-19T10:00:00Z'; // TENANTS-LOBBY-POSTER-WARNING-2750: a new poster keeps the warning (only the mark clears it)
      return json(route, posterModel(value, code, o));
    }
    if (p === 'tenants/buildings/b1/link/poster.pdf' && m === 'GET') {
      calls.pdfs += 1;
      if (o.pdfFails) return json(route, { code: 'pdf_unavailable', user_message: 'אי אפשר להכין את קובץ ה־PDF כרגע. נסו שוב בעוד רגע.', retryable: true }, 503);
      lastMade = '2026-12-19T10:00:00Z';
      return route.fulfill({ status: 200, contentType: 'application/pdf', headers: { 'Content-Disposition': `attachment; filename="lobby-poster-${code}.pdf"` },
        body: Buffer.from('%PDF-1.7\n% a fake poster\n') });
    }
    return json(route, { code: 'not_found', user_message: 'לא נמצא' }, 404);
  });
  return calls;
}

const scr = (page: Page) => page.locator('sw-app tenants-residents');
const key = (page: Page) => scr(page).locator('tenants-invite-key');
const dialog = (page: Page) => key(page).locator('[data-invite-dialog]');

async function open(page: Page, o: Opts = {}) {
  const calls = await install(page, o);
  await gotoApp(page, '/?design=a&skin=classic&scheme=light#/tenants/residents');
  await expect(scr(page)).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => { (window as unknown as { print: () => void }).print = () => undefined; });
  await key(page).locator('[data-invite-open]').click();
  await expect(dialog(page).locator('[data-invite-url]')).toBeVisible();
  return calls;
}

/** The dialog fits the screen: nothing in it, nor the page, scrolls, and no key of the link tab is cut at its sides (on the phone a long
 * address once widened the link column past the dialog). */
async function dialogFits(page: Page) {
  const r = await key(page).evaluate((host) => {
    const dlg = host.shadowRoot!.querySelector('sw-dialog')!;
    const panel = dlg.shadowRoot!.querySelector('.body') as HTMLElement | null;
    const box = (panel ?? dlg).getBoundingClientRect();
    const cut = ['[data-invite-copy]', '[data-invite-replace]', '[data-poster-print]', '[data-poster-pdf]', '[data-invite-url]']
      .filter((sel) => { const e = host.shadowRoot!.querySelector(sel); if (!e) return false; const b = e.getBoundingClientRect(); return b.left < box.left - 1 || b.right > box.right + 1; });
    return { body: panel ? panel.scrollHeight - panel.clientHeight : 0, docW: document.documentElement.scrollWidth - innerWidth, cut };
  });
  expect(r.body, 'the dialog does not scroll').toBeLessThanOrEqual(1);
  expect(r.docW, 'no sideways scroll').toBeLessThanOrEqual(1);
  expect(r.cut, 'no key or address cut at the sides').toEqual([]);
}

async function shot(page: Page, info: TestInfo, name: string) {
  await page.screenshot({ path: path.join(OUT, `${name}-${info.project.name}.png`) });
}

const sheet = (page: Page) => page.locator('body > [data-lobby-poster]');

test.describe('TENANTS-LOBBY-QR-2750 the lobby poster', () => {
  test('the link screen: the live poster code, the print and PDF keys; the dialog does not scroll', async ({ page }, info) => {
    await open(page);
    const d = dialog(page);
    await expect(d.locator('[data-poster]')).toHaveAttribute('data-poster-state', 'current');
    await expect(d.locator('[data-poster-code]')).toHaveText('KMR-TWX');
    await expect(d.locator('[data-poster-print]')).toBeVisible();
    await expect(d.locator('[data-poster-pdf]')).toBeVisible();
    await expect(d.locator('[data-poster-stale]')).toHaveCount(0);
    await dialogFits(page);
    await shot(page, info, 'dialog-poster');
  });

  test('the print view: one A4 poster - the building, Hebrew then English, the dialog\'s QR with the site under it, the steps, the code', async ({ page }, info) => {
    const calls = await open(page, { notice: 'https://notice.example.test/privacy' });
    const shown = await dialog(page).locator('[data-invite-qr] path').getAttribute('d');
    await dialog(page).locator('[data-poster-print]').click();
    const s = sheet(page);
    await expect(s).toHaveCount(1);
    expect(calls.posters).toBe(1);
    await expect(s.locator('h1')).toHaveText(NAME);
    await expect(s.locator('[data-poster-block]')).toHaveCount(2);
    await expect(s.locator('[data-poster-block="he"]')).toHaveAttribute('dir', 'rtl');
    await expect(s.locator('[data-poster-block="en"]')).toHaveAttribute('dir', 'ltr');
    await expect(s.locator('[data-poster-block="he"] li')).toHaveCount(3);
    await expect(s.locator('[data-poster-block="en"] li')).toHaveCount(3);
    await expect(s.locator('[data-poster-block="en"]')).toContainText('How to join');
    expect(await s.locator('[data-poster-qr] path').getAttribute('d')).toBe(shown);
    await expect(s.locator('[data-invite-sheet-site]')).toHaveText('res.example.test');
    await expect(s.locator('[data-poster-foot]')).toContainText('KMR-TWX');
    await expect(s.locator('[data-invite-sheet-notice]').first()).toContainText('https://notice.example.test/privacy');
    await expect(s).not.toContainText(LINK);
    await expect(s.locator('a')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.classList.contains('tl-printing'))).toBe(true);
    // the printed page: A4 portrait, the poster alone
    await page.emulateMedia({ media: 'print' });
    const box = await s.evaluate((el) => { const r = el.getBoundingClientRect(); return { w: r.width, h: r.height, over: el.scrollHeight - el.clientHeight }; });
    expect(Math.abs(box.w - 793.7), 'A4 width, 210 mm').toBeLessThanOrEqual(2);
    expect(box.h, 'within one A4 page, 297 mm').toBeLessThanOrEqual(1123.5);
    expect(box.over, 'everything fits on the page, the foot included').toBeLessThanOrEqual(1);
    await expect(scr(page), 'the poster prints alone').toBeHidden();
    await page.setViewportSize({ width: 800, height: 1130 });
    await page.screenshot({ path: path.join(OUT, `poster-print-${info.project.name}.png`), fullPage: true });
  });

  test('the PDF key downloads the server\'s poster under its ASCII name', async ({ page }) => {
    const calls = await open(page);
    const wait = page.waitForEvent('download');
    await dialog(page).locator('[data-poster-pdf]').click();
    const dl = await wait;
    expect(dl.suggestedFilename()).toBe('lobby-poster-KMR-TWX.pdf');
    expect(calls.pdfs).toBe(1);
    await expect(dialog(page).locator('[data-invite-error]')).toHaveCount(0);
  });

  test('after the link is replaced the screen says that the posters made before no longer work', async ({ page }, info) => {
    const calls = await open(page, { made: true });
    const d = dialog(page);
    await expect(d.locator('[data-poster]')).toHaveAttribute('data-poster-state', 'current');
    await d.locator('[data-invite-replace]').click();
    const confirm = page.locator('sw-confirm-dialog');
    await expect(confirm.locator('[data-confirm-text]')).toContainText('כרזות');
    await confirm.locator('[data-confirm-ok]').click();
    await expect.poll(() => calls.replaces).toBe(1); // the request leaves after the press, not with it
    await expect(d.locator('[data-poster-code]')).toHaveText('PRD-NEW');
    await expect(d.locator('[data-poster]')).toHaveAttribute('data-poster-state', 'stale');
    await expect(d.locator('[data-poster-stale]')).toBeVisible();
    await expect(d.locator('[data-poster-stale]')).toContainText('כבר לא פותחות');
    await expect(d.locator('[data-invite-done]')).toContainText('כרזה חדשה');
    await dialogFits(page);
    await shot(page, info, 'dialog-poster-stale');
    // the new poster carries the new code; the warning stays until a manager marks the posters replaced
    // (TENANTS-LOBBY-POSTER-WARNING-2750, tests/evidence-tenants-lobby-poster-warning-2750.spec.ts)
    await d.locator('[data-poster-print]').click();
    await expect(sheet(page).locator('[data-poster-foot]')).toContainText('PRD-NEW');
    await expect(d.locator('[data-poster]')).toHaveAttribute('data-poster-state', 'stale');
  });

  test('a stale poster is said on opening the screen too (another manager replaced the link)', async ({ page }) => {
    await open(page, { stale: true });
    await expect(dialog(page).locator('[data-poster-stale]')).toBeVisible();
    await dialogFits(page);
  });

  test('a poster PDF that cannot be made says so and nothing is saved', async ({ page }) => {
    const calls = await open(page, { pdfFails: true });
    await dialog(page).locator('[data-poster-pdf]').click();
    await expect(dialog(page).locator('[data-invite-error]')).toContainText('PDF');
    expect(calls.pdfs).toBe(1);
  });

  test('English: the poster keys and line read in English', async ({ page }, info) => {
    await open(page, { en: true });
    const d = dialog(page);
    await expect(d.locator('[data-poster-print]')).toContainText('Print the poster');
    await expect(d.locator('[data-poster]')).toContainText('Lobby poster');
    await dialogFits(page);
    await shot(page, info, 'dialog-poster-en');
  });
});

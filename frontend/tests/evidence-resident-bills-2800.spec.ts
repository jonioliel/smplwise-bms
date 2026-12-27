import { test, expect, type Page, type Route, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Bill, BillPlace, BillRow, Bills, Usage } from '../src/resident/api';
import { billOf, bills, corrected, correctedToPay, HOW, placeOf, row, STORY, toPay, TODAY, USAGE } from './helpers/resident-bills-data';

// RESIDENT-BILLS-UI-2800 evidence: the residents' bills from the page's BUILT bundle, under the gate's own headers (its CSP lets no element
// carry a style), the gate's routes answered from memory. Every screen in Hebrew and English on every size, the worst realistic data, the
// states without bills, and the four languages. `SW_BILLS_TODAY=<bundle of the base>` adds the "today" pictures of the same resident.
//   npm run build:resident && npx playwright test -c playwright.resident-bills.config.ts --workers=1
// Pictures: docs/design/evidence/RESIDENT-BILLS-UI-2800/ (invented data only).
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.env.SW_BILLS_OUT ?? path.resolve(HERE, '../../docs/design/evidence/RESIDENT-BILLS-UI-2800');
const BUNDLE = [process.env.SW_RESIDENT_BUNDLE, path.resolve(HERE, '../dist-resident'), path.resolve(HERE, '../../smplwise_vms/www-resident')]
  .find((d) => d && fs.existsSync(path.join(d, 'index.html')));
const TODAY_BUNDLE = process.env.SW_BILLS_TODAY;
/** pictures for the owner from a Windows computer: its font has no Hebrew at the titles' weight (800) and draws them in another face, which no
 * phone does; `SW_BILLS_TITLES=700` draws the titles one step lighter, on "today" and "after" alike */
const TITLES = process.env.SW_BILLS_TITLES;
const ORIGIN = 'https://res-demo.arx.example.test';
const HEADERS = {
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'; manifest-src 'none'",
  'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'cache-control': 'no-store',
};
const TYPES: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
type Lang = 'he' | 'en' | 'ar' | 'ru';

test.skip(!BUNDLE, 'the residents\' page is not built here (npm run build:resident)');

interface Gate {
  lang: Lang;
  bundle: string;
  /** null: this person has no bills (the module is off, or nobody billed him): the gate's uniform 404 */
  bills: Bills | null;
  usage: Usage;
  /** a bill's own answer, by its id; without one it adds up from the row */
  lines?: Record<string, Bill>;
  billsDown: boolean;
  gone: Set<string>;
  charges: unknown[];
  chargesOff: boolean;
  calls: string[];
  bodies: Array<{ route: string; body: Record<string, unknown> }>;
}
const APT = { he: 'דירה 23', en: 'Apartment 23', ar: 'شقة 23', ru: 'Квартира 23' };
const COMMITTEE = [{ id: 'r-jan', title: 'ועד בית - ינואר', amount_minor: 25000, currency: 'ILS', due_date: '2027-01-20', period: '2027-01', state: 'unpaid', can_report: true, notice: null, unit: '23', unit_name: APT, building: 'מגדל האלה' }];
const newGate = (over: Partial<Gate> = {}): Gate => ({
  lang: 'he', bundle: BUNDLE!, bills: STORY, usage: USAGE, billsDown: false, gone: new Set(), charges: COMMITTEE, chargesOff: false, calls: [], bodies: [], ...over,
});

const json = (route: Route, status: number, body: unknown) => route.fulfill({ status, headers: { ...HEADERS, 'content-type': 'application/json' }, body: JSON.stringify(body) });

async function serve(page: Page, gate: Gate): Promise<void> {
  let session: string | null = null;
  const he = gate.lang === 'he';
  await page.route(`${ORIGIN}/**`, async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname;
    if (p === '/home/' || p === '/home/d') return route.fulfill({ status: 200, headers: { ...HEADERS, 'content-type': 'text/html; charset=utf-8' }, body: fs.readFileSync(path.join(gate.bundle, 'index.html')) });
    const asset = /^\/home\/assets\/([^/]+)$/.exec(p);
    if (asset) {
      gate.calls.push(`asset ${asset[1]}`);
      const file = path.join(gate.bundle, 'assets', asset[1]);
      if (!fs.existsSync(file)) return json(route, 404, { code: 'not_found' });
      return route.fulfill({ status: 200, headers: { ...HEADERS, 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }, body: fs.readFileSync(file) });
    }
    if (!p.startsWith('/home/api/')) return json(route, 404, { code: 'not_found' });
    const name = `${req.method()} ${p.slice('/home/api'.length)}`;
    gate.calls.push(name);
    const body = req.postData() ? JSON.parse(req.postData()!) as Record<string, unknown> : null;
    if (body) gate.bodies.push({ route: name, body });
    if (name === 'POST /session') {
      session = 's1';
      return json(route, 200, { session, expires_in: 900, device_id: 'd1' });
    }
    if (req.headers()['x-gate-session'] !== session) return json(route, 401, { code: 'session_required' });
    if (name.includes('/bills')) {
      if (gate.billsDown) return json(route, 503, { code: 'busy', retry_after_s: 1 });
      const d = gate.bills;
      if (!d) return json(route, 404, { code: 'not_found' });
      if (name === 'GET /bills') return json(route, 200, d);
      if (name === 'GET /bills/usage') return json(route, 200, gate.usage);
      const one = /^(GET|POST) \/bills\/(electricity|water)\/([^/]+)(?:\/(file|file\/en|report))?$/.exec(name);
      const b = d.items.find((x) => x.kind === one?.[2] && x.id === one?.[3]);
      if (!one || !b || gate.gone.has(b.id)) return json(route, 404, { code: 'not_found' });
      if (one[4]?.startsWith('file')) return route.fulfill({ status: 200, headers: { ...HEADERS, 'content-type': 'application/pdf' }, body: '%PDF-1.7 invented' });
      if (one[4] === 'report') {
        const now: BillRow = { ...b, report: { state: 'waiting', on: TODAY }, can_report: false };
        gate.bills = { ...d, items: d.items.map((x) => (x === b ? now : x)) };
        return json(route, 200, { bill: now });
      }
      return json(route, 200, gate.lines?.[b.id] ?? billOf(b));
    }
    switch (name) {
      case 'GET /me':
        return json(route, 200, {
          device: { id: 'd1', kind: 'browser', label: 'Android · Chrome', paired_at: '2026-06-12T09:00:00Z' },
          cards: [{ id: 'c1', name: he ? 'דנה לוי' : 'Dana Levi', role: 'tenant', building: he ? 'מגדל האלה' : 'Oak Tower', unit: '23', unit_name: APT, lang: gate.lang }],
          consent: { asked: false, answer: 'yes' }, consent_editable: true, new_devices: 0, features: ['messages', 'inquiries', 'payments', 'bills'],
        });
      case 'GET /messages':
        return json(route, 200, { messages: [{ id: 'm1', title: he ? 'ניקוי חדר המדרגות' : 'Stairwell cleaning', body: he ? 'ביום רביעי בין 09:00 ל-12:00.' : 'Wednesday from 09:00 to 12:00.', urgent: false,
          author: 'management', building: he ? 'מגדל האלה' : 'Oak Tower', sent_at: '2027-01-10T09:00:00Z', read: true, read_at: '2027-01-10T10:00:00Z', reminded_at: null }], next: null });
      case 'GET /charges':
        return gate.chargesOff ? json(route, 404, { code: 'not_found' }) : json(route, 200, { charges: gate.charges, can_report: true });
      case 'GET /inquiries':
        return json(route, 200, { inquiries: [], options: [{ card_id: 'c1', building: 'מגדל האלה', unit: '23', unit_name: APT, to: ['management'] }], photo: false, unread: 0 });
      default:
        return json(route, 404, { code: 'not_found' });
    }
  });
}

async function open(page: Page, gate: Gate): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.clock.setFixedTime(new Date(`${TODAY}T10:00:00+02:00`));
  await page.addInitScript(() => {
    (window as unknown as { __csp: string[] }).__csp = [];
    document.addEventListener('securitypolicyviolation', (e) => (window as unknown as { __csp: string[] }).__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  await serve(page, gate);
  await page.goto(`${ORIGIN}/home/`);
  await expect(page.locator('[data-screen="home"]')).toBeVisible({ timeout: 30_000 });
  if (gate.lang === 'ar' || gate.lang === 'ru') { // these two are picked by the resident, in the settings
    await page.locator('nav.tabs [data-tab="settings"]').click();
    await page.locator(`[data-action="lang-${gate.lang}"]`).click();
  }
  await expect(page.locator('html')).toHaveAttribute('lang', gate.lang);
  if (gate.lang === 'ar' || gate.lang === 'ru') await page.locator('nav.tabs [data-tab="home"]').click();
  return errors;
}

/** Fits the screen, every control is a finger wide, and the gate's CSP refused nothing; then the picture (the whole page). */
async function shot(page: Page, info: TestInfo, name: string, full = true): Promise<void> {
  const r = await page.evaluate((width) => {
    const small: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('main button, main a'))) {
      const b = el.getBoundingClientRect();
      if (b.width > 0 && (b.height < 44 || (!el.classList.contains('bl-bar') && b.width < 44))) small.push(`${el.textContent?.trim().slice(0, 24)} ${Math.round(b.width)}x${Math.round(b.height)}`);
    }
    const cut: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('main *'))) if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== 'visible') cut.push(`${el.className} ${el.scrollWidth}>${el.clientWidth}`);
    // the digits of a sum and of a reading stay whole on one line (its unit may go below), and no name is written over the sum beside it
    const split: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('.bl-sum bdi, .bl-facts b.num bdi, .bl-big bdi'))) {
      const words = el.firstChild as Text;
      const at = /[-\d.,]+/.exec(words.data);
      if (!at) continue;
      const digits = document.createRange();
      digits.setStart(words, at.index);
      digits.setEnd(words, at.index + at[0].length);
      if (new Set(Array.from(digits.getClientRects()).map((b) => Math.round(b.top))).size > 1) split.push(words.data.trim());
    }
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('.bl-row .grow, .bl-facts span'))) if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline') split.push(`${el.textContent!.trim().slice(0, 40)} ${el.scrollWidth}>${el.clientWidth}`);
    // (a phone widens its window to what sticks out: the screen's own width is the measure)
    return { side: document.documentElement.scrollWidth - width, small, cut, split, csp: (window as unknown as { __csp: string[] }).__csp };
  }, page.viewportSize()!.width);
  fs.mkdirSync(OUT, { recursive: true });
  // the whole page: a taller screen, not Playwright's `fullPage` (it draws the page's sticky header in the middle of the picture)
  if (TITLES) await page.evaluate((w) => { const s = new CSSStyleSheet(); s.replaceSync(`h1,h2,.section-title{font-weight:${w}!important}`); document.adoptedStyleSheets = [...document.adoptedStyleSheets, s]; }, TITLES);
  const size = page.viewportSize()!;
  const tall = full ? await page.evaluate(() => document.documentElement.scrollHeight) : 0;
  const y = await page.evaluate(() => window.scrollY);
  if (tall > size.height) await page.setViewportSize({ width: size.width, height: tall });
  await page.screenshot({ path: path.join(OUT, `${name}-${info.project.name}.png`), animations: 'disabled' });
  if (tall > size.height) {
    await page.setViewportSize(size);
    await page.evaluate((top) => window.scrollTo(0, top), y);
  }
  expect(r.side, `${name}: no sideways scroll`).toBeLessThanOrEqual(0);
  expect(r.small, `${name}: touch targets`).toEqual([]);
  expect(r.cut, `${name}: nothing is cut`).toEqual([]);
  expect(r.split, `${name}: a sum on one line, and no name over it`).toEqual([]);
  expect(r.csp, `${name}: no CSP refusal`).toEqual([]);
}
const tap = (page: Page, sel: string) => page.locator(sel).first().click();
const PAYMENTS = 'nav.tabs [data-tab="payments"]';

test('today: the same resident on the page as it is now', async ({ page }, info) => {
  test.skip(!TODAY_BUNDLE, 'SW_BILLS_TODAY names no bundle');
  await open(page, newGate({ bundle: TODAY_BUNDLE! }));
  await expect(page.locator('[data-item="m1"]')).toBeVisible();
  await shot(page, info, 'today-home', false);
  await tap(page, PAYMENTS);
  await expect(page.locator('[data-screen="payments"] .card')).toBeVisible();
  await shot(page, info, 'today-payments', false);
});

for (const lang of ['he', 'en'] as const) {
  test(`${lang}: from home to a bill, "I paid", the file, the list, the consumption`, async ({ page }, info) => {
    const gate = newGate({ lang });
    const errors = await open(page, gate);
    await expect(page.locator('[data-card="bills"] [data-bill]')).toHaveCount(3);
    await shot(page, info, `${lang}-1-home`, false);
    // a bill opens on its own screen, at its top, with the focus on its name; back goes home
    await tap(page, '[data-bill="e202612"]');
    await expect(page.locator('.bl-facts')).toBeVisible();
    await expect(page.locator('[data-bills-head]')).toBeFocused();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await shot(page, info, `${lang}-2-bill`);
    const file = page.waitForEvent('download');
    await tap(page, '[data-action="bill-file"]');
    // BILL-PDF-ENGLISH-2810: the file of the page's language first, the other one beside it
    const names = ['bill-2026-12-1007.pdf', 'bill-2026-12-1007-en.pdf'];
    expect((await file).suggestedFilename()).toBe(names[lang === 'he' ? 0 : 1]);
    const other = page.waitForEvent('download');
    await tap(page, '[data-action="bill-file-other"]');
    expect((await other).suggestedFilename()).toBe(names[lang === 'he' ? 1 : 0]);
    await tap(page, '[data-action="bill-paid"]');
    await tap(page, '[data-means="transfer"]');
    await shot(page, info, `${lang}-3-paid-ask`, false);
    await tap(page, '[data-action="bill-paid-confirm"]');
    await expect(page.locator('[data-said]')).toBeVisible();
    expect(gate.bodies.filter((b) => b.route === 'POST /bills/electricity/e202612/report').map((b) => b.body.means)).toEqual(['transfer']);
    await shot(page, info, `${lang}-4-paid-sent`, false);
    await tap(page, '[data-action="bills-back"]');
    await expect(page.locator('[data-screen="home"]')).toBeVisible();
    await expect(page.locator('[data-card="bills"] [data-bill="e202612"]')).toHaveCount(0); // told: it asks for nothing now
    // the payments tab: the bills above the committee's rows
    await tap(page, PAYMENTS);
    await expect(page.locator('[data-screen="payments"] .card')).toHaveCount(2);
    await shot(page, info, `${lang}-5-payments`);
    await tap(page, '[data-action="bills-all"]');
    await shot(page, info, `${lang}-6-list`);
    // the corrected bill: what was paid and what is right, nothing to pay; back returns to the list where it was
    const from = page.locator('[data-view="list"] [data-bill="w202607"]');
    await from.evaluate((el) => el.scrollIntoView({ block: 'center' })); // clear of the bar at the bottom: the tap itself scrolls nothing
    const y = await page.evaluate(() => window.scrollY);
    await from.click();
    await expect(page.locator('[data-card="details"]')).toBeVisible();
    await shot(page, info, `${lang}-6b-paid`);
    await tap(page, '[data-action="bills-back"]');
    expect(Math.abs(await page.evaluate(() => window.scrollY) - y)).toBeLessThan(4);
    await tap(page, '[data-view="list"] [data-bill="e202611"]');
    await expect(page.locator('[data-note="corrected"]')).toBeVisible();
    await expect(page.locator('.bl-facts')).toBeVisible();
    await expect(page.locator('[data-action="bill-paid"]')).toHaveCount(0);
    await shot(page, info, `${lang}-7-corrected`);
    await tap(page, '[data-action="bills-back"]');
    await tap(page, '[data-action="bills-use"]');
    await expect(page.locator('.bl-bars')).toHaveCount(2);
    await shot(page, info, `${lang}-8-use`);
    await tap(page, '[data-card="use-electricity-u23"] [data-month="2027-01"]');
    await shot(page, info, `${lang}-9-use-running`);
    expect(errors).toEqual([]);
  });
}

test('the page without bills is the page as it was: no card, no part loaded; the download page loads its own part only', async ({ page }, info) => {
  const gate = newGate({ bills: null });
  await open(page, gate);
  await expect(page.locator('[data-item="m1"]')).toBeVisible();
  await expect(page.locator('[data-card="bills"]')).toHaveCount(0);
  await tap(page, PAYMENTS);
  await expect(page.locator('[data-screen="payments"] .card')).toHaveCount(1);
  expect(gate.calls.filter((c) => /asset (bills|download-page)-/.test(c))).toEqual([]);
  await shot(page, info, 'state-none', false);
  await page.goto('about:blank');
  await page.goto(`${ORIGIN}/home/d#AbCdEfGhIjKlMnOpQrStUvWxYz012345`);
  await expect(page.locator('[data-download-page]')).toBeVisible();
  expect(gate.calls.filter((c) => /asset download-page-/.test(c)).length).toBeGreaterThan(0);
  expect(gate.calls.filter((c) => /asset bills-/.test(c))).toEqual([]);
});

test('states: no answer, no bills yet, all paid, a cancelled bill, moved out, the committee keeps no payments', async ({ page }, info) => {
  const gate = newGate({ billsDown: true, charges: [] });
  await open(page, gate);
  await expect(page.locator('[data-item="m1"]')).toBeVisible();
  await expect(page.locator('[data-card="bills"]')).toHaveCount(0); // home does not tell of what this phone does not know
  await tap(page, PAYMENTS);
  await expect(page.locator('[data-card="bills"] [data-action="retry"]')).toBeVisible();
  await shot(page, info, 'state-no-answer', false);
  gate.billsDown = false;
  gate.bills = bills([]);
  gate.usage = { items: [] };
  await tap(page, '[data-card="bills"] [data-action="retry"]');
  await expect(page.locator('[data-action="bills-use"]')).toBeVisible();
  await shot(page, info, 'state-empty', false);
  await tap(page, '[data-action="bills-use"]');
  await expect(page.locator('.empty')).toBeVisible();

  const next = async (over: Partial<Gate>) => {
    Object.assign(gate, over);
    await page.reload(); // (the page opens on the tab it was left on)
    await expect(page.locator('nav.tabs')).toBeVisible();
    await tap(page, PAYMENTS);
    await expect(page.locator('[data-card="bills"]')).toBeVisible();
  };
  await next({ bills: STORY, gone: new Set(['e202612']) });
  await tap(page, '[data-bill="e202612"]');
  await expect(page.locator('[data-gone]')).toBeVisible();
  await shot(page, info, 'state-gone', false);

  await next({ bills: bills([row('electricity', '2026-12'), row('water', '2026-12')]), gone: new Set(), chargesOff: true });
  await expect(page.locator('[data-screen="payments"] .card')).toHaveCount(1);
  await shot(page, info, 'state-all-paid', false);

  const last = toPay('electricity', '2026-12', '2027-01-05', { period: { start: '2026-12-01', end: '2026-12-20' } });
  await next({ bills: bills([last, row('electricity', '2026-11')], { until: '2026-12-20' }), lines: { [last.id]: billOf(last, { how_to_pay: HOW }) }, usage: USAGE });
  await tap(page, '[data-action="bills-all"]');
  await shot(page, info, 'state-left', false);
  await tap(page, '[data-bill="e202612"]');
  await expect(page.locator('[data-card="how"]')).toBeVisible();
  await shot(page, info, 'state-left-bill');
});

/** Text at 200%. The four icon frames of the page's own bar (nav.tabs, 3.5rem each) are wider than a phone - so before the bills too, and not theirs to
 * settle; the bar is clipped here, so that what is measured is the bills. */
const large = (page: Page) => page.evaluate(() => { const s = new CSSStyleSheet(); s.replaceSync('html{font-size:200%!important}nav.tabs{overflow:hidden}'); document.adoptedStyleSheets = [...document.adoptedStyleSheets, s]; });

test('worst case: long names, amounts in the millions, two units, two meters, thirteen months, text at 200%', async ({ page }, info) => {
  const flat = placeOf('u128', 'דירה 128 - אגף צפוני, קומה 27');
  const shop = placeOf('u3', 'חנות "פרחי אלכסנדרה ואחיותיה"', undefined, 'shop');
  const big = bills([
    toPay('electricity', '2026-12', '2026-12-31', { id: 'x1', places: [shop], total: '1284319.55', quantity: '2140532.601', number: '2026-12-1007-CORRECTED-0000017/2', period: { start: '2026-12-03', end: '2026-12-29' }, report: { state: 'declined', on: '2027-01-02' } }),
    toPay('water', '2026-12', TODAY, { id: 'x2', places: [flat], total: '0.05', quantity: '0.004' }),
    corrected('electricity', '2026-11', { id: 'x3', places: [shop], total: '1184319.55', corrected: { number: '2026-11-1007-CORRECTED-0000017/2', paid_total: '1284319.55', paid_on: '2026-12-14', difference: '', settles: null } }),
    ...Array.from({ length: 40 }, (_, i) => row(i % 2 ? 'water' : 'electricity', `${2026 - Math.floor(i / 12)}-${String(12 - (i % 12)).padStart(2, '0')}`, { id: `o${i}`, places: [i % 3 ? flat : shop] })),
  ], { more: true, unbilled: [{ kind: 'electricity', places: [shop], period: { start: '2026-12-30', end: '2026-12-31' } }] });
  const year = Array.from({ length: 13 }, (_, i) => `${i < 12 ? 2026 : 2027}-${String((i % 12) + 1).padStart(2, '0')}`);
  const use = (place: BillPlace, k: number): Usage['items'][number] => ({ kind: 'electricity', unit: 'kwh', places: [place], months: year.map((month, i) => ({
    month, period: { start: `${month}-01`, end: month === '2027-01' ? TODAY : `${month}-${String(new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate())}` },
    quantity: i === 4 ? null : String(k * (i === 7 ? 0 : 400 + ((i * 97) % 380))), complete: i !== 4 && i !== 9 })) });
  const gate = newGate({ bills: big, usage: { items: [use(shop, 2911.37), use(flat, 1)] } });
  await open(page, gate);
  await expect(page.locator('[data-card="bills"]')).toBeVisible();
  await shot(page, info, 'worst-home');
  await tap(page, '[data-bill="x1"]');
  await expect(page.locator('.bl-facts')).toBeVisible();
  await shot(page, info, 'worst-bill');
  await tap(page, '[data-action="bills-back"]');
  await tap(page, '[data-action="bills-all"]');
  await shot(page, info, 'worst-list');
  await tap(page, '[data-action="bills-use"]');
  await expect(page.locator('.bl-bars')).toHaveCount(2);
  await shot(page, info, 'worst-use');
  await large(page);
  await shot(page, info, 'worst-use-200');
  await tap(page, '[data-action="bills-back"]');
  await shot(page, info, 'worst-home-200');
  await tap(page, '[data-bill="x1"]');
  await expect(page.locator('.bl-facts')).toBeVisible();
  await tap(page, '[data-action="bill-paid"]');
  await expect(page.locator('[data-means]')).toHaveCount(5);
  await shot(page, info, 'worst-bill-200');
});

test('worst case: names without a space, a bill by hours with fourteen lines, a reading in the millions', async ({ page }, info) => {
  const [he, en] = [placeOf('u304', 'חדר304/אגףמזרחי/כניסהמהחצרהאחורית', undefined, 'office'), placeOf('u1204', 'Suite1204EastWingRearCourtyardEntranceB', undefined, 'office')];
  const long = toPay('electricity', '2026-12', '2027-01-20', { id: 'h1', places: [he], total: '147236.98' });
  const d = bills([long, toPay('electricity', '2026-11', '2027-01-20', { id: 'h2', places: [en] }), row('water', '2026-12', { id: 'h3', places: [placeOf('u7', 'דירה 7')], receipt: { paid_on: '2027-01-08', total: '1284310.55', name: 'Bartholomew Fitzgerald-Montgomery III, Northwind Industries Holdings', means: 'transfer' } })]);
  const gate = newGate({ bills: { ...d, unbilled: [{ kind: 'electricity', places: [en], period: { start: '2026-12-30', end: '2026-12-31' } }] }, usage: { items: USAGE.items.map((u, k) => ({ ...u, places: [k ? he : en] })) } });
  const base = billOf(long);
  const hours = ['פסגה, חורף, ימי חול 17:00 עד 22:00', 'שפל, חורף', 'גבע, אביב וסתיו, ימי שישי וערבי חג 07:00 עד 20:00'];
  const how = { payee: 'חברתהניהולוהאחזקהשלמגדלהאלהוהסביבהבע״מ', bank: 'Bartholomew Fitzgerald-Montgomery Mutual Savings Bank', branch: '000-0000', account: 'XX00 0000 0000 0000 0000 0000 0000', link: `https://payments.residents-of-the-northern-towers.example.org/${'a'.repeat(120)}`,
    phone: '+972-00-000-0000', text: 'בכל תשלום לכתוב את מספר החשבון ואת מספר הדירה.\n\n'.repeat(9).trim() };
  gate.lines = { h1: { ...base, how_to_pay: how, readings: Array.from({ length: 4 }, (_, i) => ({ start: `8421${i}123.456`, end: `8429${i}123.456` })),
    lines: Array.from({ length: 14 }, (_, i) => ({ ...base.lines[0], label: hours[i % 3], quantity: '112.4', unit_price: '1.7484', amount: i % 2 ? '147236.98' : '196.52', period: i % 4 ? long.period : { start: '2026-12-03', end: '2026-12-29' } })) } };
  await open(page, gate);
  await expect(page.locator('[data-card="bills"]')).toBeVisible();
  await shot(page, info, 'names-home');
  await tap(page, '[data-bill="h1"]');
  await expect(page.locator('[data-card="how"] li')).toHaveCount(6);
  await shot(page, info, 'names-bill');
  await tap(page, '[data-action="bills-back"]');
  await tap(page, '[data-action="bills-all"]');
  await shot(page, info, 'names-list');
  await tap(page, '[data-bill="h3"]');
  await expect(page.locator('[data-card="receipt"]')).toBeVisible();
  await shot(page, info, 'names-receipt');
  await tap(page, '[data-action="bills-back"]');
  await large(page);
  await shot(page, info, 'names-list-200');
  await tap(page, '[data-action="bills-use"]');
  await expect(page.locator('.bl-bars')).toHaveCount(2);
  await shot(page, info, 'names-use-200');
});

for (const lang of ['he', 'en', 'ar', 'ru'] as const) {
  test(`${lang}: how to pay, on a bill to pay and not on a paid one`, async ({ page }, info) => {
    await open(page, newGate({ lang, lines: Object.fromEntries(STORY.items.map((b) => [b.id, billOf(b, { how_to_pay: b.state === 'to_pay' ? HOW : null })])) }));
    await tap(page, `[data-bill="${STORY.items[0].id}"]`);
    await expect(page.locator('[data-card="how"] li')).toHaveCount(6);
    await expect(page.locator('[data-card="how"] a')).toHaveText('pay.example.org');
    await shot(page, info, `${lang}-how-to-pay`);
    await tap(page, '[data-action="bills-back"]');
    await tap(page, '[data-action="bills-all"]');
    await tap(page, `[data-bill="${STORY.items[4].id}"]`);
    await expect(page.locator('[data-card="receipt"]')).toBeVisible();
    await expect(page.locator('[data-card="how"]')).toHaveCount(0);
  });
}

// RESIDENT-BANK-AS-PRINTED-2810: the water bill went out before the management moved to another bank account, and the electricity bill after it; the server
// sends each its own details
for (const lang of ['he', 'en'] as const) {
  test(`${lang}: how to pay, two bills around a change of the bank account`, async ({ page }, info) => {
    const [fresh, older] = STORY.items.filter((b) => b.state === 'to_pay');
    const moved = { ...HOW, bank: 'בנק אחר לדוגמה', branch: '111', account: '34-1111111' };
    await open(page, newGate({ lang, lines: { [fresh.id]: billOf(fresh, { how_to_pay: moved }), [older.id]: billOf(older, { how_to_pay: HOW }) } }));
    const how = page.locator('[data-card="how"]');
    await tap(page, '[data-action="bills-all"]');
    await tap(page, `[data-bill="${older.id}"]`);
    await expect(how).toContainText('12-0000000');
    await expect(how).not.toContainText('34-1111111');
    await shot(page, info, `${lang}-bank-older-bill`);
    await tap(page, '[data-action="bills-back"]');
    await tap(page, `[data-bill="${fresh.id}"]`);
    await expect(how).toContainText('34-1111111');
    await expect(how).not.toContainText('12-0000000');
    await shot(page, info, `${lang}-bank-newer-bill`);
  });

  test(`${lang}: today: the older of the two bills as the server answered it before, with the details of now`, async ({ page }, info) => {
    test.skip(!process.env.SW_BANK_TODAY, 'a picture for comparison only: SW_BANK_TODAY=1');
    const older = STORY.items.filter((b) => b.state === 'to_pay')[1];
    await open(page, newGate({ lang, lines: { [older.id]: billOf(older, { how_to_pay: { ...HOW, bank: 'בנק אחר לדוגמה', branch: '111', account: '34-1111111' } }) } }));
    await tap(page, '[data-action="bills-all"]');
    await tap(page, `[data-bill="${older.id}"]`);
    await expect(page.locator('[data-card="how"]')).toContainText('34-1111111');
    await shot(page, info, `${lang}-bank-older-bill-today`);
  });
}

for (const lang of ['ar', 'ru'] as const) {
  test(`${lang}: the bill and the consumption in the resident's language`, async ({ page }, info) => {
    await open(page, newGate({ lang }));
    await expect(page.locator('[data-card="bills"] [data-bill]')).toHaveCount(3);
    // a Russian date carries no "г.": on a phone it falls alone to the next line (here and not in a unit test: it needs the loaded pack)
    if (lang === 'ru') await expect(page.locator('[data-card="bills"]')).toContainText('декабрь 2026');
    expect(await page.locator('[data-card="bills"]').innerText()).not.toMatch(/20\d\d\sг\./);
    await shot(page, info, `${lang}-1-home`, false);
    await tap(page, '[data-bill="e202611"]');
    await expect(page.locator('.bl-facts')).toBeVisible();
    expect(await page.locator('main').innerText(), 'no Hebrew word is left').not.toMatch(/[א-ת]{2,}/);
    await shot(page, info, `${lang}-7-corrected`);
    await tap(page, '[data-action="bills-back"]');
    await tap(page, '[data-action="bills-use"]');
    await expect(page.locator('.bl-bars')).toHaveCount(2);
    await shot(page, info, `${lang}-8-use`);
  });
}

// BILL-CORRECTION-PAID-2810: by the setting of the office the same bill is one to pay, with its day, and the difference stays beside it
for (const lang of ['he', 'en', 'ar', 'ru'] as const) {
  test(`${lang}: a corrected bill that is to pay keeps the difference`, async ({ page }, info) => {
    const b = correctedToPay('electricity', '2026-11');
    await open(page, newGate({ lang, bills: bills([b, row('water', '2026-11')]), lines: { [b.id]: billOf(b, { how_to_pay: HOW }) } }));
    await tap(page, `[data-bill="${b.id}"]`);
    await expect(page.locator('[data-card="bill"] .bl-due')).toBeVisible();
    await expect(page.locator('[data-difference="refund"]')).toHaveText(b.corrected!.settles![lang]);
    await expect(page.locator('[data-action="bill-paid"]')).toBeVisible();
    await expect(page.locator('[data-card="how"]')).toBeVisible();
    await shot(page, info, `${lang}-7b-corrected-to-pay`);
  });
}

/** A sum as the page writes it: Russian has a comma before the agorot. */
const sumIn = (lang: Lang, sum: string): string => (lang === 'ru' ? sum.replace('.', ',') : sum);

// BILL-CREDIT-NEXT-2830: what was overpaid on the bill before it came off this one; the bill is whole, and the rest is asked for
for (const lang of ['he', 'en', 'ar', 'ru'] as const) {
  test(`${lang}: a bill that a credit came off asks for the rest and says why`, async ({ page }, info) => {
    const b = toPay('electricity', '2026-12', '2027-01-20', { total: '424.80', credit: '10.00', received: '0.00', left: '414.80' });
    await open(page, newGate({ lang, bills: bills([b]), lines: { [b.id]: billOf(b, { how_to_pay: HOW }) } }));
    await tap(page, `[data-bill="${b.id}"]`);
    await expect(page.locator('.bl-big')).toContainText(sumIn(lang, '414.80'));
    await expect(page.locator('[data-note="credit"]')).toContainText(sumIn(lang, '424.80'));
    await expect(page.locator('[data-note="credit"]')).toContainText(sumIn(lang, '10.00'));
    await expect(page.locator('[data-note="part"]')).toHaveCount(0);
    await shot(page, info, `${lang}-7e-credit`);
  });
}

// BILL-PAID-AMOUNT-2830: a part was received, so the rest is asked for by the same day; then the management took the payment back, and why is not said
for (const lang of ['he', 'en', 'ar', 'ru'] as const) {
  test(`${lang}: a bill that was paid in part asks for the rest, and one whose payment was cancelled says so`, async ({ page }, info) => {
    const part = toPay('electricity', '2026-12', '2027-01-20', { total: '100.00', received: '40.00', received_on: '2027-01-08', left: '60.00' });
    const back = toPay('water', '2026-12', '2027-01-20', { total: '80.00', received: '0.00', left: '80.00', payment_cancelled: true });
    await open(page, newGate({ lang, bills: bills([part, back]), lines: { [part.id]: billOf(part, { how_to_pay: HOW }), [back.id]: billOf(back, { how_to_pay: HOW }) } }));
    await expect(page.locator(`[data-bill="${part.id}"] .bl-sum`)).toContainText(sumIn(lang, '60.00'));
    await tap(page, `[data-bill="${part.id}"]`);
    await expect(page.locator('.bl-big')).toContainText(sumIn(lang, '60.00'));
    await expect(page.locator('[data-note="part"]')).toContainText(sumIn(lang, '40.00'));
    await expect(page.locator('[data-note="part"]')).toContainText(sumIn(lang, '100.00'));
    await expect(page.locator('[data-action="bill-paid"]')).toBeVisible();
    await shot(page, info, `${lang}-7c-part`);
    await tap(page, '[data-action="bills-back"]');
    await tap(page, `[data-bill="${back.id}"]`);
    await expect(page.locator('[data-note="taken-back"]')).toBeVisible();
    await expect(page.locator('[data-note="part"]')).toHaveCount(0);
    await shot(page, info, `${lang}-7d-taken-back`);
  });
}

// RESIDENT-BILLS-TURNOVER-HOUR-2810: a home that passed on inside a day. The hour stands beside its own day, on the smallest phone and with the text
// at twice its size too, and a month that the hour cuts is not compared with a whole one.
for (const lang of ['he', 'en', 'ar', 'ru'] as Lang[]) {
  test(`${lang}: the hour of a turnover on the bills and on the consumption`, async ({ page }, info) => {
    test.skip((lang === 'ar' || lang === 'ru') && info.project.name !== 'phone-360', 'the longest words on the smallest phone');
    const first = toPay('electricity', '2026-12', '2027-01-20', { period: { start: '2026-12-05', end: '2026-12-31', start_time: '14:00' } });
    const oneDay = row('electricity', '2026-11', { period: { start: '2026-11-30', end: '2026-11-30', start_time: '10:00', end_time: '16:00' } });
    const [use] = USAGE.items;
    const cut = { start_time: '14:00' };
    const gate = newGate({
      lang, bills: bills([first, oneDay], { since: '2026-11-30', unbilled: [{ kind: 'water', places: first.places, period: { start: '2026-12-05', end: '2026-12-31', ...cut } }] }),
      usage: { items: [{ ...use, months: use.months.slice(-2).map((m) => (m.month === '2026-12' ? { ...m, period: { start: '2026-12-05', end: '2026-12-31', ...cut } } : m)) }] },
    });
    await open(page, gate);
    await expect(page.locator(`[data-bill="${first.id}"]`)).toContainText('14:00');
    await tap(page, `[data-bill="${first.id}"]`);
    await expect(page.locator('.bl-facts li').first()).toContainText('14:00');
    await shot(page, info, `hour-${lang}-1-bill`);
    await tap(page, '[data-action="bills-back"]');
    await tap(page, PAYMENTS);
    await tap(page, '[data-action="bills-all"]');
    await expect(page.locator(`[data-bill="${oneDay.id}"]`)).toContainText('10:00 - 16:00');
    await shot(page, info, `hour-${lang}-2-list`);
    await tap(page, '[data-action="bills-back"]');
    await tap(page, '[data-action="bills-use"]');
    await expect(page.locator('.bl-big')).toBeVisible();
    await expect(page.locator('[aria-live="polite"]')).toContainText('14:00');
    await shot(page, info, `hour-${lang}-3-use`);
    await large(page);
    await shot(page, info, `hour-${lang}-4-use-200`);
  });
}

test.describe('dark', () => {
  test.use({ colorScheme: 'dark' });
  test('the bill and the consumption on a dark phone', async ({ page }, info) => {
    await open(page, newGate());
    await tap(page, '[data-bill="e202611"]');
    await expect(page.locator('.bl-facts')).toBeVisible();
    await shot(page, info, 'dark-7-corrected');
    await tap(page, '[data-action="bills-back"]');
    await tap(page, PAYMENTS);
    await tap(page, '[data-action="bills-use"]');
    await expect(page.locator('.bl-bars')).toHaveCount(2);
    await shot(page, info, 'dark-8-use');
  });
});

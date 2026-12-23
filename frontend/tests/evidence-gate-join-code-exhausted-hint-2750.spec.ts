import { test, expect, type Page, type Route } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock } from './generator-mocks';
import { gotoApp } from './helpers/app-ready';
import { settle } from './helpers/settle';

// GATE-JOIN-CODE-EXHAUSTED-HINT-2750: the resident card tells the system administrator that the tries of the number's join code are
// spent (#/tenants/residents), every project (desktop 1440x900, tablet 1024x768, phone 390x844), against a mocked API: when the devices
// view names the closed reason `pairing.join_code = "spent"`, the join-code row says "the tries are used up, make a new code" in place of
// its general text, beside the existing "make" key, in the same one row (the card fills its panel); a new code takes the row back;
// no reason, the usual row; the English text; nothing scrolls in the control screen and the text is not cut. Invented data only.

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '../../docs/design/evidence/GATE-JOIN-CODE-EXHAUSTED-HINT-2750');
const NOW = '2026-12-19T10:00:00Z';
const HELD_UNTIL = '2026-12-20T08:30:00Z'; // 20.12 10:30 in the specs' zone (Asia/Jerusalem)
const CODE = '482913';
const HE_SPENT = 'הניסיונות נוצלו, צרו קוד חדש';
const EN_SPENT = 'Tries used up, make a new code';
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

interface Opts {
  /** the devices view names the reason (default true) */
  spent?: boolean;
  /** the server still says spent after a new code - the code was made in the same second as the stranger's attempt (review J-3) */
  spentAfterMake?: boolean;
  lang?: 'en';
}

const unit = (id: string, floor: string, label: string, cards: number) =>
  ({ id, floor_id: floor, label, kind: 'apartment', entrance: '', sort_order: 0, cards, state: cards ? 'occupied' : 'empty', revision: 1 });

const STRUCTURE = {
  building_id: 'b-sea', revision: 'r1',
  floors: [
    { id: 'f3', name: 'קומה 3', level: 3, units: [unit('u3-1', 'f3', '5', 2), unit('u3-2', 'f3', '6', 0)] },
    { id: 'f2', name: 'קומה 2', level: 2, units: [unit('u2-1', 'f2', '3', 1)] },
  ],
};

function cardOf(id: string, name: string, consent: 'no' | 'yes') {
  return {
    id, unit_id: 'u3-1', name, role: 'tenant', phone_masked: id === 'c-held' ? '••••••01' : '••••••02', wa_consent: consent,
    app: { state: 'none', link_sent_at: null, devices: 0 }, lives_from: null, lives_until: null, lang: 'he', revision: 3,
  };
}

async function install(page: Page, o: Opts = {}) {
  const calls = { joins: [] as string[], deviceReads: 0 };
  let spent = o.spent ?? true;
  await page.clock.setFixedTime(new Date(NOW));
  await installGeneratorMock(page, { perms: ['tenants.view', 'tenants.manage', 'tenants.reveal', 'system.configure', 'notices.view'], count: 0,
    modules: { tickets: false, notices: true, tenants: true, tenants_kind: 'residential' } as unknown as { tickets: boolean } });
  if (o.lang === 'en') {
    await page.addInitScript(() => { try { localStorage.setItem('sw.ui.lang', 'en'); } catch { /* about:blank has no storage */ } });
    await page.route('**/api/v1/me/prefs', (r) => json(r, { prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'], updated_at: null }));
  }
  const cards = () => [cardOf('c-held', 'דנה לוי', 'no'), cardOf('c-free', 'אלי מזרחי', 'yes')];
  const detail = (c: ReturnType<typeof cardOf>) => ({
    ...c, building_id: 'b-sea', floor_id: 'f3', phone_confirmed: false, wa_consent_via: 'management', marketing_consent: 'unknown',
    link_sent_count: 0, created_at: '2026-12-01T08:00:00Z', updated_at: '2026-12-01T08:00:00Z', note: '',
    pairing_blocked_until: c.id === 'c-held' ? HELD_UNTIL : null,
  });
  await page.route('**/api/v1/tenants/**', async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    const m = req.method();
    if (p === 'tenants/summary') {
      return json(route, { kind: 'residential', can: { view: true, manage: true, structure: true, phones: true, file: false, file_export: false, reveal: true, messages_send: false,
        messages_urgent: false, receipts: false, inbox: false, inbox_committee: false, payments_view: false, payments_manage: false, committee: false, configure: false },
      buildings: [{ id: 'b-sea', name: 'מגדל הים', site_id: 's1', site_name: 'האתר', kind: 'residential', floors: 2, units: 3, cards: 3, committee: false, can_manage: true, sees_phones: true }] });
    }
    if (p === 'tenants/buildings/b-sea/structure') return json(route, STRUCTURE);
    if (p === 'tenants/buildings/b-sea/residents') {
      return json(route, { building_id: 'b-sea', limits: { phones_per_unit: 12, devices_per_phone: 2 }, sees_phones: true, can_manage: true, committee: false,
        counts: { units: 3, cards: 3, app: 0, wa: 1, none: 2, link_sent: 0, former: 0 }, floors: STRUCTURE.floors.map((f) => ({ id: f.id, cards: f.units.reduce((n, u) => n + u.cards, 0) })),
        units: [{ id: 'u3-1', reach: 'wa', cards: 2, phones: 2, former: 0 }, { id: 'u3-2', reach: 'empty', cards: 0, phones: 0, former: 0 }, { id: 'u2-1', reach: 'none', cards: 1, phones: 1, former: 0 }] });
    }
    const unitCards = /^tenants\/units\/([^/]+)\/cards$/.exec(p);
    if (unitCards) {
      const un = STRUCTURE.floors.flatMap((f) => f.units).find((x) => x.id === unitCards[1]);
      return json(route, { unit: un, cards: unitCards[1] === 'u3-1' ? cards() : [] });
    }
    const one = /^tenants\/cards\/([^/]+)$/.exec(p);
    if (one && m === 'GET') {
      const c = cards().find((x) => x.id === one[1]);
      return c ? json(route, { card: detail(c) }) : json(route, { code: 'not_found', user_message: 'לא נמצא' }, 404);
    }
    const devices = /^tenants\/cards\/([^/]+)\/devices$/.exec(p);
    if (devices && m === 'GET') {
      calls.deviceReads += 1;
      const isHeld = devices[1] === 'c-held';
      return json(route, { card_id: devices[1], devices: [],
        pairing: { paused: isHeld, paused_until: isHeld ? HELD_UNTIL : null, attempts_today: isHeld ? 4 : 0, last_attempt_at: null,
          join_code: isHeld && spent ? 'spent' : null } });
    }
    const join = /^tenants\/cards\/([^/]+)\/join-code$/.exec(p);
    if (join && m === 'POST') {
      calls.joins.push(join[1]);
      if (!o.spentAfterMake) spent = false; // a new code has its own tries
      return json(route, { code: CODE, minutes: 30, expires_at: '2026-12-19T10:30:00Z', held_until: HELD_UNTIL });
    }
    return json(route, { code: 'not_found', user_message: 'לא נמצא' }, 404);
  });
  return calls;
}

const screenUrl = () => `/?design=a&skin=classic&scheme=light#/tenants/residents`;
const scr = (page: Page) => page.locator('sw-app tenants-residents');
const card = (page: Page) => scr(page).locator('tenants-resident-card');
const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1440) < 900;

async function open(page: Page, calls: { deviceReads: number }, o: Opts = {}) {
  await gotoApp(page, screenUrl());
  await expect(scr(page)).toBeVisible({ timeout: 30_000 });
  if (isPhone(page)) await scr(page).locator('sw-segmented.steps').getByText(o.lang === 'en' ? 'Apartment' : 'הדירה', { exact: true }).click();
  await expect(card(page).locator('[data-tenants-card="c-held"]')).toBeVisible();
  await expect(card(page).locator('[data-pairing-held-until]')).toBeVisible(); // the card is read
  await expect.poll(() => calls.deviceReads).toBeGreaterThan(0); // and its devices view
  await settle(page);
}

/** Nothing in the screen scrolls: not the document, not the screen, not a panel; the card fits its panel; the join row is not cut. */
async function noScroll(page: Page) {
  await settle(page);
  const r = await scr(page).evaluate((host) => {
    const root = host.shadowRoot!;
    const over = (el: Element) => (el as HTMLElement).scrollHeight > (el as HTMLElement).clientHeight + 1 || (el as HTMLElement).scrollWidth > (el as HTMLElement).clientWidth + 1;
    const panels = [...root.querySelectorAll('.panel')].filter((p) => (p as HTMLElement).offsetParent !== null);
    const cardRoot = root.querySelector('tenants-resident-card')?.shadowRoot ?? null;
    const rcard = cardRoot?.querySelector('.rcard') ?? null;
    const value = cardRoot?.querySelector('[data-join-row] .v') ?? null;
    return {
      doc: document.documentElement.scrollHeight - innerHeight, docW: document.documentElement.scrollWidth - innerWidth,
      host: (host as HTMLElement).scrollHeight - (host as HTMLElement).clientHeight,
      panels: panels.filter(over).map((p) => p.getAttribute('data-step') ?? p.className),
      card: rcard ? over(rcard) : false,
      cut: value ? (value as HTMLElement).scrollWidth > (value as HTMLElement).clientWidth + 1 : false,
    };
  });
  expect(r.doc, 'the document does not scroll').toBeLessThanOrEqual(1);
  expect(r.docW, 'no sideways scroll').toBeLessThanOrEqual(1);
  expect(r.host, 'the screen does not scroll').toBeLessThanOrEqual(1);
  expect(r.panels, 'no panel overflows').toEqual([]);
  expect(r.card, 'the card fits its panel').toBe(false);
  expect(r.cut, 'the join row\'s text is not cut').toBe(false);
}

test.describe('GATE-JOIN-CODE-EXHAUSTED-HINT-2750 the card says the join code\'s tries are spent', () => {
  test('spent: the join row says the tries are used up, beside the "make" key; nothing scrolls', async ({ page }) => {
    const calls = await install(page);
    await open(page, calls);
    const row = card(page).locator('[data-join-row]');
    await expect(row.locator('[data-join-spent]')).toHaveText(HE_SPENT);
    await expect(row.locator('[data-join-make]')).toBeVisible();
    await expect(row).not.toContainText('לדייר שסירב לוואטסאפ'); // in place of the general text
    await noScroll(page);
    await page.screenshot({ path: path.join(OUT, `spent-${test.info().project.name}.png`) });
  });

  test('a new code takes the row back: the code shows, the hint is gone', async ({ page }) => {
    const calls = await install(page);
    await open(page, calls);
    const before = calls.deviceReads;
    await card(page).locator('[data-join-make]').click();
    await page.locator('sw-confirm-dialog [data-confirm-ok]').click();
    await expect.poll(() => calls.deviceReads, { message: 'the card reads the server again after the code (review J-3)' }).toBeGreaterThan(before);
    await expect(card(page).locator('[data-join-code]')).toHaveText(CODE);
    await expect(card(page).locator('[data-join-spent]')).toHaveCount(0);
    await expect(card(page).locator('[data-join-valid]')).toBeVisible();
    expect(calls.joins).toEqual(['c-held']);
    await noScroll(page);
    await page.screenshot({ path: path.join(OUT, `new-code-${test.info().project.name}.png`) });
  });

  test('a code made in the same second as the spent attempt: the server still says spent, and so does the card', async ({ page }) => {
    // review J-3: the card does not clear the reason on its own after a new code - it reads the server, which counts an attempt of the
    // code's own second against it (gate_join_codes.passes), so the row keeps saying "make a new code" rather than show a spent code
    const calls = await install(page, { spentAfterMake: true });
    await open(page, calls);
    const before = calls.deviceReads;
    await card(page).locator('[data-join-make]').click();
    await page.locator('sw-confirm-dialog [data-confirm-ok]').click();
    await expect.poll(() => calls.joins).toEqual(['c-held']);
    await expect.poll(() => calls.deviceReads).toBeGreaterThan(before);
    await expect(card(page).locator('[data-join-spent]')).toHaveText(HE_SPENT);
    await expect(card(page).locator('[data-join-code]')).toHaveCount(0);
    await noScroll(page);
  });

  test('no reason: the usual row', async ({ page }) => {
    const calls = await install(page, { spent: false });
    await open(page, calls);
    const row = card(page).locator('[data-join-row]');
    await expect(row).toContainText('לדייר שסירב לוואטסאפ');
    await expect(row.locator('[data-join-spent]')).toHaveCount(0);
    await noScroll(page);
  });

  test('the English interface', async ({ page }) => {
    const calls = await install(page, { lang: 'en' });
    await open(page, calls, { lang: 'en' });
    await expect(card(page).locator('[data-join-spent]')).toHaveText(EN_SPENT);
    await noScroll(page);
    await page.screenshot({ path: path.join(OUT, `spent-en-${test.info().project.name}.png`) });
  });
});

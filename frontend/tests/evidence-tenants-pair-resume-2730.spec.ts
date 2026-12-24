import { test, expect, type Page, type Route } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock } from './generator-mocks';
import { gotoApp } from './helpers/app-ready';
import { settle } from './helpers/settle';
import { named } from './helpers/unit-types';

// TENANTS-GATE-PAIR-RESUME-2730: the resident card's "resume pairing" key (#/tenants/residents), every project (desktop 1440x900,
// tablet 1024x768, phone 390x844), against a mocked API: a held number - the card names the end of the hold and offers the key; the
// key asks first, calls the existing POST .../pairing/resume once and the card shows nothing held afterwards; no key without a hold,
// none for the committee; the English texts; nothing scrolls in the control screen. Invented data only.

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '../../docs/design/evidence/TENANTS-GATE-PAIR-RESUME-2730');
const NOW = '2026-12-19T10:00:00Z';
const HELD_UNTIL = '2026-12-20T08:30:00Z'; // 20.12 10:30 in the specs' zone (Asia/Jerusalem)
// UNIT-TYPES-2780: every unit of an answer carries its type and its name, as the server sends them
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(named(body)) });

interface Opts {
  canManage?: boolean;
  held?: boolean;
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

function cardOf(id: string, name: string, consent: 'no' | 'yes', o: Opts) {
  const mgmt = o.canManage ?? true;
  return {
    id, unit_id: 'u3-1', name, role: 'tenant', phone_masked: id === 'c-held' ? '••••••01' : '••••••02', wa_consent: mgmt ? consent : null,
    app: { state: 'none', link_sent_at: null, devices: 0 }, lives_from: null, lives_until: null, lang: mgmt ? 'he' : null, revision: 3,
  };
}

async function install(page: Page, o: Opts = {}) {
  const calls = { resumes: [] as string[], cardReads: [] as string[], deviceReads: [] as string[] };
  const state = { held: o.held ?? true };
  const mgmt = o.canManage ?? true;
  await page.clock.setFixedTime(new Date(NOW));
  await installGeneratorMock(page, { perms: ['tenants.view', 'tenants.manage', 'tenants.reveal', 'system.configure', 'notices.view'], count: 0,
    modules: { tickets: false, notices: true, tenants: true, tenants_kind: 'residential' } as unknown as { tickets: boolean } });
  if (o.lang === 'en') {
    await page.addInitScript(() => { try { localStorage.setItem('sw.ui.lang', 'en'); } catch { /* about:blank has no storage */ } });
    await page.route('**/api/v1/me/prefs', (r) => json(r, { prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'], updated_at: null }));
  }
  const cards = () => [cardOf('c-held', 'דנה לוי', 'no', o), cardOf('c-free', 'אלי מזרחי', 'yes', o)];
  const detail = (c: ReturnType<typeof cardOf>) => ({
    ...c, building_id: 'b-sea', floor_id: 'f3',
    ...(mgmt
      ? { phone_confirmed: false, wa_consent_via: 'management', marketing_consent: 'unknown', link_sent_count: 0, created_at: '2026-12-01T08:00:00Z',
        updated_at: '2026-12-01T08:00:00Z', note: '', pairing_blocked_until: c.id === 'c-held' && state.held ? HELD_UNTIL : null }
      : { phone_confirmed: null, wa_consent_via: null, marketing_consent: null, link_sent_count: null, created_at: null, updated_at: null }),
  });
  await page.route('**/api/v1/tenants/**', async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    const m = req.method();
    if (p === 'tenants/summary') {
      return json(route, { kind: 'residential', can: { view: true, manage: mgmt, structure: true, phones: true, file: false, file_export: false, reveal: true, messages_send: false,
        messages_urgent: false, receipts: false, inbox: false, inbox_committee: false, payments_view: false, payments_manage: false, committee: !mgmt, configure: false },
      buildings: [{ id: 'b-sea', name: 'מגדל הים', site_id: 's1', site_name: 'האתר', kind: 'residential', floors: 2, units: 3, cards: 3, committee: !mgmt, can_manage: mgmt, sees_phones: true }] });
    }
    if (p === 'tenants/buildings/b-sea/structure') return json(route, STRUCTURE);
    if (p === 'tenants/buildings/b-sea/residents') {
      return json(route, { building_id: 'b-sea', limits: { phones_per_unit: 12, devices_per_phone: 2 }, sees_phones: true, can_manage: mgmt, committee: !mgmt,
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
      calls.cardReads.push(one[1]);
      const c = cards().find((x) => x.id === one[1]);
      return c ? json(route, { card: detail(c) }) : json(route, { code: 'not_found', user_message: 'לא נמצא' }, 404);
    }
    // RELEASE-2730-TRAIN: in the train the card also reads its number's phones and pairing state (CARD-DEVICE-BUTTONS-2730) - the held
    // number is paused there too, as the gate would answer
    const devices = /^tenants\/cards\/([^/]+)\/devices$/.exec(p);
    if (devices && m === 'GET') {
      calls.deviceReads.push(devices[1]);
      const held = devices[1] === 'c-held' && state.held;
      return json(route, { card_id: devices[1], devices: [],
        pairing: { paused: held, paused_until: held ? HELD_UNTIL : null, attempts_today: held ? 3 : 0, last_attempt_at: null } });
    }
    const resume = /^tenants\/cards\/([^/]+)\/pairing\/resume$/.exec(p);
    if (resume && m === 'POST') {
      calls.resumes.push(resume[1]);
      state.held = false;
      return json(route, { card_id: resume[1], devices: [], pairing: { paused: false, paused_until: null, attempts_today: 0, last_attempt_at: null } });
    }
    return json(route, { code: 'not_found', user_message: 'לא נמצא' }, 404);
  });
  return calls;
}

const screenUrl = () => `/?design=a&skin=classic&scheme=light#/tenants/residents`;
const scr = (page: Page) => page.locator('sw-app tenants-residents');
const card = (page: Page) => scr(page).locator('tenants-resident-card');
const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1440) < 900;

/** Nothing in the screen scrolls: not the document, not the screen, not a panel, and the card fits its panel. */
async function noScroll(page: Page) {
  await settle(page);
  const r = await scr(page).evaluate((host) => {
    const root = host.shadowRoot!;
    const over = (el: Element) => (el as HTMLElement).scrollHeight > (el as HTMLElement).clientHeight + 1 || (el as HTMLElement).scrollWidth > (el as HTMLElement).clientWidth + 1;
    const panels = [...root.querySelectorAll('.panel')].filter((p) => (p as HTMLElement).offsetParent !== null);
    const rcard = root.querySelector('tenants-resident-card')?.shadowRoot?.querySelector('.rcard') ?? null;
    return {
      doc: document.documentElement.scrollHeight - innerHeight, docW: document.documentElement.scrollWidth - innerWidth,
      host: (host as HTMLElement).scrollHeight - (host as HTMLElement).clientHeight,
      panels: panels.filter(over).map((p) => p.getAttribute('data-step') ?? p.className),
      card: rcard ? over(rcard) : false,
    };
  });
  expect(r.doc, 'the document does not scroll').toBeLessThanOrEqual(1);
  expect(r.docW, 'no sideways scroll').toBeLessThanOrEqual(1);
  expect(r.host, 'the screen does not scroll').toBeLessThanOrEqual(1);
  expect(r.panels, 'no panel overflows').toEqual([]);
  expect(r.card, 'the card fits its panel').toBe(false);
}

async function open(page: Page, o: Opts = {}) {
  const calls = await install(page, o);
  await gotoApp(page, screenUrl());
  await expect(scr(page)).toBeVisible({ timeout: 30_000 });
  if (isPhone(page)) await scr(page).locator('sw-segmented.steps').getByText(o.lang === 'en' ? 'Unit' : 'היחידה', { exact: true }).click();
  await expect(card(page).locator('[data-tenants-card="c-held"]')).toBeVisible();
  return calls;
}

test.describe('TENANTS-GATE-PAIR-RESUME-2730 the card\'s "resume pairing"', () => {
  test('a held number: the card names the end of the hold beside "resume pairing"; nothing scrolls', async ({ page }) => {
    const calls = await open(page);
    const row = card(page).locator('[data-pairing-held]');
    await expect(row).toBeVisible();
    await expect(row.locator('[data-pairing-held-until]')).toHaveText('מושהה עד 20.12 10:30');
    await expect(row.locator('[data-pairing-resume]')).toHaveText('חידוש צימוד');
    await expect(card(page).locator('[data-join-row]')).toBeVisible(); // the refused number's join code row stays beside it
    // RELEASE-2730-TRAIN: one row and one key for a held number - the devices area's pause row (CARD-DEVICE-BUTTONS-2730) stays hidden
    await expect.poll(() => calls.deviceReads.filter((x) => x === 'c-held').length).toBeGreaterThan(0);
    await settle(page);
    await expect(card(page).locator('[data-pairing-paused]')).toHaveCount(0);
    await noScroll(page);
    await page.screenshot({ path: path.join(OUT, `held-${test.info().project.name}.png`) });
  });

  test('"resume pairing" asks first, calls the existing route once, and the card shows nothing held afterwards', async ({ page }) => {
    const calls = await open(page);
    await card(page).locator('[data-pairing-resume]').click();
    const dlg = page.locator('sw-confirm-dialog');
    await expect(dlg.locator('[data-confirm-text]')).toContainText('ניסיונות חוזרים');
    await dlg.locator('[data-confirm-cancel]').click();
    expect(calls.resumes).toEqual([]);
    await card(page).locator('[data-pairing-resume]').click();
    await dlg.locator('[data-confirm-ok]').click();
    await expect.poll(() => calls.resumes).toEqual(['c-held']);
    await expect(card(page).locator('[data-pairing-held]')).toHaveCount(0);
    await expect.poll(() => calls.cardReads.filter((x) => x === 'c-held').length).toBeGreaterThan(1); // the card was read again
    await expect.poll(() => calls.deviceReads.filter((x) => x === 'c-held').length).toBeGreaterThan(1); // RELEASE-2730-TRAIN: read again
    await settle(page);
    await expect(card(page).locator('[data-pairing-paused]')).toHaveCount(0); // and no pause row comes back
    await noScroll(page);
  });

  test('no hold, no key', async ({ page }) => {
    await open(page, { held: false });
    await expect(card(page).locator('[data-pairing-held]')).toHaveCount(0);
    await expect(card(page).locator('[data-pairing-resume]')).toHaveCount(0);
    await noScroll(page);
  });

  test('the committee never gets the key', async ({ page }) => {
    await open(page, { canManage: false });
    await expect(card(page).locator('[data-pairing-held]')).toHaveCount(0);
    await expect(card(page).locator('[data-pairing-resume]')).toHaveCount(0);
  });

  test('the English interface', async ({ page }) => {
    await open(page, { lang: 'en' });
    const row = card(page).locator('[data-pairing-held]');
    await expect(row.locator('[data-pairing-held-until]')).toHaveText('Paused until 20.12 10:30');
    await expect(row.locator('[data-pairing-resume]')).toHaveText('Resume pairing');
    await noScroll(page);
    await page.screenshot({ path: path.join(OUT, `held-en-${test.info().project.name}.png`) });
  });
});

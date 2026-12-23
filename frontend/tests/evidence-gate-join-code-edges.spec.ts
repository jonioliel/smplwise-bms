import { test, expect, type Page, type Route } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock } from './generator-mocks';
import { gotoApp } from './helpers/app-ready';
import { settle } from './helpers/settle';

// GATE-JOIN-CODE-EDGES: the system administrator is told when the number of a new join code is on hold (#/tenants/residents), every
// project (desktop 1440x900, tablet 1024x768, phone 390x844), against a mocked API: while the card shows the number's hold, the
// join-code dialog says until when, that the code gets past the pause and that the resident starts over; after the code is made the
// card's own hold row ("paused until", "resume pairing") stands beside it; a card read before the hold began is read again when the
// answer names the hold (`held_until`), so the row appears; no hold, no sentence and no extra read; the English texts; nothing scrolls
// in the control screen. Invented data only.

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '../../docs/design/evidence/GATE-JOIN-CODE-EDGES');
const NOW = '2026-12-19T10:00:00Z';
const HELD_UNTIL = '2026-12-20T08:30:00Z'; // 20.12 10:30 in the specs' zone (Asia/Jerusalem)
const CODE = '482913';
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

interface Opts {
  held?: boolean;
  /** the card was read before the hold began: its first reads name no hold */
  stale?: boolean;
  lang?: 'en';
  /** take a picture of the open dialog under this name */
  dialogShot?: string;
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
  const calls = { joins: [] as string[], cardReads: [] as string[], readsBeforeJoin: 0, dialog: '' };
  const held = o.held ?? true;
  let cardKnows = held && !o.stale;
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
    pairing_blocked_until: c.id === 'c-held' && cardKnows ? HELD_UNTIL : null,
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
      calls.cardReads.push(one[1]);
      const c = cards().find((x) => x.id === one[1]);
      return c ? json(route, { card: detail(c) }) : json(route, { code: 'not_found', user_message: 'לא נמצא' }, 404);
    }
    const devices = /^tenants\/cards\/([^/]+)\/devices$/.exec(p);
    if (devices && m === 'GET') {
      const isHeld = devices[1] === 'c-held' && cardKnows;
      return json(route, { card_id: devices[1], devices: [],
        pairing: { paused: isHeld, paused_until: isHeld ? HELD_UNTIL : null, attempts_today: isHeld ? 3 : 0, last_attempt_at: null } });
    }
    const join = /^tenants\/cards\/([^/]+)\/join-code$/.exec(p);
    if (join && m === 'POST') {
      calls.joins.push(join[1]);
      cardKnows = held;
      return json(route, { code: CODE, minutes: 30, expires_at: '2026-12-19T10:30:00Z', held_until: held ? HELD_UNTIL : null });
    }
    return json(route, { code: 'not_found', user_message: 'לא נמצא' }, 404);
  });
  return calls;
}

const screenUrl = () => `/?design=a&skin=classic&scheme=light#/tenants/residents`;
const scr = (page: Page) => page.locator('sw-app tenants-residents');
const card = (page: Page) => scr(page).locator('tenants-resident-card');
const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1440) < 900;
const dialogText = (page: Page) => page.locator('sw-confirm-dialog [data-confirm-text]');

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

/** The administrator makes the code: the key asks first, the answer shows the code once. */
async function makeCode(page: Page, o: Opts = {}) {
  return makeCodeOn(page, await install(page, o), o);
}

async function makeCodeOn(page: Page, calls: Awaited<ReturnType<typeof install>>, o: Opts = {}) {
  await gotoApp(page, screenUrl());
  await expect(scr(page)).toBeVisible({ timeout: 30_000 });
  if (isPhone(page)) await scr(page).locator('sw-segmented.steps').getByText(o.lang === 'en' ? 'Apartment' : 'הדירה', { exact: true }).click();
  await expect(card(page).locator('[data-tenants-card="c-held"]')).toBeVisible();
  await settle(page);
  calls.readsBeforeJoin = calls.cardReads.length;
  await card(page).locator('[data-join-make]').click();
  await expect(dialogText(page)).toBeVisible();
  calls.dialog = (await dialogText(page).innerText()).replace(/\s+/g, ' ').trim();
  if (o.dialogShot) await settle(page); // the dialog's opening transition has ended
  if (o.dialogShot) await page.screenshot({ path: path.join(OUT, `${o.dialogShot}-${test.info().project.name}.png`) });
  await page.locator('sw-confirm-dialog [data-confirm-ok]').click();
  await expect(card(page).locator('[data-join-code]')).toHaveText(CODE);
  expect(calls.joins).toEqual(['c-held']);
  return calls;
}

const HE_HELD = 'הצימוד של המספר מושהה עד 20.12 10:30. הקוד עוקף את ההשהיה: הדייר מתחיל מחדש בדף ומקליד אותו.';
const EN_HELD = 'Pairing for this number is paused until 20.12 10:30. The code gets past the pause: the resident starts over on the page and types it.';

test.describe('GATE-JOIN-CODE-EDGES the join code tells the administrator about the number\'s hold', () => {
  test('a held number: the dialog says until when and what the resident does; the hold row stands beside the code; nothing scrolls', async ({ page }) => {
    const calls = await makeCode(page, { dialogShot: 'dialog' });
    expect(calls.dialog).toContain(HE_HELD);
    expect(calls.dialog).toContain('הסירוב לוואטסאפ נשאר בתוקף.'); // the dialog's own text stays
    await expect(card(page).locator('[data-pairing-held-until]')).toHaveText('מושהה עד 20.12 10:30');
    await expect(card(page).locator('[data-pairing-resume]')).toBeVisible();
    await settle(page);
    expect(calls.cardReads.length).toBe(calls.readsBeforeJoin); // the card already showed the hold: no extra read
    await noScroll(page);
    await page.screenshot({ path: path.join(OUT, `held-${test.info().project.name}.png`) });
  });

  test('a card read before the hold began: the answer\'s hold makes the card read again, and its hold row appears beside the code', async ({ page }) => {
    const calls = await makeCodeOn(page, await install(page, { stale: true }));
    expect(calls.dialog).not.toContain('מושהה'); // nothing was known when the dialog opened
    await expect.poll(() => calls.cardReads.length).toBeGreaterThan(calls.readsBeforeJoin);
    await expect(card(page).locator('[data-pairing-held-until]')).toHaveText('מושהה עד 20.12 10:30');
    await expect(card(page).locator('[data-join-code]')).toHaveText(CODE); // the code stays on the card read again
    await noScroll(page);
  });

  test('no hold: no sentence in the dialog, no hold row and no extra read', async ({ page }) => {
    const calls = await makeCode(page, { held: false });
    expect(calls.dialog).not.toContain('מושהה');
    await expect(card(page).locator('[data-join-valid]')).toBeVisible();
    await expect(card(page).locator('[data-pairing-held]')).toHaveCount(0);
    await settle(page);
    expect(calls.cardReads.length).toBe(calls.readsBeforeJoin);
    await noScroll(page);
  });

  test('the English interface', async ({ page }) => {
    const calls = await makeCode(page, { lang: 'en', dialogShot: 'dialog-en' });
    expect(calls.dialog).toContain(EN_HELD);
    await expect(card(page).locator('[data-pairing-held-until]')).toHaveText('Paused until 20.12 10:30');
    await noScroll(page);
    await page.screenshot({ path: path.join(OUT, `held-en-${test.info().project.name}.png`) });
  });
});

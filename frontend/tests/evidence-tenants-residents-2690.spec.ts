import { test, expect, type Locator, type Page, type Route } from '@playwright/test';
import { installGeneratorMock } from './generator-mocks';
import { gotoApp } from './helpers/app-ready';
import { settle } from './helpers/settle';
import { expectNoSidewaysScroll } from './helpers/no-sideways-scroll';
import { ratio } from './helpers/skin-qa-probe';
import { named } from './helpers/unit-types';

// TENANTS-RESIDENTS-2690: the residents tab of Tenant Relations (#/tenants/residents: the category page of TENANTS-CORE-2690 draws
// `<tenants-residents>` from its screen registry), every project
// (desktop 1440x900, tablet 1024x768, phone 390x844), against a mocked API: the building, its tree and picture, a unit's cards,
// the masked number and its logged reveal, the committee without numbers, search / filters / server paging, the editor (the
// per-apartment limit, the number-change warning, a refusal at its field), the paired phones with "end pairing", the empty
// building, the worst case (long Hebrew names, 12 cards and 12 numbers in one apartment), the module off, and no scrolling in the
// control screen in either long-lists mode. Invented data only.

// UNIT-TYPES-2780: every unit of an answer carries its type and its name, as the server sends them
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(named(body)) });
const LONG = 'אלכסנדרה-מרגריטה בן־שושן־וייסנברג-רוזנטל';

interface Opts {
  /** the server answers 404 although the session says the module is on (switched off meanwhile) */
  off?: boolean;
  /** the session's switch (`/me` modules.tenants); default on */
  sessionOff?: boolean;
  seesPhones?: boolean;
  canManage?: boolean;
  limit?: number;
  devices?: number;
  /** TENANTS-CARD-DEVICE-BUTTONS-2730: the first card has a phone that waits for approval / a number that is paused */
  waiting?: boolean;
  paused?: boolean;
  emptyBuilding?: boolean;
  noBuildings?: boolean;
  refuse?: string;
  /** RESIDENT-BILLS-2790: the first card of a unit is marked "receives bills"; null: the caller is not told */
  seesBills?: boolean | null;
  /** COMMITTEE-ROLE-NOTE-2820: the caller may assign every role, or some */
  assigns?: 'all' | 'some';
  /** LOW-SCREEN-CUTS-2810: the first card has every line a card can have at once */
  full?: boolean;
  /** LOW-SCREEN-CUTS-2810: that card is of a resident whose name and note are in Arabic */
  arabic?: boolean;
  /** LOW-SCREEN-CUTS-2810: the language of the interface (Hebrew when it is not said) */
  lang?: Lang;
}

interface Calls {
  reveals: string[];
  patches: { id: string; body: Record<string, unknown> }[];
  posts: Record<string, unknown>[];
  deletes: string[];
  lists: URLSearchParams[];
  /** the query string of every list request: always empty (the filters travel in the POST body) */
  listQueries: string[];
  deviceReads: string[];
  approves: { card: string; body: Record<string, unknown> }[];
  resumes: string[];
}

const unit = (id: string, floor: string, label: string, cards: number, kind = 'apartment') =>
  ({ id, floor_id: floor, label, kind, entrance: '', sort_order: 0, cards, state: kind === 'vacant' ? 'vacant' : cards ? 'occupied' : 'empty', revision: 1 });

function building(o: Opts) {
  const floors = [6, 5, 4, 3, 2, 1].map((lv) => ({
    id: `f${lv}`, name: `קומה ${lv}`, level: lv,
    units: lv === 2
      ? Array.from({ length: 9 }, (_, i) => unit(`u2-${i + 1}`, 'f2', String(i + 3), i === 0 ? 12 : i % 3 === 0 ? 0 : 2, i === 8 ? 'vacant' : 'apartment'))
      : [unit(`u${lv}-1`, `f${lv}`, String(lv * 2 - 1), 2), unit(`u${lv}-2`, `f${lv}`, String(lv * 2), lv % 2 ? 0 : 1)],
  }));
  // a caller who does not manage the building gets no WhatsApp-only reach and no former residents (the server folds them)
  const mgmt = o.canManage ?? true;
  const reach = (i: number) => (mgmt ? (['app', 'wa', 'none', 'empty'] as const) : (['app', 'none', 'none', 'empty'] as const))[i % 4];
  const units = floors.flatMap((f) => f.units).map((u, i) => ({ id: u.id, reach: u.cards ? reach(i) === 'empty' ? 'none' : reach(i) : 'empty', cards: u.cards, phones: u.id === 'u2-1' ? 12 : Math.min(u.cards, 2), former: mgmt && u.id === 'u2-1' ? 3 : 0 }));
  return {
    structure: { building_id: 'b-sea', revision: 'r1', floors },
    overview: {
      building_id: 'b-sea', limits: { phones_per_unit: o.limit ?? 12, devices_per_phone: 2 }, sees_phones: o.seesPhones ?? true, can_manage: o.canManage ?? true,
      committee: o.canManage === false, counts: mgmt ? { units: 19, cards: 31, app: 12, wa: 9, none: 10, link_sent: 4, former: 3 } : { units: 19, cards: 31, app: 12, wa: 0, none: 19, link_sent: 4, former: 0 }, units,
      floors: floors.map((f) => ({ id: f.id, cards: f.units.reduce((n, u) => n + u.cards, 0) })),
    },
  };
}

function cardOf(id: string, unitId: string, name: string, i: number, o: Opts) {
  const sees = o.seesPhones ?? true;
  const mgmt = o.canManage ?? true; // the consent, the dates and the language are the management's (null otherwise)
  return {
    id, unit_id: unitId, name, role: i === 0 ? 'committee_chair' : i % 2 ? 'tenant' : 'owner', phone_masked: sees ? `••••••${String(10 + i).slice(-2)}` : null,
    wa_consent: !mgmt ? null : i % 3 === 0 ? 'yes' : i % 3 === 1 ? 'no' : 'unknown', lives_from: null, lives_until: mgmt && i === 2 ? '2027-03-01' : null, lang: mgmt ? 'he' : null, revision: 3,
    app: i === 0 && (o.devices ?? 0) > 0 ? { state: 'paired', link_sent_at: '2026-12-01T08:00:00Z', devices: o.devices ?? 0 } : i === 1 ? { state: 'link_sent', link_sent_at: '2026-12-10T08:00:00Z', devices: 0 } : { state: 'none', link_sent_at: null, devices: 0 },
  };
}

function cardsOfUnit(unitId: string, o: Opts) {
  if (unitId === 'u2-1') return Array.from({ length: 12 }, (_, i) => cardOf(`c2-1-${i}`, unitId, i === 0 ? LONG : `דייר ${i + 1} ${'כהן'.repeat(1 + (i % 3))}`, i, o));
  const n = unitId.startsWith('u2-') ? (Number(unitId.slice(3)) - 1) % 3 === 0 ? 0 : 2 : unitId.endsWith('-1') ? 2 : Number(unitId[1]) % 2 ? 0 : 1;
  return Array.from({ length: n }, (_, i) => cardOf(`c${unitId}-${i}`, unitId, i ? 'משה לוי' : 'דנה כהן', i, o));
}

function detailOf(c: ReturnType<typeof cardOf>, o: Opts) {
  return {
    ...c, building_id: 'b-sea', floor_id: c.unit_id.startsWith('u2-') ? 'f2' : `f${c.unit_id[1]}`,
    ...(o.canManage ?? true
      ? { phone_confirmed: false, wa_consent_via: c.wa_consent === 'yes' ? 'management' : null, marketing_consent: 'unknown', link_sent_count: c.app.state === 'link_sent' ? 1 : 0, sees_bills: o.seesBills === null ? null : !!o.seesBills && c.id.endsWith('-0'),
        created_at: '2026-12-01T08:00:00Z', updated_at: '2026-12-01T08:00:00Z', note: 'הערה פנימית לבדיקה' }
      : { phone_confirmed: null, wa_consent_via: null, marketing_consent: null, link_sent_count: null, created_at: null, updated_at: null }),
  };
}

const DEVICES = (n: number) => Array.from({ length: n }, (_, i) => ({
  id: `d${i}`, kind: i === 2 ? 'browser' : 'android', label: i === 2 ? 'Chrome · Windows' : `Samsung Galaxy S${20 + i}`, paired_at: `2026-12-0${i + 1}T09:00:00Z`,
  last_seen_at: '2026-12-14T18:00:00Z', app_version: '1.0.0', update_available: i === 1, state: 'active',
}));

/** LOW-SCREEN-CUTS-2810: what the server adds to a card whose number was changed, is held after failed tries and refused WhatsApp, and that has two more units. */
const EVERY_LINE = {
  name: LONG, wa_consent: 'no', wa_consent_via: 'management', lives_from: '2026-02-01', lives_until: '2027-03-01', note: 'להתקשר רק אחרי שש בערב, ולא בשבת. המפתח של המחסן אצל השכן מדירה 4.',
  number_watch: { until: '2099-01-01T09:00:00Z', changed_by_you: false, same_person_at: null }, pairing_blocked_until: '2099-01-01T09:00:00Z',
  extra_units: [{ unit_id: 'u5-1', label: '9' }, { unit_id: 'u4-1', label: '7' }],
};

const ARABIC = { name: 'عبد الرحمن محمد الحسيني أبو الهيجاء', note: 'يرجى الاتصال بعد الساعة السادسة مساءً فقط، وليس يوم الجمعة. مفتاح المخزن عند الجار في الشقة ٤.' };

async function install(page: Page, o: Opts = {}): Promise<Calls> {
  await installGeneratorMock(page, { perms: ['tenants.view', 'tenants.manage', 'tenants.reveal', 'notices.view', ...(o.full ? ['system.configure'] : []), ...(o.assigns ? ['rbac.assign'] : []), ...(o.assigns === 'all' ? ['rbac.roles.manage'] : [])], count: 0,
    modules: { tickets: false, notices: true, tenants: !o.sessionOff, tenants_kind: 'residential' } as unknown as { tickets: boolean } });
  const calls: Calls = { reveals: [], patches: [], posts: [], deletes: [], lists: [], listQueries: [], deviceReads: [], approves: [], resumes: [] };
  const b = building(o);
  // TENANTS-CARD-DEVICE-BUTTONS-2730: the first card's phones (a waiting one first) and its number's pairing state; the approve and the resume change them
  let waiting = !!o.waiting;
  let paused = !!o.paused;
  const deviceAnswer = (cardId: string) => {
    const first = cardId === 'cu6-1-0';
    const list: Record<string, unknown>[] = first ? [...DEVICES(o.devices ?? 0)] : [];
    if (first && waiting) list.push({ id: 'dw', kind: 'android', label: 'Pixel 9 (ממתין)', paired_at: '2026-12-17T09:00:00Z', last_seen_at: null, app_version: '1.0.0', state: 'pending_approval' });
    return { card_id: cardId, devices: list, pairing: { paused: first && paused, paused_until: first && paused ? '2026-12-18T20:30:00Z' : null, attempts_today: first && paused ? 3 : 0, last_attempt_at: null } };
  };
  await page.route('**/api/v1/tenants/**', async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    const p = u.pathname.replace(/^.*\/api\/v1\//, '');
    const m = req.method();
    if (o.off) return json(route, { code: 'not_found', user_message: 'לא נמצא' }, 404);
    if (p === 'tenants/summary') {
      const can = { view: true, manage: o.canManage ?? true, structure: true, phones: o.seesPhones ?? true, file: false, file_export: false, reveal: true, messages_send: false, messages_urgent: false,
        receipts: false, inbox: false, inbox_committee: false, payments_view: false, payments_manage: false, committee: o.canManage === false, configure: false };
      const buildings = o.noBuildings ? [] : [
        { id: 'b-sea', name: 'מגדל הים - בניין מגורים עם שם ארוך מאוד לבדיקה', site_id: 's1', site_name: 'האתר', kind: 'residential', floors: 6, units: 19, cards: 31, committee: o.canManage === false, can_manage: o.canManage ?? true, sees_phones: o.seesPhones ?? true },
        { id: 'b-empty', name: 'בניין ריק', site_id: 's1', site_name: 'האתר', kind: 'residential', floors: 0, units: 0, cards: 0, committee: false, can_manage: true, sees_phones: true },
      ];
      return json(route, { kind: 'residential', buildings, can });
    }
    if (p === 'tenants/buildings/b-sea/structure') return json(route, b.structure);
    if (p === 'tenants/buildings/b-sea/residents') return json(route, b.overview);
    if (p === 'tenants/buildings/b-empty/structure') return json(route, { building_id: 'b-empty', revision: 'r0', floors: o.emptyBuilding === false ? [] : [] });
    if (p === 'tenants/buildings/b-empty/residents') {
      return json(route, { building_id: 'b-empty', limits: { phones_per_unit: 4, devices_per_phone: 2 }, sees_phones: true, can_manage: true, committee: false,
        counts: { units: 0, cards: 0, app: 0, wa: 0, none: 0, link_sent: 0, former: 0 }, floors: [], units: [] });
    }
    if (p === 'tenants/buildings/b-sea/cards/search' && req.method() === 'POST') {
      const body = (req.postDataJSON() ?? {}) as Record<string, unknown>;
      const sp = new URLSearchParams(Object.entries(body).map(([k, v]) => [k, String(v)]));
      calls.lists.push(sp);
      calls.listQueries.push(u.search);
      const offset = Number(sp.get('offset') ?? 0);
      const limit = Number(sp.get('limit') ?? 20);
      const total = sp.get('q') === 'אין כזה' ? 0 : 17;
      const rows = Array.from({ length: Math.max(0, Math.min(limit, total - offset)) }, (_, i) => {
        const k = offset + i;
        const c = cardOf(`c2-1-${k % 12}`, 'u2-1', k === 0 ? LONG : `תוצאה ${k + 1}`, k % 12, o);
        const removed = k === 16;
        return { ...c, ...(removed ? { name: '', phone_masked: null, app: { state: 'none', link_sent_at: null, devices: 0 } } : {}), unit_label: '3', floor_id: 'f2', floor_name: 'קומה 2', floor_level: 2,
          status: removed ? 'former' : c.lives_until ? 'leaving' : 'current', channel: removed ? 'none' : k % 3 === 0 ? 'app' : k % 3 === 1 ? 'wa' : 'none', removed, removed_at: removed ? '2026-11-01T08:00:00Z' : null };
      });
      return json(route, { total, people: total, offset, limit, rows });
    }
    const unitCards = /^tenants\/units\/([^/]+)\/cards$/.exec(p);
    if (unitCards) {
      const floors = b.structure.floors;
      const un = floors.flatMap((f) => f.units).find((x) => x.id === unitCards[1]);
      return json(route, { unit: un, cards: cardsOfUnit(unitCards[1], o) });
    }
    const one = /^tenants\/cards\/([^/]+)$/.exec(p);
    if (one && m === 'GET') {
      const unitId = one[1].replace(/^c/, '').replace(/-\d+$/, '');
      const all = cardsOfUnit(unitId.startsWith('u') ? unitId : `u${unitId}`, o);
      const c = all.find((x) => x.id === one[1]) ?? cardsOfUnit('u2-1', o).find((x) => x.id === one[1]);
      return c ? json(route, { card: { ...detailOf(c, o), ...(o.full && c.id === 'cu6-1-0' ? { ...EVERY_LINE, ...(o.arabic ? ARABIC : {}) } : {}) } }) : json(route, { code: 'not_found', user_message: 'לא נמצא' }, 404);
    }
    if (one && m === 'PATCH') {
      const body = req.postDataJSON() as Record<string, unknown>;
      calls.patches.push({ id: one[1], body });
      if (o.refuse) return json(route, { code: o.refuse, user_message: 'סירוב', details: { field: 'phone', limit: o.limit ?? 12 } }, 409);
      const c = cardsOfUnit('u2-1', o).find((x) => x.id === one[1]) ?? cardsOfUnit('u6-1', o)[0];
      return json(route, { card: { ...detailOf(c, o), ...body, revision: c.revision + 1 } });
    }
    if (p === 'tenants/cards' && m === 'POST') {
      const body = req.postDataJSON() as Record<string, unknown>;
      calls.posts.push(body);
      return json(route, { card: { ...detailOf(cardOf('c-new', String(body.unit_id), String(body.name), 5, o), o) } }, 201);
    }
    const reveal = /^tenants\/cards\/([^/]+)\/phone\/reveal$/.exec(p);
    if (reveal && m === 'POST') {
      calls.reveals.push(reveal[1]);
      return json(route, { phone: '972501234510', display: '050-123-4510' });
    }
    const devices = /^tenants\/cards\/([^/]+)\/devices$/.exec(p);
    if (devices) {
      calls.deviceReads.push(devices[1]);
      return json(route, deviceAnswer(devices[1]));
    }
    const approve = /^tenants\/cards\/([^/]+)\/devices\/approve$/.exec(p);
    if (approve && m === 'POST') {
      calls.approves.push({ card: approve[1], body: req.postDataJSON() as Record<string, unknown> });
      waiting = false;
      return json(route, deviceAnswer(approve[1]));
    }
    const resume = /^tenants\/cards\/([^/]+)\/pairing\/resume$/.exec(p);
    if (resume && m === 'POST') {
      calls.resumes.push(resume[1]);
      paused = false;
      return json(route, deviceAnswer(resume[1]));
    }
    const dev = /^tenants\/devices\/([^/]+)$/.exec(p);
    if (dev && m === 'DELETE') {
      calls.deletes.push(dev[1]);
      return route.fulfill({ status: 204 });
    }
    return json(route, { code: 'not_found', user_message: 'לא נמצא' }, 404);
  });
  return calls;
}

const screenUrl = (extra = '') => `/?design=a&skin=classic&scheme=light${extra}#/tenants/residents`;
const scr = (page: Page) => page.locator('sw-app tenants-residents');
const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1440) < 900;
const isNarrow = (page: Page) => (page.viewportSize()?.width ?? 1440) < 1100;

/** Nothing in the screen scrolls: not the document, not the screen, not a panel (a long list in `scroll` mode scrolls inside its own `.scrollable` only). */
async function noScroll(page: Page) {
  await settle(page); // a closing menu or a moving pill is not the layout: measure once the animations have ended
  const r = await scr(page).evaluate((host) => {
    const root = host.shadowRoot!;
    const over = (el: Element) => (el as HTMLElement).scrollHeight > (el as HTMLElement).clientHeight + 1 || (el as HTMLElement).scrollWidth > (el as HTMLElement).clientWidth + 1;
    const panels = [...root.querySelectorAll('.panel')].filter((p) => (p as HTMLElement).offsetParent !== null);
    const cardHost = root.querySelector('tenants-resident-card');
    const rcard = cardHost?.shadowRoot?.querySelector('.rcard') ?? null;
    return {
      doc: document.documentElement.scrollHeight - innerHeight, docW: document.documentElement.scrollWidth - innerWidth,
      host: (host as HTMLElement).scrollHeight - (host as HTMLElement).clientHeight,
      panels: panels.filter(over).map((p) => p.getAttribute('data-step') ?? p.className),
      card: rcard ? over(rcard) : false,
    };
  });
  expect(r.doc, 'the document does not scroll').toBeLessThanOrEqual(1);
  expect(r.docW, 'no sideways scroll').toBeLessThanOrEqual(1);
  await expectNoSidewaysScroll(page, 'the screen');
  expect(r.host, 'the screen does not scroll').toBeLessThanOrEqual(1);
  expect(r.panels, 'no panel overflows').toEqual([]);
  expect(r.card, 'the card fits its panel').toBe(false);
}

async function open(page: Page, o: Opts = {}, extra = '') {
  const calls = await install(page, o);
  if (o.lang) await speak(page, o.lang); // after the mocked server: its own answer about the language would win
  await gotoApp(page, screenUrl(extra));
  await expect(scr(page)).toBeVisible({ timeout: 30_000 });
  return calls;
}

/** RESULTS-FIT-2830: every row of the results is seen whole: inside its panel and over the pager. Answers how many there are. */
async function resultsFit(page: Page, atMost: number): Promise<number> {
  const read = () => scr(page).evaluate((host) => {
    const panel = host.shadowRoot!.querySelector('[data-tenants-results]')!;
    const foot = panel.querySelector('.foot');
    const floor = foot ? foot.getBoundingClientRect().top : panel.getBoundingClientRect().bottom;
    const rows = [...panel.querySelectorAll('[data-result]')].map((r) => r.getBoundingClientRect().bottom);
    return { n: rows.length, under: rows.filter((b) => b > floor + 1).length };
  });
  await expect.poll(async () => (await read()).n).toBeGreaterThan(0);
  await settle(page);
  await expect.poll(async () => (await read()).under, { message: 'rows under the pager' }).toBe(0);
  const { n } = await read();
  expect(n).toBeLessThanOrEqual(atMost);
  return n;
}

/** On the phone the unit is its own step. */
async function toUnit(page: Page) {
  if (isPhone(page)) await scr(page).locator('sw-segmented.steps').getByText('היחידה').click();
}

test.describe('TENANTS-RESIDENTS-2690 the residents tab', () => {
  test('the building, the tree and the picture by channel, the first unit with residents and its card; nothing scrolls', async ({ page }) => {
    await open(page);
    const s = scr(page);
    await expect(page.locator('sw-app tenants-index sw-page[data-tenants-section="residents"]')).toBeVisible();
    await expect(s.locator('[data-kpi="cards"] b')).toHaveText('31');
    await expect(s.locator('[data-kpi="app"] b')).toHaveText('39%');
    if (!isNarrow(page)) await expect(s.locator('[data-tenants-tree] sw-place-tree')).toBeVisible();
    const pic = s.locator('tenants-residents-picture');
    await expect(pic.locator('.fl')).toHaveCount(6);
    await expect(pic.locator('button.u[data-unit="u6-1"]')).toHaveAttribute('data-s', /app|wa|none/);
    await toUnit(page);
    // the first unit (from the roof down) with residents is open, its first card in full, the number masked
    await expect(s.locator('[data-tenants-unit="u6-1"]')).toBeVisible();
    const card = s.locator('tenants-resident-card');
    await expect(card.locator('[data-phone-masked]')).toHaveText('••••••10');
    await expect(card.locator('[data-app-state]').first()).toHaveAttribute('data-app-state', 'none');
    await noScroll(page);
    if (isPhone(page)) {
      await s.locator('sw-segmented.steps').getByText('הבניין').click();
      await expect(s.locator('[data-tenants-building]')).toBeVisible();
      await noScroll(page);
    }
  });

  test('"show" reveals the number through the logged route, says it was logged, and masks it again after 20 seconds', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-15T10:00:00Z') });
    const calls = await open(page);
    await toUnit(page);
    const card = scr(page).locator('tenants-resident-card');
    await card.locator('[data-reveal]').click();
    await expect(card.locator('[data-phone-shown]')).toHaveText('050-123-4510');
    await expect(card.locator('[data-reveal-logged]')).toBeVisible();
    expect(calls.reveals).toEqual(['cu6-1-0']);
    await page.clock.fastForward(21_000);
    await expect(card.locator('[data-phone-masked]')).toHaveText('••••••10');
  });

  test('a committee holder with "committee sees numbers" off: no number, no "show", no editing', async ({ page }) => {
    const calls = await open(page, { seesPhones: false, canManage: false });
    const s = scr(page);
    await toUnit(page);
    const card = s.locator('tenants-resident-card');
    await expect(card.locator('[data-phone-hidden]')).toBeVisible();
    await expect(card.locator('[data-reveal]')).toHaveCount(0);
    await expect(card.locator('[data-edit]')).toHaveCount(0);
    await expect(s.locator('[data-new-card]')).toHaveCount(0);
    await expect(s.locator('[data-search]')).toHaveAttribute('placeholder', 'חיפוש לפי שם או יחידה');
    expect(calls.reveals).toEqual([]);
    // the consent, WhatsApp-only and the former residents are the management's: no consent row, no such counters
    await expect(card.locator('[data-consent]')).toHaveCount(0);
    await expect(s.locator('[data-kpi="wa"]')).toHaveCount(0);
    await expect(s.locator('[data-kpi="former"]')).toHaveCount(0);
  });

  test('search and filters: the server page of matching cards, a removed card as a former tombstone, server paging, no results', async ({ page }) => {
    const calls = await open(page);
    const s = scr(page);
    await s.locator('[data-search]').locator('input').fill('כהן');
    await expect(s.locator('[data-tenants-results]')).toBeVisible();
    await expect(s.locator('[data-results-count]')).toContainText('17');
    await expect.poll(() => calls.lists.at(-1)?.get('q')).toBe('כהן');
    expect(calls.listQueries.every((qs) => qs === '')).toBe(true); // the search text never travels in the address
    expect(calls.lists.at(-1)?.get('offset')).toBe('0');
    const per = await resultsFit(page, 7); // RESULTS-FIT-2830: at most 7 on a page, fewer where the panel is lower
    if (!isNarrow(page)) expect(per).toBe(7);
    const next = s.locator('[data-tenants-results] sw-pager').locator('[data-pager-next]');
    for (let at = per; at < 17; at += per) {
      await next.click();
      await expect.poll(() => calls.lists.at(-1)?.get('offset')).toBe(String(at));
      await expect.poll(() => calls.lists.at(-1)?.get('limit')).toBe(String(per));
      await resultsFit(page, Math.min(per, 17 - at));
    }
    await expect(s.locator('[data-result][data-removed]')).toHaveCount(1);
    await expect(s.locator('[data-result][data-removed]')).toContainText('כרטיס שנמחק');
    await noScroll(page);
    // the former-residents counter is a filter of its own (the counters fold away on the phone)
    if (!isPhone(page)) {
      await s.locator('[data-kpi="former"]').click();
      await expect.poll(() => calls.lists.at(-1)?.get('status')).toBe('former');
      await expect(s.locator('[data-kpi="former"]')).toHaveAttribute('aria-pressed', 'true');
    }
    await s.locator('[data-search]').locator('input').fill('אין כזה');
    await expect(s.locator('[data-no-results]')).toBeVisible();
    await s.locator('[data-clear-filters]').click();
    await expect(s.locator('[data-tenants-building]')).toBeVisible();
  });

  test('SEARCH-FILTER-COUNT-2810: the badge of the filters key counts the filters - a search text alone shows none, and takes none away', async ({ page }, info) => {
    const calls = await open(page);
    const s = scr(page);
    const badge = s.locator('[data-filter-count]');
    const key = s.locator('[data-open-filters]');
    const shot = async (state: string) => {
      if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/filter-count-${state}-${process.env.SW_STAGE ?? 'after'}-${info.project.name}.png` });
    };
    await expect(badge).toHaveCount(0);
    await expect(s.locator('[data-tenants-building]')).toBeVisible();
    await s.locator('[data-search]').locator('input').fill('כהן');
    await expect.poll(() => calls.lists.at(-1)?.get('q')).toBe('כהן');
    await expect(s.locator('[data-results-count]')).toBeVisible();
    await shot('text');
    await expect.soft(badge, 'a search text alone: no filter is on').toHaveCount(0);
    await expect.soft(key, 'the key says no number').toHaveAttribute('aria-label', 'סינון');
    // one filter beside the text
    await key.click();
    await s.locator('[data-filter="channel"]').getByText('ללא ערוץ').click();
    await expect.poll(() => calls.lists.at(-1)?.get('channel')).toBe('none');
    await s.locator('sw-dialog .foot .primary').click();
    await settle(page);
    await shot('text-and-filter');
    await expect.soft(badge, 'a search text and one filter').toHaveText('1');
    await expect.soft(key).toHaveAttribute('aria-label', 'סינון 1');
    // the text away, the filter stays
    await s.locator('[data-search]').locator('input').fill('');
    await expect.poll(() => calls.lists.at(-1)?.has('q')).toBe(false);
    await expect(badge, 'one filter alone').toHaveText('1');
  });

  test('RESULTS-FIT-2830: a page of results is what the panel holds; a lower window shows fewer and a taller one brings them back', async ({ page }, info) => {
    const calls = await open(page);
    const s = scr(page);
    await s.locator('[data-search]').locator('input').fill('כהן');
    await expect(s.locator('[data-results-count]')).toBeVisible();
    const per = await resultsFit(page, 7);
    if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/results-fit-${process.env.SW_STAGE ?? 'after'}-${info.project.name}.png` });
    const size = page.viewportSize()!;
    await page.setViewportSize({ width: size.width, height: size.height - 150 });
    await expect.poll(() => s.locator('[data-result]').count(), { message: 'a lower window shows fewer' }).toBeLessThan(per); // the rows are here already: nothing is read
    await resultsFit(page, per - 1);
    await page.setViewportSize(size);
    await expect.poll(() => s.locator('[data-result]').count()).toBe(per);
    await resultsFit(page, per);
    const asked = calls.lists.length;
    await page.waitForTimeout(1500);
    expect(calls.lists.length, 'it comes to rest').toBe(asked);
  });

  for (const at of [2, 3]) {
    test(`RESULTS-FIT-2830: page ${at} of the results keeps its first row through a change of height`, async ({ page }) => {
      const calls = await open(page);
      const s = scr(page);
      await s.locator('[data-search]').locator('input').fill('כהן');
      await expect(s.locator('[data-results-count]')).toBeVisible();
      const per = await resultsFit(page, 7);
      const first = (at - 1) * per;
      for (let i = 1; i < at; i++) {
        await s.locator('[data-tenants-results] sw-pager').locator('[data-pager-next]').click();
        await expect.poll(() => calls.lists.at(-1)?.get('offset')).toBe(String(i * per));
      }
      const size = page.viewportSize()!;
      for (const less of [60, 150, 0]) {
        await page.setViewportSize({ width: size.width, height: size.height - less });
        await page.waitForTimeout(700);
        const [offset, limit] = ['offset', 'limit'].map((k) => Number(calls.lists.at(-1)?.get(k)));
        expect(offset, `the first row is on the page, ${less} px lower`).toBeLessThanOrEqual(first);
        expect(offset + limit).toBeGreaterThan(first);
      }
      expect(Number(calls.lists.at(-1)?.get('offset')), 'back at the same page').toBe(first);
    });
  }

  test('RESULTS-FIT-2830: a text typed while the building is still loading is searched and stays', async ({ page }) => {
    const calls = await install(page, {});
    let go = () => {};
    const wait = new Promise<void>((r) => (go = r));
    await page.route('**/api/v1/tenants/buildings/**', async (route) => (await wait, route.fallback()));
    await gotoApp(page, screenUrl());
    const input = scr(page).locator('[data-search]').locator('input');
    await expect(input).toBeVisible({ timeout: 30_000 });
    await input.fill('כהן');
    await page.waitForTimeout(600);
    go();
    await expect.poll(() => calls.lists.at(-1)?.get('q')).toBe('כהן');
    await expect(scr(page).locator('[data-results-count]')).toContainText('17');
    await expect(input).toHaveValue('כהן');
  });

  test('the editor: a new number warns that the paired phones end; the edit sends only what changed; a refusal sits at its field', async ({ page }) => {
    const calls = await open(page, { refuse: 'tenants_phone_taken' });
    await toUnit(page);
    const s = scr(page);
    await s.locator('tenants-resident-card [data-edit]').click();
    const ed = s.locator('tenants-resident-editor');
    await expect(ed.locator('[data-tenants-editor]')).toBeVisible();
    await expect(ed.locator('[data-phone-usage]')).toContainText('2 מתוך 12');
    await expect(ed.locator('[data-phone-change]')).toHaveCount(0);
    await ed.locator('input[data-f="phone"]').fill('052-111-2233');
    await expect(ed.locator('[data-phone-change]')).toBeVisible();
    await ed.locator('[data-save]').click();
    await expect(ed.locator('[data-field-error="phone"]')).toContainText('כבר רשום');
    expect(calls.patches).toEqual([{ id: 'cu6-1-0', body: { revision: 3, phone: '052-111-2233', wa_consent: 'yes' } }]);
  });

  for (const [seesBills, whom] of [[true, ''], [null, ', and to whoever is not told about bills only what the rule is'], [false, ', not where there is no mark']] as const)
    test(`RESIDENT-BILLS-2790: the editor says before it is saved that a new number ends "receives bills"${whom}`, async ({ page }) => {
      await open(page, { seesBills });
      await toUnit(page);
      const s = scr(page);
      await s.locator('tenants-resident-card [data-edit]').click();
      const ed = s.locator('tenants-resident-editor');
      await expect(ed.locator('[data-tenants-editor]')).toBeVisible();
      await expect(ed.locator('[data-bills-note]'), 'nothing is said while the number stays').toHaveCount(0);
      await ed.locator('input[data-f="phone"]').fill('052-111-2244');
      await expect(ed.locator('[data-phone-change]')).toBeVisible();
      await expect(ed.locator('[data-bills-note]')).toHaveCount(seesBills === false ? 0 : 1);
      await settle(page);
      const over = await ed.locator('sw-dialog').evaluate((d) => {
        const body = d.shadowRoot!.querySelector('.body') as HTMLElement;
        return body.scrollHeight - body.clientHeight;
      });
      expect(over, 'the warning opens no scroll').toBeLessThanOrEqual(0);
      if (seesBills === false) return;
      await expect(ed.locator('[data-bills-note]')).toContainText('יסמן שוב');
      await expect(ed.locator('[data-bills-note]')).toContainText(seesBills ? /^\s*הסימון/ : /^\s*אם הכרטיס מסומן/);
      await ed.locator('[data-clear-phone]').click();
      await expect(ed.locator('[data-bills-note]'), 'taking the number away ends it too').toHaveCount(1);
    });

  test('TENANTS-MOVE-PAY-DATES-2730: the date says where the payments start; the move says the date becomes the day of the move; no dialog scrolls', async ({ page }) => {
    await open(page);
    await toUnit(page);
    const s = scr(page);
    /** The dialog's body (sw-dialog's own scroll box) holds its content without a scroll. */
    const bodyFits = (dialog: Locator) => dialog.evaluate((d) => {
      const body = d.shadowRoot!.querySelector('.body') as HTMLElement;
      return body.scrollHeight - body.clientHeight;
    });
    await s.locator('tenants-resident-card [data-edit]').click();
    const ed = s.locator('tenants-resident-editor');
    await expect(ed.locator('[data-tenants-editor]')).toBeVisible();
    const from = ed.locator('sw-field[data-from-hint]');
    const date = ed.locator('input[data-f="from"]');
    await expect(from).toHaveAttribute('data-from-hint', 'empty');
    await expect(date).toHaveAttribute('title', 'ריק: תשלומים מחודש יצירת הכרטיס.');
    await date.fill('2027-03-01');
    await expect(from).toHaveAttribute('data-from-hint', 'set');
    await expect(date).toHaveAttribute('title', 'הדייר רואה תשלומים מהחודש הזה.');
    if (isPhone(page)) {
      // the hint is the field's title only; the phone's editor fits without a scroll (TENANTS-EDITOR-PHONE-FIT-2730 below)
      await expect(from.locator('.hint')).toBeHidden();
      await settle(page);
      expect(await bodyFits(ed.locator('sw-dialog')), 'the phone editor does not scroll').toBeLessThanOrEqual(1);
    } else {
      await expect(from.locator('.hint')).toHaveText('הדייר רואה תשלומים מהחודש הזה.');
      // beside "until" (which has its own hint) the hint adds no row to the form
      const until = ed.locator('sw-field:has(input[data-f="until"])');
      const [a, b] = await Promise.all([from.boundingBox(), until.boundingBox()]);
      expect(Math.abs((a?.height ?? 0) - (b?.height ?? -99)), 'the two date fields are one row').toBeLessThanOrEqual(1);
      await settle(page);
      expect(await bodyFits(ed.locator('sw-dialog')), 'the editor does not scroll').toBeLessThanOrEqual(1);
    }
    await ed.locator('.foot button.pill:not(.primary)').click();
    await expect(ed.locator('[data-tenants-editor]')).toHaveCount(0);
    await s.locator('tenants-resident-card [data-move]').click();
    const mv = s.locator('sw-dialog:has([data-move-dialog])');
    await expect(mv.locator('[data-move-start]')).toContainText('יום ההעברה');
    await settle(page);
    expect(await bodyFits(mv), 'the move dialog does not scroll').toBeLessThanOrEqual(1);
    await noScroll(page);
  });

  test('TENANTS-EDITOR-PHONE-FIT-2730: the card editor shows every field and both keys without a scroll, at 1440x900, 1024x768 and 390x844', async ({ page }) => {
    await open(page);
    await toUnit(page);
    const s = scr(page);
    await s.locator('tenants-resident-card [data-edit]').click();
    const ed = s.locator('tenants-resident-editor');
    await expect(ed.locator('[data-tenants-editor]')).toBeVisible();
    await settle(page);
    /** Measures the dialog: its body's overflow, the document's, and every control's box against the body's visible box. */
    const measure = () => ed.locator('sw-dialog').evaluate((d) => {
      const body = d.shadowRoot!.querySelector('.body') as HTMLElement;
      const b = body.getBoundingClientRect();
      const foot = (d.querySelector('.foot') as HTMLElement).getBoundingClientRect();
      const controls = [...d.querySelectorAll('[data-f], [data-save], [data-clear-phone], sw-segmented, sw-dropdown, .foot button')] as HTMLElement[];
      const hidden = controls.filter((c) => {
        const r = c.getBoundingClientRect();
        const inBody = r.top >= b.top - 1 && r.bottom <= b.bottom + 1;
        const inFoot = r.top >= foot.top - 1 && r.bottom <= foot.bottom + 1;
        return r.height === 0 || !(inBody || inFoot);
      }).map((c) => c.getAttribute('data-f') ?? c.tagName.toLowerCase());
      return {
        body: body.scrollHeight - body.clientHeight, bodyBox: Math.round(b.height), content: body.scrollHeight,
        doc: document.documentElement.scrollHeight - innerHeight, hidden, n: controls.length,
      };
    });
    const m = await measure();
    console.log(`editor ${page.viewportSize()?.width}x${page.viewportSize()?.height}: body shows ${m.bodyBox}px, content ${m.content}px, overflow ${m.body}px, document overflow ${m.doc}px, controls ${m.n}, outside ${JSON.stringify(m.hidden)}`);
    expect(m.body, 'the dialog body does not scroll').toBeLessThanOrEqual(1);
    expect(m.doc, 'the document does not scroll').toBeLessThanOrEqual(1);
    expect(m.hidden, 'every field and key is inside the visible dialog').toEqual([]);
    // the date fields keep their own labels on every size
    await expect(ed.locator('input[data-f="from"]')).toBeVisible();
    await expect(ed.locator('input[data-f="until"]')).toBeVisible();
    await noScroll(page);
  });

  for (const assigns of ['all', 'some', undefined] as const) {
    test(`COMMITTEE-ROLE-NOTE-2820: removing the card of a committee member names the role of the user, ${assigns === 'all' ? 'with the way to its screen' : assigns ? 'with the way and whom to ask' : 'and whom to ask'}`, async ({ page }) => {
      await open(page, { assigns });
      await toUnit(page);
      const card = scr(page).locator('tenants-resident-card');
      const dialog = page.locator('sw-confirm-dialog');
      const line = dialog.locator('[data-role-note]');
      await card.locator('[data-remove]').click();
      await expect(line).toContainText('אם יש לו גם שם משתמש במערכת, תפקיד הוועד נשאר שם עד שמסירים אותו במסך "משתמשים והרשאות".');
      await settle(page);
      await page.screenshot({ path: test.info().outputPath('role-note-card.png') });
      const ask = line.locator('[data-role-note-ask]');
      if (assigns) {
        if (assigns === 'all') await expect(ask).toHaveCount(0);
        else await expect(ask).toHaveText('אם אי אפשר להסיר שם, יש לבקש ממנהל המערכת.');
        await line.locator('[data-role-note-link]').click();
        await expect(page).toHaveURL(/#\/system\/access/);
        await expect(dialog, 'the question closes with the page').toHaveCount(0);
        return;
      }
      await expect(ask).toHaveText('יש לבקש ממנהל המערכת.');
      await dialog.locator('[data-confirm-cancel]').click();
      await expect(dialog).toHaveCount(0);
      // the other resident of the unit is not of the committee: the question alone
      await scr(page).locator('[data-tenants-unit="u6-1"]').getByText('משה לוי').first().click();
      await expect(card).toContainText('משה לוי');
      await card.locator('[data-remove]').click();
      await expect(dialog.locator('[data-confirm-text]')).toContainText('משה לוי');
      await expect(line).toHaveCount(0);
    });
  }

  test('COMMITTEE-ROLE-NOTE-2820: the line is in the language of the interface', async ({ page }) => {
    await open(page, { assigns: 'all', lang: 'en' });
    if (isPhone(page)) await scr(page).locator('sw-segmented.steps button').nth(1).click();
    await scr(page).locator('tenants-resident-card [data-remove]').click();
    await expect(page.locator('sw-confirm-dialog [data-role-note]')).toHaveText(/^If they also have a user in the system, .+ Users and permissions\s*$/s);
  });

  test('a full apartment: the editor stops a new number before the server, with the limit in words', async ({ page }) => {
    const calls = await open(page, { limit: 2 });
    await toUnit(page);
    const s = scr(page);
    await s.locator('[data-add-to-unit]').click();
    const ed = s.locator('tenants-resident-editor');
    await expect(ed.locator('[data-phone-usage]')).toContainText('2 מתוך 2');
    await ed.locator('input[data-f="name"]').fill('דייר חדש');
    await ed.locator('input[data-f="phone"]').fill('053-765-4321');
    await ed.locator('[data-save]').click();
    await expect(ed.locator('[data-field-error="phone"]')).toContainText('2 מספרי טלפון');
    expect(calls.posts).toEqual([]);
    // without a number the card is created (the limit counts numbers, not cards)
    await ed.locator('input[data-f="phone"]').fill('');
    await ed.locator('[data-save]').click();
    await expect.poll(() => calls.posts.length).toBe(1);
    expect(calls.posts[0]).toMatchObject({ unit_id: 'u6-1', name: 'דייר חדש', role: 'tenant' });
    expect(calls.posts[0]).not.toHaveProperty('phone');
    await expect(s.locator('[data-notice]')).toContainText('נוצר');
  });

  test('the paired phones: read only when the card counts one, two per page, "end pairing" asks first and then ends it', async ({ page }) => {
    const calls = await open(page, { devices: 3 });
    const s = scr(page);
    await toUnit(page);
    const card = s.locator('tenants-resident-card');
    // newest first: the browser pairing (d2) and the phone with an update (d1); the oldest (d0) on the second page
    await expect(card.locator('[data-device]')).toHaveCount(2);
    await expect(card.locator('[data-device="d2"]')).toContainText('Chrome · Windows');
    await expect(card.locator('[data-device="d1"]')).toContainText('יש עדכון');
    expect(calls.deviceReads).toEqual(['cu6-1-0']);
    await card.locator('.dpager sw-pager').locator('[data-pager-next]').click();
    await expect(card.locator('[data-device="d0"]')).toContainText('Samsung Galaxy S20');
    await card.locator('[data-revoke="d0"]').click();
    const dlg = page.locator('sw-confirm-dialog');
    await expect(dlg.locator('[data-confirm-text]')).toContainText('Samsung Galaxy S20');
    await dlg.locator('[data-confirm-cancel]').click();
    expect(calls.deletes).toEqual([]);
    await card.locator('[data-revoke="d0"]').click();
    await dlg.locator('[data-confirm-ok]').click();
    await expect.poll(() => calls.deletes).toEqual(['d0']);
    await expect(card.locator('[data-device="d0"]')).toHaveCount(0);
    // the second card has no paired phone: the management still reads it once (a phone may wait for approval, a number may be paused), and shows no phone
    await s.locator('[data-person="cu6-1-1"]').click();
    await expect(card.locator('[data-app-state="link_sent"]')).toBeVisible();
    await expect.poll(() => calls.deviceReads.filter((x) => x === 'cu6-1-1')).toEqual(['cu6-1-1']);
    await expect(card.locator('[data-device]')).toHaveCount(0);
  });

  test('TENANTS-CARD-DEVICE-BUTTONS-2730: "approve phone" and "lift the pause" show only when they apply; each asks first, calls its route, and the state updates; nothing scrolls', async ({ page }) => {
    const calls = await open(page, { waiting: true, paused: true });
    const s = scr(page);
    await toUnit(page);
    const card = s.locator('tenants-resident-card');
    await expect(card.locator('[data-device="dw"]')).toContainText('ממתין לאישור ההנהלה');
    await expect(card.locator('[data-approve]')).toHaveCount(1);
    await expect(card.locator('[data-pairing-paused]')).toContainText('מושהה עד');
    await noScroll(page);
    const dlg = page.locator('sw-confirm-dialog');
    // cancel: nothing is sent
    await card.locator('[data-approve="dw"]').click();
    await expect(dlg.locator('[data-confirm-text]')).toContainText('Pixel 9');
    await dlg.locator('[data-confirm-cancel]').click();
    expect(calls.approves).toEqual([]);
    await card.locator('[data-approve="dw"]').click();
    await dlg.locator('[data-confirm-ok]').click();
    await expect.poll(() => calls.approves).toEqual([{ card: 'cu6-1-0', body: { device_id: 'dw', approve: true } }]);
    await expect(card.locator('[data-device="dw"]')).toHaveCount(0);
    await expect(card.locator('[data-approve]')).toHaveCount(0);
    // lift the pause
    await card.locator('[data-resume]').click();
    await dlg.locator('[data-confirm-cancel]').click();
    expect(calls.resumes).toEqual([]);
    await card.locator('[data-resume]').click();
    await dlg.locator('[data-confirm-ok]').click();
    await expect.poll(() => calls.resumes).toEqual(['cu6-1-0']);
    await expect(card.locator('[data-pairing-paused]')).toHaveCount(0);
    await noScroll(page);
  });

  test('TENANTS-CARD-DEVICE-BUTTONS-2730: no key without a waiting phone or a pause', async ({ page }) => {
    await open(page, { devices: 2 });
    const card = scr(page).locator('tenants-resident-card');
    await toUnit(page);
    await expect(card.locator('[data-device]').first()).toBeVisible();
    await expect(card.locator('[data-approve]')).toHaveCount(0);
    await expect(card.locator('[data-resume]')).toHaveCount(0);
  });

  test('TENANTS-CARD-DEVICE-BUTTONS-2730: a caller without the management permission sees the phones but no approve and no lift-the-pause key', async ({ page }) => {
    const calls = await open(page, { devices: 2, waiting: true, paused: true, canManage: false });
    const card = scr(page).locator('tenants-resident-card');
    await toUnit(page);
    await expect(card.locator('[data-device]').first()).toBeVisible();
    await expect(card.locator('[data-approve]')).toHaveCount(0);
    await expect(card.locator('[data-resume]')).toHaveCount(0);
    await expect(card.locator('[data-revoke]')).toHaveCount(0);
    expect(calls.approves).toEqual([]);
  });

  test('worst case: an apartment with 12 cards and 12 numbers, a long Hebrew name - paged pills, ellipsis, nothing scrolls', async ({ page }) => {
    await open(page);
    const s = scr(page);
    await s.locator('tenants-residents-picture button.u[data-unit="u2-1"]').click();
    await expect(s.locator('[data-tenants-unit="u2-1"]')).toBeVisible();
    await expect(s.locator('[data-person]')).toHaveCount(4);
    await expect(s.locator('[data-unit-phones]')).toHaveText('12/12 מספרים');
    const nm = s.locator('tenants-resident-card h3 .nm');
    await expect(nm).toHaveText(LONG);
    await settle(page);
    const fits = await nm.evaluate((el) => el.getBoundingClientRect().right <= (el.closest('.rcard') as HTMLElement).getBoundingClientRect().right + 1);
    expect(fits).toBe(true);
    await noScroll(page);
    // four residents a page wrap inside the panel, at most two lines; the card keeps its room (noScroll: no panel and no card overflows)
    const tops = await s.locator('[data-person]').evaluateAll((els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().top))).size);
    expect(tops).toBeLessThanOrEqual(2);
    await s.locator('[data-tenants-unit] sw-pager').locator('[data-pager-next]').click();
    await expect(s.locator('[data-person="c2-1-4"]')).toBeVisible();
    await noScroll(page);
    if (!isNarrow(page)) {
      // the tree's page is what its panel holds (measured): the floors and the open floor's nine units take more than one page, the
      // pager under them; the next page draws inside the panel too
      const tp = s.locator('[data-tenants-tree] sw-pager');
      await expect(tp.locator('[data-pager-at]')).toHaveText(/^1 \/ [2-9]$/);
      await tp.locator('[data-pager-next]').click();
      await expect(tp.locator('[data-pager-at]')).toHaveText(/^2 \/ [2-9]$/);
      await noScroll(page);
    }
  });

  test('the long lists set to scroll: every row drawn, no pager, the lists scroll inside their panel only', async ({ page }) => {
    await open(page, {}, '&long_lists=scroll');
    const s = scr(page);
    await s.locator('tenants-residents-picture button.u[data-unit="u2-1"]').click();
    await expect(s.locator('[data-person]')).toHaveCount(12);
    await expect(s.locator('[data-tenants-unit] sw-pager')).toHaveCount(0);
    await expect(s).toHaveAttribute('data-long-lists', 'scroll');
    await noScroll(page);
  });

  test('a long building name ends in an ellipsis beside the building picker; the whole name is its title', async ({ page }) => {
    await open(page);
    const s = scr(page);
    const name = s.locator('[data-tenants-building] h2 .t');
    await expect(name).toHaveAttribute('title', 'מגדל הים - בניין מגורים עם שם ארוך מאוד לבדיקה');
    await settle(page);
    const g = await s.locator('[data-tenants-building]').evaluate((panel) => {
      const h2 = panel.querySelector('h2')!.getBoundingClientRect();
      const chip = panel.querySelector('[data-building-picker]')!.shadowRoot!.querySelector('[data-dropdown-chip]')!.getBoundingClientRect();
      const t = panel.querySelector('h2 .t') as HTMLElement;
      return { inside: chip.left >= h2.left - 1 && chip.right <= h2.right + 1, cut: t.scrollWidth > t.clientWidth };
    });
    expect(g.inside, 'the picker stays inside the heading').toBe(true);
    if (isNarrow(page)) expect(g.cut, 'the long name gives way').toBe(true);
    await noScroll(page);
  });

  test('SMALL-FINDINGS-2810: the keys of the line say their name at every width; the number of every unit in the picture is readable, light and dark', async ({ page }, info) => {
    await install(page);
    for (const scheme of ['light', 'dark']) {
      await gotoApp(page, screenUrl().replace('scheme=light', `scheme=${scheme}`));
      const s = scr(page);
      await expect(s.getByRole('button', { name: 'סינון', exact: true })).toBeVisible({ timeout: 30_000 });
      await expect(s.getByRole('button', { name: 'כרטיס דייר חדש', exact: true })).toBeVisible();
      await expect(s.locator('[data-kind="vacant"]')).toHaveCount(1);
      await noScroll(page);
      // each number as it is drawn: its colour over the unit's own, both let through by the unit's opacity to the panel behind
      const drawn = await s.locator('tenants-residents-picture').evaluate((el) => {
        const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
        const at = (...layers: [string, number][]) => {
          c.globalAlpha = 1;
          c.clearRect(0, 0, 1, 1);
          for (const [colour, alpha] of layers) { c.globalAlpha = alpha; c.fillStyle = colour; c.fillRect(0, 0, 1, 1); }
          return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3);
        };
        const panel = getComputedStyle(el.closest('.panel') as Element).backgroundColor;
        return [...el.shadowRoot!.querySelectorAll<HTMLElement>('.u[data-unit], .fno, .ground')].map((u) => {
          const st = getComputedStyle(u);
          const own = Number(st.opacity);
          return { what: `${u.dataset.kind ?? u.className} ${u.dataset.s ?? ''} ${u.textContent?.trim()}`, text: at([panel, 1], [st.backgroundColor, own], [st.color, own]), back: at([panel, 1], [st.backgroundColor, own]) };
        });
      });
      expect(drawn.length).toBeGreaterThan(19);
      expect(drawn.map((d) => ({ what: d.what, ratio: ratio(d.text, d.back) })).filter((d) => d.ratio < 4.5), scheme).toEqual([]);
      if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS_DIR ?? '../docs/design/evidence/SMALL-FINDINGS-2810'}/residents-${scheme}-${info.project.name}.png` });
      await page.goto('about:blank');
    }
  });

  test('an empty building and no buildings at all', async ({ page }) => {
    await open(page);
    const s = scr(page);
    await s.locator('[data-building-picker] [data-dropdown-chip]').click();
    await s.locator('[data-building-picker] [role="option"][data-id="b-empty"]').click();
    await expect(s.locator('tenants-residents-picture .none')).toBeVisible();
    await expect(s.locator('[data-kpi="cards"] b')).toHaveText('0');
    await toUnit(page);
    await expect(s.locator('[data-tenants-unit=""]')).toBeVisible();
    await noScroll(page);
  });

  test('no building to show; the module switched off on the server; the module off in the session', async ({ page }) => {
    await open(page, { noBuildings: true });
    await expect(scr(page).locator('[data-no-buildings]')).toBeVisible();
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await open(page, { off: true }, '&off=1'); // another address: the same one with its hash would not load the page again
    await expect(scr(page).locator('[data-tenants-off]')).toBeVisible();
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await install(page, { sessionOff: true });
    await gotoApp(page, screenUrl());
    await expect(page.locator('sw-app tenants-index [data-tenants-state="off"]')).toBeVisible();
    await expect(scr(page)).toHaveCount(0);
  });
});

// ---------------------------------------------------------------- LOW-SCREEN-CUTS-2810: a low window

type Lang = 'he' | 'en' | 'ru' | 'ar';
/** Hebrew and English are the user's choice, kept before the page starts. Arabic and Russian are not in the switch, and this screen has no words in them: it stays in
 *  Hebrew there. `<html lang>` asks for them on the open page (as in evidence-i18n-arru-2550), so what is tested is that such a page is as whole as the others. */
async function speak(page: Page, lang: Lang) {
  if (lang === 'ru' || lang === 'ar') return;
  await page.addInitScript((l) => { try { localStorage.setItem('sw.ui.lang', l); } catch { /* about:blank has no storage */ } }, lang);
  await page.route('**/api/v1/me/prefs', (r) => json(r, { prefs: { 'ui.lang': lang }, stored: ['ui.lang'], updated_at: null }));
}

async function words(page: Page, lang: Lang) {
  if (lang === 'ru' || lang === 'ar') {
    await page.evaluate((l) => { document.documentElement.lang = l; document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr'; }, lang);
  }
  await page.locator(`html[data-lang-words="${lang}"]`).waitFor({ state: 'attached', timeout: 30_000 });
  await settle(page);
  const said = await scr(page).locator('.kpis .kpi span.l').first().textContent();
  expect(said, 'the words of the screen').toMatch(lang === 'en' ? /^[A-Za-z ]+$/ : /[\u05d0-\u05ea]/);
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('sw-app')!).direction)).toBe(lang === 'he' || lang === 'ar' ? 'rtl' : 'ltr');
}

/** What of the card and of the row of figures is outside its box, in px: every line of the card stands inside it, and the figures stand in one row with their words whole. */
async function lowCuts(page: Page) {
  await settle(page);
  return scr(page).evaluate((host) => {
    const root = host.shadowRoot!;
    const box = (el: Element) => el.getBoundingClientRect();
    const rcard = root.querySelector('tenants-resident-card')?.shadowRoot?.querySelector('.rcard') ?? null;
    const lines = rcard ? [...rcard.querySelectorAll('h3, .kv, .dev, .dpager, .err')].filter((l) => box(l).height > 0) : [];
    const end = rcard ? box(rcard).bottom : 0;
    // sideways: a key or a tag that stands over the end of the card, or of the value that holds it
    const past = (el: Element, of: Element) => box(el).left < box(of).left - 0.5 || box(el).right > box(of).right + 0.5;
    const aside = rcard ? [...rcard.querySelectorAll('h3 > *, h3 button, .kv > *, .kv .tag, .dev > *')].filter((el) => box(el).width > 0 && past(el, el.closest('.kv .v') ?? rcard))
      .map((el) => el.getAttribute('aria-label') ?? el.textContent!.trim()) : [];
    const kpis = [...root.querySelectorAll('.kpis .kpi')].filter((k) => box(k).height > 0);
    const words = kpis.map((k) => k.querySelector<HTMLElement>('span.l')!);
    return {
      lines: lines.length,
      under: lines.filter((l) => box(l).bottom > end + 0.5).map((l) => l.getAttribute('data-device') ?? l.querySelector('.k')?.textContent ?? l.className),
      aside, name: rcard ? Math.round(box(rcard.querySelector('h3 .nm')!).width) : 0,
      over: rcard ? Math.max(0, rcard.scrollHeight - rcard.clientHeight) : 0,
      kpis: kpis.length,
      rows: new Set(kpis.map((k) => Math.round(box(k).top))).size,
      cutWords: words.filter((w) => w.scrollWidth > w.clientWidth + 1 || w.scrollHeight > w.clientHeight + 1).map((w) => w.textContent),
    };
  });
}

const LOW: Record<string, { width: number; height: number }[]> = { desktop: [{ width: 1280, height: 720 }], tablet: [{ width: 1024, height: 700 }], mobile: [{ width: 390, height: 700 }] };

test.describe('LOW-SCREEN-CUTS-2810 the resident card and the row of figures in a low window', () => {
  for (const lang of ['he', 'en', 'ar'] as const) {
    for (const kind of ['usual', 'full'] as const) {
      test(`${lang}: ${kind === 'full' ? 'a card with every line it can have' : 'an ordinary card with two paired phones'} is whole, and the figures stand in one row`, async ({ page }, info) => {
        for (const size of LOW[info.project.name] ?? []) {
          await page.setViewportSize(size);
          await open(page, { lang, ...(kind === 'full' ? { devices: 3, waiting: true, paused: true, full: true, arabic: lang === 'ar' } : { devices: 2 }) });
          const s = scr(page);
          await toUnitIn(page);
          await expect(s.locator('tenants-resident-card [data-device]').first()).toBeAttached(); // its phones are here; in pages they may stand on the second
          await words(page, lang);
          const m = await lowCuts(page);
          if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/residents-${kind}-${size.width}x${size.height}-${lang}.png` });
          console.log(`LOW ${lang} ${kind} ${size.width}x${size.height} ${JSON.stringify(m)}`);
          expect(m.under, 'lines of the card under its end').toEqual([]);
          expect(m.aside, 'what stands over the end of the card or of its line').toEqual([]);
          expect(m.name, 'the name of the resident can be read').toBeGreaterThanOrEqual(60);
          expect(m.over, 'the card holds more than it shows').toBeLessThanOrEqual(1);
          if (m.kpis) expect(m.rows, 'the figures stand in one row').toBe(1);
          expect(m.cutWords, 'words of a figure that are cut').toEqual([]);
          await noScroll(page);
          const next = s.locator('tenants-resident-card [data-card-pager] [data-pager-next]');
          if (process.env.SW_SHOTS && (await next.count())) {
            await next.click();
            await settle(page);
            await page.screenshot({ path: `${process.env.SW_SHOTS}/residents-${kind}-${size.width}x${size.height}-${lang}-page2.png` });
          }
        }
      });
    }
  }
});

/** Every line of the card by its name (a phone by its id), through whichever pager the card has. */
async function everyLine(page: Page): Promise<string[]> {
  const card = scr(page).locator('tenants-resident-card');
  const seen: string[] = [];
  for (let n = 0; n < 12; n++) {
    await settle(page);
    seen.push(...(await card.evaluate((host) => [...host.shadowRoot!.querySelectorAll('.kv, .dev')].filter((l) => l.getBoundingClientRect().height > 0)
      .map((l) => l.getAttribute('data-device') ?? l.querySelector('.k')!.textContent!.trim()))));
    const next = card.locator('.dpager [data-pager-next]');
    if (!(await next.count()) || (await next.isDisabled())) break;
    await next.click();
  }
  return [...new Set(seen)];
}

test('LOW-SCREEN-CUTS-2810: a low window hides no line of the card, and a taller one brings the card back as it was', async ({ page }, info) => {
  const low = (LOW[info.project.name] ?? [])[0];
  await page.setViewportSize({ width: low.width, height: 1400 });
  await open(page, { devices: 3, waiting: true, paused: true, full: true });
  await toUnitIn(page);
  const card = scr(page).locator('tenants-resident-card');
  await expect(card.locator('[data-device]').first()).toBeVisible();
  await settle(page);
  await expect(card).toHaveAttribute('data-fit', '0'); // room for everything: the card as designed
  await expect(card.locator('[data-card-pager]')).toHaveCount(0);
  const tall = await everyLine(page);
  expect(tall.length, tall.join(', ')).toBe(13); // nine lines, three phones and the one that waits
  await page.setViewportSize(low);
  expect((await everyLine(page)).sort()).toEqual([...tall].sort());
  await page.setViewportSize({ width: low.width, height: 1400 });
  await settle(page);
  await expect(card).toHaveAttribute('data-fit', '0');
  await expect(card.locator('[data-card-pager]')).toHaveCount(0);
});

for (const lang of ['he', 'en', 'ru', 'ar'] as const) {
  test(`LOW-SCREEN-CUTS-2810 ${lang}: the figures stand in one row, inside the page, at every width that shows them`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'one run sweeps the widths');
    await open(page, { lang });
    await expect(scr(page).locator('.kpis .kpi')).toHaveCount(6); // the counts of the building are here
    await words(page, lang);
    for (let width = 900; width <= 1440; width += 60) {
      await page.setViewportSize({ width, height: 800 });
      const m = await lowCuts(page);
      expect(m.kpis, String(width)).toBe(6);
      expect(m.rows, String(width)).toBe(1);
      expect(await scr(page).evaluate((h) => { const k = h.shadowRoot!.querySelector('.kpis')!; return k.scrollWidth - k.clientWidth; }), `${width}: the row is wider than its place`).toBeLessThanOrEqual(0);
      if (m.cutWords.length) console.log(`WORDS ${lang} ${width} ${m.cutWords.join(' | ')}`);
      expect(m.cutWords, String(width)).toEqual([]);
      if (process.env.SW_SHOTS && width === 900) await page.screenshot({ path: `${process.env.SW_SHOTS}/figures-900-${lang}.png` });
    }
  });
}

/** toUnit in either language: the second key of the steps. */
async function toUnitIn(page: Page) {
  if (isPhone(page)) await scr(page).locator('sw-segmented.steps button, sw-segmented.steps [role="radio"]').nth(1).click();
}

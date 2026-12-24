import { test, expect, type Page, type Route } from '@playwright/test';
import { installGeneratorMock } from './generator-mocks';
import { gotoApp } from './helpers/app-ready';
import { settle } from './helpers/settle';
import { named, nameOf } from './helpers/unit-types';

// TENANTS-MULTI-UNIT (docs/changes/TENANTS-MULTI-UNIT.md): one person, several units, in the residents tab of Tenant Relations - every
// project (desktop 1440x900, tablet 1024x768, phone 390x844), against a mocked API. The card lists its extra units; the management
// adds one through a dialog (only the units it may take: not the home unit, not one it holds, not a vacant one) and removes one after a
// confirmation; the person appears in the extra unit with the "extra unit" mark (the unit's people, the card, the list row); the
// committee sees the units without the keys; nothing scrolls. Invented data only.

// UNIT-TYPES-2780: every unit of an answer carries its type and its name, as the server sends them
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(named(body)) });

interface Opts { canManage?: boolean; refuse?: string }
interface Calls { adds: Record<string, unknown>[]; removes: string[] }

const unit = (id: string, floor: string, label: string, cards: number, kind = 'apartment') =>
  ({ id, floor_id: floor, label, kind, entrance: '', sort_order: 0, cards, state: kind === 'vacant' ? 'vacant' : cards ? 'occupied' : 'empty', revision: 1 });

const STRUCTURE = {
  building_id: 'b1', revision: 'r1', floors: [
    { id: 'f3', name: 'קומה 3', level: 3, units: [unit('u5', 'f3', '5', 1), unit('u6', 'f3', '6', 1), unit('u7', 'f3', '7', 0)] },
    { id: 'f2', name: 'קומה 2', level: 2, units: [unit('u9', 'f2', '9', 1), unit('u10', 'f2', '10', 0, 'vacant')] },
  ],
};

function card(o: Opts, id: string, name: string, home: string, extras: string[], extraHere = false) {
  const mgmt = o.canManage ?? true;
  const labels: Record<string, string> = { u5: '5', u6: '6', u7: '7', u9: '9' };
  const floors: Record<string, string> = { u5: 'f3', u6: 'f3', u7: 'f3', u9: 'f2' };
  return {
    id, unit_id: home, name, role: 'owner', phone_masked: '••••••01', wa_consent: mgmt ? 'yes' : null, lives_from: null, lives_until: null, lang: mgmt ? 'he' : null,
    revision: 4, app: { state: 'none', link_sent_at: null, devices: 0 }, extra_unit: extraHere,
    extra_units: extras.map((u) => ({ unit_id: u, label: labels[u], unit_name: nameOf('apartment', labels[u]), floor_id: floors[u], lives_from: mgmt ? '2027-01-01' : null })),
  };
}

function detail(o: Opts, c: ReturnType<typeof card>) {
  const mgmt = o.canManage ?? true;
  return { ...c, building_id: 'b1', floor_id: 'f3', phone_confirmed: mgmt ? false : null, wa_consent_via: mgmt ? 'management' : null, marketing_consent: mgmt ? 'unknown' : null,
    link_sent_count: mgmt ? 0 : null, created_at: mgmt ? '2026-12-01T08:00:00Z' : null, updated_at: mgmt ? '2026-12-01T08:00:00Z' : null, ...(mgmt ? { note: '' } : {}) };
}

async function install(page: Page, o: Opts = {}): Promise<Calls> {
  const mgmt = o.canManage ?? true;
  await installGeneratorMock(page, { perms: ['tenants.view', ...(mgmt ? ['tenants.manage'] : []), 'notices.view'], count: 0,
    modules: { tickets: false, notices: true, tenants: true, tenants_kind: 'residential' } as unknown as { tickets: boolean } });
  const calls: Calls = { adds: [], removes: [] };
  let extras = ['u6'];
  const dana = (here = false) => card(o, 'c-dana', 'דנה לוי-אברהמי', 'u5', extras, here);
  const eli = () => card(o, 'c-eli', 'אלי מזרחי', 'u9', []);
  await page.route('**/api/v1/tenants/**', async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    const p = u.pathname.replace(/^.*\/api\/v1\//, '');
    const m = req.method();
    if (p === 'tenants/summary') {
      const can = { view: true, manage: mgmt, structure: mgmt, phones: true, file: false, file_export: false, reveal: false, messages_send: false, messages_urgent: false,
        receipts: false, inbox: false, inbox_committee: false, payments_view: false, payments_manage: false, committee: !mgmt, configure: false };
      return json(route, { kind: 'residential', can, buildings: [{ id: 'b1', name: 'בניין הדקל', site_id: 's1', site_name: 'האתר', kind: 'residential', floors: 2, units: 5, cards: 2,
        committee: !mgmt, can_manage: mgmt, sees_phones: true }] });
    }
    if (p === 'tenants/buildings/b1/structure') return json(route, STRUCTURE);
    if (p === 'tenants/buildings/b1/residents') {
      return json(route, { building_id: 'b1', limits: { phones_per_unit: 4, devices_per_phone: 2 }, sees_phones: true, can_manage: mgmt, committee: !mgmt,
        counts: { units: 5, cards: 2, app: 0, wa: mgmt ? 2 : 0, none: mgmt ? 0 : 2, link_sent: 0, former: 0 }, floors: [{ id: 'f3', cards: 1 }, { id: 'f2', cards: 1 }], // one person in u5 and u6
        units: [{ id: 'u5', reach: 'wa', cards: 1, phones: 1, former: 0 }, { id: 'u6', reach: 'wa', cards: 1, phones: 1, former: 0 }, { id: 'u7', reach: 'empty', cards: 0, phones: 0, former: 0 },
          { id: 'u9', reach: 'wa', cards: 1, phones: 1, former: 0 }, { id: 'u10', reach: 'empty', cards: 0, phones: 0, former: 0 }] });
    }
    if (p === 'tenants/buildings/b1/cards/search' && m === 'POST') {
      const row = (c: ReturnType<typeof card>, unitId: string, label: string, floor: string, level: number) => ({ ...c, unit_id: unitId, unit_label: label, floor_id: floor,
        floor_name: `קומה ${level}`, floor_level: level, status: 'current', channel: mgmt ? 'wa' : 'none', removed: false, removed_at: null });
      const rows = [row(dana(), 'u5', '5', 'f3', 3), ...extras.map((x) => row(dana(true), x, x.slice(1), 'f3', 3)), row(eli(), 'u9', '9', 'f2', 2)];
      return json(route, { total: rows.length, people: new Set(rows.map((r) => r.id)).size, offset: 0, limit: 20, rows });
    }
    const unitCards = /^tenants\/units\/([^/]+)\/cards$/.exec(p);
    if (unitCards) {
      const id = unitCards[1];
      const un = STRUCTURE.floors.flatMap((f) => f.units).find((x) => x.id === id);
      const cards = id === 'u5' ? [dana()] : id === 'u9' ? [eli()] : extras.includes(id) ? [dana(true)] : [];
      return json(route, { unit: { ...un, cards: cards.length, state: cards.length ? 'occupied' : un?.state }, cards });
    }
    if (p === 'tenants/cards/c-dana' && m === 'GET') return json(route, { card: detail(o, dana()) });
    if (p === 'tenants/cards/c-eli' && m === 'GET') return json(route, { card: detail(o, eli()) });
    if (p === 'tenants/cards/c-dana/units' && m === 'POST') {
      const body = req.postDataJSON() as Record<string, unknown>;
      calls.adds.push(body);
      if (o.refuse) return json(route, { code: o.refuse, user_message: 'סירוב', details: { field: 'phone' } }, 409);
      extras = [...extras, String(body.unit_id)];
      return json(route, { card: detail(o, dana()) });
    }
    const rm = /^tenants\/cards\/c-dana\/units\/([^/]+)$/.exec(p);
    if (rm && m === 'DELETE') {
      calls.removes.push(`${rm[1]}?${u.searchParams.get('revision')}`);
      extras = extras.filter((x) => x !== rm[1]);
      return route.fulfill({ status: 204 });
    }
    return json(route, { code: 'not_found', user_message: 'לא נמצא' }, 404);
  });
  return calls;
}

const scr = (page: Page) => page.locator('sw-app tenants-residents');
const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1440) < 900;
const shot = (page: Page, name: string, info: { project: { name: string } }) =>
  page.screenshot({ path: `../docs/evidence/tenants-multi-unit/${name}-${info.project.name}.png` });

async function open(page: Page, o: Opts = {}) {
  const calls = await install(page, o);
  await gotoApp(page, '/?design=a&skin=classic&scheme=light#/tenants/residents');
  await expect(scr(page)).toBeVisible({ timeout: 30_000 });
  if (isPhone(page)) await scr(page).locator('sw-segmented.steps').getByText('היחידה').click();
  await expect(scr(page).locator('[data-tenants-unit="u5"]')).toBeVisible();
  return calls;
}

async function noScroll(page: Page) {
  await settle(page);
  const r = await scr(page).evaluate((host) => {
    const root = host.shadowRoot!;
    const over = (el: Element) => (el as HTMLElement).scrollHeight > (el as HTMLElement).clientHeight + 1 || (el as HTMLElement).scrollWidth > (el as HTMLElement).clientWidth + 1;
    const panels = [...root.querySelectorAll('.panel')].filter((p) => (p as HTMLElement).offsetParent !== null);
    const rcard = root.querySelector('tenants-resident-card')?.shadowRoot?.querySelector('.rcard') ?? null;
    return { doc: document.documentElement.scrollHeight - innerHeight, docW: document.documentElement.scrollWidth - innerWidth,
      panels: panels.filter(over).map((p) => p.getAttribute('data-step') ?? p.className), card: rcard ? over(rcard) : false };
  });
  expect(r.doc, 'the document does not scroll').toBeLessThanOrEqual(1);
  expect(r.docW, 'no sideways scroll').toBeLessThanOrEqual(1);
  expect(r.panels, 'no panel overflows').toEqual([]);
  expect(r.card, 'the card fits its panel').toBe(false);
}

test.describe('TENANTS-MULTI-UNIT the residents tab', () => {
  test('the card lists its extra units; the management adds one from the units it may take; nothing scrolls', async ({ page }, info) => {
    const calls = await open(page);
    const c = scr(page).locator('tenants-resident-card');
    await expect(c.locator('[data-extra-unit="u6"]')).toContainText('דירה 6');
    await expect(c.locator('[data-remove-unit="u6"]')).toBeVisible();
    await expect(c.locator('[data-extra-here]')).toHaveCount(0); // shown in its home unit
    await noScroll(page);
    await shot(page, 'card', info);
    await c.locator('[data-add-unit]').click();
    const dlg = scr(page).locator('[data-unit-dialog]');
    await expect(dlg).toBeVisible();
    const ids = await dlg.locator('sw-dropdown').evaluate((el) => ((el as HTMLElement & { items: { id: string }[] }).items ?? []).map((x) => x.id));
    expect(ids, 'not the home unit, not a unit it holds, not a vacant unit').toEqual(['u7', 'u9']);
    await shot(page, 'add-dialog', info);
    await dlg.locator('sw-dropdown').evaluate((el) => el.dispatchEvent(new CustomEvent('change', { detail: { id: 'u7' }, bubbles: true, composed: true })));
    await scr(page).locator('[data-unit-save]').click();
    await expect(dlg).toHaveCount(0);
    expect(calls.adds).toEqual([{ revision: 4, unit_id: 'u7' }]);
    await expect(c.locator('[data-extra-unit="u7"]')).toContainText('דירה 7');
    await expect(scr(page).locator('[data-notice]')).toContainText('נוספה יחידה: דירה 7');
    await noScroll(page);
  });

  test('a refused add says why in the dialog (the apartment already holds the number)', async ({ page }) => {
    await open(page, { refuse: 'tenants_phone_taken' });
    const c = scr(page).locator('tenants-resident-card');
    await c.locator('[data-add-unit]').click();
    const dlg = scr(page).locator('[data-unit-dialog]');
    await dlg.locator('sw-dropdown').evaluate((el) => el.dispatchEvent(new CustomEvent('change', { detail: { id: 'u9' }, bubbles: true, composed: true })));
    await scr(page).locator('[data-unit-save]').click();
    await expect(dlg.locator('[data-unit-error]')).toContainText('כבר רשום בכרטיס אחר באותה יחידה');
  });

  test('removing an extra unit asks first, then calls the route with the revision', async ({ page }) => {
    const calls = await open(page);
    const c = scr(page).locator('tenants-resident-card');
    await c.locator('[data-remove-unit="u6"]').click();
    const dlg = page.locator('sw-confirm-dialog');
    await expect(dlg.locator('[data-confirm-text]')).toContainText('דירה 6');
    await dlg.locator('[data-confirm-ok]').click();
    await expect.poll(() => calls.removes).toEqual(['u6?4']);
    await expect(c.locator('[data-extra-unit="u6"]')).toHaveCount(0);
  });

  test('the person appears in the extra unit, marked as an extra unit', async ({ page }, info) => {
    await open(page);
    const s = scr(page);
    if (isPhone(page)) await s.locator('sw-segmented.steps').getByText('הבניין').click();
    await s.locator('tenants-residents-picture button.u[data-unit="u6"]').click();
    if (isPhone(page)) await s.locator('sw-segmented.steps').getByText('היחידה').click();
    await expect(s.locator('[data-tenants-unit="u6"]')).toBeVisible();
    await expect(s.locator('[data-person="c-dana"]')).toHaveAttribute('data-extra-unit', '');
    await expect(s.locator('tenants-resident-card [data-extra-here]')).toHaveText('יחידה נוספת');
    await noScroll(page);
    await shot(page, 'extra-unit', info);
  });

  test('the person is counted once in the tree: on the floor, in the building, and in the results of a search', async ({ page }) => {
    await open(page);
    const s = scr(page);
    const tree = s.locator('[data-tenants-tree] sw-place-tree');
    test.skip(!(await tree.isVisible()), 'this size has no tree');
    const n = (row: string) => tree.locator(`[data-place-row="${row}"] .n`);
    await expect(n('b:b1'), 'Dana (two units) and Eli').toHaveText('2');
    await expect(n('f:f3')).toHaveText('1');
    await expect(n('f:f2')).toHaveText('1');
    await expect(n('u:u5')).toHaveText('1');
    await expect(n('u:u6'), 'she is in each of her units').toHaveText('1');
    await s.locator('[data-search]').locator('input').fill('דנה');
    await expect(s.locator('[data-results-count]')).toContainText('2'); // the three rows of the answer are two people
  });

  test('the committee sees the units without the keys', async ({ page }) => {
    await open(page, { canManage: false });
    const c = scr(page).locator('tenants-resident-card');
    await expect(c.locator('[data-extra-unit="u6"]')).toContainText('דירה 6');
    await expect(c.locator('[data-remove-unit]')).toHaveCount(0);
    await expect(c.locator('[data-add-unit]')).toHaveCount(0);
    await noScroll(page);
  });
});

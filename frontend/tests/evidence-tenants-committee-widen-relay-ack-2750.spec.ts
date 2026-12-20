import { test, expect, type Page, type Route, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock, url } from './generator-mocks';
import { settle } from './helpers/settle';
import { pageScroll } from './helpers/skin-qa-probe';
import type { TenantCommitteeView } from '../src/api/generated/wire-tenants-committee';
import type { TenantCommitteeItem } from '../src/api/generated/wire-tenants-committee-items';

// TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750 evidence (docs/changes/TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750.md): the chain
// review's C4 on the REAL build against mocked routes - invented buildings, names and schedules only, no device, no server. Widening the
// bound of an item whose schedule drives a relay is refused by the server (422 tenants_committee_relay_ack, judged on its fresh read); the
// bound dialog then shows the exposure's own check box with a hint, the save waits for it, and the second save sends `relay_ack: true`.
// A narrower bound sends no confirmation, also after the ask. English. Nothing scrolls on a desktop, a 1024 x 768 tablet or a phone.
// Screenshots in docs/design/evidence/TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750/.
//   npm run build && SW_BASE_URL=http://127.0.0.1:4791/ npx playwright test tests/evidence-tenants-committee-widen-relay-ack-2750.spec.ts --workers=1
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '../../docs/design/evidence/TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750');
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const err = (code: string, msg: string, details: Record<string, unknown> = {}) => ({ code, user_message: msg, retryable: false, correlation_id: 'mock', details });
const NOW = '2026-12-19T08:00:00Z';
const PERMS = ['tenants.view', 'tenants.manage', 'tenants.committee.manage', 'tenants.committee.approve', 'tenants.committee.expose', 'schedules.view'];
const RELAY_LABEL = 'בדקתי מה מחובר לממסר, ואין בו מנעול, צופר או שער';
const REFUSED_HE = 'התזמון מפעיל ממסר. צריך לאשר שבדקתם מה מחובר לממסר, ושאין בו מנעול, צופר או שער.';

const item = (id: string, o: Partial<TenantCommitteeItem> = {}): TenantCommitteeItem => ({
  id, building_id: 'b1', schedule_id: `s${id}`, schedule_name: 'Lobby relay', slot_index: 0, field: 'start', kind: 'time', value: 450, min: 420, max: 540,
  step: 15, name_he: 'ממסר הלובי', name_en: 'Lobby relay', sensitive: false, lowering: false, state: 'active', exposed_by: 'u-admin',
  exposed_at: '2026-12-18T08:00:00Z', updated_at: '2026-12-18T08:00:00Z', revision: 2, change: null, ...o,
});
/** The server's offers_more (services/committee_schedules.py). */
const wider = (it: TenantCommitteeItem, lo: number, hi: number, step: number): boolean =>
  lo < it.min || hi > it.max || (lo - it.min) % it.step !== 0 || step % it.step !== 0;

type Call = { method: string; path: string; body: unknown };

async function install(page: Page): Promise<Call[]> {
  const calls: Call[] = [];
  let items = [item('i1'), item('i2', { schedule_id: 'sL', schedule_name: 'Lobby lights', name_he: 'תאורת הלובי', name_en: 'Lobby lights' })];
  const relay = new Set(['si1']); // the schedules that drive a relay: the server knows it from its fresh read, the board does not
  await page.clock.setFixedTime(new Date(NOW));
  await installGeneratorMock(page, { perms: PERMS, count: 0,
    modules: { tickets: false, notices: true, tenants: true, tenants_kind: 'residential' } as unknown as { tickets: boolean } });
  const can = { manage: true, expose: true, approve: true };
  const view = (): TenantCommitteeView => ({
    buildings: [{ id: 'b1', name: 'מגדל האלה', site_name: 'אתר לדוגמה', kind: 'residential', can }],
    building_id: 'b1', kind: 'residential', can, members: [],
    counts: { members: 0, suspended: 0, approved: 0, pending: 0 }, settings: [], settings_revision: 3,
  });
  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    const p = u.pathname.replace(/^.*\/api\/v1\//, '');
    const method = req.method();
    if (!p.startsWith('tenants/')) return route.fallback();
    const body: unknown = method === 'GET' || method === 'DELETE' ? null : (() => { try { return req.postDataJSON(); } catch { return null; } })();
    calls.push({ method, path: p + u.search, body });
    if (p === 'tenants/summary') return json(route, { kind: 'residential', buildings: [], can: {} });
    if (p === 'tenants/committee' && method === 'GET') return json(route, view());
    if (p === 'tenants/committee/activity') return json(route, { total: 0, offset: 0, limit: 5, rows: [] });
    if (p === 'tenants/committee/items' && method === 'GET') return json(route, { building_id: 'b1', items, can: { expose: true, approve: true } });
    const patch = /^tenants\/committee\/items\/(\w+)$/.exec(p);
    if (patch && method === 'PATCH') {
      const b = body as { min?: number; max?: number; step?: number; name_he?: string; name_en?: string; relay_ack?: boolean };
      const it = items.find((i) => i.id === patch[1])!;
      if (wider(it, b.min ?? it.min, b.max ?? it.max, b.step ?? it.step) && relay.has(it.schedule_id) && b.relay_ack !== true) {
        return json(route, err('tenants_committee_relay_ack', REFUSED_HE, { message_en: 'The schedule drives a relay: confirm that you checked what is wired to it (no lock, siren or gate).' }), 422);
      }
      const { relay_ack: _ack, ...rest } = b;
      items = items.map((i) => (i.id !== it.id ? i : { ...i, ...rest, revision: i.revision + 1 }));
      return json(route, { item: items.find((i) => i.id === it.id) });
    }
    return json(route, err('not_found', 'לא נמצא (בדיקה)'), 404);
  });
  return calls;
}

const screen = (page: Page) => page.locator('sw-app tenants-committee');
const panel = (page: Page) => screen(page).locator('tenants-committee-items');
const narrow = (info: TestInfo) => info.project.name === 'mobile';
const patches = (calls: Call[], id: string) => calls.filter((c) => c.method === 'PATCH' && c.path === `tenants/committee/items/${id}`).map((c) => c.body);

async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, `operator-${name}-${info.project.name}.png`) });
}

/** Nothing scrolls: not the page or the shell's main area, the screen ends inside the window, and no open dialog scrolls. */
async function noScroll(page: Page, where: string): Promise<void> {
  await settle(page);
  const over = await pageScroll(page);
  expect(over.sideways, `${where}: no sideways scroll`).toBeLessThanOrEqual(1);
  expect(over.vertical, `${where}: the committee screen does not scroll`).toBeLessThanOrEqual(1);
  const dialogs = page.locator('tenants-committee-items sw-dialog[open]');
  for (let i = 0; i < await dialogs.count(); i += 1) {
    const inner = await dialogs.nth(i).evaluate((el) => {
      const body = el.shadowRoot!.querySelector<HTMLElement>('.body');
      const box = el.shadowRoot!.querySelector<HTMLElement>('.box');
      return { body: body ? body.scrollHeight - body.clientHeight : 0, box: box ? box.scrollHeight - box.clientHeight : 0 };
    });
    expect(inner.body, `${where}: the dialog body does not scroll`).toBeLessThanOrEqual(1);
    expect(inner.box, `${where}: the dialog does not scroll`).toBeLessThanOrEqual(1);
  }
}

async function openSetting(page: Page, info: TestInfo, id: string) {
  await page.goto(url('/tenants/committee'));
  if (narrow(info)) await screen(page).locator('[data-step-pick] button[data-step="items"]').click();
  await expect(panel(page).locator('[data-item-list]')).toBeVisible({ timeout: 30_000 });
  await panel(page).locator(`[data-item="${id}"]`).click();
  const d = panel(page).locator(`sw-dialog[data-item-dialog="${id}"]`);
  await d.locator('[data-item-tab] button[data-tab="setting"]').click();
  await expect(d.locator('[data-save-bound]')).toBeVisible();
  return d;
}

const BOUND = { revision: 2, min: 420, step: 15, name_he: 'ממסר הלובי', name_en: 'Lobby relay' };

test.describe('Tenant Relations: widening a relay item\'s bound asks for the relay confirmation (operator)', () => {
  test('a wider bound of a relay item: the server asks, the exposure\'s check box appears, and the second save sends the confirmation', async ({ page }, info) => {
    const calls = await install(page);
    const d = await openSetting(page, info, 'i1');
    await expect(d.locator('[data-bound-relay-confirm]')).toHaveCount(0); // nothing asked before the server says so
    await d.locator('[data-bound="max"]').fill('09:15');
    await d.locator('[data-save-bound]').click();
    await expect(d.locator('[data-bound-relay-confirm]')).toBeVisible();
    await expect(d.locator('[data-bound-relay-confirm]')).toHaveAttribute('label', RELAY_LABEL);
    await expect(d.locator('[data-bound-relay-hint]')).toHaveText('הגבול החדש רחב יותר, והתזמון מפעיל ממסר. סמנו את האישור כדי לשמור.');
    await expect(d.locator('[data-dialog-note]')).toHaveCount(0); // the box says it; the server's words are not repeated under it
    await expect(d.locator('[data-save-bound]')).toHaveAttribute('disabled', '');
    expect(patches(calls, 'i1')).toEqual([{ ...BOUND, max: 555 }]);
    await noScroll(page, 'asked');
    await shot(page, info, '1-asked');
    await d.locator('[data-bound-relay-confirm]').click();
    await expect(d.locator('[data-save-bound]')).not.toHaveAttribute('disabled', '');
    await noScroll(page, 'confirmed');
    await shot(page, info, '2-confirmed');
    await d.locator('[data-save-bound]').click();
    await expect(d.locator('[data-dialog-note]')).toHaveText('נשמר.');
    expect(patches(calls, 'i1')).toEqual([{ ...BOUND, max: 555 }, { ...BOUND, max: 555, relay_ack: true }]);
    await expect(d.locator('[data-bound-relay-confirm]')).toHaveCount(0); // saved: the bound is the item's own again, nothing wider to confirm
    await noScroll(page, 'saved');
    await shot(page, info, '3-saved');
  });

  test('a narrower bound sends no confirmation - also after the server asked for a wider one', async ({ page }, info) => {
    const calls = await install(page);
    const d = await openSetting(page, info, 'i1');
    await d.locator('[data-bound="min"]').fill('06:45');
    await d.locator('[data-save-bound]').click();
    await expect(d.locator('[data-bound-relay-confirm]')).toBeVisible();
    await d.locator('[data-bound="min"]').fill('07:30');
    await expect(d.locator('[data-bound-relay-confirm]')).toHaveCount(0);
    await expect(d.locator('[data-save-bound]')).not.toHaveAttribute('disabled', '');
    await d.locator('[data-save-bound]').click();
    await expect(d.locator('[data-dialog-note]')).toHaveText('נשמר.');
    expect(patches(calls, 'i1')).toEqual([{ ...BOUND, min: 405, max: 540 }, { ...BOUND, min: 450, max: 540 }]);
    await noScroll(page, 'narrower');
  });

  test('a schedule without a relay: a wider bound is saved at once, nothing asked', async ({ page }, info) => {
    const calls = await install(page);
    const d = await openSetting(page, info, 'i2');
    await d.locator('[data-bound="max"]').fill('09:15');
    await d.locator('[data-save-bound]').click();
    await expect(d.locator('[data-dialog-note]')).toHaveText('נשמר.');
    await expect(d.locator('[data-bound-relay-confirm]')).toHaveCount(0);
    expect(patches(calls, 'i2')).toEqual([{ ...BOUND, max: 555, name_he: 'תאורת הלובי', name_en: 'Lobby lights' }]);
  });

  test('English: the check box and its hint', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'one viewport is enough for the words');
    await page.addInitScript(() => localStorage.setItem('sw.ui.lang', 'en'));
    await install(page);
    await page.route('**/api/v1/me/prefs**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ prefs: { 'nav.order': [], 'ui.lang': 'en' }, stored: [], updated_at: null }) }));
    const d = await openSetting(page, info, 'i1');
    await d.locator('[data-bound="max"]').fill('09:15');
    await d.locator('[data-save-bound]').click();
    await expect(d.locator('[data-bound-relay-confirm]')).toHaveAttribute('label', 'I checked what the relay drives: no lock, siren or gate');
    await expect(d.locator('[data-bound-relay-hint]')).toHaveText('The new bound is wider and the schedule drives a relay. Tick the confirmation to save.');
    await noScroll(page, 'english');
    await shot(page, info, '4-english');
  });
});

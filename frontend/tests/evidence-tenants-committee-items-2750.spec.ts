import { test, expect, type Page, type Route, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock, url } from './generator-mocks';
import { settle } from './helpers/settle';
import { pageScroll } from './helpers/skin-qa-probe';
import type { TenantCommitteeMember, TenantCommitteeView } from '../src/api/generated/wire-tenants-committee';
import type {
  TenantCommitteeCandidate, TenantCommitteeChange, TenantCommitteeItem, TenantCommitteePreview,
} from '../src/api/generated/wire-tenants-committee-items';
import { named } from './helpers/unit-types';

// TENANTS-COMMITTEE-SCHEDULES-UI-2750 evidence (docs/changes/TENANTS-COMMITTEE-SCHEDULES-UI-2750.md): the schedule values of the
// "committee and permissions" tab's third column on the REAL build against mocked routes - invented buildings, names and schedules only,
// no device, no server. The list with each value's state (active, a request waiting, paused, stopped with why); a waiting request opens in
// a dialog (from, to, who, why) and is approved - a change that may lower security asks for an explicit confirmation, and the server's
// step-up answer brings the shell's step-up dialog before the approval is sent again; exposing in three steps with the server's preview
// and its warnings (a relay, a protected device, a schedule that is off), the relay asking for a confirmation before exposing; a stopped
// item; English. Nothing scrolls on a desktop, a 1024 x 768 tablet or a phone (the column is the third step there).
// Screenshots in docs/design/evidence/TENANTS-COMMITTEE-SCHEDULES-UI-2750/.
//   npm run build && SW_BASE_URL=http://127.0.0.1:4791/ npx playwright test tests/evidence-tenants-committee-items-2750.spec.ts --workers=2
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '../../docs/design/evidence/TENANTS-COMMITTEE-SCHEDULES-UI-2750');
// UNIT-TYPES-2780: every unit of an answer carries its type and its name, as the server sends them
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(named(body)) });
const err = (code: string, msg: string, details: Record<string, unknown> = {}) => ({ code, user_message: msg, retryable: false, correlation_id: 'mock', details });
const NOW = '2026-12-19T08:00:00Z';
const PERMS = ['tenants.view', 'tenants.manage', 'tenants.committee.manage', 'tenants.committee.approve', 'tenants.committee.expose', 'schedules.view'];

const member = (id: string, name: string, unit: string, capacity: 'chair' | 'treasurer' | 'member'): TenantCommitteeMember => ({
  id, card_id: `c${id}`, building_id: 'b1', name, role: 'tenant', unit_label: unit, capacity, state: 'active', started_at: '2026-12-10T09:00:00Z',
  ended_at: null, ended_reason: null, revision: 1, devices: [],
});
const MEMBERS = [member('m1', 'אלון לדוגמה', '7', 'chair'), member('m2', 'גיא לדוגמה', '19', 'treasurer')];
const change = (o: Partial<TenantCommitteeChange> = {}): TenantCommitteeChange => ({
  id: 'ch1', item_id: 'i1', building_id: 'b1', kind: 'change', by_kind: 'member', member_id: 'm1', from: 450, to: 480, state: 'waiting_approval',
  wait_reason: 'sensitive', requested_at: '2026-12-19T07:40:00Z', ...o,
});
const item = (id: string, o: Partial<TenantCommitteeItem> = {}): TenantCommitteeItem => ({
  id, building_id: 'b1', schedule_id: `s${id}`, schedule_name: 'Lobby lights', slot_index: 0, field: 'start', kind: 'time', value: 450, min: 420, max: 540,
  step: 15, name_he: 'תאורת הלובי', name_en: 'Lobby lights', sensitive: false, lowering: false, state: 'active', exposed_by: 'u-admin',
  exposed_at: '2026-12-18T08:00:00Z', updated_at: '2026-12-18T08:00:00Z', revision: 2, change: null, ...o,
});
const ITEMS = (): TenantCommitteeItem[] => [
  item('i1', { name_he: 'שער החניה בבוקר', name_en: 'Car park gate in the morning', schedule_name: 'Gate', sensitive: true, lowering: true, change: change() }),
  item('i2', { name_he: 'תאורת הלובי בערב', name_en: 'Lobby lights in the evening', field: 'stop', value: 1380, min: 1320, max: 1440, step: 30,
    change: change({ id: 'ch2', item_id: 'i2', state: 'applied', from: 1350, to: 1380, wait_reason: null, applied_at: '2026-12-18T21:00:00Z' }) }),
  item('i3', { name_he: 'השקיית הגינה', name_en: 'Garden watering', field: 'duration', kind: 'duration', value: 30, min: 10, max: 60, step: 5, state: 'paused' }),
  item('i4', { name_he: 'מזגן חדר הכושר', name_en: 'Gym air conditioning', state: 'needs_exposure', broken_reason: 'changed_outside' }),
];
const CANDIDATES: TenantCommitteeCandidate[] = [
  { schedule_id: 'sR', name: 'Lobby relay', revision: 'rev-r', enabled: false, sensitive: true, taken: false,
    slots: [{ index: 0, values: { start: 480, stop: 600, duration: 120 } }, { index: 1, values: { start: 1080 } }] },
  { schedule_id: 'si2', name: 'Lobby lights', revision: 'rev-l', enabled: true, sensitive: false, taken: true, slots: [{ index: 0, values: { start: 1080 } }] },
];

type Call = { method: string; path: string; body: unknown };
interface Opts { can?: { manage: boolean; expose: boolean; approve: boolean }; stepUp?: boolean }

async function install(page: Page, o: Opts = {}): Promise<Call[]> {
  const calls: Call[] = [];
  let items = ITEMS();
  let until: string | null = null;
  await page.clock.setFixedTime(new Date(NOW));
  await installGeneratorMock(page, { perms: PERMS, count: 0,
    modules: { tickets: false, notices: true, tenants: true, tenants_kind: 'residential' } as unknown as { tickets: boolean } });
  const can = o.can ?? { manage: true, expose: true, approve: true };
  const view = (): TenantCommitteeView => ({
    buildings: [{ id: 'b1', name: 'מגדל האלה', site_name: 'אתר לדוגמה', kind: 'residential', can }],
    building_id: 'b1', kind: 'residential', can, members: MEMBERS,
    counts: { members: 2, suspended: 0, approved: 0, pending: 0 }, settings: [], settings_revision: 3,
  });
  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    const p = u.pathname.replace(/^.*\/api\/v1\//, '');
    const method = req.method();
    if (!p.startsWith('tenants/') && !p.startsWith('auth/step-up')) return route.fallback();
    const body: unknown = method === 'GET' || method === 'DELETE' ? null : (() => { try { return req.postDataJSON(); } catch { return null; } })();
    calls.push({ method, path: p + u.search, body });
    if (p === 'auth/step-up' && method === 'GET') return json(route, { enabled: true, minutes: 5, local_channel: false, applies: true, reason: null, methods: ['totp'], valid_until: until });
    if (p === 'auth/step-up/verify' && method === 'POST') { until = '2026-12-19T08:05:00+00:00'; return json(route, { method: 'totp', minutes: 5, valid_until: until }); }
    if (p === 'tenants/summary') return json(route, { kind: 'residential', buildings: [], can: {} });
    if (p === 'tenants/committee' && method === 'GET') return json(route, view());
    if (p === 'tenants/committee/activity') return json(route, { total: 0, offset: 0, limit: 5, rows: [] });
    if (p === 'tenants/committee/items' && method === 'GET') return json(route, { building_id: 'b1', items, can: { expose: can.expose, approve: can.approve } });
    if (p === 'tenants/committee/items/candidates') return json(route, { candidates: CANDIDATES });
    if (p === 'tenants/committee/items/preview') {
      const b = body as { schedule_id: string; field: 'start' | 'stop' | 'duration' };
      const pv: TenantCommitteePreview = { schedule_id: b.schedule_id, name: 'Lobby relay', kind: b.field === 'duration' ? 'duration' : 'time',
        current: 480, sensitive: true, lowering: false, enabled: false, revision: 'rev-r', warnings: ['relay', 'protected', 'disabled'] };
      return json(route, pv);
    }
    if (p === 'tenants/committee/items' && method === 'POST') {
      const b = body as { name_he: string; name_en: string; min: number; max: number; step: number };
      const made = item('i9', { ...b, schedule_name: 'Lobby relay', sensitive: true, value: 480, revision: 1 });
      items = [...items, made];
      return json(route, { item: made }, 201);
    }
    const decide = /^tenants\/committee\/changes\/(\w+)\/(approve|decline|undo)$/.exec(p);
    if (decide) {
      if (o.stepUp && !until) return json(route, err('step_up_required', 'לפני פעולה רגישה צריך לאשר שוב את הזהות.', { action: 'tenants.committee.approve', methods: ['totp'], minutes: 5, verify_path: 'auth/step-up/verify' }), 403);
      const one = items.find((i) => i.change?.id === decide[1])!;
      const state = decide[2] === 'approve' ? 'applying' as const : decide[2] === 'decline' ? 'declined' as const : 'queued' as const;
      const ch: TenantCommitteeChange = { ...one.change!, state, ...(decide[2] === 'decline' ? { reason: (body as { reason: string }).reason } : {}) };
      items = items.map((i) => (i.id === one.id ? { ...i, change: ch } : i));
      return json(route, { change: ch });
    }
    const patch = /^tenants\/committee\/items\/(\w+)$/.exec(p);
    if (patch && method === 'PATCH') {
      const b = body as { paused?: boolean; min?: number; max?: number; step?: number };
      items = items.map((i) => (i.id !== patch[1] ? i : { ...i, ...b, ...(b.paused === undefined ? {} : { state: b.paused ? 'paused' as const : 'active' as const }), revision: i.revision + 1 }));
      return json(route, { item: items.find((i) => i.id === patch[1]) });
    }
    return json(route, err('not_found', 'לא נמצא (בדיקה)'), 404);
  });
  return calls;
}

const screen = (page: Page) => page.locator('sw-app tenants-committee');
const panel = (page: Page) => screen(page).locator('tenants-committee-items');
const narrow = (info: TestInfo) => info.project.name === 'mobile';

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
  const bottom = await screen(page).evaluate((el) => {
    const cols = el.shadowRoot!.querySelector('.cols');
    return { bottom: Math.max(el.getBoundingClientRect().bottom, cols ? cols.getBoundingClientRect().bottom : 0), height: innerHeight };
  });
  expect(bottom.bottom, `${where}: the screen ends inside the window`).toBeLessThanOrEqual(bottom.height + 1);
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

async function openColumn(page: Page, info: TestInfo): Promise<void> {
  await page.goto(url('/tenants/committee'));
  if (narrow(info)) await screen(page).locator('[data-step-pick] button[data-step="items"]').click();
  await expect(panel(page).locator('[data-item-list]')).toBeVisible({ timeout: 30_000 });
}

test.describe('Tenant Relations: the schedule values the committee may change (operator)', () => {
  test('the column lists the exposed values with their state; a waiting request is counted; nothing scrolls', async ({ page }, info) => {
    await install(page);
    await openColumn(page, info);
    const p = panel(page);
    await expect(p.locator('[data-items-count]')).toHaveText('4 פריטים · 1 ממתין לאישור'); // one: the singular (i18n/core.ts fill, count agreement)
    await expect(p.locator('[data-item="i1"]')).toHaveAttribute('data-tone', 'waiting');
    await expect(p.locator('[data-item="i1"]')).toContainText('07:30 ← 08:00');
    await expect(p.locator('[data-item="i2"]')).toHaveAttribute('data-tone', 'active');
    const rows = await p.locator('[data-item]').count();
    if (rows >= 3) await expect(p.locator('[data-item="i3"] .tag')).toHaveText('בהשהיה');
    if (rows >= 4) await expect(p.locator('[data-item="i4"]')).toContainText('התזמון השתנה מחוץ למערכת');
    else await expect(p.locator('[data-item-pager]')).toBeVisible(); // the column pages instead of scrolling
    await expect(p.locator('[data-expose]')).toBeVisible();
    await noScroll(page, 'list');
    await shot(page, info, '1-list');
  });

  test('a waiting request: from, to, who and why; lowering asks for a confirmation; step-up comes before the approval is sent again', async ({ page }, info) => {
    const calls = await install(page, { stepUp: true });
    await openColumn(page, info);
    await panel(page).locator('[data-item="i1"]').click();
    const d = panel(page).locator('sw-dialog[data-item-dialog="i1"]');
    await expect(d.locator('[data-request="ch1"]')).toContainText('ביקש: אלון לדוגמה');
    await expect(d.locator('[data-request-reason]')).toHaveText('פריט רגיש: כל שינוי ממתין למנהל');
    await expect(d.locator('[data-approve-change]')).toHaveAttribute('disabled', '');
    await d.locator('[data-confirm-lowering]').click();
    await expect(d.locator('[data-approve-change]')).not.toHaveAttribute('disabled', '');
    await noScroll(page, 'request dialog');
    await shot(page, info, '2-request');
    await d.locator('[data-approve-change]').click();
    const stepUp = page.locator('sw-step-up-dialog');
    await expect(stepUp.locator('[data-step-up-code]')).toBeVisible();
    await shot(page, info, '3-step-up');
    await stepUp.locator('[data-step-up-code]').fill('246810');
    await stepUp.locator('[data-step-up-confirm]').click();
    await expect.poll(() => calls.filter((c) => c.path === 'tenants/committee/changes/ch1/approve').length).toBe(2); // refused, then sent again
    expect(calls.filter((c) => c.path === 'tenants/committee/changes/ch1/approve').map((c) => c.body)).toEqual([{ confirm_lowering: true }, { confirm_lowering: true }]);
    await expect(d.locator('[data-request="ch1"]')).toHaveAttribute('data-state', 'applying');
  });

  test('exposing in three steps: what, the bound and the name, and the server\'s preview with its warnings; a relay asks for a confirmation', async ({ page }, info) => {
    const calls = await install(page);
    await openColumn(page, info);
    await panel(page).locator('[data-expose]').click();
    const d = panel(page).locator('sw-dialog[data-expose-dialog]');
    await expect(d.locator('[data-pick-schedule]')).toBeVisible();
    await expect(d.locator('[data-never-offered]')).toContainText('משתנה עזר');
    await expect(d.locator('[data-pick-field] button[data-field="start"]')).toBeVisible();
    await noScroll(page, 'expose: what');
    await shot(page, info, '4-expose-what');
    await d.locator('[data-next]').click();
    await expect(d).toHaveAttribute('data-step', 'bound');
    await expect(d.locator('[data-check]')).toHaveAttribute('disabled', ''); // a Hebrew name first
    await d.locator('[data-name-he]').fill('ממסר הלובי');
    await d.locator('[data-name-en]').fill('Lobby relay');
    await noScroll(page, 'expose: bound');
    await shot(page, info, '5-expose-bound');
    await d.locator('[data-check]').click();
    await expect(d).toHaveAttribute('data-step', 'check');
    await expect(d.locator('[data-warning]')).toHaveCount(3);
    await expect(d.locator('[data-warning="relay"]')).toContainText('מנעול, צופר או שער');
    await expect(d.locator('[data-warning="protected"]')).toContainText('ימתין לאישור מנהל');
    await expect(d.locator('[data-warning="disabled"]')).toContainText('התזמון כבוי');
    await expect(d.locator('[data-preview-approval="always"]')).toBeVisible();
    await expect(d.locator('[data-expose-run]')).toHaveAttribute('disabled', '');
    await d.locator('[data-relay-confirm]').click();
    await noScroll(page, 'expose: check');
    await shot(page, info, '6-expose-check');
    await d.locator('[data-expose-run]').click();
    await expect.poll(() => calls.find((c) => c.method === 'POST' && c.path === 'tenants/committee/items')?.body).toEqual({
      building_id: 'b1', schedule_id: 'sR', slot_index: 0, field: 'start', min: 420, max: 540, step: 15, name_he: 'ממסר הלובי', name_en: 'Lobby relay', base_revision: 'rev-r',
      relay_ack: true,
    });
    await expect(panel(page).locator('[data-items-note]')).toHaveText('הפריט נחשף לוועד.');
    expect(calls.find((c) => c.path === 'tenants/committee/items/preview')!.body).toEqual({ building_id: 'b1', schedule_id: 'sR', slot_index: 0, field: 'start', min: 420, max: 540, step: 15 });
  });

  test('a stopped item says why and offers only removal; an active one is paused from its settings', async ({ page }, info) => {
    const calls = await install(page);
    await openColumn(page, info);
    const p = panel(page);
    if (await p.locator('[data-item="i4"]').count() === 0) await p.locator('[data-item-pager]').locator('button').last().click();
    await p.locator('[data-item="i4"]').click();
    const d = p.locator('sw-dialog[data-item-dialog="i4"]');
    await expect(d.locator('[data-item-stopped]')).toContainText('התזמון השתנה מחוץ למערכת');
    await d.locator('[data-item-tab] button[data-tab="setting"]').click();
    await expect(d.locator('[data-withdraw]')).toBeVisible();
    await expect(d.locator('[data-save-bound]')).toHaveCount(0);
    await noScroll(page, 'stopped');
    await shot(page, info, '7-stopped');
    await d.locator('sw-button', { hasText: 'סגירה' }).click();
    if (await p.locator('[data-item="i2"]').count() === 0) await p.locator('[data-item-pager]').locator('button').first().click();
    await p.locator('[data-item="i2"]').click();
    const d2 = p.locator('sw-dialog[data-item-dialog="i2"]');
    await d2.locator('[data-item-tab] button[data-tab="setting"]').click();
    await d2.locator('[data-pause]').click();
    await expect.poll(() => calls.find((c) => c.method === 'PATCH')?.body).toEqual({ revision: 2, paused: true });
    await noScroll(page, 'settings');
  });

  test('English: the column, a request and the preview\'s warnings', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'one viewport is enough for the words');
    await page.addInitScript(() => localStorage.setItem('sw.ui.lang', 'en'));
    await install(page);
    await page.route('**/api/v1/me/prefs**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ prefs: { 'nav.order': [], 'ui.lang': 'en' }, stored: [], updated_at: null }) }));
    await openColumn(page, info);
    const p = panel(page);
    await expect(p.locator('[data-items-count]')).toHaveText('4 items · 1 waiting for approval');
    await expect(p.locator('[data-item="i1"]')).toContainText('Car park gate in the morning');
    await p.locator('[data-item="i1"]').click();
    await expect(p.locator('sw-dialog[data-item-dialog="i1"] [data-request-reason]')).toHaveText('A sensitive item: every change waits for a manager');
    await shot(page, info, '8-english');
  });
});

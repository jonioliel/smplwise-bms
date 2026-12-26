import { test, expect, type Page, type Route, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock, url } from './generator-mocks';
import { settle } from './helpers/settle';
import { pageScroll } from './helpers/skin-qa-probe';
import { rowsFor } from '../src/tenants/committee-logic';
import type {
  TenantCommitteeActivityRow, TenantCommitteeMember, TenantCommitteeSetting, TenantCommitteeView,
} from '../src/api/generated/wire-tenants-committee';
import type { TenantResidentRow } from '../src/api/generated/wire-tenants-residents';
import { expectNoSidewaysScroll } from './helpers/no-sideways-scroll';
import { named } from './helpers/unit-types';

// TENANTS-COMMITTEE-SCREEN-2740 evidence (docs/changes/TENANTS-COMMITTEE-SCREEN-2740.md; design docs/changes/CR-TENANTS-1B-2740.md
// section 9): the "committee and permissions" tab on the REAL build against mocked routes - invented buildings and names only. Three
// columns on a desktop and a 1024x768 tablet, three steps on a phone; nothing scrolls, also with the worst case (twelve members with long
// names) and with no member at all. A member opens in a dialog (capacity, suspend, the phones of the card's number to approve); a member
// is added from the building's cards; a switch saves the building's value with the settings revision; a switch this user may not change
// is locked and names who may; the door rows are locked; the third column says "no exposed items". Dark mode and a commercial site.
// Screenshots in docs/design/evidence/TENANTS-COMMITTEE-SCREEN-2740/.
//   npm run build && npx playwright test tests/evidence-tenants-committee-2740.spec.ts --workers=2
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '../../docs/design/evidence/TENANTS-COMMITTEE-SCREEN-2740');
// UNIT-TYPES-2780: every unit of an answer carries its type and its name, as the server sends them
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(named(body)) });
const NOW = '2026-12-18T08:00:00Z';
const PERMS = ['tenants.view', 'tenants.manage', 'tenants.configure', 'tenants.committee.manage', 'tenants.committee.approve', 'notices.view'];

const phone = (id: string, committee: 'none' | 'pending' | 'approved', state: 'active' | 'pending_approval' = 'active') => ({
  id, kind: 'android' as const, label: 'Pixel 7', state, paired_at: '2026-12-01T09:00:00Z', last_seen_at: NOW, committee,
});
const member = (id: string, name: string, unit: string, capacity: 'chair' | 'treasurer' | 'member', o: Partial<TenantCommitteeMember> = {}): TenantCommitteeMember => ({
  id, card_id: `c${id}`, building_id: 'b1', name, role: 'tenant', unit_label: unit, capacity, state: 'active', started_at: '2026-12-10T09:00:00Z',
  ended_at: null, ended_reason: null, revision: 1, devices: [], ...o,
});
const MEMBERS: TenantCommitteeMember[] = [
  member('m1', 'אלון לדוגמה', '7', 'chair', { devices: [phone('d1', 'approved')], role: 'committee_chair' }),
  member('m2', 'גיא לדוגמה', '19', 'treasurer', { devices: [phone('d2', 'pending'), phone('d3', 'none')] }),
  member('m3', 'ליאת לדוגמה', '30', 'member'),
];
const LONG = 'שם ארוך מאוד לבדיקה שנמשך ונמשך ועוד קצת';
const WORST: TenantCommitteeMember[] = Array.from({ length: 12 }, (_, i) =>
  member(`w${i}`, `${LONG} ${i + 1}`, String(100 + i), i === 0 ? 'chair' : i === 1 ? 'treasurer' : 'member', { devices: i % 3 ? [phone(`wd${i}`, 'none')] : [] }));

const s = (key: string, type: TenantCommitteeSetting['type'], value: unknown, o: Partial<TenantCommitteeSetting> = {}): TenantCommitteeSetting => ({
  key, type, value, default: value, who: 'mgmt', per_building: true, overridden: false, may_change: true, locked: false, ...o,
});
const SETTINGS = (sysLocked: boolean): TenantCommitteeSetting[] => [
  s('committee.app', 'bool', false),
  s('committee.app_devices', 'choice', 'approved', { who: 'sys', per_building: false, may_change: !sysLocked, choices: ['approved', 'any'] }),
  s('committee.app_messages_per_day', 'int', 2, { min: 1, max: 10 }),
  s('committee.app_links', 'bool', true), // TENANTS-COMMITTEE-MODE-2740 (owner answer to question 8)
  s('committee.messages', 'bool', true),
  s('committee.payments', 'choice', 'chair_treasurer', { choices: ['chair_treasurer', 'committee', 'nobody'] }),
  s('committee.phones', 'bool', true),
  s('committee.file', 'choice', 'basic', { choices: ['basic', 'with_payments', 'full'] }),
  s('committee.schedules', 'choice', 'off', { who: 'sys', may_change: !sysLocked, choices: ['off', 'immediate', 'approval'] }),
  s('committee.schedules_by', 'choice', 'chair', { choices: ['chair', 'committee'] }),
  s('committee.schedules_devices', 'choice', 'app', { who: 'sys', per_building: false, may_change: !sysLocked, choices: ['app', 'app_and_browser'] }),
  s('committee.schedules_per_day', 'int', 4, { who: 'sys', per_building: false, may_change: !sysLocked, min: 1, max: 20 }),
  s('committee.undo_hours', 'int', 24, { per_building: false, min: 1, max: 168 }),
  s('phase1b.door', 'choice', 'off', { who: 'sys', may_change: false, locked: true, choices: ['off', 'chosen', 'committee'] }),
];
const ACTIVITY: TenantCommitteeActivityRow[] = [
  { id: 5, at: '2026-12-17T21:10:00Z', action: 'committee.device_approved', actor: { kind: 'user', name: 'נועה כהן' }, card: { id: 'cm1', name: 'אלון לדוגמה' }, detail: { device: 'd1', kind: 'android' } },
  { id: 4, at: '2026-12-17T16:20:00Z', action: 'committee.member_changed', actor: { kind: 'user', name: 'נועה כהן' }, card: { id: 'cm2', name: 'גיא לדוגמה' }, detail: { capacity: { from: 'member', to: 'treasurer' } } },
  { id: 3, at: '2026-12-16T12:44:00Z', action: 'committee.member_added', actor: { kind: 'user', name: 'נועה כהן' }, card: { id: 'cm3', name: 'ליאת לדוגמה' }, detail: { capacity: 'member' } },
  { id: 2, at: '2026-12-15T10:00:00Z', action: 'committee.member_ended', actor: { kind: 'system', name: '' }, card: { id: 'cx', name: 'רון לדוגמה' }, detail: { reason: 'moved' } },
  { id: 1, at: '2026-12-14T10:00:00Z', action: 'committee.member_added', actor: { kind: 'user', name: 'נועה כהן' }, card: { id: 'cx', name: 'רון לדוגמה' }, detail: { capacity: 'chair' } },
  { id: 0, at: '2026-12-13T10:00:00Z', action: 'committee.device_revoked', actor: { kind: 'system', name: '' }, card: { id: 'cx', name: 'רון לדוגמה' }, detail: { reason: 'number_changed' } },
];
const resident = (id: string, name: string, unit: string, role: TenantResidentRow['role'] = 'tenant'): TenantResidentRow => ({
  id, unit_id: `u${unit}`, name, role, phone_masked: '050-•••-••01', wa_consent: 'yes', app: { state: 'paired', link_sent_at: null, devices: 1 },
  lives_from: null, lives_until: null, lang: 'he', revision: 1, unit_label: unit, floor_id: 'f2', floor_name: 'קומה 2', floor_level: 2, status: 'current',
  channel: 'app', removed: false, removed_at: null,
});
const CARDS = [resident('cm1', 'אלון לדוגמה', '7', 'committee_chair'), resident('c20', 'דליה לדוגמה', '12', 'committee'), resident('c21', 'משה לדוגמה', '14')];

type Call = { method: string; path: string; body: unknown };
type Opts = { members?: TenantCommitteeMember[]; kind?: 'residential' | 'commercial'; sysLocked?: boolean; can?: { manage: boolean; expose: boolean; approve: boolean }; assigns?: 'all' | 'some' };

async function install(page: Page, o: Opts = {}): Promise<Call[]> {
  const calls: Call[] = [];
  const kind = o.kind ?? 'residential';
  let members = o.members ?? MEMBERS.map((m) => ({ ...m, devices: m.devices.map((d) => ({ ...d })) }));
  let revision = 7;
  await page.clock.setFixedTime(new Date(NOW));
  await installGeneratorMock(page, { perms: [...PERMS, ...(o.assigns ? ['rbac.assign'] : []), ...(o.assigns === 'all' ? ['rbac.roles.manage'] : [])], count: 0,
    modules: { tickets: false, notices: true, tenants: true, tenants_kind: kind } as unknown as { tickets: boolean } });
  const can = o.can ?? { manage: true, expose: false, approve: true };
  const view = (): TenantCommitteeView => ({
    buildings: [{ id: 'b1', name: 'מגדל האלה', site_name: 'אתר לדוגמה', kind, can }, { id: 'b2', name: 'מגדל הברוש', site_name: 'אתר לדוגמה', kind, can }],
    building_id: 'b1', kind, can, members,
    counts: { members: members.filter((m) => m.state === 'active').length, suspended: members.filter((m) => m.state === 'suspended').length,
      approved: members.flatMap((m) => m.devices).filter((d) => d.committee === 'approved').length, pending: members.flatMap((m) => m.devices).filter((d) => d.committee === 'pending').length },
    settings: SETTINGS(!!o.sysLocked), settings_revision: revision,
  });
  const one = (id: string) => ({ member: members.find((m) => m.id === id)! });
  await page.route('**/api/v1/tenants/**', async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    const p = u.pathname.replace(/^.*\/api\/v1\//, '');
    const method = req.method();
    const body: unknown = method === 'GET' || method === 'DELETE' ? null : (() => { try { return req.postDataJSON(); } catch { return null; } })();
    calls.push({ method, path: p + u.search, body });
    if (p === 'tenants/summary') return json(route, { kind, buildings: [], can: {} });
    if (p === 'tenants/committee' && method === 'GET') return json(route, view());
    if (p === 'tenants/committee/activity') {
      const off = Number(u.searchParams.get('offset') ?? 0);
      const lim = Number(u.searchParams.get('limit') ?? 5);
      return json(route, { total: ACTIVITY.length, offset: off, limit: lim, rows: ACTIVITY.slice(off, off + lim) });
    }
    if (p === 'tenants/committee/members' && method === 'POST') {
      const b = body as { card_id: string; capacity: 'member' };
      const card = CARDS.find((c) => c.id === b.card_id)!;
      const m = member(`n${members.length}`, card.name, card.unit_label, b.capacity, { card_id: card.id });
      members = [...members, m];
      return json(route, { member: m }, 201);
    }
    const approve = /^tenants\/committee\/devices\/(\w+)\/(approve|revoke)$/.exec(p);
    if (approve) {
      const b = body as { member_id: string };
      members = members.map((m) => (m.id !== b.member_id ? m : { ...m, devices: m.devices.map((d) => (d.id === approve[1] ? { ...d, committee: approve[2] === 'approve' ? 'approved' as const : 'none' as const } : d)) }));
      return json(route, one(b.member_id));
    }
    const patch = /^tenants\/committee\/members\/(\w+)$/.exec(p);
    if (patch && method === 'PATCH') {
      const b = body as { state?: 'active' | 'suspended'; capacity?: 'chair' };
      members = members.map((m) => (m.id !== patch[1] ? m : { ...m, ...b, revision: m.revision + 1 }));
      return json(route, one(patch[1]));
    }
    if (p === 'tenants/settings' && method === 'PUT') {
      revision += 1;
      return json(route, { revision });
    }
    if (/^tenants\/buildings\/b1\/cards\/search$/.test(p)) {
      const b = body as { q?: string; limit: number };
      const hits = CARDS.filter((c) => !b.q || c.name.includes(b.q));
      return json(route, { total: hits.length, offset: 0, limit: b.limit, rows: hits.slice(0, b.limit) });
    }
    return json(route, { code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'm', details: {} }, 404);
  });
  return calls;
}

async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, `${name}-${info.project.name}.png`) });
}

/** Nothing scrolls: not the page or the shell's main area (either way), the screen ends inside the window, and no open dialog scrolls. */
async function noScroll(page: Page, where: string): Promise<void> {
  await settle(page);
  const over = await pageScroll(page);
  expect(over.sideways, `${where}: no sideways scroll`).toBeLessThanOrEqual(1);
  await expectNoSidewaysScroll(page, where);
  expect(over.vertical, `${where}: the committee screen does not scroll`).toBeLessThanOrEqual(1);
  const bottom = await screen(page).evaluate((el) => {
    const cols = el.shadowRoot!.querySelector('.cols');
    return { bottom: Math.max(el.getBoundingClientRect().bottom, cols ? cols.getBoundingClientRect().bottom : 0), height: innerHeight };
  });
  expect(bottom.bottom, `${where}: the screen ends inside the window`).toBeLessThanOrEqual(bottom.height + 1);
  const dialogs = page.locator('tenants-committee sw-dialog[open]');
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

const screen = (page: Page) => page.locator('sw-app tenants-committee');
const narrow = (info: TestInfo) => info.project.name === 'mobile';
/** Members on one page at this project's size (the screen pages instead of scrolling; committee-logic.rowsFor). */
const perPage = (page: Page, info: TestInfo) => rowsFor(page.viewportSize()!.height, narrow(info)).members;
const activityRows = (page: Page, info: TestInfo) => rowsFor(page.viewportSize()!.height, narrow(info)).activity;
const tab = (page: Page, text: string) => page.locator('sw-app sw-tabs[data-area-tabs]').first().locator('[role="tab"]', { hasText: text });

async function step(page: Page, info: TestInfo, which: 'committee' | 'powers' | 'items'): Promise<void> {
  if (narrow(info)) await screen(page).locator(`[data-step-pick] button[data-step="${which}"]`).click();
}

test.describe('Tenant Relations: the committee and permissions tab (operator)', () => {
  test('three columns (three steps on a phone): members, what the committee may do, no exposed items - nothing scrolls', async ({ page }, info) => {
    await install(page);
    await page.goto(url('/tenants/committee'));
    const sc = screen(page);
    const per = perPage(page, info);
    await expect(sc.locator('[data-member]')).toHaveCount(Math.min(3, per));
    await expect(sc.locator('[data-member="m1"] [data-capacity="chair"]')).toHaveText('יו״ר');
    await expect(sc.locator('[data-member="m1"] [data-phones="approved"]')).toBeVisible();
    await expect(sc.locator('[data-member="m2"] [data-phones="pending"]')).toBeVisible();
    if (per >= 3) await expect(sc.locator('[data-member="m3"] [data-phones="none"]')).toBeVisible();
    await expect(sc.locator('[data-member-count]')).toContainText('3 חברים');
    await expect(sc.locator('[data-activity] li')).toHaveCount(activityRows(page, info)); // six in all: a page of them
    await expect(sc.locator('[data-activity-pager]')).toBeVisible();
    if (!narrow(info)) await expect(tab(page, 'ועד והרשאות')).toHaveCount(1);
    await noScroll(page, 'committee');
    await shot(page, info, 'committee');
    await step(page, info, 'powers');
    await expect(sc.locator('[data-powers-on]')).toContainText('מתוך');
    await expect(sc.locator('[data-setting="committee.app"] sw-toggle')).toBeVisible();
    await noScroll(page, 'powers');
    if (narrow(info)) await shot(page, info, 'powers');
    await step(page, info, 'items');
    await expect(sc.locator('[data-items-state="empty"]')).toBeVisible();
    await noScroll(page, 'items');
    if (narrow(info)) await shot(page, info, 'items');
  });

  test('the worst case: twelve members with long names page instead of scrolling; no member at all says how one is added', async ({ page }, info) => {
    await install(page, { members: WORST });
    await page.goto(url('/tenants/committee'));
    const sc = screen(page);
    await expect(sc.locator('[data-member-pager]')).toBeVisible();
    await expect(sc.locator('[data-member]')).toHaveCount(perPage(page, info));
    await noScroll(page, 'worst case');
    await shot(page, info, 'worst-case');
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await install(page, { members: [] });
    await page.reload(); // the same address: load it again with the new routes
    await expect(sc.locator('[data-committee-state="empty"]')).toBeVisible();
    await noScroll(page, 'no members');
    await shot(page, info, 'no-members');
  });

  test('a member opens in a dialog: a phone of the card\'s number is approved for committee mode; the member is suspended', async ({ page }, info) => {
    const calls = await install(page);
    await page.goto(url('/tenants/committee'));
    const sc = screen(page);
    await sc.locator('[data-member="m2"]').click();
    const dialog = sc.locator('sw-dialog[data-member-dialog="m2"]');
    await expect(dialog.locator('[data-phone="d2"] [data-approve]')).toBeVisible();
    await noScroll(page, 'member dialog');
    await shot(page, info, 'member-dialog');
    await dialog.locator('[data-phone="d3"] [data-approve]').click();
    await expect.poll(() => calls.some((c) => c.method === 'POST' && c.path === 'tenants/committee/devices/d3/approve')).toBe(true);
    expect(calls.find((c) => c.path === 'tenants/committee/devices/d3/approve')!.body).toEqual({ member_id: 'm2' });
    await expect(dialog.locator('[data-phone="d3"]')).toHaveAttribute('data-committee', 'approved');
    await dialog.locator('[data-suspend]').click();
    await expect.poll(() => calls.find((c) => c.method === 'PATCH')?.body).toEqual({ revision: 1, state: 'suspended' });
  });

  for (const assigns of ['all', 'some', undefined] as const) {
    test(`COMMITTEE-ROLE-NOTE-2820: ending a membership names the role of the user, ${assigns === 'all' ? 'with the way to its screen' : assigns ? 'with the way and whom to ask' : 'and whom to ask'}`, async ({ page }) => {
      const calls = await install(page, { assigns, kind: assigns ? 'residential' : 'commercial' });
      await page.goto(url('/tenants/committee'));
      const sc = screen(page);
      await sc.locator('[data-member="m2"]').click();
      await sc.locator('sw-dialog[data-member-dialog] [data-end]').click();
      const dialog = sc.locator('sw-dialog[data-end-dialog]');
      const line = dialog.locator('[data-role-note]');
      await expect(line).toContainText(`אם יש לו גם שם משתמש במערכת, תפקיד ${assigns ? 'הוועד' : 'הנציגות'} נשאר שם עד שמסירים אותו במסך "משתמשים והרשאות".`);
      await noScroll(page, 'end dialog');
      await page.screenshot({ path: test.info().outputPath('role-note-end.png') });
      const ask = line.locator('[data-role-note-ask]');
      if (assigns) {
        if (assigns === 'all') await expect(ask).toHaveCount(0);
        else await expect(ask).toHaveText('אם אי אפשר להסיר שם, יש לבקש ממנהל המערכת.');
        await line.locator('[data-role-note-link]').click();
        await expect(page).toHaveURL(/#\/system\/access/);
      } else {
        await expect(ask).toHaveText('יש לבקש ממנהל המערכת.');
        await expect(line.locator('a')).toHaveCount(0);
      }
      expect(calls.filter((c) => c.method === 'DELETE'), 'reading the line ends nothing').toEqual([]);
    });
  }

  test('a member is added from the building\'s cards, with the capacity chosen first', async ({ page }, info) => {
    const calls = await install(page);
    await page.goto(url('/tenants/committee'));
    const sc = screen(page);
    await sc.locator('[data-add-member]').click();
    const dialog = sc.locator('sw-dialog[data-add-dialog]');
    await expect(dialog.locator('[data-card="cm1"]')).toContainText('כבר חבר');
    await expect(dialog.locator('[data-card="c20"]')).toContainText('תווית');
    await dialog.locator('[data-add-capacity] button[data-capacity="treasurer"]').click();
    await noScroll(page, 'add dialog');
    await shot(page, info, 'add-member');
    await dialog.locator('[data-card="c20"] [data-add-card]').click();
    await expect.poll(() => calls.find((c) => c.method === 'POST' && c.path === 'tenants/committee/members')?.body)
      .toEqual({ building_id: 'b1', card_id: 'c20', capacity: 'treasurer' });
    await expect(sc.locator('[data-member-count]')).toContainText('4 חברים');
    await expect(sc.locator('[data-member]')).toHaveCount(Math.min(4, perPage(page, info)));
  });

  test('a switch saves the building\'s value with the revision; a system key is locked and says who changes it; the door rows are locked', async ({ page }, info) => {
    const calls = await install(page, { sysLocked: true });
    await page.goto(url('/tenants/committee'));
    const sc = screen(page);
    await step(page, info, 'powers');
    await sc.locator('[data-setting="committee.app"] sw-toggle').click();
    await expect.poll(() => calls.find((c) => c.method === 'PUT')?.body).toEqual({ revision: 7, buildings: { b1: { 'committee.app': true } } });
    const devices = sc.locator('[data-setting="committee.app_devices"]');
    await expect(devices).toHaveAttribute('data-lock', 'sys');
    await expect(devices.locator('[data-lock-who="sys"]')).toHaveText('רק מנהל המערכת משנה');
    await expect(devices.locator('[data-setting-value]')).toHaveText('רק טלפון שאושר'); // the value as text, no control
    await expect(devices.locator('sw-dropdown')).toHaveCount(0);
    await sc.locator('[data-power-group] button[data-group="schedules"]').click();
    await expect(sc.locator('[data-setting="committee.schedules"]')).toHaveAttribute('data-lock', 'sys');
    await expect(sc.locator('[data-setting="committee.schedules"] [data-setting-value]')).toBeVisible();
    await expect(sc.locator('[data-setting="committee.schedules_by"] sw-dropdown')).toHaveCount(1); // the management's key: a control
    await noScroll(page, 'schedules group');
    await sc.locator('[data-power-group] button[data-group="access"]').click();
    await expect(sc.locator('[data-door-row]')).toHaveCount(2);
    await expect(sc.locator('[data-door-row="door_remote"]')).toContainText('נעול');
    await expect(sc.locator('[data-door-row] sw-toggle, [data-door-row] sw-dropdown, [data-door-row] input, [data-door-row] button')).toHaveCount(0);
    await noScroll(page, 'access group');
    await shot(page, info, 'locked-rows');
    await sc.locator('[data-power-group] button[data-group="residents"]').click();
    await expect(sc.locator('[data-role-row="cards"] [data-roles-link]')).toHaveAttribute('href', '#/system/access');
    await noScroll(page, 'residents group');
    // a choice is saved the same way: the building's own value with the revision
    const pay = sc.locator('[data-setting="committee.payments"] sw-dropdown');
    await pay.locator('[data-dropdown-chip]').click();
    await pay.locator('[role="option"]', { hasText: 'כל הוועד' }).click();
    await expect.poll(() => calls.filter((c) => c.method === 'PUT').map((c) => c.body)).toContainEqual({ revision: 8, buildings: { b1: { 'committee.payments': 'committee' } } });
  });

  test('dark mode and a commercial site: the representatives\' words, nothing scrolls', async ({ page }, info) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await install(page, { kind: 'commercial' });
    await page.goto(url('/tenants/committee', 'classic', 'dark'));
    const sc = screen(page);
    await expect(sc.locator('[data-member]')).toHaveCount(Math.min(3, perPage(page, info)));
    if (!narrow(info)) await expect(tab(page, 'נציגות והרשאות')).toHaveCount(1);
    await expect(sc.locator('[data-committee-members] h2')).toHaveText('נציגות');
    await noScroll(page, 'dark commercial');
    await shot(page, info, 'dark-commercial');
    await step(page, info, 'powers');
    await expect(sc.locator('[data-committee-powers]')).toContainText('מצב נציגות');
    await noScroll(page, 'dark commercial powers');
  });
});

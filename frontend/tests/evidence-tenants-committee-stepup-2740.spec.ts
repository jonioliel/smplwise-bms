import { test, expect, type Page, type Route, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock, url } from './generator-mocks';
import { settle } from './helpers/settle';
import { pageScroll } from './helpers/skin-qa-probe';
import type { TenantCommitteeMember, TenantCommitteeSetting, TenantCommitteeView } from '../src/api/generated/wire-tenants-committee';
import type { TenantResidentRow } from '../src/api/generated/wire-tenants-residents';
import { expectNoSidewaysScroll } from './helpers/no-sideways-scroll';
import { named } from './helpers/unit-types';

// TENANTS-COMMITTEE-STEPUP-2740 evidence (docs/changes/TENANTS-COMMITTEE-STEPUP-2740.md): step-up ON in the mock (it ships OFF). The three
// committee actions that open or widen a seat - adding a member, resuming a suspended member, raising a member's rank (here treasurer to
// chair) - are refused by
// the server's gate with 403 `step_up_required` (action `tenants.committee.manage`, as the approval of a phone already was). The SHELL's
// step-up dialog (components/sw-step-up-dialog.ts, opened by api/client.ts for every call; the committee screen has no code of its own for
// it) opens over the committee screen and over the member dialog; a current code re-sends the same request ONCE; a cancel sends nothing
// more and leaves the member as it was, and the screen says why. Nothing scrolls with the dialog open. On the REAL build against mocked
// routes - invented buildings and names only. Screenshots in docs/design/evidence/TENANTS-COMMITTEE-STEPUP-2740/.
//   npm run build && npx playwright test tests/evidence-tenants-committee-stepup-2740.spec.ts --workers=2
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '../../docs/design/evidence/TENANTS-COMMITTEE-STEPUP-2740');
// UNIT-TYPES-2780: every unit of an answer carries its type and its name, as the server sends them
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(named(body)) });
const NOW = '2026-12-18T08:00:00Z';
const CODE = '246810';
const PERMS = ['tenants.view', 'tenants.manage', 'tenants.configure', 'tenants.committee.manage', 'tenants.committee.approve', 'notices.view'];
const ACTION = 'tenants.committee.manage';
const RANK: Record<string, number> = { member: 0, treasurer: 1, chair: 2 };
const REFUSAL = 'לפני שינוי הגדרות, משתמשים או הרשאות צריך לאשר שוב את הזהות: בקוד הנוכחי מאפליקציית האימות, במפתח גישה, במפתח הטלפון או בקוד שחזור.';

const member = (id: string, name: string, unit: string, capacity: 'chair' | 'treasurer' | 'member', o: Partial<TenantCommitteeMember> = {}): TenantCommitteeMember => ({
  id, card_id: `c${id}`, building_id: 'b1', name, role: 'tenant', unit_label: unit, capacity, state: 'active', started_at: '2026-12-10T09:00:00Z',
  ended_at: null, ended_reason: null, revision: 1, devices: [], ...o,
});
const MEMBERS = (): TenantCommitteeMember[] => [
  member('m1', 'אלון לדוגמה', '7', 'chair'),
  member('m2', 'גיא לדוגמה', '19', 'treasurer'),
  member('m3', 'ליאת לדוגמה', '30', 'member', { state: 'suspended', revision: 2 }),
];
const s = (key: string, type: TenantCommitteeSetting['type'], value: unknown, o: Partial<TenantCommitteeSetting> = {}): TenantCommitteeSetting => ({
  key, type, value, default: value, who: 'mgmt', per_building: true, overridden: false, may_change: true, locked: false, ...o,
});
const SETTINGS: TenantCommitteeSetting[] = [
  s('committee.app', 'bool', true),
  s('committee.app_devices', 'choice', 'any', { who: 'sys', per_building: false, may_change: false, choices: ['approved', 'any'] }),
  s('committee.app_messages_per_day', 'int', 2, { min: 1, max: 10 }),
  s('committee.messages', 'bool', true),
  s('committee.payments', 'choice', 'chair_treasurer', { choices: ['chair_treasurer', 'committee', 'nobody'] }),
  s('committee.phones', 'bool', true),
  s('committee.file', 'choice', 'basic', { choices: ['basic', 'with_payments', 'full'] }),
  s('committee.schedules', 'choice', 'off', { who: 'sys', may_change: false, choices: ['off', 'immediate', 'approval'] }),
  s('committee.schedules_by', 'choice', 'chair', { choices: ['chair', 'committee'] }),
  s('committee.schedules_devices', 'choice', 'app', { who: 'sys', per_building: false, may_change: false, choices: ['app', 'app_and_browser'] }),
  s('committee.schedules_per_day', 'int', 4, { who: 'sys', per_building: false, may_change: false, min: 1, max: 20 }),
  s('committee.undo_hours', 'int', 24, { per_building: false, min: 1, max: 168 }),
  s('phase1b.door', 'choice', 'off', { who: 'sys', may_change: false, locked: true, choices: ['off', 'chosen', 'committee'] }),
];
const resident = (id: string, name: string, unit: string): TenantResidentRow => ({
  id, unit_id: `u${unit}`, name, role: 'tenant', phone_masked: '050-•••-••01', wa_consent: 'yes', app: { state: 'paired', link_sent_at: null, devices: 1 },
  lives_from: null, lives_until: null, lang: 'he', revision: 1, unit_label: unit, floor_id: 'f2', floor_name: 'קומה 2', floor_level: 2, status: 'current',
  channel: 'app', removed: false, removed_at: null,
});
const CARDS = [resident('c20', 'דליה לדוגמה', '12'), resident('c21', 'משה לדוגמה', '14')];

type Call = { method: string; path: string; body: unknown };
type Mock = { calls: Call[]; refused: Call[]; verifies: unknown[] };

/** The server's step-up gate, as services/step_up.py answers it: refused until a code was verified in this session (5 minutes). */
async function install(page: Page): Promise<Mock> {
  const st: Mock = { calls: [], refused: [], verifies: [] };
  let members = MEMBERS();
  let proven = false;
  await page.clock.setFixedTime(new Date(NOW));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await installGeneratorMock(page, { perms: PERMS, count: 0,
    modules: { tickets: false, notices: true, tenants: true, tenants_kind: 'residential' } as unknown as { tickets: boolean } });
  const can = { manage: true, expose: false, approve: true };
  const view = (): TenantCommitteeView => ({
    buildings: [{ id: 'b1', name: 'מגדל האלה', site_name: 'אתר לדוגמה', kind: 'residential', can }],
    building_id: 'b1', kind: 'residential', can, members,
    counts: { members: members.filter((m) => m.state === 'active').length, suspended: members.filter((m) => m.state === 'suspended').length, approved: 0, pending: 0 },
    settings: SETTINGS, settings_revision: 7,
  });
  const refuse = (route: Route, call: Call) => {
    st.refused.push(call);
    return json(route, { code: 'step_up_required', user_message: REFUSAL, retryable: false, correlation_id: 'mock',
      details: { action: ACTION, methods: ['totp'], minutes: 5, verify_path: 'auth/step-up/verify' } }, 403);
  };
  await page.route('**/api/v1/tenants/**', async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    const p = u.pathname.replace(/^.*\/api\/v1\//, '');
    const method = req.method();
    const body: unknown = method === 'GET' || method === 'DELETE' ? null : (() => { try { return req.postDataJSON(); } catch { return null; } })();
    const call = { method, path: p + u.search, body };
    st.calls.push(call);
    if (p === 'tenants/summary') return json(route, { kind: 'residential', buildings: [], can: {} });
    if (p === 'tenants/committee' && method === 'GET') return json(route, view());
    if (p === 'tenants/committee/activity') return json(route, { total: 0, offset: 0, limit: 5, rows: [] });
    if (p === 'tenants/committee/members' && method === 'POST') {
      if (!proven) return refuse(route, call);
      const b = body as { card_id: string; capacity: 'chair' | 'treasurer' | 'member' };
      const card = CARDS.find((c) => c.id === b.card_id)!;
      const m = member(`n${members.length}`, card.name, card.unit_label, b.capacity, { card_id: card.id });
      members = [...members, m];
      return json(route, { member: m }, 201);
    }
    const patch = /^tenants\/committee\/members\/(\w+)$/.exec(p);
    if (patch && method === 'PATCH') {
      const b = body as { revision: number; state?: 'active' | 'suspended'; capacity?: 'chair' | 'treasurer' | 'member' };
      const was = members.find((m) => m.id === patch[1])!;
      // the server's rule (routers/tenants_committee._widens): a resume, or any rise in rank (member < treasurer < chair)
      const widens = (b.state === 'active' && was.state === 'suspended') || (b.capacity !== undefined && RANK[b.capacity] > RANK[was.capacity]);
      if (widens && !proven) return refuse(route, call);
      const { revision: _r, ...change } = b;
      members = members.map((m) => (m.id !== was.id ? m : { ...m, ...change, revision: m.revision + 1 }));
      return json(route, { member: members.find((m) => m.id === was.id) });
    }
    if (/^tenants\/buildings\/b1\/cards\/search$/.test(p)) {
      const b = body as { limit: number };
      return json(route, { total: CARDS.length, offset: 0, limit: b.limit, rows: CARDS.slice(0, b.limit) });
    }
    return json(route, { code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'm', details: {} }, 404);
  });
  await page.route('**/api/v1/auth/step-up**', async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    if (p === 'auth/step-up/verify' && req.method() === 'POST') {
      st.verifies.push(req.postDataJSON());
      proven = true;
      return json(route, { method: 'totp', minutes: 5, valid_until: '2026-12-18T08:05:00+00:00' });
    }
    return json(route, { enabled: true, minutes: 5, local_channel: true, applies: true, reason: null, methods: ['totp'], valid_until: proven ? '2026-12-18T08:05:00+00:00' : null });
  });
  return st;
}

async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, `${name}-${info.project.name}.png`) });
}

const screen = (page: Page) => page.locator('sw-app tenants-committee');
const stepUp = (page: Page) => page.locator('sw-step-up-dialog');

/** The step-up dialog is open over the committee screen: its code field takes the focus' place, nothing scrolls (the page, the shell's
 * main area or the dialog itself). */
async function dialogOpenNoScroll(page: Page, where: string): Promise<void> {
  await expect(stepUp(page).locator('[data-step-up-code]')).toBeVisible();
  await settle(page);
  const over = await pageScroll(page);
  expect(over.sideways, `${where}: no sideways scroll`).toBeLessThanOrEqual(1);
  await expectNoSidewaysScroll(page, where);
  expect(over.vertical, `${where}: the page does not scroll`).toBeLessThanOrEqual(1);
  const inner = await stepUp(page).locator('sw-dialog').evaluate((el) => {
    const body = el.shadowRoot!.querySelector<HTMLElement>('.body');
    const box = el.shadowRoot!.querySelector<HTMLElement>('.box');
    return { body: body ? body.scrollHeight - body.clientHeight : 0, box: box ? box.scrollHeight - box.clientHeight : 0 };
  });
  expect(inner.body, `${where}: the step-up dialog body does not scroll`).toBeLessThanOrEqual(1);
  expect(inner.box, `${where}: the step-up dialog does not scroll`).toBeLessThanOrEqual(1);
}

async function confirmWithCode(page: Page): Promise<void> {
  await stepUp(page).locator('[data-step-up-code]').fill(CODE);
  await stepUp(page).locator('[data-step-up-confirm]').click();
  await expect(stepUp(page).locator('[data-step-up-code]')).toHaveCount(0);
}

test.describe('Tenant Relations: the committee actions that open a seat ask the step-up (when it is on)', () => {
  test('adding a member: the dialog opens over the screen, a current code adds the member with one re-send', async ({ page }, info) => {
    const mock = await install(page);
    await page.goto(url('/tenants/committee'));
    const sc = screen(page);
    await expect(sc.locator('[data-member-count]')).toContainText('2 חברים');
    await sc.locator('[data-add-member]').click();
    const add = sc.locator('sw-dialog[data-add-dialog]');
    await add.locator('[data-card="c20"] [data-add-card]').click();
    await dialogOpenNoScroll(page, 'add');
    expect(mock.refused.map((c) => [c.method, c.path])).toEqual([['POST', 'tenants/committee/members']]);
    // the action has no name of its own in the dialog (as the phone approval before it): the general sentence about permissions
    await expect(stepUp(page).locator('[data-step-up-text]')).toContainText('הרשאות');
    await shot(page, info, 'add-step-up');
    await confirmWithCode(page);
    expect(mock.verifies, 'the dialog names the refused action to the verify call').toEqual([{ method: 'totp', code: CODE, action: ACTION }]);
    await expect(sc.locator('[data-member-count]')).toContainText('3 חברים');
    const posts = mock.calls.filter((c) => c.method === 'POST' && c.path === 'tenants/committee/members');
    expect(posts.length, 'the refused request and its one re-send').toBe(2);
    expect(posts[1].body).toEqual(posts[0].body);
    await expect(sc.locator('[data-committee-note]')).toHaveText('נוספה חברות: דליה לדוגמה.');
  });

  test('resuming a suspended member: a cancel sends nothing more and keeps the member suspended; a code then resumes it', async ({ page }, info) => {
    const mock = await install(page);
    await page.goto(url('/tenants/committee'));
    const sc = screen(page);
    await sc.locator('[data-member="m3"]').click();
    const dialog = sc.locator('sw-dialog[data-member-dialog="m3"]');
    await dialog.locator('[data-suspend]').click();
    await dialogOpenNoScroll(page, 'resume');
    await shot(page, info, 'resume-step-up');
    await stepUp(page).locator('[data-step-up-cancel]').click();
    await expect(stepUp(page).locator('[data-step-up-code]')).toHaveCount(0);
    await expect(sc.locator('[data-committee-note]')).toContainText('לאשר שוב את הזהות');
    await expect(sc.locator('[data-member="m3"] [data-suspended]')).toBeVisible();
    const patches = () => mock.calls.filter((c) => c.method === 'PATCH').map((c) => c.body);
    expect(patches(), 'refused once, never re-sent after the cancel').toEqual([{ revision: 2, state: 'active' }]);
    expect(mock.verifies).toEqual([]);
    await dialog.locator('[data-suspend]').click();
    await confirmWithCode(page);
    await expect(sc.locator('[data-committee-note]')).toHaveText('החברות חודשה.');
    await expect(sc.locator('[data-member="m3"] [data-suspended]')).toHaveCount(0);
    expect(patches()).toEqual([{ revision: 2, state: 'active' }, { revision: 2, state: 'active' }, { revision: 2, state: 'active' }]);
  });

  test('making a member the chair: the dialog opens over the member dialog; a code changes the capacity', async ({ page }, info) => {
    const mock = await install(page);
    await page.goto(url('/tenants/committee'));
    const sc = screen(page);
    await sc.locator('[data-member="m2"]').click();
    const dialog = sc.locator('sw-dialog[data-member-dialog="m2"]');
    await dialog.locator('[data-capacity-pick] button[data-capacity="chair"]').click();
    await dialogOpenNoScroll(page, 'chair');
    await shot(page, info, 'chair-step-up');
    await confirmWithCode(page);
    await expect(sc.locator('[data-committee-note]')).toHaveText('התפקיד עודכן.');
    await expect(sc.locator('[data-member="m2"] [data-capacity="chair"]')).toBeVisible();
    const patches = mock.calls.filter((c) => c.method === 'PATCH').map((c) => c.body);
    expect(patches, 'the refused request and its one re-send').toEqual([{ revision: 1, capacity: 'chair' }, { revision: 1, capacity: 'chair' }]);
    expect(mock.refused.length).toBe(1);
  });
});

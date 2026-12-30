import { expect, test, type Locator, type Page, type Route } from '@playwright/test';
import { resetNotifyMock } from '../src/api/notifications-mock';
import { installGeneratorMock, url } from './generator-mocks';
import { gotoApp } from './helpers/app-ready';
import { installCallsMock, openApp } from './incoming-call-mocks';
import { ADMIN } from './page-access-fixtures';
import { at, installPageAccessMock } from './page-access-mock';

// LOST-EDITS-2820: a form is open, somebody else saves the same thing, and this person saves. In every form: what the other one saved stays, both are said,
// a field that both changed is chosen by the person, and pressing save again never goes around the choice. Every name here is invented.
//   npx playwright test tests/lost-edits-2820.spec.ts --workers=1

test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const conflict = (route: Route, code: string) => json(route, { code, user_message: 'מישהו אחר שינה את זה בינתיים.', retryable: false, correlation_id: '', details: {} }, 409);
const api = (route: Route) => new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
const byOther = (root: Locator) => root.locator('[data-changed-by-other]');
const pick = (root: Locator, field: string, whose: 'mine' | 'now') => root.locator(`[data-conflict="${field}"] [data-take="${whose}"]`);
async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
}

test('the members of a group: both people are added, and nothing is written before a second look', async ({ page }) => {
  const people = { noa: 'נועה', uri: 'אורי', dana: 'דנה' } as Record<string, string>;
  const member = (id: string) => ({ id, name: people[id], username: id, active: true });
  const group = { id: 'g1', name: 'צוות לילה', created_at: '2026-12-01T08:00:00Z', revision: 4, updated_at: null, members: [member('noa')], bindings: [] };
  const puts: { user_ids: string[]; revision: number }[] = [];
  const user = (id: string) => ({ id, name: people[id], username: id, is_admin: false, active: true, source: 'both', sync_status: 'verified', synced_at: null, first_seen_at: null, last_seen_at: null, groups: [], is_self: false, bindings: [], effective: [] });
  await installPageAccessMock(page, { extra: { 'identity/users': { users: Object.keys(people).map(user), directory: { paired: true, last_directory_at: null, users: 3 }, revision: 1, can_assign: true, delegated: false, assign_scopes: [], assignable_roles: [] } } });
  await page.route('**/api/v1/access/groups**', async (route) => {
    const p = api(route);
    if (p === 'access/groups') return json(route, { groups: [group], can_manage: true, delegated: false });
    const body = route.request().postDataJSON() as { user_ids: string[]; revision: number };
    if (p === 'access/groups/g1/impact') return json(route, { group_id: 'g1', op: 'members', revision: group.revision, scopes: [], users: [], labels: {} });
    if (body.revision !== group.revision) return conflict(route, 'stale_revision');
    puts.push(body);
    group.members = body.user_ids.map(member);
    group.revision += 1;
    return json(route, group);
  });
  await gotoApp(page, at('/system/access?tab=groups'));
  const root = page.locator('system-access');
  if (!(await root.getByText('צוות לילה').first().isVisible().catch(() => false))) await root.locator('[data-access-tabs]').getByRole('tab', { name: /קבוצות/ }).click();
  await root.getByText('צוות לילה').first().click();
  const drawer = root.locator('[data-group-drawer]');
  await drawer.locator('[data-member="uri"]').check();
  group.members.push(member('dana')); // somebody else, meanwhile
  group.revision += 1;
  await drawer.locator('[data-group-save-members]').click();
  await expect(byOther(drawer)).toContainText('דנה');
  await expect(drawer.locator('[data-member="uri"]')).toBeChecked();
  await expect(drawer.locator('[data-member="dana"]')).toBeChecked();
  expect(puts).toEqual([]);
  await fits(page);
  await drawer.locator('[data-group-save-members]').click();
  // the group moves once more while the window of the impact is open: the choice stays, and is saved only after another look
  await expect(root.locator('[data-group-impact-confirm]')).toBeVisible(); // before it the impact itself would say that the group moved, and no window opens
  group.members = group.members.filter((m) => m.id !== 'noa');
  group.revision += 1;
  await root.locator('[data-group-impact-confirm]').click();
  await expect(drawer.locator('[data-member="noa"]')).not.toBeChecked();
  await expect(drawer.locator('[data-member="uri"]')).toBeChecked();
  expect(puts).toEqual([]);
  await drawer.locator('[data-group-save-members]').click();
  await root.locator('[data-group-impact-confirm]').click();
  await expect.poll(() => puts.map((b) => [...b.user_ids].sort())).toEqual([['dana', 'uri']]);
});

test('the call banner: only what changed is sent, and a field that both changed is chosen', async ({ page }) => {
  await installCallsMock(page, { active: { enabled: false, mode: 'off', sound: 'ring', sound_reason: null, calls: [] } });
  let stored = { mode: 'roles', roles: ['operator'], stations: [] as string[], sound: true };
  const sent: { changes: Record<string, unknown>; was: Record<string, unknown> }[] = [];
  await page.route('**/api/v1/intercom/calls/settings', async (route) => {
    if (route.request().method() === 'PATCH') {
      const b = route.request().postDataJSON() as (typeof sent)[number];
      sent.push(b);
      if ('mode' in b.changes && b.was.mode !== stored.mode) return conflict(route, 'changed_meanwhile');
      stored = { ...stored, ...b.changes };
    }
    return json(route, { settings: stored, defaults: { mode: 'off', roles: [], stations: [], sound: true }, roles: [{ id: 'operator', name: 'מפעיל' }, { id: 'guard', name: 'שומר' }], stations: [{ id: 'gate', name: 'שער' }] });
  });
  await openApp(page, '#/system/diagnostics?tab=access-control&card=calls');
  const card = page.locator('sw-app system-call-banner');
  const save = card.locator('[data-save-call-banner]');
  await card.locator('[data-call-banner-sound]').click();
  stored = { ...stored, roles: ['operator', 'guard'] };
  await save.click();
  await expect.poll(() => sent).toEqual([{ changes: { sound: false }, was: { sound: true } }]);
  await expect(card.locator('[data-call-banner-role="guard"]')).toBeChecked();
  await card.locator('select[data-call-banner-mode]').selectOption('off');
  stored = { ...stored, mode: 'everyone' };
  await save.click();
  await expect(card.locator('[data-conflict="mode"]')).toBeVisible();
  await expect(save.locator('button')).toBeDisabled();
  await fits(page);
  await pick(card, 'mode', 'mine').click();
  await save.click();
  await expect.poll(() => stored.mode).toBe('off');
});

const CAN = { view: true, manage: true, manage_all: true, push: true, delete: true, boards: true, configure: true };
/** One notice, and its form open. `elsewhere` is what somebody else saves; `calls` is what this form sent; `fail` answers the next write with a failure. */
async function openNotice(page: Page, start: Record<string, unknown> = {}, form = true) {
  await installGeneratorMock(page, { perms: ['devices.read', 'notices.view', 'notices.manage', 'notices.push'], count: 0, modules: { tickets: false, notices: true } as { tickets: boolean } });
  let rev = 1;
  let n: Record<string, unknown> = { id: 'n1', title: 'הפסקת מים', body: 'מחר', severity: 'info', starts_at: '2026-10-01T05:30:00Z', ends_at: null, pinned: false, state: 'active', dwell_s: null, when_text: null, published_at: '2026-10-01T05:40:00Z', updated_at: '2026-10-01T05:40:00Z',
    boards: [], read: false, audience: { everyone: true }, status: 'published', created_at: '2026-10-01T05:00:00Z', push_requested: true, pushed_at: '2026-10-01T05:40:00Z', push_generation: 0, reads: 1, ...start };
  let fail = false;
  let lost = false;
  const now = () => ({ ...n, revision: `r${rev}` });
  const calls: { what: string; body: Record<string, unknown> }[] = [];
  await page.route('**/api/v1/notices**', async (route) => {
    const p = api(route);
    const method = route.request().method();
    const body = (method === 'GET' ? null : route.request().postDataJSON()) as Record<string, unknown> | null;
    if (p === 'notices/module') return json(route, { enabled: true, can: CAN });
    if (p === 'notices' && method === 'GET') return json(route, { notices: [now()], can: CAN, now: '2026-10-01T06:00:00Z', defaults: { default_days: 7, default_severity: 'info' } });
    if (p === 'notices/audience/preview') return json(route, { users: (body?.audience as { everyone?: boolean }).everyone ? 118 : 12, in_scope: true });
    if (p === 'notices/audience/options') return json(route, { floors: [{ id: 'f1', name: 'קומה 1', building: 'מבנה א' }], areas: [], groups: [], roles: [] });
    if (p === 'notices/boards') return json(route, { boards: [], full: false, max: 10, remote: false });
    if (p === 'notices/n1' || p === 'notices/n1/resend' || p === 'notices/n1/publish') {
      if (method === 'GET') return json(route, { notice: now() });
      const { revision, ...rest } = body ?? {};
      calls.push({ what: `${method} ${p}`, body: rest });
      if (lost) return route.abort();
      if (fail) return json(route, { code: 'internal', user_message: 'השמירה נכשלה.', retryable: true, correlation_id: '', details: {} }, 500);
      if (revision !== `r${rev}`) return conflict(route, 'changed_meanwhile');
      if (method === 'PATCH') {
        n = { ...n, ...rest };
        rev += 1;
      }
      return json(route, { notice: now(), push: { requested: true, sent: true, recipients: 12 } });
    }
    return json(route, { code: 'not_found', user_message: 'לא נמצא', details: {} }, 404);
  });
  await page.goto(url('/devices/notices'));
  const root = page.locator('sw-app devices-notices');
  if (form) await root.getByRole('button', { name: /עריכה/ }).first().click();
  return { root, losing: (on: boolean) => { lost = on; }, dlg: root.locator('[data-compose-dialog]'), calls, saved: () => n, failing: (on: boolean) => { fail = on; }, elsewhere: (change: Record<string, unknown>) => { n = { ...n, ...change }; rev += 1; } };
}

test('a notice: a corrected text is saved over a narrowed audience, and sending again asks once more', async ({ page }) => {
  const { dlg, calls, saved, elsewhere } = await openNotice(page);
  await dlg.locator('#nt-title').fill('הפסקת מים ביום ב׳');
  elsewhere({ audience: { floors: ['f1'] }, body: 'מחר בבוקר' });
  await dlg.locator('[data-save-resend]').click();
  await dlg.locator('[data-save-resend]').click(); // the confirmation
  await expect(byOther(dlg)).toContainText('קומה 1');
  await expect(dlg.locator('[data-save-again]')).toBeVisible();
  await expect(dlg.locator('#nt-body')).toHaveValue('מחר בבוקר');
  expect(calls).toEqual([{ what: 'PATCH notices/n1', body: { title: 'הפסקת מים ביום ב׳' } }]);
  await fits(page);
  // both change the text now
  await dlg.locator('#nt-body').fill('מחר בשמונה');
  elsewhere({ body: 'מחר בתשע' });
  await dlg.locator('[data-save-resend]').click();
  await expect(dlg.locator('[data-save-resend]')).toContainText('12');
  await dlg.locator('[data-save-resend]').click();
  await expect(dlg.locator('[data-conflict="body"]')).toContainText('מחר בתשע');
  await expect(dlg.locator('[data-save-resend] button')).toBeDisabled();
  await pick(dlg, 'body', 'mine').click();
  await dlg.locator('[data-save-resend]').click();
  await dlg.locator('[data-save-resend]').click();
  await expect.poll(() => calls.at(-1)?.what).toBe('POST notices/n1/resend');
  expect(calls.at(-2)?.body).toEqual({ title: 'הפסקת מים ביום ב׳', body: 'מחר בשמונה' });
  expect(saved().audience).toEqual({ floors: ['f1'] });
});

test('a notice sent again from the list: after a lost answer the same request, after an edit a new one, and a refusal brings the list of now', async ({ page }) => {
  test.skip(test.info().project.name === 'mobile', 'the row action is of the table');
  const { root, dlg, calls, losing, elsewhere } = await openNotice(page, {}, false);
  const row = root.locator('tr[data-notice="n1"]');
  const ask = root.locator('[data-resend-confirm]');
  const again = async (sent: number) => {
    await row.locator('[data-resend]').click();
    await expect(ask).toHaveAttribute('open', '');
    await ask.locator('[data-resend-go]').click();
    await expect.poll(() => calls.filter((c) => c.what.endsWith('/resend')).length).toBe(sent);
    await expect(ask).not.toHaveAttribute('open', '');
  };
  const id = (i: number) => calls.filter((c) => c.what.endsWith('/resend')).at(i)?.body.client_request_id;
  losing(true);
  await again(1);
  await again(2);
  expect(id(1)).toBe(id(0));
  losing(false);
  await row.click();
  await dlg.locator('#nt-title').fill('הפסקת מים ביום ב׳');
  await dlg.locator('[data-publish]').click();
  await expect(row).toContainText('הפסקת מים ביום ב׳');
  await again(3);
  expect(id(2)).not.toBe(id(0));
  await expect(root.locator('.toast')).toContainText('ההודעה נשלחה שוב ל־12 נמענים');
  elsewhere({ title: 'הפסקת מים ביום ג׳' });
  await again(4); // refused: the list was old
  await expect(row).toContainText('הפסקת מים ביום ג׳');
  await again(5);
  await expect(root.locator('.toast')).toContainText('ההודעה נשלחה שוב ל־12 נמענים');
});

test('a notice: a second press after a refusal is saved, also when the draft was published meanwhile', async ({ page }) => {
  const { dlg, calls, elsewhere } = await openNotice(page, { status: 'draft', state: 'draft', published_at: null, pushed_at: null });
  await dlg.locator('#nt-title').fill('הפסקת מים ביום ב׳');
  elsewhere({ status: 'published', state: 'active', published_at: '2026-10-01T05:55:00Z' });
  await dlg.locator('[data-save-draft]').click();
  await expect(dlg.locator('[data-save-again]')).toBeVisible();
  await expect(dlg.locator('[data-save-draft]')).toHaveCount(0); // it is not a draft any more, and nothing here publishes it again
  await dlg.locator('[data-publish]').click();
  await expect.poll(() => calls.length).toBe(2);
  expect(calls.map((c) => c.what)).toEqual(['PATCH notices/n1', 'PATCH notices/n1']);
  await expect(dlg).toBeHidden();
});

test('a notice: a save that failed for another reason never asks to press save again', async ({ page }) => {
  const { dlg, failing } = await openNotice(page);
  await dlg.locator('#nt-title').fill('הפסקת מים ביום ב׳');
  failing(true);
  await dlg.locator('[data-publish]').click();
  await expect(dlg.getByText('השמירה נכשלה.')).toBeVisible();
  await expect(dlg.locator('[data-save-again]')).toHaveCount(0);
});

test('the routing of a generator severity: a second press never drops the role that was added', async ({ page }) => {
  const mock = await installGeneratorMock(page);
  const read = page.waitForResponse((r) => /\/generator\/devices\/[^/]+\/policies$/.test(r.url()));
  await page.goto(url('/system/infra/generator/routing', 'classic', 'light'));
  const [mine, other] = ((await (await read).json()) as { roles: { id: string; label: string }[] }).roles;
  const root = page.locator('sw-app gen-routing');
  await root.locator('[data-severity-row="alert"]').click();
  const drawer = root.locator('[data-drawer="severity"]');
  await drawer.locator('[data-roles] input').first().check();
  mock.severity.alert = { recipients: { roles: [other.id], users: [] }, channels: [], row_version: 1 }; // nothing was set when the drawer was opened
  await drawer.locator('[data-save-severity]').click();
  await expect(byOther(drawer)).toContainText(other.label);
  await expect(drawer.locator('[data-save-again]')).toBeVisible();
  await fits(page);
  await drawer.locator('[data-save-severity]').click();
  await expect.poll(() => [...(mock.severity.alert?.recipients.roles ?? [])].sort()).toEqual([mine.id, other.id].sort());
});

test('the outgoing mail: an address that was added meanwhile stays, and the server that both changed is chosen', async ({ page }) => {
  await installPageAccessMock(page, { person: { id: 'uri', name: 'אורי', permissions: [...ADMIN, 'notify.manage'] } });
  const base = await resetNotifyMock().settings();
  let rev = 1;
  let mail: Record<string, unknown> = { ...base.email, host: 'mail.example.com', from: 'arx@example.com', recipients: ['a@example.com'], waiting: [], people: [], link_base: 'https://arx.example.com' };
  const now = () => ({ ...mail, revision: `r${rev}` });
  const puts: Record<string, unknown>[] = [];
  await page.route('**/api/v1/notify/**', async (route) => {
    const p = api(route);
    if (p === 'notify/settings') return json(route, { ...base, email: now() });
    if (p === 'notify/policies') return json(route, { policies: [] });
    if (p === 'notify/email' && route.request().method() === 'PUT') {
      const { revision, ...rest } = route.request().postDataJSON() as Record<string, unknown>;
      if (revision !== `r${rev}`) return conflict(route, 'changed_meanwhile');
      puts.push(rest);
      mail = { ...mail, ...rest };
      rev += 1;
      return json(route, now());
    }
    return json(route, { code: 'not_found', user_message: 'לא נמצא', details: {} }, 404);
  });
  await gotoApp(page, at('/system/notifications'));
  const root = page.locator('sw-app system-notifications');
  await root.locator('[data-set-tabs]').getByRole('tab', { name: 'דואר יוצא', exact: true }).click();
  await expect(root.locator('[data-mail-linkbase]')).toHaveValue('https://arx.example.com');
  const save = root.locator('[data-mail-save]');
  await root.locator('[data-mail-recipients]').fill('a@example.com, c@example.com');
  mail = { ...mail, recipients: ['a@example.com', 'b@example.com'] };
  rev += 1;
  await save.click();
  await expect(byOther(root)).toContainText('b@example.com');
  await expect(root.locator('[data-mail-recipients]')).toHaveValue('a@example.com, b@example.com, c@example.com');
  expect(puts).toEqual([]);
  await fits(page);
  await save.click();
  await expect.poll(() => puts.at(-1)?.recipients).toEqual(['a@example.com', 'b@example.com', 'c@example.com']);
  expect(puts.at(-1)?.link_base).toBe('https://arx.example.com');
  await root.locator('[data-mail-host]').fill('smtp.example.com');
  mail = { ...mail, host: 'relay.example.com' };
  rev += 1;
  await save.click();
  await expect(save).toBeDisabled();
  await pick(root, 'host', 'now').click();
  await expect(root.locator('[data-mail-host]')).toHaveValue('relay.example.com');
  expect(puts).toHaveLength(1);
});

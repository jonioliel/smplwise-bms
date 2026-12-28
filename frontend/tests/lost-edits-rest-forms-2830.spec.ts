import { test, expect, type Locator, type Page, type Route } from '@playwright/test';
import { url as consoleUrl } from './access-control-mocks';
import { installExternalMock, XNOW } from './access-external-mocks';
import { url } from './generator-mocks';
import { settle } from './helpers/settle';
import { mockHome } from './home-simple-mocks';
import { MOVED, sharedSave } from './shared-edit-mock';
import { installShift, installViewing } from './shift-auto-2670-mocks';

// LOST-EDITS-REST-2830: forms that two managers have open at once, against mocked backends that answer `PATCH { changes, was }` as the server does
// (tests/shared-edit-mock.ts). What the other one saved comes into the form, what both changed waits for a choice, and lists of people keep both.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/lost-edits-rest-forms-2830.spec.ts --workers=2
type Doc = Record<string, unknown>;

/** Another manager saves the same form from his own screen, on what is saved now. */
const saveByOther = (page: Page, path: string, changes: Doc, was: Doc) => page.evaluate(async (o) => {
  const r = await fetch(`/api/v1/${o.path}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ changes: o.changes, was: o.was }) });
  if (!r.ok) throw new Error(`the other manager was refused: ${r.status}`);
}, { path, changes, was });
const savedNow = (page: Page, path: string): Promise<Doc> => page.evaluate(async (p) => (await fetch(`/api/v1/${p}`)).json(), path);

/** Everything of the form stays above the fold: the page does not scroll and the key that saves is on the screen. */
async function fits(page: Page, save: Locator) {
  await settle(page);
  await expect(save).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.scrollingElement!.scrollHeight - document.scrollingElement!.clientHeight)).toBeLessThanOrEqual(1);
}

// ---------------------------------------------------------------- the shift summary that sends itself

const SHIFT = 'shift-handovers/delivery';
async function openShift(page: Page) {
  await installShift(page);
  await page.goto(url('/system/shift'));
  await expect(page.locator('sw-app system-shift shift-settings-form [data-shift-settings]')).toBeVisible({ timeout: 30_000 });
  const pane = page.locator('sw-app system-shift shift-settings-page [data-shift-settings-panes]');
  if (await pane.isVisible()) await pane.locator('[data-pane="auto"]').click();
  const card = page.locator('sw-app system-shift shift-delivery-card');
  await expect(card.locator('[data-delivery-save]')).toBeVisible();
  return card;
}

test('the shift summary: another setting of the other manager comes in with my save, and is said', async ({ page }) => {
  const card = await openShift(page);
  await card.locator('sw-toggle[data-delivery="unattended"]').click();
  await saveByOther(page, SHIFT, { when: 'morning' }, { when: 'handover' });
  await card.locator('[data-delivery-save]').click();
  await expect(card.locator('[data-changed-by-other]')).toContainText('כל בוקר');
  await expect(card.locator('[data-when="morning"]')).toHaveAttribute('aria-pressed', 'true');
  expect((await savedNow(page, SHIFT)).config).toMatchObject({ when: 'morning', unattended: true });
});

for (const whose of ['mine', 'now'] as const) {
  test(`the shift summary: what both changed waits for a choice (${whose})`, async ({ page }) => {
    const card = await openShift(page);
    await card.locator('[data-when="morning"]').click();
    await card.locator('[data-delivery="at"]').fill('06:30');
    await card.locator('[data-delivery="at"]').dispatchEvent('change');
    await saveByOther(page, SHIFT, { when: 'morning', at: '08:15' }, { when: 'handover', at: '07:00' });
    const save = card.locator('[data-delivery-save]');
    await save.click();
    const ask = card.locator('[data-conflict="at"]');
    await expect(ask).toContainText('08:15');
    await expect(save).toHaveAttribute('disabled', '');
    await fits(page, save);
    expect(((await savedNow(page, SHIFT)).config as Doc).at).toBe('08:15');
    await ask.locator(`[data-take="${whose}"]`).click();
    await expect(ask).toHaveCount(0);
    if (whose === 'mine') await save.click();
    else await expect(save).toHaveAttribute('disabled', '');
    await expect.poll(async () => ((await savedNow(page, SHIFT)).config as Doc).at).toBe(whose === 'mine' ? '06:30' : '08:15');
  });
}

test('the shift summary: people that two managers chose are all chosen, and nothing is asked', async ({ page }) => {
  const card = await openShift(page);
  await card.locator('[data-delivery-choose]').click();
  await card.locator('[data-pick-mail="u0"]').click();
  await card.locator('[data-people-done]').click();
  await saveByOther(page, SHIFT, { email_users: ['u1'] }, { email_users: [] });
  await card.locator('[data-delivery-save]').click();
  await expect.poll(async () => [...((await savedNow(page, SHIFT)).config as { email_users: string[] }).email_users].sort()).toEqual(['u0', 'u1']);
  await expect(card.locator('[data-conflict]')).toHaveCount(0);
  await expect(card.locator('[data-chosen]')).toContainText('יוסי לוי');
});

// ---------------------------------------------------------------- the monthly report

const MONTHLY = 'reports/building/delivery';
for (const whose of ['mine', 'now'] as const) {
  test(`the monthly report: the day that both changed waits for a choice, the hour of the other one comes in (${whose})`, async ({ page }) => {
    await installViewing(page);
    await page.goto(url('/system/infra/insights'));
    const card = page.locator('[data-delivery]');
    await card.locator('[data-delivery-dom]').selectOption('5');
    await saveByOther(page, MONTHLY, { dom: 7, at: '09:45' }, { dom: 1, at: '08:00' });
    const save = card.locator('[data-delivery-save]');
    await save.click();
    const ask = card.locator('[data-conflict="dom"]');
    await expect(ask).toBeVisible();
    await expect(card.locator('[data-changed-by-other]')).toContainText('09:45');
    await expect(card.locator('[data-delivery-at]')).toHaveValue('09:45');
    await expect(save).toBeDisabled();
    await ask.locator(`[data-take="${whose}"]`).click();
    await expect(card.locator('[data-delivery-dom]')).toHaveValue(whose === 'mine' ? '5' : '7');
    if (whose === 'mine') await save.click();
    await expect.poll(async () => (await savedNow(page, MONTHLY)).config).toMatchObject({ dom: whose === 'mine' ? 5 : 7, at: '09:45' });
  });
}

// ---------------------------------------------------------------- external access

test('external access: only what the dialog changed is sent, and what both changed waits for a choice', async ({ page }) => {
  const mock = await installExternalMock(page);
  await page.clock.setFixedTime(XNOW);
  await page.goto(consoleUrl('/wiskey/external', 'classic', 'light'));
  const s = page.locator('sw-app access-external-screen');
  await expect(s.locator('.kpis').first()).toBeVisible({ timeout: 30_000 });
  await s.locator('[data-open-settings]').click();
  const dlg = s.locator('sw-dialog[data-settings-dialog]');
  await dlg.locator('[data-setting="placement:both"]').click();
  await dlg.locator('[data-setting="name_sync:auto"]').click();
  await saveByOther(page, 'access-grants/settings', { placement: 'tickets', digest_channel: 'app_whatsapp' }, { placement: 'access', digest_channel: 'app' });
  await dlg.locator('[data-settings-save]').click();
  const ask = dlg.locator('[data-conflict="placement"]');
  await expect(ask).toContainText('ניהול שירות');
  await expect(dlg.locator('[data-changed-by-other]')).toBeVisible();
  await expect(dlg.locator('[data-settings-save]')).toHaveAttribute('disabled', '');
  expect(await savedNow(page, 'access-grants/settings')).toMatchObject({ placement: 'tickets', name_sync: 'manual' });
  await ask.locator('[data-take="mine"]').click();
  await dlg.locator('[data-settings-save]').click();
  await expect(dlg).toHaveCount(0);
  expect(mock.settingsPuts.at(-1)).toEqual({ placement: 'both', name_sync: 'auto' });
  expect(await savedNow(page, 'access-grants/settings')).toMatchObject({ placement: 'both', name_sync: 'auto', digest_channel: 'app_whatsapp' });
});

// ---------------------------------------------------------------- a person's home interface (every press saves at once)

const PERSON = 'home/policies/dev-dan';
async function openHome(page: Page) {
  const json = (r: Route, body: unknown, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  await mockHome(page, { perms: ['devices.read', 'rbac.assign', 'system.configure', 'identity.directory.read'], policy: { interface: 'full', default_interface: 'full', admin: true } });
  const dan: Doc = { user_id: 'dev-dan', username: 'dan', display_name: 'דן כהן', source: 'ingress', system_admin: false, admin: false, default_interface: 'full', may_switch: true, home_only: false, kiosk: false,
    kiosk_area_id: null, building_id: null, rooms: null, modules: ['lights', 'doors', 'cameras'], configured: true, guests: false, can_invite: true };
  await page.route('**/api/v1/home/policies', (r) => json(r, { users: [dan], modules: ['lights', 'doors', 'cameras'], seed: {}, kiosk_code_set: false }));
  await page.route('**/api/v1/home/policies/*', (r) => {
    if (r.request().method() === 'GET') return json(r, dan);
    const s = sharedSave(dan, r.request().postDataJSON() as Parameters<typeof sharedSave>[1], ['rooms', 'modules']);
    if (s.refused.length) return json(r, { ...MOVED, details: { fields: s.refused } }, 409);
    Object.assign(dan, s.save);
    return json(r, dan);
  });
  await page.route('**/api/v1/home/settings', (r) => json(r, { settings: { default_mode: 'full_all', kiosk_exit: 'code', wallpaper: 'none' }, values: {}, gallery: [] }));
  await page.route('**/api/v1/home/room-wallpapers', (r) => json(r, { walls: {}, mode: 'none', gallery: [] }));
  await page.route('**/api/v1/access/visitors/settings', (r) => json(r, { visitors: 'off', effective: false, external_grants: 'on' }));
  await page.route('**/api/v1/identity/users**', (r) => json(r, { users: [], directory: { paired: false, users: 0, last_directory_at: null }, revision: 1, delegated: false }));
  await page.route('**/api/v1/access/roles**', (r) => json(r, { roles: [] }));
  await page.route('**/api/v1/access/groups**', (r) => json(r, { groups: [], can_manage: true }));
  await page.route('**/api/v1/sites?tree=true', (r) => json(r, []));
  await page.goto('/#/system/access?tab=home');
  const el = page.locator('sw-home-admin');
  await expect(el.locator('[data-home-detail] h3')).toHaveText('דן כהן', { timeout: 30_000 });
  return el;
}

test('the home interface: categories that two administrators took off are both off', async ({ page }) => {
  const el = await openHome(page);
  await saveByOther(page, PERSON, { modules: ['lights', 'cameras'] }, { modules: ['lights', 'doors', 'cameras'] });
  await el.locator('label.chk', { hasText: 'תאורה' }).locator('input').click();
  await expect.poll(async () => (await savedNow(page, PERSON)).modules).toEqual(['cameras']);
  await expect(el.locator('label.chk', { hasText: 'דלתות' }).locator('input')).not.toBeChecked();
  await expect(el.locator('label.chk', { hasText: 'תאורה' }).locator('input')).not.toBeChecked();
  await expect(el.locator('label.chk', { hasText: 'מצלמות' }).locator('input')).toBeChecked();
});

test('the home interface: nothing else is pressed while a press is saved, and the keyboard stays where it was', async ({ page }) => {
  const el = await openHome(page);
  let go = () => {};
  const held = new Promise<void>((r) => (go = r));
  await page.route('**/api/v1/home/policies/*', async (r) => {
    if (r.request().method() !== 'GET') await held;
    await r.fallback();
  });
  const box = el.locator('label.chk', { hasText: 'תאורה' }).locator('input');
  await box.focus();
  await page.keyboard.press('Space');
  await expect(box).toBeDisabled();
  await expect(el.locator('[data-home-detail] .cols > div').nth(1).locator('label.chk input').first()).toBeDisabled();
  await expect(el.locator('[data-home-detail] sw-view-switch')).toHaveAttribute('disabled', '');
  go();
  await expect(box).toBeEnabled();
  await expect(box).not.toBeChecked();
  await expect(box).toBeFocused();
  await page.keyboard.press('Space');
  // everything is on again, and that is saved as "no list" (`null`: also what is added to the interface later)
  await expect.poll(async () => (await savedNow(page, PERSON)).modules, 'the second press is saved too').toBeNull();
  await expect(box).toBeChecked();
});

test('the home interface: a switch keeps the keyboard too, unless the person went on to another place', async ({ page }) => {
  const el = await openHome(page);
  let go = () => {};
  const next = () => new Promise<void>((r) => (go = r));
  let held = next();
  await page.route('**/api/v1/home/policies/*', async (r) => {
    if (r.request().method() !== 'GET') await held;
    await r.fallback();
  });
  const key = el.locator('sw-toggle[label="רשאי להחליף ממשק"] button');
  const was = await key.getAttribute('aria-checked');
  await key.focus();
  await page.keyboard.press('Space');
  await expect(key).toBeDisabled();
  go();
  await expect(key).toHaveAttribute('aria-checked', was === 'true' ? 'false' : 'true');
  await expect(key).toBeFocused();
  held = next();
  await page.keyboard.press('Space');
  await expect(key).toBeDisabled();
  await page.evaluate(() => { const b = document.createElement('button'); b.id = 'elsewhere'; document.body.append(b); b.focus(); });
  go();
  await expect(key).toBeEnabled();
  await expect(page.locator('#elsewhere')).toBeFocused();
});

test('the home interface: a list of rooms that began meanwhile is not written over, and the card shows what is saved', async ({ page }) => {
  const el = await openHome(page);
  const ids = ((await savedNow(page, 'home/overview')).rooms as { id: string }[]).map((r) => r.id);
  await saveByOther(page, PERSON, { rooms: ids.filter((id) => id !== ids[1]) }, { rooms: null });
  const room = el.locator('[data-home-detail] .cols > div').nth(1).locator('label.chk input');
  await room.first().click();
  await expect(el).toContainText('מישהו אחר שינה את זה בינתיים');
  expect((await savedNow(page, PERSON)).rooms).toEqual(ids.filter((id) => id !== ids[1]));
  await expect(room.first(), 'the press was not saved').toBeChecked();
  await expect(room.nth(1)).not.toBeChecked();
});

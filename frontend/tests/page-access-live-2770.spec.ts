import { expect, test, type Page } from '@playwright/test';
import { gotoApp } from './helpers/app-ready';
import { OPERATOR, RECORDINGS, VIEWER } from './page-access-fixtures';
import { at, installPageAccessMock, type Person } from './page-access-mock';
import type { PageLimits } from '../src/shell/page-gate';

// PAGE-ACCESS-2770: what a person limited to some pages gets from the product: no menu entry, no link and no button to a closed page, its
// address answered without its screen, and a change that takes effect while he stands on it.
//   npx playwright test tests/page-access-live-2770.spec.ts --project=desktop --workers=1

test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

const limits = (open: string[] | null, over: Partial<PageLimits> = {}): PageLimits => ({ open, home: '', recordings: open === null || RECORDINGS.some((h) => open.includes(h)), views: null, sources_limited: false, ...over });
const guard = (open: string[] | null, over: Partial<PageLimits> = {}, permissions: readonly string[] = OPERATOR): Person => ({ permissions, page_access: limits(open, over) });
const shut = (page: Page) => page.locator('sw-app [data-page-closed]');
const menu = (page: Page) => page.locator('sw-app [data-nav]:visible').evaluateAll((els) => els.map((e) => e.getAttribute('data-nav')));

test('a closed page answers its address with a way home: its screen is not fetched, and nothing of it is asked of the server', async ({ page }) => {
  const mock = await installPageAccessMock(page, { person: guard(['#/live/wall', '#/investigate/events'], { home: '#/live/wall' }) });
  const files: string[] = [];
  page.on('request', (r) => files.push(r.url()));
  await gotoApp(page, at('/investigate/playback?camera=cam-1'));
  await expect(shut(page)).toContainText('הדף הזה לא פתוח לך');
  expect(await page.evaluate(() => !!customElements.get('investigate-playback'))).toBe(false);
  expect(files.filter((f) => /investigate-playback/.test(f))).toEqual([]);
  expect(mock.log.filter((l) => /cameras|recordings|playback/.test(l))).toEqual([]);
  await shut(page).getByRole('button').click();
  await expect(page).toHaveURL(/#\/live\/wall$/);
  await expect(page.locator('live-wall')).toBeAttached();
  await expect(shut(page)).toHaveCount(0);
});

test('the pages under a page belong to it, and the other addresses of a closed one are closed too', async ({ page }) => {
  await installPageAccessMock(page, { person: guard(['#/investigate/events', '#/devices/notices']) });
  await gotoApp(page, at('/investigate/events/e1'));
  await expect(page.locator('investigate-event-detail')).toBeAttached();
  for (const closed of ['/live/cameras/cam-1', '/kiosk/all', '/explore/floors/f0', '/system/diagnostics', '/home']) {
    await page.evaluate((h) => { location.hash = `#${h}`; }, closed);
    await expect(shut(page), closed).toBeVisible();
  }
});

test('the menu holds the open pages alone', async ({ page }) => {
  await installPageAccessMock(page, { person: guard(['#/live/wall', '#/live/views', '#/investigate/events', '#/explore/floors/f0']) });
  await gotoApp(page, at('/live/wall'));
  expect(await menu(page)).toEqual(['security', 'explore']);
  await expect(page.locator('sw-app a[href="#/investigate/playback"]')).toHaveCount(0);
  await expect(page.locator('sw-app a[href="#/live/views"]').first()).toBeAttached();
});

test('one open page needs no menu: no rail, no bottom bar and no tabs, and the person can still sign out', async ({ page }) => {
  await installPageAccessMock(page, { person: guard(['#/live/wall'], { home: '#/live/wall' }, VIEWER) });
  await gotoApp(page, at(''));
  await expect(page).toHaveURL(/#\/live\/wall$/);
  await expect(page.locator('sw-app nav.rail')).toBeHidden();
  await expect(page.locator('sw-app nav.bottom')).toBeHidden();
  await expect(page.locator('sw-app .subnav sw-tabs, sw-app nav.sections')).toHaveCount(0);
  await page.locator('sw-app [data-lone-me]').click();
  await expect(page.locator('sw-user-menu')).toContainText('דנה לוי');
});

test('a change takes effect at once, on the page he stands on', async ({ page }) => {
  const mock = await installPageAccessMock(page, { person: guard(['#/live/wall', '#/investigate/events'], { home: '#/live/wall' }) });
  await gotoApp(page, at('/live/wall'));
  await expect(page.locator('live-wall')).toBeAttached();
  mock.change({ page_access: limits(['#/investigate/events']) });
  await expect(shut(page)).toBeVisible();
  await expect(page.locator('live-wall')).toHaveCount(0);
  await expect(page).toHaveURL(/#\/live\/wall$/);
  mock.change({ page_access: null });
  await expect(page.locator('live-wall')).toBeAttached();
  await expect.poll(() => menu(page)).toContain('devices');
});

test('the home page chosen for him comes before the start screen of the installation', async ({ page }) => {
  await installPageAccessMock(page, { person: guard(null, { home: '#/investigate/events' }), settings: { 'ui.start_route': 'explore' } });
  await gotoApp(page, at(''));
  await expect(page).toHaveURL(/#\/investigate\/events/);
  expect((await menu(page)).length).toBeGreaterThan(3);
});

test('a person limited to one saved view opens on it, and another view is not his', async ({ page }) => {
  await installPageAccessMock(page, { person: guard(['#/live/views'], { home: '#/live/views', views: ['v_lobby'] }, VIEWER) });
  await gotoApp(page, at(''));
  await expect(page).toHaveURL(/#\/live\/wall\?view=v_lobby$/);
  await expect(page.locator('live-wall')).toBeAttached();
  await page.evaluate(() => { location.hash = '#/live/wall?view=v_parking'; });
  await expect(shut(page)).toBeVisible();
  await page.evaluate(() => { location.hash = '#/live/wall'; });
  await expect(shut(page)).toBeVisible();
});

test('of the saved views he sees the ones he was given', async ({ page }) => {
  await installPageAccessMock(page, { person: guard(['#/live/views', '#/live/wall'], { views: ['v_parking', 'v_night', 'v_gone'] }, VIEWER) });
  await gotoApp(page, at('/live/views'));
  await expect(page.locator('live-views [data-view]')).toHaveCount(2);
  await expect(page.locator('live-views [data-view="v_parking"]')).toBeVisible();
  await expect(page.locator('live-views [data-view="v_lobby"]')).toHaveCount(0);
  await expect(page.locator('live-views [data-view-new]'), 'a view he adds would not be one of his').toHaveCount(0);
});

test('a view that decides what others see: the refusal is said in the words of the server and the edit waits', async ({ page }) => {
  const mock = await installPageAccessMock(page);
  const text = 'התצוגה הזאת קובעת אילו מצלמות פתוחות למשתמשים מוגבלים. רק מי שקובע גישה לאחרים יכול להוסיף לה מצלמה.';
  await gotoApp(page, at('/live/views'));
  const views = page.locator('live-views');
  await views.locator('[data-view="v_parking"] [data-view-edit]').click();
  const dlg = views.locator('[data-view-dialog]');
  await dlg.locator('[data-view-name]').fill('חניון תחתון');
  await dlg.locator('[data-view-cols]').selectOption('3');
  mock.failNext['PUT views/v_parking'] = { status: 403, code: 'view_limits', user_message: text };
  await dlg.locator('[data-view-save]').click();
  await expect(dlg.locator('[data-view-error]')).toHaveText(text);
  await expect(dlg.locator('[data-view-name]')).toHaveValue('חניון תחתון');
  await expect(dlg.locator('[data-view-cols]')).toHaveValue('3');
  await dlg.locator('[data-view-save]').click();
  await expect(dlg).toHaveCount(0);
  expect(mock.log.filter((l) => l === 'PUT views/v_parking')).toHaveLength(2);
});

test('several views: each card keeps its way to the wall and to the kiosk', async ({ page }) => {
  await installPageAccessMock(page, { person: guard(['#/live/views'], { home: '#/live/views' }, VIEWER) });
  await gotoApp(page, at('/live/views'));
  const cards = page.locator('live-views [data-view]');
  expect(await cards.count()).toBeGreaterThan(1);
  await expect(cards.first().locator('[data-view-open]')).toBeVisible();
  await expect(cards.first().locator('[data-view-kiosk-open]')).toBeVisible();
});

test('one page and one view: the bare address ends on the view, and the wall itself stays closed', async ({ page }) => {
  await installPageAccessMock(page, { person: guard(['#/live/views'], { views: ['v_parking'], home: '#/live/views' }, VIEWER) });
  await gotoApp(page, '/');
  await expect(page).toHaveURL(/#\/live\/wall\?view=v_parking$/);
  await expect(page.locator('live-wall')).toBeVisible();
  await expect(page.locator('sw-app nav.rail')).toHaveCount(0);
});

test('one view left of the ones he was given: it opens by itself', async ({ page }) => {
  await installPageAccessMock(page, { person: guard(['#/live/views', '#/live/wall'], { views: ['v_parking', 'v_gone'] }, VIEWER) });
  await gotoApp(page, at('/live/views'));
  await expect(page).toHaveURL(/#\/live\/wall\?view=v_parking$/);
});

const CAM = { id: 'e1', source: 'alertstream', raw_type: 'linedetection', type: 'line', camera_id: 'cam-1', camera_name: 'כניסה ראשית', recorder_id: 'main', channel: 1, occurred_at: '2026-12-22T07:30:00Z', ended_at: null, received_at: '2026-12-22T07:30:00Z', state: 'inactive', count: 1,
  severity: 'alert', confidence: 'measured', details: {}, acked_at: null, acked_by: null, acked_by_username: null, created_at: '2026-12-22T07:30:00Z', dedup_key: 'k', thumbnail: 'unavailable', timezone: 'Asia/Jerusalem',
  location: { anchor_id: 'a1', floor_id: 'f0', floor_name: 'קומת קרקע', building_id: 'b1', building_name: 'בניין א', x: 0.3, y: 0.4, zone: null, has_plan: false } };

test('an event without the recordings: no button leads to them, and no clip is asked for', async ({ page }) => {
  const without = OPERATOR.filter((p) => p !== 'video.playback' && p !== 'video.export');
  const mock = await installPageAccessMock(page, { person: guard(['#/investigate/events', '#/investigate/cases'], {}, without), extra: { 'events/e1': CAM } });
  await gotoApp(page, at('/investigate/events/e1'));
  const ev = page.locator('investigate-event-detail');
  await expect(ev).toContainText('כניסה ראשית');
  await expect(ev.locator('[data-ack]')).toBeVisible();
  await expect(ev.getByText('הנגן המלא עם ציר הזמן')).toHaveCount(0);
  await expect(ev.getByText('נגן שוב')).toHaveCount(0);
  expect(mock.log.filter((l) => /playback|recordings/.test(l))).toEqual([]);
});

test('a case without the recordings: no picture is asked out of them', async ({ page }) => {
  const item = { id: 'i1', kind: 'clip', event_id: null, event: null, camera_id: 'cam-1', camera_name: 'כניסה ראשית', from_at: '2026-12-22T07:30:00Z', to_at: '2026-12-22T07:31:00Z',
    created_at: '2026-12-22T07:40:00Z', note: '', preservation: 'none', file_path: null, imported: false, origin: null, coverage: null };
  const one = { id: 'k1', title: 'חניון', status: 'open', description: '', tags: [], owner_user_id: 'dana', owner_username: 'dana', revision: 1, created_at: '2026-12-22T07:40:00Z', updated_at: '2026-12-22T07:40:00Z',
    closed_at: null, origin: 'local', provenance: null, hidden_items: 0, can_manage: true, checked: false, counts: { items: 1, events: 0, clips: 1, notes: 0, snapshots: 0, preserved: 0 }, items: [item] };
  const without = OPERATOR.filter((p) => p !== 'video.playback' && p !== 'video.export');
  const asked: string[] = [];
  page.on('request', (r) => { if (/\/frame\?/.test(r.url())) asked.push(r.url()); });
  const mock = await installPageAccessMock(page, { person: guard(['#/investigate/cases', '#/investigate/events'], {}, without), extra: { 'cases/k1': one } });
  await gotoApp(page, at('/investigate/cases/k1'));
  await expect(page.locator('investigate-case-detail [data-case-item]')).toBeVisible();
  expect(asked).toEqual([]);
  mock.change({ permissions: OPERATOR, page_access: null });
  await page.reload();
  await expect(page.locator('investigate-case-detail [data-case-item]')).toBeVisible();
  await expect.poll(() => asked.length, 'with the recordings the picture is there').toBeGreaterThan(0);
});

test('an event with them keeps its buttons', async ({ page }) => {
  await installPageAccessMock(page, { person: { permissions: OPERATOR }, extra: { 'events/e1': CAM } });
  await gotoApp(page, at('/investigate/events/e1'));
  await expect(page.locator('investigate-event-detail').getByText('הנגן המלא עם ציר הזמן')).toBeVisible();
});

test('the recordings without the exports and the cases: the player has neither button, and has both with their pages', async ({ page }) => {
  const cameras = { cameras: [{ id: 'cam-1', recorder_id: 'main', channel: 1, name: 'כניסה ראשית', alias: 'כניסה ראשית', enabled: true, status: 'online', can_view_live: true, can_playback: true }], floors: [], rooms: [], can_sync: false };
  const PLAYBACK = '#/investigate/playback';
  const player = page.locator('investigate-playback');
  const mock = await installPageAccessMock(page, { person: guard([PLAYBACK, '#/investigate/events'], { recordings: true }, OPERATOR), extra: { cameras } });
  await gotoApp(page, at('/investigate/playback'));
  await expect(player).toBeVisible();
  await expect(player.locator('[data-export], [data-add-to-case]')).toHaveCount(0);
  mock.change({ page_access: { open: [PLAYBACK, '#/investigate/exports', '#/investigate/cases'], home: '', recordings: true, views: null, sources_limited: false } });
  await expect(player.locator('[data-export]')).toBeVisible();
  await expect(player.locator('[data-add-to-case]')).toBeVisible();
});

test('nobody is limited: the menu is what it was', async ({ page }) => {
  await installPageAccessMock(page, { person: { permissions: OPERATOR } });
  await gotoApp(page, at('/live/wall'));
  expect(await menu(page)).toEqual(expect.arrayContaining(['devices', 'security', 'explore', 'multimedia']));
  await expect(shut(page)).toHaveCount(0);
});

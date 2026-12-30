import { expect, test, type Page, type Route } from '@playwright/test';
import { installExternalMock } from './access-external-mocks';
import { mockHome } from './home-simple-mocks';
import { installTableMock } from './tickets-table-mocks';

// @unit-page-spec: it opens a page by itself
// LOAD-FAILED-2820: a read that failed is told as such, with a way to read again; it is never drawn as "nothing here" or "all is well".
// Mocked wire, invented people. A page spec:
//   SW_UNIT_PAGES=1 SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test -c playwright.unit.config.ts tests/unit-load-failed-2820.spec.ts --workers=1

const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const down = (route: Route, status = 503) => json(route, { code: status === 403 ? 'forbidden' : 'service_unavailable', user_message: status === 403 ? 'אין הרשאה.' : 'השרת לא זמין כרגע.', retryable: status !== 403, correlation_id: 'mock', details: {} }, status);

/** The reads of `path` fail with `status` until `up()`; everything else goes on to the mocks below. */
async function failing(page: Page, path: RegExp, status = 503) {
  let broken = true;
  await page.route((url) => path.test(url.pathname), (route) => (broken && route.request().method() === 'GET' ? down(route, status) : route.fallback()));
  return { up: () => { broken = false; } };
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('home: alerts that did not load are not "nothing needs attention"', async ({ page }) => {
  await mockHome(page);
  const read = await failing(page, /\/api\/v1\/notifications$/);
  await page.goto('/#/home/alerts');
  const home = page.locator('sw-home');
  await expect(home.locator('[data-alerts-line]')).toHaveText('ההתראות לא נטענו');
  await expect(home.getByText('אין שום דבר שדורש טיפול')).toHaveCount(0);
  await expect(home.getByText('הכל בסדר בבית')).toHaveCount(0);
  await expect(home.locator('[data-alerts-unread]')).toBeVisible();
  await expect(home.locator('.alert-list')).toContainText('ההתראות לא נטענו');
  read.up();
  await home.locator('[data-act="alertsRetry"]').click();
  await expect(home.locator('[data-alerts-line]')).not.toHaveText('ההתראות לא נטענו');
  await expect(home.locator('[data-alerts-unread]')).toHaveCount(0);
  await expect(home.locator('.alert-list .arow').first()).toBeVisible();
});

test('home: a list that came and is empty still says that nothing needs attention', async ({ page }) => {
  await mockHome(page, { ds: 'empty' });
  await page.goto('/#/home/alerts');
  await expect(page.locator('sw-home [data-alerts-line]')).toHaveText('אין שום דבר שדורש טיפול');
  await expect(page.locator('sw-home [data-act="alertsRetry"]')).toHaveCount(0);
});

const EXTERNAL = '/?design=a#/tickets/external';
const PENDING = { pending: [{ contact_id: 'c-9', name: 'נועם ברק', vendor: 'אלקום חשמל', ticket_number: null, since: '2026-10-18T07:20:00Z', days: 2, days_left: 12 }], retention_days: 14, max_per_vendor: 20, tickets_on: true };

test('outside access: people who wait for an answer do not vanish when their read fails', async ({ page }) => {
  await installExternalMock(page, { ticketsOn: true });
  await page.route((url) => url.pathname.endsWith('/access-grants/pending-contacts'), (route) => json(route, PENDING));
  const read = await failing(page, /\/access-grants\/pending-contacts$/);
  await page.goto(EXTERNAL);
  const panel = page.locator('access-external-screen [data-pending-panel]');
  await expect(panel.locator('[data-load-failed]')).toContainText('לא נטען');
  read.up();
  await panel.getByRole('button', { name: 'לנסות שוב' }).click();
  await expect(panel.locator('[data-load-failed]')).toHaveCount(0);
  await expect(panel).toContainText('נועם ברק');
});

test('outside access: who may not decide sees no panel at all', async ({ page }) => {
  await installExternalMock(page, { ticketsOn: true });
  await failing(page, /\/access-grants\/pending-contacts$/, 403);
  const asked = page.waitForResponse((r) => r.url().includes('/access-grants/pending-contacts'));
  await page.goto(EXTERNAL);
  await asked;
  await expect(page.locator('access-external-screen .side')).toBeVisible();
  await expect(page.locator('access-external-screen [data-pending-panel]')).toHaveCount(0);
});

for (const [name, param] of [['digest', 'digest=1'], ['drift', 'drift=1']] as const) {
  test(`outside access: the ${name} window does not stay on "loading" after a failed read`, async ({ page }) => {
    await installExternalMock(page, { ticketsOn: true });
    const read = await failing(page, new RegExp(`/access-grants/${name}$`));
    await page.goto(`${EXTERNAL}?${param}`);
    const dialog = page.locator(`access-external-screen [data-${name}-dialog]`);
    await expect(dialog.locator('[data-load-failed]')).toBeVisible();
    await expect(dialog.locator('sw-state-panel[state="loading"]')).toHaveCount(0);
    read.up();
    await dialog.getByRole('button', { name: 'לנסות שוב' }).click();
    await expect(dialog.locator('[data-load-failed]')).toHaveCount(0);
    await expect(dialog.locator('.stack').first()).toBeVisible();
  });
}

test('tickets table: a change made while the preferences were not read removes nothing that is stored', async ({ page }) => {
  const stored = { view: 'table', columns: ['number', 'title', 'status'], limit: 25 };
  const mock = await installTableMock(page, { board: stored });
  const read = await failing(page, /\/api\/v1\/me\/prefs$/);
  await page.goto('/?design=a#/tickets/list');
  const list = page.locator('sw-app tickets-list');
  await list.locator('[data-view-switch] [data-view="table"]').click();
  await expect(list.locator('tickets-table tbody tr').first()).toBeVisible();
  expect(mock.prefs()).toEqual(stored);
  read.up();
  await list.locator('tickets-table-toolbar [data-density]').click();
  await expect.poll(() => mock.prefs()?.density).toBe('compact');
  expect(mock.prefs()).toEqual({ ...stored, density: 'compact' });
  // the read of the first click may still be on its way when the reads work again: then it is stored too, one write more. No write drops a stored value
  const writes = mock.calls.filter((c) => c.path === 'me/prefs' && c.method === 'PUT').map((c) => (c.body as Record<string, unknown>)['tickets.board']);
  expect(writes.length).toBeGreaterThan(0);
  for (const w of writes) expect(w).toMatchObject(stored);
});

const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString().replace(/\.\d{3}Z$/, 'Z');
const EVENT = {
  id: 'e1', source: 'alertstream', raw_type: 'linedetection', type: 'line', camera_id: 'c2', camera_name: 'חניה מקורה', recorder_id: 'nvr-1', channel: 2, occurred_at: ago(42), ended_at: ago(41), received_at: ago(42),
  state: 'inactive', count: 1, severity: 'alert', confidence: 'measured', details: {}, acked_at: null, acked_by_username: null, thumbnail: 'unavailable', timezone: 'Asia/Jerusalem', location: null,
};
const DAY = { camera_id: 'c2', date: '2026-12-20', timezone: 'Asia/Jerusalem', segments: [], matches: 0, coverage: 'full', note: '', truncated: false };

async function investigate(page: Page) {
  const perms = ['events.read', 'events.ack', 'devices.read', 'map.read', 'cases.read', 'video.playback', 'video.live'];
  await page.routeWebSocket(/\/api\/v1\/.*ws/, () => undefined);
  await page.route('**/api/v1/**', async (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    if (p === 'me') {
      return json(route, {
        user: { id: 'u1', username: 'dana', display_name: 'דנה', source: 'ingress' }, channel: 'local', remote: null, bindings: [], permissions_installation: perms, permissions_any: perms, has_access: true, permission_revision: 1,
        bootstrap_state: 'done', mode: 'full', capabilities: { nvr: true, go2rtc: true, ha: true, live_video: true, playback: true, events_recorder: true, events_ha: true, ha_cameras_still: true, ha_cameras_live: false, supported: true, unsupported_reason: null },
      });
    }
    if (p === 'me/prefs') return json(route, { prefs: {}, stored: [] });
    if (p === 'settings') return json(route, { settings: { 'ui.design': 'a', 'time.zone': 'Asia/Jerusalem' }, can_edit: false });
    if (p === 'events/e1') return json(route, EVENT);
    if (p === 'events') return json(route, { events: [EVENT, { ...EVENT, id: 'e2', occurred_at: ago(44) }], from: ago(60), to: ago(0), timezone: 'Asia/Jerusalem', types: [], filters: { applied: {}, unsupported: [] }, ingest: null, derive: null });
    if (p === 'cameras') return json(route, { cameras: [{ id: 'c2', name: 'חניה מקורה', channel: 2, recorder_id: 'nvr-1', enabled: true, can_view_live: true }], recorders: [{ id: 'nvr-1', name: 'NVR' }], recorder: null, can_sync: false, media: {} });
    if (p === 'cameras/c2/recordings') return json(route, DAY);
    if (p === 'cameras/c2/events') return json(route, { events: [EVENT], timezone: 'Asia/Jerusalem' });
    if (p === 'cases/bookmarks') return json(route, { bookmarks: [] });
    return json(route, { code: 'not_found', user_message: 'לא נמצא', retryable: false, correlation_id: 'mock', details: {} }, 404);
  });
}

test('event page: events around it that did not load are not "no more events"', async ({ page }) => {
  await investigate(page);
  const read = await failing(page, /\/api\/v1\/events$/);
  await page.goto('/?design=a#/investigate/events/e1');
  const detail = page.locator('investigate-event-detail');
  await expect(detail.locator('[data-load-failed]')).toContainText('האירועים לא נטענו');
  await expect(detail.getByText('אין אירועים נוספים בחלון הזה.')).toHaveCount(0);
  read.up();
  await detail.getByRole('button', { name: 'לנסות שוב' }).click();
  await expect(detail.locator('[data-nearby] a')).toHaveCount(1);
  await expect(detail.locator('[data-load-failed]')).toHaveCount(0);
});

test('playback: a bar without marks says that the events did not load, and reads them alone', async ({ page }) => {
  await investigate(page);
  const read = await failing(page, /\/cameras\/c2\/events$/);
  await page.goto('/?design=a#/investigate/playback?camera=c2&date=2026-12-20');
  const pb = page.locator('investigate-playback');
  await expect(pb.locator('[data-load-failed]')).toHaveText('האירועים לא נטענו');
  let recordings = 0;
  page.on('request', (r) => { if (r.url().includes('/cameras/c2/recordings')) recordings += 1; });
  read.up();
  await pb.locator('[data-events-again]').click();
  await expect(pb.locator('[data-load-failed]')).toHaveCount(0);
  await expect(pb.locator('sw-chip[icon="bell"]')).toContainText('אירוע אחד');
  expect(recordings).toBe(0);
});

test('home recordings: a day whose events did not load is not a day without events', async ({ page }) => {
  await mockHome(page, { perms: ['devices.read', 'video.live', 'video.playback'] }); // the screen is there only for who may play recordings
  await page.route((url) => /\/cameras\/[^/]+\/recordings$/.test(url.pathname), (route) => json(route, DAY));
  await page.route((url) => /\/cameras\/[^/]+\/events$/.test(url.pathname), (route) => json(route, { events: [], timezone: 'Asia/Jerusalem' }));
  const read = await failing(page, /\/cameras\/[^/]+\/events$/);
  await page.goto('/#/home/playback');
  const side = page.locator('sw-home .pb-side');
  await expect(side.locator('[data-load-failed]')).toHaveText('האירועים לא נטענו');
  await expect(side.getByText('לא נרשמו אירועים')).toHaveCount(0);
  read.up();
  await side.locator('[data-pb-again]').click();
  await expect(side.getByText('לא נרשמו אירועים')).toBeVisible();
});

test('the second sign-in step of a user: a state that was not read is not "off", and can be read again', async ({ page }) => {
  const self = { id: 'u-admin', name: 'מנהל', username: 'admin' };
  const person = (id: string, name: string, username: string) => ({
    id, name, username, is_admin: id === self.id, active: true, source: 'both', sync_status: 'verified', synced_at: ago(5), first_seen_at: null, last_seen_at: null, groups: [], bindings: [], is_self: id === self.id,
    remote_access: true, remote_access_basis: 'flag', remote_last_sign_in: null, remote_sessions: 0,
  });
  const perms = ['system.configure', 'rbac.assign', 'devices.read', 'access.read', 'events.read'];
  await page.routeWebSocket(/\/api\/v1\/.*ws/, () => undefined);
  await page.route('**/api/v1/**', async (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    if (p === 'me') return json(route, { user: { ...self, display_name: self.name, source: 'ingress' }, channel: 'local', remote: null, active: true, bindings: [], permissions_installation: perms, permissions_any: perms, has_access: true, permission_revision: 1, bootstrap_state: 'done' });
    if (p === 'me/prefs') return json(route, { prefs: {}, stored: [], updated_at: null });
    if (p === 'settings') return json(route, { settings: { 'ui.design': 'a' }, can_edit: true });
    if (p === 'sites') return json(route, { sites: [], can_create_site: false });
    if (p === 'identity/users') return json(route, { users: [person(self.id, self.name, self.username), person('u-dana', 'דנה כהן', 'dana')], directory: { paired: true, last_directory_at: null, users: 2 }, revision: 1, can_assign: true, remote_policy: 'flag' });
    if (p === 'access/roles') return json(route, { roles: [], labels: {}, sensitive: [] });
    if (p === 'access/groups') return json(route, { groups: [], can_manage: true, delegated: false });
    if (p === 'auth/sessions') return json(route, { scope: 'all', can_manage: true, channel: 'local', sessions: [] });
    if (p === 'auth/second-factor/users') return json(route, { policy: 'optional', users: [{ user_id: 'u-dana', enabled_at: '2026-10-05T09:00:00Z', last_used_at: null }] });
    return json(route, { code: 'not_found', user_message: 'לא נמצא', retryable: false, correlation_id: 'mock', details: {} }, 404);
  });
  const read = await failing(page, /\/auth\/second-factor\/users$/);
  await page.goto('/?design=a#/system/access');
  await page.locator('sw-app system-access sw-table tbody tr', { hasText: 'דנה כהן' }).first().click();
  const row = page.locator('sw-app system-access sw-drawer sw-second-factor-user');
  await expect(row.locator('[data-load-failed]')).toContainText('לא נטען');
  await expect(row.locator('[data-sf-admin-state]')).toHaveCount(0);
  read.up();
  await row.getByRole('button', { name: 'לנסות שוב' }).click();
  await expect(row.locator('[data-sf-admin-state]')).toContainText('פעיל');
  await expect(row.locator('[data-sf-admin-reset]')).toBeVisible();
});

import { test, expect, type Page, type Route } from '@playwright/test';
import { ADMIN, installFrigate, newFrigateMock } from './frigate-mocks';
import { url as serviceUrl } from './generator-mocks';
import { gotoApp } from './helpers/app-ready';
import { mockP3, P3_PERMS } from './home-v3p3-mocks';
import { installMaintenanceMock } from './maintenance-mocks';
import { installBoardMock } from './tickets-board-mocks';
import { url as ticketsUrl } from './tickets-mocks';

// LOAD-FAILED-REST-B-2830, the second half: six more reads whose failure was shown as an old list, an empty one, or nothing at all.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/load-failed-rest-b2-2830.spec.ts --project=desktop

test.skip(process.env.SW_LIVE === '1', 'mocked spec');
test.beforeEach(({}, info) => { test.skip(info.project.name !== 'desktop', 'the behaviour runs once'); });

const FAILED = '[data-load-failed]';
const json = (r: Route, body: unknown, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const refuse = (r: Route) => json(r, { code: 'unavailable', user_message: 'x' }, 503);

test('the log of reminders: a filter that was not read does not show the list of the filter before it', async ({ page }) => {
  await installMaintenanceMock(page);
  let down = false;
  await page.route(/\/reminder-log(\?|$)/, (r) => (down ? refuse(r) : r.fallback()));
  await page.goto(serviceUrl('/tickets/maintenance/log', 'classic', 'light'));
  const log = page.locator('sw-app tickets-maintenance maint-log-page');
  await expect(log.locator('[data-maint-log-row]')).toHaveCount(4, { timeout: 30_000 });
  down = true;
  await log.locator('[data-maint-log-filter] [data-ev="overdue"]').click();
  await expect(log.locator(FAILED)).toBeVisible();
  await expect(log.locator('[data-maint-log-row]')).toHaveCount(0);
  await expect(log.locator('[data-state="empty"]')).toHaveCount(0);
  down = false;
  await log.locator(FAILED).getByRole('button').click();
  await expect(log.locator('[data-maint-log-row]')).toHaveCount(1);
  await expect(log.locator(FAILED)).toHaveCount(0);
});

test('my own numbers say when they were not read', async ({ page }) => {
  await installBoardMock(page);
  let down = true;
  // the numbers ask for 200 open requests of mine; the list itself asks for its own page
  await page.route((u) => u.pathname.endsWith('/api/v1/tickets') && u.searchParams.get('scope') === 'mine' && u.searchParams.get('limit') === '200', (r) => (down ? refuse(r) : r.fallback()));
  await page.goto(ticketsUrl('/tickets?scope=mine', 'classic', 'light'));
  const mine = page.locator('sw-app tickets-my-numbers');
  await expect(mine.locator(FAILED)).toBeVisible({ timeout: 30_000 });
  down = false;
  await mine.locator(FAILED).getByRole('button').click();
  await expect(mine.locator(FAILED)).toHaveCount(0);
});

test('the next two weeks: a quotation whose detail was not read is said, not left out', async ({ page }) => {
  await installBoardMock(page);
  const at = new Date(Date.now() + 86_400_000).toISOString();
  let down = true;
  await page.route(/\/api\/v1\/tickets\/rfqs(\/|\?|$)/, (r) => {
    const u = new URL(r.request().url());
    const row = { id: 'r3', number: 5, ref: 'RFQ-05', state: 'awarded', title: 'צביעת חדר המדרגות', due_at: at, work_from: at, work_to: null, department: { id: 'dept-maintenance', name: 'אחזקה' }, place_text: null,
      created_at: at, updated_at: at, internal_owner: { id: 'u-ronit', name: 'רונית' }, kpis: { invited: 1, sent: 1, opened: 1, quoted: 1, declined: 0, no_response: 0, lowest_total_minor: null, currency: null } };
    if (!u.pathname.endsWith('/rfqs')) return down ? refuse(r) : json(r, { ...row, invitations: [], quotes: [], payments: [] });
    return json(r, { items: u.searchParams.get('state') === 'awarded' ? [row] : [], next_cursor: null });
  });
  await page.goto(ticketsUrl('/tickets/overview', 'classic', 'light'));
  const view = page.locator('sw-app tickets-overview');
  await expect(view.locator('[data-partial]')).toBeVisible({ timeout: 30_000 });
  down = false;
  await view.locator('[data-partial] button').first().click();
  await expect(view.locator('[data-partial]')).toHaveCount(0);
});

test('the diary tile of the home does not say "quiet today" about a day that was not read', async ({ page }) => {
  await mockP3(page, { perms: [...P3_PERMS, 'events.read', 'access.read'] });
  await page.route(/\/api\/v1\/events\?/, refuse);
  await page.route(/\/api\/v1\/intercom\/calls/, (r) => json(r, { calls: [], next_cursor: null }));
  await page.goto('/#/home/more');
  const tile = page.locator('sw-home .hubt[data-mod="events"]');
  await expect(tile).toContainText('היומן לא זמין כרגע', { timeout: 30_000 });
  await expect(tile).not.toContainText('שקט היום');
});

test('the events beside the large camera: a failed read is not an endless "loading"', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('sw.wall.mode', 'focus'); });
  let down = true;
  await page.route('**/api/v1/**', (r) => {
    const p = new URL(r.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    if (p === 'me') return json(r, { user: { id: 'u', username: 'dana', display_name: 'Dana', source: 'ingress' }, channel: 'local', remote: null, bindings: [], permissions_installation: ['video.live', 'events.read'], permissions_anywhere: ['video.live', 'events.read'], has_access: true, permission_revision: 1, bootstrap_state: 'done' });
    if (p === 'cameras') {
      const cam = (i: number) => ({ id: `c${i}`, recorder_id: 'r1', channel: i, name: `מצלמה ${i}`, name_source: 'nvr', alias: null, enabled: true, sort_order: i, grid_col_span: 1, main_track: 1, sub_track: 2,
        status: 'offline', last_seen_at: null, can_view_live: true, recorder_enabled: true, floor_ids: [] });
      return json(r, { cameras: [cam(1), cam(2), cam(3)], recorder: null, recorders: [{ id: 'r1', name: 'מקליט' }], floors: [], can_sync: false, media: {} });
    }
    if (p === 'events') return down ? refuse(r) : json(r, { events: [], types: [], ingest: {}, next_cursor: null });
    if (p === 'settings') return json(r, { settings: { 'media.transport_default': 'auto', 'media.max_live_sessions': 16, 'media.wall_profile': 'sub', 'snapshots.max_age_s': 60 }, can_edit: false });
    if (p === 'me/prefs') return json(r, { prefs: {}, stored: [], updated_at: null });
    if (p === 'health/summary') return json(r, { status: 'ok', items: [], checked_at: '2026-12-10T00:00:00Z', version: 'test' });
    return json(r, { code: 'not_found', user_message: 'x', retryable: false, correlation_id: '', details: {} }, 404);
  });
  await page.goto('/?design=a#/live/wall');
  const side = page.locator('live-wall [data-wall-events]');
  await expect(side.locator(FAILED)).toBeVisible({ timeout: 30_000 });
  await expect(side.locator('[data-wall-events-empty]')).toHaveCount(0);
  down = false;
  await side.locator(FAILED).getByRole('button').click();
  await expect(side.locator('[data-wall-events-empty]')).toHaveText('אין אירועים ב־24 השעות האחרונות');
});

test('the delivery log of a partner: a failed read is not "none"', async ({ page }: { page: Page }) => {
  await installFrigate(page, newFrigateMock({ perms: [...ADMIN, 'partner.manage'] }));
  let down = true;
  await page.route('**/api/v1/partners/**', (r) => {
    const p = new URL(r.request().url()).pathname.replace(/^.*\/api\/v1\/partners\//, '');
    if (p === 'settings') return json(r, { api: true, webhooks: false, api_active: true, webhooks_active: false, go_live_permitted: true, values: { token_default_days: 90, token_max_days: 365 }, ranges: {}, scopes: [], restriction_kinds: [], event_types: [], allowed_ports: [443], remote: false });
    if (p === 'options') return json(r, { sites: [], buildings: [], floors: [], departments: [], templates: [] });
    if (p === 'deliveries' && down) return refuse(r);
    return json(r, { items: [] });
  });
  await gotoApp(page, '/?design=a#/system/setup');
  const card = page.locator('sw-app system-setup sw-partner-api-card');
  await card.locator('[data-partner-tab="log"]').click({ timeout: 20_000 });
  const log = card.locator('[data-partner-log]');
  await expect(log.locator(FAILED)).toBeVisible();
  await expect(log).not.toContainText('אין');
  down = false;
  await log.locator(FAILED).getByRole('button').click();
  await expect(log).toContainText('אין');
});

import { test, expect, type Page, type Route } from '@playwright/test';
import { installAccessMock, NOW, url } from './access-control-mocks';

// SUPPORT-WINDOW-2670: the installer's support window against a mocked backend (invented names; nothing is sent anywhere).
//   A. the manager's card under Settings > users > Arx users: open, the link shown once, the time left, the mark in the page corner, end now;
//   B. the installer's own page on the remote channel: instead of the application, no scrolling, the live picture only when allowed, closed;
//   C. the welcome link shows the user name and fills the sign-in page.
//   npx playwright test tests/evidence-support-window-2670.spec.ts --workers=1        (pictures: the test's output folder)

const iso = (s: number) => new Date(NOW.getTime() + s * 1000).toISOString();
const TOKEN = 'abcdefghijklmnopqrstuvwxyz0123456789_-ABC';
const ADMIN_PERMS = ['map.read', 'video.live', 'system.configure', 'rbac.assign', 'audit.read', 'identity.directory.read', 'identity.local.manage', 'access.read', 'access.admin.read'];
const SUMMARY = { sign_ins: 0, views: 0, checks: 0, diagnostics: 0, refused: 0, first_sign_in_at: null, last_seen_at: null, cameras: [] as unknown[] };
const windowOf = (o: Record<string, unknown> = {}) => ({
  id: 'w1', name: 'אלקטרו שרותים', username: 'installer-ab12', duration: '2h', live: false, diagnostics: false, opened_by: 'מנהלת המערכת', opened_at: iso(0), ends_at: iso(7200),
  remaining_s: 7140, signed_in: 0, ended_at: null, ended_by: null, ended_reason: null, summary: SUMMARY, ...o,
});
const PAST = windowOf({ id: 'w0', name: 'מתח גבוה בע"מ', username: 'installer-zz99', ended_at: iso(-86400), ended_by: null, ended_reason: 'time', remaining_s: 0,
  summary: { ...SUMMARY, sign_ins: 2, checks: 3, refused: 1, cameras: [{ id: 'c1', name: 'חניון', seconds: 60 }] } });

interface St {
  open: ReturnType<typeof windowOf> | null;
  recent: ReturnType<typeof windowOf>[];
  bodies: unknown[];
  ended: string[];
}

const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

async function manager(page: Page, st: St, o: { lang?: 'en'; signIn?: boolean } = {}) {
  await installAccessMock(page, { persona: 'admin' });
  if (o.lang) await page.addInitScript(() => localStorage.setItem('sw.ui.lang', 'en'));
  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    if (p === 'me') {
      return json(route, { user: { id: 'u-admin', username: 'admin', display_name: 'מנהלת המערכת', source: 'ingress' }, channel: 'local', remote: null, bindings: [],
        permissions_installation: ADMIN_PERMS, permissions_any: ADMIN_PERMS, has_access: true, permission_revision: 41, bootstrap_state: 'done',
        ...(st.open ? { support_window_open: { id: 'w1', name: st.open.name, ends_at: st.open.ends_at, remaining_s: st.open.remaining_s } } : {}) });
    }
    if (p === 'me/prefs') return json(route, { prefs: o.lang ? { 'ui.lang': 'en' } : {}, stored: [], updated_at: null });
    if (p === 'support-windows' && req.method() === 'GET') {
      return json(route, { sign_in_enabled: o.signIn !== false, remote_enabled: true, can_open: o.signIn !== false && !st.open, public_url: 'https://site.example', open: st.open, recent: st.recent });
    }
    if (p === 'support-windows' && req.method() === 'POST') {
      const body = req.postDataJSON() as Record<string, unknown>;
      st.bodies.push(body);
      st.open = windowOf(body);
      return json(route, { window: st.open, link: { path: `/arx/#/welcome?t=${TOKEN}`, url: `https://site.example/arx/#/welcome?t=${TOKEN}`, expires_at: iso(7200) } }, 201);
    }
    if (p === 'support-windows/w1/end') {
      st.ended.push(p);
      const w = { ...st.open!, ended_at: iso(60), ended_by: 'מנהלת המערכת', ended_reason: 'manager', remaining_s: 0 };
      st.open = null;
      st.recent = [w, ...st.recent];
      return json(route, w);
    }
    if (p === 'identity/local-users') return json(route, { enabled: o.signIn !== false, can_manage: true, can_switch: true, channel: 'local', users: [] });
    if (p === 'identity/users') return json(route, { users: [], directory: { paired: true, last_directory_at: iso(-60), users: 0 }, revision: 1, can_assign: true, remote_policy: 'flag' });
    if (p === 'access/roles') return json(route, { roles: [] });
    if (p === 'access/groups') return json(route, { groups: [], can_manage: true, delegated: false });
    if (p === 'sites') return json(route, { sites: [], can_create_site: true });
    if (p.startsWith('audit')) return json(route, { rows: [] });
    return route.fallback();
  });
  await page.clock.setFixedTime(NOW);
  await page.goto('about:blank');
  await page.goto(url('/system/access?tab=local'));
  await expect(page.locator(CARD)).toBeVisible({ timeout: 30_000 });
}

const CARD = 'support-window-card [data-support-window]';
const shot = (page: Page, name: string) => page.screenshot({ path: test.info().outputPath(`${name}.png`) });
/** A dialog's own body never scrolls in these sizes. */
const dialogFits = (page: Page, sel: string) => expect.poll(() => page.locator(sel).evaluate((d) => {
  const inner = [...(d.shadowRoot?.querySelectorAll<HTMLElement>('*') ?? [])].filter((e) => e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY));
  return inner.map((e) => e.className || e.tagName);
})).toEqual([]);

test('the manager opens a window, sends the link, sees the time left and ends it', async ({ page }) => {
  const st: St = { open: null, recent: [PAST], bodies: [], ended: [] };
  await manager(page, st);
  await expect(page.locator('[data-support-last]')).toContainText('2 כניסות');
  await expect(page.locator('[data-support-mark]')).toHaveCount(0);
  await shot(page, 'card-closed');

  await page.locator('[data-support-new]').click();
  const dialog = page.locator('[data-support-dialog]');
  await expect(dialog).toBeVisible();
  await dialogFits(page, '[data-support-dialog]');
  await page.locator('[data-support-create]').click();
  await expect(page.locator('[data-support-form-error]')).toBeVisible(); // a name is needed
  expect(st.bodies).toEqual([]);
  await page.locator('[data-support-name]').fill('אלקטרו שרותים');
  await page.locator('[data-support-live]').click();
  await shot(page, 'dialog-open');
  await page.locator('[data-support-create]').click();

  await expect(page.locator('[data-support-link-text]')).toHaveText(`https://site.example/arx/#/welcome?t=${TOKEN}&u=installer-ab12`);
  expect(st.bodies).toEqual([{ name: 'אלקטרו שרותים', duration: '2h', live: true, diagnostics: false }]);
  await dialogFits(page, '[data-support-link]');
  await shot(page, 'link-once');
  await page.locator('[data-support-link] sw-button').first().click();
  await expect(page.locator('[data-support-link]')).toHaveCount(0);

  await expect(page.locator('[data-support-left]')).toContainText('1:5');
  await expect(page.locator('[data-support-mark]')).toBeVisible();
  await shot(page, 'card-open');

  await page.locator('[data-support-end]').click();
  await shot(page, 'end-question');
  await page.locator('sw-confirm-dialog [data-confirm-ok]').click();
  await expect(page.locator('[data-support-closed]')).toBeVisible();
  expect(st.ended).toHaveLength(1);
  await expect(page.locator('[data-support-mark]')).toHaveCount(0);
  await page.locator('[data-support-history]').click();
  await expect(page.locator('[data-support-past]')).toHaveCount(2);
  await shot(page, 'history');
});

test('in English, and without the sign-in of the product there is nothing to open', async ({ page }) => {
  await manager(page, { open: windowOf({ live: true, diagnostics: true, signed_in: 1, summary: { ...SUMMARY, sign_ins: 1, checks: 1 } }), recent: [PAST], bodies: [], ended: [] }, { lang: 'en' });
  await expect(page.locator(CARD)).toContainText('Signed in now');
  await expect(page.locator(CARD)).not.toContainText('undefined');
  await shot(page, 'card-open-en');
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await manager(page, { open: null, recent: [], bodies: [], ended: [] }, { lang: 'en', signIn: false });
  await expect(page.locator(CARD)).toContainText('turn on Arx users first');
  await expect(page.locator('[data-support-new]')).toHaveCount(0);
});

// ---------------------------------------------------------------- B. the installer

const CHECKS = ['מסד הנתונים', 'אחסון', 'מקליט', 'שירות הווידאו', 'גשר', 'קליטת אירועים', 'תמונות', 'ייצוא', 'גיבויים', 'הוכחת הקלטה', 'הפעלות מחדש', 'תיקון עצמי'].map((label, i) => ({
  id: `k${i}`, label, status: i === 2 ? 'error' : i === 5 ? 'warn' : 'ok', level: 'info', detail: i === 2 ? 'המקליט לא ענה בדקות האחרונות. יש לבדוק את החיבור לרשת ואת המתח.' : 'תקין.',
}));
const RECORDER = { id: 'nvr-1', name: 'מקליט ראשי', status: 'ok', checked_at: iso(-30), vendor: 'hikvision', model: 'NVR-32', firmware: 'V4.1', api: { state: 'ok', text: 'עונה', latency_ms: 40 },
  disks: { state: 'ok', free_pct: 41, count: 2 }, recording: { state: 'ok', recording: 31, expected: 32 }, channels: { state: 'ok', connected: 31, total: 32, disconnected: ['חניון'] }, clock: { state: 'ok', drift_s: 2 } };
const CAMERAS = Array.from({ length: 32 }, (_, i) => ({ id: `c${i + 1}`, name: `מצלמה ${i + 1}`, channel: i + 1, recorder_id: 'nvr-1', recorder_name: 'מקליט ראשי', status: i === 4 ? 'offline' : 'online', enabled: i !== 7, last_seen_at: iso(-20) }));

interface Inst {
  session: { name: string; ends_at: string; remaining_s: number; live: boolean; diagnostics: boolean };
  closed: boolean;
  asked: string[];
  sockets: string[];
  signedIn: boolean;
}
const inst = (o: Partial<Inst['session']> = {}): Inst => ({ session: { name: 'אלקטרו שרותים', ends_at: iso(5400), remaining_s: 5400, live: false, diagnostics: false, ...o }, closed: false, asked: [], sockets: [], signedIn: true });

async function installer(page: Page, st: Inst, o: { lang?: 'en'; hash?: string } = {}) {
  if (o.lang) await page.addInitScript(() => localStorage.setItem('sw.ui.lang', 'en'));
  const base = new URL(test.info().project.use.baseURL ?? process.env.SW_BASE_URL ?? 'http://127.0.0.1:4173/');
  // the built client under the remote path, as the product serves it there
  await page.route('**/arx/**', async (route) => {
    const u = new URL(route.request().url());
    const res = await route.fetch({ url: `${base.origin}${u.pathname.replace(/^\/arx/, '')}${u.search}` });
    await route.fulfill({ response: res });
  });
  await page.route('**/arx/api/v1/**', async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    st.asked.push(`${req.method()} ${p}`);
    if (p === 'auth/remote-config') return json(route, { enabled: true, local_identity: true, local_password_min: 12, path: '/arx/' });
    if (p === 'auth/local/set-password') return json(route, { must_enrol: false });
    if (p === 'brand' || p.startsWith('brand')) return json(route, { code: 'not_found', user_message: '' }, 404);
    if (!st.signedIn) return json(route, { code: 'remote_login_required', user_message: 'נדרשת כניסה', retryable: false }, 401);
    if (st.closed) return json(route, { code: 'support_window_closed', user_message: 'חלון התמיכה נסגר.', retryable: false }, 403);
    if (p === 'me') {
      return json(route, { user: { id: 'l_01', username: 'installer-ab12', display_name: st.session.name, source: 'local' }, channel: 'remote', remote: { path: '/arx/', default_profile: 'sub', mse_fallback: true },
        local_identity: { gate: null, admin_permissions_blocked: false, must_change_password: false }, bindings: [], permissions_installation: [], permissions_any: [], has_access: false, permission_revision: 1, support_window: st.session });
    }
    if (p === 'support-window/session') return json(route, st.session);
    if (p.startsWith('support-window/technical')) return json(route, { status: 'error', level: 'error', version: '2.67.0', mode: 'full', uptime_s: 9000, checked_at: iso(-30), checks: CHECKS, recorders: [RECORDER], cameras: CAMERAS });
    if (p === 'support-window/finish') {
      st.closed = true;
      return json(route, { ended: true });
    }
    return json(route, { code: 'support_window_scope', user_message: 'הפעולה הזו אינה חלק מחלון התמיכה.', retryable: false }, 403);
  });
  await page.routeWebSocket(/\/arx\/api\/v1\//, (ws) => {
    st.sockets.push(new URL(ws.url()).pathname);
  });
  await page.clock.setFixedTime(NOW);
  await page.goto('about:blank');
  await page.goto(`/arx/${o.hash ?? ''}`);
}

const OWN = new Set(['GET auth/remote-config', 'GET me', 'GET support-window/session', 'GET support-window/technical', 'POST support-window/technical/check', 'POST support-window/finish']);

/** Nothing on the page scrolls, and no card is cut. */
async function noScroll(page: Page) {
  const bad = await page.locator('arx-support').evaluate((el) => {
    const r = el.shadowRoot!;
    const grid = r.querySelector<HTMLElement>('.grid')!;
    const box = grid.getBoundingClientRect();
    return {
      page: document.documentElement.scrollHeight > window.innerHeight || document.documentElement.scrollWidth > window.innerWidth,
      host: el.scrollHeight > el.clientHeight + 1,
      cut: [...grid.querySelectorAll('.item')].filter((c) => c.getBoundingClientRect().bottom > box.bottom + 1).length,
    };
  });
  expect(bad).toEqual({ page: false, host: false, cut: 0 });
}

test('the installer gets the support page and nothing else of the product', async ({ page }) => {
  const st = inst({ live: false });
  await installer(page, st);
  const p = page.locator('arx-support');
  await expect(p.locator('[data-support-grid] .item').first()).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('sw-app')).toHaveCount(0);
  await expect(p.locator('[data-support-left]')).toContainText('1:30');
  await expect(p.locator('[data-support-state]')).toContainText('2 דורשים בדיקה');
  await expect.poll(() => noScroll(page).then(() => true, () => false)).toBe(true);
  await noScroll(page);
  await shot(page, 'installer-system');

  await p.locator('[data-support-item="k2"]').click();
  await expect(p.locator('[data-support-detail]')).toContainText('המקליט לא ענה');
  await p.locator('[data-support-detail] sw-button').click();

  await p.locator('[data-support-tabs]').getByText('מצלמות').click();
  await expect(p.locator('[data-support-item="c1"]')).toBeVisible();
  await noScroll(page);
  const pages = await p.locator('sw-pager').evaluate((e) => (e as HTMLElement & { pages: number }).pages);
  expect(pages).toBeGreaterThan(1); // 32 cameras never fit: pages, not a scroll
  await shot(page, 'installer-cameras');
  await p.locator('[data-support-item="c1"]').click(); // no live picture was allowed: the card only opens its text
  await expect(p.locator('sw-live-player')).toHaveCount(0);
  await p.locator('[data-support-detail] sw-button').click();
  expect(st.sockets).toEqual([]);
  expect(st.asked.filter((a) => !OWN.has(a) && !a.includes('brand'))).toEqual([]); // the page itself never asks for something it may not see
});

test('the live picture when it was allowed, and the page says so when the window closes', async ({ page }) => {
  const st = inst({ live: true, diagnostics: true });
  await installer(page, st, { lang: 'en' });
  const p = page.locator('arx-support');
  await expect(p.locator('[data-support-file]')).toBeVisible({ timeout: 30_000 });
  await p.locator('[data-support-tabs]').getByText('Cameras').click();
  await p.locator('[data-support-item="c1"]').click();
  await expect(p.locator('sw-live-player')).toBeVisible();
  await expect.poll(() => st.sockets.length).toBeGreaterThan(0);
  expect(new Set(st.sockets)).toEqual(new Set(['/arx/api/v1/media/live/c1/ws']));
  await shot(page, 'installer-live-en');
  expect(st.asked.filter((a) => !OWN.has(a) && !a.includes('brand'))).toEqual([]);
  st.closed = true; // the manager ended it
  await p.locator('[data-support-watch] sw-button').click();
  await p.locator('[data-support-check]').click();
  await expect(p.locator('[data-support-ended]')).toBeVisible();
  await expect(p.locator('[data-support-grid]')).toHaveCount(0); // nothing of the system stays on the screen
  await shot(page, 'installer-closed-en');
});

test('the installer ends the window himself', async ({ page }) => {
  const st = inst();
  await installer(page, st);
  const p = page.locator('arx-support');
  await p.locator('[data-support-finish]').click();
  await page.locator('sw-confirm-dialog [data-confirm-ok]').click();
  await expect(p.locator('[data-support-ended]')).toBeVisible();
  expect(st.asked).toContain('POST support-window/finish');
});

test('the link shows the user name and fills the sign-in page', async ({ page }) => {
  const st = inst();
  st.signedIn = false;
  await installer(page, st, { hash: `#/welcome?t=${TOKEN}&u=installer-ab12` });
  await expect(page.locator('[data-arx-welcome-user]')).toContainText('installer-ab12', { timeout: 30_000 });
  expect(page.url()).not.toContain(TOKEN);
  await shot(page, 'welcome');
  await page.locator('arx-welcome #pw').fill('seven green boats 91');
  await page.locator('arx-welcome #again').fill('seven green boats 91');
  await page.locator('[data-arx-welcome-save]').click();
  await expect(page.locator('arx-login #username')).toHaveValue('installer-ab12');
});

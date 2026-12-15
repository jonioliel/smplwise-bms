import { test, expect, type Page, type Route } from '@playwright/test';
import { installAccessMock, NOW, url } from './access-control-mocks';
import type { SupportWindow } from '../src/api/support-window';

// SUPPORT-WINDOW-2670: the mocked backend of the support-window specs (evidence-support-window-2670, pixel-support-window-2670). Invented
// names only; nothing is sent anywhere. `manager` = the users screen of a system administrator; `installer` = the remote channel of the
// installer of a window (the built client served under /arx/, every API answer from here, a refusal for anything outside the window).
export const iso = (s: number) => new Date(NOW.getTime() + s * 1000).toISOString();
export const TOKEN = 'abcdefghijklmnopqrstuvwxyz0123456789_-ABC';
const ADMIN_PERMS = ['map.read', 'video.live', 'system.configure', 'rbac.assign', 'audit.read', 'identity.directory.read', 'identity.local.manage', 'access.read', 'access.admin.read'];
export const SUMMARY: SupportWindow['summary'] = { sign_ins: 0, views: 0, checks: 0, diagnostics: 0, refused: 0, first_sign_in_at: null, last_seen_at: null, cameras: [] };
export const windowOf = (o: Partial<SupportWindow> = {}): SupportWindow => ({
  id: 'w1', name: 'אלקטרו שרותים', username: 'installer-ab12', duration: '2h', live: false, diagnostics: false, opened_by: 'מנהלת המערכת', opened_at: iso(0), ends_at: iso(7200),
  remaining_s: 7140, signed_in: 0, ended_at: null, ended_by: null, ended_reason: null, summary: SUMMARY, ...o,
});
export const PAST = windowOf({ id: 'w0', name: 'מתח גבוה בע"מ', username: 'installer-zz99', ended_at: iso(-86400), ended_by: null, ended_reason: 'time', remaining_s: 0,
  summary: { ...SUMMARY, sign_ins: 2, checks: 3, refused: 1, cameras: [{ id: 'c1', name: 'חניון', seconds: 60 }] } });

export interface St {
  open: SupportWindow | null;
  recent: SupportWindow[];
  bodies: unknown[];
  ended: string[];
}

export const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

export async function manager(page: Page, st: St, o: { lang?: 'en'; signIn?: boolean } = {}) {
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
      st.open = windowOf(body as Partial<SupportWindow>);
      return json(route, { window: st.open, link: { path: `/arx/#/welcome?t=${TOKEN}`, url: `https://site.example/arx/#/welcome?t=${TOKEN}`, expires_at: iso(7200) } }, 201);
    }
    if (p === 'support-windows/w1/end') {
      st.ended.push(p);
      const w: SupportWindow = { ...st.open!, ended_at: iso(60), ended_by: 'מנהלת המערכת', ended_reason: 'manager', remaining_s: 0 };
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

export const CARD = 'support-window-card [data-support-window]';

export const CHECKS = ['מסד הנתונים', 'אחסון', 'מקליט', 'שירות הווידאו', 'גשר', 'קליטת אירועים', 'תמונות', 'ייצוא', 'גיבויים', 'הוכחת הקלטה', 'הפעלות מחדש', 'תיקון עצמי'].map((label, i) => ({
  id: `k${i}`, label, status: i === 2 ? 'error' : i === 5 ? 'warn' : 'ok', level: 'info', detail: i === 2 ? 'המקליט לא ענה בדקות האחרונות. יש לבדוק את החיבור לרשת ואת המתח.' : 'תקין.',
}));
export const RECORDER = { id: 'nvr-1', name: 'מקליט ראשי', status: 'ok', checked_at: iso(-30), vendor: 'hikvision', model: 'NVR-32', firmware: 'V4.1', api: { state: 'ok', text: 'עונה', latency_ms: 40 },
  disks: { state: 'ok', free_pct: 41, count: 2 }, recording: { state: 'ok', recording: 31, expected: 32 }, channels: { state: 'ok', connected: 31, total: 32, disconnected: ['חניון'] }, clock: { state: 'ok', drift_s: 2 } };
export const CAMERAS = Array.from({ length: 32 }, (_, i) => ({ id: `c${i + 1}`, name: `מצלמה ${i + 1}`, channel: i + 1, recorder_id: 'nvr-1', recorder_name: 'מקליט ראשי', status: i === 4 ? 'offline' : 'online', enabled: i !== 7, last_seen_at: iso(-20) }));

export interface Inst {
  session: { name: string; ends_at: string; remaining_s: number; live: boolean; diagnostics: boolean };
  closed: boolean;
  asked: string[];
  sockets: string[];
  signedIn: boolean;
}
export const inst = (o: Partial<Inst['session']> = {}): Inst => ({ session: { name: 'אלקטרו שרותים', ends_at: iso(5400), remaining_s: 5400, live: false, diagnostics: false, ...o }, closed: false, asked: [], sockets: [], signedIn: true });

export async function installer(page: Page, st: Inst, o: { lang?: 'en'; hash?: string } = {}) {
  if (o.lang) await page.addInitScript(() => localStorage.setItem('sw.ui.lang', 'en'));
  const base = new URL(test.info().project.use.baseURL ?? process.env.SW_BASE_URL ?? 'http://127.0.0.1:4173/');
  // the built client under the remote path, as the product serves it there
  await page.route('**/arx/**', async (route) => {
    const u = new URL(route.request().url());
    try {
      const res = await route.fetch({ url: `${base.origin}${u.pathname.replace(/^\/arx/, '')}${u.search}` });
      await route.fulfill({ response: res });
    } catch (err) {
      if (!page.isClosed()) throw err; // a file still on its way when the test ended and closed the page
    }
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
    // the live player's own read (the server allows it only with the live picture, like the socket)
    if (p === 'health/video' && st.session.live) {
      return json(route, { state: 'reachable', configured: true, since: null, down_for_s: null, last_ok_at: iso(-10), last_error_at: null, last_error: null, failures: 0, retry_in_s: null });
    }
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

export const OWN = new Set(['GET auth/remote-config', 'GET me', 'GET support-window/session', 'GET support-window/technical', 'POST support-window/technical/check', 'POST support-window/finish']);

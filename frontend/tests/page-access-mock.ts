import type { Page, Route, WebSocketRoute } from '@playwright/test';
import type { PageAccessBody, PageAccessDocument } from '../src/api/page-access';
import type { PageLimits } from '../src/shell/page-gate';
import { ADMIN, markOf, sampleDocs, word, type Lang } from './page-access-fixtures';
import { knowsEnglish } from './helpers/page-lang';
import { permissionLabels } from './helpers/permission-labels';

/**
 * PAGE-ACCESS-2770: a backend made up for the browser specs. `/access/page-access` behaves as the contract says (revision, 409, the
 * step from "save" to "add a permission"); `/me` carries the permissions and the page choice of the signed-in person, and `push()` says
 * on `/me/ws` that they changed. Every name is invented. Whatever is not listed answers 404 and is logged: a spec can see what was asked.
 */
export interface Person {
  id?: string;
  name?: string;
  permissions: readonly string[];
  /** The permissions held over the whole installation (default: the same). */
  whole?: readonly string[];
  page_access?: PageLimits | null;
  home_only?: boolean;
}
export interface ServerError {
  status: number;
  code: string;
  user_message: string;
  details?: Record<string, unknown>;
}
export interface PageAccessMock {
  /** `METHOD path`, in order. */
  log: string[];
  docs: Record<string, PageAccessDocument>;
  puts: PageAccessBody[];
  added: string[][];
  person: Person;
  /** The next call that starts so (`PUT access/page-access`) answers this instead, once. */
  failNext: Record<string, ServerError>;
  /** Another administrator saves while the screen is open. */
  elsewhere(key: string, change: (d: PageAccessDocument) => void): void;
  /** The person's access changed: `/me` answers the new one and the shell is told. */
  change(next: Partial<Person>): void;
}

const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const AT = '2026-12-22T08:30:00Z';

const user = (id: string, name: string, role: string, roleName: string, place: string, self = false) => ({
  id, name, username: id, is_admin: false, active: true, source: 'both', sync_status: 'verified', synced_at: AT, first_seen_at: AT, last_seen_at: AT, groups: [], is_self: self,
  remote_access: false, remote_access_basis: null, remote_admin_default: false, remote_last_sign_in: null, remote_sessions: 0,
  bindings: [{ id: `b-${id}`, subject_kind: 'user', subject_id: id, subject_name: name, role_id: role, role_name: roleName, scope_type: 'installation', scope_id: '*', scope_name: place, effect: 'allow', permission_revision: 1, assigned_by: 'uri', created_at: AT, expires_at: null, via_group: null }],
});

export const VIEWS = (lang: Lang = 'he') =>
  ['v_lobby', 'v_parking', 'v_night'].map((id, i) => ({
    id, name: word(id, lang), cameras: [`cam-${i + 1}`, `cam-${i + 3}`], camera_names: [], hidden_cameras: 0, cols: 2, rows: 1, shared: true, kiosk: true, owner_user_id: 'uri', owner_username: 'uri', created_at: AT, updated_at: AT,
  }));

export async function installPageAccessMock(page: Page, opts: { person?: Person; lang?: Lang; settings?: Record<string, unknown>; extra?: Record<string, unknown>; modules?: Record<string, unknown> } = {}): Promise<PageAccessMock> {
  const lang = opts.lang ?? 'he';
  if (lang === 'en') await knowsEnglish(page);
  const docs = sampleDocs(lang);
  const sockets: WebSocketRoute[] = [];
  const st: PageAccessMock = {
    log: [], docs, puts: [], added: [], failNext: {},
    person: opts.person ?? { id: 'uri', name: word('uri', lang), permissions: ADMIN },
    elsewhere(key, change) {
      const d = docs[key] as PageAccessDocument;
      change(d);
      d.own = true;
      d.revision = revision += 3;
      d.updated_by = word('noa', lang);
    },
    change(next) {
      st.person = { ...st.person, ...next };
      for (const ws of sockets) ws.send(JSON.stringify({ type: 'permissions_changed', payload: {} }));
    },
  };
  const all = Object.values(docs);
  let revision = 200; // one number for the installation: a save takes the next one, and it never comes back
  const users = all.filter((d) => d.subject.kind === 'user').map((d) => user(d.subject.id, d.subject.name, d.subject.roles[0]?.id ?? '', d.subject.roles[0]?.name ?? '', d.subject.roles[0]?.scope_name ?? '', d.subject.id === 'uri'));
  const roles = [...all.filter((d) => d.subject.kind === 'role').map((d) => ({ id: d.subject.id, name: d.subject.name, permissions: d.permissions_any, custom: d.subject.id === 'night', system_role: false })), { id: 'system_admin', name: word('system_admin', lang), permissions: ADMIN, custom: false, system_role: true }];

  function pageAccess(route: Route, method: string, rest: string): Promise<void> {
    if (!rest) return json(route, { subjects: all.filter((d) => d.own).map(markOf), revision: 12 });
    const [kind, id, tail] = rest.split('/');
    const d = docs[`${kind}/${id}`];
    if (!d) return json(route, { code: 'not_found', user_message: 'לא נמצא', details: {} }, 404);
    if (method === 'GET') return json(route, d);
    if (method === 'DELETE') {
      Object.assign(d, { own: false, access: { mode: 'perm', open: [], closed: [], home: '', views: [] }, recorders: { mode: 'all', all: { live: true, rec: true, exp: true }, each: {} }, new_pages: [], new_recorders: [], revision: 0 });
      return json(route, d);
    }
    const body = route.request().postDataJSON() as PageAccessBody & { pages?: string[] };
    if (tail === 'permissions') {
      const pages = body.pages ?? [];
      if (!d.own || d.access.mode !== 'only' || pages.some((p) => !d.access.open.includes(p))) return json(route, { code: 'page_not_open', user_message: 'הדף לא נבחר', details: {} }, 409);
      st.added.push(pages);
      const more = [...(pages.some((p) => p.includes('events')) ? ['events.read'] : []), ...(pages.some((p) => p.includes('playback')) ? ['video.playback'] : [])];
      d.permissions_any = [...new Set([...d.permissions_any, ...more])];
      return json(route, { added: more, document: d });
    }
    if (body.revision !== d.revision) return json(route, { code: 'stale_revision', user_message: 'הגישה שונתה בינתיים', details: {} }, 409);
    st.puts.push(copy(body));
    Object.assign(d, { own: true, access: body.access, recorders: body.recorders, new_pages: [], new_recorders: [], revision: (revision += 3), updated_by: word('uri', lang), updated_at: AT });
    return json(route, d);
  }

  await page.routeWebSocket(/\/api\/v1\/.*ws$/, (ws) => {
    if (/\/me\/ws$/.test(ws.url())) sockets.push(ws);
  });
  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const p = decodeURIComponent(new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, ''));
    const line = `${req.method()} ${p}`;
    st.log.push(line);
    const failing = Object.keys(st.failNext).find((k) => line.startsWith(k));
    if (failing) {
      const e = st.failNext[failing] as ServerError;
      delete st.failNext[failing];
      return json(route, { code: e.code, user_message: e.user_message, retryable: false, correlation_id: '', details: e.details ?? {} }, e.status);
    }
    if (opts.extra && p in opts.extra) return json(route, opts.extra[p]);
    if (p === 'me') {
      const u = st.person;
      return json(route, {
        user: { id: u.id ?? 'dana', username: u.id ?? 'dana', display_name: u.name ?? word('dana', lang), source: 'ingress' }, channel: 'local', remote: null, active: true,
        bindings: [{ id: 'b1', role_id: 'viewer', role_name: word('viewer', lang), scope_type: 'installation', scope_id: '*', scope_name: word('all', lang), effect: 'allow' }],
        permissions_installation: u.whole ?? u.permissions, permissions_any: u.permissions, has_access: true, permission_revision: 1, permissions_fingerprint: 'fp', bootstrap_state: 'done', mode: 'full',
        capabilities: {
          nvr: true, go2rtc: true, ha: true, live_video: true, playback: true, events_recorder: true, events_ha: true, ha_cameras_still: true, ha_cameras_live: true, cameras_available: true, supported: true,
          unsupported_reason: null, recorders: [{ id: 'main', vendor: 'hikvision', live: true, playback: true, events: true, write_encodings: true }],
        },
        interface: u.home_only ? { effective: 'home', home_only: true, may_switch: false } : null, page_access: u.page_access ?? null,
        modules: { notices: true, notices_name: '', tickets: false, incidents: false, shift: false, calendars: false, ...opts.modules },
      });
    }
    if (p === 'me/prefs') return json(route, { prefs: lang === 'en' ? { 'ui.lang': 'en' } : {}, stored: lang === 'en' ? ['ui.lang'] : [] });
    if (p === 'settings') return json(route, { settings: { 'ui.design': 'a', ...opts.settings }, can_edit: true });
    if (p === 'health/summary') return json(route, { status: 'ok', items: [], checked_at: AT, version: 'test' });
    if (p.startsWith('notifications')) return json(route, { unread: 0, open_critical: 0, items: [] });
    if (p === 'alarm/panels' || p === 'alarm/config') return json(route, { panels: [] });
    if (p === 'devices/tree') return json(route, { floors: [], areas: [], unplaced: [], counts: {} });
    if (p === 'views') return json(route, { views: VIEWS(lang), can_share: false });
    if (p.startsWith('views/') && req.method() === 'PUT') {
      const v = { ...VIEWS(lang).find((x) => x.id === p.slice('views/'.length)), ...(req.postDataJSON() as object) };
      return json(route, v);
    }
    if (p === 'cameras') return json(route, { cameras: [] });
    if (p === 'identity/users') return json(route, { users, directory: { paired: true, last_directory_at: AT, users: users.length }, revision: 12, can_assign: true, delegated: false, assign_scopes: [], assignable_roles: [], remote_policy: 'flag' });
    if (p === 'access/roles') return json(route, { roles: roles.map((r) => ({ ...r, sensitive_included: [], sensitive_missing: [] })), labels: permissionLabels(lang), sensitive: [], system_permissions: [], delegable_roles: [], can_manage_roles: true, delegated: false });
    if (p === 'access/groups') return json(route, { groups: [], can_manage: true, delegated: false });
    if (p === 'sites') return json(route, { sites: [], can_create_site: false });
    if (p === 'access/page-access/settings') {
      const body = req.postDataJSON() as { alarm_pages: 'everywhere' | 'pages' };
      for (const d of Object.values(docs)) d.alarm_pages = body.alarm_pages;
      return json(route, body);
    }
    if (p === 'access/page-access' || p.startsWith('access/page-access/')) return pageAccess(route, req.method(), p.slice('access/page-access/'.length));
    return json(route, { code: 'not_found', user_message: 'לא נמצא', retryable: false, correlation_id: '', details: {} }, 404);
  });
  return st;
}

/** The address of a screen in the look asked for (the language is the person's own choice: `me/prefs`). */
export const at = (hash: string, scheme: 'light' | 'dark' = 'light'): string => `/?design=a&skin=classic&scheme=${scheme}#${hash}`;

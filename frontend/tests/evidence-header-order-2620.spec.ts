import { test, expect, type Page } from '@playwright/test';
import { installAccessMock } from './access-control-mocks';
import { installBubbleMock } from './bubble-mocks';
import { installTicketsMock } from './tickets-mocks';
import { DD_GAP, DD_PLACE_DECLINED, DD_PLACE_DECLINED_SCREENS } from '../src/shell/dd-place-fit';

// HEADER-ORDER-2620 (owner 10.12, every screen): on a wide screen the page title sits at the start edge (RTL: the far right), the shell's
// navigation dropdown chips ("כל המצלמות", "לייב") come DIRECTLY after it with a small gap, and the page's controls row starts flush at the
// start edge when it wraps. The logos and the status dot stay at the far end. LTR mirrors it. The default placement (`ui.dd_place`) is 3,
// "right after the title"; the settings are not given a placement here - this is the default an installation without a stored value gets.
// When the title's row has no room after the title, the chips take the row under the title at its start edge (data-dd-row="under"),
// never the far end or the middle; only then the own row (data-dd-fallback="collision"). The areas that decline 3 (settings,
// infrastructure: DD_PLACE_DECLINED) keep their own row (data-dd-fallback="declared").
// For every screen at 1920 / 1440 / 1100, RTL and LTR, measured from the DOM:
//   - placement 3 on the title's row: the chips' start edge is a gap (DD_GAP, +-4 px) after the title's end edge (or after an icon key
//     attached to the title); on the row under it: below the title, their start edge at the title block's start edge;
//   - the chips overlap nothing (the title, any control of the top rows, the floating corner) and stay inside the viewport;
//   - the page does not scroll (the document, either axis) and nothing sticks out sideways;
//   - a wrapped / stacked controls row of the page (<sw-page>) starts at the page's start edge.
// Needs the Vite DEV server (the mocks are page.route; the media mock is inline):
//   $env:SW_API_PORT='59999'; npx vite --host 127.0.0.1 --port 5262
//   $env:SW_BASE_URL='http://127.0.0.1:5262/'; npx playwright test tests/evidence-header-order-2620.spec.ts --project=desktop --workers=2
// HDR_SHOTS=<dir> saves a screenshot of every case (the evidence pictures).

const WIDTHS = [1920, 1440, 1100] as const;
const DIRS = ['rtl', 'ltr'] as const;
type Dir = (typeof DIRS)[number];
const SHOTS = process.env.HDR_SHOTS ?? '';
const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
const PERMS = ['video.live', 'video.playback', 'map.read', 'entity.state.read', 'entity.control', 'devices.read', 'system.configure', 'presence.view', 'alarm.view', 'events.read'];

interface Screen {
  id: string;
  hash: string;
  /** the shell area (DD_PLACE_DECLINED is keyed by it) */
  area: string;
  /** a mocked backend that draws the screen with its dropdown chips; generic = the session + settings, every other call 404 */
  install?: (page: Page) => Promise<unknown>;
  /** no dropdown chips on this screen (one page in its area): only the scroll / overlap rules apply */
  noChips?: boolean;
}

const SCREENS: readonly Screen[] = [
  { id: 'home', hash: '/devices/building', area: 'devices', install: (page) => installBubbleMock(page) },
  { id: 'wall', hash: '/live/wall', area: 'security', install: (page) => installMedia(page) },
  { id: 'camera', hash: '/live/cameras/c1', area: 'security', install: (page) => installMedia(page) },
  { id: 'map', hash: '/explore/sites', area: 'explore' },
  // infrastructure declines 3 (own row, DD_PLACE_DECLINED); with no meters mocked its page chip is not drawn - tests/evidence-infra-tabs.spec.ts
  // covers its chips with data
  { id: 'temperature', hash: '/infra/temperature', area: 'infra', noChips: true },
  { id: 'elevators', hash: '/infra/elevators', area: 'infra', noChips: true },
  { id: 'electricity', hash: '/infra/electricity/meters', area: 'infra', noChips: true },
  { id: 'schedules', hash: '/devices/schedules', area: 'devices' },
  { id: 'automations', hash: '/devices/automations', area: 'devices' },
  // the notice board is one page of its own: no dropdown chips over it
  { id: 'notices', hash: '/devices/notices', area: 'devices', noChips: true },
  { id: 'tickets', hash: '/tickets/mine', area: 'tickets', install: (page) => installTicketsMock(page, { persona: 'admin' }) },
  { id: 'wiskey', hash: '/wiskey/overview', area: 'wiskey', install: (page) => installAccessMock(page) },
  { id: 'settings', hash: '/system/diagnostics', area: 'system' },
];

/** The session and the settings, every other call 404 (the screen draws its title and its error / empty state). */
async function installGeneric(page: Page) {
  await page.route('**/api/v1/**', async (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === 'me') {
      return json({
        channel: 'local', remote: null, user: { id: 'u-admin', username: 'admin', display_name: 'מנהל', source: 'ingress' }, active: true,
        bindings: [{ id: 'b1', role_id: 'system_admin', role_name: 'מנהל', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' }],
        permissions_installation: PERMS, permissions_any: PERMS, has_access: true, permission_revision: 1, permissions_fingerprint: 'fp', permissions_changed: false, bootstrap_state: 'done', mode: 'full',
      });
    }
    if (p === 'me/prefs') return json({ prefs: {}, stored: [], updated_at: null });
    if (p === 'settings') return json({ settings: { 'ui.design': 'a' }, can_edit: true });
    if (p === 'health/summary') return json({ status: 'ok', items: [], checked_at: '2026-12-10T00:00:00Z', version: 'test' });
    return json({ code: 'not_found', user_message: 'x', retryable: false, correlation_id: '', details: {} }, 404);
  });
}

/** Twelve offline cameras on two recorders (the wall and the single camera; no stream is opened). */
async function installMedia(page: Page) {
  await installGeneric(page);
  await page.route('**/api/v1/cameras**', async (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    if (/^cameras\/[^/]+\/snapshot\.jpg$/.test(p)) return route.fulfill({ status: 200, contentType: 'image/jpeg', body: GIF });
    if (p !== 'cameras') return route.fallback();
    const cameras = Array.from({ length: 12 }, (_, i) => ({
      id: `c${i + 1}`, recorder_id: `r${(i % 2) + 1}`, channel: i + 1, name: `Camera ${i + 1}`, name_source: 'nvr', alias: null, enabled: true, sort_order: i, grid_col_span: 1,
      main_track: 1, sub_track: 2, status: 'offline', last_seen_at: null, can_view_live: true, recorder_enabled: true,
    }));
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ cameras, recorder: null, recorders: [{ id: 'r1', name: 'A' }, { id: 'r2', name: 'B' }], can_sync: false, media: {} }) });
  });
}

/** The dropdown mode (and capsule chips) merged into whatever the screen's mock answers; the placement is NOT set (the default applies);
 * LTR: the English interface. */
async function stageSettings(page: Page, dir: Dir) {
  await page.addInitScript((en) => {
    const orig = window.fetch.bind(window);
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const res = await orig(input, init);
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
      if (method !== 'GET' || !res.ok) return res;
      const path = new URL(url, location.href).pathname;
      if (path.endsWith('/api/v1/settings')) {
        const body = (await res.clone().json()) as { settings?: Record<string, unknown> };
        const settings: Record<string, unknown> = { ...(body.settings ?? {}), 'ui.tabs_mode': 'dropdown', 'ui.dd_style': 'capsule' };
        delete settings['ui.dd_place'];
        return new Response(JSON.stringify({ ...body, settings }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      if (path.endsWith('/api/v1/me/prefs') && en) {
        const body = (await res.clone().json()) as { prefs?: Record<string, unknown>; stored?: string[] };
        return new Response(JSON.stringify({ ...body, prefs: { ...(body.prefs ?? {}), 'ui.lang': 'en' }, stored: [...(body.stored ?? []), 'ui.lang'] }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      return res;
    };
    try {
      localStorage.removeItem('sw.dd.place');
      localStorage.removeItem('sw.tabs.mode');
      if (en) localStorage.setItem('sw.ui.lang', 'en');
      else localStorage.removeItem('sw.ui.lang');
    } catch {
      /* storage unavailable */
    }
  }, dir === 'ltr');
}

interface R {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
interface Facts {
  place: string | null;
  fallback: string | null;
  row: string | null;
  dir: string;
  chips: R[];
  title: R | null;
  block: R | null;
  corner: R | null;
  others: { what: string; r: R }[];
  actions: { header: R; first: R; wrapped: boolean } | null;
  vw: number;
  vh: number;
  scrollX: boolean;
  scrollY: boolean;
}

const facts = (page: Page): Promise<Facts> =>
  page.locator('sw-app').evaluate((app) => {
    const rect = (r: DOMRect) => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom });
    const root = app.shadowRoot!;
    const chips = [...root.querySelectorAll<HTMLElement>('.subnav[data-tabstyle="dropdown"] > sw-tabs, .tabpair:not(.single) > sw-tabs, .tabpair:not(.single) > sw-dropdown, .tabpair:not(.single) > a.alarmpin')]
      .map((e) => e.getBoundingClientRect())
      .filter((r) => r.width > 0 && r.height > 0)
      .map(rect);
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return false;
      const cs = getComputedStyle(el);
      return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05;
    };
    const textRect = (el: Element) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const t = range.getBoundingClientRect();
      return t.width > 0 ? rect(t) : null;
    };
    const SEL = 'h1,h2,h3,button,a[href],input,select,textarea,sw-dropdown,sw-tabs,[role="tab"],[role="combobox"],[role="button"],[role="search"]';
    let h1: HTMLElement | null = null;
    const others: { what: string; r: ReturnType<typeof rect> }[] = [];
    const walk = (r: ParentNode, depth: number) => {
      for (const el of r.querySelectorAll<HTMLElement>('*')) {
        if (!h1 && el.localName === 'h1' && visible(el)) h1 = el;
        if (el.matches(SEL) && visible(el)) {
          const box = /^h[1-3]$/.test(el.localName) ? textRect(el) : rect(el.getBoundingClientRect());
          if (box) others.push({ what: el.localName + (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).join('.') : ''), r: box });
        }
        if (el.shadowRoot && depth < 12) walk(el.shadowRoot, depth + 1);
      }
    };
    walk(root.querySelector('.screen') ?? root, 0);
    const vw = window.innerWidth;
    const band = chips.length ? Math.max(...chips.map((c) => c.bottom)) + 8 : 0;
    const title = h1 ? textRect(h1) : null;
    const head = (h1 as HTMLElement | null)?.closest('.head') ?? null;
    const block = head ? textRect(head) : null;
    // the title's own <sw-page>: its header and its first visible action
    let actions: Facts['actions'] = null;
    const page = (h1 as HTMLElement | null)?.getRootNode();
    if (page instanceof ShadowRoot && page.host.localName === 'sw-page') {
      const header = page.querySelector('header');
      const slot = page.querySelector<HTMLSlotElement>('slot[name="actions"]');
      const first = slot?.assignedElements().find((el) => visible(el));
      if (header && first && head) {
        const hr = header.getBoundingClientRect();
        const cs = getComputedStyle(header);
        const inner = { left: hr.left + parseFloat(cs.paddingLeft), right: hr.right - parseFloat(cs.paddingRight), top: hr.top, bottom: hr.bottom };
        actions = { header: inner, first: rect(first.getBoundingClientRect()), wrapped: first.getBoundingClientRect().top >= head.getBoundingClientRect().bottom - 1 };
      }
    }
    const corner = root.querySelector<HTMLElement>('.float');
    const de = document.documentElement;
    return {
      place: app.getAttribute('data-dd-place'),
      fallback: app.getAttribute('data-dd-fallback'),
      row: app.getAttribute('data-dd-row'),
      dir: getComputedStyle(de).direction,
      chips,
      title,
      block,
      corner: corner && visible(corner) ? rect(corner.getBoundingClientRect()) : null,
      others: others.filter((o) => o.r.top < band && o.r.bottom > 0 && o.r.right - o.r.left < vw * 0.5),
      actions,
      vw,
      vh: window.innerHeight,
      scrollX: de.scrollWidth > vw + 1,
      scrollY: de.scrollHeight > window.innerHeight + 1,
    };
  });

const overlap = (a: R, b: R) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
const fmt = (r: R) => `[x ${Math.round(r.left)}..${Math.round(r.right)}, y ${Math.round(r.top)}..${Math.round(r.bottom)}]`;

async function open(page: Page, s: Screen, width: number, dir: Dir) {
  await (s.install ?? installGeneric)(page);
  await stageSettings(page, dir);
  await page.setViewportSize({ width, height: 1000 });
  await page.goto(`/?design=a#${s.hash}`);
  await page.waitForSelector('sw-app[data-shell-ready]', { timeout: 60_000 });
  await page.evaluate(() => document.fonts.ready);
  if (!s.noChips) await expect.poll(async () => (await facts(page)).chips.length, { message: `${s.id}: dropdown chips`, timeout: 15_000 }).toBeGreaterThan(0);
  // the header fit measures every frame for ~1.5 s, then settles (data-dd-fit; a fallback by collision takes DD_COLLIDE_MS / DD_TITLE_WAIT_MS)
  if (!s.noChips) await expect(page.locator('sw-app')).toHaveAttribute('data-dd-fit', '', { timeout: 15_000 });
  let last = '';
  await expect
    .poll(async () => {
      const f = await facts(page);
      const now = JSON.stringify([f.place, f.row, f.chips, f.title]);
      const same = now === last;
      last = now;
      return same;
    }, { timeout: 15_000, intervals: [500, 500, 700, 1000, 1200] })
    .toBe(true);
}

function assertScreen(f: Facts, s: Screen, width: number, dir: Dir) {
  const rtl = dir === 'rtl';
  expect(f.dir, 'the interface direction').toBe(dir);
  expect(f.scrollX, `${s.id}: nothing sticks out sideways`).toBe(false);
  expect(f.scrollY, `${s.id}: the page does not scroll`).toBe(false);
  if (f.title && f.corner) expect(overlap(f.title, f.corner), `title ${fmt(f.title)} under the floating corner ${fmt(f.corner)}`).toBe(false);
  // the controls' row of the page, when it wraps under the title, starts flush at the start edge
  if (f.actions?.wrapped) {
    const start = rtl ? f.actions.header.right - f.actions.first.right : f.actions.first.left - f.actions.header.left;
    expect(Math.abs(start), `${s.id}: the wrapped controls' row ${fmt(f.actions.first)} starts at the start edge of ${fmt(f.actions.header)}`).toBeLessThanOrEqual(4);
  }
  const path = s.hash.split('?')[0];
  const declined = !!DD_PLACE_DECLINED[s.area]?.includes('3') || !!DD_PLACE_DECLINED_SCREENS[path]?.includes('3');
  if (declined) {
    expect(f.place, `${s.id}: the area declines 3 - its own row`).toBe('1');
    expect(f.fallback).toBe('declared');
  }
  if (s.noChips) return;
  for (const c of f.chips) {
    expect(c.left >= -0.5 && c.right <= f.vw + 0.5 && c.top >= -0.5 && c.bottom <= f.vh + 0.5, `${s.id}: chip ${fmt(c)} inside the viewport`).toBe(true);
    if (f.title) expect(overlap(c, f.title), `${s.id}: chip ${fmt(c)} over the title ${fmt(f.title)}`).toBe(false);
    if (f.corner) expect(overlap(c, f.corner), `${s.id}: chip ${fmt(c)} over the floating corner ${fmt(f.corner)}`).toBe(false);
    for (const o of f.others) expect(overlap(c, o.r), `${s.id}: chip ${fmt(c)} over ${o.what} ${fmt(o.r)}`).toBe(false);
  }
  if (declined) {
    // the own row: above the title
    if (f.title) expect(Math.max(...f.chips.map((c) => c.bottom)) <= f.title.top + 0.5, `${s.id}: the own row above the title ${fmt(f.title)}`).toBe(true);
    return;
  }
  expect(f.fallback, `${s.id}: no fallback - the default placement 3 holds`).toBeNull();
  expect(f.place, `${s.id}: the default placement`).toBe('3');
  expect(f.title, `${s.id}: the page title`).not.toBeNull();
  const t = f.title!;
  const start = (r: R) => (rtl ? r.right : r.left);
  const end = (r: R) => (rtl ? r.left : r.right);
  const top = Math.min(...f.chips.map((c) => c.top));
  const bottom = Math.max(...f.chips.map((c) => c.bottom));
  // the chips' start edge: the right-most chip edge in RTL, the left-most in LTR
  const chipStart = rtl ? Math.max(...f.chips.map((c) => c.right)) : Math.min(...f.chips.map((c) => c.left));
  const span = `the chips [x ${Math.round(Math.min(...f.chips.map((c) => c.left)))}..${Math.round(Math.max(...f.chips.map((c) => c.right)))}, y ${Math.round(top)}..${Math.round(bottom)}]`;
  if (f.row === 'under') {
    expect(top >= t.bottom - 0.5, `${s.id}: ${span} on the row under the title ${fmt(t)}`).toBe(true);
    const blockStart = start(f.block ?? t);
    expect(Math.abs(chipStart - blockStart), `${s.id}: ${span} at the title block's start edge (${Math.round(blockStart)})`).toBeLessThanOrEqual(2);
    return;
  }
  expect(f.row, `${s.id}: placement 3 on the title's row`).toBe('title');
  expect(top < t.bottom && bottom > t.top, `${s.id}: ${span} on the title's line ${fmt(t)}`).toBe(true);
  // the gap from the title's end edge (or from an icon key attached to it) to the chips' start edge
  const attached = f.others
    .filter((o) => o.r.right - o.r.left <= 48 && o.r.top < t.bottom && o.r.bottom > t.top && (rtl ? o.r.right <= t.left + 0.5 && o.r.left >= chipStart : o.r.left >= t.right - 0.5 && o.r.right <= chipStart))
    .map((o) => end(o.r));
  const after = attached.length ? (rtl ? Math.min(...attached) : Math.max(...attached)) : end(t);
  const gap = rtl ? after - chipStart : chipStart - after;
  expect(gap, `${s.id} ${width} ${dir}: ${span} directly after the title ${fmt(t)} (gap)`).toBeGreaterThanOrEqual(DD_GAP - 4);
  expect(gap, `${s.id} ${width} ${dir}: ${span} directly after the title ${fmt(t)} (gap)`).toBeLessThanOrEqual(DD_GAP + 4);
}

// every case is its own page and mock: no shared state
test.describe.configure({ mode: 'parallel' });

for (const dir of DIRS) {
  for (const width of WIDTHS) {
    for (const s of SCREENS) {
      test(`${s.id} ${s.hash} ${width} ${dir}: title at the start, the chips right after it, nothing overlaps, no scroll`, async ({ page }) => {
        test.setTimeout(120_000);
        await open(page, s, width, dir);
        const f = await facts(page);
        if (SHOTS) await page.screenshot({ path: `${SHOTS}/header-order-${s.id}-${width}-${dir}.png` });
        test.info().annotations.push({ type: 'facts', description: JSON.stringify({ place: f.place, row: f.row, fallback: f.fallback, title: f.title, chips: f.chips }) });
        assertScreen(f, s, width, dir);
      });
    }
  }
}

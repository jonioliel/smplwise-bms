import { test, expect, type Page } from '@playwright/test';
import { installAccessMock } from './access-control-mocks';
import { installBubbleMock } from './bubble-mocks';
import { installTicketsMock } from './tickets-mocks';
import { DD_GAP, DD_PLACE_DECLINED, DD_PLACE_DECLINED_SCREENS } from '../src/shell/dd-place-fit';

// HEADER-ORDER-2620 (owner 10.12, every screen; revised 22:05): on a wide screen the shell's navigation dropdown chips ("לייב",
// "כל המצלמות") sit at the start edge (RTL: the far right), the page title right after them ON THE SAME ROW, and the page's controls row
// starts flush at the start edge when it wraps under the title. The logos and the status dot stay at the far end. LTR mirrors it. The
// default placement (`ui.dd_place`) is 4, "the start edge, before the title"; the settings are not given a placement here - this is the
// default an installation without a stored value gets. The areas that decline 4 (settings, infrastructure: DD_PLACE_DECLINED) keep their
// own row (data-dd-fallback="declared"). A title with no room beside the chips (it would wrap) takes the own row (data-dd-fallback=
// "collision") - allowed at 1100 px only.
// For every screen at 1920 / 1440 / 1280 / 1100, RTL and LTR, measured from the DOM:
//   - placement 4: the chips start at the page's start edge; the title (or the key that starts its block) on their row, at least DD_GAP
//     and at most 48 px after the last chip;
//   - the chips overlap nothing (the title, any control of the top rows, the floating corner) and stay inside the viewport;
//   - the page does not scroll (the document, either axis) and nothing sticks out sideways;
//   - a wrapped / stacked controls row of the page (<sw-page>) starts at the page's start edge, below the chips.
// Runs on the production build (the mocks are page.route; the media mock is inline - both work on `vite preview`):
//   npx vite build; $env:SW_API_PORT='59999'; npx vite preview --host 127.0.0.1 --port 4863 --strictPort
//   $env:SW_BASE_URL='http://127.0.0.1:4863/'; npx playwright test tests/evidence-header-order-2620.spec.ts --project=desktop --workers=2
// HEADER-ORDER-WARMUP-2631 (gate 2630r2): it used to run on the dev server. The M3 cases below count painted frames, and the dev
// server's unbundled dev-mode modules add a frame the shipped build does not paint: `wall /live/wall 1100 ltr` was red in the dev lane
// of gates 2630r1 and 2630r2 (in the pool and alone) and 5 of 16 alone there, also with the wall's modules loaded beforehand; on the
// production build 10 of 10, and the whole spec 140 of 140 (runner, 12.12). So the gate checks the frames of what ships.
// HDR_SHOTS=<dir> saves a screenshot of every case (the evidence pictures).
// 2.62.1 (review M3, "no jump on entering the route" below): at 1100-1279 px (1180: the iPad in landscape) a title the start-edge chips
// squeeze takes the own row in the frame it is measured, and the route remembers it - painted frames sampled on entering the route.
// Desktop project only (review M2): every case sets its own viewport - one project runs the whole sweep.

const WIDTHS = [1920, 1440, 1280, 1100] as const;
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
  /** the title's <sw-page> header box (its start edge is the page's start edge) */
  pageHeader: R | null;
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
    let pageHeader: Facts['pageHeader'] = null;
    const page = (h1 as HTMLElement | null)?.getRootNode();
    if (page instanceof ShadowRoot && page.host.localName === 'sw-page') {
      const header = page.querySelector('header');
      if (header) pageHeader = rect(header.getBoundingClientRect());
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
      pageHeader,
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
  // settled: the same layout over three samples 700 ms apart - longer than DD_COLLIDE_MS, so a pending fallback has happened by then
  let last = '';
  let same = 0;
  await expect
    .poll(async () => {
      const f = await facts(page);
      const now = JSON.stringify([f.place, f.fallback, f.row, f.chips, f.title]);
      same = now === last ? same + 1 : 0;
      last = now;
      return same >= 2;
    }, { timeout: 20_000, intervals: [700] })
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
  const declined = !!DD_PLACE_DECLINED[s.area]?.includes('4') || !!DD_PLACE_DECLINED_SCREENS[path]?.includes('4');
  if (declined) {
    expect(f.place, `${s.id}: the area declines 4 - its own row`).toBe('1');
    expect(f.fallback).toBe('declared');
  }
  if (s.noChips) return;
  for (const c of f.chips) {
    expect(c.left >= -0.5 && c.right <= f.vw + 0.5 && c.top >= -0.5 && c.bottom <= f.vh + 0.5, `${s.id}: chip ${fmt(c)} inside the viewport`).toBe(true);
    if (f.title) expect(overlap(c, f.title), `${s.id}: chip ${fmt(c)} over the title ${fmt(f.title)}`).toBe(false);
    if (f.corner) expect(overlap(c, f.corner), `${s.id}: chip ${fmt(c)} over the floating corner ${fmt(f.corner)}`).toBe(false);
    for (const o of f.others) expect(overlap(c, o.r), `${s.id}: chip ${fmt(c)} over ${o.what} ${fmt(o.r)}`).toBe(false);
  }
  // the own row: declared by the area, or - below 1280 px only (1100, the iPad's 1180) - a title with no room beside the chips
  const ownRow = declined || (width < 1280 && f.fallback === 'collision');
  if (ownRow) {
    expect(f.place).toBe('1');
    if (f.title) expect(Math.max(...f.chips.map((c) => c.bottom)) <= f.title.top + 0.5, `${s.id}: the own row above the title ${fmt(f.title)}`).toBe(true);
    return;
  }
  expect(f.fallback, `${s.id} ${width}: no fallback - the default placement 4 holds`).toBeNull();
  expect(f.place, `${s.id}: the default placement`).toBe('4');
  expect(f.title, `${s.id}: the page title`).not.toBeNull();
  const t = f.title!;
  const top = Math.min(...f.chips.map((c) => c.top));
  const bottom = Math.max(...f.chips.map((c) => c.bottom));
  const span = `the chips [x ${Math.round(Math.min(...f.chips.map((c) => c.left)))}..${Math.round(Math.max(...f.chips.map((c) => c.right)))}, y ${Math.round(top)}..${Math.round(bottom)}]`;
  // the chips start the row: the first chip at the page's start edge (the row's 30 px start padding less the page's own, a few px)
  const chipStart = rtl ? Math.max(...f.chips.map((c) => c.right)) : Math.min(...f.chips.map((c) => c.left));
  if (f.pageHeader) {
    const pageStart = rtl ? f.pageHeader.right : f.pageHeader.left;
    expect(Math.abs(chipStart - pageStart), `${s.id}: ${span} at the page's start edge (${Math.round(pageStart)})`).toBeLessThanOrEqual(8);
  }
  // the title on the chips' row, right after the last chip: the nearest of the title and the keys on that row past the chips
  expect(top < t.bottom && bottom > t.top, `${s.id}: ${span} on the title's row ${fmt(t)}`).toBe(true);
  const chipFar = rtl ? Math.min(...f.chips.map((c) => c.left)) : Math.max(...f.chips.map((c) => c.right));
  const past = [t, ...f.others.map((o) => o.r)].filter((o) => o.top < bottom && o.bottom > top && (rtl ? o.right <= chipFar + 0.5 : o.left >= chipFar - 0.5));
  const gap = Math.min(...past.map((o) => (rtl ? chipFar - o.right : o.left - chipFar)));
  expect(gap, `${s.id} ${width} ${dir}: the title ${fmt(t)} right after ${span} (gap)`).toBeGreaterThanOrEqual(DD_GAP - 1);
  expect(gap, `${s.id} ${width} ${dir}: the title ${fmt(t)} right after ${span} (gap)`).toBeLessThanOrEqual(48);
  // a controls row that wraps under the title starts below the chips (they hang at the same start edge)
  if (f.actions?.wrapped) expect(f.actions.first.top, `${s.id}: the wrapped controls' row ${fmt(f.actions.first)} below ${span}`).toBeGreaterThanOrEqual(bottom - 0.5);
}

// every case is its own page and mock: no shared state
test.describe.configure({ mode: 'parallel' });

test.beforeEach(({}, info) => {
  test.skip(info.project.name !== 'desktop', 'sets its own desktop sizes');
});

for (const dir of DIRS) {
  for (const width of WIDTHS) {
    for (const s of SCREENS) {
      test(`${s.id} ${s.hash} ${width} ${dir}: the chips at the start, the title right after them, nothing overlaps, no scroll`, async ({ page }) => {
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

type FrameRec = { t: number; text: string; title: number[] | null; lines: number; place: string | null; fallback: string | null; fonts: string };

/** From `__hdrStart()` on, every frame sampled after it was painted (a task queued from the frame's animation callback runs after its
 * rendering step - the header fit's own animation-frame pass and resize observer included), for HDR_RECORD_MS: the page title's text and
 * text box (the first visible <h1> of the screen, through the shadow roots), its line count and the shell's placement - what the user saw. */
const HDR_RECORD_MS = 6000;
async function installFrameRecorder(page: Page) {
  await page.addInitScript((ms) => {
    type Rec = { t: number; text: string; title: number[] | null; lines: number; place: string | null; fallback: string | null; fonts: string };
    const w = window as unknown as { __hdrFrames: Rec[]; __hdrStart: () => void };
    let until = 0;
    let h1: HTMLElement | null = null;
    const shown = (el: Element) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none';
    };
    const find = (root: ParentNode, depth: number): HTMLElement | null => {
      for (const el of root.querySelectorAll<HTMLElement>('*')) {
        if (el.localName === 'h1' && shown(el)) return el;
        if (el.shadowRoot && depth < 12) {
          const hit = find(el.shadowRoot, depth + 1);
          if (hit) return hit;
        }
      }
      return null;
    };
    const tick = () => {
      const app = document.querySelector('sw-app');
      const screen = app?.shadowRoot?.querySelector('.screen');
      if (!h1 || !h1.isConnected || !shown(h1)) h1 = screen ? find(screen, 0) : null;
      let title: number[] | null = null;
      let lines = 0;
      if (h1) {
        const range = document.createRange();
        range.selectNodeContents(h1);
        const b = range.getBoundingClientRect();
        title = [b.left, b.top, b.right, b.bottom].map((v) => Math.round(v));
        lines = new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top + r.height / 2))).size;
      }
      w.__hdrFrames.push({ t: Math.round(performance.now()), text: h1?.textContent?.trim() ?? '', title, lines, place: app?.getAttribute('data-dd-place') ?? null, fallback: app?.getAttribute('data-dd-fallback') ?? null, fonts: document.fonts.status });
      if (performance.now() < until) requestAnimationFrame(() => setTimeout(tick, 0));
    };
    w.__hdrFrames = [];
    w.__hdrStart = () => {
      w.__hdrFrames = [];
      h1 = null;
      const idle = performance.now() >= until;
      until = performance.now() + ms;
      if (idle) requestAnimationFrame(() => setTimeout(tick, 0));
    };
  }, HDR_RECORD_MS);
}

/** The frames of one route entry: the screen's own title (a screen may draw a provisional heading while its data loads, and move it when
 * its data arrives: that is the screen's business), from its first painted frame on - the header fit decided before it was painted: one
 * placement and one line count throughout, so never a title wrapped beside the chips for DD_COLLIDE_MS and then moved to the own row.
 * `firstFrame`: the first painted frame of the title may still be the squeezed one - a screen that draws its heading from its own
 * animation-frame / resize callback, after the shell's per-frame measurement of that frame, is measured in the next one (16 ms; it
 * was 900 ms and more). A remembered route allows none. */
async function enterAndRecord(page: Page, hash: string, label: string, firstFrame: 0 | 1) {
  await page.evaluate((h) => {
    (window as unknown as { __hdrStart: () => void }).__hdrStart();
    location.hash = h;
  }, hash);
  await page.waitForTimeout(HDR_RECORD_MS + 500);
  const frames = await page.evaluate(() => (window as unknown as { __hdrFrames: FrameRec[] }).__hdrFrames);
  const last = [...frames].reverse().find((x) => x.title);
  expect(last, `${label}: the title was drawn`).toBeTruthy();
  const drawn = frames.filter((x) => x.title && x.text === last!.text);
  expect(drawn.length, `${label}: frames with the title`).toBeGreaterThan(10);
  const key = (x: FrameRec) => JSON.stringify({ place: x.place, fallback: x.fallback, lines: x.lines });
  const counts: Record<string, number> = {};
  for (const x of drawn) counts[key(x)] = (counts[key(x)] ?? 0) + 1;
  test.info().annotations.push({ type: label, description: JSON.stringify({ frames: drawn.length, counts }) });
  const settled = key(drawn[drawn.length - 1]);
  const before = drawn.findIndex((x) => key(x) === settled);
  expect(before, `${label}: painted frames before the settled placement ${settled} (${JSON.stringify(counts)})`).toBeLessThanOrEqual(firstFrame);
  expect(drawn.slice(before).every((x) => key(x) === settled), `${label}: once settled, the placement and the title's lines hold (${JSON.stringify(counts)})`).toBe(true);
}

// 2.62.1 (review M3): at 1100-1279 px a title the start-edge chips squeeze used to be drawn wrapped for DD_COLLIDE_MS (900 ms) and then
// moved to the own row, on every entry to the route. The app is opened on another screen first (its fonts loaded), then the route is
// entered as the user does - twice (the second entry starts on the remembered own row). 1180 px is the iPad in landscape.
const JUMP_WIDTHS = [1180, 1100] as const;
const LOBBY = '/system/diagnostics';

for (const dir of DIRS) {
  for (const width of JUMP_WIDTHS) {
    for (const s of SCREENS.filter((x) => !x.noChips)) {
      test(`${s.id} ${s.hash} ${width} ${dir}: no jump on entering the route - the title is drawn once where it stays (M3)`, async ({ page }) => {
        test.setTimeout(120_000);
        await installFrameRecorder(page);
        await (s.install ?? installGeneric)(page);
        await stageSettings(page, dir);
        await page.setViewportSize({ width, height: 1000 });
        await page.goto(`/?design=a#${s.hash === LOBBY ? '/devices/notices' : LOBBY}`);
        await page.waitForSelector('sw-app[data-shell-ready]', { timeout: 60_000 });
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(1500);
        await enterAndRecord(page, s.hash, 'first entry', 1);
        const f = await facts(page);
        test.info().annotations.push({ type: 'final', description: JSON.stringify({ place: f.place, fallback: f.fallback }) });
        assertScreen(f, s, width, dir);
        await page.evaluate((h) => (location.hash = h), s.hash === LOBBY ? '/devices/notices' : LOBBY);
        await page.waitForTimeout(1500);
        await enterAndRecord(page, s.hash, 'second entry', 0);
      });
    }
  }
}

// TEXTS-FLAKES-2660: the cause of the "no jump" test's single failures (wall, 1100 px, English: 2-4 painted frames of the wrapped title).
// The wall draws a Hebrew camera name in a weight the screen before it did not use; while that face loads, `document.fonts.status` is
// "loading", and the squeezed title waited for a font that does not draw it. Here another face loads all through the entry.
test('wall 1100 ltr: a font only other texts of the screen need does not hold the title back', async ({ page }) => {
  test.setTimeout(120_000);
  const s = SCREENS.find((x) => x.id === 'wall')!;
  await installFrameRecorder(page);
  await (s.install ?? installGeneric)(page);
  await stageSettings(page, 'ltr');
  let release = () => {};
  const held = new Promise<void>((r) => { release = r; });
  await page.route('**/other-face.woff2', async (route) => {
    await held;
    await route.abort();
  });
  await page.setViewportSize({ width: 1100, height: 1000 });
  await page.goto(`/?design=a#${LOBBY}`);
  await page.waitForSelector('sw-app[data-shell-ready]', { timeout: 60_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1500);
  const status = await page.evaluate(() => {
    const f = new FontFace('Other face', 'url(/other-face.woff2)');
    document.fonts.add(f);
    f.load().catch(() => {});
    return document.fonts.status;
  });
  expect(status, 'a face is loading').toBe('loading');
  await enterAndRecord(page, s.hash, 'first entry', 1);
  expect(await page.evaluate(() => document.fonts.status), 'and was all through the entry').toBe('loading');
  release();
});

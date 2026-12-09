import fs from 'node:fs';
import path from 'node:path';
import { test, expect, type Frame, type Page } from '@playwright/test';
import { installGeneratorMock, PERMS } from './generator-mocks';

// STICKY-BAR-2582 (owner report 08.12, a site with many cameras, desktop browser through HA ingress): in the infrastructure area and in the
// security area, scrolling the page left the row of dropdowns "fixed on the screen and something there broke". Root cause: an open
// sw-dropdown list (the top layer, placed ONCE in viewport coordinates when it opened) stayed where it was while the chip that opened it
// scrolled away with the page - a detached list hanging over the content. The list now follows its chip on every scroll / resize of any
// ancestor (components/anchor-follow.ts) and closes once the chip has left the visible part of its scroll container.
// Both areas in the dropdown tab mode (the shell's chip row), desktop 1920x1080 and 1366x768, light and dark, RTL; plus each area inside
// an iframe the size of the HA ingress panel. A long page stands in for the many-camera site: a spacer at the end of the screen makes
// the shell's <main> scroll (the mocked data alone fits the window, as the paged screens are meant to).
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/sticky-bar-2582.spec.ts --project=desktop --workers=1
// SW_STICKY_SHOTS=<dir> saves the pictures (open list before / after the scroll), SW_STICKY_TAG names them (before / after).

const SHOTS = process.env.SW_STICKY_SHOTS ?? '';
const TAG = process.env.SW_STICKY_TAG ?? 'run';
const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
const CAMERAS = 80;

type Area = 'infra' | 'security';
const HASH: Record<Area, string> = { infra: '/infra/generator/live', security: '/live' };

/** The security area on a mocked backend: 80 cameras on two recorders (fake names, no address), the operator permissions. */
async function installSecurityMock(page: Page) {
  await page.route('**/api/v1/**', async (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === 'me') {
      const perms = ['video.live', 'video.playback', 'events.read', 'alarm.view', 'devices.read'];
      return json({ user: { id: 'u', username: 'dana', display_name: 'דנה', source: 'ingress' }, channel: 'local', remote: null, bindings: [], permissions_installation: perms, permissions_any: perms, has_access: true, permission_revision: 1, bootstrap_state: 'done' });
    }
    if (p === 'cameras') {
      const cameras = Array.from({ length: CAMERAS }, (_, i) => ({
        id: `c${i + 1}`, recorder_id: i < CAMERAS / 2 ? 'r1' : 'r2', channel: i + 1, name: `מצלמה ${i + 1}`, name_source: 'nvr', alias: null, enabled: true, sort_order: i, grid_col_span: 1, main_track: 1, sub_track: 2,
        status: i % 9 === 0 ? 'offline' : 'online', last_seen_at: null, can_view_live: false, recorder_enabled: true, encoding: { main: { codec: 'H.264', webrtc: 'ok' }, sub: { codec: 'H.264', webrtc: 'ok' } },
      }));
      return json({ cameras, recorder: null, recorders: [{ id: 'r1', name: 'NVR 1' }, { id: 'r2', name: 'NVR 2' }], can_sync: false, media: {} });
    }
    if (p === 'settings') return json({ settings: { 'ui.design': 'a' }, can_edit: false });
    if (p === 'health/summary') return json({ status: 'ok', items: [], checked_at: '2026-12-08T00:00:00Z', version: 'test' });
    if (/snapshot\.jpg$/.test(p)) return route.fulfill({ status: 200, contentType: 'image/jpeg', body: GIF });
    return json({ code: 'not_found', user_message: 'לא נמצא', retryable: false, correlation_id: '', details: {} }, 404);
  });
}

async function stage(page: Page, area: Area, scheme: 'light' | 'dark') {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: scheme });
  if (area === 'infra') await installGeneratorMock(page, { perms: [...PERMS.manage, 'energy.view'], level: 'full' });
  else await installSecurityMock(page);
  // registered last, so it answers first: the dropdown form of every tab group, the chips on their own row (the default placement)
  await page.route('**/api/v1/settings', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ settings: { 'ui.design': 'a', 'ui.tabs_mode': 'dropdown', 'ui.dd_place': '1' }, can_edit: false }) }));
  await page.addInitScript(() => {
    try {
      localStorage.removeItem('sw.dd.place');
      localStorage.removeItem('sw.tabs.mode');
    } catch {
      /* storage unavailable */
    }
  });
}

const appUrl = (area: Area, scheme: 'light' | 'dark') => `/?design=a&skin=classic&scheme=${scheme}#${HASH[area]}`;

/** The app's frame: the page itself, or the ingress-like iframe. */
async function openApp(page: Page, area: Area, scheme: 'light' | 'dark', iframe: { w: number; h: number } | null): Promise<Frame> {
  if (!iframe) {
    await page.goto('about:blank');
    await page.goto(appUrl(area, scheme));
    await page.waitForSelector('sw-app[data-shell-ready]', { timeout: 20_000 });
    return page.mainFrame();
  }
  // HA ingress: the add-on's page in an iframe beside HA's sidebar and under its toolbar (a stand-in; no HA code)
  const base = new URL(String(test.info().project.use.baseURL ?? 'http://127.0.0.1:4173/'));
  await page.goto(new URL('/?design=a', base).href); // same origin first, so setContent's iframe shares the routes and storage
  await page.setContent(`<!doctype html><html dir="rtl"><body style="margin:0;background:#111827">
    <div style="position:fixed;inset-block:0;inset-inline-start:0;inline-size:256px;background:#1f2937"></div>
    <div style="position:fixed;inset-block-start:0;inset-inline:256px 0;block-size:56px;background:#03a9f4"></div>
    <iframe id="ingress" src="${new URL(appUrl(area, scheme), base).href}" style="position:fixed;inset-block-start:56px;inset-inline-start:256px;inline-size:${iframe.w}px;block-size:${iframe.h}px;border:0"></iframe>
  </body></html>`);
  const handle = await page.waitForSelector('#ingress');
  const frame = (await handle.contentFrame())!;
  await frame.waitForSelector('sw-app[data-shell-ready]', { timeout: 20_000 });
  return frame;
}

interface Facts {
  chip: { top: number; bottom: number; left: number; right: number } | null;
  pop: { top: number; bottom: number; left: number; right: number } | null;
  open: boolean;
  mainScroll: number;
  mainMax: number;
}

/** The first chip of the shell's dropdown row, its list (open or not) and the scroll state of <main>. */
function facts(frame: Frame): Promise<Facts> {
  return frame.evaluate(() => {
    const app = document.querySelector('sw-app')!;
    const root = app.shadowRoot!;
    const main = root.querySelector('main')!;
    // the row's first chip: an sw-tabs in its dropdown form (an sw-dropdown inside) or the pair's own sw-dropdown (the screen's filter)
    const first = root.querySelector('.tabpair > sw-tabs, .tabpair > sw-dropdown, .subnav[data-tabstyle="dropdown"] > sw-tabs');
    const dd = first?.localName === 'sw-dropdown' ? first : first?.shadowRoot?.querySelector('sw-dropdown') ?? null;
    const chip = dd?.shadowRoot?.querySelector('button.chip') ?? null;
    const pop = dd?.shadowRoot?.querySelector<HTMLElement>('.pop') ?? null;
    const box = (el: Element | null) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
    };
    const open = !!pop && !pop.hidden && (pop.matches(':popover-open') || getComputedStyle(pop).display !== 'none');
    return { chip: box(chip), pop: open ? box(pop) : null, open, mainScroll: main.scrollTop, mainMax: main.scrollHeight - main.clientHeight };
  });
}

/** The long page: a spacer at the end of the screen, so <main> scrolls (the many-camera site's long page). */
function lengthen(frame: Frame) {
  return frame.evaluate(() => {
    const root = document.querySelector('sw-app')!.shadowRoot!;
    const screen = root.querySelector<HTMLElement>('main > .screen')!;
    // the screen keeps the height it was laid out with (a paged screen fills the window), the spacer adds the length below it
    screen.style.flex = 'none';
    screen.style.blockSize = `${screen.getBoundingClientRect().height}px`;
    const pad = document.createElement('div');
    pad.setAttribute('data-test-spacer', '');
    pad.style.cssText = 'flex:none;block-size:1600px';
    screen.after(pad);
  });
}

async function openChip(frame: Frame) {
  await frame.evaluate(() => {
    const root = document.querySelector('sw-app')!.shadowRoot!;
    const first = root.querySelector('.tabpair > sw-tabs, .tabpair > sw-dropdown, .subnav[data-tabstyle="dropdown"] > sw-tabs');
    const dd = first?.localName === 'sw-dropdown' ? first : first?.shadowRoot?.querySelector('sw-dropdown');
    (dd?.shadowRoot?.querySelector('button.chip') as HTMLElement | null)?.click();
  });
  await expect.poll(async () => (await facts(frame)).open, { timeout: 5000 }).toBe(true);
}

/** Scrolls the shell's <main> by `by` px and waits two frames (the list follows on the next frame). */
async function scrollMain(frame: Frame, by: number) {
  await frame.evaluate(async (b) => {
    const main = document.querySelector('sw-app')!.shadowRoot!.querySelector('main')!;
    main.scrollTop += b;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  }, by);
}

const shot = async (page: Page, name: string) => {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS, `${TAG}-${name}.png`) });
};

/** The list hangs under its chip (or above it, flipped), anchored: within 2 px of the chip edge plus the gap. */
function expectAttached(f: Facts) {
  expect(f.chip).not.toBeNull();
  expect(f.pop).not.toBeNull();
  const below = Math.abs(f.pop!.top - f.chip!.bottom);
  const above = Math.abs(f.chip!.top - f.pop!.bottom);
  expect.soft(Math.min(below, above), `list ${JSON.stringify(f.pop)} vs chip ${JSON.stringify(f.chip)}`).toBeLessThanOrEqual(10);
  // and side by side with it (the list starts at the chip's inline-start edge, kept inside the viewport)
  expect.soft(f.pop!.right).toBeGreaterThan(f.chip!.left);
  expect.soft(f.pop!.left).toBeLessThan(f.chip!.right);
}

async function run(page: Page, frame: Frame, name: string) {
  await lengthen(frame);
  await openChip(frame);
  const before = await facts(frame);
  expectAttached(before);
  expect(before.mainMax).toBeGreaterThan(200);
  await shot(page, `${name}-0-open`);
  // a short scroll: the row of chips scrolls with the page (it is not pinned), the open list goes with its chip
  await scrollMain(frame, 12);
  const moved = await facts(frame);
  expect(moved.mainScroll).toBeGreaterThan(0);
  expect(moved.chip!.top).toBeCloseTo(before.chip!.top - moved.mainScroll, 0);
  expect.soft(moved.open, 'the list stays open while its chip is in view').toBe(true);
  if (moved.open) expectAttached(moved);
  // a little further, the chip still partly in view: still attached
  await scrollMain(frame, 18);
  const more = await facts(frame);
  expect(more.chip!.bottom).toBeGreaterThan(0);
  if (more.open) expectAttached(more);
  await shot(page, `${name}-1-scrolled`);
  // a long scroll: the chip leaves the window - its list must not stay behind, hanging over the content
  await scrollMain(frame, 370);
  const away = await facts(frame);
  expect(away.chip!.bottom).toBeLessThan(0);
  expect.soft(away.open, 'the list closes once its chip has scrolled out of view').toBe(false);
  await shot(page, `${name}-2-away`);
}

for (const area of ['infra', 'security'] as const) {
  for (const vp of [{ width: 1920, height: 1080 }, { width: 1366, height: 768 }]) {
    for (const scheme of ['light', 'dark'] as const) {
      test(`${area} ${vp.width}x${vp.height} ${scheme}: the open dropdown follows its chip on scroll and closes when the chip leaves`, async ({ page }) => {
        test.skip((page.viewportSize()?.width ?? 1440) < 900, 'desktop sizes only; the phone has its own sticky pair row and the sheet');
        await page.setViewportSize(vp);
        await stage(page, area, scheme);
        const frame = await openApp(page, area, scheme, null);
        await run(page, frame, `${area}-${vp.width}-${scheme}`);
      });
    }
  }
  test(`${area} inside an HA-ingress-sized iframe (1110x652 in 1366x708): the same`, async ({ page }) => {
    test.skip((page.viewportSize()?.width ?? 1440) < 900, 'desktop sizes only');
    await page.setViewportSize({ width: 1366, height: 708 });
    await stage(page, area, 'light');
    const frame = await openApp(page, area, 'light', { w: 1110, h: 652 });
    await run(page, frame, `${area}-ingress`);
  });
}

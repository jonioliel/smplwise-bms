import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { SKINS, url } from './generator-mocks';
import { install } from './alarm-procedure-mocks';

// ALARM-FOLLOWUPS-2641: the incident pill beside the floating corner ("אירוע פעיל", or "אירוע חדש · מעבר" while a jump of this station is
// held back) never covers what the page's first row holds. At 1024 px it covered the end of the investigate tab strip (seen after gate
// 2640r1; the same in v2.63.2): the rows kept the corner's 84 px free and nothing for the pill. Now the shell measures where the pill ends
// (--sw-pill-end, shell/pill-reserve.ts), every reserve of that row reaches there, and the jump pill shows its dot alone below 1200 px.
// The REAL build against fake data (alarm-procedure-mocks). "Covers" is measured on the picture: the pill is taken out of the hit test
// and every point of its box is asked what lies under it - a control (link, button, field, tab) or the glyphs of a text is a failure.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/layout-alarm-pill-2641.spec.ts
// PILL_SHOTS=<dir> saves a picture of every case.
const SHOTS = process.env.PILL_SHOTS ?? '';

type Kind = 'active' | 'many' | 'jump';
const KINDS: readonly Kind[] = ['active', 'many', 'jump'];
const LANGS = ['he', 'en'] as const;
type Lang = (typeof LANGS)[number];

/** Desktop project: every width the shell's layout changes at; the tablet and the mobile project run their own viewport. */
const DESKTOP_SIZES = [
  { width: 1024, height: 768 }, { width: 1100, height: 768 }, { width: 1199, height: 800 }, { width: 1200, height: 800 }, { width: 1280, height: 720 },
  { width: 1366, height: 768 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 },
];
const ROUTES = [
  { id: 'tabs', hash: '/investigate/incidents' }, // the investigate tab strip (the reported overlap), the list
  { id: 'incident', hash: '/investigate/incidents/i1' },
  { id: 'settings', hash: '/system/security/incidents' },
];

const OPEN: Record<Kind, string[]> = { active: ['i1'], many: Array.from({ length: 12 }, (_, i) => `i${i + 1}`), jump: ['i1'] };

interface More { skin?: string; settings?: Record<string, string>; search?: boolean }

/** The page with one kind of pill on it. The jump is held back by a focused field of the station (fixed in the far corner). */
async function open(page: Page, kind: Kind, lang: Lang, hash: string, more: More = {}): Promise<void> {
  if (kind === 'jump') await page.clock.install();
  await install(page, { lang });
  if (more.settings || more.search) await page.route('**/api/v1/settings', (route) => route.fulfill({ status: 200, contentType: 'application/json',
    body: JSON.stringify({ settings: { 'ui.design': 'a', ...more.settings }, can_edit: false, ...(more.search ? { search_allowed: true } : {}) }) }));
  const before = kind === 'jump' && hash.endsWith('/i1') ? ['i1'] : []; // on the page of i1 the new incident is another one (i1 itself counts as seen there)
  let ids = kind === 'jump' ? before : OPEN[kind];
  await page.route('**/api/v1/incidents/summary', (route) => route.fulfill({ status: 200, contentType: 'application/json',
    body: JSON.stringify({ enabled: true, open: ids.length, latest_id: ids[0] ?? null, latest_title: 'פריצה', open_ids: ids, red_dot: 'active' }) }));
  if (kind === 'jump') await page.addInitScript(() => { try { localStorage.setItem('sw.incidents.station.autoOpen', '1'); } catch { /* about:blank */ } });
  await page.goto('about:blank');
  await page.goto(url(hash, more.skin));
  if (kind === 'jump') {
    await expect(page.locator('sw-app main')).toBeAttached();
    await page.clock.runFor(1_000);
    await page.evaluate(() => {
      const i = document.createElement('input');
      i.id = 'rr-busy';
      i.setAttribute('style', 'position:fixed;inset-block-end:8px;inset-inline-start:8px;inline-size:140px;z-index:9999');
      document.body.append(i);
      i.focus({ preventScroll: true });
    });
    ids = before.length ? ['i2', 'i1'] : OPEN.jump;
    await page.clock.runFor(16_000);
  }
  await expect(page.locator(kind === 'jump' ? 'sw-app [data-incident-jump]' : 'sw-app [data-incident-pill]')).toBeVisible();
  await expect(page.locator('sw-app[data-shell-ready]')).toBeAttached(); // the screen's own chunk landed: its first row is drawn
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  if (kind === 'jump') await page.clock.runFor(800);
  else await page.waitForTimeout(300);
}

interface Facts { pills: number; keys: number; box: { left: number; right: number; top: number; bottom: number; width: number }; label: boolean; inside: boolean; under: string[]; scroll: number; corner: boolean }

/** The pill's box, whether its text shows and ends inside it, and what lies under it. */
async function facts(page: Page): Promise<Facts> {
  return page.evaluate(() => {
    const app = document.querySelector('sw-app')!;
    const sr = app.shadowRoot!;
    const pill = sr.querySelector<HTMLElement>('[data-incident-pill]')!;
    const r = pill.getBoundingClientRect();
    const s = pill.querySelector('span')!.getBoundingClientRect();
    const float = sr.querySelector<HTMLElement>('.float')!;
    const row = sr.querySelector<HTMLElement>('.cornerrow')!.getBoundingClientRect();
    const old = float.style.cssText;
    float.style.setProperty('visibility', 'hidden');
    float.style.setProperty('pointer-events', 'none');
    for (const e of float.querySelectorAll<HTMLElement>('*')) { e.dataset.oldPe = e.style.pointerEvents; e.style.setProperty('pointer-events', 'none', 'important'); }
    const deep = (x: number, y: number): Element | null => {
      let e = document.elementFromPoint(x, y);
      while (e?.shadowRoot) {
        const n = e.shadowRoot.elementFromPoint(x, y);
        if (!n || n === e) break;
        e = n;
      }
      return e;
    };
    const up = (e: Element): Element | null => e.assignedSlot ?? e.parentElement ?? ((e.getRootNode() as ShadowRoot).host ?? null);
    const under = new Set<string>();
    for (let y = r.top + 1; y < r.bottom; y += 2) {
      for (let x = r.left + 1; x < r.right; x += 2) {
        const hit = deep(x, y);
        if (!hit) continue;
        for (let e: Element | null = hit; e && e !== app; e = up(e)) {
          if (e.matches('a[href], button, input, select, textarea, [role="tab"], [role="button"]')) {
            under.add(`${e.localName}: ${(e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 40)}`);
            break;
          }
        }
        for (const n of hit.childNodes) {
          if (n.nodeType !== Node.TEXT_NODE || !n.textContent?.trim()) continue;
          const range = document.createRange();
          range.selectNodeContents(n);
          if ([...range.getClientRects()].some((b) => x >= b.left && x <= b.right && y >= b.top && y <= b.bottom)) under.add(`text: ${n.textContent.trim().slice(0, 40)}`);
        }
      }
    }
    for (const e of float.querySelectorAll<HTMLElement>('*')) { e.style.pointerEvents = e.dataset.oldPe ?? ''; delete e.dataset.oldPe; }
    float.style.cssText = old;
    const de = document.documentElement;
    return {
      pills: sr.querySelectorAll('.evpill').length, keys: sr.querySelectorAll('.float .pillrow button').length,
      box: { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width }, label: s.width > 0,
      inside: s.width === 0 || (s.left >= r.left - 0.5 && s.right <= r.right + 0.5),
      under: [...under], scroll: de.scrollWidth - de.clientWidth,
      corner: !(r.left < row.right - 0.5 && r.right > row.left + 0.5),
    };
  });
}

/** One picture of the first row per case. */
async function shot(page: Page, name: string): Promise<void> {
  const v = page.viewportSize()!;
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, clip: { x: 0, y: 0, width: v.width, height: 170 } });
}

/** What is wrong with the pill at this size, in words (empty = nothing). */
async function faults(page: Page, kind: Kind, at: string): Promise<string[]> {
  const width = page.viewportSize()!.width;
  const f = await facts(page);
  const found: string[] = [];
  // the text of the pill: the phone keeps the dot of both pills, the jump pill keeps its dot alone below 1200 px
  const text = width >= (kind === 'jump' ? 1200 : 768);
  if (f.pills !== 1) found.push(`${at}: ${f.pills} pills are drawn`);
  if (f.label !== text) found.push(`${at}: the pill ${text ? 'lost its text' : 'shows its text'}`);
  if (!f.inside) found.push(`${at}: the text ends outside the pill`);
  if (!f.corner) found.push(`${at}: the pill lies on the corner`);
  if (f.box.left < 0 || f.box.right > width) found.push(`${at}: the pill leaves the window`);
  if (f.scroll > 0) found.push(`${at}: the page scrolls sideways by ${f.scroll}`);
  if (f.under.length) found.push(`${at}: under the pill - ${f.under.join(' | ')}`);
  return found;
}

/** The browser reports a new size in a real frame, also while the page's clock is faked (jump): the frame first, then the page's timers, then
 *  the frame that draws what they changed. Without the first wait a busy machine advanced the clock before the rows knew the new width. */
async function settle(page: Page, kind: Kind, ms = 350): Promise<void> {
  await page.waitForTimeout(ms);
  if (kind !== 'jump') return;
  await page.clock.runFor(ms + 250);
  await page.waitForTimeout(100);
}

test.beforeAll(() => { if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true }); });

for (const lang of LANGS) {
  for (const kind of KINDS) {
    for (const route of ROUTES) {
      test(`${lang} ${kind} pill on ${route.id}: nothing of the page's first row lies under it`, async ({ page }, info) => {
        const own = page.viewportSize()!;
        const sizes = info.project.name === 'desktop' ? DESKTOP_SIZES : [own];
        test.setTimeout(120_000);
        await page.setViewportSize(sizes[0]);
        await open(page, kind, lang, route.hash);
        const found: string[] = [];
        for (const size of sizes) {
          await page.setViewportSize(size);
          await settle(page, kind);
          await shot(page, `${info.project.name}-${size.width}-${lang}-${kind}-${route.id}`);
          found.push(...(await faults(page, kind, `${size.width}x${size.height}`)));
        }
        expect(found).toEqual([]);
      });
    }
  }
}

// the corner with both keys (status and search) - on a phone it ends where the strip's old reserve ended, the pill is past it
for (const kind of KINDS) {
  test(`${kind} pill beside a corner with the search key: nothing lies under it`, async ({ page }, info) => {
    const own = page.viewportSize()!;
    const found: string[] = [];
    test.setTimeout(120_000);
    await open(page, kind, 'he', '/investigate/incidents', { search: true });
    expect((await facts(page)).keys, 'the corner draws its search key').toBeGreaterThan(0);
    for (const size of info.project.name === 'desktop' ? [{ width: 1024, height: 768 }, { width: 1280, height: 720 }] : [own]) {
      await page.setViewportSize(size);
      await settle(page, kind);
      await shot(page, `${info.project.name}-${size.width}-search-${kind}`);
      found.push(...(await faults(page, kind, `${size.width}x${size.height}`)));
    }
    expect(found).toEqual([]);
  });
}

test('every skin at its own width: the pill covers nothing', async ({ page }, info) => {
  test.setTimeout(240_000);
  if (info.project.name === 'desktop') await page.setViewportSize({ width: 1024, height: 768 });
  const found: string[] = [];
  for (const skin of SKINS) {
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await open(page, 'active', 'he', '/investigate/incidents', { skin });
    found.push(...(await faults(page, 'active', skin)));
  }
  expect(found).toEqual([]);
});

// the dropdown form of the tab rows: its chips hang on the page's first row (placements 2-4, from 1100 px), measured against the corner
for (const place of ['1', '2', '3', '4'] as const) {
  test(`dropdown tabs, placement ${place}: the chips and the title keep clear of the pill`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'placements 2-4 are wide-screen only');
    test.setTimeout(120_000);
    const found: string[] = [];
    await page.setViewportSize({ width: 1100, height: 768 });
    await open(page, 'many', 'he', '/investigate/incidents', { settings: { 'ui.tabs_mode': 'dropdown', 'ui.dd_place': place } });
    for (const size of [{ width: 1100, height: 768 }, { width: 1280, height: 720 }, { width: 1440, height: 900 }]) {
      await page.setViewportSize(size);
      await page.waitForTimeout(2_500); // a collision is timed (0.9 s) before the route takes its own row
      await shot(page, `desktop-${size.width}-dd${place}`);
      found.push(...(await faults(page, 'many', `${size.width}x${size.height}`)));
    }
    expect(found).toEqual([]);
  });
}

test('the room is there in the first frame that shows the pill, and gone with it', async ({ page }) => {
  let ids: string[] = [];
  await install(page);
  await page.route('**/api/v1/incidents/summary', (route) => route.fulfill({ status: 200, contentType: 'application/json',
    body: JSON.stringify({ enabled: true, open: ids.length, latest_id: ids[0] ?? null, latest_title: 'פריצה', open_ids: ids, red_dot: 'active' }) }));
  await page.addInitScript(() => { // the 15 s poll twice a second; in every frame, just before it is painted: is a pill drawn, is its room kept
    const st = window.setTimeout.bind(window);
    window.setTimeout = ((f: () => void, ms?: number) => st(f, ms === 15_000 ? 500 : ms)) as typeof window.setTimeout;
    const w = window as unknown as { __frames: { pill: boolean; room: boolean }[] };
    w.__frames = [];
    // GATE-FLAKES-2720 (2.70 full run, tablet: 4 pill states, 3 expected): the state used to be read in a task posted from the frame's
    // animation callback, i.e. after that frame. A task of the page that ran first (the poll's answer drawing the pill) showed a pill whose
    // room the shell measures in the NEXT frame's ResizeObserver step, before that frame is painted - a state no frame ever painted, read
    // as "a pill without its room" and as a second pill state. Now it is read where a frame is decided: a ResizeObserver made in the
    // frame's animation callback reports in the same frame's observer step after the shell's own (older) observer, right before paint.
    const look = () => {
      const app = document.querySelector('sw-app');
      const now = { pill: !!app?.shadowRoot?.querySelector('[data-incident-pill]'), room: !!app?.hasAttribute('data-evpill') && !!(app as HTMLElement).style.getPropertyValue('--sw-pill-end') };
      const last = w.__frames.at(-1);
      if (!last || last.pill !== now.pill || last.room !== now.room) w.__frames.push(now);
    };
    const frame = () => requestAnimationFrame(() => {
      const ro = new ResizeObserver(() => {
        ro.disconnect();
        look();
      });
      ro.observe(document.documentElement); // a new observation always reports once, in this frame's observer step
      frame();
    });
    frame();
  });
  await page.goto(url('/investigate/incidents'));
  await expect(page.locator('sw-app[data-shell-ready]')).toBeAttached();
  const pill = page.locator('sw-app [data-incident-pill]');
  for (let i = 0; i < 3; i++) {
    ids = ['i1'];
    await expect(pill).toBeVisible();
    ids = [];
    await expect(pill).toHaveCount(0);
  }
  await page.waitForTimeout(300);
  const frames = await page.evaluate(() => (window as unknown as { __frames: { pill: boolean; room: boolean }[] }).__frames);
  expect(frames.filter((f) => f.pill).length).toBe(3);
  expect(frames.filter((f) => f.pill !== f.room), 'frames with a pill and no room, or room and no pill').toEqual([]);
});

test('with no incident open nothing of the row changes: no pill, no reserve', async ({ page }) => {
  await install(page);
  await page.route('**/api/v1/incidents/summary', (route) => route.fulfill({ status: 200, contentType: 'application/json',
    body: JSON.stringify({ enabled: true, open: 0, latest_id: null, open_ids: [], red_dot: 'active' }) }));
  await page.goto(url('/investigate/incidents'));
  await expect(page.locator('sw-app[data-shell-ready]')).toBeAttached();
  await page.waitForTimeout(500);
  const app = page.locator('sw-app');
  await expect(app.locator('[data-incident-pill]')).toHaveCount(0);
  await expect(app).not.toHaveAttribute('data-evpill', '');
  expect(await app.evaluate((e) => (e as HTMLElement).style.getPropertyValue('--sw-pill-end'))).toBe('');
});

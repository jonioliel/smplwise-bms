import { test, expect, type Page } from '@playwright/test';
import { inPageCheck, summarize, type Finding } from './layout-guard';
import { quiet, watchRequests } from './helpers/quiet';
import { setLook } from './bubble-chrome-screens';
import { SKINS_UNDER_TEST as SKIN_IDS, skipIfFrozen } from './helpers/frozen-skins';

// Owner 2026-10-04: the schedules screen is designed exactly like the automations and scenes screens (docs/design/schedules-parity.md).
// The layout guard (tests/layout-guard.ts) over every state of it - the list as cards, table and week, "סינון" open, the drawer,
// the trash, the review list and the editor - in demo mode (every /api/v1 call is aborted):
//   1. the bubble skin, all five classes (escape / overflow / floating / clipped / target) across widths x light / dark, the dials at
//      the defaults (the same contract as layout-bubble-lists.spec.ts, which covers the automations screen);
//   2. the classic, domus and tesla skins, the four geometry classes (escape / overflow / floating / clipped) at a phone, a tablet
//      and a desktop width. `target` is the bubble dial's contract: in the glass material a mouse layout keeps the automations
//      screen's 32-38 px controls and every touch layout grows them to 44 px (styles/media-glass.ts), so the classic skins are
//      checked for 44 px at the phone width only.
// Needs the Vite DEV server (the dials are set through /src/design/look.ts):
//   SW_BASE_URL=http://127.0.0.1:5215/ npx playwright test tests/layout-schedules-parity.spec.ts --project=desktop --workers=1
const QUICK = !!process.env.LAYOUT_QUICK;
const BUBBLE_WIDTHS = QUICK ? [390, 1440] : [320, 390, 600, 768, 1024, 1440];
const OTHER_WIDTHS = QUICK ? [390, 1440] : [390, 820, 1440];
const height = (w: number) => (w <= 480 ? 844 : w <= 820 ? 1100 : 900);

// as layout-bubble-lists.spec.ts: the switch (its 44 px hit area is a ::before), native checkboxes and radios (their label is the
// target), the card title links (the card is the target), visually hidden text and decorative layers; the schedule bar and the
// week grid are drawings (sw-schedule-bar / sw-schedule-grid / schedules-week-view keep their own contracts); the shared
// sw-dropdown chip (32 px drawn, a documented 44 px hit area - the component's contract), the search field's input (its
// `label.search` is the 44 px target, as on the automations screen) and the shared sw-drawer's close key (the automations
// drawer has the same one; open item, not this screen's)
const SKIP = ".tog, .tgl, [role='switch'], input[type='checkbox'], input[type='radio'], a.name, .sr-only, .vh, .skl, sw-schedule-bar, sw-schedule-grid, schedules-week-view, sw-day-chips, sw-dropdown, .search input, [data-drawer-close]";
const BUBBLE = '.acard, .scard, .kseg, .upnext, .li, .editbar, .statebox, .banner';

interface Case {
  id: string;
  hash: string;
  /** after the route has drawn: open something */
  prep?: (page: Page) => Promise<void>;
  /** an open layer over the list (the drawer, the card menu): what lies under it is not "floating", and the guard reads a fixed drawer
   *  inside the scrolling screen host as "clipped" by that host, which it is not (checked on screenshots at 820 px) */
  modal?: boolean;
  /** the element under test when it is not the list (the editor, the settings page) */
  root?: string;
}

const scr = (page: Page) => page.locator('sw-app devices-schedules');
// the editor keeps its own controls (only its material changed): its 44 px targets are an open item of the editor, not of this redesign
// 2026-10-04 follow-up: הגדרות › תזמונים (the scripts' "allowed in schedules" list, the disarm card) is checked for the geometry classes; its
// small buttons are the settings pages' shared ones (an open item of every settings page, not of this change)
const BUBBLE_CLASSES = (c: Case): Finding['cls'][] => (c.id === 'editor' || c.id === 'settings' ? ['escape', 'overflow', 'floating', 'clipped'] : ['escape', 'overflow', 'floating', 'clipped', 'target']);

const CASES: Case[] = [
  { id: 'cards', hash: '/devices/schedules' },
  { id: 'table', hash: '/devices/schedules?view=table' },
  { id: 'week', hash: '/devices/schedules?view=week' },
  {
    id: 'filters',
    hash: '/devices/schedules',
    prep: async (page) => {
      await scr(page).locator('[data-filters-toggle]').click();
      await expect(scr(page).locator('[data-sched-filters]')).toBeVisible();
    },
  },
  {
    id: 'menu',
    modal: true,
    hash: '/devices/schedules',
    prep: async (page) => {
      await scr(page).locator('article.acard').first().locator('[data-card-menu]').click();
      await expect(scr(page).locator('article.acard [role="menu"]')).toBeVisible();
      await quiet(page, { cap: 400, still: 100 }); // the menu's pop-in (scale 0.96 to 1) has ended
    },
  },
  { id: 'drawer', hash: '/devices/schedules/4d6e0a', modal: true },
  { id: 'trash', hash: '/devices/schedules/trash' },
  { id: 'review', hash: '/devices/schedules/review' },
  { id: 'empty', hash: '/devices/schedules' },
  { id: 'editor', hash: '/devices/schedules/4d6e0a/edit', root: 'schedule-editor' },
  { id: 'settings', hash: '/system/schedules', root: 'system-schedules' },
];

async function openCase(page: Page, c: Case, skin: string, theme: string, empty = false) {
  await page.addInitScript((e) => {
    try {
      localStorage.removeItem('sw.ui.look');
      localStorage.removeItem('sw.schedules.view');
      localStorage.removeItem('sw.schedules.filters');
      localStorage.setItem('sw.demo.schedules', JSON.stringify(e ? { empty: true } : {}));
    } catch {
      /* storage unavailable */
    }
  }, empty);
  await page.goto('about:blank');
  await page.goto(`/?design=a&skin=${skin}&scheme=${theme}&sched_view=cards&page_size=50#${c.hash}`); // POLISH-295: the cards on one page (the product default is rows)
  await page.waitForSelector('sw-app');
  const outer = c.root ?? 'devices-schedules';
  await page.waitForFunction((o) => {
    const el = document.querySelector('sw-app')?.shadowRoot?.querySelector(o);
    return !!el && !!el.shadowRoot && el.shadowRoot.childElementCount > 0;
  }, outer, { timeout: 20_000 });
  await page.evaluate(() => document.fonts.ready);
  await quiet(page, { cap: 600 }); // GATE-SHORTER-2780: at rest with every answer in, not 600 ms
}

const settle = (page: Page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

async function scrollScreen(page: Page, to: 'top' | 'bottom') {
  await page.evaluate((t) => {
    const app = document.querySelector('sw-app')?.shadowRoot;
    for (const el of [app?.querySelector('main'), app?.querySelector('devices-schedules'), app?.querySelector('schedule-editor'), app?.querySelector('system-schedules')]) {
      if (el) (el as HTMLElement).scrollTop = t === 'top' ? 0 : (el as HTMLElement).scrollHeight;
    }
  }, to);
  await quiet(page, { cap: 150, still: 32 });
}

async function check(page: Page, results: Finding[], ctx: string, c: Case, classes: Finding['cls'][]) {
  await settle(page);
  const found = await page.evaluate(inPageCheck, { ctx, bubble: BUBBLE, skip: SKIP, roots: [c.root ?? 'devices-schedules'] });
  // the editor's day row overflows a 320 px page on the base branch too (measured on origin/g0/intake): an open item of the editor
  const preexisting = (f: Finding) => c.id === 'editor' && f.cls === 'overflow' && / 320( |$)/.test(ctx);
  results.push(...found.filter((f) => !preexisting(f) && classes.includes(f.cls) && !(c.modal && (f.cls === 'floating' || (f.cls === 'clipped' && c.id === 'drawer')))));
}

function report(name: string, runs: number, results: Finding[], errors: string[]) {
  const { byCls, lines } = summarize(results);
  console.log(`${name}: ${runs} checks, findings ${results.length} (${JSON.stringify(byCls)}), page errors ${errors.length}`);
  for (const l of lines) console.log('  ' + l);
  expect(errors, 'page errors').toEqual([]);
  expect(lines, 'layout findings').toEqual([]);
}

test.describe('layout guard: the schedules screen in the automations screen\'s design', () => {
  test.skip(process.env.SW_LIVE === '1', 'demo spec');
  test.describe.configure({ timeout: 30 * 60_000 });
  test.beforeEach(async ({ page }) => {
    watchRequests(page);
    await page.route('**/api/v1/**', (route) => route.abort());
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('bubble skin: every state, every class, light and dark', async ({ page }) => {
    skipIfFrozen('bubble'); // BUBBLE-FREEZE-295: ?skin=bubble now reads as domus, which does not carry the bubble dial's 44 px contract
    test.skip(test.info().project.name !== 'desktop', 'one project runs the sweep');
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const results: Finding[] = [];
    let runs = 0;
    for (const theme of ['light', 'dark']) {
      for (const c of CASES) {
        for (const w of BUBBLE_WIDTHS) {
          await page.setViewportSize({ width: w, height: height(w) });
          await openCase(page, c, 'bubble', theme, c.id === 'empty');
          await setLook(page, { density: 'regular', surface: 'fill', radius: 'pill', touch: 44, performance: 'full' });
          await scrollScreen(page, 'top');
          if (c.prep) await c.prep(page);
          runs++;
          await check(page, results, `${c.id} bubble ${theme} ${w}`, c, BUBBLE_CLASSES(c));
          if (!c.prep && !c.modal && c.id !== 'empty') {
            await scrollScreen(page, 'bottom');
            await check(page, results, `${c.id} bubble ${theme} ${w} bottom`, c, BUBBLE_CLASSES(c));
          }
        }
      }
    }
    report('layout-schedules-parity (bubble)', runs, results, errors);
  });

  for (const skin of SKIN_IDS) test(`${skin} skin: every state, the geometry classes (44 px targets at the phone width)`, async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'one project runs the sweep');
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const results: Finding[] = [];
    let runs = 0;
    for (const theme of ['light', 'dark']) {
      for (const c of CASES) {
        for (const w of OTHER_WIDTHS) {
          await page.setViewportSize({ width: w, height: height(w) });
          await openCase(page, c, skin, theme, c.id === 'empty');
          await scrollScreen(page, 'top');
          if (c.prep) await c.prep(page);
          runs++;
          const classes: Finding['cls'][] = w <= 480 && c.id !== 'editor' && c.id !== 'settings' ? ['escape', 'overflow', 'floating', 'clipped', 'target'] : ['escape', 'overflow', 'floating', 'clipped'];
          await check(page, results, `${c.id} ${skin} ${theme} ${w}`, c, classes);
        }
      }
    }
    report(`layout-schedules-parity (${skin})`, runs, results, errors);
  });
});

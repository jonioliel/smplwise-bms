import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';
import { SKINS_UNDER_TEST } from './helpers/frozen-skins';
import { installGeneratorMock } from './generator-mocks';
import { installTemperature, units } from './temperature-mocks';
import { installBubbleMock, AREA_PERMS } from './bubble-mocks';
import { installTicketsMock } from './tickets-mocks';
import { installBoardMock } from './tickets-board-mocks';
import { installOverviewMock } from './tickets-overview-mocks';

// NOSCROLL-1366-2437 (owner rule 2026-10-24: a control screen never scrolls; design audit round 30, 2026-11-12, finding #5). The audit
// measured at 1366x768 seven control screens whose page (the shell's <main>) scrolled, two multimedia screens whose screen element
// scrolled, and four screens that put ALL their content in one inner panel that scrolled (the panel covers most of the viewport, so for
// the operator it is the page scrolling). This guard opens each of them at 1366x768 and 1440x900, in every skin under test (light) and
// in classic dark, and asserts:
//   - the document, the shell's <main>, the screen's wrapper and the screen element do not scroll (scrollHeight <= clientHeight + 1);
//   - no element inside the screen (shadow roots pierced) that covers >= 55 % of the viewport scrolls vertically (the audit's own
//     "page-sized scroller" rule). A list box that covers less than that (a table card, a log) may scroll on its own.
// Data: the audit's data sets - demo fixtures (every /api/v1 call aborted) and the existing mock layers (bubble area, generator,
// temperature, tickets, board). Worst case: the board with every closed request shown and the tree on.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/layout-noscroll-1366.spec.ts --project=desktop
// NOSCROLL_LOG=1 prints every measurement; NOSCROLL_QUICK=1 measures classic light only; NOSCROLL_SHOTS=<dir> saves a screenshot of every case.
// docs/changes/NOSCROLL-1366-2437.md has the before / after table.

const VIEWPORTS = [
  { name: '1366x768', width: 1366, height: 768 },
  { name: '1440x900', width: 1440, height: 900 },
] as const;
const SHOTS = process.env.NOSCROLL_SHOTS ?? '';

type Mock = 'demo' | 'bubble' | 'generator' | 'temperature' | 'temperature-many' | 'tickets' | 'overview' | 'board';
interface Case {
  id: string;
  hash: string;
  mock: Mock;
  /** the screen element to wait for (inside sw-app) */
  ready: string;
  /** PAGING-SETTING-2439: with the lists scrolling, a page-sized list panel must really scroll (the data has more than fits) */
  panelScrolls?: boolean;
}
export const CASES: Case[] = [
  // the seven page scrollers of the audit
  { id: 'camera', hash: '/live/cameras/cam-4', mock: 'demo', ready: 'live-camera' },
  { id: 'generator', hash: '/infra/generator/live', mock: 'generator', ready: 'gen-live-page' },
  { id: 'area', hash: '/devices/areas/living', mock: 'bubble', ready: 'devices-area' },
  { id: 'health', hash: '/investigate/health', mock: 'demo', ready: 'system-devices' },
  { id: 'alarm', hash: '/security/alarm', mock: 'demo', ready: 'security-alarm' },
  { id: 'live', hash: '/live', mock: 'demo', ready: 'live-overview sw-kpi' },
  { id: 'temperature', hash: '/infra/temperature', mock: 'temperature', ready: 'infra-temperature' },
  // the two multimedia screens that scrolled their own element
  { id: 'mm-screens', hash: '/multimedia/screens', mock: 'demo', ready: 'multimedia-screens' },
  { id: 'mm-groups', hash: '/multimedia/groups', mock: 'demo', ready: 'multimedia-groups' },
  // the four screens that scrolled all their content in one panel
  { id: 'mm-players', hash: '/multimedia/players', mock: 'demo', ready: 'multimedia-players' },
  { id: 'tickets-mine', hash: '/tickets/mine', mock: 'tickets', ready: 'tickets-list ticket-card:not([skeleton])' },
  { id: 'tickets-board', hash: '/tickets/board', mock: 'board', ready: 'tickets-board ticket-card:not([skeleton])' },
  { id: 'wk-devices', hash: '/wiskey/devices', mock: 'demo', ready: 'wiskey-stations' },
];

async function open(page: Page, c: Case, skin: string, scheme: string, query = '') {
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  if (c.mock === 'demo') await page.route('**/api/v1/**', (route) => route.abort());
  else if (c.mock === 'bubble') await installBubbleMock(page, { perms: [...AREA_PERMS, 'system.configure'] });
  else if (c.mock === 'generator') await installGeneratorMock(page);
  else if (c.mock === 'temperature') await installTemperature(page, units());
  // PAGING-SETTING-2439: three times the units, so the cards region really has more than fits
  else if (c.mock === 'temperature-many') await installTemperature(page, [0, 1, 2].flatMap((k) => units().map((u) => ({ ...u, id: `${u.id}-${k}`, name: `${u.name} ${k + 1}` }))));
  else if (c.mock === 'tickets') await installTicketsMock(page);
  else if (c.mock === 'overview') await installOverviewMock(page, { worst: true });
  else await installBoardMock(page, { board: { closed_strip: 'all', board_floors: 'chips_tree' } });
  await page.addInitScript(() => {
    try {
      localStorage.clear();
    } catch {
      /* storage unavailable */
    }
  });
  await page.goto('about:blank');
  await page.goto(`/?design=a&skin=${skin}&scheme=${scheme}${query}#${c.hash}`);
  const booted = await page.waitForSelector('sw-app', { timeout: 60_000 }).then(() => true, () => false);
  if (!booted) {
    test.info().annotations.push({ type: 'dev-boot-reload', description: `${c.id} ${skin}/${scheme}: <sw-app> did not boot in 60 s; reloaded once` });
    await page.reload();
    await page.waitForSelector('sw-app', { timeout: 60_000 });
  }
  await page.locator(`sw-app ${c.ready}`).first().waitFor({ timeout: 20_000 });
  await page.evaluate(() => document.fonts.ready);
}

/** The vertical overflow of the document, the shell's main, the screen's wrapper, the screen, and the biggest page-sized panel inside it. */
export const overflow = (page: Page) =>
  page.evaluate(() => {
    const main = document.querySelector('sw-app')?.shadowRoot?.querySelector('main');
    const screen = main ? [...main.querySelectorAll<HTMLElement>(':scope > *, :scope > div > *')].reverse().find((el) => el.tagName.includes('-') && !el.tagName.startsWith('SW-DEMO') && el.tagName !== 'SW-TABS' && el.tagName !== 'SYSTEM-NAV') : null;
    const over = (el: Element | null | undefined) => (el ? el.scrollHeight - el.clientHeight : 0);
    const se = document.scrollingElement;
    const vw = innerWidth;
    const vh = innerHeight;
    let panel = 0;
    let panelTag = '';
    const walk = (root: ParentNode) => {
      for (const el of root.querySelectorAll<HTMLElement>('*')) {
        if (el.shadowRoot) walk(el.shadowRoot);
        const cs = getComputedStyle(el);
        if (!/(auto|scroll)/.test(cs.overflowY)) continue;
        const o = el.scrollHeight - el.clientHeight;
        if (o <= 8) continue;
        const r = el.getBoundingClientRect();
        const area = Math.max(0, Math.min(r.right, vw) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
        if (area / (vw * vh) < 0.55) continue;
        if (o > panel) {
          panel = o;
          const host = (el.getRootNode() as ShadowRoot).host?.localName ?? '';
          panelTag = `${host}|${el.localName}${el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : ''}`;
        }
      }
    };
    if (screen) {
      walk(screen.shadowRoot ?? screen);
    }
    return { doc: over(se), main: over(main), wrap: screen && screen.parentElement !== main ? over(screen.parentElement) : 0, screen: over(screen), panel, panelTag, tag: screen?.tagName.toLowerCase() ?? '' };
  });

const worstOf = (o: Awaited<ReturnType<typeof overflow>>) => Math.max(o.doc, o.main, o.wrap, o.screen, o.panel);

test.describe('control screens fit 1366x768 and 1440x900 (NOSCROLL-1366-2437)', () => {
  for (const vp of VIEWPORTS) {
    for (const c of CASES) {
      test(`${c.id} at ${vp.name}: no page or page-sized panel scroll`, async ({ page }, info) => {
        test.skip(info.project.name !== 'desktop', 'the viewports are set by the test itself');
        test.setTimeout(240_000);
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.clock.install({ time: new Date('2026-10-05T09:00:00Z') });
        await page.setViewportSize({ width: vp.width, height: vp.height });
        const bad: string[] = [];
        // NOSCROLL_QUICK=1 (iteration on the workstation): classic light only
        const runs: [string, string][] = process.env.NOSCROLL_QUICK ? [['classic', 'light']] : [...SKINS_UNDER_TEST.map((s) => [s, 'light'] as [string, string]), ['classic', 'dark']];
        for (const [skin, scheme] of runs) {
          await open(page, c, skin, scheme);
          // screens size their grids after the first draw (ResizeObserver, async data): let the overflow settle
          let o = await overflow(page);
          // FLAKES-2700: the poll ends the moment the layout fits, so a longer ceiling costs a passing run nothing and only a screen that really
          // overflows waits it out (TICKETS-NOSCROLL-FLAKE-2670: the board failed once in a loaded full run and passed alone; it was not reproduced in 20 loaded runs, and this 6 s ceiling was the one wait load could run out). The fit is then
          // measured once more a few frames later: what counts is a layout that holds, not one that was seen once on the way.
          await expect.poll(async () => { o = await overflow(page); return worstOf(o); }, { timeout: 20_000 }).toBeLessThanOrEqual(1).catch(() => undefined);
          await page.waitForTimeout(150); // a few frames (not rAF: the page clock is installed above)
          const again = await overflow(page);
          if (worstOf(again) > worstOf(o)) o = again;
          const worst = worstOf(o);
          if (process.env.NOSCROLL_LOG) console.log(`${c.id} ${vp.name} ${skin} ${scheme}: doc ${o.doc} main ${o.main} wrap ${o.wrap} screen ${o.screen} panel ${o.panel} ${o.panelTag} (${o.tag})`);
          if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${c.id}-${skin}-${scheme}-${vp.name}.png`) });
          if (worst > 1) bad.push(`${skin}/${scheme}: ${worst}px (doc ${o.doc}, main ${o.main}, wrap ${o.wrap}, ${o.tag} ${o.screen}, panel ${o.panelTag} ${o.panel})`);
        }
        expect(bad, `vertical overflow of ${c.id} at ${vp.name}`).toEqual([]);
      });
    }
  }
});

// PAGING-SETTING-2439 (owner round 32: Q-SYS-4 a - the page itself never moves; Q-SYS-5 a - long lists page, and a system setting switches
// them back to scrolling): with the long lists set to scroll (`?long_lists=scroll` pins the mode for the page load, api/long-lists.ts) a
// list scrolls inside its own panel - the document, the shell's <main>, the screen's wrapper and the screen element still never scroll.
// A page-sized panel MAY scroll here (it is the list the administrator chose to scroll). Classic light only. Beside the 13 screens above:
// the other lists that honour the setting - schedules and automations (only the list panel scrolls), the tickets overview (one page of
// widgets whose track scrolls) and the calendars (approvals, manage, rooms; the list box scrolls).
const SCROLL_CASES: Case[] = [
  ...CASES,
  { id: 'temperature-many', hash: '/infra/temperature', mock: 'temperature-many', ready: 'infra-temperature', panelScrolls: true },
  { id: 'schedules', hash: '/devices/schedules', mock: 'demo', ready: 'devices-schedules [data-schedule]' },
  { id: 'automations', hash: '/devices/automations', mock: 'demo', ready: 'devices-automations automation-row' },
  { id: 'tickets-overview', hash: '/tickets/overview', mock: 'overview', ready: 'tickets-overview [data-widget="payments"]' },
  { id: 'cal-approvals', hash: '/calendars/approvals', mock: 'demo', ready: 'calendars-page [data-cal-body]' },
  { id: 'cal-manage', hash: '/calendars/manage', mock: 'demo', ready: 'calendars-page [data-cal-body]' },
  { id: 'cal-rooms', hash: '/calendars/rooms?date=2026-10-29', mock: 'demo', ready: 'calendars-page [data-cal-body]' },
];
test.describe('the long lists set to scroll: the page still never scrolls (PAGING-SETTING-2439)', () => {
  for (const vp of VIEWPORTS) {
    for (const c of SCROLL_CASES) {
      test(`${c.id} at ${vp.name}, long lists scroll: no page scroll`, async ({ page }, info) => {
        test.skip(info.project.name !== 'desktop', 'the viewports are set by the test itself');
        test.setTimeout(120_000);
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.clock.install({ time: new Date('2026-10-05T09:00:00Z') });
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await open(page, c, 'classic', 'light', '&long_lists=scroll');
        let o = await overflow(page);
        const pageOver = (x: typeof o) => Math.max(x.doc, x.main, x.wrap, x.screen);
        await expect.poll(async () => { o = await overflow(page); return pageOver(o); }, { timeout: 20_000 }).toBeLessThanOrEqual(1).catch(() => undefined); // FLAKES-2700: ends when it fits
        if (process.env.NOSCROLL_LOG) console.log(`${c.id} ${vp.name} scroll: doc ${o.doc} main ${o.main} wrap ${o.wrap} screen ${o.screen} panel ${o.panel} ${o.panelTag} (${o.tag})`);
        if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${c.id}-long-lists-scroll-${vp.name}.png`) });
        expect(pageOver(o), `page overflow of ${c.id} at ${vp.name} with the long lists scrolling (doc ${o.doc}, main ${o.main}, wrap ${o.wrap}, ${o.tag} ${o.screen})`).toBeLessThanOrEqual(1);
        if (c.panelScrolls) expect(o.panel, `${c.id} at ${vp.name}: the list panel scrolls inside the screen`).toBeGreaterThan(8);
      });
    }
  }
});

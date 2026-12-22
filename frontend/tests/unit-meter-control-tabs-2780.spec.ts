/**
 * METER-CONTROL-2780: the two tab rows of the meter control page (its views, the parts of a meter's page) and the menus on its screens follow the
 * tab settings of the product - the order and the hidden entries, the bar's style, the mode, and the look of the menus.
 * `@unit-page-spec`: the page part runs against the development server, where the settings are changed through the modules the page loaded:
 *   SW_UNIT_PAGES=1 SW_BASE_URL=http://127.0.0.1:5278/ npx playwright test -c playwright.unit.config.ts tests/unit-meter-control-tabs-2780.spec.ts
 */
import { expect, test, type Page } from '@playwright/test';
import { partOf, partsOf, viewsOf } from '../src/meter-control/tab-items';
import { href } from '../src/electricity/elec-routes';
import { INFRA_ELECTRICITY_PAGES, TAB_SECTIONS, applyTabsConfig, infraPageTabs, tabStyleOf } from '../src/shell/nav';

const VIEWS = 'infra.electricity.control';
const PARTS = 'infra.electricity.meter';
const q = (s = '') => new URLSearchParams(s);
const ids = (items: readonly { id: string }[]) => items.map((i) => i.id);

test.afterEach(() => void applyTabsConfig({}));

test('both rows are sections of the tab registry, and the page itself is one of the electricity pages', () => {
  const section = (id: string) => TAB_SECTIONS.find((s) => s.id === id);
  expect(section('infra.electricity')?.tabs().map((t) => t.id)).toEqual(['meters', 'control', 'accounts', 'bills', 'customers']);
  expect(section(VIEWS)?.tabs().map((t) => t.id)).toEqual(['overview', 'diagram', 'compare', 'alerts']);
  expect(section(PARTS)?.tabs().map((t) => t.id)).toEqual(['now', 'charts', 'use', 'readings', 'manage']);
  for (const id of [VIEWS, PARTS]) {
    expect(section(id)?.level).toBe(2);
    expect(tabStyleOf(id)).toBe(tabStyleOf('infra.electricity'));
    expect([section(id)?.label, section(id)?.where].every((w) => w && !w.includes('infra'))).toBe(true);
  }
});

test('the address of the page of a meter is one, for every page that opens it', () => {
  expect(href.meter('m1')).toBe('#/infra/electricity/control?meter=m1');
  expect(href.meter('m1', 'customer:c1')).toBe('#/infra/electricity/control?meter=m1&from=customer%3Ac1');
  expect(href.meter('m1', 'account:a1', 'readings')).toBe('#/infra/electricity/control?meter=m1&from=account%3Aa1&part=readings');
});

test('the views: the configured order and hidden ones, the first one is where the page opens, an open hidden one stays', () => {
  expect(viewsOf(q())).toMatchObject({ at: 'overview' });
  expect(viewsOf(q('view=nothing')).at).toBe('overview');
  applyTabsConfig({ 'ui.tabs': { [VIEWS]: { order: ['alerts', 'overview'], hidden: ['compare'], style: 'pill' } } });
  expect(ids(viewsOf(q()).items)).toEqual(['alerts', 'overview', 'diagram']);
  expect(viewsOf(q()).at).toBe('alerts');
  expect(ids(viewsOf(q('view=compare')).items)).toEqual(['alerts', 'overview', 'diagram', 'compare']);
  expect(tabStyleOf(VIEWS)).toBe('pill');
  expect(tabStyleOf(PARTS)).toBe('underline-compact');
});

test('the parts of a meter: two entries on a desktop, three on a tablet, five on a phone, whatever is configured', () => {
  const of = (layout: 'wide' | 'mid' | 'phone', s = '') => partsOf(q(s), layout);
  expect(of('wide').items.map((t) => t.parts)).toEqual([['now', 'charts', 'use'], ['readings', 'manage']]);
  expect(of('mid').items.map((t) => t.parts)).toEqual([['now'], ['charts', 'use'], ['readings', 'manage']]);
  expect(ids(of('phone').items)).toEqual(['now', 'charts', 'use', 'readings', 'manage']);
  expect(of('wide', 'part=manage').at.id).toBe('readings');
  expect(of('mid', 'part=use').at.id).toBe('charts');
  // management first, the consumption hidden: the order moves whole entries, a hidden part is on no screen
  applyTabsConfig({ 'ui.tabs': { [PARTS]: { order: ['manage', 'now'], hidden: ['use'] } } });
  expect(of('wide').items.map((t) => t.parts)).toEqual([['manage', 'readings'], ['now', 'charts']]);
  expect(of('mid').items.map((t) => t.parts)).toEqual([['manage', 'readings'], ['now'], ['charts']]);
  expect(ids(of('phone').items)).toEqual(['manage', 'now', 'charts', 'readings']);
  expect(partOf(q())).toBe('manage');
  expect(of('phone', 'part=use').items.at(-1)?.id).toBe('use');
});

test('the main row: the page is ordered and hidden like its neighbours', () => {
  applyTabsConfig({ 'ui.tabs': { 'infra.electricity': { order: ['control', 'meters'], hidden: ['accounts'] } } });
  expect(ids(infraPageTabs('infra.electricity', [...INFRA_ELECTRICITY_PAGES], true))).toEqual(['control', 'meters', 'bills', 'customers']);
  applyTabsConfig({ 'ui.tabs': { 'infra.electricity': { order: ['customers', 'meters'], hidden: ['control'] } } });
  expect(ids(infraPageTabs('infra.electricity', [...INFRA_ELECTRICITY_PAGES], true))).toEqual(['customers', 'meters', 'accounts', 'bills']);
});

// ---- on the page: every style, every mode, every look of a menu, both rows, three sizes, two languages

interface Look {
  name: string;
  set: Record<string, unknown>;
  /** The style of the bar, or `menu`. */
  is: string;
}
const styled = (style: string) => ({ 'ui.tabs': Object.fromEntries(['infra.electricity', VIEWS, PARTS].map((id) => [id, { order: [], hidden: [], style }])) });
const DD_STYLES = ['auto', 'pill', 'field', 'underline', 'text', 'prefix', 'tonal', 'capsule'];
const LOOKS: Look[] = [
  ...['pill', 'underline', 'underline-compact'].map((s) => ({ name: s, set: styled(s), is: s })),
  { name: 'hybrid', set: { 'ui.tabs_mode': 'hybrid' }, is: 'hybrid' },
  ...DD_STYLES.map((s) => ({ name: `menu ${s}`, set: { 'ui.tabs_mode': 'dropdown', 'ui.dd_style': s }, is: 'menu' })),
  ...['sm', 'lg'].map((s) => ({ name: `menu capsule ${s}`, set: { 'ui.tabs_mode': 'dropdown', 'ui.dd_style': 'capsule', 'ui.dd_size': s, 'ui.dd_ring': '3', 'ui.dd_panel': '300' }, is: 'menu' })),
];
const SIZES = { desktop: [1440, 900], tablet: [900, 1100], phone: [390, 844] } as const;

async function configure(page: Page, set: Record<string, unknown>): Promise<void> {
  await page.evaluate(async (s) => {
    // the very modules the page runs (a development server may add a version to their address)
    const at = (f: string) => performance.getEntriesByType('resource').map((r) => r.name).filter((u) => new URL(u).pathname === f).pop() ?? f;
    const [nav, mode] = await Promise.all([import(/* @vite-ignore */ at('/src/shell/nav.ts')), import(/* @vite-ignore */ at('/src/shell/tabs-mode.ts'))]);
    nav.applyTabsConfig(s);
    mode.setInstallationTabsMode(s);
  }, set);
}
/** What leaves the screen: a page that scrolls, a control that is cut by the side of the screen or hidden behind the end of its row. */
const lost = (page: Page, scrolls: boolean) =>
  page.evaluate((mayScroll) => {
    const out: string[] = [];
    const every = (r: ParentNode, f: (e: Element) => void) => r.querySelectorAll('*').forEach((e) => (f(e), e.shadowRoot && every(e.shadowRoot, f)));
    every(document, (e) => {
      const b = e.getBoundingClientRect();
      if (!b.width) return;
      if (e.localName === 'main' && (e.scrollWidth > e.clientWidth + 1 || (!mayScroll && e.scrollHeight > e.clientHeight + 1))) out.push(`main ${e.scrollWidth}x${e.scrollHeight} in ${e.clientWidth}x${e.clientHeight}`);
      if (['sw-tabs', 'sw-dropdown', 'sw-segmented', 'sw-field'].includes(e.localName) && (b.left < -1 || b.right > innerWidth + 1)) out.push(`${e.localName} ${Math.round(b.left)}..${Math.round(b.right)} of ${innerWidth}`);
      // the two rows of this page; the row of the area above them is the product's, and on a phone it slides under its arrows when it is long
      if (e.localName === 'sw-tabs' && e.hasAttribute('data-mc-tabs') && e.hasAttribute('data-more')) out.push(`a row hides entries: ${e.getAttribute('data-mc-tabs')}`);
    });
    return out;
  }, scrolls);

async function start(page: Page, lang: string): Promise<boolean> {
  await page.addInitScript((l) => {
    performance.setResourceTimingBufferSize(5000);
    localStorage.setItem('sw.ui.lang', l);
  }, lang);
  await page.goto('/?mockup=meters#/infra/electricity/control');
  await expect(page.locator('sw-page')).toBeVisible({ timeout: 60_000 });
  const mockup = (await page.locator('[data-mockup]').count()) > 0;
  if (mockup) await expect(page.locator('mc-overview')).toBeVisible({ timeout: 60_000 });
  return mockup;
}
const go = (page: Page, words: string) => page.evaluate((w) => void (location.hash = `#/infra/electricity/control${w}`), words);

for (const lang of ['he', 'en']) {
  for (const [size, [width, height]] of Object.entries(SIZES)) {
    test(`every look of the tabs works: ${size}, ${lang}`, async ({ page }) => {
      test.setTimeout(600_000);
      await page.setViewportSize({ width, height });
      test.skip(!(await start(page, lang)), 'the mockup is in the development server only');
      for (const look of LOOKS) {
        await configure(page, look.set);
        for (const [section, words, count] of [[VIEWS, '', 4], [PARTS, '?meter=sh1', size === 'desktop' ? 2 : size === 'tablet' ? 3 : 5]] as const) {
          const say = `${look.name}, ${section}`;
          await go(page, words);
          const row = page.locator(`[data-mc-tabs="${section}"]`);
          await expect(row, say).toBeVisible();
          const menu = look.is === 'menu' || (look.is === 'hybrid' && count > 3);
          await expect(row.locator('sw-dropdown'), say).toHaveCount(menu ? 1 : 0);
          if (menu) await expect(row.locator('sw-dropdown'), say).toHaveAttribute('dd-style', String(look.set['ui.dd_style'] ?? 'auto'));
          else {
            await expect(row.locator('[role=tab]'), say).toHaveCount(count);
            if (look.is !== 'hybrid') await expect(row, say).toHaveJSProperty('variant', look.is);
          }
          // every entry opens, the address says so, and nothing leaves the screen
          for (let i = 0; i < count; i += 1) {
            if (menu) await row.locator('.chip').click();
            const entry = menu ? row.locator('[role=option]').nth(i) : row.locator('[role=tab]').nth(i);
            await entry.click();
            if (menu) await expect(row.locator('.chip'), say).toHaveAttribute('aria-expanded', 'false');
            else await expect(entry, say).toHaveAttribute('aria-selected', 'true');
            const at = await page.evaluate(() => new URLSearchParams(location.hash.split('?')[1]).toString());
            // a menu says nothing when the entry it shows is chosen again, so the first address may stay bare
            if (section === VIEWS) expect(menu && !i ? at || 'view=overview' : at, say).toBe(`view=${['overview', 'diagram', 'compare', 'alerts'][i]}`);
            else expect(at.startsWith('meter=sh1') && (i > 0) === at.includes('part='), `${say}: ${at}`).toBe(true);
            const document = section === PARTS && /part=(readings|manage)/.test(at);
            expect(await lost(page, document), `${say}, entry ${i + 1}`).toEqual([]);
          }
          if (section === VIEWS) {
            await go(page, '?view=overview');
            const own = page.locator('mc-overview sw-dropdown').first();
            await expect(own, say).toHaveAttribute('dd-style', String(look.set['ui.dd_style'] ?? 'auto'));
            await expect(own, say).toHaveAttribute('dd-size', String(look.set['ui.dd_size'] ?? 'md'));
          }
        }
      }
    });
  }
}

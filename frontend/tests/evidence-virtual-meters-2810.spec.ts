import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { gotoApp } from './helpers/app-ready';

// VIRTUAL-METER-UI-2810: pictures of the virtual meters in the product's own pages, on the invented building of the development server, at the three sizes.
//   SW_EVIDENCE=1 SW_SHOTS=<folder> SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-virtual-meters-2810.spec.ts --workers=1
const OUT = process.env.SW_SHOTS ?? '';
test.skip(process.env.SW_EVIDENCE !== '1' || !OUT, 'pictures only on request');
test.setTimeout(240_000); // a dev server's first load on a busy PC
test.use({ launchOptions: { args: ['--disable-gpu', '--disable-gpu-rasterization', '--disable-partial-raster'] } });

const METERS = '/infra/electricity/meters';
const CONTROL = '/infra/electricity/control';
interface Shot { name: string; hash: string; q?: string; only?: string[]; en?: boolean; view?: boolean; act?: (page: Page) => Promise<void> }
const idea = (ref: string) => async (page: Page) => {
  await page.locator(`vm-dialog [data-offer="${ref}"]`).click();
  await expect(page.locator('[data-vm-see]')).toHaveAttribute('aria-busy', 'false');
};
/** What the settings of the tabs answer when they say "dropdowns". */
const asMenus = async (page: Page) => {
  await page.evaluate(async () => {
    const m = (await import(/* @vite-ignore */ `${'/src'}/shell/tabs-mode.ts`)) as { setInstallationTabsMode(s: Record<string, unknown>): void };
    m.setInstallationTabsMode({ 'ui.tabs_mode': 'dropdown', 'ui.dd_style': 'capsule' });
  });
};
const SHOTS: readonly Shot[] = [
  // the same pages of an installation that has none and offers none: as they are before this version
  { name: 'meters-today', hash: METERS, q: '&virtual=off' },
  { name: 'list-today', hash: CONTROL, q: '&virtual=off' },
  { name: 'tiles-today', hash: `${CONTROL}?dense=1`, q: '&virtual=off', only: ['desktop', 'tablet'] },
  { name: 'meters-none', hash: METERS, q: '', only: ['desktop', 'mobile'] },
  { name: 'shops-menu', hash: `${CONTROL}?meter=vm-shops`, only: ['tablet', 'mobile'], act: asMenus },
  { name: 'meters', hash: METERS },
  { name: 'meters-new-fits', hash: METERS, q: '&virtual=new', only: ['desktop'] },
  { name: 'meters-tiles', hash: METERS, only: ['desktop'], act: (page) => page.locator('[data-view="cards"]').click() },
  { name: 'meters-viewer', hash: METERS, view: true },
  { name: 'list', hash: CONTROL },
  { name: 'list-energy', hash: `${CONTROL}?values=energy`, only: ['desktop', 'tablet'] },
  { name: 'list-only', hash: `${CONTROL}?place=_virtual`, only: ['desktop'] },
  { name: 'list-phases', hash: `${CONTROL}?place=_virtual&values=phases`, only: ['desktop'] },
  { name: 'tiles', hash: `${CONTROL}?dense=1`, only: ['desktop', 'tablet'] },
  { name: 'compare', hash: `${CONTROL}?view=compare&ids=vm-shops,vm-offices` },
  { name: 'shops', hash: `${CONTROL}?meter=vm-shops` },
  { name: 'shops-charts', hash: `${CONTROL}?meter=vm-shops&part=charts`, only: ['mobile', 'tablet'] },
  { name: 'shops-use', hash: `${CONTROL}?meter=vm-shops&part=use`, only: ['mobile'] },
  { name: 'shops-fits', hash: `${CONTROL}?meter=vm-shops`, q: '&virtual=new', only: ['desktop', 'mobile'] },
  { name: 'shops-twice', hash: `${CONTROL}?meter=vm-shops`, q: '&virtual=twice', only: ['desktop'] },
  { name: 'rest', hash: `${CONTROL}?meter=vm-rest` },
  { name: 'shared', hash: `${CONTROL}?meter=vm-shared`, only: ['desktop'] },
  { name: 'new', hash: `${METERS}?dlg=virtual`, act: idea('unit_type:b1:apartment') },
  { name: 'new-twice', hash: `${CONTROL}?dlg=virtual`, only: ['desktop', 'mobile'], act: async (page) => {
    await idea('unit_type:b1:apartment')(page);
    const menu = page.locator('vm-dialog [data-side="add"] sw-dropdown');
    await menu.locator('button').first().click();
    await menu.locator('[role="option"]', { hasText: 'לוח דירות' }).first().click();
    await page.keyboard.press('Escape');
    await page.locator('[data-vm-twice]').waitFor();
  } },
  { name: 'new-menu', hash: `${CONTROL}?dlg=virtual`, act: (page) => page.locator('vm-dialog [data-side="add"] sw-dropdown button').first().click() },
  { name: 'edit', hash: `${CONTROL}?meter=vm-rest&dlg=virtual`, only: ['desktop', 'mobile'] },
  { name: 'account', hash: '/infra/electricity/accounts/new', act: async (page) => {
    await page.locator('[data-picker-item="sh1"]').click();
    await page.locator('[data-next]').click();
    await page.locator('[data-add-virtual]').click();
    await page.locator('[data-virtual-option="vm-offices"]').click();
    await page.locator('[data-virtual-copied]').waitFor();
  } },
  { name: 'account-twice', hash: '/infra/electricity/accounts/new', act: async (page) => {
    for (const id of ['main', 'sh1']) await page.locator(`[data-picker-item="${id}"]`).click();
    await page.locator('[data-next]').click();
    await page.locator('[data-virtual-doubled]').waitFor();
  } },
  { name: 'worst', hash: `${CONTROL}?meter=vm-shops`, q: '&virtual=some&data=worst' },
  { name: 'worst-list', hash: CONTROL, q: '&virtual=some&data=worst' },
  { name: 'en-shops', hash: `${CONTROL}?meter=vm-shops`, en: true },
  { name: 'en-new', hash: `${METERS}?dlg=virtual`, en: true, act: idea('unit_type:b1:apartment') },
  { name: 'en-list', hash: CONTROL, en: true, only: ['desktop', 'mobile'] },
];
const save = async (page: Page, info: TestInfo, name: string) => {
  mkdirSync(OUT, { recursive: true });
  await page.waitForFunction(() => {
    const busy = (r: Document | ShadowRoot): boolean => [...r.querySelectorAll('*')].some((e) => (e.localName === 'sw-state-panel' && e.getAttribute('state') === 'loading') || (!!e.shadowRoot && busy(e.shadowRoot)));
    return !busy(document);
  });
  await page.waitForTimeout(1500);
  await page.screenshot({ animations: 'disabled' });
  await page.screenshot({ animations: 'disabled', path: path.join(OUT, `${name}-${info.project.name}.png`) });
};
for (const s of SHOTS) {
  test(s.name, async ({ page }, info) => {
    test.skip(!!s.only && !s.only.includes(info.project.name), 'another size shows it');
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(([en, view]) => {
      if (en) localStorage.setItem('sw.ui.lang', 'en');
      if (view) localStorage.setItem('sw.demo.electricity', JSON.stringify({ persona: 'view' }));
    }, [!!s.en, !!s.view] as const);
    await gotoApp(page, `/?mockup=meters${s.q ?? '&virtual=some'}&design=a&skin=classic&scheme=light#${s.hash}`);
    if (s.hash.startsWith(METERS)) await page.locator('sw-app [data-elec="meters"][data-state="ready"]').first().waitFor();
    else if (s.hash.startsWith(CONTROL)) await page.locator('sw-app elec-control-page[data-mc-ready]').first().waitFor();
    if (s.hash === METERS) await page.locator('[data-silent-alerts]').first().waitFor({ state: 'attached' }); // the live marks come a moment after the list
    await s.act?.(page);
    await save(page, info, s.name);
    expect.soft(errors).toEqual([]);
  });
}

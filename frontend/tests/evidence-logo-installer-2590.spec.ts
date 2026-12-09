import { test, expect, type Page } from '@playwright/test';
import { settlePage } from './pixel-settle';
import { settle } from './helpers/settle';

// LOGO-INSTALLER-2590 (owner 2026-12-08): the installer logo has its own placement (beside the developer logo | beside the SmplWise logo)
// and its own screens (every screen | the sign-in page and the home screen only). Demo mode (no backend): the installer logo file is mocked at
// the network edge, the installation's choice is injected through the cache the shell reads first (`sw.ui.brandlogo`), as in
// evidence-white-label.spec.ts.
//   SW_BASE_URL=http://127.0.0.1:4802/ npx playwright test tests/evidence-logo-installer-2590.spec.ts --workers=2
const INST = 'dddddddddddddddd.svg';
const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100"><rect width="300" height="100" rx="14" fill="#7c3aed"/></svg>`;
const INNER = '#/system/diagnostics';
const HOME = '#/devices';

async function boot(page: Page, installer: Record<string, unknown> | null, route = INNER, logoSide: 'start' | 'end' = 'start') {
  await page.route('**/api/v1/brand/white-label/logo/**', (r) => (r.request().method() === 'GET' ? r.fulfill({ status: 200, contentType: 'image/svg+xml', body: SVG }) : r.fallback()));
  const cache = { company: { name: '', kind: 'developer', logo: {}, logo_file: { light: null, dark: null } }, size: 'm', logo_side: logoSide, dark_mode: 'plate', title: { prefix: 'Smplwise Arx', mode: 'both' }, project: { name: '' }, ...(installer ? { installer } : {}) };
  await page.addInitScript((c) => {
    try {
      localStorage.removeItem('sw.ui.brand');
      localStorage.setItem('sw.ui.brandlogo', JSON.stringify(c));
      localStorage.setItem('sw.devices.layout', 'cards');
    } catch {
      /* storage unavailable */
    }
  }, cache);
  await page.goto('about:blank');
  await page.goto(`/?design=a&look=performance:full${route}`);
  await page.waitForSelector('sw-app');
  await settlePage(page);
}

const ON = { enabled: true, name: 'מתקין', contact: '03-1234567', accent: 'default', logo_file: { light: INST, dark: null } };
const installerIn = (p: Page, where: string) => p.locator(`sw-app ${where} sw-brand[kind="installer"] img`);
const card = (p: Page) => p.locator('sw-app system-brand-installer');
// the shell's own installer logo: the installer card's previews (on the General settings screen that INNER opens) are `decorative`
const shellInstaller = (p: Page) => p.locator('sw-app sw-brand[kind="installer"]:not([decorative])');

test.describe('LOGO-INSTALLER-2590 shell placement (desktop / tablet strip)', () => {
  test.beforeEach(({}, info) => {
    test.skip(info.project.name === 'mobile', 'the strip is desktop / tablet only; the phone home row has its own test');
  });

  test('default (a profile saved before 2.59): beside the developer logo, on an inner screen too', async ({ page }) => {
    await boot(page, ON);
    await expect(installerIn(page, '[data-lead-brand]')).toBeVisible();
    await expect(shellInstaller(page)).toHaveAttribute('data-installer-slot', 'company');
  });

  test('beside the SmplWise logo: in the corner row next to it, not at the start of the row, whatever the developer logo side', async ({ page }) => {
    for (const side of ['start', 'end'] as const) {
      await boot(page, { ...ON, placement: 'with_product' }, INNER, side);
      await expect(installerIn(page, '[data-brand-strip]')).toBeVisible();
      await expect(page.locator('sw-app [data-lead-brand]')).toHaveCount(0); // no developer logo here: the start row stays empty
      // the installer logo is the SmplWise logo's immediate neighbour
      const next = await page.locator('sw-app [data-brand-strip] sw-brand[kind="installer"]').evaluate((el) => el.nextElementSibling?.getAttribute('kind'));
      expect(next, side).toBe('product');
      await expect(page.locator('sw-app [data-brand-strip] .bsep')).toHaveCount(1);
    }
  });

  test('sign-in and home only: no installer logo on an inner screen, the logo on the home screen', async ({ page }) => {
    await boot(page, { ...ON, screens: 'signin_home' }, INNER);
    await expect(shellInstaller(page)).toBeHidden();
    await expect(page.locator('sw-app [data-lead-brand]')).toHaveCount(0); // no developer logo and no installer logo here: no start row
    await expect(page.locator('sw-app [data-brand-strip] sw-brand[kind="product"]')).toBeVisible(); // SmplWise stays
    await boot(page, { ...ON, screens: 'signin_home' }, HOME);
    await expect(installerIn(page, ':is([data-brand-strip], [data-lead-brand])')).toBeVisible();
  });
});

test.describe('LOGO-INSTALLER-2590 phone home row', () => {
  test('the installer logo follows its placement inside the home row', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'the phone row only');
    await boot(page, { ...ON, placement: 'with_product', screens: 'signin_home' }, HOME);
    const row = page.locator('sw-app [data-home-brand]');
    await expect(row.locator('sw-brand[kind="installer"] img')).toBeVisible();
    const order = await row.evaluate((el) => [...el.children].map((c) => (c.classList.contains('sp') ? 'sp' : c.getAttribute('kind'))));
    expect(order).toEqual(['company', 'sp', 'installer', 'product']);
    await boot(page, ON, HOME);
    const order2 = await page.locator('sw-app [data-home-brand]').evaluate((el) => [...el.children].map((c) => (c.classList.contains('sp') ? 'sp' : c.getAttribute('kind'))));
    expect(order2).toEqual(['company', 'installer', 'sp', 'product']);
  });
});

test.describe('LOGO-INSTALLER-2590 settings card', () => {
  test('the placement tab: two keys with a one-line hint each, a live preview, no scroll; the draft saves', async ({ page }, info) => {
    test.skip(info.project.name === 'tablet', 'two widths are enough');
    await boot(page, null);
    await expect(card(page)).toBeVisible();
    await card(page).locator('[data-wl-tab="place"]').click();
    await settle(page);
    const overflow = await card(page).evaluate((el) => {
      const panel = el.shadowRoot!.querySelector('[data-wl-panel="place"]') as HTMLElement;
      return { y: panel.scrollHeight - panel.clientHeight, x: panel.scrollWidth - panel.clientWidth, card: el.scrollWidth - el.clientWidth };
    });
    expect(overflow.y).toBeLessThanOrEqual(1);
    expect(overflow.x).toBeLessThanOrEqual(1);
    expect(overflow.card).toBeLessThanOrEqual(1);
    await expect(card(page).locator('[data-wl-placement-hint]')).toHaveText('הלוגו מוצג לצד לוגו היזם ועובר איתו לצד שנבחר לו');
    await expect(card(page).locator('[data-wl-screens-hint]')).toHaveText('הלוגו מוצג בכניסה ובכל מסכי המערכת');
    const bar = (where: string) => card(page).locator(`[data-wl-bar="${where}"]:visible`);
    await expect(bar('home')).toHaveAttribute('data-slot', 'company');
    await expect(bar('inner')).toHaveAttribute('data-slot', 'company');
    // demo mode is editable without a stored read (isApi() is false)
    await card(page).locator('[data-wl-placement] [data-placement="with_product"]').click();
    await card(page).locator('[data-wl-screens] [data-screens="signin_home"]').click();
    await expect(card(page).locator('[data-wl-placement-hint]')).toContainText('בפינה, לצד הלוגו של SmplWise');
    await expect(card(page).locator('[data-wl-screens-hint]')).toHaveText('הלוגו מוצג רק בכניסה ובמסך הבית - לא במסכים הפנימיים');
    await expect(bar('home')).toHaveAttribute('data-slot', 'product');
    await expect(bar('inner')).toHaveAttribute('data-slot', 'none');
    await expect(bar('inner').locator('[data-wl-demo-installer]')).toHaveCount(0);
    // the shared store (and its cache) learns of the profile only while it is on
    await card(page).locator('[data-wl-tab="profile"]').click();
    await card(page).locator('[data-wl-enabled]').click();
    await card(page).locator('[data-wl-save]').click();
    await expect(card(page).locator('[data-wl-message]')).toBeVisible();
    await expect.poll(() => page.evaluate(() => {
      const c = JSON.parse(localStorage.getItem('sw.ui.brandlogo') ?? '{}').installer ?? {};
      return [c.placement, c.screens];
    })).toEqual(['with_product', 'signin_home']);
  });
});

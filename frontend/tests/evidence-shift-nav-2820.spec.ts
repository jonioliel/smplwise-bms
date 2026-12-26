import { expect, test, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { installGeneratorMock, url } from './generator-mocks';
import { settle } from './helpers/settle';

// SHIFT-NAV-2820: the shift as an area of the main menu, the old address, and the phone's bottom menu with "עוד" (fake data only).
//   SW_BASE_URL=http://127.0.0.1:<port>/ SW_SHOTS=<dir> npx playwright test tests/evidence-shift-nav-2820.spec.ts --workers=2
const OUT = process.env.SW_SHOTS;
const json = (route: Route, body: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
const PERMS = ['reports.shift', 'video.live', 'events.read', 'devices.read', 'media.read', 'access.read', 'energy.view', 'energy.manage', 'map.read', 'tickets.view'];
const AREAS = ['devices', 'security', 'shift', 'explore', 'multimedia', 'wiskey', 'infra', 'tickets'];

interface Opts { en?: boolean; dark?: boolean; oneRow?: boolean; pending?: boolean; perms?: string[]; order?: string[] }
async function install(page: Page, o: Opts = {}) {
  await page.emulateMedia({ colorScheme: o.dark ? 'dark' : 'light', reducedMotion: 'reduce' });
  await page.addInitScript((en) => {
    if (en) localStorage.setItem('sw.ui.lang', 'en');
  }, !!o.en);
  await installGeneratorMock(page, { perms: o.perms ?? PERMS, count: 1, modules: { tickets: true, shift: true } as unknown as { tickets: boolean } });
  await page.route('**/api/v1/me/prefs', (r) => json(r, { prefs: { 'nav.order': o.order ?? [], ...(o.en ? { 'ui.lang': 'en' } : {}) }, stored: o.order ? ['nav.order'] : [], updated_at: null }));
  await page.route('**/api/v1/settings', (r) => json(r, { settings: { 'ui.design': 'a', 'tickets.enabled': 'true', 'ui.mobile': { menu_one_row: !!o.oneRow } }, can_edit: false }));
  await page.route('**/api/v1/shift-handovers/pending', (r) => json(r, { enabled: true, pending: !!o.pending, latest_id: 'h1' }));
}
async function open(page: Page, at: string, dark = false) {
  await page.goto(url(at, 'classic', dark ? 'dark' : 'light'));
  await expect(page.locator('sw-app main')).toBeVisible({ timeout: 30_000 });
  await settle(page);
}
const shot = async (page: Page, name: string) => {
  if (!OUT) return;
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, `${name}-${test.info().project.name}.png`) });
};
const phone = () => test.info().project.name === 'mobile';
const menu = (page: Page) => page.locator(phone() ? 'sw-app nav.bottom' : 'sw-app nav:not(.bottom)');
const drawn = (page: Page, where: string) => page.locator(`sw-app ${where} a[data-nav]`).evaluateAll((l) => l.filter((x) => (x as HTMLElement).offsetParent !== null).map((x) => x.getAttribute('data-nav')));
const more = (page: Page) => page.locator('sw-app nav.bottom [data-nav-more]');
const sheet = (page: Page) => page.locator('sw-app nav.moreareas');

for (const v of [{ name: 'he-light' }, { name: 'he-dark', dark: true }, { name: 'en-light', en: true }, { name: 'en-dark', en: true, dark: true }] as (Opts & { name: string })[]) {
  test(`the shift area in the menu: ${v.name}`, async ({ page }) => {
    await install(page, { ...v, pending: true });
    await open(page, '/shift/now', v.dark);
    await expect(page.locator('sw-app live-shift')).toBeVisible();
    const link = menu(page).locator('a[data-nav="shift"]').first();
    await expect(link).toHaveAttribute('aria-current', 'page');
    await expect(link).toContainText(v.en ? 'Shift' : 'משמרת');
    await expect(link.locator('[data-nav-dot="shift"]')).toHaveAttribute('aria-label', /.+/);
    await shot(page, `nav-${v.name}`);
    if (!phone()) return;
    expect(await drawn(page, 'nav.bottom')).toEqual(AREAS.slice(0, 5));
    await more(page).click();
    await expect(sheet(page).locator('a')).toHaveCount(3);
    await settle(page);
    await shot(page, `more-${v.name}`);
  });
}

test('an old link opens the shift at its new address, with its query', async ({ page }) => {
  await install(page);
  await open(page, '/live/shift?period=previous');
  await expect(page).toHaveURL(/#\/shift\/now\?period=previous$/);
  await expect(page.locator('sw-app live-shift')).toBeVisible();
});

test('the live pages have no shift tab, and without the permission the area is not there', async ({ page }) => {
  await install(page);
  await open(page, '/live/wall');
  await expect(page.locator("sw-app a[href='#/live/shift']")).toHaveCount(0);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await install(page, { perms: PERMS.filter((p) => p !== 'reports.shift') });
  await page.goto('about:blank');
  await open(page, '/devices/building');
  await expect(page.locator('sw-app a[data-nav="security"]').first()).toBeAttached();
  await expect(page.locator('sw-app a[data-nav="shift"]')).toHaveCount(0);
});

test('phone: "more" works by keyboard and Back, marks its area, and carries the mark of what it hides', async ({ page }) => {
  test.skip(!phone(), 'the bottom menu is the phone\'s');
  // the user put the shift last: it stands behind "more" with its waiting handover
  await install(page, { pending: true, order: ['devices', 'security', 'explore', 'multimedia', 'wiskey', 'infra', 'tickets', 'shift'] });
  await open(page, '/devices/building');
  await expect(more(page).locator('[data-nav-dot="shift"]')).toBeVisible();
  const box = (await more(page).boundingBox())!;
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  await more(page).focus();
  await page.keyboard.press('Enter');
  await expect(sheet(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet(page)).toBeHidden();
  await expect(more(page)).toHaveAttribute('aria-expanded', 'false');
  await expect(more(page)).toBeFocused();
  await more(page).click();
  await expect(sheet(page)).toBeVisible();
  await page.goBack();
  await expect(sheet(page)).toBeHidden();
  await expect(page).toHaveURL(/#\/devices\/building/);
  await more(page).click();
  await settle(page);
  for (const b of await sheet(page).locator('a').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await sheet(page).locator('a[data-nav="shift"]').click();
  await expect(page).toHaveURL(/#\/shift\/now$/);
  await expect(sheet(page)).toBeHidden();
  await expect(more(page)).toHaveAttribute('aria-current', 'page');
  await page.goBack();
  await expect(page).toHaveURL(/#\/devices\/building/);
});

test('phone: the setting puts every area in one row that fits 390 and 320 px', async ({ page }) => {
  test.skip(!phone(), 'the bottom menu is the phone\'s');
  await install(page, { oneRow: true });
  await open(page, '/shift/now');
  expect(await drawn(page, 'nav.bottom')).toEqual(AREAS);
  await expect(more(page)).toHaveCount(0);
  await shot(page, 'one-row');
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await settle(page);
    expect(await page.evaluate(() => document.scrollingElement!.scrollWidth - innerWidth), `${width}`).toBeLessThanOrEqual(0);
  }
});

test('phone 320 px: the default bar fits', async ({ page }) => {
  test.skip(!phone(), 'the bottom menu is the phone\'s');
  await install(page, { en: true });
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page, '/shift/now');
  expect(await page.evaluate(() => document.scrollingElement!.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  for (const k of await page.locator('sw-app nav.bottom a[data-nav], sw-app nav.bottom button').all()) {
    const b = (await k.boundingBox())!;
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(320);
  }
  await shot(page, 'bar-320');
});

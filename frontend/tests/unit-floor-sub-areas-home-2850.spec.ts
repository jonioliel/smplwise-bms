import { expect, test, type Locator, type Page } from '@playwright/test';
import { FLOOR1, IDS, NO_SUB, PC, PHONE, S1, S2, nameOf, open } from './floor-sub-areas-2850-mocks';
import { settle } from './helpers/settle';

// FLOOR-SUBAREAS-2850, first stage, part A (the home screen, the room, the list of the lights). RED until the screens are written; the cases of a
// floor that is not divided are green before and after. The contract is in floor-sub-areas-2850-mocks.ts.
//   npx playwright test -c playwright.unit.config.ts tests/unit-floor-sub-areas-home-2850.spec.ts --workers=1
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem', actionTimeout: 10_000 });
test.setTimeout(120_000);

const roomsIn = (l: Locator) => l.locator('[data-area-row]:visible').evaluateAll((els) => els.map((e) => e.getAttribute('data-area-row')!));
const tilesIn = (l: Locator) => l.locator('a[data-area]:visible').evaluateAll((els) => els.map((e) => e.getAttribute('data-area')!));
const sorted = (ids: readonly string[]) => [...ids].sort();
const treeOf = (page: Page) => page.locator('[data-devices-tree]');
const card = (page: Page) => page.locator('[data-floor-card="f2"]');
const pick = (page: Page, id: string) => treeOf(page).locator(`[data-tree-select="${id}"]`).click();
const layout = (page: Page, kind: 'cards' | 'tiles') => page.addInitScript((k) => localStorage.setItem('sw.devices.layout', k), kind);
/** Whatever turns off or on more than one device at once, on the card and in the open list. */
const FLOOR_OFF = '[data-floor-off], [data-floor-menu]';

test.describe('desktop', () => {
  test.use(PC);

  test('a floor that is not divided looks as today: its rooms in their own order, no heading', async ({ page }) => {
    await layout(page, 'cards');
    await open(page, '/devices/building', { division: null });
    const floor = treeOf(page).locator('[data-tree-floor="f2"]');
    await expect(floor.locator('[data-area-row="r17"]')).toBeVisible();
    expect(await roomsIn(floor)).toEqual(IDS);
    await pick(page, 'f2');
    expect(await roomsIn(card(page))).toEqual(IDS);
    await expect(card(page).locator(FLOOR_OFF)).toHaveCount(1);
    await expect(page.locator('[data-tree-sub], [data-card-sub], [data-tile-sub], [data-tree-sub-none]')).toHaveCount(0);
    await expect(page.locator('devices-building')).not.toContainText(NO_SUB);
  });

  test('beside a divided floor, the floor that is not divided looks as today', async ({ page }) => {
    await layout(page, 'cards');
    await open(page, '/devices/building');
    await expect(treeOf(page).locator('[data-tree-sub="s1"]')).toBeVisible();
    const floor = treeOf(page).locator('[data-tree-floor="f1"]');
    expect(await roomsIn(floor)).toEqual(FLOOR1.map(([id]) => id));
    await expect(floor.locator('[data-tree-sub], [data-tree-sub-none]')).toHaveCount(0);
  });

  test('the tree: the sub-areas come closed, a room without one stays in sight, and an open one lists its rooms by number', async ({ page }) => {
    await layout(page, 'cards');
    await open(page, '/devices/building');
    const floor = treeOf(page).locator('[data-tree-floor="f2"]');
    await expect(floor.locator('[data-tree-sub]')).toHaveCount(2);
    await expect(floor.locator('[data-tree-sub="s1"]')).toContainText(S1.name);
    await expect(floor.locator('[data-tree-sub-none]')).toHaveText(NO_SUB);
    expect(sorted(await roomsIn(floor))).toEqual(['balcony', 'office']);
    await floor.locator('[data-tree-sub-fold="s2"]').click();
    expect((await roomsIn(floor)).filter((id) => id.startsWith('r'))).toEqual(['r17', 'r18', 'r19']);
    await floor.locator('[data-tree-sub-fold="s1"]').click();
    expect(sorted(await roomsIn(floor)), 'every room once').toEqual(sorted(IDS));
  });

  test('what the person opened is open the next time', async ({ page }) => {
    await layout(page, 'cards');
    await open(page, '/devices/building');
    const fold = (id: string) => treeOf(page).locator(`[data-tree-sub-fold="${id}"]`);
    await fold('s1').click();
    await page.reload();
    await expect(fold('s1')).toHaveAttribute('aria-expanded', 'true', { timeout: 45_000 });
    await expect(fold('s2')).toHaveAttribute('aria-expanded', 'false');
  });

  test('the card of the floor: the sub-areas come closed, the rooms in none stay in sight, and open ones list every room once', async ({ page }) => {
    await layout(page, 'cards');
    await open(page, '/devices/building');
    await pick(page, 'f2');
    await expect(card(page).locator('[data-card-sub]')).toHaveCount(2);
    await expect(card(page)).toContainText(NO_SUB);
    expect(sorted(await roomsIn(card(page)))).toEqual(['balcony', 'office']);
    for (const id of ['s1', 's2']) await card(page).locator(`[data-card-sub="${id}"]`).click();
    expect(sorted(await roomsIn(card(page)))).toEqual(sorted(IDS));
    await expect(treeOf(page).locator('[data-tree-sub-fold="s1"]'), 'one memory for the tree and the card').toHaveAttribute('aria-expanded', 'true');
  });

  test('the tiles: the sub-areas come closed, the rooms in none are last and in sight, and open ones show every room once', async ({ page }) => {
    await layout(page, 'tiles');
    await open(page, '/devices/building');
    const floor = page.locator('section[data-floor="f2"]');
    await expect(floor.locator('[data-tile-sub]')).toHaveCount(3);
    expect(await floor.locator('[data-tile-sub]').evaluateAll((els) => els.map((e) => e.getAttribute('data-tile-sub')))).toEqual(['s1', 's2', 'none']);
    expect(sorted(await tilesIn(floor))).toEqual(['balcony', 'office']);
    for (const id of ['s1', 's2']) await floor.locator(`[data-tile-sub="${id}"] [aria-expanded]`).click();
    expect(sorted(await tilesIn(floor))).toEqual(sorted(IDS));
    await page.reload();
    await expect(floor.locator('[data-tile-sub="s1"] a[data-area]'), 'open the next time too').toHaveCount(2, { timeout: 45_000 });
  });

  test('the tiles of a floor that is not divided look as today', async ({ page }) => {
    await layout(page, 'tiles');
    await open(page, '/devices/building', { division: null });
    const floor = page.locator('section[data-floor="f2"]');
    await expect(floor.locator('a[data-area="r17"]')).toBeVisible();
    expect(await tilesIn(floor)).toEqual(IDS);
    await expect(floor.locator('[data-tile-sub]')).toHaveCount(0);
  });

  test('a chosen sub-area: only its rooms, and nothing there turns off the whole floor; the floor chosen again has its button back', async ({ page }) => {
    await layout(page, 'cards');
    await open(page, '/devices/building');
    await pick(page, 's1');
    await expect(card(page)).toContainText(S1.name);
    expect(await roomsIn(card(page))).toEqual(['r12', 'r13']);
    await expect(card(page).locator(FLOOR_OFF), 'hidden, not disabled').toHaveCount(0);
    await pick(page, 'f2');
    await expect(card(page).locator(FLOOR_OFF)).toHaveCount(1);
    await expect(card(page).locator('[data-card-sub]')).toHaveCount(2);
  });

  for (const [where, id, rooms] of [['the whole floor', 'f2', IDS], ['a sub-area', 's1', ['r12', 'r13']]] as const)
    test(`the list of the lights of ${where}: ${id === 'f2' ? 'every room, with the button for all of them' : 'only its rooms, one by one, without a button for all of them'}`, async ({ page }) => {
      await layout(page, 'cards');
      await open(page, '/devices/building');
      await pick(page, id);
      await card(page).locator('[data-floor-chip="lights"]').click();
      const panel = page.locator('devices-tiles-panel');
      await expect(panel.locator('.row[data-entity]').first()).toBeVisible();
      expect(sorted(await panel.locator('.row[data-entity]').evaluateAll((els) => els.map((e) => e.getAttribute('data-entity')!)))).toEqual(sorted(rooms.map((r) => `light.${r}`)));
      const all = panel.locator('[data-master]'); // one button or two, by the setting
      if (id === 'f2') await expect(all.first()).toBeVisible();
      else await expect(all, 'hidden, not disabled').toHaveCount(0);
      await expect(panel.locator('.row[data-entity="light.r12"] [data-control="power"]'), 'one light is still operated').toHaveCount(1);
    });

  test('the room: its place names the sub-area, and the list of rooms is grouped with every room once', async ({ page }) => {
    await open(page, '/devices/areas/r12');
    const nav = page.locator('devices-area-nav');
    await expect(nav.locator('[data-crumb="area"]')).toContainText(nameOf('r12'));
    await expect(nav).toContainText(S1.name);
    await nav.locator('[data-crumb="area"]').click();
    const menu = nav.locator('[data-nav-menu="area"]');
    await expect(menu).toContainText(S2.name);
    await expect(menu).toContainText(NO_SUB);
    expect(sorted(await menu.locator('[data-nav-option]').evaluateAll((els) => els.map((e) => e.getAttribute('data-nav-option')!)))).toEqual(sorted(IDS));
  });

  for (const [what, division, id] of [['of a floor that is not divided', null, 'r12'], ['without a sub-area', undefined, 'balcony']] as const)
    test(`a room ${what}: its place names no sub-area`, async ({ page }) => {
      await open(page, `/devices/areas/${id}`, division === null ? { division } : {});
      const nav = page.locator('devices-area-nav');
      await expect(nav.locator('[data-crumb="area"]')).toContainText(nameOf(id));
      await expect(nav.locator('[data-nav-picks]')).not.toContainText(S1.name);
      await expect(nav.locator('[data-nav-picks]')).not.toContainText(NO_SUB);
    });
});

test.describe('phone', () => {
  test.use(PHONE);

  test('a floor that is not divided: the sheet lists its rooms as today', async ({ page }) => {
    await open(page, '/devices/building', { division: null });
    await page.locator('[data-phone-tree]').click();
    const floor = page.locator('[data-tree-sheet] [data-tree-floor="f2"]');
    await expect(floor.locator('[data-area-row="r17"]')).toBeVisible();
    expect(await roomsIn(floor)).toEqual(IDS);
    await expect(floor.locator('[data-tree-sub]')).toHaveCount(0);
  });

  test('the sheet lists the sub-areas; choosing one closes it and shows only its rooms, without a button that turns off the floor', async ({ page }) => {
    await layout(page, 'cards');
    await open(page, '/devices/building');
    await page.locator('[data-phone-tree]').click();
    const sheet = page.locator('[data-tree-sheet]');
    await expect(sheet.locator('[data-tree-sub]')).toHaveCount(2);
    await expect(sheet.locator('[data-area-row="balcony"]')).toBeVisible();
    await sheet.locator('[data-tree-select="s1"]').click();
    await expect(sheet).toHaveCount(0);
    expect(await roomsIn(card(page))).toEqual(['r12', 'r13']);
    await expect(card(page).locator(FLOOR_OFF)).toHaveCount(0);
    await settle(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });
});

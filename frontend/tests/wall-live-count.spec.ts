import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { inPageCheck, summarize, type Finding } from './layout-guard';
import { mockWall, openWall, R1, VISIBLE } from './wall-count-mock';
import { countOptions, pickCols, pickCount } from './wall-count-helpers';
import { openWallMenu, pickWallArea } from './helpers/wall-menu';

// LV1 (owner request 2026-10-05): the live wall chooses HOW MANY cameras it shows - a ladder cut off at the cameras the user may see
// (all recorders; a disabled camera and a disabled recorder's cameras do not count) plus "הכול" - and the columns picker is the shared
// compact sw-dropdown. Mock layer, no backend. The stream budget is untouched (snapshots only here: can_view_live=false).
//   ~/run_remote.sh spec <branch> tests/wall-live-count.spec.ts            (all three projects)
// SW_SHOTS=<dir> saves the after screenshots (outside docs/: run_remote resets docs/ at the end).
// CAMWALL-REDESIGN-2630 (owner, 10.12): the ladder is the density keys 12 / 20 / 30 / 42 / "all" cut at the cameras shown; the columns
// moved into "עוד" (a native select there), the recorder filter into the area dropdown (`r:<id>`) / the side tree.
const SHOTS = process.env.SW_SHOTS ?? '';
const LADDER = ['12', '20', 'all'];
const tiles = (page: Page) => page.locator('live-wall sw-camera-tile[data-cam]');
const isPhone = (page: Page) => page.viewportSize()!.width < 768;

/** The ids offered by the count control of this width (a native select on a phone, the density keys elsewhere - CAMWALL-REDESIGN-2630). */
async function offered(page: Page): Promise<string[]> {
  if (isPhone(page)) return page.locator('live-wall [data-wall-count-select] option').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value).filter(Boolean));
  return countOptions(page);
}

const densityValue = (page: Page) => page.locator('live-wall sw-segmented[data-wall-density]').evaluate((el) => (el as HTMLElement & { value: string }).value);

async function chooseCount(page: Page, id: string) {
  if (isPhone(page)) await page.locator('live-wall [data-wall-count-select]').selectOption(id);
  else await pickCount(page, id);
}

test('the ladder stops below the visible total and ends with "all"; the count is remembered', async ({ page }, info) => {
  await mockWall(page, { count: '6' });
  await openWall(page, 12); // CAMWALL-REDESIGN-2630: an older stored 6 shows the next key up (12); nothing is rewritten
  expect(await offered(page), 'steps below 24 (the disabled camera and the disabled recorder are not counted) + all').toEqual(LADDER);
  if (!isPhone(page)) expect(await densityValue(page)).toBe('12');
  expect(await page.evaluate(() => localStorage.getItem('sw.wall.count'))).toBe('6');
  await chooseCount(page, '20');
  await expect(tiles(page)).toHaveCount(20);
  expect(await page.evaluate(() => localStorage.getItem('sw.wall.count'))).toBe('20');
  await chooseCount(page, 'all');
  await expect(tiles(page)).toHaveCount(VISIBLE);
  expect(await page.evaluate(() => localStorage.getItem('sw.wall.count'))).toBe('all');
  await page.reload();
  await expect(tiles(page)).toHaveCount(VISIBLE, { timeout: 15_000 });
  // nothing sideways; the rows beyond the screen scroll vertically instead of being squeezed away
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  if (isPhone(page)) {
    const first = (await tiles(page).first().boundingBox())!;
    expect(first.width, 'phone tiles stay readable').toBeGreaterThanOrEqual(140);
    const last = (await tiles(page).last().boundingBox())!;
    expect(last.y + last.height, 'the last tile is below the first screen: a phone scrolls to reach it').toBeGreaterThan(page.viewportSize()!.height);
  }
  if (SHOTS) {
    fs.mkdirSync(SHOTS, { recursive: true });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: path.join(SHOTS, `after-${info.project.name}-all.png`) });
  }
});

test('a stored count above the total means "all"', async ({ page }) => {
  await mockWall(page, { count: '40' });
  await openWall(page, VISIBLE);
  if (isPhone(page)) await expect(page.locator('live-wall [data-wall-count-select]')).toHaveValue('all');
  else expect(await densityValue(page)).toBe('all');
});

test('the recorder filter re-cuts the ladder to that recorder', async ({ page }) => {
  await mockWall(page, { count: 'all' });
  await openWall(page, VISIBLE);
  await pickWallArea(page, 'r:r1');
  await expect(tiles(page)).toHaveCount(R1);
  // CAMWALL-REDESIGN-2630: 10 cameras are one page of every key - no density control at all
  expect(await offered(page)).toEqual([]);
  await pickWallArea(page, 'r:r2');
  // the stored "all" holds: the 14 cameras of the second recorder on one page; the keys are cut to 12 and "all"
  await expect(tiles(page)).toHaveCount(14);
  expect(await offered(page)).toEqual(['12', 'all']);
});

test('the columns picker is in "עוד" (CAMWALL-REDESIGN-2630); the old chip row and the toolbar dropdown are gone', async ({ page }, info) => {
  await mockWall(page, { count: '12' });
  await openWall(page, 12);
  await expect(page.locator('live-wall .colbtn')).toHaveCount(0);
  await expect(page.locator('live-wall [data-wall-cols-row]')).toHaveCount(0);
  await expect(page.locator('live-wall sw-dropdown[data-wall-cols-dd]')).toHaveCount(0);
  const menu = await openWallMenu(page);
  const sel = menu.locator('select[data-wall-cols-select]');
  await expect(sel).toHaveCount(1);
  const box = (await sel.boundingBox())!;
  expect(box.height, 'a compact control').toBeLessThanOrEqual(48);
  await page.keyboard.press('Escape');
  await pickCols(page, 3);
  await expect(page.locator('live-wall .grid')).toHaveAttribute('data-wall-cols', '3');
  await expect(page.locator('live-wall .grid')).toHaveAttribute('data-wall-cols-manual', '');
  expect(await page.evaluate(() => localStorage.getItem('sw.wall.cols'))).toBe('3');
  await page.reload();
  await expect(tiles(page)).toHaveCount(12, { timeout: 15_000 });
  await expect(page.locator('live-wall .grid')).toHaveAttribute('data-wall-cols', '3');
  await pickCols(page, 0);
  await expect(page.locator('live-wall .grid')).not.toHaveAttribute('data-wall-cols-manual', '');
  if (SHOTS) {
    fs.mkdirSync(SHOTS, { recursive: true });
    await page.screenshot({ path: path.join(SHOTS, `after-${info.project.name}-cols.png`) });
    await openWallMenu(page);
    await page.screenshot({ path: path.join(SHOTS, `after-${info.project.name}-cols-open.png`) });
  }
});

test('the phone: "עוד" is a sheet and its columns are the phone\'s own picker (CAMWALL-REDESIGN-2630)', async ({ page }) => {
  test.skip(!isPhone(page), 'phone only');
  await mockWall(page, { count: '12' });
  await openWall(page, 12);
  const menu = await openWallMenu(page);
  await expect(menu.locator('select[data-wall-cols-select]')).toBeVisible();
  // the sheet slides up from the bottom edge: measured once it has arrived
  await expect.poll(async () => { const b = (await menu.boundingBox())!; return b.y + b.height; }, { message: 'inside the window' }).toBeLessThanOrEqual(page.viewportSize()!.height + 1);
});

// the layout guard at 320 / 390 / 1440 over the wall (toolbar and grid), closed and with the columns list open
test('layout guard: 320 / 390 / 1440, closed and open', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'sets its own widths');
  await mockWall(page, { count: 'all' });
  await openWall(page, VISIBLE);
  const out: Finding[] = [];
  for (const w of [320, 390, 1440]) {
    await page.setViewportSize({ width: w, height: w <= 480 ? 844 : 900 });
    await page.waitForTimeout(500);
    out.push(...(await page.evaluate(inPageCheck, { ctx: `wall ${w} closed`, roots: ['live-wall'] })).filter((f) => ['escape', 'overflow'].includes(f.cls)));
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${w}: no sideways scroll`).toBeLessThanOrEqual(0);
    await openWallMenu(page);
    await page.waitForTimeout(350);
    out.push(...(await page.evaluate(inPageCheck, { ctx: `wall ${w} open`, roots: ['live-wall'], skip: '.grab' })).filter((f) => ['escape', 'overflow'].includes(f.cls)));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
  }
  const s = summarize(out);
  expect(s.lines, JSON.stringify(s.byCls)).toEqual([]);
});

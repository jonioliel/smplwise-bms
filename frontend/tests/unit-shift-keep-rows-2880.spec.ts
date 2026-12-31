import { expect, test, type Locator, type Page } from '@playwright/test';
import { ORIGIN, serveApp } from './helpers/whole-app';
import { NOW, installShiftArea, type AreaMock, type AreaOpts } from './shift-area-mocks';

// SCREEN-FIXES-2880: a screen of the shift area that is turned, or is given another height, still shows the row that was the first on the page, and turning it back
// shows the page that was there. The whole application on a mocked page; the names are invented.
//   npx playwright test -c playwright.unit.config.ts tests/unit-shift-keep-rows-2880.spec.ts --workers=1
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
test.setTimeout(120_000);
type Size = readonly [number, number];
const size = (page: Page, [width, height]: Size) => page.setViewportSize({ width, height });

/** What the list shows, once it has measured itself: every row is whole in its box (one row stays also when it is higher), and it is the same for ten frames. */
async function shown(list: Locator, rows = ':scope > *'): Promise<string[]> {
  let now: string[] = [];
  await expect.poll(async () => {
    now = await list.evaluate(async (box, rows) => {
      const drawn = () => [...box.querySelectorAll<HTMLElement>(rows)].map((r) => r.dataset['person'] ?? r.dataset['team'] ?? (r.textContent ?? '').replace(/\s+/g, ' ').trim());
      const was = drawn();
      for (let i = 0; i < 10; i++) await new Promise((done) => requestAnimationFrame(done));
      const end = box.getBoundingClientRect().bottom + 1, all = [...box.querySelectorAll(rows)];
      const whole = !box.matches('[data-fit]') || all.length === 1 || all.every((r) => r.getBoundingClientRect().bottom <= end);
      return whole && drawn().join('|') === was.join('|') ? was : [];
    }, rows).catch(() => []);
    return now.length;
  }, { message: 'the list measured itself, and is not empty' }).toBeGreaterThan(0);
  return now;
}
async function open(page: Page, at: Size, address: string, o: AreaOpts): Promise<AreaMock> {
  await size(page, at);
  await serveApp(page, NOW);
  const mock = await installShiftArea(page, o);
  await page.goto(`${ORIGIN}/?scheme=light#/shift/${address}`);
  return mock;
}
/** Turns the page of a list once and says what it shows then. */
async function next(card: Locator, list: Locator, rows?: string): Promise<string[]> {
  const was = await shown(list, rows);
  await card.locator('[data-pager-next]:enabled').first().click();
  await expect.poll(async () => (await shown(list, rows)).join('|'), { message: 'the next page is drawn' }).not.toBe(was.join('|'));
  return shown(list, rows);
}
/** `to` and back: the first row is still seen, and then the page that was there. */
async function turn(page: Page, from: Size, to: Size, list: Locator, before: string[], rows?: string) {
  await size(page, to);
  await expect.poll(async () => shown(list, rows), { message: 'the first row is still seen' }).toContain(before[0]);
  await size(page, from);
  await expect.poll(async () => shown(list, rows), { message: 'turned back: the page that was there' }).toEqual(before);
}

const TURNS: readonly (readonly [string, Size, Size])[] = [
  ['a phone is turned', [390, 844], [844, 390]],
  ['a tablet is turned', [768, 1024], [1024, 768]],
  ['a window is lower', [1440, 900], [1440, 560]],
  ['a window is higher', [1440, 560], [1440, 900]],
];
for (const [name, a, b] of TURNS)
  test(`the team: ${name}`, async ({ page }) => {
    await open(page, a, 'team', {});
    const card = page.locator('[data-people]'), list = card.locator('[data-fit]');
    await expect(list).toBeVisible({ timeout: 45_000 });
    await turn(page, a, b, list, await next(card, list));
  });

for (const [screen, id, low] of [['now', 'mates', 700], ['board', 'missing', 560]] as const)
  test(`${screen}: the list "${id}" in a lower window`, async ({ page }) => {
    await open(page, [1440, 900], screen, { worst: true });
    const list = page.locator(`[data-fit="${id}"]`), card = page.locator('section', { has: list });
    await expect(list).toBeVisible({ timeout: 45_000 });
    await turn(page, [1440, 900], [1440, low], list, await next(card, list));
  });

const week = (page: Page) => page.locator('section[data-week]');
for (const [name, a, b] of [['a window is lower', [1440, 900], [1440, 560]], ['a tablet is turned, and one team is shown', [1366, 1024], [1024, 1366]]] as const)
  test(`the week of the board: ${name}`, async ({ page }) => {
    await open(page, a, 'board', { worst: true });
    await expect(week(page)).toBeVisible({ timeout: 45_000 });
    await turn(page, a, b, week(page), await next(week(page), week(page), '.tname'), '.tname');
  });

test('rows that are gone since: the nearest page, and never an empty one', async ({ page }) => {
  const mock = await open(page, [1440, 900], 'board', { worst: true });
  await expect(week(page)).toBeVisible({ timeout: 45_000 });
  const list = page.locator('[data-fit="missing"]'), card = page.locator('section', { has: list });
  await next(card, list);
  const before = await next(week(page), week(page), '.tname');
  // the first team of the page is closed by somebody else: the one after it takes its place
  mock.teams.splice(mock.teams.findIndex((t) => t.id === before[0]), 1);
  await page.clock.runFor(61_000);
  await expect.poll(async () => shown(week(page), '.tname')).not.toContain(before[0]);
  if (before[1]) expect(await shown(week(page), '.tname')).toContain(before[1]);
  // most of them: what is left is on the screen, in both lists
  mock.teams.splice(2);
  await page.clock.runFor(61_000);
  await expect.poll(async () => (await shown(week(page), '.tname')).at(-1)).toBe(mock.teams.at(-1)!.id);
  if (await list.count()) expect((await shown(list)).length).toBeGreaterThan(0);
});

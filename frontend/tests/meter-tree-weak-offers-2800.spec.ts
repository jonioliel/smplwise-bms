import { test, expect, type Page } from '@playwright/test';
import { installElectricityMock, PERMS, url } from './electricity-mocks';
import type { MeterFeed } from '../src/api/electricity-control';

// METER-TREE-ONLY-MAIN-2800: "take all suggestions" never takes what rests only on there being one main meter before the person saw how many meters
// move, which, and under which one. The building is invented.

const SCREEN = 'sw-app elec-settings-meter-tree';
const ASK = 'sw-confirm-dialog';
const feed = (id: string, name: string, more: Partial<MeterFeed> = {}): MeterFeed => ({ meter_id: id, name, status: 'active', main: false, place: null, parent_id: null, placed: false, suggested_parent_id: null, suggestion: null, ...more });
const units = (n: number, why: MeterFeed['suggestion'], under: string): MeterFeed[] => Array.from({ length: n }, (_, i) => feed(`u${i + 1}`, `יחידה ${i + 1}`, { suggested_parent_id: under, suggestion: why }));
const at = (building: string): MeterFeed['place'] => ({ floor_id: `${building}-1`, floor_name: 'קומה 1', building_id: building, building_name: building, unit_id: null, unit_label: null, unit_kind: null });
const MAIN = feed('main', 'לוח מיזוג גג', { main: true });

/** The screen over these meters, and every save that was sent. */
async function open(page: Page, items: MeterFeed[]) {
  const saves: { meter_id: string; parent_id: string | null }[][] = [];
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await installElectricityMock(page, { perms: PERMS.admin });
  await page.route('**/api/v1/energy/meter-tree', async (route) => {
    if (route.request().method() === 'PUT') {
      const sent = (route.request().postDataJSON() as { items: { meter_id: string; parent_id: string | null }[] }).items;
      saves.push(sent);
      const to = new Map(sent.map((i) => [i.meter_id, i.parent_id]));
      items = items.map((i) => (to.has(i.meter_id) ? { ...i, parent_id: to.get(i.meter_id) ?? null, placed: true, suggested_parent_id: null, suggestion: null } : i));
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ revision: saves.length, configured: saves.length > 0, editable: true, reason: null, items }) });
  });
  await page.goto(url('/system/infra/meter-tree'));
  await page.locator(`${SCREEN} [data-state="ready"]`).waitFor({ timeout: 60_000 });
  return saves;
}
const all = (page: Page) => page.locator(`${SCREEN} [data-tree-take-all]`);
const changes = (page: Page) => page.locator(`${SCREEN} [data-tree-changes]`);

test('proposals that rest only on the one main meter are shown before they are taken, and a refusal changes nothing', async ({ page }) => {
  const saves = await open(page, [MAIN, ...units(20, 'only_main', 'main')]);
  await expect(all(page)).toHaveText('קבלת כל ההצעות (21)');
  await all(page).click();
  const ask = page.locator(ASK);
  await expect(ask.getByText('לשייך 20 מונים ל"לוח מיזוג גג"?')).toBeVisible();
  await expect(ask).toContainText('אין בבניין מונה ראשי אחר');
  await expect(ask).toContainText('יחידה 1, יחידה 2');
  await expect(ask).toContainText('יחידה 12 ועוד 8');
  await expect(ask).not.toContainText('יחידה 13');
  await expect(ask).toContainText('"לוח מיזוג גג" עצמו יסומן כהזנה ראשית.');
  await expect(changes(page), 'nothing moved behind the question').toHaveCount(0);
  const box = await ask.locator('[data-confirm-ok]').boundingBox();
  expect(box && box.y + box.height <= (page.viewportSize()?.height ?? 0), 'the answer is on the screen without scrolling').toBe(true);
  await ask.locator('[data-confirm-cancel]').click();
  await expect(ask).toHaveCount(0);
  await expect(changes(page)).toHaveCount(0);
  await expect(all(page)).toHaveText('קבלת כל ההצעות (21)');

  await all(page).click();
  await ask.locator('[data-confirm-ok]').click();
  await expect(changes(page)).toHaveText('21 שינויים עוד לא נשמרו');
  expect(saves, 'taken is not saved').toEqual([]);
  await page.locator(`${SCREEN} [data-tree-save]`).click();
  await expect(page.locator(`${SCREEN} [data-saved]`)).toBeVisible();
  expect(saves.map((s) => [s.length, s.filter((i) => i.parent_id === 'main').length])).toEqual([[21, 20]]);
});

test('one meter, under a main meter that has its place: the question is about one, and says nothing of the main meter itself', async ({ page }) => {
  await open(page, [{ ...MAIN, placed: true }, ...units(1, 'only_main', 'main')]);
  await all(page).click();
  const ask = page.locator(ASK);
  await expect(ask.getByText('לשייך מונה אחד ל"לוח מיזוג גג"?')).toBeVisible();
  await expect(ask).not.toContainText('ועוד');
  await expect(ask).not.toContainText('עצמו');
  await ask.locator('[data-confirm-ok]').click();
  await expect(changes(page)).toHaveText('שינוי אחד עוד לא נשמר');
});

test('proposals that rest on the meter itself are taken as before, with no question', async ({ page }) => {
  await open(page, [{ ...MAIN, place: at('b1') }, feed('shops', 'לוח חנויות', { main: true, place: at('b1'), suggested_parent_id: 'main', suggestion: 'main_name' }), ...units(3, 'unit_kind', 'shops')]);
  await all(page).click();
  await expect(changes(page)).toHaveText('5 שינויים עוד לא נשמרו');
  await expect(page.locator(ASK)).toHaveCount(0);
});

for (const [where, second] of [['of another building', at('b2')], ['nobody said where', null]] as const) {
  test(`a second main meter, ${where}, is not put under the first one by its name before the person saw it`, async ({ page }) => {
    const main = feed('main', 'ראשי מבנה א', { main: true, place: at('b1') });
    await open(page, [main, feed('second', 'ראשי מבנה ב', { main: true, place: second, suggested_parent_id: 'main', suggestion: 'main_name' }), ...units(3, 'unit_kind', 'second')]);
    await all(page).click();
    const ask = page.locator(ASK);
    await expect(ask.getByText('לשייך מונה אחד ל"ראשי מבנה א"?')).toBeVisible();
    await expect(ask).toContainText('נשענת רק על השם');
    await expect(ask).toContainText('ראשי מבנה ב');
    await expect(ask).not.toContainText('אין בבניין מונה ראשי אחר');
    await ask.locator('[data-confirm-cancel]').click();
    await expect(ask).toHaveCount(0);
    await expect(changes(page)).toHaveCount(0);
    await all(page).click();
    await ask.locator('[data-confirm-ok]').click();
    await expect(changes(page)).toHaveText('5 שינויים עוד לא נשמרו');
  });
}

test('one proposal taken from its own row asks nothing: the row says which meter and why', async ({ page }) => {
  await open(page, [MAIN, ...units(3, 'only_main', 'main')]);
  await page.locator(`${SCREEN} [data-tree-row="u2"] [data-tree-offer]`).click();
  await expect(changes(page)).toHaveText('שינוי אחד עוד לא נשמר');
  await expect(page.locator(ASK)).toHaveCount(0);
});

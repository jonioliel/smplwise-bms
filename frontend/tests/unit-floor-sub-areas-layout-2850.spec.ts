import { expect, test, type Locator, type Page } from '@playwright/test';
import { settle } from './helpers/settle';
import { divided, IDS, json, open, PC, PHONE, tree, type Division, type Extra } from './floor-sub-areas-2850-mocks';

// FLOOR-SUBAREAS-2850: the layout editor on a divided floor that has no layout of its own yet. It works on the whole floor, exactly as on one that is
// not divided: every tile is picked, moved and hidden, and what was saved is there the next time.
//   npx playwright test -c playwright.unit.config.ts tests/unit-floor-sub-areas-layout-2850.spec.ts --workers=1
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
test.setTimeout(120_000);

type Item = { x: number; y: number; w: number; h: number; hidden: boolean };
type Saved = { layout: { v: number; cols: number; items: Record<string, Item> }; revision: number; updated_by: null; updated_at: string };
type Variant = 'desktop' | 'phone';
/** The layout that the mocked server keeps, and how many times it was written. */
const server = (first: Partial<Record<Variant, Saved>> = {}) => {
  const s = { desktop: null as Saved | null, phone: null as Saved | null, writes: 0, ...first };
  const record = () => ({ scope: 'building', id: 'main', desktop: s.desktop, phone: s.phone, can_edit: true });
  const extra: Extra = (p, route, url) => {
    if (!p.startsWith('devices/layouts/building/')) return null;
    const req = route.request();
    if (req.method() === 'PUT') {
      const b = req.postDataJSON() as { variant: Variant; revision: number; layout: Saved['layout'] };
      s[b.variant] = { layout: b.layout, revision: b.revision + 1, updated_by: null, updated_at: '2026-12-28T10:00:00+02:00' };
      s.writes++;
    }
    if (req.method() === 'DELETE') for (const v of ['desktop', 'phone'] as const) if ([v, 'all'].includes(url.searchParams.get('variant')!)) s[v] = null;
    return json(route, record());
  };
  return { s, extra };
};

const grid = (page: Page) => page.locator('[data-lay-grid="areas:f2"]');
const item = (page: Page, id: string) => page.locator(`.lay-item[data-lay-key="area:${id}"]`);
/** Where every room stands in the editor. The tile of what is in no room has the height of the moment. */
const places = (page: Page) => page.locator('.lay-edit[data-lay-key^="area:"]:not([data-lay-key="area:unassigned"])').evaluateAll((els) => Object.fromEntries(els.map((e) => [e.getAttribute('data-lay-key')!, e.getAttribute('data-lay-pos')!])));
const bar = (page: Page) => page.locator('devices-building [data-layout-bar]');

async function start(page: Page, division: Division | null, extra: Extra) {
  await page.addInitScript(() => { localStorage.setItem('sw.devices.layout', 'tiles'); });
  await open(page, '/devices/building', { division }, extra);
}
async function edit(page: Page) {
  await page.evaluate(() => { location.hash = '/devices/building?edit=1'; });
  await expect(bar(page)).toBeVisible();
  await settle(page);
}
/** The options of the screen are a drawer over the tiles of a small screen: closed first, as a person does. */
async function drawer(page: Page, open: boolean) {
  const key = page.locator('devices-building [data-home-drawer-toggle]');
  if ((await key.getAttribute('aria-expanded')) !== String(open)) await key.click();
  await expect(key).toHaveAttribute('aria-expanded', String(open));
}
async function drag(page: Page, handle: Locator, dx: number, dy: number) {
  await drawer(page, false);
  await handle.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await settle(page);
  const b = (await handle.boundingBox())!;
  const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
  expect(await handle.evaluate((el, [px, py]) => { const at = (el.getRootNode() as ShadowRoot).elementFromPoint(px!, py!); return !!at && (at === el || el.contains(at)); }, [x, y]), 'nothing covers it').toBe(true);
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(x + (dx * i) / 8, y + (dy * i) / 8);
  await page.mouse.up();
}
const press = (page: Page, what: string) => page.locator(`devices-building sw-button[data-layout-${what}]`).click();
async function hide(page: Page, id: string) {
  await item(page, id).focus();
  await drawer(page, true);
  await page.locator(`[data-layout-panel="area:${id}"] [data-layout-hidden]`).click();
  await expect(item(page, id)).toHaveClass(/lay-hidden/);
}

for (const [name, use] of [['computer', PC], ['tablet', { viewport: { width: 1024, height: 768 } }], ['phone', PHONE]] as const)
  test.describe(name, () => {
    test.use(use);

    test('every tile of a divided floor stands in the editor where it stands on a floor that is not divided', async ({ page, context }) => {
      const other = await context.newPage();
      await start(other, null, server().extra);
      await edit(other);
      const plain = await places(other);
      expect(Object.keys(plain).filter((k) => IDS.includes(k.slice(5))).length).toBe(IDS.length);
      await other.close();
      await start(page, divided(), server().extra);
      await edit(page);
      await expect(grid(page).locator(':scope > .lay-edit')).toHaveCount(IDS.length);
      expect(await places(page)).toEqual(plain);
    });

    test('a tile is hidden and another is moved, it is saved, and it is there the next time', async ({ page }) => {
      const { s, extra } = server();
      await start(page, divided(), extra);
      await edit(page);
      const before = (await places(page))['area:r12'];
      await drag(page, item(page, 'r12').locator('[data-lay-handle]'), 0, 160);
      expect((await places(page))['area:r12']).not.toBe(before);
      await hide(page, 'r18');
      const kept = await places(page);
      await press(page, 'save');
      await expect(bar(page)).toHaveCount(0);
      expect(s.writes).toBe(1);
      const stored = s[name === 'phone' ? 'phone' : 'desktop']!.layout.items;
      expect(IDS.filter((id) => stored[`area:${id}`])).toEqual(IDS);
      expect(stored['area:r18']!.hidden).toBe(true);
      if (name !== 'phone') { // a phone shows one floor at a time, by its own list
        await expect(page.locator('[data-tile-sub="s2"] [aria-expanded]')).toContainText('2 חדרים');
      }
      await edit(page);
      await expect(item(page, 'r18')).toHaveClass(/lay-hidden/);
      expect(await places(page)).toEqual(kept);
    });

    test('leaving without saving keeps nothing', async ({ page }) => {
      const { s, extra } = server();
      await start(page, divided(), extra);
      await edit(page);
      const first = await places(page);
      await hide(page, 'r18');
      await press(page, 'cancel');
      await expect(bar(page)).toHaveCount(0);
      if (name !== 'phone') await expect(page.locator('[data-tile-sub="s2"] [aria-expanded]')).toContainText('3 חדרים');
      expect(s.writes).toBe(0);
      await edit(page);
      await expect(item(page, 'r18')).not.toHaveClass(/lay-hidden/);
      expect(await places(page)).toEqual(first);
    });

    test('back to the default: the division is drawn as before, and the floor is edited again', async ({ page }) => {
      const { s, extra } = server();
      await start(page, divided(), extra);
      await edit(page);
      const first = await places(page);
      await hide(page, 'r18');
      await press(page, 'save');
      await expect(bar(page)).toHaveCount(0);
      await edit(page);
      await press(page, 'reset');
      await page.locator('sw-dialog[data-layout-confirm="reset"] sw-button[data-layout-confirm-ok]').click();
      await expect(bar(page)).toHaveCount(0);
      expect([s.desktop, s.phone]).toEqual([null, null]);
      if (name !== 'phone') await expect(page.locator('[data-tile-sub="s2"] [aria-expanded]')).toContainText('3 חדרים');
      await edit(page);
      const again = await places(page);
      expect(Object.keys(again)).toEqual(Object.keys(first)); // every room, in the same order
      await expect(item(page, 'r18')).not.toHaveClass(/lay-hidden/);
      // the note of the reset is one more line on the screen, and a tablet then draws its tiles in three columns and not in two, so that nothing
      // scrolls; the editor starts from what is drawn
      if (name !== 'tablet') expect(again).toEqual(first);
    });
  });

test.describe('from a sub-area that is chosen', () => {
  test.use(PC);
  test('the editor opens on every floor, whole', async ({ page }) => {
    await start(page, divided(), server().extra);
    await page.locator('[data-devices-tree] [data-tree-select="s1"]').click();
    await expect(page.locator('section[data-floor="f2"] a[data-area]')).toHaveCount(2);
    await edit(page);
    await expect(grid(page).locator(':scope > .lay-edit')).toHaveCount(IDS.length);
    await expect(page.locator('[data-lay-grid="areas:f1"] > .lay-edit')).toHaveCount(2);
  });

  test('the layout of a phone, set on a computer: every room of the floor is there, one under the other, and it is saved', async ({ page }) => {
    const { s, extra } = server();
    await start(page, divided(), extra);
    await edit(page);
    await page.locator('devices-building [data-layout-variant="phone"]').click();
    await expect(grid(page).locator(':scope > .lay-edit')).toHaveCount(IDS.length);
    expect(Object.values(await places(page)).every((p) => p.startsWith('0,') && p.split(',')[2] === '4')).toBe(true);
    await hide(page, 'r18');
    const kept = await places(page);
    await press(page, 'save');
    await expect(bar(page)).toHaveCount(0);
    expect(s.desktop).toBeNull();
    expect(s.phone!.layout.items['area:r18']!.hidden).toBe(true);
    await edit(page);
    await page.locator('devices-building [data-layout-variant="phone"]').click();
    await expect(item(page, 'r18')).toHaveClass(/lay-hidden/);
    expect(await places(page)).toEqual(kept);
  });

  test('a building whose floors are all divided: every one of them is edited', async ({ page }) => {
    const { s, extra } = server();
    const t = tree(divided());
    const all = { ...t, floors: t.floors.map((f) => (f.floor_id === 'f1' ? { ...f, sub_areas: [{ sub_area_id: 's9', name: 'כניסה', area_ids: ['lobby'] }] } : f)) };
    await start(page, divided(), (p, route, url) => (p === 'devices/tree' ? json(route, all) : extra(p, route, url)));
    await expect(page.locator('[data-tile-sub="s9"]')).toHaveCount(1);
    await edit(page);
    await expect(grid(page).locator(':scope > .lay-edit')).toHaveCount(IDS.length);
    await expect(page.locator('[data-lay-grid="areas:f1"] > .lay-edit')).toHaveCount(2);
    await hide(page, 'lobby');
    await press(page, 'save');
    await expect(bar(page)).toHaveCount(0);
    expect(s.desktop!.layout.items['area:lobby']!.hidden).toBe(true);
    await expect(page.locator('[data-tile-sub="s9"]')).toHaveCount(0);
  });
});

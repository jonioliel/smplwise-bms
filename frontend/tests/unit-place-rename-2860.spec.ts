import { expect, test, type Locator, type Page } from '@playwright/test';
import { PC, PHONE, S1, S2, divided, json, nameOf, open, refuse, room, tree, type Extra } from './floor-sub-areas-2850-mocks';

// RENAME-PLACES-2860 (pictures approved by the owner 30.12): another name for a floor, a sub-area and a room - who is offered it, what is sent, what the
// window says, and the way back. The server's side of the same rules: test_place_names_2860.py, test_place_names_who_2860.py.
//   npx playwright test -c playwright.unit.config.ts tests/unit-place-rename-2860.spec.ts --workers=1        (SHOTS_OUT=<folder>: the pictures too)
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem', actionTimeout: 10_000 });
test.setTimeout(120_000);

const TABLET = { viewport: { width: 1024, height: 768 }, hasTouch: true };
const OUT = process.env.SHOTS_OUT;
const FLOORS: Record<string, string> = { f1: 'קומה 1', f2: 'קומה 2' };

interface MapPlace { name: string; place: string; together?: boolean }
interface World {
  /** The names given here, by the id of the place. */
  given: Record<string, string>;
  source: Record<string, string>;
  sourceWas: Record<string, string>;
  map: Record<string, MapPlace>;
  /** Which places this person may name; 'all' or none. */
  may: 'all' | readonly string[];
  bulk: boolean;
  sent: { path: string; body: Record<string, unknown> }[];
  refuse: string;
  /** The next answer about this place waits until it is let go. */
  hold?: { id: string; until: Promise<void> };
}
const world = (over: Partial<World> = {}): World => ({ given: {}, source: {}, sourceWas: {}, map: {}, may: 'all', bulk: true, sent: [], refuse: '', ...over });
const sourceOf = (w: World, id: string) => w.source[id] ?? FLOORS[id] ?? [S1, S2].find((s) => s.sub_area_id === id)?.name ?? nameOf(id);
const nowOf = (w: World, id: string) => w.given[id] ?? sourceOf(w, id);

function server(w: World): Extra {
  /** An answer with the names and the rights of the world: the innermost id of an object is the place it is about. */
  const named = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(named);
    if (!v || typeof v !== 'object') return v;
    const o = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, named(x)]));
    const id = [o.sub_area_id, o.area_id, o.floor_id].find((x) => typeof x === 'string') as string | undefined;
    if (id && id in w.given && 'name' in o) o.name = nowOf(w, id);
    if (typeof o.floor_name === 'string') o.floor_name = nowOf(w, 'f2');
    if ('can_bulk' in o) o.can_bulk = w.bulk;
    if (id && 'name' in o && (w.may === 'all' || w.may.includes(id))) o.can_rename = true;
    return o;
  };
  return (p, route) => {
    if (p === 'devices/tree') return json(route, named(tree(divided())));
    const one = /^devices\/areas\/(r\d+)$/.exec(p);
    if (one) return json(route, { ...(named(room(divided(), one[1]!)) as object), ...(w.may === 'all' || w.may.includes(one[1]!) ? { can_rename: true } : {}) });
    const sub = /^sub-areas\/(s\d)$/.exec(p);
    const place = /^place-names\/(floor|area)\/(\w+)$/.exec(p);
    if (!sub && !place) return null;
    const id = sub?.[1] ?? place![2]!;
    if (route.request().method() !== 'GET') {
      const body = route.request().postDataJSON() as { name: string | null; with_map?: boolean; map_name?: string };
      w.sent.push({ path: p, body });
      if (w.refuse) return refuse(route, 409, 'place_name_taken', w.refuse);
      if (body.name === null) delete w.given[id];
      else w.given[id] = body.name;
      if (body.with_map) w.map[id] = { ...w.map[id]!, name: body.map_name ?? nowOf(w, id) };
      if (sub) return json(route, { sub_area_id: id, name: body.name });
    }
    const m = w.map[id];
    const answer = () => json(route, { kind: place![1], place_id: id, name: nowOf(w, id), source: sourceOf(w, id), source_was: w.sourceWas[id] ?? null, renamed: id in w.given, floor_name: place![1] === 'area' ? nowOf(w, 'f2') : null,
      map: m ? { name: m.name, place: m.place, together: m.together ?? m.name === nowOf(w, id) } : null });
    return w.hold?.id === id ? w.hold.until.then(answer) : answer();
  };
}

async function start(page: Page, w: World, hash = '/devices') {
  await page.addInitScript(() => localStorage.setItem('sw.devices.subAreas.u', '["s2"]'));
  await open(page, hash, {}, server(w));
  await page.clock.runFor(1500);
}
const shot = async (page: Page, name: string) => {
  if (!OUT) return;
  await page.clock.runFor(900);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${OUT}/${name}.png` });
};
/** A finger where the screen takes one: a mouse would stay over the tree and open a summary there. */
let touch = false;
const hit = (l: Locator) => (touch ? l.tap() : l.click());
const field = (page: Page) => page.locator('[data-place-rename] input[data-name]');
const save = (page: Page) => page.locator('[data-place-rename] [data-save]');
const mark = (page: Page) => page.locator('[data-place-rename] [data-with-map]');
const said = (page: Page) => page.locator('place-rename [data-renamed]');
const roomRow = (page: Page, id: string): Locator => page.locator(`[data-tree-area="${id}"]:visible`);
const subMenu = (page: Page, id: string): Locator => page.locator(`[data-sub-menu="${id}"]:visible`);
const floorMenu = (page: Page, id: string): Locator => page.locator(`[data-bulk-floor="${id}"]:visible`);
/** The tree itself, or the sheet that holds it on a phone. */
const showTree = async (page: Page) => {
  if (!(await page.locator('[data-devices-tree]:visible').count())) await hit(page.locator('[data-phone-tree]'));
  await expect(page.locator('[data-devices-tree]:visible')).toBeVisible();
};
const press = async (menu: Locator) => {
  await hit(menu.locator('[data-area-more], [data-bulk-trigger]').first());
  await hit(menu.locator('[data-rename-place]'));
};
/** Nothing of a window is cut, and the page did not grow. */
async function fits(page: Page) {
  const box = (await page.locator('[data-place-rename] .box').boundingBox())!;
  const vp = page.viewportSize()!;
  expect(Math.min(box.x, box.y)).toBeGreaterThanOrEqual(-1);
  expect(box.x + box.width).toBeLessThanOrEqual(vp.width + 1);
  expect(box.y + box.height).toBeLessThanOrEqual(vp.height + 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
}

for (const [name, use] of [['desktop', PC], ['tablet', TABLET], ['phone', PHONE]] as const) {
  test.describe(name, () => {
    test.use(use);
    test.beforeEach(() => { touch = 'hasTouch' in use; });

    test('a room, a sub-area and a floor take a name from the tree', async ({ page }) => {
      const w = world({ map: { r17: { name: 'חדר 17', place: 'קומה 2' }, f2: { name: 'קומה 2', place: 'בניין המשרדים' } } });
      await start(page, w);
      await showTree(page);
      const row = roomRow(page, 'r17');
      await hit(row.locator('[data-area-more]'));
      await expect(row.locator('.title')).toContainText('חדר · ');
      await shot(page, `${name}-1-room-menu`);
      await hit(row.locator('[data-rename-place]'));
      await expect(field(page)).toHaveValue('חדר 17');
      await expect(field(page)).toBeFocused();
      await field(page).fill('משרד הנהלה');
      await fits(page);
      await shot(page, `${name}-2-room-window`);
      await hit(save(page));
      await expect(said(page)).toContainText('השם שונה ל');
      await expect(said(page)).toContainText('משרד הנהלה');
      await expect(page.locator('[data-place-rename]')).toHaveCount(0);
      expect(w.sent).toEqual([{ path: 'place-names/area/r17', body: { name: 'משרד הנהלה', with_map: true } }]);
      await showTree(page);
      await expect(roomRow(page, 'r17')).toContainText('משרד הנהלה');

      await hit(subMenu(page, 's2').locator('[data-bulk-trigger]'));
      await expect(subMenu(page, 's2').locator('[data-bulk-kind]')).toHaveCount(0);
      await shot(page, `${name}-3-sub-area-menu`);
      await hit(subMenu(page, 's2').locator('[data-rename-place]'));
      await expect(page.locator('[data-place-rename="sub_area"] .box')).toBeVisible();
      await expect(field(page)).toHaveValue(S2.name);
      await expect(page.locator('[data-place-rename] [data-source], [data-place-rename] [data-with-map]')).toHaveCount(0);
      await field(page).fill('אגף מזרח');
      await field(page).press('Enter');
      await expect(said(page)).toContainText('אגף מזרח');
      expect(w.sent[1]).toEqual({ path: 'sub-areas/s2', body: { name: 'אגף מזרח' } });

      await showTree(page);
      await press(floorMenu(page, 'f2'));
      await expect(page.locator('[data-place-rename="floor"]')).toContainText('בניין המשרדים');
      await field(page).fill('קומת ההנהלה');
      await fits(page);
      await hit(save(page));
      await expect(said(page)).toContainText('קומת ההנהלה');
      await shot(page, `${name}-4-floor-renamed`);
      await hit(said(page).locator('[data-undo]'));
      await expect(said(page)).toHaveCount(0);
      expect(w.sent.slice(2).map((x) => x.body)).toEqual([{ name: 'קומת ההנהלה', with_map: true }, { name: null, with_map: true, map_name: 'קומה 2' }]);
      expect([w.given.f2, w.map.f2!.name]).toEqual([undefined, 'קומה 2']);
    });

    test('from the card of a floor and from the room itself', async ({ page }) => {
      const w = world({ given: { r17: 'משרד הנהלה' }, source: { r17: 'חדר 17 מזרח' }, sourceWas: { r17: 'חדר 17' }, map: { r17: { name: 'משרד הנהלה', place: 'קומה 2' } } });
      await start(page, w);
      await showTree(page);
      await hit(page.locator('[data-tree-select="f2"]:visible'));
      if (await page.locator('[data-card-rename="f2"]').count()) {
        await hit(page.locator('[data-card-rename="f2"]'));
        await expect(page.locator('[data-place-rename="floor"] .box')).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(page.locator('[data-place-rename]')).toHaveCount(0);
      } else expect(name, 'only a phone may show the floor another way').toBe('phone');

      await page.evaluate(() => { location.hash = '/devices/areas/r17'; });
      await page.clock.runFor(1500);
      await press(page.locator('[data-bulk-area="r17"]'));
      await expect(page.locator('[data-source]')).toContainText('חדר 17 מזרח');
      await expect(page.locator('[data-source-was]')).toContainText('בזמן שינוי השם הוא היה');
      await fits(page);
      await shot(page, `${name}-5-original-name`);
      await hit(page.locator('[data-back]'));
      await expect(field(page)).toHaveValue('חדר 17 מזרח');
      await expect(page.locator('[data-back]')).toHaveCount(0);
      await hit(save(page));
      await expect(said(page)).toContainText('חדר 17 מזרח');
      expect(w.sent).toEqual([{ path: 'place-names/area/r17', body: { name: null, with_map: true } }]);
      await hit(said(page).locator('[data-undo]'));
      await expect.poll(() => w.sent[1]?.body).toEqual({ name: 'משרד הנהלה', with_map: true, map_name: 'משרד הנהלה' });
    });

    test('whoever may not is offered it nowhere', async ({ page }) => {
      for (const bulk of [true, false]) {
        const w = world({ may: [], bulk });
        await start(page, w);
        await showTree(page);
        await expect(roomRow(page, 'r17')).toBeVisible();
        await expect(page.locator('[data-sub-menu]')).toHaveCount(0);
        await expect(page.locator('[data-bulk-floor]:visible')).toHaveCount(bulk ? 2 : 0);
        await hit(roomRow(page, 'r17').locator('[data-area-more]'));
        await expect(roomRow(page, 'r17').locator('.panel')).toBeVisible();
        await expect(roomRow(page, 'r17').locator('.title')).toContainText('אזור · ');
        await expect(page.locator('[data-rename-place]')).toHaveCount(0);
        await page.keyboard.press('Escape');
        await showTree(page);
        await hit(page.locator('[data-tree-select="f2"]:visible'));
        await expect(page.locator('[data-card-rename], place-rename')).toHaveCount(0);
        await page.evaluate(() => { location.hash = '/devices/areas/r17'; });
        await page.clock.runFor(1500);
        await expect(page.locator('devices-area [data-devices-sync]')).toBeVisible();
        await expect(page.locator('[data-bulk-area="r17"]')).toHaveCount(bulk ? 1 : 0);
        if (bulk) await hit(page.locator('[data-bulk-area="r17"] [data-bulk-trigger]'));
        await expect(page.locator('[data-rename-place], place-rename')).toHaveCount(0);
      }
    });
  });
}

test.describe('the rules of the window', () => {
  test.use(PC);
  test.beforeEach(() => { touch = false; });

  test('only the places the server names are offered, and without the right to turn off there is nothing else in the menu', async ({ page }) => {
    await start(page, world({ may: ['f2', 's2', 'r17'], bulk: false }));
    await expect(page.locator('[data-bulk-floor]')).toHaveCount(1);
    await expect(page.locator('[data-sub-menu]')).toHaveCount(1);
    await hit(floorMenu(page, 'f2').locator('[data-bulk-trigger]'));
    await expect(floorMenu(page, 'f2').locator('[role="menuitem"]')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await hit(roomRow(page, 'r18').locator('[data-area-more]'));
    await expect(roomRow(page, 'r18').locator('.panel')).toBeVisible();
    await expect(page.locator('[data-rename-place]')).toHaveCount(0);
  });

  test('the mark of the map is on for one name, off for two, and absent without a map', async ({ page }) => {
    const w = world({ map: { r17: { name: 'חדר 17', place: 'קומה 2' }, r18: { name: 'חדר ישיבות', place: 'קומה 2' }, f2: { name: 'קומה 2', place: 'בניין', together: false } } });
    await start(page, w);
    const checked = () => mark(page).evaluate((el) => (el as HTMLElement & { checked: boolean }).checked);
    await press(roomRow(page, 'r17'));
    await expect(mark(page)).toBeVisible();
    expect(await checked()).toBe(true);
    await hit(mark(page));
    await field(page).fill('משרד');
    await hit(save(page));
    await expect(said(page)).toBeVisible();
    expect(w.sent[0]!.body).toEqual({ name: 'משרד', with_map: false });
    await hit(said(page).locator('[data-undo]'));
    await expect.poll(() => w.sent[1]?.body).toEqual({ name: null, with_map: false });
    for (const menu of [roomRow(page, 'r18'), floorMenu(page, 'f2')]) {
      await press(menu);
      await expect(mark(page)).toBeVisible();
      expect(await checked()).toBe(false);
      await page.keyboard.press('Escape');
    }
    await press(roomRow(page, 'r19'));
    await expect(field(page)).toBeVisible();
    await expect(mark(page)).toHaveCount(0);
  });

  test('two names that differ: the map takes the name that is kept, and its own comes back', async ({ page }) => {
    const w = world({ map: { r18: { name: 'חדר ישיבות', place: 'קומה 2' } } });
    await start(page, w);
    await press(roomRow(page, 'r18'));
    await hit(mark(page));
    await hit(save(page));
    await expect(said(page)).toBeVisible();
    expect(w.sent[0]!.body).toEqual({ name: null, with_map: true });
    await hit(said(page).locator('[data-undo]'));
    await expect.poll(() => w.map.r18!.name).toBe('חדר ישיבות');
  });

  test('a refusal is said in the window, which keeps what was typed; nothing typed or nothing changed sends nothing', async ({ page }) => {
    const w = world({ refuse: 'כבר יש בקומה הזאת חדר בשם הזה.' });
    await start(page, w);
    await press(roomRow(page, 'r17'));
    await field(page).fill('   ');
    await expect(save(page).locator('button')).toBeDisabled();
    await field(page).fill('חדר 18');
    await hit(save(page));
    await expect(page.locator('[data-place-rename] [role="alert"]')).toHaveText(w.refuse);
    await expect(field(page)).toHaveValue('חדר 18');
    await field(page).fill('חדר 17');
    await hit(save(page));
    await expect(page.locator('[data-place-rename]')).toHaveCount(0);
    await expect(said(page)).toHaveCount(0);
    expect(w.sent).toHaveLength(1);
  });

  test('a way back that failed can be pressed again, and a room of the map without a name is without one again', async ({ page }) => {
    const w = world({ map: { r18: { name: '', place: 'קומה 2' } } });
    await start(page, w);
    await press(roomRow(page, 'r18'));
    await expect(page.locator('[data-place-rename] .map')).toContainText('חדר ללא שם');
    await hit(mark(page));
    await field(page).fill('משרד');
    await hit(save(page));
    await expect(said(page)).toContainText('משרד');
    w.refuse = 'השמירה לא הצליחה.';
    await hit(said(page).locator('[data-undo]'));
    await expect(said(page)).toContainText(w.refuse);
    w.refuse = '';
    await hit(said(page).locator('[data-undo]'));
    await expect(said(page)).toHaveCount(0);
    expect(w.sent.at(-1)!.body).toEqual({ name: null, with_map: true, map_name: '' });
    expect([w.given.r18, w.map.r18!.name]).toEqual([undefined, '']);
  });

  test('the window is of the place that was asked for last', async ({ page }) => {
    let go = () => {};
    const w = world({ hold: { id: 'r17', until: new Promise<void>((done) => { go = done; }) } });
    await start(page, w);
    await press(roomRow(page, 'r17'));
    await press(roomRow(page, 'r18'));
    await expect(field(page)).toHaveValue('חדר 18');
    go();
    await page.clock.runFor(500);
    await expect(field(page)).toHaveValue('חדר 18');
  });

  test('the message goes by itself after ten seconds', async ({ page }) => {
    await start(page, world());
    await press(roomRow(page, 'r17'));
    await field(page).fill('משרד');
    await hit(save(page));
    await expect(said(page)).toBeVisible();
    await page.clock.runFor(9_000);
    await expect(said(page)).toBeVisible();
    await page.clock.runFor(1_500);
    await expect(said(page)).toHaveCount(0);
  });

  test('the card of a picked sub-area names the sub-area', async ({ page }) => {
    await start(page, world());
    await hit(page.locator('[data-tree-select="s2"]'));
    await hit(page.locator('[data-card-rename="s2"]'));
    await expect(page.locator('[data-place-rename="sub_area"]')).toContainText('קומה 2');
  });
});

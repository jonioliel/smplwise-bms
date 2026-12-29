import { expect, test, type Page } from '@playwright/test';
import { NOW, PC, PHONE, install, json, open, refuse, tree, divided, type Extra, type World } from './floor-sub-areas-2850-mocks';
import { ORIGIN, serveApp } from './helpers/whole-app';
import { settle } from './helpers/settle';

// FLOOR-SUBAREAS-2850: the settings screen of a large floor on a computer, a tablet and a phone; what is done to a sub-area itself; what the home system
// changed under the division; and the sub-areas in the two long lists of the settings. The contract is in floor-sub-areas-2850-mocks.ts.
//   npx playwright test -c playwright.unit.config.ts tests/unit-floor-sub-areas-screens-2850.spec.ts --workers=1
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem', actionTimeout: 10_000 });
test.setTimeout(120_000);
const SETTINGS = '/system/diagnostics?tab=buildings';
const editor = (page: Page) => page.locator('sub-areas-editor');
const wide = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

interface Sub { sub_area_id: string; name: string; area_ids: string[] }
interface Server { subs: Sub[]; sent: string[]; detached: object[]; lost: object[]; rooms: number }
/** One floor of `rooms` rooms that answers every route of the division, and remembers what was sent. */
function server(over: Partial<Server> = {}): { s: Server; extra: Extra } {
  const s: Server = { subs: [{ sub_area_id: 's1', name: 'אגף צפון', area_ids: ['r1', 'r2'] }, { sub_area_id: 's2', name: 'אגף דרום', area_ids: ['r3'] }], sent: [], detached: [], lost: [], rooms: 8, ...over };
  const rooms = Array.from({ length: s.rooms }, (_, i) => ({ area_id: `r${i + 1}`, name: `חדר ${i + 1}` }));
  const extra: Extra = (p, route) => {
    if (!p.startsWith('sub-areas')) return null;
    const m = route.request().method();
    const id = p.split('/')[1];
    if (m === 'GET') return json(route, { floors: [{ floor_id: 'f1', name: 'קומה 1', rooms: [{ area_id: 'lobby', name: 'לובי' }], sub_areas: [] }, { floor_id: 'f2', name: 'קומה 2', rooms, sub_areas: s.subs }], detached: s.detached, lost_floors: s.lost });
    const body = m === 'DELETE' ? null : (route.request().postDataJSON() as { name?: string; position?: number; sub_area_id?: string | null; area_ids?: string[] });
    s.sent.push(`${m} ${p} ${JSON.stringify(body)}`);
    if (p === 'sub-areas/detached/seen') {
      s.detached = [];
      return json(route, { seen: body!.area_ids!.length });
    }
    if (p === 'sub-areas/rooms') {
      s.subs = s.subs.map((x) => ({ ...x, area_ids: [...x.area_ids.filter((a) => !body!.area_ids!.includes(a)), ...(x.sub_area_id === body!.sub_area_id ? body!.area_ids! : [])] }));
      return json(route, { moved: body!.area_ids!.length });
    }
    if (m === 'POST') {
      if (s.subs.some((x) => x.name === body!.name)) return refuse(route, 409, 'sub_area_name_taken', 'כבר יש בקומה תת אזור בשם הזה.');
      s.subs = [...s.subs, { sub_area_id: 's3', name: body!.name!, area_ids: [] }];
      return json(route, { sub_area_id: 's3', name: body!.name }, 201);
    }
    if (m === 'DELETE') {
      s.subs = s.subs.filter((x) => x.sub_area_id !== id);
      s.lost = [];
      return json(route, { ok: true });
    }
    const one = s.subs.find((x) => x.sub_area_id === id);
    if (one && body!.name) one.name = body!.name;
    if (one && body!.position !== undefined) s.subs.splice(body!.position, 0, ...s.subs.splice(s.subs.indexOf(one), 1));
    s.lost = [];
    return json(route, { sub_area_id: id, name: body!.name ?? '' });
  };
  return { s, extra };
}
const names = (page: Page) => editor(page).locator('[data-show]').evaluateAll((els) => els.map((e) => e.querySelector('.nm')!.textContent!.trim()));

test.describe('a sub-area itself', () => {
  test.use(PC);

  test('one is added, and a name that is taken says so and keeps what was typed', async ({ page }) => {
    const { s, extra } = server({ subs: [] });
    await open(page, SETTINGS, {}, extra);
    await editor(page).locator('[data-new-name]').fill('אגף צפון');
    await editor(page).locator('[data-add]').click();
    await expect.poll(() => names(page)).toEqual(['כל החדרים', 'אגף צפון', 'בלי תת אזור']);
    await expect(editor(page).locator('[data-new-name]')).toHaveValue('');
    await editor(page).locator('[data-new-name]').fill('אגף צפון');
    await editor(page).locator('[data-new-name]').press('Enter');
    await expect(editor(page).locator('[data-error]')).toContainText('כבר יש בקומה תת אזור בשם הזה.');
    await expect(editor(page).locator('[data-new-name]')).toHaveValue('אגף צפון');
    expect(s.sent, 'one request for each press').toHaveLength(2);
  });

  test('it gets another name and another place, and goes only after a question', async ({ page }) => {
    const { s, extra } = server();
    await open(page, SETTINGS, {}, extra);
    await editor(page).locator('[data-show="s1"]').click();
    await editor(page).locator('[data-down]').click();
    await expect.poll(() => names(page)).toEqual(['כל החדרים', 'אגף דרום', 'אגף צפון', 'בלי תת אזור']);
    await editor(page).locator('[data-rename]').click();
    await editor(page).locator('[data-rename-name]').fill('אגף מזרח');
    await editor(page).locator('[data-rename-name]').press('Enter');
    await expect.poll(() => names(page)).toEqual(['כל החדרים', 'אגף דרום', 'אגף מזרח', 'בלי תת אזור']);
    expect(s.sent).toEqual(['PATCH sub-areas/s1 {"position":1}', 'PATCH sub-areas/s1 {"name":"אגף מזרח"}']);
    await editor(page).locator('[data-delete]').click();
    const ask = page.locator('sw-confirm-dialog');
    await expect(ask).toContainText('החדרים שבו לא נמחקים');
    await ask.getByRole('button', { name: 'ביטול' }).click();
    expect(s.sent).toHaveLength(2);
    await editor(page).locator('[data-delete]').click();
    await ask.getByRole('button', { name: 'מחיקה' }).click();
    await expect.poll(() => names(page)).toEqual(['כל החדרים', 'אגף דרום', 'בלי תת אזור']);
    await expect(editor(page).locator('[data-show="none"] .n')).toHaveText('7 חדרים');
    await expect(editor(page).locator('[data-show="all"]'), 'the list goes back to all the rooms').toHaveAttribute('aria-current', 'true');
  });

  test('a run of rooms is marked with Shift, and an empty sub-area shows no room', async ({ page }) => {
    const { extra } = server({ subs: [{ sub_area_id: 's1', name: 'אגף צפון', area_ids: [] }] });
    await open(page, SETTINGS, {}, extra);
    await editor(page).locator('[data-room="r2"] .nm').click();
    await editor(page).locator('[data-room="r6"] .nm').click({ modifiers: ['Shift'] });
    await expect(editor(page).locator('[data-act] b')).toHaveText('נבחרו 5 חדרים');
    await editor(page).locator('[data-show="s1"]').click();
    await expect(editor(page).locator('[data-room]')).toHaveCount(0);
    await expect(editor(page)).toContainText('אין כאן חדרים.');
  });

  test('a room that left its floor and a sub-area whose floor is gone are told, and each can be settled: the first message is only hidden', async ({ page }) => {
    const { s, extra } = server({ detached: [{ area_id: 'x', area_name: 'חדר 99', sub_area_id: 's1', reason: 'other_floor' }], lost: [{ floor_id: 'gone', sub_areas: [{ sub_area_id: 's9', name: 'אגף ישן' }] }] });
    await open(page, SETTINGS, {}, extra);
    await expect(editor(page).locator('[data-detached]')).toContainText('חדר 99');
    await editor(page).locator('[data-detached-ok]').click();
    await expect(editor(page).locator('[data-detached]')).toHaveCount(0);
    await editor(page).locator('[data-lost="s9"] select').selectOption('f1');
    await editor(page).locator('[data-lost-move]').click();
    await expect(editor(page).locator('[data-lost]')).toHaveCount(0);
    expect(s.sent).toEqual(['POST sub-areas/detached/seen {"area_ids":["x"]}', 'PATCH sub-areas/s9 {"floor_id":"f1"}']);
  });

  test('a division that did not load says so, and is read again', async ({ page }) => {
    const { extra } = server();
    let down = true;
    await open(page, SETTINGS, {}, (p, route, url) => (p === 'sub-areas' && down ? refuse(route, 503, 'busy', 'השרת עמוס.') : extra(p, route, url)));
    await expect(editor(page)).toContainText('השרת עמוס.');
    await expect(editor(page).locator('[data-room]')).toHaveCount(0);
    down = false;
    await editor(page).locator('[data-retry]').click();
    await expect(editor(page).locator('[data-room]')).toHaveCount(8);
  });
});

const SIZES = { computer: PC, tablet: { viewport: { width: 820, height: 1180 }, hasTouch: true }, phone: PHONE } as const;
for (const [name, size] of Object.entries(SIZES))
  test.describe(`a floor of 40 rooms, ${name}`, () => {
    test.use(size);
    test('nothing is wider than the page, and the bar of the marked rooms stays in sight', async ({ page }) => {
      const { extra } = server({ rooms: 40, subs: ['אגף צפון', 'אגף מזרח', 'אגף דרום ליד המעליות המזרחיות והמדרגות', 'שטחים משותפים'].map((n, i) => ({ sub_area_id: `s${i + 1}`, name: n, area_ids: [`r${i + 1}`] })) });
      await open(page, SETTINGS, {}, extra);
      const cut = await editor(page).locator('[data-show]').evaluateAll((els) => els.filter((e) => { const card = e.closest('sw-card')!.getBoundingClientRect(); const row = e.getBoundingClientRect(); return row.left < card.left || row.right > card.right; }).length);
      expect(cut, 'a long name does not push the row out of its card').toBe(0);
      if (name === 'phone') await editor(page).locator('.phone sw-segmented button').nth(1).click();
      await editor(page).locator('[data-room="r1"] .nm').click();
      await expect(editor(page).locator('[data-room]')).toHaveCount(40);
      await expect(editor(page).locator('[data-act]')).toBeInViewport();
      await settle(page);
      expect(await wide(page)).toBeLessThanOrEqual(0);
      const small = await editor(page).locator('[data-room]:visible').evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().height < 43.5).length);
      expect(small, 'every room can be pressed with a finger').toBe(0);
    });
  });

test.describe('the long lists of the settings', () => {
  test.use(PC);
  const row = (id: string, area: string, name: string, floor = 'f2') => ({ entity_id: `switch.${id}`, name: `מתג ${id}`, domain: 'switch', device_class: null, area_id: area, area_name: name, floor_id: floor, floor_name: `קומה ${floor.slice(1)}`, state: 'off', available: true, kind: 'switch', auto: 'switch', set: null, options: ['switch', 'light'], set_by: null, set_at: null });
  const lists: Extra = (p, route) => {
    if (p === 'settings') return json(route, { settings: { 'ui.design': 'a', 'time.zone': 'Asia/Jerusalem' }, can_edit: true });
    if (p === 'devices/device-types') return json(route, { kinds: [], devices: [row('a', 'r12', 'חדר 12'), row('b', 'r13', 'חדר 13'), row('c', 'r17', 'חדר 17'), row('d', 'balcony', 'מרפסת')] });
    return null;
  };
  const start = (page: Page, over: Partial<World> = {}) => page.route('**/api/v1/devices/tree', (r) => json(r, tree(over.division === undefined ? divided() : over.division)));

  test('a sub-area is one of the areas of the filter, its rooms after it', async ({ page }) => {
    await openLists(page, lists, () => start(page));
    const areas = page.locator('devices-type-admin [data-type-area]');
    await expect.poll(() => areas.locator('option').allInnerTexts().then((l) => l.map((t) => t.trim()))).toEqual(['כל האזורים', 'חדרים 12-13', 'חדר 12', 'חדר 13', 'חדרים 17-19', 'חדר 17', 'מרפסת']);
    await areas.selectOption('sub:s1');
    await expect.poll(() => shown(page)).toEqual(['switch.a', 'switch.b']);
  });

  test('on a floor that is not divided the filter is as it was', async ({ page }) => {
    await openLists(page, lists, () => start(page, { division: null }));
    await expect(page.locator('devices-type-admin [data-type-area] option')).toHaveText(['כל האזורים', 'חדר 12', 'חדר 13', 'חדר 17', 'מרפסת']);
  });

  const mixed: Extra = (p, route, url) => (p === 'devices/device-types' ? json(route, { kinds: [], devices: [row('a', 'x1', 'ת', 'f1'), row('b', 'r17', 'חדר 17'), row('c', 'x2', 'ב', 'f1'), row('d', 'balcony', 'מרפסת'), row('e', 'x3', 'א', 'f3'), row('f', 'r12', 'חדר 12')] }) : lists(p, route, url));
  for (const [name, division, order] of [
    ['no floor is divided: the rooms stay in the order of the list, floors mixed', null, ['ת', 'חדר 17', 'ב', 'מרפסת', 'א', 'חדר 12']],
    ['one floor is divided: it stands where its first room was, and the rooms of the others stay in their order', divided(), ['ת', 'חדרים 12-13', 'חדר 12', 'חדרים 17-19', 'חדר 17', 'מרפסת', 'ב', 'א']],
  ] as const)
    test(name, async ({ page }) => {
      await openLists(page, mixed, () => start(page, { division }));
      await expect.poll(() => page.locator('devices-type-admin [data-type-area] option').allInnerTexts().then((l) => l.map((t) => t.trim()))).toEqual(['כל האזורים', ...order]);
    });
});
const shown = (page: Page) => page.locator('devices-type-admin table tr[data-entity]:visible').evaluateAll((els) => els.map((e) => e.getAttribute('data-entity')));
/** The devices tab of the settings: `open` of the mocks waits for other screens. */
async function openLists(page: Page, extra: Extra, then: () => Promise<unknown>) {
  await serveApp(page, NOW);
  await install(page, {}, extra);
  await then();
  await page.goto(`${ORIGIN}/?design=a&skin=classic&scheme=light#/system/diagnostics?tab=devices&section=device-types`);
  await expect(page.locator('devices-type-admin [data-device-types]')).toBeVisible({ timeout: 60_000 });
}

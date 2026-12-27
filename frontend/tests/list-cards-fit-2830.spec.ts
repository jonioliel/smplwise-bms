import { expect, test, type Page } from '@playwright/test';
import { installStationsMock, newMock, openStations, STATIONS, type MockStation } from './wiskey-stations-mocks';

// LIST-FIT-REST-2830: two screens that turn pages in place of scrolling count what fits from what is drawn: the list of the camera wall and the
// cards of the stations. Floor names of two lengths (the name of a camera is always one line) and stations with one door or six make rows of
// different heights, and which of them stand on a page follows from how many a page holds. The number of rows settles, and every row of every page is
// whole, but for one row alone that is higher than its box. A mocked server; no camera and no station.
// It sets its own sizes, so one project runs it:
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/list-cards-fit-2830.spec.ts --project=desktop --workers=1
test.beforeEach(({ page }, info) => {
  test.skip(info.project.name !== 'desktop' || !page, 'it sets its own sizes');
});

const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
const FLOORS = [{ id: 'f1', name: 'קומת כניסה' }, { id: 'f2', name: 'קומת הקרקע של הבניין הצפוני, מהכניסה הראשית ליד חנות התכשיטים והשעונים ועד המעלית המהירה, המעבר לחניון והכניסה האחורית לספקים' }];

/** The answer of the page, or `FROZE` when the browser does not answer any more. */
const orFroze = <T>(work: Promise<T>, ms = 12_000): Promise<T | 'FROZE'> => Promise.race([work, new Promise<'FROZE'>((r) => setTimeout(() => r('FROZE'), ms))]);

interface Seen { page: string; last: boolean; rows: number; changes: number; over: number; bands: number; scroll: number; heights: number[]; ids: string[] }
/** The rows (`what`) of the page that is open, a moment after it was opened; `changes` counts how often their number changed after that, `scroll` how far the box scrolls. */
const look = (page: Page, screen: string, room: string, what: string) => orFroze(page.evaluate(async ([host, box, rows]) => {
  const all = (root: ParentNode, sel: string): Element[] => [...root.querySelectorAll(sel), ...[...root.querySelectorAll('*')].flatMap((e) => (e.shadowRoot ? all(e.shadowRoot, sel) : []))];
  await new Promise((r) => setTimeout(r, 400));
  const view = all(document, host)[0]?.shadowRoot as ShadowRoot;
  const drawn = () => all(view, rows);
  let changes = 0;
  let last = drawn().length;
  const until = performance.now() + 600;
  while (performance.now() < until) {
    await new Promise(requestAnimationFrame);
    if (drawn().length !== last) changes += 1;
    last = drawn().length;
  }
  // the wall has its own pager: it goes round, and its next key is never disabled
  const at = all(view, '[data-pager], [data-wall-pager]').find((n) => n.getClientRects().length);
  const [n, of] = (at?.querySelector('[data-pager-at], [data-wall-page]')?.textContent?.match(/\d+/g) ?? ['1', '1']) as [string, string];
  const room = all(view, box)[0] as Element;
  const rects = drawn().map((r) => r.getBoundingClientRect());
  return {
    page: `${n} / ${of}`, last: n === of, rows: rects.length, changes,
    over: Math.round(Math.max(...rects.map((r) => r.bottom)) - room.getBoundingClientRect().bottom), scroll: /auto|scroll/.test(getComputedStyle(room).overflowY) ? room.scrollHeight - room.clientHeight : 0, heights: [...new Set(rects.map((r) => Math.round(r.height)))],
    bands: new Set(rects.map((r) => Math.round(r.top))).size,
    ids: drawn().map((r) => r.getAttribute('data-wall-list-row') || r.getAttribute('data-wk-station') || ''),
  } as Seen;
}, [screen, room, what] as const));

/** Every page from the first to the last: what is wrong with it. One row alone may be higher than the box: there is no smaller page. */
async function walk(page: Page, name: string, screen: string, room: string, what: string, all: number): Promise<{ wrong: string[]; heights: Set<number>; pages: number }> {
  const wrong: string[] = [];
  const met = new Set<string>();
  const heights = new Set<number>();
  let pages = 0;
  for (; pages < 45; pages++) {
    const seen = await look(page, screen, room, what);
    console.log(`[fit] ${name}: ${seen === 'FROZE' ? seen : `${seen.page} rows=${seen.rows} heights=${seen.heights} changes=${seen.changes} over=${seen.over} scroll=${seen.scroll}`}`);
    if (seen === 'FROZE') { wrong.push(`after page ${pages}: froze`); break; }
    seen.heights.forEach((h) => heights.add(h));
    if (!seen.rows) wrong.push(`${seen.page}: an empty page`);
    seen.ids.forEach((id) => met.add(id));
    if (seen.changes) wrong.push(`${seen.page}: the number of rows changed ${seen.changes} times`);
    const least = seen.bands === 1;
    if (!least && seen.over > 1) wrong.push(`${seen.page}: ${seen.over}px under the edge`);
    if (!least && seen.scroll > 1) wrong.push(`${seen.page}: scrolls by ${seen.scroll}px`);
    if (seen.last) break;
    if ((await orFroze(page.locator(`${screen} [data-pager-next]:visible, ${screen} [data-wall-page-next]:visible`).first().click())) === 'FROZE') { wrong.push(`${seen.page}: froze`); break; }
  }
  // a page that is cut lowers the number for the next ones, and a row may then stand on two pages; none may be passed over
  met.delete('');
  if (met.size !== all) wrong.push(`${met.size} of ${all} were seen on the way from the first page to the last`);
  return { wrong, heights, pages: pages + 1 };
}

const PATTERNS = { 'every second one': (i: number) => i % 2 === 1, 'every second one, from the first': (i: number) => i % 2 === 0, 'every third one': (i: number) => i % 3 === 0, 'all but the first ones': (i: number) => i > 9 } as const;

async function openWallList(page: Page, long: (i: number) => boolean): Promise<void> {
  await page.addInitScript(() => localStorage.setItem('sw.wall.view', 'list'));
  await page.route('**/api/v1/**', async (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    const perms = ['video.live', 'events.read'];
    if (p === 'me') return json({ user: { id: 'u', username: 'dana', display_name: 'Dana', source: 'ingress' }, channel: 'local', remote: null, bindings: [], permissions_installation: perms, permissions_any: perms, has_access: true, permission_revision: 1, bootstrap_state: 'done' });
    if (p === 'cameras') {
      const cameras = Array.from({ length: 40 }, (_, i) => ({
        id: `c${i + 1}`, recorder_id: 'r1', channel: i + 1, name: `מצלמה ${i + 1}`, name_source: 'nvr', alias: null, enabled: true, sort_order: i, grid_col_span: 1,
        main_track: 1, sub_track: 2, status: 'offline', last_seen_at: null, can_view_live: true, recorder_enabled: true, floor_ids: [long(i) ? 'f2' : 'f1'],
      }));
      return json({ cameras, recorder: null, recorders: [{ id: 'r1', name: 'מקליט ראשי' }], floors: FLOORS, can_sync: false, media: {} });
    }
    if (p === 'events') return json({ events: [], types: [], ingest: {}, next_cursor: null });
    if (p === 'settings') return json({ settings: { 'media.transport_default': 'auto', 'media.max_live_sessions': 16, 'media.wall_profile': 'sub', 'snapshots.max_age_s': 60 }, can_edit: false });
    if (p === 'me/prefs') return json({ prefs: { 'nav.order': ['devices', 'security', 'explore', 'wiskey'] }, stored: [], updated_at: null });
    if (p === 'health/summary') return json({ status: 'ok', items: [], checked_at: '2026-12-10T00:00:00Z', version: 'test' });
    if (/^cameras\/[^/]+\/snapshot\.jpg$/.test(p)) return route.fulfill({ status: 200, contentType: 'image/gif', body: GIF });
    return json({ code: 'not_found', user_message: 'x', retryable: false, correlation_id: '', details: {} }, 404);
  });
  await page.goto('/?design=a#/live/wall');
}

for (const [size, width, height, uneven] of [['tablet', 1024, 768, false], ['upright tablet', 700, 1000, true], ['a phone on its side', 740, 460, true], ['a wide phone on its side', 844, 390, false], ['phone', 390, 844, false]] as const) {
  for (const [pattern, long] of Object.entries(PATTERNS)) {
    test(`the list of the camera wall, long floor names ${pattern}: ${size}`, async ({ page }) => {
      test.setTimeout(180_000);
      await page.setViewportSize({ width, height });
      await openWallList(page, long);
      if ((await orFroze(expect(page.locator('live-wall [data-wall-list-row]').first()).toBeVisible({ timeout: 45_000 }), 50_000)) === 'FROZE') throw new Error('the browser froze when the list was opened');
      const { wrong, heights, pages } = await walk(page, `wall ${size}, ${pattern}`, 'live-wall', '[data-wall-list]', '[data-wall-list-row]', 40);
      expect(wrong).toEqual([]);
      expect(pages, 'more than one page').toBeGreaterThan(1);
      if (uneven) expect(heights.size, 'rows of more than one height').toBeGreaterThan(1);
    });
  }
}

const DOORS = ['כניסה ראשית', 'מחסום החניון', 'דלת שירות', 'מעלית משא', 'חדר אשפה', 'יציאת חירום'];
const stations = (tall: (i: number) => boolean): MockStation[] => Array.from({ length: 34 }, (_, i) => ({
  ...(STATIONS[1] as MockStation), id: `s${i + 1}`, name: `עמדה ${i + 1}`, locks: DOORS.slice(0, tall(i) ? 6 : 1).map((name, n) => ({ physical_index: n + 1, name })),
}));

for (const [size, width, height] of [['desktop', 1440, 900], ['laptop', 1280, 720], ['large screen', 1920, 1080]] as const) {
  for (const [pattern, tall] of Object.entries(PATTERNS)) {
    test(`the cards of the stations, more doors ${pattern}: ${size}`, async ({ page }) => {
      test.setTimeout(180_000);
      await page.setViewportSize({ width, height });
      await installStationsMock(page, newMock({ stations: stations(tall) }));
      await openStations(page);
      await expect(page.locator('wiskey-stations [data-wk-station]').first()).toBeVisible({ timeout: 45_000 });
      const { wrong, heights, pages } = await walk(page, `stations ${size}, ${pattern}`, 'wiskey-stations', '[data-wk-grid]', '[data-wk-grid] > .card', 34);
      expect(wrong).toEqual([]);
      expect(pages, 'more than one page').toBeGreaterThan(1);
      // the cards of one row are as high as its highest, so the other patterns may give one height
      if (tall === PATTERNS['all but the first ones']) expect(heights.size, 'cards of more than one height').toBeGreaterThan(1);
    });
  }
}

test('the cards of the stations after the window changed its height: the pages that were not open are whole too', async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 1080 });
  await installStationsMock(page, newMock({ stations: stations(PATTERNS['all but the first ones']) }));
  await openStations(page);
  await expect(page.locator('wiskey-stations [data-wk-station]').first()).toBeVisible({ timeout: 45_000 });
  await look(page, 'wiskey-stations', '[data-wk-grid]', '[data-wk-grid] > .card');
  const wrong: string[] = [];
  for (const height of [1060, 900, 1000]) {
    await page.setViewportSize({ width: 1440, height });
    const seen = await walk(page, `stations, the window is now ${height} high`, 'wiskey-stations', '[data-wk-grid]', '[data-wk-grid] > .card', 34);
    wrong.push(...seen.wrong.map((w) => `${height}: ${w}`));
    while (await page.locator('wiskey-stations [data-pager-prev]:visible:enabled').count()) await page.locator('wiskey-stations [data-pager-prev]:visible').first().click();
  }
  expect(wrong).toEqual([]);
});

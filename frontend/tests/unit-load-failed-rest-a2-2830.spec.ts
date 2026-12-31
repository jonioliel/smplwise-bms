import { expect, test, type Locator, type Page, type Route } from '@playwright/test';
import { pinnedNow } from './helpers/today-clock';
import { mockP2 } from './home-v3-p2-mocks';

// LOAD-FAILED-REST-A-2830, second part: the bookmarks of the playback bar, and the shared rooms and "my bookings" of the home calendar.
// A read that failed is told as such, with a way to read again; it is never "no bookmarks yet", "no rooms" or "you have not booked".
// Mocked wire, invented people. A page spec:
//   SW_UNIT_PAGES=1 SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test -c playwright.unit.config.ts tests/unit-load-failed-rest-a2-2830.spec.ts --workers=1

const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const down = (route: Route, status: number) => json(route, {
  code: status === 403 ? 'forbidden' : 'service_unavailable', user_message: status === 403 ? 'אין הרשאה.' : 'השרת לא זמין כרגע.', retryable: status !== 403, correlation_id: 'mock', details: {},
}, status);

/** The reads of `path` fail with `status` while the switch is down; everything else goes on to the mocks below. */
async function failing(page: Page, path: RegExp, status = 503, from: 'down' | 'up' = 'down') {
  let broken = from === 'down';
  await page.route((url) => path.test(url.pathname), (route) => (broken && route.request().method() === 'GET' ? down(route, status) : route.fallback()));
  return { up: () => { broken = false; }, down: () => { broken = true; } };
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

// ---------------------------------------------------------------- playback

const MARK = {
  id: 'bm1', case_id: 'case1', case_title: 'פריצה בחניון', camera_id: 'c2', from_at: '2026-12-20T08:00:00Z', to_at: '2026-12-20T08:00:30Z', note: '', preservation: 'reference_only',
};
const DAY = { camera_id: 'c2', date: '2026-12-20', timezone: 'Asia/Jerusalem', segments: [], matches: 0, coverage: 'full', note: '', truncated: false };
const PLAYBACK = '/?design=a#/investigate/playback?camera=c2&date=2026-12-20';
const BOOKMARKS = /\/api\/v1\/cases\/bookmarks$/;

async function playback(page: Page, bookmarks: unknown[]) {
  const perms = ['events.read', 'devices.read', 'map.read', 'cases.read', 'video.playback', 'video.live'];
  await page.routeWebSocket(/\/api\/v1\/.*ws/, () => undefined);
  await page.route('**/api/v1/**', async (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    if (p === 'me') {
      return json(route, {
        user: { id: 'u1', username: 'dana', display_name: 'דנה', source: 'ingress' }, channel: 'local', remote: null, bindings: [], permissions_installation: perms, permissions_any: perms, has_access: true, permission_revision: 1,
        bootstrap_state: 'done', mode: 'full', capabilities: { nvr: true, go2rtc: true, ha: true, live_video: true, playback: true, events_recorder: true, events_ha: true, ha_cameras_still: true, ha_cameras_live: false, supported: true, unsupported: {} },
      });
    }
    if (p === 'me/prefs') return json(route, { prefs: {}, stored: [] });
    if (p === 'settings') return json(route, { settings: { 'ui.design': 'a', 'time.zone': 'Asia/Jerusalem' }, can_edit: false });
    if (p === 'cameras') return json(route, { cameras: [{ id: 'c2', name: 'חניה מקורה', channel: 2, recorder_id: 'nvr-1', enabled: true, can_view_live: true }], recorders: [{ id: 'nvr-1', name: 'NVR' }], recorder: null, can_sync: false });
    if (p === 'cameras/c2/recordings') return json(route, DAY);
    if (p === 'cameras/c2/events') return json(route, { events: [], timezone: 'Asia/Jerusalem' });
    if (p === 'cases/bookmarks') return json(route, { bookmarks });
    return json(route, { code: 'not_found', user_message: 'לא נמצא', retryable: false, correlation_id: 'mock', details: {} }, 404);
  });
}

/** The screen is there: on a slow machine a blank page must not count as "the message is missing". */
async function openPlayback(page: Page) {
  await page.goto(PLAYBACK);
  await expect(page.locator('investigate-playback .compare')).toBeVisible({ timeout: 45_000 });
  await expect(page.locator('investigate-playback').getByText('מחפש הקלטות')).toHaveCount(0, { timeout: 15_000 });
}

test('playback: bookmarks that did not load are not "no bookmarks yet", and are read again alone', async ({ page }) => {
  await playback(page, [MARK]);
  const read = await failing(page, BOOKMARKS);
  await openPlayback(page);
  const pb = page.locator('investigate-playback');
  await expect(pb.locator('[data-bookmarks-unread]')).toHaveText('הסימניות לא נטענו');
  await expect(pb.locator('[data-bookmarks-hint]')).toHaveCount(0);
  let recordings = 0;
  page.on('request', (r) => { if (r.url().includes('/cameras/c2/recordings')) recordings += 1; });
  // a second failure: the row stays, and the button can be pressed again
  await pb.locator('[data-bookmarks-again]').click();
  await expect(pb.locator('[data-bookmarks-again] button')).toBeEnabled();
  await expect(pb.locator('[data-bookmarks-unread]')).toBeVisible();
  read.up();
  await pb.locator('[data-bookmarks-again]').click();
  await expect(pb.locator('[data-bookmarks-unread]')).toHaveCount(0);
  await expect(pb.locator('[data-bookmarks-count]')).toContainText('סימנייה אחת');
  expect(recordings).toBe(0);
});

test('playback: a day that was read and has no bookmarks still says so', async ({ page }) => {
  await playback(page, []);
  await openPlayback(page);
  const pb = page.locator('investigate-playback');
  await expect(pb.locator('[data-bookmarks-hint]')).toContainText('אין עדיין סימניות');
  await expect(pb.locator('[data-bookmarks-unread]')).toHaveCount(0);
});

test('playback: who may not read bookmarks is told neither "none" nor "did not load"', async ({ page }) => {
  await playback(page, []);
  await failing(page, BOOKMARKS, 403);
  const asked = page.waitForResponse((r) => BOOKMARKS.test(new URL(r.url()).pathname));
  await openPlayback(page);
  await asked;
  const pb = page.locator('investigate-playback');
  await expect(pb.locator('[data-bookmarks-hint]')).toHaveCount(0);
  await expect(pb.locator('[data-bookmarks-unread]')).toHaveCount(0);
});

test('playback: a later read that fails keeps the flags and says so; a refusal takes them away', async ({ page }) => {
  await playback(page, [MARK]);
  const failed = await failing(page, BOOKMARKS, 503, 'up');
  const refused = await failing(page, BOOKMARKS, 403, 'up');
  await openPlayback(page);
  const pb = page.locator('investigate-playback');
  await expect(pb.locator('[data-bookmarks-count]')).toBeVisible();
  const added = () => pb.locator('sw-case-picker').evaluate((el) => { el.dispatchEvent(new CustomEvent('added')); }); // what the picker says after "add to case"
  failed.down();
  await added();
  await expect(pb.locator('[data-bookmarks-unread]')).toBeVisible();
  await expect(pb.locator('[data-bookmarks-count]')).toBeVisible();
  refused.down();
  await added();
  await expect(pb.locator('[data-bookmarks-unread]')).toHaveCount(0);
  await expect(pb.locator('[data-bookmarks-count]')).toHaveCount(0);
  await expect(pb.locator('[data-bookmarks-hint]')).toHaveCount(0);
});

test('playback: on a phone the row and its button fit the width', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await playback(page, []);
  await failing(page, BOOKMARKS);
  await openPlayback(page);
  const pb = page.locator('investigate-playback');
  for (const part of [pb.locator('[data-bookmarks-unread]'), pb.locator('[data-bookmarks-again]')]) {
    await expect(part).toBeVisible();
    const box = (await part.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
  }
  expect(await page.evaluate(() => document.scrollingElement!.scrollWidth - document.scrollingElement!.clientWidth)).toBeLessThanOrEqual(1);
});

// ---------------------------------------------------------------- the home calendar

const ROOMS = /\/api\/v1\/calendar\/rooms\/day$/;
const MINE = /\/api\/v1\/me\/calendar$/;

/** The rooms tab, once the home has opened: it reads the calendar again when its own first reads are over, and asks for the call log right after that (sw-home.ts, load). */
async function openRooms(page: Page) {
  let opened = false;
  page.on('request', (r) => { opened ||= /\/api\/v1\/intercom\/calls$/.test(new URL(r.url()).pathname); });
  await page.goto('/#/home/calendar/book');
  await expect(page.locator('sw-home .doors-body.bk')).toBeVisible({ timeout: 45_000 });
  await expect(page.locator('sw-home .doors-body.bk').getByText('טוענים')).toHaveCount(0, { timeout: 15_000 });
  await expect.poll(() => opened, { message: 'the home has opened', timeout: 15_000 }).toBe(true);
}

/**
 * STEADY-SPECS-2870: the server is back, and the person presses "try again". The button is locked while a read runs, so an open button says that no read is
 * under way. A read that was still running when the server came back succeeded by itself: the row and its button left, rightly, before the press.
 */
async function serverBack(where: Locator, read: { up: () => void }): Promise<void> {
  const again = where.locator('[data-act="p2CalAgain"]');
  await expect(again).toBeEnabled();
  read.up();
  await again.click();
}

test('home calendar: rooms that did not load are not "no rooms to book"', async ({ page }) => {
  await mockP2(page);
  const read = await failing(page, ROOMS);
  await openRooms(page);
  const rooms = page.locator('sw-home .door-list');
  await expect(rooms.locator('[data-load-failed]')).toContainText('החדרים לא נטענו');
  await expect(rooms.getByText('אין חדרים להזמנה')).toHaveCount(0);
  // the bookings came: their side says nothing of a failure
  await expect(page.locator('sw-home .pane .bkm').first()).toBeVisible();
  await expect(page.locator('sw-home .pane [data-load-failed]')).toHaveCount(0);
  await serverBack(rooms, read);
  await expect(rooms.locator('.arow')).toHaveCount(2);
  await expect(page.locator('sw-home [data-load-failed]')).toHaveCount(0);
});

test('home calendar: bookings that did not load are not "you have not booked a room"', async ({ page }) => {
  await mockP2(page);
  const read = await failing(page, MINE);
  await openRooms(page);
  const pane = page.locator('sw-home .pane');
  await expect(pane.locator('[data-load-failed]')).toContainText('ההזמנות לא נטענו');
  await expect(pane.getByText('עוד לא הזמנתם חדר.')).toHaveCount(0);
  await expect(page.locator('sw-home .door-list .arow')).toHaveCount(2);
  await serverBack(pane, read);
  await expect(pane.locator('.bkm').first()).toBeVisible();
  await expect(pane.locator('[data-load-failed]')).toHaveCount(0);
});

/** What came before stays. On a phone two rooms are a page and the row "did not load" takes the place of one (home-calendar.ts, book): there one is shown, and the pager leads to the other. */
async function roomsStay(page: Page): Promise<void> {
  const list = page.locator('sw-home .door-list');
  if (page.viewportSize()!.width >= 600) return void (await expect(list.locator('.arow')).toHaveCount(2));
  await expect(list.locator('.arow')).toHaveCount(1);
  const name = list.locator('.arow .at b');
  const first = await name.innerText();
  await list.getByRole('button', { name: 'הבא' }).click();
  await expect(name).not.toHaveText(first);
  await expect(list.locator('.arow')).toHaveCount(1);
  await list.getByRole('button', { name: 'הקודם' }).click();
  await expect(name).toHaveText(first);
}

test('home calendar: what was read before stays on the screen when the next read fails, and is marked', async ({ page }) => {
  await mockP2(page);
  const rooms = await failing(page, ROOMS, 503, 'up');
  const mine = await failing(page, MINE, 503, 'up');
  await openRooms(page);
  const home = page.locator('sw-home');
  await expect(home.locator('.door-list .arow')).toHaveCount(2);
  const before = await home.locator('.pane .bkm').count();
  expect(before).toBeGreaterThan(0);
  rooms.down();
  mine.down();
  await home.locator('[data-act="p2BookNew"][data-id="room-club"]').click();
  await home.locator('[data-sheet="bookNew"] [data-act="p2CalSave"]').click(); // a saved booking reads everything again
  await expect(home.locator('.door-list [data-load-failed]')).toContainText('החדרים לא נטענו');
  await expect(home.locator('.pane [data-load-failed]')).toContainText('ההזמנות לא נטענו');
  await roomsStay(page);
  await expect(home.locator('.pane .bkm')).toHaveCount(page.viewportSize()!.width < 600 ? 1 : before); // on a phone the row takes the place of one here too
});

test('home calendar: a person without rooms and without bookings is still told so', async ({ page }) => {
  await mockP2(page, { empty: true });
  await openRooms(page);
  await expect(page.locator('sw-home .door-list')).toContainText('אין חדרים להזמנה');
  await expect(page.locator('sw-home .pane')).toContainText('עוד לא הזמנתם חדר.');
  await expect(page.locator('sw-home [data-load-failed]')).toHaveCount(0);
});

test('home calendar: a refusal is told in its own words, without a button that cannot help', async ({ page }) => {
  await mockP2(page);
  await failing(page, ROOMS, 403);
  await openRooms(page);
  const rooms = page.locator('sw-home .door-list');
  await expect(rooms.locator('[data-load-failed]')).toContainText('אין הרשאה');
  await expect(rooms.locator('[data-act="p2CalAgain"]')).toHaveCount(0);
  await expect(rooms.getByText('אין חדרים להזמנה')).toHaveCount(0);
});

for (const [name, width, height] of [['a phone', 390, 844], ['a wall panel', 1280, 800]] as const) {
  test(`home calendar: the row "did not load" over a full list makes nothing scroll on ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await mockP2(page);
    // more rooms than one page of the list holds
    const room = (i: number) => ({ calendar_id: i ? `room-${i}` : 'room-club', name: `חדר משותף ${i + 1}`, capacity: 8, open: [{ from: '00:00', to: '24:00' }], entries: [] });
    await page.route((url) => ROOMS.test(url.pathname), (route) => json(route, { rooms: Array.from({ length: 6 }, (_, i) => room(i)) }));
    const rooms = await failing(page, ROOMS, 503, 'up');
    const mine = await failing(page, MINE, 503, 'up');
    await openRooms(page);
    const home = page.locator('sw-home');
    await expect(home.locator('.door-list .arow').first()).toBeVisible();
    const over = () => home.evaluate((el) => ['.hs', '#main', '.door-list', '.pane'].filter((q) => {
      const box = el.shadowRoot!.querySelector(q);
      return !!box && box.scrollHeight - box.clientHeight > 1;
    }));
    const before = await over();
    rooms.down();
    mine.down();
    await home.locator('[data-act="p2BookNew"]').first().click();
    await home.locator('[data-sheet="bookNew"] [data-act="p2CalSave"]').click();
    await expect(home.locator('[data-load-failed]')).toHaveCount(2);
    await expect(home.locator('.door-list .arow').first()).toBeVisible();
    expect(await over()).toEqual(before);
    expect(before).toEqual([]);
  });
}

test('home calendar: when nothing of it is read, no part looks fresh, and yesterday\'s hours are not shown as today\'s', async ({ page }) => {
  await mockP2(page);
  const all = await failing(page, /\/api\/v1\/calendar\/calendars$/, 503, 'up');
  await openRooms(page);
  const home = page.locator('sw-home');
  await expect(home.locator('.door-list .arow')).toHaveCount(2);
  all.down();
  await home.locator('[data-act="p2CalTab"][data-v="day"]').click(); // entering a tab reads again
  await expect(home.locator('.hs-head [data-load-failed]')).toHaveText('לא הצלחנו לטעון את היומן');
  await home.locator('[data-act="p2CalTab"][data-v="book"]').click();
  await expect(home.locator('.door-list [data-load-failed]')).toContainText('החדרים לא נטענו');
  await expect(home.locator('.pane [data-load-failed]')).toContainText('ההזמנות לא נטענו');
  await roomsStay(page); // the same day
  await page.clock.setFixedTime(pinnedNow(page) + 24 * 60 * 60_000);
  await home.locator('.door-list [data-act="p2CalAgain"]').click();
  await expect(home.locator('.door-list .arow')).toHaveCount(0);
  await expect(home.locator('.door-list [data-load-failed]')).toBeVisible();
  await expect(home.getByText('אין חדרים להזמנה')).toHaveCount(0);
  await serverBack(home.locator('.door-list'), all);
  await expect(home.locator('.door-list .arow')).toHaveCount(2);
  await expect(home.locator('[data-load-failed]')).toHaveCount(0);
});

test('home calendar: events alone that did not load leave the rooms that came', async ({ page }) => {
  await mockP2(page);
  const events = await failing(page, /\/api\/v1\/calendar\/occurrences$/);
  await openRooms(page);
  const home = page.locator('sw-home');
  await expect(home.locator('.door-list .arow')).toHaveCount(2);
  await expect(home.locator('.door-list [data-load-failed]')).toHaveCount(0);
  await home.locator('[data-act="p2CalTab"][data-v="day"]').click();
  await expect(home.locator('.hs-head [data-load-failed]')).toHaveText('לא הצלחנו לטעון את היומן');
  await expect(home.getByText('אין אירועים ביום הזה')).toHaveCount(0);
  await serverBack(home.locator('.hs-head'), events);
  await expect(home.locator('[data-load-failed]')).toHaveCount(0);
});

test('home calendar: a refusal of the calendars is told in its own words on the day too, without a button', async ({ page }) => {
  await mockP2(page);
  await failing(page, /\/api\/v1\/calendar\/calendars$/, 403);
  await page.goto('/#/home/calendar');
  const home = page.locator('sw-home');
  await expect(home.getByText('אין הרשאה.')).toBeVisible({ timeout: 45_000 });
  await expect(home.locator('[data-act="p2CalAgain"]')).toHaveCount(0);
  await expect(home.getByText('אין אירועים ביום הזה')).toHaveCount(0);
});

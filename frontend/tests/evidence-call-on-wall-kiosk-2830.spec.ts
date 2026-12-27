import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { installCallsMock, openApp } from './incoming-call-mocks';
import { settle } from './helpers/settle';
import { BASE_CFG, expectWall, install, newMock, profile, wall as display } from './wall-followups-mocks';

// CALL-ON-WALL-KIOSK-2830 (docs/changes/CALL-ON-WALL-KIOSK-2830.md): a call from a door station on a wall display and on the kiosk page, and
// the setting of each screen. The real screens over a mocked API; no station, no real display, no sound.
//   npx playwright test tests/evidence-call-on-wall-kiosk-2830.spec.ts

const CARD = 'sw-incoming-call[screen] section[data-incoming-call]';
const FACE = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#7f93a8"/><rect y="250" width="640" height="110" fill="#56636f"/><circle cx="320" cy="150" r="52" fill="#e3c4a8"/><path d="M215 330q105-150 210 0z" fill="#34495e"/></svg>`;

interface Screen { shown: boolean; calls: Record<string, unknown>[]; down: boolean; reads: number; pictures: number; forbidden: string[] }

async function screenApi(page: Page, over: Partial<Screen> = {}): Promise<Screen> {
  const st: Screen = { shown: true, calls: [{ call_id: 'c1', station_name: 'שער ראשי', elapsed_s: 7, picture: false }], down: false, reads: 0, pictures: 0, forbidden: [], ...over };
  await page.route('**/api/v1/intercom/calls/screen', (r) => {
    st.reads += 1;
    if (st.down) return r.abort();
    return r.fulfill({ json: { shown: st.shown, feed: 'ready', sound: 'silent', sound_reason: 'setting_off', server_time_ms: Date.now(), calls: st.shown ? st.calls : [] } });
  });
  await page.route('**/api/v1/intercom/calls/screen/*/picture.jpg*', (r) => {
    st.pictures += 1;
    return r.fulfill({ contentType: 'image/svg+xml', body: FACE });
  });
  page.on('request', (r) => {
    if (/intercom\/(calls\/active|stations|overview|ws)|access-control\/stations/.test(r.url())) st.forbidden.push(r.url());
  });
  return st;
}

const shot = async (page: Page, info: TestInfo, name: string) => {
  await settle(page);
  if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/${name}-${info.project.name}.png` });
};

async function onlyShows(page: Page, words = 'מצלצלים בשער ראשי') {
  const card = page.locator(CARD);
  await expect(card).toBeVisible({ timeout: 45_000 });
  await expect(card.locator('[data-call-station]')).toHaveText(words);
  await expect(card.locator('[data-call-clock]')).toHaveText(/^00:\d\d$/);
  await expect(card.locator('button, a, wk-action-button')).toHaveCount(0);
  await settle(page); // the card drops in for 220 ms from 8 px above its place and at 98 %: its place is read at rest
  const box = (await card.boundingBox())!;
  const size = page.viewportSize()!;
  expect(box.x >= -0.5 && box.y >= -0.5 && box.x + box.width <= size.width + 0.5 && box.y + box.height <= size.height + 0.5, JSON.stringify(box)).toBe(true);
  return card;
}

test.describe('a wall display', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name === 'mobile', 'a phone never gets the wall display'));

  const wall = async (page: Page, over: Partial<Screen> = {}) => {
    await install(page, newMock({ desktop: true }));
    const st = await screenApi(page, over);
    await page.goto('/?design=a#/');
    await expect(display(page).locator('[data-wall-state="base"]')).toBeVisible({ timeout: 45_000 });
    await expectWall(page);
    return st;
  };

  test('says where somebody rings and how long, with nothing to press; it goes when the call ends', async ({ page }, info) => {
    const st = await wall(page);
    const card = await onlyShows(page);
    await expect(card.locator('[data-call-picture]')).toHaveCount(0);
    await shot(page, info, 'wall-call');
    expect([st.pictures, st.forbidden]).toEqual([0, []]);
    st.calls = [];
    await expect(card).toHaveCount(0, { timeout: 15_000 });
  });

  test('the visitor is seen only where the picture was switched on', async ({ page }, info) => {
    await wall(page, { calls: [{ call_id: 'c1', station_name: 'כניסה ראשית, בניין צפוני', elapsed_s: 7, picture: true }, { call_id: 'c2', station_name: 'חניון', elapsed_s: 20, picture: false }] });
    const card = await onlyShows(page, 'מצלצלים בכניסה ראשית, בניין צפוני');
    await expect(card.locator('[data-call-picture] img')).toBeVisible();
    await expect(card.locator('[data-call-others]')).toHaveText('עוד 1');
    await shot(page, info, 'wall-call-picture');
  });

  test('a screen that was not switched on shows no call', async ({ page }) => {
    const st = await wall(page, { shown: false });
    await expect.poll(() => st.reads).toBeGreaterThan(0);
    await page.waitForTimeout(1500);
    await expect(page.locator(CARD)).toHaveCount(0);
  });

  test('a screen that lost the server lets the old call go by itself', async ({ page }) => {
    test.setTimeout(90_000);
    const st = await wall(page);
    await onlyShows(page);
    st.down = true;
    await expect(page.locator(CARD)).toHaveCount(0, { timeout: 25_000 });
    st.down = false;
    await expect(page.locator(CARD)).toBeVisible({ timeout: 25_000 });
  });

  for (const [what, alerts, windows, seen] of [
    ['a critical alert takes the place of the call', [{ id: 'k1', source: 's', category: 'safety', severity: 'critical', title: 'דליפת מים', place: 'מטבח', body: '', count: 1, first_at: '2026-12-25T08:00:00Z', last_at: '2026-12-25T08:00:00Z', camera_id: null }], [], '[data-wall-takeover="k1"]'],
    ['a display that sleeps by its schedule is not woken by a call', [], [{ days: [], from: '00:00', to: '00:01' }], '[data-wall-state="sleep"]'],
  ] as const) {
    test(what, async ({ page }) => {
      const m = newMock({ desktop: true });
      await install(page, m);
      const config = { ...profile(m).config, schedule: { ...BASE_CFG.schedule, windows } };
      await page.route('**/api/v1/wall/config', (r) => r.fulfill({ json: { title: 'קבלה', area_id: null, floor_id: null, version: 1, config, cameras: [], server_time: new Date().toISOString(), zone: 'Asia/Jerusalem', alerts } }));
      await page.route('**/api/v1/wall/alerts', (r) => r.fulfill({ json: { alerts } }));
      const st = await screenApi(page);
      await page.goto('/?design=a#/');
      await expect(display(page).locator(seen)).toBeVisible({ timeout: 45_000 });
      if (alerts.length) await expect.poll(() => st.reads).toBeGreaterThan(0);
      await page.waitForTimeout(2500);
      await expect(page.locator(CARD)).toHaveCount(0);
    });
  }

  for (const [what, critical] of [['an emergency announcement', true], ['an ordinary announcement', false]] as const) {
    test(`${what} ${critical ? 'takes' : 'does not take'} the place of the call`, async ({ page }) => {
      await install(page, newMock({ desktop: true }));
      await page.route('**/api/v1/wall/announcement', (r) => r.fulfill({ json: { poll_s: 5, critical_close_s: 15, announcement: { id: 'a1', critical, until: new Date(Date.now() + 120_000).toISOString(), texts: [{ language: 'he', text: 'נא לצאת מהבניין' }] } } }));
      const st = await screenApi(page);
      await page.goto('/?design=a#/');
      await expect(page.locator('[data-wall-announcement]')).toBeVisible({ timeout: 45_000 });
      await expect.poll(() => st.reads).toBeGreaterThan(0);
      if (critical) {
        await page.waitForTimeout(1500);
        await expect(page.locator(CARD)).toHaveCount(0);
      } else await onlyShows(page);
    });
  }
});

test.describe('the kiosk page', () => {
  /** Nothing of the header is under the card: its state, its clock and its exit are read while somebody rings. */
  const clearOfHeader = async (page: Page) => {
    const [head, card] = [(await page.locator('kiosk-wall header').boundingBox())!, (await page.locator(CARD).boundingBox())!];
    expect(card.y, 'the card starts under the header').toBeGreaterThanOrEqual(head.y + head.height - 1);
  };

  test('a kiosk account sees the same card and nothing to press', async ({ page }, info) => {
    await install(page, newMock({ wall: false }));
    const st = await screenApi(page);
    await page.goto('/?design=a#/kiosk/all?cols=2&rows=2&rotate=0');
    await onlyShows(page);
    await expect(page.locator('sw-incoming-call')).toHaveCount(1);
    await clearOfHeader(page);
    await shot(page, info, 'kiosk-call');
    expect(st.forbidden).toEqual([]);
  });

  test('a header that names a fault stays in sight over the picture of the visitor, and the tiles do not move', async ({ page }, info) => {
    await install(page, newMock({ wall: false }));
    const items = [{ id: 'r1', label: 'המקליט בחניון לא עונה', status: 'error', recorder_name: 'המקליט בחניון התחתון של הבניין הצפוני' }];
    await page.route('**/api/v1/health/summary', (r) => r.fulfill({ json: { status: 'error', items } }));
    const st = await screenApi(page, { calls: [] });
    await page.goto('/?design=a#/kiosk/all?cols=2&rows=2&rotate=0');
    const pill = page.locator('kiosk-wall [data-kiosk-health]');
    await expect(pill).toHaveAttribute('data-status', 'error', { timeout: 45_000 });
    await settle(page);
    const grid = page.locator('kiosk-wall .grid');
    const before = await grid.boundingBox();
    st.calls = [{ call_id: 'c1', station_name: 'שער ראשי', elapsed_s: 3, picture: true }];
    await onlyShows(page);
    await expect(page.locator(`${CARD} [data-call-picture] img`)).toBeVisible();
    await clearOfHeader(page);
    expect(await grid.boundingBox()).toEqual(before);
    await shot(page, info, 'kiosk-call-fault');
  });

  for (const [what, hash, me, drawn] of [
    ['a site without a recorder', '#/kiosk/all', { mode: 'ha_only' }, '[data-nvr-less]'],
    ['an account whose pages do not include the cameras', '#/kiosk/all', { page_access: { open: ['#/devices/building'], home: '', recordings: false, views: null, sources_limited: false } }, '[data-page-closed]'],
    ['the synoptic map', '#/kiosk/synoptic', {}, 'devices-synoptic'],
  ] as const) {
    test(`${what}: the kiosk address shows the call once`, async ({ page }, info) => {
      await install(page, newMock({ wall: false, me }));
      await screenApi(page);
      await page.goto(`/?design=a${hash}`);
      await expect(page.locator(drawn).first()).toBeAttached({ timeout: 45_000 });
      await expect(page.locator('kiosk-wall')).toHaveCount(0);
      await onlyShows(page);
      await expect(page.locator('sw-incoming-call')).toHaveCount(1);
      await shot(page, info, `kiosk-call-${hash.split('/')[2]}-${drawn.replace(/[^a-z-]/g, '')}`);
    });
  }

  test('a page taller than the screen: the call stays in sight after a scroll', async ({ page }) => {
    await install(page, newMock({ wall: false }));
    const st = await screenApi(page, { calls: [] });
    await page.goto('/?design=a#/kiosk/all?cols=2&rows=2&rotate=0');
    const grid = page.locator('kiosk-wall .grid');
    await expect(grid).toBeVisible({ timeout: 45_000 });
    await grid.evaluate((el: HTMLElement) => (el.style.minBlockSize = '1600px')); // stands for many rows of tiles
    const main = page.locator('sw-app main');
    await main.evaluate((el) => (el.scrollTop = 400));
    expect(await main.evaluate((el) => el.scrollTop), 'the page was scrolled').toBeGreaterThan(300);
    st.calls = [{ call_id: 'c1', station_name: 'שער ראשי', elapsed_s: 3, picture: false }];
    await onlyShows(page);
  });

  test('a desk with the right to answer sees the same card: no answer, no door, no microphone', async ({ page }, info) => {
    const m = await installCallsMock(page);
    const st = await screenApi(page);
    await page.addInitScript(() => {
      const asked: string[] = ((window as unknown as { askedMic: string[] }).askedMic = []);
      const media = navigator.mediaDevices;
      if (media) media.getUserMedia = () => (asked.push('mic'), Promise.reject(new Error('no')));
    });
    await openApp(page, '#/kiosk/all?cols=2&rows=2&rotate=0');
    const card = await onlyShows(page);
    await shot(page, info, 'kiosk-desk');
    await card.click();
    await page.waitForTimeout(1000);
    expect(new URL(page.url()).hash).toMatch(/^#\/kiosk\/all/);
    expect(await page.evaluate(() => (window as unknown as { askedMic: string[] }).askedMic)).toEqual([]);
    expect(m.activeReads, 'one source of calls on a screen').toBe(0);
    expect(st.forbidden.filter((u) => /access-control\/stations|calls\/active/.test(u)), 'nothing about the station is read').toEqual([]);
  });
});

test('the settings: every screen is off, and a person\'s account can be added; there is no setting for more than showing', async ({ page }, info) => {
  await installCallsMock(page, { active: { enabled: false, mode: 'off', sound: 'ring', sound_reason: null, calls: [] } });
  const off = { show: false, stations: [], picture: false, sound: false };
  const view = {
    screens: [{ user_id: 'u-lobby', name: 'לובי', kind: 'wall', ...off }, { user_id: 'u-kiosk', name: 'קיוסק חניון', kind: 'kiosk', ...off }],
    people: [{ id: 'u-desk', name: 'עמדת קבלה' }, { id: 'u-dana', name: 'דנה' }],
    stations: [{ id: 'gate', name: 'שער ראשי' }, { id: 'lobby', name: 'לובי' }],
  };
  let saved: { screens: Record<string, unknown>[] } | null = null;
  await page.route('**/api/v1/intercom/calls/screens', (r) => {
    if (r.request().method() === 'PUT') {
      saved = r.request().postDataJSON() as { screens: Record<string, unknown>[] };
      const kinds: Record<string, [string, string]> = { 'u-lobby': ['לובי', 'wall'], 'u-kiosk': ['קיוסק חניון', 'kiosk'], 'u-desk': ['עמדת קבלה', 'person'] };
      return r.fulfill({ json: { ...view, people: [view.people[1]], screens: saved.screens.map((s) => ({ ...s, name: kinds[s.user_id as string][0], kind: kinds[s.user_id as string][1] })) } });
    }
    return r.fulfill({ json: view });
  });
  let failing = true;
  await page.route('**/api/v1/intercom/calls/screens', (r) => (failing ? r.fulfill({ status: 500, json: { code: 'internal', user_message: 'x' } }) : r.fallback()));
  await openApp(page, '#/system/diagnostics?tab=access-control&card=calls');
  const broken = page.locator('system-call-screens [data-call-screens="error"]');
  await expect(broken).toBeVisible({ timeout: 45_000 });
  await expect(page.locator('sw-fold-cards [data-fold-toggle="calls"]'), 'nothing is claimed about screens that were not read').toContainText('כבוי לעובדים');
  failing = false;
  await broken.locator('sw-button').click();
  const card = page.locator('system-call-screens [data-call-screens="ready"]');
  await expect(card).toBeVisible({ timeout: 45_000 });
  await expect(card.locator('sw-toggle[checked]')).toHaveCount(0);
  const save = card.locator('[data-save-call-screens]');
  const line = page.locator('sw-fold-cards [data-fold-toggle="calls"]');
  await expect(line).toContainText('כבוי');
  await expect(line).not.toContainText('כבוי לעובדים');
  await expect(save).toHaveAttribute('disabled', '');
  await card.scrollIntoViewIfNeeded();
  await shot(page, info, 'settings-off');

  const lobby = card.locator('[data-call-screen="u-lobby"]');
  await lobby.locator('[data-call-screen-show]').click();
  await lobby.locator('[data-call-screen-station="gate"]').click();
  await card.locator('[data-call-screen-add]').selectOption('u-desk');
  const desk = card.locator('[data-call-screen="u-desk"]');
  await expect(desk).toBeVisible();
  await expect(desk.locator('select')).toHaveCount(0);
  await desk.scrollIntoViewIfNeeded();
  await expect(line).toContainText('יש שינויים שלא נשמרו');
  await shot(page, info, 'settings-on');
  await save.click();
  await expect(card.locator('.msg.ok')).toBeVisible();
  await expect(line, 'two screens show calls now').toContainText('כבוי לעובדים · מסכי קיר וקיוסק: 2');
  await shot(page, info, 'settings-saved');
  expect(saved!.screens).toEqual([
    { user_id: 'u-lobby', ...off, show: true, stations: ['gate'] },
    { user_id: 'u-kiosk', ...off },
    { user_id: 'u-desk', ...off, show: true },
  ]);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(wide, 'nothing runs off the side').toBeLessThanOrEqual(1);
});

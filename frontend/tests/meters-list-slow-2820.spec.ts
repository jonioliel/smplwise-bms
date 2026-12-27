import { test, expect, type Page, type Route } from '@playwright/test';
import { fixtureMeters } from '../src/electricity/fixtures';
import { installElectricityMock, PERMS, type MockOptions } from './electricity-mocks';
import { settle } from './helpers/settle';
import { installWaterMock } from './wkwater-mocks';

// METERS-LIST-SLOW-2820: the list of the meters is drawn when the meters came. Before, the electricity list stood in its loading state until the tree
// of the floors and the consumption of the month were answered too (up to 60 s each), and the water list until its open alerts were. What is still on
// its way is never shown as a number or as "there are none".
//   npm run build; SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/meters-list-slow-2820.spec.ts --project=desktop --project=tablet

test.skip(process.env.SW_LIVE === '1', 'mocked answers only');
test.beforeEach(({}, info) => {
  test.skip(info.project.name === 'mobile', 'the table and the tree stand on a desktop and a tablet');
});

const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const rows = (page: Page, module: 'elec' | 'water') => page.locator(`[data-${module}="meters"][data-state="ready"] [data-meters-table] tbody [data-meter]`);
const ids = (page: Page, module: 'elec' | 'water') => rows(page, module).evaluateAll((list) => list.map((r) => `${r.getAttribute('data-meter')}@${Math.round(r.getBoundingClientRect().top)}`));
const go = async (page: Page, route: string) => {
  await page.goto(`/?design=a&skin=classic&scheme=light#${route}`);
  await page.waitForSelector('sw-app');
};

/** A read of the page that the test answers when it wants: `calls` counts the asking, `let` answers all that wait and every later one. */
interface Held {
  calls: number;
  let(how: 'pass' | 'fail'): Promise<void>;
}
async function hold(page: Page, url: string | RegExp): Promise<Held> {
  let how: 'hold' | 'pass' | 'fail' = 'hold';
  const waiting: Route[] = [];
  const answer = async (r: Route): Promise<void> => {
    // the page may have given the request up meanwhile
    await (how === 'fail' ? json(r, { code: 'internal', user_message: 'השרת לא ענה' }, 500) : r.fallback()).catch(() => undefined);
  };
  const held: Held = {
    calls: 0,
    async let(next) {
      how = next;
      await Promise.all(waiting.splice(0).map(answer));
    },
  };
  await page.route(url, (r) => {
    held.calls += 1;
    if (how === 'hold') return void waiting.push(r);
    return answer(r);
  });
  return held;
}

/** A quantity as the page writes it. */
const written = (kwh: number) => kwh.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const TREE = '**/api/v1/devices/tree';
const MONTH = /\/api\/v1\/energy\/consumption\?/;
const ALERTS = /\/api\/v1\/infra\/water\/events\?/;

test.describe('electricity', () => {
  const some = fixtureMeters()[0];

  test('the tree of the devices never answers: the meters stand on their floors, with their month', async ({ page }) => {
    await installElectricityMock(page, { perms: PERMS.bills });
    await hold(page, TREE);
    await go(page, '/infra/electricity/meters');
    await expect(rows(page, 'elec')).toHaveCount(12);
    await expect(page.locator(`[data-area-tree] [data-place-row="floor:${some.floor_id}"]`)).toBeVisible();
    await expect(page.locator('[data-area-tree] [data-place-row="floor:_none"]')).toHaveCount(0);
  });

  test('the consumption of a period never answers: every meter has the number of its month', async ({ page }) => {
    await installElectricityMock(page, { perms: PERMS.bills });
    await hold(page, MONTH);
    await go(page, '/infra/electricity/meters');
    await expect(rows(page, 'elec')).toHaveCount(12);
    const cell = rows(page, 'elec').and(page.locator(`[data-meter="${some.id}"]`)).locator('td').nth(4);
    await expect(cell).toHaveText(written(some.month_kwh ?? 0));
  });

  test('sixty meters: the month is there, though the server answers about fifty in one question', async ({ page }) => {
    const mock = await installElectricityMock(page, { perms: PERMS.bills });
    const first = mock.meters[0];
    for (let i = 0; i < 48; i++) mock.meters.push({ ...first, id: `x${i}`, display_name: `מונה נוסף ${i + 1}`, source_ref: `sensor.x${i}_energy` });
    await page.route(MONTH, (r) => ((new URL(r.request().url()).searchParams.get('meter_ids') ?? '').split(',').length > 50 ? json(r, { code: 'validation', user_message: 'רשימת המונים אינה תקינה (עד 50).' }, 422) : r.fallback()));
    await go(page, '/infra/electricity/meters');
    await expect(rows(page, 'elec')).toHaveCount(60);
    await expect(rows(page, 'elec').first().locator('td').nth(4)).toHaveText(written(first.month_kwh));
  });

  test('a floor in the address: its meters, never an empty list', async ({ page }) => {
    await installElectricityMock(page, { perms: PERMS.bills });
    await hold(page, TREE);
    await go(page, `/infra/electricity/meters?area=floor:${some.floor_id}`);
    await expect(rows(page, 'elec')).toHaveCount(fixtureMeters().filter((m) => m.floor_id === some.floor_id).length);
    await expect(page.locator('[data-no-results]')).toHaveCount(0);
  });

  test('"try again" asks anew: another part of the page still waits for the same read', async ({ page }) => {
    const server: MockOptions = { perms: PERMS.bills, meters: 'error' };
    await installElectricityMock(page, server);
    await hold(page, TREE);
    let stuck = 0;
    let stick = false;
    await page.route('**/api/v1/energy/meters', (r) => {
      if (!stick) return r.fallback();
      stick = false;
      stuck += 1; // this one is never answered
      return undefined;
    });
    await go(page, '/infra/electricity/meters');
    const failed = page.locator('[data-elec="meters"][data-state="error"]');
    await expect(failed).toBeVisible();
    // the same address, asked by somebody else on the page and never answered: a second meters page beside this one
    stick = true;
    await page.evaluate(() => {
      const beside = document.createElement('elec-meters-page');
      beside.style.display = 'none';
      beside.setAttribute('data-beside', '');
      document.body.appendChild(beside);
    });
    await expect.poll(() => stuck).toBe(1);
    server.meters = 'ready';
    await failed.locator('button').first().click();
    await expect(rows(page, 'elec')).toHaveCount(12);
  });
});

test.describe('water', () => {
  const tile = (page: Page) => page.locator('[data-water="meters"] [data-t="leaks"]');
  const leak = (page: Page) => rows(page, 'water').and(page.locator('[data-meter="w2"]')).locator('[data-status="leak"]');

  /** The cell of the night flow of w1: the sign of what is on its way, or failed, stands inside it and goes when the number comes. */
  const nightCell = (page: Page) => rows(page, 'water').and(page.locator('[data-meter="w1"]')).locator('td[data-label="ספיקת לילה"]');

  test('the alerts are on their way: the meters stand, nothing says there are none, and the rows stay where they are', async ({ page }) => {
    await installWaterMock(page);
    const alerts = await hold(page, ALERTS);
    const series = await hold(page, /\/api\/v1\/infra\/water\/meters\/[^/]+\/series\?/);
    await go(page, '/infra/water/meters');
    await expect(rows(page, 'water')).toHaveCount(6);
    await expect(tile(page)).toHaveText('…');
    await expect(rows(page, 'water').locator('[data-alerts="loading"]')).toHaveCount(6);
    await expect(nightCell(page)).toHaveText('…');
    await page.evaluate(() => document.fonts.ready); // the letters of the page itself: they come once, and not with the alerts
    await settle(page); // the table comes in with a move of 6 px, a quarter of a second long
    const before = await ids(page, 'water');
    await series.let('pass');
    await expect(nightCell(page)).toHaveText(/\d/);
    expect(await ids(page, 'water'), 'the night flows move no row').toEqual(before);
    await alerts.let('pass');
    await expect(tile(page)).toHaveText('1');
    await expect(leak(page)).toBeVisible();
    await expect(page.locator('[data-alerts]')).toHaveCount(0);
    expect(await ids(page, 'water'), 'the same rows at the same height').toEqual(before);
  });

  test('the alerts failed: it is said, and "try again" brings them', async ({ page }) => {
    await installWaterMock(page);
    const alerts = await hold(page, ALERTS);
    await alerts.let('fail');
    await go(page, '/infra/water/meters');
    await expect(rows(page, 'water')).toHaveCount(6);
    await expect(tile(page)).toHaveText('–');
    await expect(rows(page, 'water').locator('[data-alerts="failed"]')).toHaveCount(6);
    const note = page.locator('[data-alerts-failed]');
    await expect(note).toContainText('ההתראות לא נטענו');
    await alerts.let('pass');
    await note.locator('sw-button').click();
    await expect(tile(page)).toHaveText('1');
    await expect(note).toHaveCount(0);
  });

  test('the alerts are stuck: after half a minute it is said, and "try again" does not wait for the stuck read', async ({ page }) => {
    await page.clock.install();
    await installWaterMock(page);
    const alerts = await hold(page, ALERTS);
    await go(page, '/infra/water/meters');
    await expect(rows(page, 'water')).toHaveCount(6);
    await expect.poll(() => alerts.calls).toBeGreaterThan(0);
    await page.clock.fastForward(31_000);
    await expect(page.locator('[data-alerts-failed]')).toBeVisible();
    await expect(rows(page, 'water')).toHaveCount(6);
    const asked = alerts.calls;
    await page.locator('[data-alerts-failed] sw-button').click();
    await expect.poll(() => alerts.calls, 'a new read').toBe(asked + 1);
    await expect(tile(page), 'on its way again, not failed').toHaveText('…');
    await alerts.let('pass');
    await expect(tile(page)).toHaveText('1');
  });

  test('a round that fails later keeps the alerts that are known, and says that they are not of now', async ({ page }) => {
    await page.clock.install();
    await installWaterMock(page);
    const alerts = await hold(page, ALERTS);
    await alerts.let('pass');
    await go(page, '/infra/water/meters');
    await expect(tile(page)).toHaveText('1');
    await alerts.let('fail');
    const asked = alerts.calls;
    await page.clock.fastForward(61_000);
    await expect.poll(() => alerts.calls).toBeGreaterThan(asked);
    await expect(tile(page)).toHaveText('1');
    await expect(leak(page)).toBeVisible();
    await expect(page.locator('[data-alerts-failed]')).toHaveCount(0);
    const note = page.locator('[data-alerts-stale]');
    await expect(note).toContainText('ההתראות לא התעדכנו');
    const pressed = alerts.calls;
    await note.locator('sw-button').click();
    await expect.poll(() => alerts.calls, 'the press asks').toBe(pressed + 1); // answered with a failure; asked later, it would pass, and the line would go before the next press
    await expect(note, 'the press alone changes nothing: the read failed again').toBeVisible();
    await alerts.let('pass');
    await note.locator('sw-button').click();
    await expect(note).toHaveCount(0);
    await expect(tile(page)).toHaveText('1');
  });

  test('the leak rules failed at first: the next round reads them, and the night flows come', async ({ page }) => {
    await page.clock.install();
    await installWaterMock(page);
    const rules = await hold(page, /\/api\/v1\/infra\/water\/alerts(\?|$)/);
    await rules.let('fail');
    await go(page, '/infra/water/meters');
    await expect(rows(page, 'water')).toHaveCount(6);
    const night = rows(page, 'water').and(page.locator('[data-meter="w1"]')).locator('[data-night]');
    await expect(night, 'the window is not known: not "no number"').toHaveAttribute('data-night', 'failed');
    const asked = rules.calls;
    await rules.let('pass');
    await page.clock.fastForward(61_000);
    await expect.poll(() => rules.calls, 'asked again').toBeGreaterThan(asked);
    await expect(nightCell(page)).toHaveText(/\d/);
    await expect(night, 'no sign beside a number').toHaveCount(0);
    const after = rules.calls;
    await page.clock.fastForward(61_000);
    await page.clock.fastForward(61_000);
    expect(rules.calls, 'and once they were read, not again').toBe(after);
  });

  test('the next night did not load: the number of the night before is not shown as if it were of now', async ({ page }) => {
    await page.clock.install();
    await installWaterMock(page);
    const series = await hold(page, /\/api\/v1\/infra\/water\/meters\/[^/]+\/series\?/);
    await series.let('pass');
    await go(page, '/infra/water/meters');
    const night = rows(page, 'water').and(page.locator('[data-meter="w1"]')).locator('[data-night]');
    await expect(nightCell(page)).toHaveText(/\d/);
    await expect(night, 'no sign beside a number').toHaveCount(0);
    await series.let('fail');
    await page.clock.fastForward(24 * 3_600_000);
    await expect(night).toHaveAttribute('data-night', 'failed');
  });

  test('the night flow is on its way: a sign of loading, not the dash of "no number"', async ({ page }) => {
    await installWaterMock(page);
    const series = await hold(page, /\/api\/v1\/infra\/water\/meters\/[^/]+\/series\?/);
    await go(page, '/infra/water/meters');
    await expect(rows(page, 'water')).toHaveCount(6);
    const night = rows(page, 'water').and(page.locator('[data-meter="w1"]')).locator('[data-night]');
    await expect(night).toHaveAttribute('data-night', 'loading');
    await series.let('fail');
    await expect(night).toHaveAttribute('data-night', 'failed');
  });
});

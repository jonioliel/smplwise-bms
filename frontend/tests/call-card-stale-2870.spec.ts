import { expect, test, type Page } from '@playwright/test';
import { install, newMock } from './wall-followups-mocks';

// CALL-CARD-STALE-2870 (docs/changes/CALL-CARD-STALE-2870.md): a wall display and the kiosk page stop showing a call SCREEN_STALE_MS (12 s) after
// the last answer of the server, whenever its reads fail. The time of the page and the answers are in the hands of the test: nothing here waits for
// real time to pass, so a busy machine changes nothing.
//   npx playwright test tests/call-card-stale-2870.spec.ts

const EL = 'sw-incoming-call[screen]';
const CARD = `${EL} section[data-incoming-call]`;
const STALE = 12_000;
const READ = 3_000; // between two reads while a call is shown (pollDelay)

interface Line { down: boolean; hold: boolean; ringing: boolean; waiting: (() => void)[] }
type Card = HTMLElement & { loading: boolean; tick: number; held: boolean };
type W = Window & { line: Line; card?: Card; spot?: Node };

/** The reads of the screen are answered inside the page: at once, or when the test lets them go; with the call, without it, or not at all. */
const answers = (page: Page) => page.addInitScript(() => {
  const w = window as unknown as W;
  w.line = { down: false, hold: false, ringing: true, waiting: [] };
  const send = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (!/intercom\/calls\/screen(\?|$)/.test(url)) return send(input, init);
    return new Promise((ok, no) => {
      const go = () => {
        if (w.line.down) return no(new TypeError('Failed to fetch'));
        const calls = w.line.ringing ? [{ call_id: 'c1', station_name: 'שער ראשי', elapsed_s: 7, picture: false }] : [];
        ok(new Response(JSON.stringify({ shown: true, feed: 'ready', sound: 'silent', sound_reason: 'setting_off', server_time_ms: Date.now(), calls }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
      };
      if (w.line.hold) w.line.waiting.push(go);
      else go();
    });
  };
});

const line = (page: Page, set: Partial<Line>) => page.evaluate((s) => void Object.assign((window as unknown as W).line, s), set);
const waiting = (page: Page) => page.evaluate(() => (window as unknown as W).line.waiting.length);
const held = (page: Page, on: boolean) => page.locator(EL).evaluate((el, v) => void ((el as Card).held = v), on);

/** Until the page has dealt with every answer it was given, and has drawn. */
const dealt = (page: Page) => page.locator(EL).evaluate(async (el) => {
  const beat = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
  const w = window as unknown as W;
  for (let i = 0; i < 500 && (el as Card).loading && !w.line.waiting.length; i++) await beat();
  for (let i = 0; i < 5; i++) await beat();
});

async function pass(page: Page, ms: number) {
  await page.clock.runFor(ms);
  await dealt(page);
}

async function letGo(page: Page) {
  await page.evaluate(() => { const l = (window as unknown as W).line; l.hold = false; l.waiting.splice(0).forEach((go) => go()); });
  await dealt(page);
}

const drawn = (page: Page) => page.locator(CARD).count();

const SCREENS = {
  wall: { hash: '#/', mock: { desktop: true } },
  kiosk: { hash: '#/kiosk/all?cols=2&rows=2&rotate=0', mock: { wall: false } },
} as const;

/** The call is on the screen, only the test moves the time, and the last answer came `after` ms after a beat of the card's clock. */
async function ringing(page: Page, who: keyof typeof SCREENS, after = 400) {
  await page.clock.install();
  await answers(page);
  await install(page, newMock({ ...SCREENS[who].mock }));
  await page.goto(`/?design=a${SCREENS[who].hash}`);
  await expect(page.locator(CARD)).toBeVisible({ timeout: 45_000 });
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5_000));
  await dealt(page);
  await line(page, { hold: true });
  for (let i = 0; i < 40 && !(await waiting(page)); i++) await pass(page, 100);
  expect(await waiting(page), 'a read is on its way').toBe(1);
  const beat = () => page.locator(EL).evaluate((el) => (el as Card).tick);
  const was = await beat();
  for (let i = 0; i < 30 && (await beat()) === was; i++) await page.clock.runFor(50);
  expect(await beat(), 'the clock of the card beats').toBeGreaterThan(was);
  await pass(page, after);
  await letGo(page); // the last answer: its age is counted from here
  expect(await drawn(page)).toBe(1);
}

for (const who of ['wall', 'kiosk'] as const) {
  test.describe(who === 'wall' ? 'a wall display' : 'the kiosk page', () => {
    test.beforeEach(({}, info) => test.skip(who === 'wall' && info.project.name === 'mobile', 'a phone never gets the wall display'));

    // the last answer came 400 to 450 ms after a beat, so the beats are at 11.6 s and 12.6 s of its age, or up to 50 ms before
    for (const [late, what] of [[100, 'at once after the call became old'], [300, 'between two beats of the clock'], [530, 'just before the next beat'], [700, 'after the next beat']] as const) {
      test(`a read that fails ${what}: the old call goes, and it is back with the server`, async ({ page }) => {
        await ringing(page, who);
        await line(page, { down: true });
        for (let i = 0; i < STALE / READ - 1; i++) await pass(page, READ); // three reads fail while the answer is fresh
        expect(await drawn(page), 'a server that was lost for a moment does not take the call off').toBe(1);
        await line(page, { hold: true });
        await pass(page, READ);
        expect(await waiting(page), 'the fourth read is on its way').toBe(1);
        expect(await drawn(page), 'not a moment too early').toBe(1);
        await pass(page, late);
        await letGo(page);
        expect(await drawn(page), 'the call is old and leaves the screen').toBe(0);
        await pass(page, 30_000);
        expect(await drawn(page)).toBe(0);

        await line(page, { down: false }); // the server is back and somebody still rings
        await pass(page, 2 * READ);
        expect(await drawn(page), 'the call that still rings is back').toBe(1);
        const clock = page.locator(`${CARD} [data-call-clock]`);
        const said = await clock.textContent();
        await pass(page, 1_000);
        expect(await clock.textContent(), 'and its clock runs').not.toBe(said);
        await line(page, { ringing: false });
        await pass(page, READ);
        expect(await drawn(page), 'the call ended').toBe(0);
      });
    }

    test('a line that hangs: the old call goes without any answer', async ({ page }) => {
      await ringing(page, who);
      await line(page, { hold: true, down: true });
      await pass(page, STALE - 100);
      expect(await drawn(page)).toBe(1);
      await pass(page, 1_100);
      expect(await drawn(page)).toBe(0);
    });

    test('a line that is cut at once, before a second answer: the old call goes', async ({ page }) => {
      await ringing(page, who, 0);
      await line(page, { down: true });
      for (let i = 0; i < 5; i++) await pass(page, READ);
      expect(await drawn(page)).toBe(0);
    });

    test('a call that waited behind an alert and came out just before it became old goes as well', async ({ page }) => {
      await ringing(page, who);
      await line(page, { down: true });
      await held(page, true);
      await dealt(page);
      expect(await drawn(page), 'the alert is more important').toBe(0);
      for (let i = 0; i < 3; i++) await pass(page, READ); // the reads that failed meanwhile stopped the clock of the card
      await pass(page, 2_900);
      await held(page, false);
      await dealt(page);
      expect(await drawn(page), 'the answer is still fresh').toBe(1);
      await line(page, { hold: true }); // the next read hangs: only the clock of the card can take it off
      await pass(page, 1_200);
      expect(await drawn(page)).toBe(0);
    });

    test('a page that slept: the first beat after it takes the old call off', async ({ page }) => {
      await ringing(page, who);
      await line(page, { down: true });
      await page.clock.fastForward(60_000); // as in a tab in the background: whatever was due happens once, now
      await dealt(page);
      expect(await drawn(page)).toBe(0);
    });

    test('an element that left the page and came back without a server does not show the old call', async ({ page }) => {
      await ringing(page, who);
      await line(page, { down: true });
      await page.locator(EL).evaluate((el) => {
        const w = window as unknown as W;
        [w.card, w.spot] = [el as Card, el.parentNode!];
        el.remove();
      });
      await page.clock.runFor(STALE + 500);
      await page.evaluate(() => { const w = window as unknown as W; w.spot!.appendChild(w.card!); });
      await dealt(page);
      expect(await drawn(page)).toBe(0);
    });
  });
}

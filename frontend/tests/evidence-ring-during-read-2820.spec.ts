import { test, expect, type Locator, type Page, type WebSocketRoute } from '@playwright/test';
import { mockHome } from './home-simple-mocks';
import { BANNER, GATE_CALL, installCallsMock, LOBBY_CALL, openApp } from './incoming-call-mocks';

// RING-DURING-READ-2820: the notice of a ring says only "something changed", and the screen then reads the list of calls. A notice that came
// while another read was on its way was dropped: the ring appeared (and sounded) at the next poll, up to 20 s later, or never when it was
// shorter. The staff banner and the home sheet are one element; both are checked, and the end of a call too.
//   1. a ring in the middle of a read is on the screen within 3 s; 2. an ended call leaves within 2 s (its poll is every 3 s);
//   3. a storm of notices makes one read at a time, few reads, and none after it;
//   4. an element that left the page during a read (staff screen to home screen) neither reads nor rings when the answer comes, and one that comes
//      back in the middle of it shows the ring and reads at one pace;
//   5. a read that hangs ends after 8 s, and one that failed after a notice is tried again after 4 s;
//   6. who answers and leaves before the station's details came (also when they come back, and when the call itself is gone by then) opens no
//      microphone and sends no answer (staff: on the home sheet the button waits for the details);
//   7. a second call is answered only once the server let go of the first talk, and a talk behind the call in front has its line and its end.

test.use({ serviceWorkers: 'block' });
test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop' && process.env.SW_ALL_SIZES !== '1', 'one size: the timing of the reads (SW_ALL_SIZES=1: all three)'));

interface Line {
  calls: Record<string, unknown>[];
  hold: boolean;
  fail: boolean;
  reads: number;
  open: number;
  most: number;
  /** the answers that were made and are on their way */
  waiting: (() => void)[];
  notice(): void;
}

/** The list of calls and its notices, over the mocks of the screen (the last route answers first). */
async function line(page: Page): Promise<Line> {
  const sockets: WebSocketRoute[] = [];
  const l: Line = { calls: [], hold: false, fail: false, reads: 0, open: 0, most: 0, waiting: [], notice: () => sockets.forEach((s) => s.send(JSON.stringify({ type: 'intercom_refresh', payload: {} }))) };
  await page.routeWebSocket(/\/api\/v1\/intercom\/ws/, (ws) => void sockets.push(ws));
  await page.route('**/api/v1/intercom/calls/active', async (route) => {
    const body = JSON.stringify({ enabled: true, mode: 'everyone', sound: 'ring', sound_reason: null, feed: 'ready', server_time_ms: Date.now(), calls: l.calls });
    l.reads += 1;
    l.open += 1;
    l.most = Math.max(l.most, l.open);
    if (l.hold) await new Promise<void>((go) => l.waiting.push(go));
    l.open -= 1;
    if (l.fail) await route.abort();
    else await route.fulfill({ contentType: 'application/json', body }).catch(() => undefined); // the page may have given it up
  });
  return l;
}

const APPS: { who: string; tag: string; open: (page: Page) => Promise<{ l: Line; call: Locator }> }[] = [
  {
    who: 'staff',
    tag: 'sw-incoming-call',
    open: async (page) => {
      await installCallsMock(page);
      const l = await line(page);
      await openApp(page);
      return { l, call: page.locator(BANNER) };
    },
  },
  {
    who: 'home',
    tag: 'sw-home-call',
    open: async (page) => {
      await mockHome(page);
      const l = await line(page);
      await page.goto('/#/home/r/home');
      await page.locator('sw-home').waitFor();
      return { l, call: page.locator('sw-home-call section.call') };
    },
  },
];

/** The reads of the start are over. */
async function quiet(page: Page, l: Line): Promise<void> {
  await expect.poll(() => l.reads, { timeout: 60_000 }).toBeGreaterThan(0);
  let seen = -1;
  while (seen !== l.reads) {
    seen = l.reads;
    await page.waitForTimeout(1500);
  }
}

for (const { who, tag, open } of APPS) {
  test(`${who}: a ring that comes while the list is on its way is shown at once`, async ({ page }) => {
    const { l, call } = await open(page);
    await quiet(page, l);
    await expect(call).toHaveCount(0);
    l.hold = true;
    l.notice();
    await expect.poll(() => l.waiting.length).toBe(1); // an answer without the call is on its way
    l.calls = [{ ...GATE_CALL }];
    l.notice(); // the ring
    await page.waitForTimeout(200);
    l.hold = false;
    l.waiting.forEach((go) => go());
    await expect(call).toBeVisible({ timeout: 3_000 });
  });

  test(`${who}: a call that ends while the list is on its way leaves at once`, async ({ page }) => {
    const { l, call } = await open(page);
    l.calls = [{ ...GATE_CALL }];
    l.notice();
    await expect(call).toBeVisible({ timeout: 60_000 });
    l.hold = true;
    l.notice();
    await expect.poll(() => l.waiting.length).toBe(1);
    l.calls = [];
    l.notice(); // it ended
    await page.waitForTimeout(200);
    l.hold = false;
    l.waiting.forEach((go) => go());
    await expect(call).toHaveCount(0, { timeout: 2_000 });
  });

  test(`${who}: a storm of notices is few reads, one at a time, and it ends`, async ({ page }) => {
    const { l } = await open(page);
    await quiet(page, l);
    const before = l.reads;
    l.most = 0;
    const t0 = Date.now();
    for (let i = 0; i < 60; i++) {
      l.notice();
      await page.waitForTimeout(50);
    }
    await page.waitForTimeout(1000);
    const took = Date.now() - t0; // as long as it really took: a loaded machine is slower
    const made = l.reads - before;
    expect(l.most).toBeLessThanOrEqual(1);
    expect(made).toBeGreaterThan(0);
    expect(made).toBeLessThanOrEqual(Math.floor(took / 500) + 2); // two a second
    await page.waitForTimeout(3000);
    expect(l.reads - before).toBe(made);
  });

  test(`${who}: a ring does not wait for a read that hangs, and the late answer does not take it off`, async ({ page }) => {
    const { l, call } = await open(page);
    await quiet(page, l);
    l.hold = true;
    l.notice();
    await expect.poll(() => l.waiting.length).toBe(1); // this one hangs; its answer has no call
    l.hold = false;
    l.calls = [{ ...GATE_CALL }];
    l.most = 0;
    l.notice(); // the ring
    await expect(call).toBeVisible({ timeout: 8_000 }); // five seconds, and the read
    expect(l.most).toBe(2);
    l.waiting.forEach((go) => go());
    await page.waitForTimeout(1_000);
    await expect(call).toBeVisible();
  });

  test(`${who}: an element that left the page during a read neither reads nor rings`, async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { chimes: number };
      w.chimes = 0;
      const make = AudioContext.prototype.createOscillator;
      AudioContext.prototype.createOscillator = function (this: AudioContext) {
        w.chimes += 1;
        return make.call(this);
      };
    });
    const { l } = await open(page);
    await quiet(page, l);
    await page.keyboard.press('Shift'); // the first touch of the page: from here on it may sound
    l.hold = true;
    l.calls = [{ ...GATE_CALL }];
    l.notice(); // the ring: the answer with the call is on its way
    await expect.poll(() => l.waiting.length).toBe(1);
    const before = l.reads;
    await page.locator(tag).evaluate((el) => el.remove());
    l.hold = false;
    l.waiting.forEach((go) => go());
    await page.waitForTimeout(7_000); // two polls of a shown call
    expect(l.reads).toBe(before);
    expect(await page.evaluate(() => (window as unknown as { chimes: number }).chimes)).toBe(0);
  });

  test(`${who}: an element that leaves and comes back during a read shows the ring, and reads at one pace`, async ({ page }) => {
    const { l, call } = await open(page);
    await quiet(page, l);
    l.hold = true;
    l.notice();
    await expect.poll(() => l.waiting.length).toBe(1);
    await page.locator(tag).evaluate((el) => {
      const at = el.nextSibling;
      const home = el.parentNode!;
      el.remove();
      home.insertBefore(el, at);
    });
    l.calls = [{ ...GATE_CALL }];
    l.hold = false;
    l.waiting.forEach((go) => go());
    await expect(call).toBeVisible({ timeout: 3_000 });
    await page.waitForTimeout(1_000);
    const before = l.reads;
    await page.waitForTimeout(9_000);
    expect(l.reads - before).toBeLessThanOrEqual(4); // one every 3 s
  });

  test(`${who}: a ring does not wait a minute for a read that hangs`, async ({ page }) => {
    const { l, call } = await open(page);
    await quiet(page, l);
    l.hold = true;
    l.notice();
    await expect.poll(() => l.waiting.length).toBe(1); // it never comes back
    l.hold = false;
    l.calls = [{ ...GATE_CALL }];
    l.notice(); // the ring
    await expect(call).toBeVisible({ timeout: 12_000 }); // the deadline of 8 s, and the read
  });

  test(`${who}: a read that failed after a ring is tried again after a moment`, async ({ page }) => {
    const { l, call } = await open(page);
    await quiet(page, l);
    l.fail = true;
    const before = l.reads;
    l.calls = [{ ...GATE_CALL }];
    l.notice(); // the ring
    await expect.poll(() => l.reads).toBeGreaterThan(before);
    await page.waitForTimeout(500);
    l.fail = false;
    await expect(call).toBeVisible({ timeout: 7_000 }); // the usual poll is 20 s
  });
}

for (const what of ['stays', 'leaves', 'leaves and comes back', 'the call ends']) {
  const times = what === 'stays' ? 1 : 0;
  test(`staff: answers, and before the details of the station came: ${what} - ${times ? 'one microphone, one answer' : 'no microphone and no answer'}`, async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { mics: number };
      w.mics = 0;
      navigator.mediaDevices.getUserMedia = () => {
        w.mics += 1;
        return Promise.reject(new DOMException('no', 'NotAllowedError'));
      };
    });
    const { l, call } = await APPS[0].open(page);
    let answers = 0;
    page.on('request', (r) => void (r.method() === 'POST' && /\/intercom\/stations\/[^/]+\/call$/.test(r.url()) && (answers += 1)));
    let details = () => {};
    const wait = new Promise<void>((r) => (details = r));
    await page.route('**/api/v1/access-control/stations/*/media', async (route) => {
      await wait;
      await route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ station_id: 'gate', mode: 'video_talk', state: 'ready', reason: null, video: null, listen: false, expires_at: null, talk: { available: true, reason: null, transport: 'arx', codec: 'pcmu', duplex: 'full', max_seconds: 300, sample_rate: 8000, frame_ms: 20, busy: false } }),
      });
    });
    await quiet(page, l);
    l.calls = [{ ...GATE_CALL }];
    l.notice();
    await expect(call).toBeVisible();
    await call.locator('[data-call-answer]').click();
    const hash = await page.evaluate(() => window.location.hash);
    if (what === 'leaves') await page.locator('sw-incoming-call').evaluate((el) => el.remove());
    if (what === 'leaves and comes back')
      await page.locator('sw-incoming-call').evaluate((el) => {
        const at = el.nextSibling;
        const home = el.parentNode!;
        el.remove();
        home.insertBefore(el, at);
      });
    if (what === 'the call ends') {
      l.calls = [];
      l.notice();
      await expect(call).toHaveCount(0);
    }
    details();
    await page.waitForTimeout(1_500);
    expect(await page.evaluate(() => (window as unknown as { mics: number }).mics)).toBe(times);
    expect(answers).toBe(times);
    expect(await page.evaluate(() => window.location.hash)).toBe(hash);
  });
}

test('staff: two calls: the talk behind has its line, and the second is answered once the server let go of the first', async ({ page, browserName }, info) => {
  test.skip(browserName !== 'chromium', 'the microphone is made from an audio context');
  await page.addInitScript(() => {
    const w = window as unknown as { tracks: MediaStreamTrack[] };
    w.tracks = [];
    navigator.mediaDevices.getUserMedia = async () => {
      const { stream } = new AudioContext().createMediaStreamDestination();
      w.tracks.push(...stream.getTracks());
      return stream;
    };
  });
  await installCallsMock(page, { media: { gate: 'talk', lobby: 'talk' } });
  const l = await line(page);
  const said: string[] = [];
  let asked = 0;
  await page.routeWebSocket(/\/access-control\/talk\/[^/]+\/ws/, (ws) => ws.send(JSON.stringify({ type: 'talk/state', value: 'open' })));
  await page.route('**/api/v1/access-control/stations/*/talk', async (route) => {
    const id = `talk-${route.request().url().split('/').at(-2)}`;
    said.push(`start ${id}`);
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ session: id, ws_path: `api/v1/access-control/talk/${id}/ws`, max_seconds: 300 }) });
  });
  await page.route('**/api/v1/access-control/talk/*/stop', async (route) => {
    asked += 1;
    said.push(asked < 3 ? 'stop asked' : 'closed');
    if (asked < 3) await route.fulfill({ contentType: 'application/json', body: '{"stopped":true}' });
    else await route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ code: 'intercom_talk_not_found', user_message: '', retryable: false, correlation_id: 't', details: {} }) });
  });
  await page.route('**/api/v1/intercom/stations/*/call', async (route) => {
    said.push(`answer ${route.request().url().split('/').at(-2)}`);
    await route.fallback();
  });
  await openApp(page);
  await quiet(page, l);
  l.calls = [{ ...GATE_CALL }];
  l.notice();
  const call = page.locator(BANNER);
  await expect(call).toBeVisible();
  await call.locator('[data-call-answer]').click();
  await expect(call.locator('[data-call-talk="talking"]')).toBeVisible();
  l.calls = [{ ...GATE_CALL, state: 'in_call', answered_by_me: true }, { ...LOBBY_CALL }];
  l.notice();
  await expect(call.locator('[data-call-next]')).toBeVisible();
  await expect(call.locator('[data-call-elsewhere]')).toHaveCount(0); // the talk is the one in front
  await call.locator('[data-call-next]').click();
  await expect(call).toHaveAttribute('data-station', 'lobby');
  await expect(call.locator('[data-call-elsewhere]')).toContainText('המיקרופון פתוח בשער ראשי');
  await expect(call.locator('[data-call-disconnect]')).toBeVisible();
  const box = (await call.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  await page.screenshot({ path: info.outputPath(`two-calls-${info.project.name}.png`) });
  await call.locator('[data-call-answer]').click();
  await expect.poll(() => said.length, { timeout: 10_000 }).toBe(7);
  expect(said.slice(2, 5)).toEqual(['stop asked', 'stop asked', 'closed']);
  expect(said.slice(5).sort()).toEqual(['answer lobby', 'start talk-lobby']);
  expect(await page.evaluate(() => (window as unknown as { tracks: MediaStreamTrack[] }).tracks.map((t) => t.readyState))).toEqual(['ended', 'live']);
  await expect(call.locator('[data-call-elsewhere]')).toHaveCount(0);
});

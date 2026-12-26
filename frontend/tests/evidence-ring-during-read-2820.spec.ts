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
//   5. a read that hangs ends after 8 s, and one that failed after a notice is tried again after 4 s, also when an older answer comes meanwhile;
//   6. who answers and leaves before the station's details came (also when they come back, and when the call itself is gone by then) opens no
//      microphone and sends no answer (staff: on the home sheet the button waits for the details);
//   7. a second call is answered only once the server let go of the first talk, and a talk behind the call in front has its line and its end;
//   8. details that are late hold "decline" for 8 s, and the next press reads them again.

test.use({ serviceWorkers: 'block' });
test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop' && process.env.SW_ALL_SIZES !== '1', 'one size: the timing of the reads (SW_ALL_SIZES=1: all three)'));

interface Line {
  calls: Record<string, unknown>[];
  hold: boolean;
  fail: boolean;
  /** the next read alone fails */
  failNext: boolean;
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
  const l: Line = { calls: [], hold: false, fail: false, failNext: false, reads: 0, open: 0, most: 0, waiting: [], notice: () => sockets.forEach((s) => s.send(JSON.stringify({ type: 'intercom_refresh', payload: {} }))) };
  await page.routeWebSocket(/\/api\/v1\/intercom\/ws/, (ws) => void sockets.push(ws));
  await page.route('**/api/v1/intercom/calls/active', async (route) => {
    const body = JSON.stringify({ enabled: true, mode: 'everyone', sound: 'ring', sound_reason: null, feed: 'ready', server_time_ms: Date.now(), calls: l.calls });
    const fail = l.failNext;
    l.failNext = false;
    l.reads += 1;
    l.open += 1;
    l.most = Math.max(l.most, l.open);
    if (l.hold) await new Promise<void>((go) => l.waiting.push(go));
    l.open -= 1;
    if (l.fail || fail) await route.abort();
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
    await page.clock.install(); // the time of the page: a loaded machine changes nothing in what is counted here
    const { l } = await open(page);
    await quiet(page, l);
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 10_000));
    const answered = () => expect.poll(() => l.open).toBe(0);
    const pass = async (ms: number) => {
      await page.clock.runFor(ms);
      await answered();
    };
    await pass(1_000);
    const before = l.reads;
    l.most = 0;
    for (let i = 0; i < 60; i++) {
      l.notice();
      await pass(50);
    }
    await pass(1_000);
    const made = l.reads - before;
    expect(l.most).toBe(1);
    expect(made).toBeGreaterThan(1);
    expect(made).toBeLessThanOrEqual(10); // three seconds, two a second, and the edges
    await pass(3_000);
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

  for (const late of [false, true]) {
    test(`${who}: a read that hangs answers without the ring ${late ? 'before' : 'after'} the read beside it fails: the ring does not wait for the usual poll`, async ({ page }) => {
      const { l, call } = await open(page);
      await quiet(page, l);
      l.hold = true;
      l.notice();
      await expect.poll(() => l.waiting.length).toBe(1); // it hangs; its answer has no call
      l.calls = [{ ...GATE_CALL }];
      l.hold = late;
      l.failNext = true;
      const before = l.reads;
      l.notice(); // the ring: after five seconds a read goes beside the one that hangs
      await expect.poll(() => l.reads, { timeout: 8_000 }).toBe(before + 1);
      await page.waitForTimeout(300);
      l.hold = false;
      l.waiting[0](); // the old answer
      if (late) {
        await page.waitForTimeout(300);
        l.waiting[1](); // and now the newer read fails
      }
      await expect(call).toBeVisible({ timeout: late ? 7_000 : 3_000 }); // a quick try after 4 s, or at once; the usual poll is 20 s
    });
  }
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

/** The server of the talks: one per user, let go of (404) only while `lets` and after two asks. `said`: what the page asked for, in order. */
async function talks(page: Page) {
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
  const v = { said: [] as string[], asked: 0, lets: true, answered: Promise.resolve() };
  await page.routeWebSocket(/\/access-control\/talk\/[^/]+\/ws/, (ws) => ws.send(JSON.stringify({ type: 'talk/state', value: 'open' })));
  await page.route('**/api/v1/access-control/stations/*/talk', async (route) => {
    const id = `talk-${route.request().url().split('/').at(-2)}`;
    v.said.push(`start ${id}`);
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ session: id, ws_path: `api/v1/access-control/talk/${id}/ws`, max_seconds: 300 }) });
  });
  await page.route('**/api/v1/access-control/talk/*/stop', async (route) => {
    v.asked += 1;
    if (v.asked < 3 || !v.lets) await route.fulfill({ contentType: 'application/json', body: '{"stopped":true}' });
    else {
      v.said.push('closed');
      await route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ code: 'intercom_talk_not_found', user_message: '', retryable: false, correlation_id: 't', details: {} }) });
    }
  });
  await page.route('**/api/v1/intercom/stations/*/call', async (route) => {
    v.said.push(`${(route.request().postDataJSON() as { command: string }).command} ${route.request().url().split('/').at(-2)}`);
    await v.answered;
    await route.fallback();
  });
  await openApp(page);
  await quiet(page, l);
  l.calls = [{ ...GATE_CALL }];
  l.notice();
  const call = page.locator(BANNER);
  await expect(call).toBeVisible();
  const mics = () => page.evaluate(() => (window as unknown as { tracks: MediaStreamTrack[] }).tracks.map((t) => t.readyState));
  return { l, v, call, mics };
}

/** In a talk with the gate, and the lobby - which rings - is in front. */
async function secondInFront(page: Page) {
  const s = await talks(page);
  await s.call.locator('[data-call-answer]').click();
  await expect(s.call.locator('[data-call-talk="talking"]')).toBeVisible();
  s.l.calls = [{ ...GATE_CALL, state: 'in_call', answered_by_me: true }, { ...LOBBY_CALL }];
  s.l.notice();
  await expect(s.call.locator('[data-call-next]')).toBeVisible();
  await expect(s.call.locator('[data-call-elsewhere]')).toHaveCount(0); // the talk is the one in front
  await s.call.locator('[data-call-next]').click();
  await expect(s.call).toHaveAttribute('data-station', 'lobby');
  return s;
}

test.describe('staff: one talk at a time', () => {
  test.beforeEach(({ browserName }) => test.skip(browserName !== 'chromium', 'the microphone is made from an audio context'));

  test('the talk behind has its line, and the second call is answered once the server let go of the first', async ({ page }, info) => {
    const { v, call, mics } = await secondInFront(page);
    await expect(call.locator('[data-call-elsewhere]')).toContainText('המיקרופון פתוח בשער ראשי');
    await expect(call.locator('[data-call-disconnect]')).toBeVisible();
    const box = (await call.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height);
    await page.screenshot({ path: info.outputPath(`two-calls-${info.project.name}.png`) });
    await call.locator('[data-call-answer]').click();
    await expect.poll(() => v.said.length, { timeout: 10_000 }).toBe(5);
    expect(v.said[2]).toBe('closed');
    expect(v.said.slice(3).sort()).toEqual(['answer lobby', 'start talk-lobby']);
    expect(await mics()).toEqual(['ended', 'live']);
    await expect(call.locator('[data-call-elsewhere]')).toHaveCount(0);
  });

  test('a talk the server does not let go of: the second call is not answered, says so, and can be answered again', async ({ page }) => {
    const { v, call, mics } = await secondInFront(page);
    v.lets = false;
    await call.locator('[data-call-answer]').click();
    await expect(call.locator('[data-call-note="error"]')).toHaveText('פתוח אצלך דיבור עם עמדה אחרת', { timeout: 10_000 });
    expect(v.said.filter((x) => x.includes('lobby'))).toEqual([]);
    expect(await mics()).toEqual(['ended']);
    await expect(call.locator('[data-call-answer]').locator('button')).toBeEnabled();
    v.lets = true;
    await call.locator('[data-call-answer]').click();
    await expect.poll(() => v.said.filter((x) => x === 'answer lobby').length, { timeout: 10_000 }).toBe(1);
  });

  test('the second call ends while the first talk is being let go of: no microphone and no answer', async ({ page }) => {
    const { l, v, call, mics } = await secondInFront(page);
    v.lets = false;
    await call.locator('[data-call-answer]').click();
    await expect.poll(() => v.asked).toBeGreaterThan(0);
    l.calls = [{ ...GATE_CALL, state: 'in_call', answered_by_me: true }];
    l.notice();
    await expect(call).toHaveAttribute('data-station', 'gate');
    v.lets = true;
    await expect.poll(() => v.said.includes('closed')).toBe(true);
    await page.waitForTimeout(1_000);
    expect(v.said.filter((x) => x.includes('lobby'))).toEqual([]);
    expect(await mics()).toEqual(['ended']);
  });

  test('"disconnect" ends the call behind, not the one in front', async ({ page }) => {
    const { v, call, mics } = await secondInFront(page);
    await call.locator('[data-call-disconnect]').click();
    await expect.poll(() => v.said.at(-1)).toBe('hangUp gate');
    expect(v.said.filter((x) => x.includes('lobby'))).toEqual([]);
    expect(await mics()).toEqual(['ended']);
    await expect(call).toHaveAttribute('data-station', 'lobby');
    await expect(call.locator('[data-call-elsewhere]')).toHaveCount(0);
  });

  test('who leaves while the answer is on its way: the microphone that was opened closes', async ({ page }) => {
    const { v, call, mics } = await talks(page);
    let sent = () => {};
    v.answered = new Promise<void>((r) => (sent = r));
    await call.locator('[data-call-answer]').click();
    await expect.poll(() => v.said.includes('answer gate')).toBe(true);
    await expect.poll(mics).toEqual(['live']);
    await page.locator('sw-incoming-call').evaluate((el) => el.remove());
    sent();
    await expect.poll(mics).toEqual(['ended']);
    await page.waitForTimeout(500);
    expect(await mics()).toEqual(['ended']);
  });

  test('a read that hangs, the next one brings the call, and a later one is without it: the microphone closes', async ({ page }) => {
    const { l, call, mics } = await talks(page);
    l.calls = [];
    l.notice();
    await expect(call).toHaveCount(0);
    l.hold = true;
    l.notice();
    await expect.poll(() => l.waiting.length).toBe(1); // this one hangs; its answer has no call
    l.hold = false;
    l.calls = [{ ...GATE_CALL, call_id: 'call-gate-2' }];
    l.notice(); // the ring
    await expect(call).toBeVisible({ timeout: 8_000 });
    await call.locator('[data-call-answer]').click();
    await expect.poll(mics).toEqual(['live']);
    l.waiting.forEach((go) => go());
    await page.waitForTimeout(1_000);
    expect(await mics()).toEqual(['live']); // the late answer ends nothing
    l.calls = [];
    l.notice(); // it ended
    await expect(call).toHaveCount(0, { timeout: 2_000 });
    await expect.poll(mics).toEqual(['ended']);
  });

  for (const second of ['come', 'never come'] as const) {
    test(`details that are late: decline waits 8 seconds, not a minute; at the second press they ${second}`, async ({ page }) => {
      const { l, v, call, mics } = await talks(page);
      l.calls = [];
      l.notice();
      await expect(call).toHaveCount(0);
      let late = true;
      await page.route('**/api/v1/access-control/stations/*/media', (route) => (late ? undefined : route.fallback())); // late: no answer, ever
      l.calls = [{ ...GATE_CALL, call_id: 'call-gate-2' }];
      l.notice();
      await expect(call).toBeVisible();
      const hash = await page.evaluate(() => window.location.hash);
      const answer = call.locator('[data-call-answer]');
      const decline = call.locator('[data-call-reject]').locator('button');
      await answer.click();
      await expect(decline).toBeDisabled();
      await expect(decline).toBeEnabled({ timeout: 11_000 });
      await expect(call.locator('[data-call-note="warn"]')).toHaveText('פרטי העמדה לא הגיעו בזמן. אפשר ללחוץ שוב על מענה.');
      expect(await page.evaluate(() => window.location.hash)).toBe(hash);
      expect(v.said).toEqual([]);
      late = second === 'never come';
      await answer.click();
      if (late) {
        await expect(call.locator('[data-call-note="warn"]')).toContainText('אין דיבור מכאן', { timeout: 11_000 });
        expect(await page.evaluate(() => window.location.hash)).not.toBe(hash);
        expect(v.said).toEqual([]);
        expect(await mics()).toEqual([]);
      } else {
        await expect(call.locator('[data-call-talk="talking"]')).toBeVisible();
        expect([...v.said].sort()).toEqual(['answer gate', 'start talk-gate']);
        expect(await mics()).toEqual(['live']);
      }
    });
  }
});

import { test, expect, type Page } from '@playwright/test';
import { allPlaying, asked, askedAt, fakeDecodeMedia, pass, setDead, setSilent, setSlow, until, waitForAnswers, type Silent } from './helpers/decode-media';
import { closeWallMenu, openWallMenu } from './helpers/wall-menu';

// WALL-FOLLOWUPS-2660 (docs/changes/WALL-FOLLOWUPS-2660.md): a camera that is listed as online and sends nothing, on the camera wall
// (#/live/wall) and the kiosk wall (#/kiosk/all). Its player asked again at least every 30 s for ever, and every socket the server accepts
// is a live session with two audit rows. The wait now grows to 5 minutes (api/live-waits.ts) and ends at once when the camera, the video
// service or the server is back, or when a person presses. On the built app with a mocked API and the fake media of
// helpers/decode-media.ts, in the page's own clock. What it does not prove: a real recorder, the audit table itself.
// The independent review of 15.12 (findings 1-4): a late first picture is not a silent camera, the woken tiles are spread, the page seen again
// or the network back asks again, and the video service's own failures are never the camera's.
//   npx playwright test tests/evidence-wall-retry-2660.spec.ts --workers=2

const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
const START = new Date('2026-12-14T10:00:00+02:00');
const MIN = 60_000;
const SHOTS = process.env.SW_SHOTS ?? '';
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${page.viewportSize()!.width}.png` });
};

interface Server {
  cams: number;
  /** who is signed in: a kiosk user (the app opens the kiosk wall for it), or an operator */
  kiosk: boolean;
  offline: string[];
  video: boolean;
  healthy: boolean;
  /** signed in from outside the site: the players walk the remote plan */
  remote: boolean;
}

async function serve(page: Page, o: Partial<Server> = {}): Promise<Server> {
  const st: Server = { cams: 4, kiosk: true, offline: [], video: true, healthy: true, remote: false, ...o };
  // before the fake media: its live sockets are then the page's own, not ones that go through the test and back (late on a busy machine)
  await page.routeWebSocket(/\/api\/v1\/(me|ha)\/ws/, () => {});
  await fakeDecodeMedia(page, 99, START);
  await waitForAnswers(page);
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (/^cameras\/[^/]+\/snapshot\.jpg$/.test(path)) return route.fulfill({ status: 200, contentType: 'image/gif', body: GIF }).catch(() => undefined);
    if (path === 'me') {
      return json({
        user: { id: 'u', username: 'lobby', display_name: 'לובי', source: st.remote ? 'remote' : 'ingress' }, channel: st.remote ? 'remote' : 'local',
        remote: st.remote ? { 'remote.default_profile': 'sub', 'remote.mse_fallback': 'true' } : null, active: true, mode: 'full',
        bindings: !st.kiosk ? [] : [{ id: 'b', role_id: 'kiosk', role_name: 'x', scope_type: 'installation', scope_id: '*', scope_name: 'x', effect: 'allow' }],
        permissions_installation: ['video.live'], permissions_any: ['video.live'], has_access: true, permission_revision: 1, permissions_fingerprint: 'f', permissions_changed: false, bootstrap_state: 'done',
      });
    }
    if (path === 'me/prefs') return json({ prefs: {}, stored: [], updated_at: null });
    if (path === 'health/summary') return st.healthy ? json({ status: 'ok', items: [], checked_at: START.toISOString(), version: 'test' }) : json({ code: 'down', user_message: 'x' }, 503);
    if (path === 'health/video') return json({ state: st.video ? 'reachable' : 'unreachable', configured: true, failures: 0 });
    if (path === 'cameras') {
      const codec = { codec: 'H.264', webrtc: 'ok' };
      const cams = Array.from({ length: st.cams }, (_, i) => `c${i + 1}`);
      return json({ cameras: cams.map((id, i) => ({ id, name: `מצלמה ${i + 1}`, recorder_id: 'r', channel: i + 1, name_source: 'nvr', alias: null, enabled: true, sort_order: i, grid_col_span: 1, main_track: 1, sub_track: 2, status: st.offline.includes(id) ? 'offline' : 'online', last_seen_at: null, can_view_live: true, encoding: { main: codec, sub: codec } })), recorder: null, can_sync: false, media: {} });
    }
    if (path === 'settings') return json({ settings: { 'ui.design': 'a', 'media.transport_default': 'auto', 'media.max_live_sessions': 32 }, can_edit: false });
    return json({ code: 'not_found', user_message: 'לא נמצא', retryable: false, correlation_id: '', details: {} }, 404);
  });
  return st;
}

const WALLS = [
  { name: 'the kiosk wall', host: 'kiosk-wall', hash: '/kiosk/all?cols=2&rows=2&rotate=0' },
  { name: 'the camera wall', host: 'live-wall', hash: '/live/wall' },
] as const;

/** A camera that is asked again starts its picture on the real clock. */
const REAL = 250;

const tile = (page: Page, host: string, id: string) => page.locator(`${host} sw-camera-tile[data-cam="${id}"]`);
const key = (page: Page, host: string, id: string) => tile(page, host, id).locator('[data-player-retry]');
const plays = (page: Page, host: string, id: string): Promise<boolean> =>
  tile(page, host, id).evaluateAll((els) => (els[0] as unknown as { playingTransport?: string } | undefined)?.playingTransport === 'webrtc');

for (const { name, host, hash } of WALLS) {
  test.describe(name, () => {
    /** the wall with c2 silent for twenty minutes: the waits are the longest ones */
    const silent = async (page: Page, ids = ['c2'], how: Silent = 'refused', remote = false): Promise<Server> => {
      const st = await serve(page, { kiosk: host === 'kiosk-wall', remote });
      await page.goto('about:blank');
      await page.addInitScript(([v, h]) => {
        const w = window as unknown as Record<string, unknown>;
        if (w.__silent) w.__silent = Object.fromEntries((v as string[]).map((id) => [id, h]));
      }, [ids, how] as [string[], string]);
      await page.goto(`/?design=a#${hash}`);
      await page.waitForSelector(host);
      await allPlaying(page, host, 4 - ids.length);
      await pass(page, 20 * MIN, 5000);
      return st;
    };

    for (const how of ['refused', 'mute'] as const) {
      test(`a silent camera is asked for a dozen times an hour, not 120, and never forgotten (${how === 'refused' ? 'its stream fails' : 'it says nothing at all'}); the others play on`, async ({ page }) => {
        test.setTimeout(300_000);
        await silent(page, ['c2'], how);
        const before = await asked(page, 'c2');
        const others = await asked(page, 'c1');
        await pass(page, 60 * MIN, 5000);
        const hour = (await asked(page, 'c2')) - before;
        console.log(`${name}, a silent camera (${how}): live sockets in an hour:`, hour, '- in its first 20 minutes:', before);
        expect(hour).toBeGreaterThan(0);
        expect(hour).toBeLessThanOrEqual(13 * 4); // a try walks at most four streams (sub and main, WebRTC and MSE)
        expect(await asked(page, 'c1')).toBe(others);
        await allPlaying(page, host, 3);
        await shot(page, `retry-${host}-${how}`);
      });
    }

    test('its tile offers a key: one press asks at once, opens nothing, and the camera plays when it is back', async ({ page }) => {
      test.setTimeout(240_000);
      await silent(page);
      await until(page, 6 * MIN, async () => (await key(page, host, 'c2').count()) === 1, 2000);
      const at = page.url();
      const box = (await key(page, host, 'c2').boundingBox())!;
      const own = (await tile(page, host, 'c2').boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(own.y);
      expect(box.y + box.height).toBeLessThanOrEqual(own.y + own.height);
      await expect(key(page, host, 'c2')).toHaveAttribute('aria-label', 'נסה שוב: מצלמה 2'); // WALL-MORE-2670: it names its camera
      // still silent: the press is a try of its own, and the first short wait follows
      const before = await asked(page, 'c2');
      await key(page, host, 'c2').click();
      await pass(page, 500, 100);
      expect(await asked(page, 'c2')).toBeGreaterThan(before);
      const again = await asked(page, 'c2');
      await pass(page, 10_000);
      expect(await asked(page, 'c2')).toBeGreaterThan(again);
      expect(page.url()).toBe(at);
      // and back: a press shows it
      await pass(page, 10 * MIN, 5000);
      await until(page, 6 * MIN, async () => (await key(page, host, 'c2').count()) === 1, 2000);
      await setSilent(page, []);
      await key(page, host, 'c2').press('Enter'); // the keyboard presses the key too, not the tile around it
      await until(page, 3000, () => plays(page, host, 'c2'), 250, REAL);
      await expect(key(page, host, 'c2')).toHaveCount(0);
      expect(page.url()).toBe(at);
    });

    // WALL-MORE-2670 (review 15.12, finding 7): on a wall of 16 tiles a screen reader heard the same "נסה שוב" 16 times, and a press took the
    // key away (the wait is over) with the keyboard focus on it: the focus fell to the page.
    test('the long-wait key names its camera, and after a press the keyboard stays on its tile', async ({ page }) => {
      test.setTimeout(240_000);
      await silent(page);
      await until(page, 6 * MIN, async () => (await key(page, host, 'c2').count()) === 1, 2000);
      const at = page.url();
      await expect.soft(key(page, host, 'c2')).toHaveAttribute('aria-label', 'נסה שוב: מצלמה 2');
      await expect(key(page, host, 'c2')).toHaveAttribute('title', 'נסה שוב'); // what a pointer shows is as it was
      await key(page, host, 'c2').press('Enter');
      await pass(page, 500, 100);
      await expect(key(page, host, 'c2')).toHaveCount(0);
      const focused = await page.evaluate(() => {
        let a: Element | null = document.activeElement;
        while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement;
        return a ? `${a.tagName.toLowerCase()}${a.hasAttribute('data-cam') ? `[data-cam=${a.getAttribute('data-cam')}]` : ''}` : 'none';
      });
      expect.soft(focused, 'the keyboard focus after the press').toBe('sw-camera-tile[data-cam=c2]');
      expect(page.url(), 'the press is the key\'s, not the tile\'s: the camera did not open').toBe(at);
    });

    test('listed offline and then online again: it plays with the next read of the list', async ({ page }) => {
      test.setTimeout(240_000);
      const st = await silent(page);
      st.offline = ['c2'];
      await until(page, 2 * MIN, async () => (await tile(page, host, 'c2').getAttribute('state')) === 'offline', 2000);
      await setSilent(page, []);
      st.offline = [];
      await until(page, 70_000, () => plays(page, host, 'c2'), 1000, REAL);
      // the recorder was away: every camera of the wall at once
      st.offline = ['c1', 'c2', 'c3', 'c4'];
      await until(page, 2 * MIN, async () => (await page.locator(`${host} sw-camera-tile[state="offline"]`).count()) === 4, 2000);
      st.offline = [];
      await allPlaying(page, host, 4, 70_000);
    });

    test('back without anybody knowing: five minutes at the latest, and the other silent ones are asked with it', async ({ page }) => {
      test.setTimeout(240_000);
      await silent(page, ['c2', 'c3']);
      // c3 starts its waits over, so the two are not due together
      await until(page, 6 * MIN, async () => (await key(page, host, 'c3').count()) === 1, 2000);
      await key(page, host, 'c3').click();
      await pass(page, 4 * MIN, 5000);
      await setSilent(page, []);
      const first = await until(page, 5 * MIN + 5000, async () => (await plays(page, host, 'c2')) || (await plays(page, host, 'c3')), 1000, REAL);
      const other = await until(page, 10_000, async () => (await plays(page, host, 'c2')) && (await plays(page, host, 'c3')), 1000, REAL);
      console.log(`${name}: the first is back after`, first / 1000, 's, the other', other / 1000, 's later');
    });

    test('the video service went down and is back: nobody waits for minutes', async ({ page }) => {
      test.setTimeout(240_000);
      const st = await silent(page, ['c2', 'c3']);
      await until(page, 6 * MIN, async () => (await key(page, host, 'c2').count()) === 1 && (await key(page, host, 'c3').count()) === 1, 2000);
      st.video = false;
      await setDead(page, ['c2', 'c3']);
      await key(page, host, 'c2').click(); // this try finds the service down
      await pass(page, 20_000);
      await setSilent(page, []);
      await setDead(page, []);
      st.video = true;
      await until(page, 65_000, async () => (await plays(page, host, 'c2')) && (await plays(page, host, 'c3')), 1000, REAL); // the shared watch asks every minute at most
    });

    test('a server that does not answer is asked every 30 s as before, whatever the waits were', async ({ page }) => {
      test.setTimeout(240_000);
      await silent(page, []);
      await setDead(page, ['c1']);
      await tile(page, host, 'c1').evaluate((el) => (el.shadowRoot!.querySelector('sw-live-player') as unknown as { reconnect(): void }).reconnect());
      await pass(page, 20 * MIN, 5000);
      await expect(key(page, host, 'c1')).toHaveCount(0);
      await setDead(page, []);
      await until(page, 35_000, () => plays(page, host, 'c1'), 1000, REAL);
    });

    // Independent review 15.12 (private/review), findings 2 and 3: nothing ended the waits when the page was seen again, and whatever ended
    // them woke every waiting tile in the same instant.
    test('the page seen again, or the network back: every waiting camera is asked at once, spread as a page starts (0.4 s apart)', async ({ page }) => {
      test.setTimeout(300_000);
      const ids = ['c2', 'c3', 'c4'];
      await silent(page, ids);
      const keys = async () => (await Promise.all(ids.map((id) => key(page, host, id).count()))).every((n) => n === 1);
      for (const event of ['visibilitychange', 'online'] as const) {
        await until(page, 8 * MIN, keys, 2000);
        // just after a try of each of them, which ended in the long wait (its key is back): none of their own timers is due for minutes.
        // They do not fail together on the kiosk wall: it starts its tiles 0.4 s apart, so c4 tries 0.8 s after c2, and two seconds after
        // c2's try c4 was still on the last step of its own. A camera that is being asked is not waiting: it is not asked a second time,
        // and when that try ends it is asked again after 3 s, from the first wait (its record was cleared; unit-live-waits-2660, case 3).
        const tried = await Promise.all(ids.map((id) => asked(page, id)));
        const again = async () => (await Promise.all(ids.map(async (id, i) => (await asked(page, id)) > tried[i]))).every(Boolean);
        await until(page, 6 * MIN, async () => (await again()) && (await keys()), 500);
        await pass(page, 2000, 500);
        const from = await Promise.all(ids.map(async (id) => (await askedAt(page, id)).length));
        await page.evaluate((e) => (e === 'online' ? window : document).dispatchEvent(new Event(e)), event);
        await pass(page, 3000, 100);
        const first = await Promise.all(ids.map(async (id, i) => (await askedAt(page, id))[from[i]]));
        expect(first.every((t) => t !== undefined), `${event}: every waiting camera asked again (${first})`).toBe(true);
        const at = [...first].sort((a, b) => a - b);
        console.log(`${name}, ${event}: the waiting cameras asked again after`, at.map((t) => Math.round(t - at[0])), 'ms');
        expect(at[1] - at[0], `${event}: ${at}`).toBeGreaterThanOrEqual(350);
        expect(at[2] - at[1], `${event}: ${at}`).toBeGreaterThanOrEqual(350);
      }
    });

    // finding 4: two failures of the video service itself were still written against the camera (it climbed to 5-minute waits)
    test("the video service's own socket closes (4503) while the server finds it reachable: never the camera's long wait", async ({ page }) => {
      test.setTimeout(240_000);
      await silent(page, ['c2'], 'gone');
      await expect(key(page, host, 'c2')).toHaveCount(0);
      const before = await asked(page, 'c2');
      await pass(page, 2 * MIN, 5000);
      expect((await asked(page, 'c2')) - before).toBeGreaterThanOrEqual(3); // every 30 s at most, as while the server does not answer
      await setSilent(page, []);
      await until(page, 35_000, () => plays(page, host, 'c2'), 1000, REAL);
    });

    test("remote channel: the video service's own error on the remote plan is never the camera's long wait either", async ({ page }) => {
      test.setTimeout(240_000);
      await silent(page, ['c2'], 'unavailable', true);
      await expect(key(page, host, 'c2')).toHaveCount(0);
      const before = await asked(page, 'c2');
      await pass(page, 2 * MIN, 5000);
      expect((await asked(page, 'c2')) - before).toBeGreaterThanOrEqual(3);
      await setSilent(page, []);
      await until(page, 35_000, () => plays(page, host, 'c2'), 1000, REAL);
    });
  });
}

test.describe('a kiosk that turns its pages', () => {
  const pages = async (page: Page, how: 'refused' | 'mute', turn: number, cams = 8): Promise<Server> => {
    const st = await serve(page, { cams });
    await page.addInitScript(([h]) => {
      const w = window as unknown as Record<string, unknown>;
      if (w.__silent) w.__silent = { c2: h };
    }, [how]);
    await page.goto(`/?design=a#/kiosk/all?cols=2&rows=2&rotate=${turn}`);
    await page.waitForSelector('kiosk-wall');
    await allPlaying(page, 'kiosk-wall', 3);
    return st;
  };
  const pill = (page: Page) => page.locator('kiosk-wall [data-kiosk-page]');

  for (const how of ['refused', 'mute'] as const) {
    test(`15 s a page: the turn does not make a silent camera new again (${how === 'refused' ? 'its stream fails' : 'it says nothing at all'})`, async ({ page }) => {
      test.setTimeout(300_000);
      await pages(page, how, 15);
      await pass(page, 40 * MIN, 5000);
      const before = await asked(page, 'c2');
      await pass(page, 60 * MIN, 5000);
      const hour = (await asked(page, 'c2')) - before;
      console.log(`a kiosk of two pages, 15 s each, a silent camera (${how}): live sockets in an hour:`, hour);
      expect(hour).toBeGreaterThan(0);
      expect(hour).toBeLessThanOrEqual(13 * 5); // the turn may cut a try that has only begun: it is made again at the next visit
      // the tile says why it waits, at every visit, and has its key
      await until(page, MIN, async () => (await pill(page).innerText()).includes('1/2') && (await key(page, 'kiosk-wall', 'c2').count()) === 1, 1000);
      await expect(tile(page, 'kiosk-wall', 'c2').locator('[data-player-error]')).not.toHaveText('');
      await setSilent(page, []);
      await key(page, 'kiosk-wall', 'c2').click();
      await until(page, 3000, () => plays(page, 'kiosk-wall', 'c2'), 250, REAL);
    });
  }

  // Independent review 15.12, finding 1: a working camera whose first picture comes late (a long key-frame interval, a loaded tablet) was
  // counted silent at every visit the turn cut off, and after six such visits it was skipped for minutes with the long-wait key on it.
  // Here its first picture comes 10 s after the video service's answer; on a 15 s page it plays at every visit. The visits that missed it
  // (a key frame just gone, a tablet busy starting its page) are made explicit: seven in a row, its picture 20 s away.
  test('a camera whose first picture comes after 10 s plays on a later visit, after seven visits that missed it, and never shows the long-wait key', async ({ page }) => {
    test.setTimeout(300_000);
    await serve(page, { cams: 8 });
    await page.addInitScript(() => {
      const w = window as unknown as Record<string, unknown>;
      if (w.__slow) w.__slow = { c2: 20_000 };
    });
    await page.goto('/?design=a#/kiosk/all?cols=2&rows=2&rotate=15');
    await page.waitForSelector('kiosk-wall');
    await allPlaying(page, 'kiosk-wall', 3);
    let wasOne = true; // the first page (c2's) was shown at the last look
    let missed = 0;
    let keys = 0;
    let played = false;
    for (let s = 0; s < 8 * 30 + 3 * 30 && !played; s++) {
      await pass(page, 1000, 500);
      const now = (await pill(page).innerText()).includes('1/2');
      if (!now && wasOne) {
        missed += 1; // a visit of c2's page ended
        if (missed === 7) await setSlow(page, ['c2'], 10_000);
      }
      wasOne = now;
      if (!now) continue;
      keys += await key(page, 'kiosk-wall', 'c2').count();
      played = missed >= 7 && (await plays(page, 'kiosk-wall', 'c2'));
    }
    console.log('a camera with a late first picture: visits that missed it', missed, '- the long-wait key seen in', keys, 's - it played', played);
    expect(missed).toBeGreaterThanOrEqual(7);
    expect(keys, 'the long-wait key on a camera that works').toBe(0);
    expect(played, 'it plays at a later visit').toBe(true);
    expect(missed, 'at the first or second visit after them').toBeLessThanOrEqual(9);
  });

  // WALL-MORE-2670 (docs/changes/WALL-MORE-2670.md): finding 1 again, as a case that is red on the source before its fix (the case above
  // passes there too). Its camera is the page's second tile: a turn cuts its try after about 14.6 s, and the old count (every cut try of 8 s
  // and more a whole silent try) needed eight visits that missed it to reach the long wait, the new one (the cut time adds up) ten - seven
  // visits reach neither. A loaded kiosk shows 16 tiles a page and starts them 0.4 s apart: its eleventh tile starts 4 s after the page,
  // so a visit gives the try about 11 s. The old count still took each visit as a whole silent try and, after eight visits that missed
  // the camera, skipped it for a minute with the long-wait key; the new one finds about one silent try in two such visits.
  test('a camera on a page of 16 whose first picture missed nine visits in a row is never skipped with the long-wait key, and plays at the next visit or the one after', async ({ page }) => {
    test.setTimeout(300_000);
    await serve(page, { cams: 32 });
    await page.addInitScript(() => {
      const w = window as unknown as Record<string, unknown>;
      if (w.__slow) w.__slow = { c11: 20_000 };
    });
    await page.goto('/?design=a#/kiosk/all?cols=4&rows=4&rotate=15');
    await page.waitForSelector('kiosk-wall');
    await allPlaying(page, 'kiosk-wall', 15);
    let wasOne = true; // the first page (c11's) was shown at the last look
    let missed = 0;
    let keys = 0;
    let played = false;
    for (let s = 0; s < 13 * 30 && !played; s++) {
      await pass(page, 1000, 500);
      const now = (await pill(page).innerText()).includes('1/2');
      if (!now && wasOne) {
        missed += 1; // a visit of c11's page ended
        if (missed === 9) await setSlow(page, ['c11'], 6000);
      }
      wasOne = now;
      if (!now) continue;
      keys += await key(page, 'kiosk-wall', 'c11').count();
      played = missed >= 9 && (await plays(page, 'kiosk-wall', 'c11'));
    }
    console.log('a camera with a late first picture on a page of 16: visits that missed it', missed, '- the long-wait key seen in', keys, 's - it played', played);
    expect(missed).toBeGreaterThanOrEqual(9);
    expect(keys, 'the long-wait key on a camera that works').toBe(0);
    expect(played, 'it plays at a later visit').toBe(true);
    expect(missed, 'at the first or second visit after them').toBeLessThanOrEqual(11);
  });

  test('a page turned by hand asks for its cameras at once; the server back after an outage too', async ({ page }) => {
    test.setTimeout(240_000);
    const st = await pages(page, 'refused', 0);
    await pass(page, 20 * MIN, 5000);
    const next = page.locator('kiosk-wall [data-kiosk-page-next]');
    await next.click();
    await allPlaying(page, 'kiosk-wall', 4);
    const before = await asked(page, 'c2');
    await next.click();
    await pass(page, 3000, 500);
    expect(await asked(page, 'c2')).toBeGreaterThan(before);
    // the server: the kiosk covers itself after 45 s without an answer, and asks for everything when it is back
    await pass(page, 20 * MIN, 5000);
    st.healthy = false;
    await until(page, MIN + 5000, async () => (await page.locator('kiosk-wall [data-kiosk-disconnected]').count()) === 1);
    await setSilent(page, []);
    st.healthy = true;
    await until(page, 25_000, () => plays(page, 'kiosk-wall', 'c2'), 1000, REAL);
  });
});

test('the camera wall: the wall opened again and another picture quality chosen ask at once', async ({ page }) => {
  test.setTimeout(240_000);
  await serve(page, { kiosk: false });
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    if (w.__silent) w.__silent = { c2: 'refused' };
  });
  await page.goto('/?design=a#/live/wall');
  await page.waitForSelector('live-wall');
  await allPlaying(page, 'live-wall', 3);
  await pass(page, 20 * MIN, 5000);
  await page.evaluate(() => (window.location.hash = '#/live/cameras/c1'));
  await expect(page.locator('live-wall')).toHaveCount(0);
  await pass(page, 2000, 500);
  const before = await asked(page, 'c2');
  await page.evaluate(() => (window.location.hash = '#/live/wall'));
  await page.waitForSelector('live-wall');
  await until(page, 5000, async () => (await asked(page, 'c2')) > before, 500);
  await pass(page, 20 * MIN, 5000);
  const held = await asked(page, 'c2');
  const menu = await openWallMenu(page);
  await menu.locator('[data-wall-quality-key="main"]').click();
  await until(page, 3000, async () => (await asked(page, 'c2')) > held, 250);
  await closeWallMenu(page);
});

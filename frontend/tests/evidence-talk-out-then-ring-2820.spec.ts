import { expect, test, type Locator, type Page } from '@playwright/test';
import { mockHome } from './home-simple-mocks';
import { settle } from './helpers/settle';
import { installStationMediaMock, newMediaMock } from './wiskey-station-media-mocks';
import { installStationsMock, newMock, openStations, STATIONS_ROUTE } from './wiskey-stations-mocks';

// TALK-OUT-THEN-RING-2820 (docs/changes/TALK-OUT-THEN-RING-2820.md): a talk this person opened ("talk to the entrance" of the home interface, "dial the
// station" of the station's drawer) goes on while another entrance rings. The call covered it with nothing that said so, and its answer was refused. As
// between two calls: the open microphone has its line and its "disconnect", and the answer goes once the server let go of that talk.
test.use({ serviceWorkers: 'block' });
test.beforeEach(({ browserName }) => test.skip(browserName !== 'chromium', 'the microphone is made from an audio context'));

const CALL = { call_id: 'call-9', station_name: 'שער החניה', state: 'ringing', rang_at: '2026-10-12T08:14:01.000Z', answered_at: null, answered_by_me: false,
  elapsed_s: 1, online: true, has_camera: true, still: true, can_open_door: true, locks: [{ physical_index: 0, name: null }] };
const json = (body: unknown, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });

/** The calls, the talks and the microphone, over the mocks of the screen (the last route answers first). */
async function calls(page: Page, station: string) {
  const v = { ringing: false, lets: true, said: [] as string[] };
  await page.route('**/api/v1/intercom/calls/active', (r) => r.fulfill(json({ server_time_ms: Date.now(), enabled: true, sound: 'silent', sound_reason: null, calls: v.ringing ? [{ ...CALL, station_id: station }] : [] })));
  await page.route('**/api/v1/intercom/stations/*/call', (r) => {
    v.said.push(`${(r.request().postDataJSON() as { command: string }).command} ${r.request().url().split('/').at(-2)}`);
    return r.fulfill(json({ status: 'sent', result: {} }));
  });
  await page.route('**/api/v1/access-control/stations/*/talk', (r) => {
    const id = r.request().url().split('/').at(-2);
    v.said.push(`start ${id}`);
    return r.fulfill(json({ session: `talk-${id}`, ws_path: `api/v1/access-control/talk/talk-${id}/ws`, max_seconds: 300 }));
  });
  await page.route('**/api/v1/access-control/talk/*/stop', (r) => {
    if (!v.lets) return r.fulfill(json({ stopped: true }));
    v.said.push(`closed ${r.request().url().split('/').at(-2)}`);
    return r.fulfill(json({ code: 'intercom_talk_not_found', user_message: '', retryable: false, correlation_id: 't', details: {} }, 404));
  });
  return v;
}
const microphone = (page: Page) => page.addInitScript(() => {
  const w = window as unknown as { tracks: MediaStreamTrack[] };
  w.tracks = [];
  navigator.mediaDevices.getUserMedia = async () => {
    const { stream } = new AudioContext().createMediaStreamDestination();
    w.tracks.push(...stream.getTracks());
    return stream;
  };
});
const mics = (page: Page) => page.evaluate(() => (window as unknown as { tracks: MediaStreamTrack[] }).tracks.map((t) => t.readyState));

const SCREENS: { who: string; first: string; name: string; ringing: string; start: (page: Page) => Promise<{ v: Awaited<ReturnType<typeof calls>>; talk: Locator; call: Locator }> }[] = [
  {
    who: 'home, "talk to the entrance"', first: 'st-front', name: 'דלת הכניסה', ringing: 'st-gate',
    start: async (page) => {
      await microphone(page);
      await mockHome(page);
      const v = await calls(page, 'st-gate');
      await page.routeWebSocket(/\/access-control\/talk\/[^/]+\/ws/, (ws) => ws.send(JSON.stringify({ type: 'talk/state', value: 'open' })));
      await page.goto('/#/home/doors');
      await page.locator('sw-app sw-home [data-act="talk"]').click({ timeout: 45_000 });
      return { v, talk: page.locator('sw-app sw-home wk-talk-button'), call: page.locator('sw-app sw-home sw-home-call section.call') };
    },
  },
  {
    who: 'staff, the drawer of a station', first: 'lobby', name: 'לובי', ringing: 'gate',
    start: async (page) => {
      const stations = newMock();
      await installStationsMock(page, stations);
      await installStationMediaMock(page, stations, newMediaMock({ mode: 'video_talk' }));
      await microphone(page); // after the media mock, which has a microphone of its own
      const v = await calls(page, 'gate');
      await page.routeWebSocket(/\/access-control\/talk\/[^/]+\/ws/, (ws) => ws.send(JSON.stringify({ type: 'talk/state', value: 'open' })));
      await openStations(page, { hash: `${STATIONS_ROUTE}?station=lobby` });
      return { v, talk: page.locator('sw-app sw-drawer[data-wk-drawer] [data-wk-dsec="call"] wk-talk-button'), call: page.locator('sw-app section[data-incoming-call]') }; // CALL-OVER-DRAWER-2820: inside the drawer while it is open
    },
  },
];

for (const at of SCREENS) {
  /** In a talk this person opened, and then another entrance rings. */
  const ring = async (page: Page) => {
    const s = await at.start(page);
    await s.talk.locator('[data-wk-ptt]').click({ timeout: 45_000 });
    await expect(s.talk.locator('[data-wk-ptt]')).toHaveAttribute('data-phase', 'talking');
    s.v.ringing = true;
    await expect(s.call).toBeVisible({ timeout: 30_000 }); // the usual pace of the reads
    return s;
  };

  test(`${at.who}: the call that comes says where the microphone is open, and "disconnect" ends that talk alone`, async ({ page }, info) => {
    const { v, talk, call } = await ring(page);
    const line = call.locator('[data-call-elsewhere]');
    await expect(line).toContainText(`המיקרופון פתוח ב${at.name}`);
    await expect(line.locator('[data-call-disconnect]')).toContainText('נתק');
    await settle(page);
    const box = (await call.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height + 1);
    await page.screenshot({ path: info.outputPath(`talk-out-then-ring-${at.ringing}-${info.project.name}.png`) });
    await line.locator('[data-call-disconnect]').click();
    await expect(line).toHaveCount(0);
    await expect.poll(() => mics(page)).toEqual(['ended']);
    await expect(talk.locator('[data-wk-ptt]')).toHaveAttribute('data-phase', 'idle');
    expect(v.said).toEqual([`start ${at.first}`]); // the station of the talk rang nobody: no "hang up" of a call goes to it
    await expect(call).toBeVisible();
  });

  test(`${at.who}: the answer ends that talk first, and goes once the server let go of it`, async ({ page }) => {
    const { v, call } = await ring(page);
    await call.locator('[data-call-answer]').click();
    await expect.poll(() => v.said.includes(`answer ${at.ringing}`), { timeout: 10_000 }).toBe(true);
    expect(v.said.indexOf(`closed talk-${at.first}`)).toBeGreaterThan(-1);
    expect(v.said.indexOf(`closed talk-${at.first}`)).toBeLessThan(v.said.indexOf(`answer ${at.ringing}`));
    await expect.poll(() => mics(page)).toEqual(['ended', 'live']);
    await expect(call.locator('[data-call-elsewhere]')).toHaveCount(0);
  });

  test(`${at.who}: a talk the server does not let go of: nothing is answered, and the call says why`, async ({ page }) => {
    const { v, call } = await ring(page);
    v.lets = false;
    await call.locator('[data-call-answer]').click();
    await expect(call.locator('[data-call-note="error"]')).toHaveText('פתוח אצלך דיבור עם עמדה אחרת', { timeout: 10_000 });
    expect(v.said).toEqual([`start ${at.first}`]);
    expect(await mics(page)).toEqual(['ended']);
  });
}

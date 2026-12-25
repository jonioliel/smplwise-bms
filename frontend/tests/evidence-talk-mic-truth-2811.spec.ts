import { expect, test, type Page, type WebSocketRoute } from '@playwright/test';
import { mockHome } from './home-simple-mocks';
import { settle } from './helpers/settle';

// TALK-MIC-TRUTH-2811 (docs/changes/TALK-MIC-TRUTH-2811.md): the call sheet of the home interface says "they can hear you" only while
// the microphone is open. Mocked API, a made-up microphone and a mocked talk socket: no station, no real microphone.
test.use({ serviceWorkers: 'block' });

type Mic = 'waits' | 'denied' | 'opens';
type Lang = 'he' | 'en';
const HEARD = { he: 'שומעים אותך בכניסה. אפשר לדבר.', en: 'They can hear you at the entrance. You can talk.' };
const OPENING = { he: 'פותחים את המיקרופון…', en: 'Opening the microphone…' };
const CLOSED = { he: 'הדיבור נסגר. בכניסה לא שומעים אותך.', en: 'The talk has closed. They cannot hear you at the entrance.' };
const ELSEWHERE = { he: 'אין דיבור פתוח במכשיר הזה.', en: 'No talk is open on this device.' };
const MUTED = { he: 'המיקרופון מושתק.', en: 'The microphone is muted.' };
const DENIED = { he: 'המיקרופון חסום בדפדפן', en: 'The microphone is blocked in the browser' };
const EXPIRED = { he: 'זמן הדיבור הסתיים', en: 'Talk time is over' };

async function open(page: Page, mic: Mic, lang: Lang, answeredByMe = false) {
  await mockHome(page, { ringing: true });
  const state = { mine: answeredByMe, sockets: [] as WebSocketRoute[] };
  const json = (body: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  await page.route('**/api/v1/intercom/calls/active', (r) => r.fulfill(json({ server_time_ms: Date.now(), enabled: true, sound: 'silent', sound_reason: null, calls: [{
    call_id: 'call-1', station_id: 'st-front', station_name: 'דלת הכניסה', state: state.mine ? 'in_call' : 'ringing', rang_at: new Date(Date.now() - 4000).toISOString(), answered_at: null,
    answered_by_me: state.mine, elapsed_s: 4, online: true, has_camera: true, still: true, can_open_door: true, locks: [{ physical_index: 0, name: null }] }] })));
  await page.route('**/api/v1/intercom/stations/*/call', (r) => { state.mine = true; return r.fulfill(json({ status: 'sent', result: {} })); });
  await page.route('**/api/v1/access-control/stations/*/talk', (r) => r.fulfill(json({ session: 's'.repeat(32), ws_path: 'api/v1/access-control/talk/sss/ws', expires_at: '', max_seconds: 120,
    attach_within_s: 15, transport: 'pcmu_frames', codec: 'pcmu', duplex: 'full', sample_rate: 8000, frame_ms: 20, request_id: 'x' })));
  await page.routeWebSocket(/access-control\/talk\//, (ws) => { state.sockets.push(ws); ws.onMessage(() => undefined); });
  await page.addInitScript(({ how, l }) => {
    try { localStorage.setItem('sw.ui.lang', l); } catch { /* about:blank has no storage */ }
    navigator.mediaDevices.getUserMedia = () => {
      if (how === 'denied') return Promise.reject(new DOMException('synthetic', 'NotAllowedError'));
      if (how === 'waits') return new Promise(() => undefined);
      return Promise.resolve(new AudioContext().createMediaStreamDestination().stream);
    };
  }, { how: mic, l: lang });
  if (lang === 'en') await page.route('**/api/v1/me/prefs', (r) => r.fulfill(json({ prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'], updated_at: null })));
  await page.goto('/#/home/r/home');
  const sheet = page.locator('sw-app sw-home sw-home-call section.call');
  await expect(sheet).toBeVisible({ timeout: 45_000 });
  return { state, sheet, line: sheet.locator('p.sub').first() };
}

/** The sheet keeps to the window, with the longer sentences too. */
async function fits(page: Page, what: string) {
  await settle(page);
  const over = await page.locator('sw-app sw-home sw-home-call section.call').evaluate((el) => {
    const doc = document.scrollingElement!;
    const side = el.querySelector('.call-side')!;
    return [doc.scrollHeight - doc.clientHeight, doc.scrollWidth - doc.clientWidth, el.scrollHeight - el.clientHeight, side.scrollHeight - side.clientHeight, side.scrollWidth - side.clientWidth].map((n) => Math.max(0, n - 1));
  });
  expect(over, `${what}: nothing scrolls`).toEqual([0, 0, 0, 0, 0]);
}

for (const lang of ['he', 'en'] as const) {
  test.describe(`TALK-MIC-TRUTH-2811 ${lang}`, () => {
    test('while the microphone opens, the sheet says that it opens', async ({ page }, info) => {
      const { sheet, line } = await open(page, 'waits', lang);
      await sheet.locator('[data-call-answer]').click();
      await expect(line).toHaveText(OPENING[lang]);
      await expect(sheet).not.toContainText(HEARD[lang]);
      await fits(page, 'opening');
      if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/opening-${lang}-${info.project.name}.png` });
    });

    test('a blocked microphone: the reason, and never "they can hear you"', async ({ page }, info) => {
      const { sheet, line } = await open(page, 'denied', lang);
      await sheet.locator('[data-call-answer]').click();
      await expect(line).toHaveText(DENIED[lang]);
      await expect(sheet).not.toContainText(HEARD[lang]);
      await fits(page, 'blocked');
      if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/blocked-${lang}-${info.project.name}.png` });
    });

    test('heard, muted, heard again, and the time over', async ({ page }, info) => {
      const { state, sheet, line } = await open(page, 'opens', lang);
      await sheet.locator('[data-call-answer]').click();
      await expect.poll(() => state.sockets.length).toBe(1);
      await expect(line, 'the socket is there, the station is not yet').toHaveText(OPENING[lang]);
      state.sockets[0].send(JSON.stringify({ type: 'talk/state', value: 'open' }));
      await expect(line).toHaveText(HEARD[lang]);
      await sheet.locator('[data-call-mute]').click();
      await expect(line).toHaveText(MUTED[lang]);
      await sheet.locator('[data-call-mute]').click();
      await expect(line).toHaveText(HEARD[lang]);
      state.sockets[0].send(JSON.stringify({ type: 'talk/closed', value: 'expired' }));
      await expect(line).toHaveText(EXPIRED[lang]);
      await expect(sheet).not.toContainText(HEARD[lang]);
      await fits(page, 'expired');
      if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/expired-${lang}-${info.project.name}.png` });
    });

    test('the talk was closed and the call goes on: they cannot hear you', async ({ page }) => {
      const { state, sheet, line } = await open(page, 'opens', lang);
      await sheet.locator('[data-call-answer]').click();
      await expect.poll(() => state.sockets.length).toBe(1);
      state.sockets[0].send(JSON.stringify({ type: 'talk/state', value: 'open' }));
      await expect(line).toHaveText(HEARD[lang]);
      state.sockets[0].send(JSON.stringify({ type: 'talk/closed', value: 'ended' }));
      await expect(line).toHaveText(CLOSED[lang]);
      await fits(page, 'closed');
    });

    // the call is this person's, but perhaps on another device: the sheet says only what it knows
    test('the page loaded again in the middle of a call, or a call answered on another device: no talk is open here', async ({ page }, info) => {
      const { sheet, line } = await open(page, 'opens', lang, true);
      await expect(line).toHaveText(ELSEWHERE[lang]);
      await expect(sheet).not.toContainText(HEARD[lang]);
      await fits(page, 'no talk here');
      if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/no-talk-here-${lang}-${info.project.name}.png` });
    });
  });
}

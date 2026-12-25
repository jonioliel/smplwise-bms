import { expect, test, type Page, type WebSocketRoute } from '@playwright/test';
import { mockHome } from './home-simple-mocks';
import { settle } from './helpers/settle';

// HOME-SECOND-CALL-2820 (docs/changes/HOME-SECOND-CALL-2820.md): during a talk on the home call sheet a second entrance rang with a sound and with
// nothing on the screen until the first call ended. As on the staff card: "1 more" goes to it, the talk behind has its line and its end, and the
// second call is answered once the server let go of the first talk. Mocked API, a made-up microphone and a mocked talk socket.
test.use({ serviceWorkers: 'block' });
test.beforeEach(({ browserName }) => test.skip(browserName !== 'chromium', 'the microphone is made from an audio context'));

type Lang = 'he' | 'en';
const WORDS = {
  he: { more: 'עוד 1', mic: 'המיקרופון פתוח בדלת הכניסה', muted: 'המיקרופון מושתק בדלת הכניסה', cut: 'נתק', heard: 'שומעים אותך בכניסה. אפשר לדבר.', busy: 'פתוח אצלך דיבור עם עמדה אחרת' },
  en: { more: '1 more', mic: 'The microphone is open at דלת הכניסה', muted: 'The microphone is muted at דלת הכניסה', cut: 'Disconnect', heard: 'They can hear you at the entrance. You can talk.', busy: '' },
};
const FIRST = { call_id: 'call-1', station_id: 'st-front', station_name: 'דלת הכניסה', state: 'ringing', rang_at: '2026-10-12T08:13:55.000Z', answered_at: null, answered_by_me: false,
  elapsed_s: 4, online: true, has_camera: true, still: true, can_open_door: true, locks: [{ physical_index: 0, name: null }] };
const SECOND = { ...FIRST, call_id: 'call-2', station_id: 'st-gate', station_name: 'שער החניה', rang_at: '2026-10-12T08:14:01.000Z', elapsed_s: 1, locks: [{ physical_index: 0, name: 'שער' }, { physical_index: 1, name: 'פשפש' }] };
const TALKED = { ...FIRST, state: 'in_call', answered_by_me: true };

/** In a talk with the front door; `ring()` makes the gate ring too. */
async function talk(page: Page, lang: Lang = 'he') {
  await mockHome(page);
  const json = (body: unknown, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });
  const v = { calls: [FIRST] as unknown[], said: [] as string[], lets: true, sockets: [] as WebSocketRoute[] };
  const notice = () => v.sockets.forEach((s) => s.send(JSON.stringify({ type: 'intercom_refresh', payload: {} })));
  await page.routeWebSocket(/\/api\/v1\/intercom\/ws/, (ws) => void v.sockets.push(ws));
  await page.route('**/api/v1/intercom/calls/active', (r) => r.fulfill(json({ server_time_ms: Date.now(), enabled: true, sound: 'silent', sound_reason: null, calls: v.calls })));
  await page.route('**/api/v1/intercom/stations/*/call', (r) => {
    const id = r.request().url().split('/').at(-2)!;
    v.said.push(`${(r.request().postDataJSON() as { command: string }).command} ${id}`);
    return r.fulfill(json({ status: 'sent', result: {} }));
  });
  await page.routeWebSocket(/\/access-control\/talk\/[^/]+\/ws/, (ws) => ws.send(JSON.stringify({ type: 'talk/state', value: 'open' })));
  await page.route('**/api/v1/access-control/stations/*/talk', (r) => {
    const id = `talk-${r.request().url().split('/').at(-2)}`;
    v.said.push(`start ${id}`);
    return r.fulfill(json({ session: id, ws_path: `api/v1/access-control/talk/${id}/ws`, max_seconds: 300 }));
  });
  await page.route('**/api/v1/access-control/talk/*/stop', (r) => {
    if (!v.lets) return r.fulfill(json({ stopped: true }));
    v.said.push(`closed ${r.request().url().split('/').at(-2)}`);
    return r.fulfill(json({ code: 'intercom_talk_not_found', user_message: '', retryable: false, correlation_id: 't', details: {} }, 404));
  });
  await page.addInitScript((l) => {
    try { localStorage.setItem('sw.ui.lang', l); } catch { /* about:blank has no storage */ }
    const w = window as unknown as { tracks: MediaStreamTrack[] };
    w.tracks = [];
    navigator.mediaDevices.getUserMedia = async () => {
      const { stream } = new AudioContext().createMediaStreamDestination();
      w.tracks.push(...stream.getTracks());
      return stream;
    };
  }, lang);
  if (lang === 'en') await page.route('**/api/v1/me/prefs', (r) => r.fulfill(json({ prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'], updated_at: null })));
  await page.goto('/#/home/r/home');
  const sheet = page.locator('sw-app sw-home sw-home-call section.call');
  await expect(sheet).toBeVisible({ timeout: 45_000 });
  await sheet.locator('[data-call-answer]').click();
  await expect(sheet.locator('p.sub').first()).toHaveText(WORDS[lang].heard);
  const ring = async () => { v.calls = [TALKED, SECOND]; notice(); await expect(sheet.locator('[data-call-next]')).toBeVisible(); };
  const mics = () => page.evaluate(() => (window as unknown as { tracks: MediaStreamTrack[] }).tracks.map((t) => t.readyState));
  return { v, sheet, notice, ring, mics };
}

/** Where every key of the side stands, and that nothing scrolls, leaves the window or lies on another key. */
async function look(page: Page, what: string) {
  await settle(page);
  const g = await page.locator('sw-app sw-home sw-home-call section.call').evaluate((el) => {
    const doc = document.scrollingElement!;
    const box = (x: Element) => x.getBoundingClientRect();
    const keys = [...el.querySelectorAll('button')];
    const out = keys.filter((b) => box(b).top < 0 || box(b).left < 0 || box(b).bottom > innerHeight + 1 || box(b).right > innerWidth + 1).length;
    const on = keys.filter((b) => { const r = box(b); const hit = (el.getRootNode() as ShadowRoot).elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !hit || !b.contains(hit); }).length;
    const boxes = ['.call-side', '.call-mic'].map((q) => el.querySelector(q)).filter((x): x is Element => !!x);
    const over = [doc, el, ...boxes].some((x) => x.scrollHeight - x.clientHeight > 1 || x.scrollWidth - x.clientWidth > 1);
    return { out, on, over, small: keys.filter((b) => box(b).height < 44).length };
  });
  expect(g, what).toEqual({ out: 0, on: 0, over: false, small: 0 });
}
const sideKeys = (page: Page) => page.locator('sw-app sw-home sw-home-call .call-side').evaluate((el) => [...el.querySelectorAll('button')].map((b) => Math.round(b.getBoundingClientRect().top)));

for (const lang of ['he', 'en'] as const) {
  test(`${lang}: a second entrance rings in the middle of a talk - it is on the screen, and no key moved`, async ({ page }, info) => {
    const w = WORDS[lang];
    const { sheet, ring } = await talk(page, lang);
    await expect(sheet.locator('[data-call-next]')).toHaveCount(0);
    const before = await sideKeys(page);
    await ring();
    await expect(sheet).toHaveAttribute('data-incoming-call', 'call-1'); // the call in front is never swapped under the finger
    await expect(sheet.locator('[data-call-next]')).toHaveText(w.more);
    await expect(sheet.locator('[data-call-elsewhere]')).toHaveCount(0);
    expect(await sideKeys(page)).toEqual(before);
    await look(page, 'the talk in front');
    await page.screenshot({ path: info.outputPath(`talk-in-front-${lang}-${info.project.name}.png`) });
    await sheet.locator('[data-call-next]').click();
    await expect(sheet).toHaveAttribute('data-incoming-call', 'call-2');
    await expect(sheet).toHaveAttribute('data-state', 'ringing');
    await expect(sheet.locator('[data-call-elsewhere]')).toContainText(w.mic);
    await expect(sheet.locator('[data-call-disconnect]')).toHaveText(w.cut);
    await look(page, 'the second in front');
    await page.screenshot({ path: info.outputPath(`second-in-front-${lang}-${info.project.name}.png`) });
    await sheet.locator('[data-call-next]').click(); // and back to the talk
    await expect(sheet.locator('p.sub').first()).toHaveText(w.heard);
  });
}

for (const scheme of ['light', 'dark'] as const) {
  test(`the line and its keys can be read, ${scheme}`, async ({ page }, info) => {
    await page.emulateMedia({ colorScheme: scheme });
    const { sheet, ring } = await talk(page);
    await ring();
    await sheet.locator('[data-call-next]').click();
    await page.locator('sw-app sw-home sw-home-call').evaluate((el, s) => el.setAttribute('data-hs-scheme', s), scheme);
    await look(page, scheme);
    await page.screenshot({ path: info.outputPath(`second-in-front-${scheme}-${info.project.name}.png`) });
  });
}

test('the second is answered once the server let go of the first talk: one open microphone', async ({ page }) => {
  const { v, sheet, ring, mics } = await talk(page);
  await ring();
  await sheet.locator('[data-call-next]').click();
  await sheet.locator('[data-call-answer]').click();
  await expect.poll(() => v.said.includes('answer st-gate')).toBe(true);
  expect(v.said.indexOf('closed talk-st-front')).toBeGreaterThan(-1);
  expect(v.said.indexOf('closed talk-st-front')).toBeLessThan(v.said.indexOf('answer st-gate'));
  await expect.poll(mics).toEqual(['ended', 'live']);
  await expect(sheet.locator('p.sub').first()).toHaveText(WORDS.he.heard);
  await expect(sheet.locator('[data-call-elsewhere]')).toHaveCount(0);
});

test('a talk the server does not let go of: the second is not answered, and the sheet says why', async ({ page }) => {
  const { v, sheet, ring, mics } = await talk(page);
  await ring();
  await sheet.locator('[data-call-next]').click();
  v.lets = false;
  await sheet.locator('[data-call-answer]').click();
  await expect(sheet.locator('[data-call-note="error"]')).toHaveText(WORDS.he.busy, { timeout: 10_000 });
  await look(page, 'with the reason');
  expect(v.said.filter((x) => x.includes('gate'))).toEqual([]);
  expect(await mics()).toEqual(['ended']);
});

test('the first call ends while the second still rings: the second takes its place, and nothing is left of the first', async ({ page }) => {
  const { v, sheet, notice, ring, mics } = await talk(page);
  await ring();
  v.calls = [SECOND];
  notice();
  await expect(sheet).toHaveAttribute('data-incoming-call', 'call-2');
  await expect(sheet).toHaveAttribute('data-state', 'ringing');
  await expect(sheet.locator('[data-call-next]')).toHaveCount(0);
  await expect(sheet.locator('[data-call-elsewhere]')).toHaveCount(0);
  await expect.poll(mics).toEqual(['ended']);
  await page.waitForTimeout(900); // a tap aimed at the call that left does not count for the one that took its place
  await sheet.locator('[data-call-answer]').click();
  await expect.poll(() => v.said.includes('answer st-gate')).toBe(true);
});

test('"disconnect" ends the talk behind and not the call in front; a muted microphone is called muted', async ({ page }) => {
  const { v, sheet, ring, mics } = await talk(page);
  await sheet.locator('[data-call-mute]').click();
  await ring();
  await sheet.locator('[data-call-next]').click();
  await expect(sheet.locator('[data-call-elsewhere]')).toContainText(WORDS.he.muted);
  await sheet.locator('[data-call-disconnect]').click();
  await expect.poll(() => v.said.includes('hangUp st-front')).toBe(true);
  expect(v.said.filter((x) => x.includes('gate'))).toEqual([]);
  expect(await mics()).toEqual(['ended']);
  await expect(sheet).toHaveAttribute('data-incoming-call', 'call-2');
  await expect(sheet.locator('[data-call-elsewhere]')).toHaveCount(0);
});

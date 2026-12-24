import { test, expect, type Page, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BANNER, LOBBY_CALL, installCallsMock, openApp } from './incoming-call-mocks';
import { mockHome } from './home-simple-mocks';
import { settlePage } from './pixel-settle';
import { installStationsMock, newMock, openStations, type StationsMock } from './wiskey-stations-mocks';
import { settle } from './helpers/settle';

// ANNOUNCE-TARGET-2790 - what a person chose does not change under the finger, against MOCKED backends (invented stations, recorded
// writes; no station, no door, nothing physical). It pins:
//   - the announcement's targets keep their place and their identity while the floors and areas are still being read;
//   - a chosen target that goes away is never replaced by another one: it stays chosen, says so, and nothing can be sent to it;
//   - an announcement to more than one station is confirmed by the target's name and the number of stations, and goes to exactly those;
//   - a door's question says which door whenever the station has more than one, also when the doors have no names.
// Evidence screenshots (SW_SHOTS=1): docs/design/evidence/ANNOUNCE-TARGET-2790/.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-announce-target-2790.spec.ts

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EVIDENCE = path.resolve(HERE, '..', '..', 'docs', 'design', 'evidence', 'ANNOUNCE-TARGET-2790');
const SCREEN = 'wiskey-stations';
const NO_NAMES = [{ physical_index: 1, name: null }, { physical_index: 2, name: null }];

async function shot(page: Page, info: TestInfo, name: string) {
  if (!process.env.SW_SHOTS) return;
  fs.mkdirSync(EVIDENCE, { recursive: true });
  await settlePage(page);
  await page.screenshot({ path: path.join(EVIDENCE, `${name}-${info.project.name}.png`) });
}

const dialog = (page: Page) => page.locator(`${SCREEN} wk-announce-dialog`);
const chip = (page: Page, key: string) => dialog(page).locator(`[data-wk-target="${key}"]`);

/** Sending waits for the list of speech engines, which is read after the dialog opens: press only a button that answers. */
async function pressSend(page: Page) {
  const button = dialog(page).locator('[data-wk-announce-send]');
  await expect(button).not.toHaveAttribute('disabled', '');
  await button.click();
}

/** The question's own button answers after a moment (a double tap on "send" is one gesture). */
async function confirmSend(page: Page) {
  const button = dialog(page).locator('[data-wk-announce-confirm-send]');
  await expect(button).not.toHaveAttribute('disabled', '');
  await button.click();
}

async function ready(page: Page) {
  await expect(page.locator(`${SCREEN} [data-wk-stations][data-wk-state="ready"]`)).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(`${SCREEN} [data-wk-station]`).first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

/** The screen with the read of the floors and areas held until `release()`. */
async function bootHeld(page: Page): Promise<{ mock: StationsMock; release: () => void }> {
  let release = () => {};
  const held = new Promise<void>((r) => (release = r));
  const mock = newMock();
  await installStationsMock(page, mock);
  await page.route('**/api/v1/devices/tree', async (route) => {
    await held;
    await route.fallback();
  });
  await openStations(page);
  await ready(page);
  return { mock, release };
}

async function boot(page: Page, over: Partial<StationsMock> = {}): Promise<StationsMock> {
  const mock = newMock(over);
  await installStationsMock(page, mock);
  await openStations(page);
  await ready(page);
  return mock;
}

const goOffline = (mock: StationsMock, id: string) => {
  mock.stations = mock.stations.map((s) => (s.id === id ? { ...s, online: false, call_state: 'unavailable' } : s));
  mock.push();
};

test.describe('the announcement goes to what was chosen', () => {
  test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

  test('"all stations" stays under the finger while the floors and areas arrive', async ({ page }, info) => {
    const { mock, release } = await bootHeld(page);
    await page.locator(`${SCREEN} [data-wk-announce]`).click();
    await expect(chip(page, 'all')).toContainText('כל התחנות (5)');
    const all = (await chip(page, 'all').elementHandle())!;
    await settle(page);
    const inGroup = () => all.evaluate((b) => ({ x: (b as HTMLElement).getBoundingClientRect().x - b.parentElement!.getBoundingClientRect().x, y: (b as HTMLElement).getBoundingClientRect().y - b.parentElement!.getBoundingClientRect().y }));
    const before = await inGroup();
    release();
    await expect(chip(page, 'place:floor:f0')).toBeVisible();
    expect(await all.getAttribute('data-wk-target')).toBe('all'); // the same button is still the same target
    const after = await inGroup();
    expect(Math.abs(after.x - before.x), 'the button did not move sideways').toBeLessThanOrEqual(1);
    expect(Math.abs(after.y - before.y), 'the button did not move up or down').toBeLessThanOrEqual(1);
    await all.click();
    await expect(chip(page, 'all')).toHaveAttribute('aria-pressed', 'true');
    await dialog(page).locator('[data-wk-announce-message]').fill('בדיקה');
    await pressSend(page);
    const ask = dialog(page).locator('[data-wk-announce-confirm]');
    await expect(ask).toContainText('כל התחנות');
    await expect(ask).toContainText('5 תחנות');
    await shot(page, info, 'confirm-all');
    expect(mock.spoken).toHaveLength(0); // nothing before the confirmation
    await confirmSend(page);
    await expect(dialog(page).locator('[data-wk-announce-result]')).toContainText('ל־5 תחנות');
    expect(mock.spoken.map((s) => s.station)).toEqual(['gate', 'lobby', 'park', 'lab', 'mgmt']);
  });

  test('a chosen station that goes offline is not replaced by another one', async ({ page }, info) => {
    const mock = await boot(page);
    await page.locator(`${SCREEN} [data-wk-announce]`).click();
    await chip(page, 'station:park').click();
    await dialog(page).locator('[data-wk-announce-message]').fill('בדיקה');
    await expect(dialog(page).locator('[data-wk-announce-send]')).not.toHaveAttribute('disabled', '');
    goOffline(mock, 'park');
    await expect(chip(page, 'station:park')).toHaveAttribute('data-gone', ''); // still in its place, and it says so
    await expect(chip(page, 'station:park')).toHaveAttribute('aria-pressed', 'true');
    await expect(chip(page, 'station:gate')).toHaveAttribute('aria-pressed', 'false');
    await expect(dialog(page).locator('[data-wk-announce-gone]')).toContainText('חניון');
    await expect(dialog(page).locator('[data-wk-announce-send]')).toHaveAttribute('disabled', '');
    await shot(page, info, 'target-gone');
    expect(mock.spoken).toHaveLength(0);
  });

  test('a floor is confirmed by its name and the number of stations; going back sends nothing', async ({ page }, info) => {
    const mock = await boot(page);
    await page.locator(`${SCREEN} [data-wk-announce]`).click();
    await chip(page, 'place:floor:f0').click();
    await dialog(page).locator('[data-wk-announce-message]').fill('הודעה לקומה');
    await pressSend(page);
    const ask = dialog(page).locator('[data-wk-announce-confirm]');
    await expect(ask).toContainText('קומת קרקע');
    await expect(ask).toContainText('3 תחנות');
    await shot(page, info, 'confirm-floor');
    await dialog(page).locator('[data-wk-announce-back]').click();
    await expect(ask).toHaveCount(0);
    await expect(dialog(page).locator('[data-wk-announce-message]')).toHaveValue('הודעה לקומה');
    expect(mock.spoken).toHaveLength(0);
    await pressSend(page);
    await confirmSend(page);
    await expect(dialog(page).locator('[data-wk-announce-result]')).toContainText('3 תחנות');
    expect(mock.spoken.map((s) => s.station).sort()).toEqual(['gate', 'lobby', 'park']);
  });

  test('what was confirmed is what is sent, also when a station changes meanwhile', async ({ page }) => {
    const mock = await boot(page);
    await page.locator(`${SCREEN} [data-wk-announce]`).click();
    await chip(page, 'all').click();
    await dialog(page).locator('[data-wk-announce-message]').fill('בדיקה');
    await pressSend(page);
    const ask = dialog(page).locator('[data-wk-announce-confirm]');
    await expect(ask).toContainText('5 תחנות');
    goOffline(mock, 'park');
    await expect(chip(page, 'station:park')).toHaveAttribute('data-gone', '');
    await expect(ask).toContainText('5 תחנות'); // the question the person is reading does not change
    await confirmSend(page);
    await expect(dialog(page).locator('[data-wk-announce-result]')).toBeVisible();
    expect(mock.spoken.map((s) => s.station)).toEqual(['gate', 'lobby', 'park', 'lab', 'mgmt']); // the server answers for the offline one
  });

  test('a double tap on the send button is not a confirmation', async ({ page }) => {
    const mock = await boot(page);
    await page.locator(`${SCREEN} [data-wk-announce]`).click();
    await chip(page, 'all').click();
    await dialog(page).locator('[data-wk-announce-message]').fill('בדיקה');
    await expect(dialog(page).locator('[data-wk-announce-send]')).not.toHaveAttribute('disabled', '');
    await dialog(page).locator('[data-wk-announce-send]').dblclick();
    await expect(dialog(page).locator('[data-wk-announce-confirm]')).toContainText('5 תחנות');
    await expect(dialog(page).locator('[data-wk-announce-confirm-send]')).not.toHaveAttribute('disabled', '');
    expect(mock.spoken).toHaveLength(0);
    // the question opens on "back": Enter goes back, it does not send
    await page.keyboard.press('Enter');
    await expect(dialog(page).locator('[data-wk-announce-confirm]')).toHaveCount(0);
    expect(mock.spoken).toHaveLength(0);
  });

  test('one station: the send button names it, and one press sends', async ({ page }) => {
    const mock = await boot(page);
    await page.locator(`${SCREEN} [data-wk-announce]`).click();
    await chip(page, 'station:lobby').click();
    await dialog(page).locator('[data-wk-announce-message]').fill('בדיקה');
    await expect(dialog(page).locator('[data-wk-announce-send]')).toContainText('לובי');
    await pressSend(page);
    await expect(dialog(page).locator('[data-wk-announce-result]')).toContainText('ההכרזה נשלחה');
    expect(mock.spoken.map((s) => s.station)).toEqual(['lobby']);
  });
});

test.describe('a door question says which door', () => {
  test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

  const twoDoors = () => newMock().stations.map((s) => (s.id === 'lobby' ? { ...s, locks: NO_NAMES.map((l) => ({ ...l })) } : s));

  test('the stations screen: two doors without names', async ({ page }, info) => {
    const mock = await boot(page, { stations: twoDoors() });
    await page.locator(`${SCREEN} [data-wk-station="lobby"] [data-wk-door="lobby/2"]`).first().click();
    const sentence = page.locator(`${SCREEN} [data-wk-release-sentence]`);
    await expect(sentence).toContainText('לובי');
    await expect(sentence).toContainText('מנעול 2');
    await shot(page, info, 'door-stations');
    await page.locator(`${SCREEN} [data-wk-release-cancel]`).click();
    expect(mock.released).toHaveLength(0);
  });

  test('the stations screen: a button stays its own door while the capabilities of the station arrive', async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>((r) => (release = r));
    const caps = ['video', 'snapshot', 'audio_receive', 'talk', 'relays', 'writes_users', 'writes_cards', 'writes_pin', 'writes_qr', 'writes_schedules', 'events'];
    const mock = newMock({ stations: twoDoors() });
    await installStationsMock(page, mock);
    await page.route('**/api/v1/access-control/station-capabilities', async (route) => {
      await held;
      const stations = mock.stations.map((s) => ({
        station_id: s.id, provider: 'hikvision', provider_known: true, schema_known: true, model: 'synthetic', firmware: 'synthetic', checked_at: '2026-10-12T08:00:00Z', relay_count: 1, event_types: [],
        capabilities: Object.fromEntries(caps.map((c) => [c, { state: 'supported', source: 'observed', requires_call: null }])), read_only: false, health_source: 'hikvision_health_get',
      }));
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ mode: 'reported', reason: null, fetched_at: '2026-10-12T08:05:00Z', stale: false, stations }) });
    });
    await openStations(page);
    await ready(page);
    const doors = page.locator(`${SCREEN} [data-wk-station="lobby"] [data-wk-door^="lobby/"]`);
    await expect(doors).toHaveCount(2);
    const [first, second] = await Promise.all([doors.nth(0).elementHandle(), doors.nth(1).elementHandle()]);
    release();
    await expect(doors).toHaveCount(1); // the station reports one relay
    expect(await first!.evaluate((b) => [b.isConnected, b.getAttribute('data-wk-door')])).toEqual([true, 'lobby/1']);
    expect(await second!.evaluate((b) => [b.isConnected, b.getAttribute('data-wk-door')])).toEqual([false, 'lobby/2']); // gone, never another door's
    expect(mock.released).toHaveLength(0);
  });

  test('the stations screen: one door without a name needs no number', async ({ page }) => {
    await boot(page, { stations: newMock().stations.map((s) => (s.id === 'lobby' ? { ...s, locks: [{ physical_index: 1, name: null }] } : s)) });
    await page.locator(`${SCREEN} [data-wk-station="lobby"] [data-wk-door="lobby/1"]`).first().click();
    await expect(page.locator(`${SCREEN} [data-wk-release-sentence]`)).toHaveText('לפתוח את הדלת בלובי?');
  });

  for (const [title, locks, door] of [
    ['without names', NO_NAMES, 'מנעול 2'],
    ['with names', LOBBY_CALL.locks, 'מחסום'],
  ] as const) {
    test(`an incoming call: two doors ${title}`, async ({ page }, info) => {
      const m = await installCallsMock(page, {
        active: { enabled: true, mode: 'everyone', sound: 'ring', sound_reason: null, calls: [{ ...LOBBY_CALL, locks: locks.map((l) => ({ ...l })) }] },
      } as never);
      await openApp(page, '#/explore/floors/f0');
      await expect(page.locator(BANNER)).toBeVisible({ timeout: 30_000 });
      await page.locator(`${BANNER} [data-call-door="2"]`).click();
      const ask = page.locator(`${BANNER} [data-call-door-ask="2"]`);
      await expect(ask).toContainText(door);
      await expect(ask).toContainText('לובי');
      if (title === 'without names') await shot(page, info, 'door-call');
      await page.locator(`${BANNER} [data-call-door-no]`).click();
      expect(m.stations.released).toHaveLength(0);
    });
  }

  for (const [title, locks, buttons, asked] of [
    ['without names', NO_NAMES, ['מנעול 1', 'מנעול 2'], 'מנעול 2'],
    ['with one name for both', [{ physical_index: 1, name: 'כניסה' }, { physical_index: 2, name: 'כניסה' }], ['מנעול 1', 'מנעול 2'], 'מנעול 2'],
    ['with names', LOBBY_CALL.locks, ['כניסה', 'מחסום'], 'מחסום'],
  ] as const) {
    test(`a call on the home screen: two doors ${title}, on the buttons and in the question`, async ({ page }, info) => {
      const home = await mockHome(page, { ringing: true });
      await page.route('**/api/v1/intercom/calls/active', (r) =>
        r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ server_time_ms: Date.now(), enabled: true, sound: 'silent', sound_reason: null, calls: [{ ...LOBBY_CALL, rang_at: new Date().toISOString(), locks }] }) }),
      );
      await page.goto('/#/home/r/home');
      const sheet = page.locator('sw-app sw-home sw-home-call section.call');
      await expect(sheet).toBeVisible({ timeout: 30_000 });
      for (const [i, text] of buttons.entries()) await expect(sheet.locator(`[data-call-door="${i + 1}"]`)).toContainText(text);
      await shot(page, info, `home-call-${title.replace(/ /g, '-')}`);
      await sheet.locator('[data-call-door="2"]').click();
      await expect(sheet).toContainText(asked);
      await expect(sheet).toContainText('לובי');
      await shot(page, info, `home-ask-${title.replace(/ /g, '-')}`);
      await sheet.locator('[data-call-door-no]').click();
      expect(home.calls.filter((c) => c.path === 'intercom/release')).toHaveLength(0);
    });
  }

  test('a long name on a phone: the number of the door is not cut', async ({ page }, info) => {
    const long = 'הכניסה הראשית של הבניין מכיוון החניון התחתון';
    await mockHome(page, { ringing: true });
    await page.route('**/api/v1/intercom/calls/active', (r) =>
      r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ server_time_ms: Date.now(), enabled: true, sound: 'silent', sound_reason: null, calls: [{ ...LOBBY_CALL, rang_at: new Date().toISOString(), locks: [{ physical_index: 1, name: long }, { physical_index: 2, name: long }] }] }) }),
    );
    await page.goto('/#/home/r/home');
    const button = page.locator('sw-app sw-home sw-home-call section.call [data-call-door="2"]');
    await expect(button).toBeVisible({ timeout: 30_000 });
    await shot(page, info, 'home-long-name');
    // the box of the number itself, against the button's and the screen's
    const seen = await button.evaluate((b) => {
      const walk = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const at = (n.textContent ?? '').indexOf('מנעול 2');
        if (at < 0) continue;
        const range = document.createRange();
        range.setStart(n, at);
        range.setEnd(n, at + 'מנעול 2'.length);
        const t = range.getBoundingClientRect();
        const box = b.getBoundingClientRect();
        return t.width > 0 && t.left >= box.left - 0.5 && t.right <= box.right + 0.5 && t.left >= 0 && t.right <= window.innerWidth;
      }
      return null;
    });
    expect(seen).toBe(true);
  });
});

import { test, expect, type Page, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOBBY_CALL } from './incoming-call-mocks';
import { mockHome } from './home-simple-mocks';
import { settlePage } from './pixel-settle';
import { install, newMock as newPeople } from './wiskey-people-mock';
import { installStationsMock, newMock, openStations } from './wiskey-stations-mocks';
import { installWrites, newWrites } from './wiskey-writes-mock';

// DOOR-NAMES-AND-STALE-2800 - against MOCKED backends (invented stations and people, recorded writes; no station, no door, nothing
// physical). It pins:
//   - a call on the home screen offers only the doors its station can open;
//   - the doors of a guest invitation are told apart, on a phone too;
//   - a long name on the stations screen can be read whole;
//   - after a choice in the actions menu of a person the keyboard stays in the dialog.
// Evidence screenshots (SW_SHOTS=1): docs/design/evidence/DOOR-NAMES-AND-STALE-2800/.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-door-names-2800.spec.ts

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EVIDENCE = path.resolve(HERE, '..', '..', 'docs', 'design', 'evidence', 'DOOR-NAMES-AND-STALE-2800');
const SCREEN = 'wiskey-stations';
const LONG = 'הכניסה הראשית של הבניין מכיוון החניון התחתון, ליד המעליות';

async function shot(page: Page, info: TestInfo, name: string) {
  if (!process.env.SW_SHOTS) return;
  fs.mkdirSync(EVIDENCE, { recursive: true });
  await settlePage(page);
  await page.screenshot({ path: path.join(EVIDENCE, `${name}-${info.project.name}.png`) });
}

test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

test.describe('a call on the home screen offers what its station can open', () => {
  const CAPS = ['video', 'snapshot', 'audio_receive', 'talk', 'relays', 'writes_users', 'writes_cards', 'writes_pin', 'writes_qr', 'writes_schedules', 'events'];

  async function ring(page: Page, relays: 'supported' | 'unsupported', relayCount: number) {
    const home = await mockHome(page, { ringing: true });
    await page.route('**/api/v1/intercom/calls/active', (r) =>
      r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ server_time_ms: Date.now(), enabled: true, sound: 'silent', sound_reason: null, calls: [{ ...LOBBY_CALL, rang_at: new Date().toISOString() }] }) }),
    );
    let read = 0;
    await page.route('**/api/v1/access-control/station-capabilities', (r) => {
      read += 1;
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ mode: 'reported', reason: null, fetched_at: '2026-10-12T08:05:00Z', stale: false, stations: [{
        station_id: 'lobby', provider: 'hikvision', provider_known: true, schema_known: true, model: 'synthetic', firmware: 'synthetic', checked_at: '2026-10-12T08:00:00Z', relay_count: relayCount, event_types: [],
        capabilities: Object.fromEntries(CAPS.map((c) => [c, { state: c === 'relays' ? relays : 'supported', source: 'observed', requires_call: null }])), read_only: false, health_source: 'hikvision_health_get' }] }) });
    });
    await page.goto('/#/home/r/home');
    const sheet = page.locator('sw-app sw-home sw-home-call section.call');
    await expect(sheet).toBeVisible({ timeout: 30_000 });
    await expect.poll(() => read).toBeGreaterThan(0);
    return { sheet, home };
  }

  test('one relay reported: the second door is not offered', async ({ page }, info) => {
    const { sheet, home } = await ring(page, 'supported', 1);
    await expect(sheet.locator('[data-call-door]')).toHaveCount(1);
    await expect(sheet.locator('[data-call-door="1"]')).toContainText('כניסה');
    await shot(page, info, 'home-call-one-relay');
    expect(home.calls.filter((c) => c.path === 'intercom/release')).toHaveLength(0);
  });

  test('no relay can be opened: no door button, and no sentence that promises one', async ({ page }, info) => {
    const { sheet } = await ring(page, 'unsupported', 2);
    await expect(sheet.locator('[data-call-door]')).toHaveCount(0);
    await expect(sheet).not.toContainText('לפתוח');
    await expect(sheet.locator('[data-call-ignore]')).toBeVisible();
    await shot(page, info, 'home-call-no-door');
  });
});

test.describe('the doors of a guest invitation', () => {
  test('two doors without names at one station', async ({ page }, info) => {
    await mockHome(page, { perms: ['access.visitor.invite', 'access.read', 'access.events.read', 'devices.read', 'video.live'], policy: { guests: true } });
    await page.route('**/api/v1/home/guest-doors', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ doors: [
      { station_id: 's1', relay: 1, name: '', station_name: 'כניסה' }, { station_id: 's1', relay: 2, name: '', station_name: 'כניסה' }, { station_id: 's2', relay: 1, name: '', station_name: 'חניה' }] }) }));
    await page.route('**/api/v1/access/visitors?**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ visitors: [], settings: {} }) }));
    await page.goto('/#/home/intercom/guests');
    await page.locator('sw-home [data-act="guestNew"]').first().click();
    const doors = page.locator('sw-home [data-home-guest-new] [data-act="guestDoor"]');
    await expect(doors).toHaveText(['מנעול 1 · כניסה', 'מנעול 2 · כניסה', 'חניה']);
    // the number is not the part a narrow button cuts
    for (const i of [0, 1]) {
      const cut = await doors.nth(i).evaluate((b) => {
        const t = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
        for (let n = t.nextNode(); n; n = t.nextNode()) {
          const at = (n.textContent ?? '').indexOf('מנעול');
          if (at < 0) continue;
          const range = document.createRange();
          range.setStart(n, at);
          range.setEnd(n, at + 7);
          const a = range.getBoundingClientRect();
          const box = b.getBoundingClientRect();
          return a.left < box.left - 0.5 || a.right > box.right + 0.5;
        }
        return true;
      });
      expect(cut, `door ${i + 1}`).toBe(false);
    }
    await shot(page, info, 'guest-doors');
  });
});

test.describe('a long name on the stations screen', () => {
  const whole = (page: Page, selector: string) =>
    page.locator(selector).first().evaluate((el) => {
      const e = el as HTMLElement;
      return { x: e.scrollWidth - e.clientWidth, y: e.scrollHeight - e.clientHeight, text: e.textContent?.trim(), title: e.closest('[title]')?.getAttribute('title') ?? null };
    });

  test('the card says it whole on hover, the station\'s own page shows it whole', async ({ page }, info) => {
    await installStationsMock(page, newMock({ stations: newMock().stations.map((s) => (s.id === 'lobby' ? { ...s, name: LONG } : s)) }));
    await openStations(page);
    const card = `${SCREEN} [data-wk-station="lobby"]`;
    await expect(page.locator(card).first()).toBeVisible({ timeout: 30_000 });
    await page.locator(card).first().scrollIntoViewIfNeeded();
    await shot(page, info, 'stations-long-name');
    await expect(page.locator(`${card} [title="${LONG}"]`).first()).toBeAttached();
    await page.locator(`${card} [data-wk-open="lobby"]`).first().click();
    const title = `${SCREEN} sw-drawer[data-wk-drawer-station="lobby"] #dh`;
    await expect(page.locator(title)).toHaveText(LONG);
    await shot(page, info, 'drawer-long-name');
    const t = await whole(page, title);
    expect(t.x, 'no part of the name is cut at the side').toBeLessThanOrEqual(1);
    expect(t.y, 'no part of the name is cut below').toBeLessThanOrEqual(1);
  });
});

test.describe('the actions menu of a person', () => {
  const inDialog = (page: Page) =>
    page.evaluate(() => {
      let a: Element | null = document.activeElement;
      let seen = false;
      for (; a; a = a.shadowRoot?.activeElement ?? null) {
        if (a.tagName === 'SW-DIALOG') seen = true;
        if (!a.shadowRoot?.activeElement) break;
      }
      return seen || !!a?.closest('sw-dialog');
    });

  test('after a choice by keyboard the focus is in the dialog, and Tab goes on from there', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'a keyboard');
    const people = newPeople('admin');
    await page.clock.setFixedTime(new Date('2026-10-12T10:00:00Z'));
    await install(page, people);
    await installWrites(page, people, newWrites());
    await page.goto('/?design=a&skin=classic&scheme=light#/wiskey/people');
    await page.locator('wiskey-people [data-person-row]').first().click();
    await page.locator('wiskey-person-drawer [data-person-actions-open]').click();
    const menu = page.locator('wiskey-person-actions [data-person-action]');
    await expect(menu.first()).toBeVisible();
    const actions = await menu.evaluateAll((els) => els.map((e) => e.getAttribute('data-person-action')!));
    for (const action of actions) {
      const item = page.locator(`wiskey-person-actions [data-person-action="${action}"]`);
      await item.focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('wiskey-person-actions sw-dialog')).toHaveAttribute('data-person-actions', action);
      await expect.poll(() => inDialog(page), { message: `after "${action}"` }).toBe(true);
      await page.keyboard.press('Tab');
      expect(await inDialog(page), `Tab after "${action}"`).toBe(true);
      await page.keyboard.press('Escape');
      await expect(page.locator('wiskey-person-actions')).toHaveCount(0);
      await page.locator('wiskey-person-drawer [data-person-actions-open]').click();
      await expect(menu.first()).toBeVisible();
    }
  });
});

import { test, expect, type Locator, type Page, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installStationsMock, newMock, openStations, NOW_ISO, type MockStation, type StationsMock } from './wiskey-stations-mocks';
import { installStationMediaMock, newMediaMock } from './wiskey-station-media-mocks';
import { settlePage } from './pixel-settle';

// STATION-AKUVOX-NO-ACCOUNT-2780: an Akuvox station Arx has no video account for, on the two entry screens, behind the real shell and
// against the MOCKED backend of the stations screen (invented stations, drawn stills; no station, no intercom, no media server).
//   1. the entry center names the place where the account is really set (Settings › Connections › "WisKey station cameras");
//   2. a station's whole name is on its card, and the card does not make the page scroll;
//   3. a station Arx connects read only has no announcement, call or door on either screen, also while its capabilities could not be read
//      - and its drawer does not say its actions are "as before";
//   4. a report that says nothing about a Hikvision station's actions keeps them; the Akuvox station of the same report shows its picture.
// Three sizes. Evidence images: docs/design/evidence/STATION-AKUVOX-NO-ACCOUNT-2780/ (SW_EVIDENCE_WRITE=1 writes them).
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-station-akuvox-2780.spec.ts --workers=1

const ST = 'wiskey-stations';
const OV = 'wiskey-overview';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '..', '..', 'docs', 'design', 'evidence', 'STATION-AKUVOX-NO-ACCOUNT-2780');
const NAMES: Record<string, string> = {
  gate: 'שער ראשי',
  lobby: 'לובי דרומי, כניסת אורחים וספקים',
  park: 'חניון תחתון ליד המעלית',
  mgmt: 'North tower service entrance',
};
const AKUVOX = 'lobby';
const CAPS = ['video', 'snapshot', 'audio_receive', 'talk', 'relays', 'writes_users', 'writes_cards', 'writes_pin', 'writes_qr', 'writes_schedules', 'events'] as const;

function caps(id: string, provider: 'akuvox' | 'hikvision', supported: readonly string[], over: Record<string, unknown> = {}) {
  return {
    station_id: id, provider, provider_known: true, schema_known: true, model: null, firmware: null, checked_at: '2026-10-12T08:00:00Z', relay_count: null, event_types: null,
    capabilities: Object.fromEntries(CAPS.map((c) => [c, { state: supported.includes(c) ? 'supported' : 'unknown', source: supported.includes(c) ? 'observed' : null, requires_call: null }])),
    read_only: provider === 'akuvox', unknown_as_before: provider === 'hikvision', health_source: provider === 'akuvox' ? 'akuvox_diagnostics_sensor' : 'hikvision_health_get', ...over,
  };
}
/** The capabilities could not be read: only the station Arx knows to be read only is in the answer. */
const UNREAD = { mode: 'unavailable', reason: 'timeout', fetched_at: null, stale: false, fallback: true, stations: [caps(AKUVOX, 'akuvox', [], { schema_known: false, checked_at: null })] };
/** What WisKey reports today: the pictures as observed, not one action. */
const REPORTED = { mode: 'reported', reason: null, fetched_at: '2026-10-12T08:05:00Z', stale: false, fallback: false, stations: [caps(AKUVOX, 'akuvox', ['video']), ...['gate', 'park', 'mgmt'].map((id) => caps(id, 'hikvision', ['video', 'snapshot']))] };

function siteStations(m: StationsMock): void {
  m.stations = m.stations.filter((s) => s.id in NAMES).map((s): MockStation => ({ ...s, name: NAMES[s.id], call_state: 'idle' }));
  const ak = m.stations.find((s) => s.id === AKUVOX)!;
  Object.assign(ak, { model: 'R20K', firmware: '20.30.1.1' });
}

async function overviewRoute(page: Page, m: StationsMock, access: string) {
  await page.route('**/api/v1/intercom/overview', (route) =>
    route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({
        state: 'ready', configured: true, fresh: true, fetched_at: NOW_ISO, last_error: null, server_time_ms: Date.parse(NOW_ISO),
        camera_access: Object.fromEntries(m.stations.map((s) => [s.id, s.id === AKUVOX ? access : 'ready'])),
        door_access: Object.fromEntries(m.stations.map((s) => [s.id, true])),
        overview: {
          version: '4.37.0', api_version: 1, default_zone: { kind: 'iana', name: 'Asia/Jerusalem' },
          stations: m.stations.map((s) => ({ id: s.id, name: s.name, online: s.online, call_state: s.call_state, sync_state: s.sync_state, lock_enabled: s.lock_enabled, lock_count: s.locks.length, locks: s.locks, has_camera: s.has_camera, camera_entity: s.camera_entity, last_error: null, last_seen: s.last_seen, zone: null })),
        },
      }),
    }),
  );
}

async function boot(page: Page, o: { capabilities: unknown; access?: string; overview?: boolean; offline?: string }) {
  const mock = newMock({ settings: { 'access.ui.overview': 'smplwise' } });
  siteStations(mock);
  if (o.offline) Object.assign(mock.stations.find((s) => s.id === o.offline)!, { online: false, last_seen: '2026-10-12T06:41:00Z' });
  await installStationsMock(page, mock);
  await installStationMediaMock(page, mock, newMediaMock({ mode: 'video' }));
  await overviewRoute(page, mock, o.access ?? 'ready');
  await page.route('**/api/v1/access-control/station-capabilities', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o.capabilities) }));
  await openStations(page, o.overview ? { hash: '#/wiskey/overview' } : {});
  if (o.overview) await expect(page.locator(`${OV} [data-wiskey-door]`)).toHaveCount(Object.keys(NAMES).length, { timeout: 30_000 });
  else await expect(page.locator(`${ST} [data-wk-stations][data-wk-state="ready"]`)).toBeVisible({ timeout: 30_000 });
  return mock;
}

const door = (page: Page, id: string): Locator => page.locator(`${OV} [data-wiskey-door="${id}"]`);

async function shot(page: Page, info: TestInfo, name: string, show?: Locator) {
  if (process.env.SW_EVIDENCE_WRITE !== '1') return;
  fs.mkdirSync(OUT, { recursive: true });
  if (show && info.project.name === 'mobile') await show.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await settlePage(page);
  await page.screenshot({ path: path.join(OUT, `${name}-${info.project.name}.png`), animations: 'disabled' });
}

test.describe('STATION-AKUVOX-NO-ACCOUNT-2780', () => {
  test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

  test('entry center: a missing account names the real place, never the platform', async ({ page }, info) => {
    await boot(page, { capabilities: UNREAD, access: 'no_credentials', overview: true });
    const still = page.locator(`${OV} [data-wiskey-camera="${AKUVOX}"]`);
    await expect(still).toHaveAttribute('data-camera-state', 'no_credentials');
    await expect(still).toContainText('הגדרות ‹ חיבורים ‹ "מצלמות עמדות WisKey"');
    const text = await page.locator(OV).evaluate((el) => (el.shadowRoot ?? el).textContent ?? '');
    expect(text).not.toMatch(/Add-on|Home Assistant/i);
    // the words fit the picture's box
    const box = await still.locator('.none span').evaluate((el) => ({ w: el.scrollWidth - el.clientWidth, over: el.getBoundingClientRect().bottom - el.closest('.still')!.getBoundingClientRect().bottom }));
    expect(box.w).toBeLessThanOrEqual(1);
    expect(box.over).toBeLessThanOrEqual(0);
    await shot(page, info, 'entry-no-account', door(page, AKUVOX));
  });

  test('entry center: the whole name is on the card and the page does not scroll for it', async ({ page }, info) => {
    await boot(page, { capabilities: REPORTED, overview: true, offline: 'mgmt' }); // an offline station: the longest line under the name
    for (const [id, name] of Object.entries(NAMES)) {
      const b = door(page, id).locator('.title b');
      await expect(b).toHaveText(name);
      // cut in height = the line clamp hides a line (scrollHeight is no measure: a tight line height leaves the glyph box a few px taller)
      const cut = await b.evaluate((el: HTMLElement) => {
        const shown = el.clientHeight;
        el.style.setProperty('-webkit-line-clamp', 'none');
        const whole = el.clientHeight;
        el.style.removeProperty('-webkit-line-clamp');
        return { h: whole - shown, w: el.scrollWidth - el.clientWidth };
      });
      expect(cut.h, `${name}: cut in height`).toBeLessThanOrEqual(1);
      expect(cut.w, `${name}: cut in width`).toBeLessThanOrEqual(1);
      // the state stays on the card, whole
      const badge = door(page, id).locator('[data-wiskey-door-badge]');
      await expect(badge).toBeVisible();
      const [card, bb] = [(await door(page, id).boundingBox())!, (await badge.boundingBox())!];
      expect(bb.x).toBeGreaterThanOrEqual(card.x - 0.5);
      expect(bb.x + bb.width).toBeLessThanOrEqual(card.x + card.width + 0.5);
      // the name costs the card no height: against the badge back in the name's row (two lines at most), the head does not grow
      const heads = await door(page, id).locator('.door-head').evaluate((head: HTMLElement) => {
        const now = head.getBoundingClientRect().height;
        const b2 = head.querySelector<HTMLElement>('sw-badge')!;
        const at = b2.nextSibling;
        const home = b2.parentElement!;
        const name2 = head.querySelector<HTMLElement>('.title b')!;
        head.append(b2);
        name2.style.setProperty('-webkit-line-clamp', '2');
        home.style.setProperty('margin-block-end', '0');
        const before = head.getBoundingClientRect().height;
        name2.style.removeProperty('-webkit-line-clamp');
        home.style.removeProperty('margin-block-end');
        home.insertBefore(b2, at);
        return { now, before };
      });
      info.annotations.push({ type: 'head', description: `${info.project.name} ${id} ${JSON.stringify(heads)}` });
      expect(heads.now, `${name}: the head grew`).toBeLessThanOrEqual(heads.before + 3); // 0 px where the line fits; a wrapped line under the name may cost 2
    }
    const over = await page.evaluate(() => {
      const main = document.querySelector('sw-app')?.shadowRoot?.querySelector('main');
      return { x: document.scrollingElement!.scrollWidth - document.scrollingElement!.clientWidth, y: Math.max(document.scrollingElement!.scrollHeight - document.scrollingElement!.clientHeight, main ? main.scrollHeight - main.clientHeight : 0) };
    });
    info.annotations.push({ type: 'overflow', description: `${info.project.name} ${JSON.stringify(over)}` });
    expect(over.x).toBeLessThanOrEqual(1);
    await shot(page, info, 'entry-names', door(page, AKUVOX));
  });

  test('entry center: no announcement, call or door at the read-only station; its neighbours keep theirs', async ({ page }, info) => {
    for (const capabilities of [UNREAD, REPORTED]) {
      await boot(page, { capabilities, overview: true });
      await expect(door(page, 'gate').locator('[data-wiskey-speak]')).toBeVisible();
      await expect(door(page, 'gate').locator('[data-wiskey-release]')).toHaveCount(1);
      const ak = door(page, AKUVOX);
      await expect(ak.locator('[data-wiskey-speak], [data-wiskey-release], [data-wiskey-call]')).toHaveCount(0);
      await expect(ak.locator('[data-wiskey-actions]')).toHaveCount(0); // no divider with an empty row under it
      await expect(ak.locator('[data-wiskey-caps-unread]')).toHaveCount(0);
      await page.unrouteAll({ behavior: 'ignoreErrors' });
    }
    await boot(page, { capabilities: UNREAD, overview: true });
    await expect(door(page, AKUVOX).locator('[data-wiskey-speak]')).toHaveCount(0);
    await shot(page, info, 'entry-read-only', door(page, AKUVOX));
  });

  for (const [name, capabilities] of [['unread', UNREAD], ['reported', REPORTED]] as const) {
    test(`stations: the drawer of the read-only station (${name})`, async ({ page }, info) => {
      const mock = await boot(page, { capabilities });
      await page.locator(`${ST} [data-wk-open="${AKUVOX}"]`).first().click();
      const drawer = page.locator(`${ST} sw-drawer[data-wk-drawer]`);
      const sec = drawer.locator('[data-wk-dsec="caps"]');
      await expect(sec).toHaveAttribute('data-caps-read-only', 'true');
      for (const s of ['doors', 'announce', 'settings']) await expect(drawer.locator(`[data-wk-dsec="${s}"]`)).toHaveCount(0);
      await expect(drawer.locator('[data-wk-call], [data-wk-door], [data-wk-dial], [data-wk-announce-at], wk-station-maintenance')).toHaveCount(0);
      const text = (await sec.textContent()) ?? '';
      expect(text).toContain('לקריאה בלבד');
      expect(text).not.toContain('כמו קודם');
      expect(text).not.toContain('לא ניתן היה לקרוא');
      await expect(page.locator(`${ST} [data-wk-still="${AKUVOX}"]`).first()).toHaveAttribute('data-still-state', 'image');
      await sec.scrollIntoViewIfNeeded();
      await shot(page, info, `drawer-${name}`);
      expect(mock.released.length + mock.signals.length + mock.spoken.length).toBe(0);
    });
  }

  test('stations: a Hikvision station whose actions are not reported keeps them, and its drawer says why', async ({ page }, info) => {
    await boot(page, { capabilities: REPORTED });
    await expect(page.locator(`${ST} [data-wk-door^="gate/"]`).first()).toBeVisible();
    await page.locator(`${ST} [data-wk-open="gate"]`).first().click();
    const drawer = page.locator(`${ST} sw-drawer[data-wk-drawer]`);
    await expect(drawer.locator('[data-wk-dsec="doors"] [data-wk-door]')).toHaveCount(1);
    await expect(drawer.locator('[data-wk-dsec="announce"]')).toHaveCount(1);
    const sec = drawer.locator('[data-wk-dsec="caps"]');
    await expect(sec).toContainText('הן מוצגות כמו קודם');
    await expect(drawer.locator('[data-wk-cap-blocked]')).toHaveCount(0);
    await sec.scrollIntoViewIfNeeded();
    await shot(page, info, 'drawer-hikvision');
  });
});

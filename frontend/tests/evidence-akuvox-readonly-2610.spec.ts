import { test, expect, type Page, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installStationsMock, newMock, openStations } from './wiskey-stations-mocks';
import { installAccessMock, NOW, url, WIRE } from './access-control-mocks';
import { settlePage } from './pixel-settle';

// AKUVOX-READONLY-2610: an installed Akuvox station, read only - the stations screen (cards / list, the station drawer) and the entry log,
// behind the real shell, against the MOCKED backends of the stations and entry-log specs (synthetic data only: no WisKey, no Home
// Assistant, no station, no device). The capabilities route answers what WisKey's schema v1 r2 allows: the station "gate" is an Akuvox
// station whose report even claims its relay, talk and every write as supported, with no firmware and no check time; the other stations
// are Hikvision stations. What it pins:
//   - at the Akuvox station every door, call, announce and talk control is ABSENT (not greyed, no "not available" line); the Hikvision
//     stations keep theirs; the ring itself is still shown;
//   - the drawer shows the station's info - a field the report leaves out reads "לא ידוע" - its health with the source of that health,
//     and the read-only note; the still is shown (snapshot supported);
//   - the entry log maps an Akuvox station's rows by the event catalog: the stage and "אימות מול העמדה: לא ידוע" under each row, a type
//     with no Akuvox source shows as unknown; a Hikvision row is untouched; no card value anywhere.
// Desktop and phone. Evidence shots: docs/design/evidence/AKUVOX-READONLY-2610/.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-akuvox-readonly-2610.spec.ts --project=desktop --project=mobile --workers=1

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EVIDENCE = path.resolve(HERE, '..', '..', 'docs', 'design', 'evidence', 'AKUVOX-READONLY-2610');
const SCREEN = 'wiskey-stations';
const EVENTS = 'wiskey-events';

const CAPS = ['video', 'snapshot', 'audio_receive', 'talk', 'relays', 'writes_users', 'writes_cards', 'writes_pin', 'writes_qr', 'writes_schedules', 'events'] as const;

/** One station's capabilities as GET /access-control/station-capabilities serves it (every capability reported supported). */
function station(id: string, provider: 'akuvox' | 'hikvision', over: Record<string, unknown> = {}) {
  return {
    station_id: id,
    provider,
    provider_known: true,
    schema_known: true,
    model: `synthetic-${provider}`,
    firmware: 'synthetic-fw-1',
    checked_at: '2026-10-12T08:00:00Z',
    relay_count: 2,
    event_types: ['access_granted', 'door_unlocked', 'ring'],
    capabilities: Object.fromEntries(CAPS.map((c) => [c, { state: 'supported', source: 'observed', requires_call: null }])),
    read_only: provider === 'akuvox',
    health_source: provider === 'akuvox' ? 'akuvox_diagnostics_sensor' : 'hikvision_health_get',
    ...over,
  };
}

async function capsRoute(page: Page, akuvox: string, others: readonly string[]) {
  const stations = [station(akuvox, 'akuvox', { firmware: null, checked_at: null }), ...others.map((id) => station(id, 'hikvision'))];
  await page.route('**/api/v1/access-control/station-capabilities', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ mode: 'reported', reason: null, fetched_at: '2026-10-12T08:05:00Z', stale: false, stations }) }),
  );
}

async function shot(page: Page, info: TestInfo, name: string) {
  fs.mkdirSync(EVIDENCE, { recursive: true });
  await settlePage(page);
  await page.screenshot({ path: path.join(EVIDENCE, `${name}-${info.project.name}.png`) });
}

test.describe('an Akuvox station, read only', () => {
  test.beforeEach(({}, info) => {
    test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');
    test.skip(info.project.name === 'tablet', 'desktop and phone');
  });

  test('stations: no door, call, announce or talk control at the Akuvox station; its drawer shows info, health and its source', async ({ page }, info) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const mock = newMock();
    await installStationsMock(page, mock);
    await capsRoute(page, 'gate', ['lobby', 'park', 'lab', 'store', 'mgmt']);
    await openStations(page);
    await expect(page.locator(`${SCREEN} [data-wk-stations][data-wk-state="ready"]`)).toBeVisible({ timeout: 30_000 });
    const gate = page.locator(`${SCREEN} [data-wk-station="gate"]`).first();
    await expect(gate).toBeVisible();
    // the Hikvision stations keep their doors (wait for the capabilities answer to be applied)
    await expect(page.locator(`${SCREEN} [data-wk-door^="lobby/"]`).first()).toBeVisible();
    // the Akuvox station: the ring is shown, nothing can be done about it here
    await expect(gate.locator('[data-wk-call-row], [data-wk-call-pill]').first()).toBeVisible();
    await expect(page.locator(`${SCREEN} [data-wk-door^="gate/"]`)).toHaveCount(0);
    await expect(gate.locator('[data-wk-call]')).toHaveCount(0);
    await expect(gate.locator('[data-wk-cap-blocked]')).toHaveCount(0);
    await shot(page, info, 'stations');

    // the drawer
    const opener = page.locator(`${SCREEN} [data-wk-open="gate"]`).first();
    await ((await opener.count()) ? opener : gate).click();
    const drawer = page.locator(`${SCREEN} sw-drawer[data-wk-drawer]`);
    const caps = drawer.locator('[data-wk-dsec="caps"]');
    await expect(caps).toHaveAttribute('data-caps-read-only', 'true');
    await expect(caps.locator('[data-wk-caps-provider]')).toHaveText('Akuvox');
    await expect(caps.locator('[data-wk-caps-model]')).toHaveText('synthetic-akuvox');
    await expect(caps.locator('[data-wk-caps-firmware]')).toHaveText('לא ידוע');
    await expect(caps.locator('[data-wk-caps-checked]')).toHaveText('לא ידוע');
    await expect(caps.locator('[data-wk-caps-health]')).toHaveText('מחובר · לפי חיישן האבחון של העמדה');
    await expect(caps.locator('[data-wk-caps-read-only]')).toContainText('לקריאה בלבד');
    await expect(caps.locator('[data-wk-cap]')).toHaveCount(2); // video and snapshot: the only capabilities it can offer
    for (const sec of ['doors', 'announce', 'settings']) await expect(drawer.locator(`[data-wk-dsec="${sec}"]`)).toHaveCount(0);
    await expect(drawer.locator('[data-wk-call], [data-wk-door], [data-wk-dial], [data-wk-announce-at], [data-wk-cap-blocked], wk-station-maintenance')).toHaveCount(0);
    await expect(drawer.locator('[data-wk-live] img')).toBeVisible(); // the still (snapshot supported)
    await shot(page, info, 'drawer');
    expect(mock.released.length + mock.signals.length + mock.spoken.length).toBe(0);
    expect(errors).toEqual([]);
  });

  test('entry log: an Akuvox row carries the catalog stage and "unknown" state; a type without an Akuvox source is unknown', async ({ page }, info) => {
    await installAccessMock(page);
    await capsRoute(page, 'entry-b', ['entry-a', 'entry-c']);
    const base = WIRE.events.events.records[0] as Record<string, unknown>;
    const rows = [
      { ...base, id: 'ak-1', station_id: 'entry-b', event_type: 'access_granted', result: 'granted', authentication: 'card', timestamp: '2026-09-27T09:52:07+00:00' },
      { ...base, id: 'ak-2', station_id: 'entry-b', event_type: 'attempt_limit', result: 'denied', authentication: 'pin', person_name: null, employee_no: null, timestamp: '2026-09-27T09:41:00+00:00' },
      { ...base, id: 'ak-3', station_id: 'entry-b', event_type: 'door_unlocked', result: 'unknown', authentication: 'unknown', person_name: null, employee_no: null, timestamp: '2026-09-27T09:30:00+00:00' },
      { ...base, id: 'hk-1', station_id: 'entry-a', event_type: 'attempt_limit', result: 'denied', authentication: 'pin', person_name: null, employee_no: null, timestamp: '2026-09-27T09:20:00+00:00' },
    ];
    await page.route('**/api/v1/access-control/events?**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...WIRE.events, events: { ...WIRE.events.events, records: rows, next: null } }) }),
    );
    await page.clock.setFixedTime(NOW);
    await page.goto('about:blank');
    await page.goto(url('/wiskey/events'));
    const row = (id: string) => page.locator(`${EVENTS} button.row[data-row-id="${id}"]`);
    await expect(row('ak-1')).toBeVisible({ timeout: 30_000 });
    await expect(row('ak-1').locator('[data-wiskey-event-station]')).toContainText('החלטת אימות · אימות מול העמדה: לא ידוע');
    await expect(row('ak-3').locator('[data-wiskey-event-station]')).toContainText('דיווח ממסר · אימות מול העמדה: לא ידוע');
    // attempt_limit has no Akuvox source in the catalog: unknown, and so is its result
    await expect(row('ak-2').locator('sw-badge[data-wiskey-event-result]')).toHaveAttribute('data-wiskey-event-result', 'unknown');
    await expect(row('ak-2').locator('[data-wiskey-event-station]')).toContainText('רישום · אימות מול העמדה: לא ידוע');
    // the Hikvision station's row is as it came
    await expect(row('hk-1').locator('sw-badge[data-wiskey-event-result]')).toHaveAttribute('data-wiskey-event-result', 'denied');
    await expect(row('hk-1').locator('[data-wiskey-event-station]')).not.toContainText('אימות מול העמדה');
    const text = await page.locator(EVENTS).evaluate((el) => (el.shadowRoot ?? el).textContent ?? '');
    expect(text).not.toContain('••••');
    await shot(page, info, 'events');
  });
});

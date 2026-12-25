import { expect, test } from '@playwright/test';
import type { IncomingCall, ScreenCall, ScreenCalls } from '../src/api/intercom-calls';
import { offeredDoors, onlyShown, screenCalls, shouldRing, visibleCalls } from '../src/components/incoming-call-logic';
import { LEGACY_VIEW } from '../src/access-control/station-caps-logic';

// CALL-ON-WALL-KIOSK-2830: what a wall display and a kiosk make of the server's answer (no browser, no backend).
//   npx playwright test -c playwright.unit.config.ts tests/unit-call-on-wall-kiosk-2830.spec.ts

const NOW = Date.parse('2026-12-25T10:00:00Z');
const shown = (over: Partial<ScreenCall> = {}): ScreenCall => ({ call_id: 'c1', station_name: 'שער ראשי', elapsed_s: 5, picture: false, act: null, ...over });
const answer = (calls: ScreenCall[], over: Partial<ScreenCalls> = {}): ScreenCalls => ({ shown: true, feed: 'ready', sound: 'silent', sound_reason: 'setting_off', server_time_ms: NOW, calls, ...over });
const ACT: IncomingCall = {
  call_id: 'c1', station_id: 'gate', station_name: 'שער ראשי', state: 'ringing', rang_at: '2026-12-25T09:59:55.000Z', answered_at: null, answered_by_me: false, elapsed_s: 5, online: true, has_camera: true,
  still: true, can_open_door: true, locks: [{ physical_index: 1, name: 'שער' }],
};
const list = (r: ScreenCalls) => visibleCalls(screenCalls(r), new Set(), null);

test('a call that is only shown has no station, no door and nothing to answer', () => {
  const [c] = list(answer([shown()]));
  expect(onlyShown(c)).toBe(true);
  expect([c.station_id, c.can_open_door, c.locks, c.still]).toEqual(['', false, [], false]);
  expect(offeredDoors(c, LEGACY_VIEW)).toEqual([]);
});

test('a screen that was not switched on shows nothing, whatever came with it', () => {
  expect(list(answer([shown()], { shown: false }))).toEqual([]);
});

test('the newest call is in front, also when only one of them may be answered', () => {
  const r = answer([shown({ call_id: 'new', elapsed_s: 2 }), shown({ call_id: 'c1', act: ACT })]);
  expect(list(r).map((c) => c.call_id)).toEqual(['new', 'c1']);
  expect(list(r).map(onlyShown)).toEqual([true, false]);
});

test('the picture follows the setting of the screen, not the right of the account', () => {
  expect(list(answer([shown({ act: ACT })]))[0].still).toBe(false);
  expect(list(answer([shown({ picture: true })]))[0].still).toBe(true);
});

test('it rings only when the server says so', () => {
  const quiet = screenCalls(answer([shown()]));
  const loud = screenCalls(answer([shown()], { sound: 'ring' }));
  expect([shouldRing(quiet, quiet.calls, false), shouldRing(loud, loud.calls, false)]).toEqual([false, true]);
});

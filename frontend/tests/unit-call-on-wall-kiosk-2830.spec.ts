import { expect, test } from '@playwright/test';
import type { ScreenCall, ScreenCalls } from '../src/api/intercom-calls';
import { offeredDoors, screenCalls, shouldRing, visibleCalls } from '../src/components/incoming-call-logic';
import { LEGACY_VIEW } from '../src/access-control/station-caps-logic';
import { callsLine, callsSummary, withUnsaved } from '../src/access-control/settings-cards-logic';

// CALL-ON-WALL-KIOSK-2830: what a wall display and a kiosk make of the server's answer (no browser, no backend).
//   npx playwright test -c playwright.unit.config.ts tests/unit-call-on-wall-kiosk-2830.spec.ts

const NOW = Date.parse('2026-12-25T10:00:00Z');
const shown = (over: Partial<ScreenCall> = {}): ScreenCall => ({ call_id: 'c1', station_name: 'שער ראשי', elapsed_s: 5, picture: false, ...over });
const answer = (calls: ScreenCall[], over: Partial<ScreenCalls> = {}): ScreenCalls => ({ shown: true, feed: 'ready', sound: 'silent', sound_reason: 'setting_off', server_time_ms: NOW, calls, ...over });
const list = (r: ScreenCalls) => visibleCalls(screenCalls(r), new Set(), null);

test('a call that is only shown has no station, no door and nothing to answer', () => {
  const [c] = list(answer([shown()]));
  expect([c.station_id, c.can_open_door, c.locks, c.still, c.answered_by_me]).toEqual(['', false, [], false, false]);
  expect(offeredDoors(c, LEGACY_VIEW)).toEqual([]);
});

test('a screen that was not switched on shows nothing, whatever came with it', () => {
  expect(list(answer([shown()], { shown: false }))).toEqual([]);
});

test('the newest call is in front', () => {
  const r = answer([shown({ call_id: 'new', elapsed_s: 2 }), shown({ call_id: 'c1' })]);
  expect(list(r).map((c) => c.call_id)).toEqual(['new', 'c1']);
});

test('the picture follows the setting of the screen, not the right of the account', () => {
  expect(list(answer([shown()]))[0].still).toBe(false);
  expect(list(answer([shown({ picture: true })]))[0].still).toBe(true);
});

test('it rings only when the server says so', () => {
  const quiet = screenCalls(answer([shown()]));
  const loud = screenCalls(answer([shown()], { sound: 'ring' }));
  expect([shouldRing(quiet, quiet.calls, false), shouldRing(loud, loud.calls, false)]).toEqual([false, true]);
});

test('the line of the calls card does not say "off" while a screen shows calls', () => {
  const off = callsSummary('off', 0, 0, true);
  expect(callsLine(off, { on: 0, dirty: false })).toBe('כבוי');
  expect(callsLine(off, { on: null, dirty: false }), 'the list of the screens was not read').toBe('כבוי לעובדים');
  expect(callsLine(off, { on: 2, dirty: false })).toBe('כבוי לעובדים · מסכי קיר וקיוסק: 2');
  expect(callsLine(callsSummary('everyone', 0, 0, true), { on: 1, dirty: false })).toBe('לכל מי שרשאי לענות · כל העמדות · עם צלצול · מסכי קיר וקיוסק: 1');
  expect(callsLine(off, { on: 0, dirty: true })).toBe('יש שינויים שלא נשמרו · כבוי');
  expect(callsLine(withUnsaved(off, true), { on: 1, dirty: true }), 'said once').toBe('יש שינויים שלא נשמרו · כבוי לעובדים · מסכי קיר וקיוסק: 1');
});

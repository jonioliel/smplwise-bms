import { test, expect } from '@playwright/test';
import { DOOR_NAME_MAX, askedDoor } from '../src/access-control/door-question';
import { callDoor, doorQuestion } from '../src/components/incoming-call-logic';
import { enIncomingCallText, heIncomingCallText as he } from '../src/i18n/incoming-calls';
import { holdTargets, type TargetChoice } from '../src/screens/wiskey-stations-logic';

// ANNOUNCE-TARGET-2790 - the two rules every screen shares: what a door is called before it opens, and a list of targets that does not
// change under the finger. Pure logic, no browser.

const n = (i: number) => `מנעול ${i}`;
const lock = (physical_index: number, name: string | null = null) => ({ physical_index, name });

test.describe('what one door of a station is called', () => {
  test('one door: its name, or nothing (the station says enough)', () => {
    expect(askedDoor([lock(1, 'שער')], 1, n)).toBe('שער');
    expect(askedDoor([lock(1)], 1, n)).toBe('');
    expect(askedDoor([lock(1, '  ')], 1, n)).toBe('');
  });

  test('more than one door: always which one', () => {
    expect(askedDoor([lock(1, 'כניסה'), lock(2, 'מחסום')], 2, n)).toBe('מחסום');
    expect(askedDoor([lock(1), lock(2)], 2, n)).toBe('מנעול 2');
    expect(askedDoor([lock(1, 'כניסה'), lock(2)], 2, n)).toBe('מנעול 2');
  });

  test('a name both doors have, and a long one, come after the number', () => {
    expect(askedDoor([lock(1, 'כניסה'), lock(2, ' כניסה ')], 1, n)).toBe('מנעול 1 · כניסה');
    const long = 'א'.repeat(DOOR_NAME_MAX + 1);
    expect(askedDoor([lock(1, long), lock(2, 'צד')], 1, n)).toBe(`מנעול 1 · ${long}`);
    expect(askedDoor([lock(1, 'א'.repeat(DOOR_NAME_MAX)), lock(2, 'צד')], 1, n)).toBe('א'.repeat(DOOR_NAME_MAX));
  });

  test('a door the station no longer lists is still said by its number', () => {
    expect(askedDoor([lock(1, 'כניסה'), lock(2, 'מחסום')], 3, n)).toBe('מנעול 3');
    expect(askedDoor([lock(1, 'כניסה')], 2, n)).toBe('מנעול 2'); // never the only door that is left
  });

  test('the question of a call: one door as before, two doors with the door and the station', () => {
    expect(doorQuestion({ station_name: 'לובי', locks: [lock(1, 'שער')] }, 1, he)).toBe('לפתוח את שער?');
    expect(doorQuestion({ station_name: 'לובי', locks: [lock(1)] }, 1, he)).toBe('לפתוח את לובי?');
    expect(doorQuestion({ station_name: 'לובי', locks: [lock(1), lock(2)] }, 2, he)).toBe('לפתוח את מנעול 2 בעמדה לובי?');
    expect(doorQuestion({ station_name: 'Lobby', locks: [lock(1), lock(2)] }, 2, enIncomingCallText)).toBe('Open Lock 2 at Lobby?');
    expect(callDoor([lock(1), lock(2)], 1, he)).toBe('מנעול 1');
  });
});

test.describe('targets keep their places', () => {
  const at = (key: string, label = key, ids = [key]): TargetChoice => ({ key, kind: 'station', label, name: label, stationIds: ids });

  test('late targets are added at the end, nothing that is shown moves', () => {
    const first = holdTargets([], [at('a'), at('all')]);
    expect(holdTargets(first, [at('a'), at('floor'), at('all')]).map((c) => c.key)).toEqual(['a', 'all', 'floor']);
  });

  test('a target that went away stays in its place, marked, with its last words; it comes back as itself', () => {
    const first = holdTargets([], [at('a'), at('b', 'חניון'), at('c')]);
    const without = holdTargets(first, [at('a'), at('c')]);
    expect(without.map((c) => [c.key, c.gone])).toEqual([['a', false], ['b', true], ['c', false]]);
    expect(without[1].name).toBe('חניון');
    expect(holdTargets(without, [at('a'), at('b', 'חניון'), at('c')]).map((c) => [c.key, c.gone])).toEqual([['a', false], ['b', false], ['c', false]]);
  });

  test('a target whose stations changed is the same target with today\'s stations', () => {
    const first = holdTargets([], [at('all', 'כל התחנות (2)', ['a', 'b'])]);
    expect(holdTargets(first, [at('all', 'כל התחנות (1)', ['a'])])[0]).toMatchObject({ key: 'all', label: 'כל התחנות (1)', stationIds: ['a'], gone: false });
  });
});

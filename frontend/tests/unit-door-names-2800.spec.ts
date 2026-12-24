import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { guestDoorLabels } from '../src/access-control/door-question';
import { capsView, LEGACY_VIEW } from '../src/access-control/station-caps-logic';
import { doorsText } from '../src/access-control/station-permissions-logic';
import { offeredDoors } from '../src/components/incoming-call-logic';

const guestDoorLabel = (doors: Parameters<typeof guestDoorLabels>[0], at: number, words: (n: number) => string) => guestDoorLabels(doors, words)[at];

// DOOR-NAMES-AND-STALE-2800 - a numbered door has one word on every screen ("מנעול N", the word of the button that opens it), a guest
// invitation tells the doors apart, and a call offers only the doors its station can open. Pure logic, no browser.

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');
const n = (i: number) => `מנעול ${i}`;

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? sources(path.join(dir, e.name)) : e.name.endsWith('.ts') ? [path.join(dir, e.name)] : []));
}

test('one word for a numbered door, in every language of the product', () => {
  const old = /(דלת|דלתות) \{(n|door|doors|relay)\}|\b[Dd]oors? \{(n|door|doors|relay)\}|(باب|أبواب|الأبواب) \{(n|door|doors|relay)\}|([Дд]верь|[Дд]вери) \{(n|door|doors|relay)\}/;
  // a sentence about the doors a rule touches, not the name of a door
  const sentence = /לדלתות \{doors\} יש אוטומציה/;
  const left = sources(SRC).flatMap((f) => readFileSync(f, 'utf8').split('\n').flatMap((line, i) => (old.test(line) && !sentence.test(line) ? [`${path.relative(SRC, f).replace(/\\/g, '/')}:${i + 1} ${line.trim()}`] : [])));
  expect(left, 'a numbered door is "מנעול N" ("Lock N")').toEqual([]);
});

test('one lock is said in the singular, several in the plural', () => {
  expect(doorsText([2])).toBe('מנעול 2');
  expect(doorsText([1, 2])).toBe('מנעולים 1, 2');
});

test.describe('the doors of a guest invitation', () => {
  const door = (station_id: string, relay: number, name: string, station_name: string) => ({ station_id, relay, name, station_name });

  test('one door: its name, or its station', () => {
    expect(guestDoorLabel([door('a', 1, 'דלת הכניסה', 'כניסה')], 0, n)).toBe('דלת הכניסה');
    expect(guestDoorLabel([door('a', 1, '', 'כניסה')], 0, n)).toBe('כניסה');
  });

  test('two doors without names at one station are told apart, the number first', () => {
    const doors = [door('a', 1, '', 'כניסה'), door('a', 2, '', 'כניסה')];
    expect(doors.map((_, i) => guestDoorLabel(doors, i, n))).toEqual(['מנעול 1 · כניסה', 'מנעול 2 · כניסה']);
  });

  test('two doors of one name are told apart, at one station and at two', () => {
    const one = [door('a', 1, 'שער', 'חניה'), door('a', 2, 'שער', 'חניה')];
    expect(one.map((_, i) => guestDoorLabel(one, i, n))).toEqual(['מנעול 1 · שער', 'מנעול 2 · שער']);
    const two = [door('a', 1, 'שער', 'צפון'), door('b', 1, 'שער', 'דרום')];
    expect(two.map((_, i) => guestDoorLabel(two, i, n))).toEqual(['שער · צפון', 'שער · דרום']);
  });

  test('no two doors of a list ever read the same', () => {
    const doors = [door('a', 1, '', 'כניסה'), door('a', 2, '', 'כניסה'), door('b', 1, '', 'כניסה'), door('c', 1, 'כניסה', 'צד'), door('c', 2, 'מחסן', 'צד')];
    const labels = doors.map((_, i) => guestDoorLabel(doors, i, n));
    expect(new Set(labels).size, labels.join(' | ')).toBe(labels.length);
  });
});

test.describe('the doors a call offers', () => {
  const call = { station_id: 'lobby', can_open_door: true, online: true, locks: [{ physical_index: 1, name: 'כניסה' }, { physical_index: 2, name: null }] };
  const reported = (relays: 'supported' | 'unsupported', relay_count: number) =>
    capsView({ mode: 'reported', stations: [{ station_id: 'lobby', provider: 'hikvision', provider_known: true, schema_known: true, relay_count, capabilities: { relays: { state: relays } } }] } as never);

  test('all of them while the station reports nothing', () => {
    expect(offeredDoors(call, LEGACY_VIEW).map((l) => l.physical_index)).toEqual([1, 2]);
  });

  test('only what the station can open', () => {
    expect(offeredDoors(call, reported('supported', 1)).map((l) => l.physical_index)).toEqual([1]);
    expect(offeredDoors(call, reported('unsupported', 2))).toEqual([]);
  });

  test('none without the permission, or while the station is down', () => {
    expect(offeredDoors({ ...call, can_open_door: false }, LEGACY_VIEW)).toEqual([]);
    expect(offeredDoors({ ...call, online: false }, LEGACY_VIEW)).toEqual([]);
  });
});

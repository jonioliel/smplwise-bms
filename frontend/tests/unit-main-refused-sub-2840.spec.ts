import { test, expect } from '@playwright/test';
import { mainRefused, mainRefusedLeft, noteMainRefused, MAIN_REFUSED_KEY, MAIN_REFUSED_TTL_MS } from '../src/api/video-policy';
import { streamErrorText } from '../src/api/stream-errors';
import { leavesNoGlobals } from './helpers/page-globals';

// MAIN-REFUSED-SUB-2840: the tab's memory of a recorder that refused a camera's main stream. Node only (pure functions); the player:
// evidence-main-refused-sub-2840.spec.ts.

function memStore() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), raw: m };
}

test('a refusal is remembered per camera, and only for a while', () => {
  const s = memStore();
  noteMainRefused('c1', 'recorder_refused', 1000, s);
  noteMainRefused('c3', 'main_unavailable', 1000, s);
  expect(mainRefused('c1', 1000 + MAIN_REFUSED_TTL_MS, s)).toBe('recorder_refused');
  expect(mainRefused('c3', 1000 + MAIN_REFUSED_TTL_MS, s)).toBe('main_unavailable');
  expect(mainRefused('c1', 1001 + MAIN_REFUSED_TTL_MS, s)).toBe('');
  expect(mainRefused('c2', 1000, s)).toBe('');
});

test('LIMIT-TAG-ENDS-2870: how long it is still remembered', () => {
  const s = memStore();
  noteMainRefused('c1', 'recorder_refused', 1000, s);
  expect([1000, 61_000, 1000 + MAIN_REFUSED_TTL_MS, 1001 + MAIN_REFUSED_TTL_MS].map((now) => mainRefusedLeft('c1', now, s))).toEqual([MAIN_REFUSED_TTL_MS, MAIN_REFUSED_TTL_MS - 60_000, 0, 0]);
  expect(mainRefusedLeft('c2', 1000, s)).toBe(0);
});

test('an expired camera leaves the memory, and a broken or missing store remembers nothing', () => {
  const s = memStore();
  noteMainRefused('c1', 'recorder_refused', 1000, s);
  noteMainRefused('c2', 'recorder_refused', 2000 + MAIN_REFUSED_TTL_MS, s);
  expect(Object.keys(JSON.parse(s.raw.get(MAIN_REFUSED_KEY)!))).toEqual(['c2']);
  s.raw.set(MAIN_REFUSED_KEY, '{nope');
  expect(mainRefused('c2', 2000, s)).toBe('');
  s.raw.set(MAIN_REFUSED_KEY, JSON.stringify({ c2: 2000, c4: { at: 2000, code: 'other' } }));
  expect(mainRefused('c2', 2000, s)).toBe('');
  expect(mainRefused('c4', 2000, s)).toBe('');
  expect(mainRefused('c2', 2000, null)).toBe('');
});

test('the code has a sentence of its own', () => {
  expect(streamErrorText('recorder_refused')).toBe('המקליט הגיע למגבלת השידורים באיכות גבוהה');
  // with nothing to show, "showing regular quality" would not be true
  expect(streamErrorText('main_unavailable')).toBe(streamErrorText('upstream_error'));
});

leavesNoGlobals();

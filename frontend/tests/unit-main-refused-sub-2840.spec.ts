import { test, expect } from '@playwright/test';
import { mainRefused, noteMainRefused, MAIN_REFUSED_KEY, MAIN_REFUSED_TTL_MS } from '../src/api/video-policy';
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
  noteMainRefused('c1', 1000, s);
  expect(mainRefused('c1', 1000 + MAIN_REFUSED_TTL_MS, s)).toBe(true);
  expect(mainRefused('c1', 1001 + MAIN_REFUSED_TTL_MS, s)).toBe(false);
  expect(mainRefused('c2', 1000, s)).toBe(false);
});

test('an expired camera leaves the memory, and a broken or missing store remembers nothing', () => {
  const s = memStore();
  noteMainRefused('c1', 1000, s);
  noteMainRefused('c2', 2000 + MAIN_REFUSED_TTL_MS, s);
  expect(Object.keys(JSON.parse(s.raw.get(MAIN_REFUSED_KEY)!))).toEqual(['c2']);
  s.raw.set(MAIN_REFUSED_KEY, '{nope');
  expect(mainRefused('c2', 2000, s)).toBe(false);
  expect(mainRefused('c2', 2000, null)).toBe(false);
});

test('the code has a sentence of its own', () => {
  expect(streamErrorText('recorder_refused')).toBe('המקליט הגיע למגבלת השידורים באיכות גבוהה');
});

leavesNoGlobals();

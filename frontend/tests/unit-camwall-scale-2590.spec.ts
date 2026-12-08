import { expect, test } from '@playwright/test';
import { clampPage, keyPageStep, pageCount, pageSlice, stepPage, swipeStep, SWIPE_MIN_PX, wallFitSetting, wallMseFallback, wallTileFit, wallTransport } from '../src/screens/wall-paging';
import { allocateLive, effectiveLiveCap } from '../src/api/live-budget';

// CAMWALL-SCALE-2590 (owner 08.12, a site with 62 cameras that grows to 120+): the wall and the kiosk page through any number of cameras,
// only the page shown streams (within the live budget), and a wall tile falls back from WebRTC to MSE. Pure logic, node only:
//   npx playwright test -c playwright.unit.config.ts tests/unit-camwall-scale-2590.spec.ts

const ids = (n: number) => Array.from({ length: n }, (_, i) => `c${i + 1}`);

test('page count: every camera is on some page (120 and 200 cameras, every layout up to 8 x 6)', () => {
  for (const total of [0, 1, 15, 16, 17, 62, 120, 200]) {
    for (const size of [1, 4, 9, 16, 24, 25, 32, 48]) {
      const pages = pageCount(total, size);
      expect(pages).toBe(Math.max(1, Math.ceil(total / size)));
      const seen: string[] = [];
      for (let p = 0; p < pages; p++) seen.push(...pageSlice(ids(total), size, p).items);
      expect(seen, `${total} cameras at ${size} a page`).toEqual(ids(total));
    }
  }
  expect(pageCount(120, 0), 'no page size = everything on one page').toBe(1);
});

test('page slice: the range, the last short page, a page past the end wraps', () => {
  const all = ids(62);
  expect(pageSlice(all, 16, 0)).toMatchObject({ page: 0, pages: 4, from: 1, to: 16 });
  const last = pageSlice(all, 16, 3);
  expect(last).toMatchObject({ page: 3, pages: 4, from: 49, to: 62 });
  expect(last.items).toHaveLength(14);
  expect(pageSlice(all, 16, 4).page, 'one past the end is the first page').toBe(0);
  expect(pageSlice(all, 16, -1).page, 'one before the first is the last page').toBe(3);
  expect(pageSlice(ids(200), 48, 4)).toMatchObject({ page: 4, pages: 5, from: 193, to: 200 });
  expect(pageSlice([], 16, 2)).toMatchObject({ page: 0, pages: 1, from: 0, to: 0 });
  expect(pageSlice(all, 0, 3)).toMatchObject({ page: 0, pages: 1, from: 1, to: 62 });
});

test('stepping wraps at both ends; clamp handles junk', () => {
  expect(stepPage(0, 8, 1)).toBe(1);
  expect(stepPage(7, 8, 1)).toBe(0);
  expect(stepPage(0, 8, -1)).toBe(7);
  expect(stepPage(3, 1, 1)).toBe(0);
  expect(clampPage(Number.NaN, 5)).toBe(0);
  expect(clampPage(12, 5)).toBe(2);
  expect(clampPage(2.7, 5)).toBe(2);
  expect(clampPage(1, 0)).toBe(0);
});

test('keys: the arrow in the reading direction goes forward (right-to-left and left-to-right)', () => {
  expect(keyPageStep('ArrowLeft', true)).toBe(1);
  expect(keyPageStep('ArrowRight', true)).toBe(-1);
  expect(keyPageStep('ArrowLeft', false)).toBe(-1);
  expect(keyPageStep('ArrowRight', false)).toBe(1);
  expect(keyPageStep('PageDown', true)).toBe(1);
  expect(keyPageStep('PageUp', false)).toBe(-1);
  expect(keyPageStep('Home', true)).toBe('first');
  expect(keyPageStep('End', true)).toBe('last');
  for (const k of ['ArrowUp', 'ArrowDown', 'Enter', ' ', 'a', 'Escape']) expect(keyPageStep(k, true), k).toBe(0);
});

test('swipe: horizontal and long enough; a finger moving right is "next" in right-to-left', () => {
  expect(swipeStep(SWIPE_MIN_PX + 10, 5, true)).toBe(1);
  expect(swipeStep(-(SWIPE_MIN_PX + 10), 5, true)).toBe(-1);
  expect(swipeStep(-(SWIPE_MIN_PX + 10), 5, false)).toBe(1);
  expect(swipeStep(SWIPE_MIN_PX + 10, 5, false)).toBe(-1);
  expect(swipeStep(SWIPE_MIN_PX - 1, 0, true), 'too short: a tap').toBe(0);
  expect(swipeStep(80, 90, true), 'mostly vertical: the phone scrolls').toBe(0);
});

test('wall transport: an explicit WebRTC choice falls back to MSE on the wall unless the installation turned it off', () => {
  expect(wallTransport('webrtc', undefined), 'default on').toBe('auto');
  expect(wallTransport('webrtc', 'true')).toBe('auto');
  expect(wallTransport('webrtc', true)).toBe('auto');
  expect(wallTransport('webrtc', 'false')).toBe('webrtc');
  expect(wallTransport('webrtc', false)).toBe('webrtc');
  expect(wallTransport('mse', 'true'), 'an MSE choice stays MSE').toBe('mse');
  expect(wallTransport('auto', 'false')).toBe('auto');
  expect(wallMseFallback(' FALSE ')).toBe(false);
  expect(wallMseFallback('junk')).toBe(true);
});

test('tile fit: cover by default, contain on request, a spanned tile keeps its stretched picture', () => {
  expect(wallFitSetting(undefined)).toBe('cover');
  expect(wallFitSetting('contain')).toBe('contain');
  expect(wallFitSetting('fill')).toBe('cover');
  expect(wallTileFit(undefined, 1)).toBe('cover');
  expect(wallTileFit('contain', 1)).toBe('contain');
  expect(wallTileFit('cover', 2)).toBe('fill');
  expect(wallTileFit('contain', 3)).toBe('fill');
});

test('live budget per page: a 48-tile page of 120 cameras streams at most the budget, only cameras of that page', () => {
  const all = ids(120);
  const cap = effectiveLiveCap(16, null);
  for (let p = 0; p < pageCount(all.length, 48); p++) {
    const page = pageSlice(all, 48, p).items;
    const live = allocateLive(page, new Set(page), new Set(), cap);
    expect(live.size, `page ${p + 1}`).toBe(Math.min(cap, page.length));
    for (const id of live) expect(page).toContain(id);
  }
  // turning the page: nothing of the old page keeps a slot (its tiles left the page: not wanted, not in the order)
  const p1 = pageSlice(all, 16, 0).items;
  const p2 = pageSlice(all, 16, 1).items;
  const before = allocateLive(p1, new Set(p1), new Set(), cap);
  const after = allocateLive(p2, new Set(p2), before, cap);
  expect([...after].some((id) => p1.includes(id))).toBe(false);
  expect(after.size).toBe(16);
  // the remote cap binds when it is lower
  expect(effectiveLiveCap(32, 8)).toBe(8);
});

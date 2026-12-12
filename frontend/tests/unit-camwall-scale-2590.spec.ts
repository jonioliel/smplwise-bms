import { expect, test } from '@playwright/test';
import { clampPage, keyPageStep, pageCount, pageSlice, stepPage, swipeStep, SWIPE_MIN_PX, wallFitSetting, wallMseFallback, wallTileFit, wallTransport } from '../src/screens/wall-paging';
import { allocateLive, effectiveLiveCap } from '../src/api/live-budget';
import { KIOSK_ROTATE_MIN_S, MAIN_MAX_TILES, StillBusts, fullscreenStep, jitterMs, kioskRotateS, pageLiveCap, pageProfile, reserveBelow, rotationArmed, settingInt, viewRetryMs, wallLayoutMax } from '../src/screens/wall-paging';
import { WEBRTC_WORKED_MS, noteWebrtcUnreachable, noteWebrtcWorked, webrtcUnreachable } from '../src/api/video-policy';
import { COLUMN_CHOICES, COUNT_ALL, COUNT_ALL_ID, pageChoiceId, pageChoices, pageSize, viewCount } from '../src/screens/wall-count';
import { NO_FILTER, SEARCH_DEBOUNCE_MS, debounced, filterActive, filterFromParams, filterParams, filterWallCameras, matchesQuery, normalizeText } from '../src/screens/wall-filter';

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

test('page slice: the range, the last short page, a page past the end is the last page', () => {
  const all = ids(62);
  expect(pageSlice(all, 16, 0)).toMatchObject({ page: 0, pages: 4, from: 1, to: 16 });
  const last = pageSlice(all, 16, 3);
  expect(last).toMatchObject({ page: 3, pages: 4, from: 49, to: 62 });
  expect(last.items).toHaveLength(14);
  expect(pageSlice(all, 16, 4).page, 'past the end (the list shrank) is the last page').toBe(3);
  expect(pageSlice(all, 16, -1).page, 'before the first is the first page').toBe(0);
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
  expect(clampPage(12, 5), 'clamped to the last page, not wrapped').toBe(4);
  expect(clampPage(-3, 5)).toBe(0);
  expect(stepPage(12, 5, 1), 'a step from past the end starts at the last page').toBe(0);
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

// ---------- part 2: the page maximum, the per-page budget, the stills rule, the kiosk rotation, the filter ----------

test('settings: numbers and strings clamp, junk falls back to the default', () => {
  expect(settingInt('16', 1, 1, 64)).toBe(16);
  expect(settingInt(200, 1, 1, 64)).toBe(64);
  expect(settingInt('', 9, 1, 64)).toBe(9);
  expect(settingInt('abc', 9, 1, 64)).toBe(9);
  expect(settingInt(undefined, 9, 1, 64)).toBe(9);
  expect(settingInt(-3, 9, 0, 64)).toBe(0);
});

test('page maximum: default 48, snapped down to a step of the wall ladder, 4 to 100', () => {
  expect(wallLayoutMax(undefined)).toBe(100); // CAMWALL-REDESIGN-2630: the default is 100 (was 48)
  expect(wallLayoutMax('48')).toBe(48);
  expect(wallLayoutMax(50)).toBe(48);
  expect(wallLayoutMax(100)).toBe(100);
  expect(wallLayoutMax(500)).toBe(100);
  expect(wallLayoutMax(1)).toBe(4);
  expect(COLUMN_CHOICES.at(-1)).toBe(8);
});

test('per-page choices: "all" only while every camera fits one page; 120 cameras page by up to 48', () => {
  expect(pageChoices(24, 48)).toEqual({ steps: [1, 2, 4, 6, 8, 9, 12, 16, 20], all: true });
  const big = pageChoices(120, 48);
  expect(big.all).toBe(false);
  expect(big.steps.at(-1)).toBe(48);
  expect(big.steps.every((n) => n <= 48)).toBe(true);
  expect(pageChoiceId(COUNT_ALL, 24, 48)).toBe(COUNT_ALL_ID);
  expect(pageChoiceId(COUNT_ALL, 120, 48)).toBe('48');
  expect(pageChoiceId(64, 120, 48)).toBe('48');
  expect(pageChoiceId(16, 120, 48)).toBe('16');
  expect(pageSize(COUNT_ALL, 120, 48)).toBe(48);
  expect(pageSize(COUNT_ALL, 30, 48)).toBe(30);
  expect(pageSize(16, 120, 48)).toBe(16);
  expect(pageSize(COUNT_ALL, 0, 48)).toBe(1);
});

test('live budget per page: the smaller of the channel cap and the page budget; above the stills threshold no live at all', () => {
  // review 08.12: the default page budget is 0 = the channel's cap (a site that raised media.max_live_sessions keeps it)
  expect(pageLiveCap(16, undefined, 48, undefined)).toBe(16);
  expect(pageLiveCap(32, undefined, 48, undefined)).toBe(32);
  expect(pageLiveCap(40, 0, 48, 48)).toBe(40);
  expect(pageLiveCap(40, 'junk', 48, 48)).toBe(40);
  expect(pageLiveCap(32, '16', 48, '48')).toBe(16);
  expect(pageLiveCap(8, 16, 48, 48)).toBe(8); // the remote / installation cap binds
  expect(pageLiveCap(64, 24, 25, 48)).toBe(24);
  expect(pageLiveCap(64, 16, 64, 48)).toBe(0); // a page of 64 tiles: stills only
  expect(pageLiveCap(64, 16, 64, 0)).toBe(16); // 0 = never
  expect(pageLiveCap(64, 16, 48, 48)).toBe(16); // exactly the threshold still plays
});

test('a big page never plays the main profile', () => {
  expect(pageProfile('main', 4)).toBe('main');
  expect(pageProfile('main', MAIN_MAX_TILES)).toBe('main');
  expect(pageProfile('main', MAIN_MAX_TILES + 1)).toBe('sub');
  expect(pageProfile('main', 48)).toBe('sub');
  expect(pageProfile('sub', 1)).toBe('sub');
});

test('kiosk rotation: the address wins (0 included), else the installation setting', () => {
  expect(kioskRotateS(null, undefined)).toBe(0);
  expect(kioskRotateS(null, '20')).toBe(20);
  expect(kioskRotateS('30', '20')).toBe(30);
  expect(kioskRotateS('0', '20')).toBe(0);
  expect(kioskRotateS('', 20)).toBe(20);
  expect(kioskRotateS('99999', 0)).toBe(3600);
  // review 08.12: the installation setting is 0 or at least 15 s (the server refuses 1-14; an old stored value reads as 15)
  expect(KIOSK_ROTATE_MIN_S).toBe(15);
  expect(kioskRotateS(null, 10)).toBe(15);
  expect(kioskRotateS(null, '1')).toBe(15);
  expect(kioskRotateS(null, 15)).toBe(15);
});

test('kiosk rotation is armed only with more than one page (a single page never restarts its streams)', () => {
  expect(rotationArmed(20, 2)).toBe(true);
  expect(rotationArmed(20, 1)).toBe(false);
  expect(rotationArmed(20, 0)).toBe(false);
  expect(rotationArmed(0, 5)).toBe(false);
});

test('a saved view pages by its own cols x rows; a choice made for it in the visit wins', () => {
  expect(viewCount(0, 8, 6)).toBe(48);
  expect(viewCount(0, 3, 2)).toBe(6);
  expect(viewCount(16, 8, 6)).toBe(16);
  expect(viewCount(0, 0, 0)).toBe(COUNT_ALL);
  // 60 cameras of an 8 x 6 view: pages of 48 (2 pages), capped by the page maximum
  expect(pageSize(viewCount(0, 8, 6), 60, 48)).toBe(48);
  expect(pageSize(viewCount(0, 8, 6), 60, 32)).toBe(32);
  expect(pageSize(viewCount(0, 0, 0), 20, 48)).toBe(20);
});

test('name search: debounced - one filter run after a pause in the typing, the clear key at once', () => {
  expect(SEARCH_DEBOUNCE_MS).toBe(300);
  const timers: { f: () => void; ms: number; live: boolean }[] = [];
  const fake = {
    set: (f: () => void, ms: number) => {
      const t = { f, ms, live: true };
      timers.push(t);
      return t;
    },
    clear: (h: unknown) => {
      (h as { live: boolean }).live = false;
    },
  };
  const runs: string[] = [];
  const d = debounced<string>((q) => runs.push(q), SEARCH_DEBOUNCE_MS, fake);
  for (const q of ['מ', 'מצ', 'מצל', 'מצלמה 1']) d.call(q);
  expect(runs).toEqual([]);
  expect(timers.filter((t) => t.live)).toHaveLength(1);
  expect(timers.find((t) => t.live)?.ms).toBe(300);
  const due = timers.find((t) => t.live);
  if (due) due.live = false; // it fires
  due?.f();
  expect(runs).toEqual(['מצלמה 1']);
  d.call('x');
  d.flush('');
  expect(runs, 'the clear key runs at once and drops the pending "x"').toEqual(['מצלמה 1', '']);
  expect(timers.some((t) => t.live)).toBe(false);
  d.call('y');
  d.cancel();
  expect(timers.some((t) => t.live)).toBe(false);
});

test('measure: an absolutely / fixed placed sibling (the full wall bar) takes no room under the grid', () => {
  expect(reserveBelow(800, [])).toBe(0);
  expect(reserveBelow(800, [{ bottom: 840, position: 'static' }, { bottom: 870, position: 'relative' }])).toBe(70);
  expect(reserveBelow(800, [{ bottom: 1040, position: 'absolute' }])).toBe(0);
  expect(reserveBelow(800, [{ bottom: 830, position: 'static' }, { bottom: 1040, position: 'fixed' }])).toBe(30);
  expect(reserveBelow(800, [{ bottom: 790, position: 'static' }])).toBe(0);
});

test('full wall: the X and Escape leave the browser full screen whatever element holds it (the app shell in a shadow root)', () => {
  // the wall inside sw-app's shadow root: document.fullscreenElement is the app, never the wall - the X must still exit
  expect(fullscreenStep('exit', true, false, true)).toEqual({ leaveMode: true, exitBrowser: true });
  expect(fullscreenStep('exit', true, true, true)).toEqual({ leaveMode: true, exitBrowser: true });
  // full screen refused (an iPhone): the mode ends, nothing to exit
  expect(fullscreenStep('exit', true, false, false)).toEqual({ leaveMode: true, exitBrowser: false });
  // the browser left full screen by itself (Escape, the system gesture): the mode follows
  expect(fullscreenStep('change', true, false, false)).toEqual({ leaveMode: true, exitBrowser: false });
  // entering: the wall (or the app around it) is now full screen - the mode stays
  expect(fullscreenStep('change', true, true, true).leaveMode).toBe(false);
  expect(fullscreenStep('change', true, false, true).leaveMode).toBe(false);
  expect(fullscreenStep('change', false, false, false).leaveMode).toBe(false);
});

test('stills refresh spread over a few seconds per camera, one timer per delay slot', () => {
  expect(jitterMs('c1', 4000)).toBe(jitterMs('c1', 4000)); // stable per camera
  for (const id of ids(120)) {
    const d = jitterMs(id, 4000);
    expect(d % 250).toBe(0);
    expect(d).toBeGreaterThanOrEqual(0);
    expect(d).toBeLessThan(4000);
  }
  expect(new Set(ids(120).map((id) => jitterMs(id, 4000))).size).toBeGreaterThan(8); // spread, not one tick
  expect(jitterMs('c1', 0)).toBe(0);
  const timers: { f: () => void; ms: number; live: boolean }[] = [];
  const fake = {
    set: (f: () => void, ms: number) => {
      const t = { f, ms, live: true };
      timers.push(t);
      return t;
    },
    clear: (h: unknown) => {
      (h as { live: boolean }).live = false;
    },
  };
  let renders = 0;
  const b = new StillBusts(() => (renders += 1), 4000, fake);
  expect(b.bust('c1', 7)).toBe(7);
  b.tick(ids(48), 1000);
  const slots = new Set(ids(48).map((id) => jitterMs(id, 4000)));
  expect(timers).toHaveLength(slots.size);
  expect(timers.length).toBeLessThan(48);
  for (const t of timers) t.f();
  expect(renders).toBe(slots.size);
  for (const id of ids(48)) expect(b.bust(id, 7)).toBe(1000 + jitterMs(id, 4000));
  b.tick(ids(4), 2000);
  expect(timers.slice(0, slots.size).every((t) => !t.live)).toBe(true); // a new tick cancels what was pending
  b.cancel();
  expect(timers.every((t) => !t.live)).toBe(true);
});

test('a saved view that could not be read is read again after 2, 4, 8 ... s, at most a minute apart', () => {
  expect([0, 1, 2, 3, 4, 5, 6, 20].map(viewRetryMs)).toEqual([2000, 4000, 8000, 16000, 32000, 60000, 60000, 60000]);
  expect(viewRetryMs(-1)).toBe(2000);
});

test('WebRTC that played in this tab lately: one tile missing its ICE bound does not mark WebRTC unreachable', () => {
  const mem = new Map<string, string>();
  const store = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
  noteWebrtcUnreachable(true, 1000, store); // nothing played yet: noted
  expect(webrtcUnreachable(1000, store)).toBe(true);
  noteWebrtcUnreachable(false, 1000, store);
  noteWebrtcWorked(10_000);
  noteWebrtcUnreachable(true, 10_000 + WEBRTC_WORKED_MS - 1, store); // another tile played WebRTC lately: not noted
  expect(webrtcUnreachable(10_000 + WEBRTC_WORKED_MS - 1, store)).toBe(false);
  noteWebrtcUnreachable(true, 10_000 + WEBRTC_WORKED_MS + 1, store); // long ago: noted
  expect(webrtcUnreachable(10_000 + WEBRTC_WORKED_MS + 1, store)).toBe(true);
});

const fcams = [
  { id: 'a', name: 'לובי כניסה', alias: null, recorder_id: 'r1', recorder_name: 'NVR צפון', floor_ids: ['f1'] },
  { id: 'b', name: 'חניון -1 מערב', alias: 'Parking W', recorder_id: 'r2', recorder_name: 'NVR דרום', floor_ids: ['f2'] },
  { id: 'c', name: 'Lobby East', alias: null, recorder_id: 'r1', recorder_name: null, floor_ids: ['f1', 'f2'] },
  { id: 'd', name: 'גג', alias: null, recorder_id: 'r3', recorder_name: null },
];

test('filter: recorder, area (floor), words - every part must match, the wall order kept', () => {
  expect(filterWallCameras(fcams, NO_FILTER).map((c) => c.id)).toEqual(['a', 'b', 'c', 'd']);
  expect(filterWallCameras(fcams, { ...NO_FILTER, recorder: 'r1' }).map((c) => c.id)).toEqual(['a', 'c']);
  expect(filterWallCameras(fcams, { ...NO_FILTER, area: 'f2' }).map((c) => c.id)).toEqual(['b', 'c']);
  expect(filterWallCameras(fcams, { ...NO_FILTER, query: 'lobby' }).map((c) => c.id)).toEqual(['c']);
  expect(filterWallCameras(fcams, { ...NO_FILTER, query: 'parking' }).map((c) => c.id)).toEqual(['b']);
  expect(filterWallCameras(fcams, { ...NO_FILTER, query: 'צפון' }).map((c) => c.id)).toEqual(['a']);
  expect(filterWallCameras(fcams, { recorder: 'r1', area: 'f2', query: 'east' }).map((c) => c.id)).toEqual(['c']);
  expect(filterWallCameras(fcams, { ...NO_FILTER, query: 'חניון מערב' }).map((c) => c.id)).toEqual(['b']); // words in any order
  expect(filterWallCameras(fcams, { ...NO_FILTER, area: 'nope' })).toEqual([]);
  expect(matchesQuery(fcams[0], '   ')).toBe(true);
  expect(normalizeText('  לוֹבִּי  Main ')).toBe('לובי main');
  expect(filterActive(NO_FILTER)).toBe(false);
  expect(filterActive({ ...NO_FILTER, query: '  ' })).toBe(false);
  expect(filterActive({ ...NO_FILTER, area: 'f1' })).toBe(true);
});

test('filter in the kiosk address: references only, round trip', () => {
  const f = { recorder: 'r2', area: 'f1', query: ' lobby east ' };
  const p = filterParams(f);
  expect(p.toString()).not.toContain('cameras');
  expect(filterFromParams(new URLSearchParams(p.toString()))).toEqual({ recorder: 'r2', area: 'f1', query: 'lobby east' });
  expect(filterParams(NO_FILTER).toString()).toBe('');
});

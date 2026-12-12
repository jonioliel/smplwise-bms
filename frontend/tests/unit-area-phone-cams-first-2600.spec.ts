import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { camerasFirst, firstRowPx, pageOf, pagedCameras, phoneSlotPage, placeBatch, slotPage, slotsPerPage, swipeArms, trimSlots } from '../src/screens/area-cam-pages';
import { DEVICES_PREFS_DEFAULT, devicesPrefsOf } from '../src/screens/devices-style';

// AREA-PHONE-CAMS-FIRST-2600 (owner 09.12): on a phone the area's camera cards come before the lighting card and the other cards, so
// more cameras fit a page; `devices.phone_cameras_first` (default on) switches it; only the GENERATED phone order, never a phone layout
// arranged by hand. Pure logic in node, plus source checks of the wiring (devices-layout.ts / devices-area.ts load Lit decorators):
//   npx playwright test -c playwright.unit.config.ts tests/unit-area-phone-cams-first-2600.spec.ts

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const src = (f: string) => readFileSync(path.join(ROOT, 'frontend/src', f), 'utf8');
const cams = (n: number) => Array.from({ length: n }, (_, i) => `camera:c${i + 1}`);

test('camerasFirst moves the camera cards before the other cards, each group in its own order', () => {
  expect(camerasFirst(['card:lighting', 'camera:c1', 'card:switches', 'camera:c2', 'card:c-x1'])).toEqual(['camera:c1', 'camera:c2', 'card:lighting', 'card:switches', 'card:c-x1']);
  expect(camerasFirst(['card:lighting', 'card:climate'])).toEqual(['card:lighting', 'card:climate']);
  expect(camerasFirst(['camera:c2', 'camera:c1'])).toEqual(['camera:c2', 'camera:c1']);
  expect(camerasFirst([])).toEqual([]);
});

test('a cameras-first phone page: camera pages hold cameras only, the other cards get one page after the last camera page', () => {
  const keys = cams(128);
  // 3 cameras a page: 43 camera pages + the cards page
  const p0 = phoneSlotPage(keys, 3, 0, true);
  expect(p0.cards).toBe(false);
  expect(p0.pages).toBe(44);
  expect(p0.shown.map((s) => s.key)).toEqual(['camera:c1', 'camera:c2', 'camera:c3']);
  expect(p0.shown.map((s) => s.slot)).toEqual(['camera:c1', 'camera:c2', 'camera:c3']);
  expect(p0.away).toEqual(keys.slice(3));
  expect([p0.from, p0.to]).toEqual([1, 3]);
  const last = phoneSlotPage(keys, 3, 42, true);
  expect(last.cards).toBe(false);
  expect(last.shown.map((s) => s.key)).toEqual(['camera:c127', 'camera:c128']);
  const cardsPage = phoneSlotPage(keys, 3, 43, true);
  expect(cardsPage.cards).toBe(true);
  expect(cardsPage.shown).toEqual([]);
  expect(cardsPage.away).toEqual(keys); // every camera holds no place on the cards page
  expect([cardsPage.from, cardsPage.to, cardsPage.page, cardsPage.pages]).toEqual([0, 0, 43, 44]);
  // a page past the end (fewer pages after a resize) is clamped to the last one
  expect(phoneSlotPage(keys, 3, 500, true).page).toBe(43);
  expect(phoneSlotPage(keys, 3, -2, true).page).toBe(0);
});

test('without other cards (or the setting off) the page is the old slot page exactly', () => {
  const keys = cams(40);
  for (const page of [0, 3, 13]) {
    const { cards, ...rest } = phoneSlotPage(keys, 3, page, false);
    expect(cards).toBe(false);
    expect(rest).toEqual(slotPage(keys, 3, page));
  }
});

test('the cameras-first phone fits more than one camera on the 390 x 844 page where the lighting card left room for one', () => {
  // the phone layout: one column of camera cards, each 24 rows (192 px), 26 rows apart (derivePhone keeps the desktop heights)
  const phone = cams(128).map((_k, i) => ({ x: 0, y: i * 26, w: 4, h: 24 }));
  // before: the area's header and the 20-row lighting card sat above the slots - about 250 px were left (AREA-CAMS-PAGING-2600 notes)
  expect(slotsPerPage(phone, 250)).toBe(1);
  // after: the lighting card is on its own page; the header alone leaves the slots well over 400 px
  expect(slotsPerPage(phone, 420)).toBeGreaterThan(1);
});

test('the setting: default on; only "false" turns it off', () => {
  expect(DEVICES_PREFS_DEFAULT.phoneCamsFirst).toBe(true);
  expect(devicesPrefsOf({}).phoneCamsFirst).toBe(true);
  expect(devicesPrefsOf(null).phoneCamsFirst).toBe(true);
  expect(devicesPrefsOf({ 'devices.phone_cameras_first': 'true' }).phoneCamsFirst).toBe(true);
  expect(devicesPrefsOf({ 'devices.phone_cameras_first': 'false' }).phoneCamsFirst).toBe(false);
});

test('wiring: only the generated phone order is re-ordered; a stored phone layout is used as it is', () => {
  const lay = src('screens/devices-layout.ts');
  // the generated order takes the flag, and applies camerasFirst only with it
  expect(lay).toMatch(/function derivePhone\(desktop: Layout, grids: string\[\]\[\], camsFirst = false\): Layout/);
  expect(lay).toMatch(/for \(const k of camsFirst \? camerasFirst\(order\) : order\)/);
  // the viewer: a stored phone layout is returned before anything is derived
  expect(lay).toMatch(/const phone = this\.stored\('phone'\);\s*if \(phone\) return this\.dropStale\(phone\);\s*const desk = this\.stored\('desktop'\);\s*return desk \? derivePhone\(desk, this\.gridKeys\(\), this\.camsFirst\(\)\) : null;/);
  // every derivation of the default (viewer, editor: stored-less and measured grids, "חזור לאוטומטי") follows the setting
  expect(lay.match(/derivePhone\(.*?this\.camsFirst\(\)\)/g)?.length).toBe(4);
  expect(lay.match(/derivePhone\(/g)?.length).toBe(5); // those 4 calls and the definition
  expect(lay).toMatch(/this\.stored\('phone'\) \?\? derivePhone\(desk, keysNow, this\.camsFirst\(\)\)/);
  // the paging split applies only to a viewer of the generated phone layout
  expect(lay).toMatch(/camerasFirstView\(\): boolean \{\s*return !this\.editing && this\.viewVariant\(\) === 'phone' && !this\.stored\('phone'\) && !!this\.stored\('desktop'\) && this\.camsFirst\(\);/);
  // a cached view is rebuilt when the setting changes
  expect(lay).toMatch(/p\.camsFirst === camsFirst\) return;/);
  const area = src('screens/devices-area.ts');
  expect(area).toMatch(/phoneCamerasFirst: \(\) => this\.prefs\.phoneCamsFirst/);
  expect(area).toMatch(/const camsFirst = mode === 'slots' && this\.lay\.camerasFirstView\(\);/);
});

test('the Settings switch: shared sw-toggle, Hebrew label, English text, search keywords', () => {
  const diag = src('screens/system-diagnostics-devices-view.ts'); // SETTINGS-SPLIT-2640: the devices tab's rows
  expect(diag).toMatch(/<sw-toggle data-set-devices-phone-cams-first [^>]*\.checked=\$\{p\.phoneCamsFirst\}/);
  expect(diag).toContain("h.set('devices.phone_cameras_first', toggled(e) ? 'true' : 'false')");
  expect(diag).toContain("'devices.area_design', 'devices.phone_cameras_first'] as const");
  expect(diag).toContain("tr('בטלפון: מצלמות לפני שאר הכרטיסים באזור')");
  const en = src('i18n/lang/en/i18n/msg/system-a.ts');
  expect(en).toContain("'בטלפון: מצלמות לפני שאר הכרטיסים באזור': 'On a phone: cameras before the other cards of an area'");
  const index = src('screens/system-index.ts');
  const row = index.split('\n').find((l) => l.includes("href: `${GEN}?tab=devices`, sub: true")) ?? '';
  expect(row).toMatch(/keywords: '[^']*מצלמות לפני[^']*'/);
  expect(row).toMatch(/keywordsEn: '[^']*cameras first[^']*'/);
});

// ------------------------------------------------------------------------------------------------ REVIEW-2600B findings 1, 2, 3, 7
// (private/planning/review_2600b_fable.md): fixed on this branch, the same files.

/** A fake element of a composed path: its tag and attributes. */
const el = (tagName: string, attrs: string[] = []) => ({ tagName, hasAttribute: (n: string) => attrs.includes(n) });
const BOX = el('DIV', ['data-area-cards']);
const GRID = el('DIV', ['data-lay-grid']);

test('finding 1: a swipe never starts on a control - a slider drag does not turn the page', () => {
  const lightItem = el('DIV', ['data-lay-key']);
  const lightCard = el('SW-CARD');
  // a brightness slider (native range input), a vertical slider, a select, a switch, a [data-control] row: no swipe
  expect(swipeArms([el('INPUT', ['data-control']), el('DIV'), lightCard, lightItem, GRID, BOX, { tagName: undefined }])).toBe(false);
  expect(swipeArms([el('SW-VSLIDER'), el('DIV'), lightCard, lightItem, GRID, BOX])).toBe(false);
  expect(swipeArms([el('SELECT'), lightCard, lightItem, GRID, BOX])).toBe(false);
  expect(swipeArms([el('SPAN'), el('DIV', ['data-control']), lightCard, lightItem, GRID, BOX])).toBe(false);
  expect(swipeArms([el('SW-TOGGLE'), el('SW-CARD', ['data-camera-card']), el('DIV', ['data-lay-key']), GRID, BOX])).toBe(false);
  // the camera picture's "open" button (a tap target, not a drag): the swipe arms there
  expect(swipeArms([el('BUTTON', ['data-camera-hit']), el('DEVICES-CAMERA-CARD'), el('SW-CARD', ['data-camera-card']), el('DIV', ['data-lay-key']), GRID, BOX])).toBe(true);
  // any other place of a non-camera card: no swipe either (its text, its tiles)
  expect(swipeArms([el('SPAN'), el('DIV'), lightCard, lightItem, GRID, BOX])).toBe(false);
  // a camera card's picture, and the grid's empty space: the swipe arms
  expect(swipeArms([el('VIDEO'), el('SW-LIVE-PLAYER'), el('DEVICES-CAMERA-CARD'), el('SW-CARD', ['data-camera-card']), el('DIV', ['data-lay-key']), GRID, BOX])).toBe(true);
  expect(swipeArms([GRID, BOX])).toBe(true);
  expect(swipeArms([BOX])).toBe(true);
  expect(swipeArms([el('DIV', ['data-lay-key']), GRID, BOX])).toBe(true);
  // a camera card outside the box does not count; an empty path never arms
  expect(swipeArms([el('SPAN'), BOX, el('SW-CARD', ['data-camera-card'])])).toBe(false);
  expect(swipeArms([])).toBe(false);
});

test('finding 2: a hidden camera card is neither a slot nor a paged camera - every shown camera appears exactly once', () => {
  const keys = cams(20);
  const hidden = new Set(['camera:c1', 'camera:c8']);
  const list = pagedCameras(keys, (k) => hidden.has(k));
  expect(list).toHaveLength(18);
  for (const per of [1, 3, 5]) {
    for (const withCards of [false, true]) {
      const first = phoneSlotPage(list, per, 0, withCards);
      const seen: string[] = [];
      for (let p = 0; p < first.pages; p++) {
        const pg = phoneSlotPage(list, per, p, withCards);
        for (const s of pg.shown) {
          expect(hidden.has(s.slot), 'a hidden card is never a slot').toBe(false);
          seen.push(s.key);
        }
      }
      expect(seen.sort()).toEqual([...list].sort());
      expect(new Set(seen).size).toBe(list.length);
      expect(first.to - first.from + 1).toBe(Math.min(per, list.length));
    }
  }
  // the range counts only the shown cameras: the last page ends at 18, not 20
  expect(phoneSlotPage(list, 3, 99, false).to).toBe(18);
});

test('finding 3: the trim takes only what the slots can give up, never under one full row; the first camera stays in view', () => {
  const phone = cams(128).map((_k, i) => ({ x: 0, y: i * 26, w: 4, h: 24 }));
  const desk = Array.from({ length: 40 }, (_k, i) => ({ x: (i % 4) * 3, y: Math.floor(i / 4) * 26, w: 3, h: 24 }));
  expect(firstRowPx(phone)).toBe(192);
  expect(firstRowPx(desk)).toBe(192);
  expect(firstRowPx([])).toBe(0);
  // no overflow: unchanged
  expect(trimSlots(600, 0, 600, 192)).toBe(600);
  // a small overflow: the drawn slots less the overflow
  expect(trimSlots(600, 100, 600, 192)).toBe(492);
  // an overflow taller than the slots (cards that are taller than the window by themselves): one full row, never less
  expect(trimSlots(600, 5000, 600, 192)).toBe(192);
  expect(slotsPerPage(desk, trimSlots(800, 5000, 800, 192))).toBe(4); // one row of four on a wide grid (was: one camera)
  // already one row: nothing more to take
  expect(trimSlots(192, 300, 192, 192)).toBe(192);
  // the budget above what is drawn: the trim starts from the drawn height
  expect(trimSlots(900, 50, 600, 192)).toBe(542);
  // a new page size keeps the first camera of the page: camera 13 (index 12) seen with 3 a page -> page 4 of 2 a page shows it
  expect(pageOf(12, 3)).toBe(4);
  expect(pageOf(12, 2)).toBe(6);
  expect(phoneSlotPage(cams(40), 2, pageOf(12, 2), false).shown[0].key).toBe('camera:c13');
  expect(pageOf(-5, 3)).toBe(0);
});

test('finding 7: a batch that would pass MAX_ROW under a very low card goes to the first free band from the top', () => {
  const items = { 'card:lighting': { x: 0, y: 0, w: 12, h: 20 }, 'card:low': { x: 0, y: 8990, w: 3, h: 30 } };
  const places = placeBatch(items, 12, 8);
  expect(Math.max(...places.map((b) => b.y))).toBeLessThanOrEqual(9000);
  expect(places[0].y).toBe(22); // right under the lighting card
  // no overlap with the cards there are
  const all = [...Object.values(items), ...places];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i];
    const b = all[j];
    expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h, `overlap ${JSON.stringify([a, b])}`).toBe(false);
  }
  // a card in the middle: the band goes past it when it does not fit above it
  const mid = { a: { x: 0, y: 0, w: 12, h: 20 }, b: { x: 0, y: 40, w: 12, h: 20 }, low: { x: 0, y: 8995, w: 12, h: 4 } };
  expect(placeBatch(mid, 12, 4)[0].y).toBe(62);
  // the usual case is unchanged: under everything
  expect(placeBatch({ a: { x: 0, y: 0, w: 12, h: 20 } }, 12, 4)[0].y).toBe(22);
});

test('review fixes wired: the swipe guard, the hidden filter, the trim stop and no trim when the page may scroll', () => {
  const area = src('screens/devices-area.ts');
  expect(area).toMatch(/if \(!swipeArms\(e\.composedPath\(\) as unknown as PathNode\[\]\)\)/);
  expect(area).toMatch(/const camList = shownCams \? pagedCameras\(cameraKeys, \(k\) => !shownCams\.has\(k\)\) : cameraKeys;/);
  expect(area).toMatch(/renderCamRange\(camList\.length\)/);
  // REVIEW-2600C M1: the trim's stop and last scroll height live in CamTrim (area-cam-pages.ts; unit-review-2600c-fixes.spec.ts)
  expect(area).toMatch(/!this\.lists\.paged \|\| this\.camTrim\.stop\) return;/);
  expect(area).toMatch(/this\.camTrim\.step\(sc\.scrollHeight, sc\.clientHeight, this\.camSlotsPx, this\.camRowPx\)/);
  expect(area).not.toMatch(/this\.camAvail - over - 8/);
});

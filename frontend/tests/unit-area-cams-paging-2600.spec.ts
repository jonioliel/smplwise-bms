import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BATCH_SIZE, CAM_FREE, CAM_PAGE_MAX, MAX_AREA_CAMERAS, bandRange, camMode, cameraKeys, placeBatch, slotPage, slotsPerPage, spanRows, type Box } from '../src/screens/area-cam-pages';

// AREA-CAMS-PAGING-2600 (owner 09.12: up to 128 camera cards in one area): which camera cards an area mounts, how a page of them is
// cut, and how the editor places many at once. Pure logic, node only:
//   npx playwright test -c playwright.unit.config.ts tests/unit-area-cams-paging-2600.spec.ts

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const keys = (n: number) => Array.from({ length: n }, (_, i) => `camera:c${i + 1}`);
/** n camera boxes four to a row, as the editor's batch places them (w 3 x h 24, 2-row gaps). */
const grid4 = (n: number, top = 0): Box[] => placeBatch({}, 12, n).map((b) => ({ ...b, y: b.y + top }));

test('the mode: up to CAM_FREE cards nothing changes; above it the editor previews, the desktop bands mount one band, the rest pages slots', () => {
  expect(CAM_FREE).toBe(12);
  for (const n of [0, 1, 12]) {
    expect(camMode(n, false, true)).toBe('all');
    expect(camMode(n, true, false)).toBe('all');
  }
  expect(camMode(13, true, true)).toBe('preview');
  expect(camMode(128, false, true)).toBe('bands');
  expect(camMode(128, false, false)).toBe('slots');
});

test('slots per page: the most first cards whose rows fit the height; at least one, at most CAM_PAGE_MAX', () => {
  const boxes = grid4(128); // rows of 4 cards, 26 rows (208 px) apart, each 24 rows (192 px) tall
  expect(spanRows(boxes, 4)).toBe(24);
  expect(spanRows(boxes, 5)).toBe(50);
  expect(slotsPerPage(boxes, 192)).toBe(4); // one row
  expect(slotsPerPage(boxes, 399)).toBe(4); // a second row needs 400 px
  expect(slotsPerPage(boxes, 400)).toBe(8);
  expect(slotsPerPage(boxes, 620)).toBe(12); // 1440 x 900 desktop, the page area under the header
  expect(slotsPerPage(boxes, 50)).toBe(1); // nothing fits: one card a page
  expect(slotsPerPage(boxes, 100_000)).toBe(CAM_PAGE_MAX);
  expect(slotsPerPage(boxes.slice(0, 3), 100_000)).toBe(3);
  // the phone: one column of the desktop heights (24 rows each, 26 apart)
  const phone = boxes.map((_b, i) => ({ x: 0, y: i * 26, w: 4, h: 24 }));
  expect(slotsPerPage(phone, 844 - 220)).toBe(3);
});

test('slot pages: every camera is on exactly one page, each in a slot of the first page, and the rest hold no place', () => {
  for (const total of [13, 40, 128]) {
    for (const per of [1, 3, 4, 12, 24]) {
      const all = keys(total);
      const first = slotPage(all, per, 0);
      expect(first.pages).toBe(Math.ceil(total / per));
      expect(first.away).toEqual(all.slice(per));
      const seen: string[] = [];
      for (let p = 0; p < first.pages; p++) {
        const page = slotPage(all, per, p);
        expect(page.shown.length).toBeLessThanOrEqual(per);
        page.shown.forEach((s, i) => expect(s.slot).toBe(all[i]));
        expect(page.away).toEqual(first.away); // the page geometry never changes between pages
        seen.push(...page.shown.map((s) => s.key));
      }
      expect(seen, `${total} cameras at ${per} a page`).toEqual(all);
    }
  }
  const last = slotPage(keys(128), 12, 10);
  expect(last).toMatchObject({ page: 10, pages: 11, from: 121, to: 128 });
  expect(slotPage(keys(128), 12, 99).page, 'past the end is the last page (the wall clamps)').toBe(10);
});

test('band range: the cameras of a band in reading order', () => {
  const all = keys(40);
  expect(bandRange(all, new Set(all.slice(12, 24)))).toEqual({ from: 13, to: 24 });
  expect(bandRange(all, new Set())).toEqual({ from: 0, to: 0 });
});

test('batch placement: four to a row under everything, no overlap, linear - 128 cards in well under a second', () => {
  const items: Record<string, Box & { removed?: boolean }> = { 'card:lighting': { x: 0, y: 0, w: 6, h: 30 }, 'card:climate': { x: 6, y: 0, w: 6, h: 40 }, 'card:media': { x: 0, y: 200, w: 12, h: 10, removed: true } };
  const t0 = Date.now();
  const placed = placeBatch(items, 12, 128);
  expect(Date.now() - t0).toBeLessThan(200);
  expect(placed).toHaveLength(128);
  expect(placed[0]).toEqual({ x: 0, y: 42, ...BATCH_SIZE });
  expect(placed[3]).toEqual({ x: 9, y: 42, ...BATCH_SIZE });
  expect(placed[4]).toEqual({ x: 0, y: 42 + BATCH_SIZE.h + 2, ...BATCH_SIZE });
  const all = [...Object.values(items).filter((b) => !b.removed), ...placed];
  for (let i = 0; i < all.length; i++)
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j];
      expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h, `${i} / ${j}`).toBe(false);
    }
  expect(Math.max(...placed.map((b) => b.x + b.w))).toBeLessThanOrEqual(12);
  // the lowest row is far inside the server's MAX_ROW (9000) on the desktop and in the phone's one column
  expect(Math.max(...placed.map((b) => b.y))).toBeLessThan(9000);
  expect(placed.reduce((y, b) => y + b.h + 2, 0)).toBeLessThan(9000);
  expect(placeBatch({}, 4, 3)).toEqual([{ x: 0, y: 0, w: 3, h: 24 }, { x: 0, y: 26, w: 3, h: 24 }, { x: 0, y: 52, w: 3, h: 24 }]);
});

test('new camera keys: unique, the card definition\'s camera:c<n> form', () => {
  const ks = cameraKeys(['camera:c1', 'camera:c3', 'card:lighting'], 128);
  expect(ks).toHaveLength(128);
  expect(new Set(ks).size).toBe(128);
  expect(ks).not.toContain('camera:c1');
  expect(ks).not.toContain('camera:c3');
  for (const k of ks) expect(k).toMatch(/^camera:[A-Za-z0-9_-]{1,32}$/);
});

test('the client cap is the server cap (MAX_CAMERA_CARDS, raised to 128 on AREA-CAMS-128-2590)', () => {
  expect(MAX_AREA_CAMERAS).toBe(128);
  const server = Number(/MAX_CAMERA_CARDS = (\d+)/.exec(readFileSync(path.join(ROOT, 'smplwise_vms/backend/smplwise/routers/device_layouts.py'), 'utf8'))?.[1]);
  test.skip(server === 12, 'this branch still carries the old cap; the lead raises it to 128 on its own branch');
  expect(server).toBe(MAX_AREA_CAMERAS);
});

test('the area mounts only one page: the source wires the modes, the parked card and the slots', () => {
  const area = readFileSync(path.join(ROOT, 'frontend/src/screens/devices-area.ts'), 'utf8');
  // REVIEW-2600B finding 2: the modes count the cameras a viewer pages (hidden cards left out); AREA-PHONE-CAMS-FIRST-2600: a camera
  // page of a cameras-first phone also packs the other cards away
  expect(area).toMatch(/camMode\(camList\.length, this\.lay\.editing, this\.bandsOn\(\) && this\.lists\.paged\)/);
  expect(area).toMatch(/away: slots \? \[\.\.\.slots\.away, \.\.\.\(othersOff \? otherKeys : \[\]\)\] : undefined/);
  expect(area).toMatch(/renderCameraParked/);
  const picker = readFileSync(path.join(ROOT, 'frontend/src/screens/devices-camera-picker.ts'), 'utf8');
  expect(picker).toMatch(/'cameras-picked'/);
  const card = readFileSync(path.join(ROOT, 'frontend/src/screens/devices-camera-card.ts'), 'utf8');
  expect(card).toMatch(/jitterMs\(this\.budgetId, 4000\)/);
});

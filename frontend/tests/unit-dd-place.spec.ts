import { test, expect } from '@playwright/test';
import { DD_PLACES, DD_PLACE_DEFAULT, asDdPlace, ddPlaceOf, installationDdPlace, setInstallationTabsMode } from '../src/shell/tabs-mode';
import { placeStrings } from '../src/screens/tabs-place-strings';
import { DD_GAP, DD_UNDER_GAP, afterTitle, type AfterTitleIn } from '../src/shell/dd-place-fit';

// 2026-10-17: the header dropdown placement dial (`ui.dd_place`: 1 own row | 2 far end | 3 after the title | 4 start edge; default 3 since
// HEADER-ORDER-2620, owner 10.12 - it was 1) as plain data, and placement 3's choice of row (afterTitle). No browser page; runs in every project. Backend twin: smplwise_vms/backend/smplwise/services/dd_style.py.

test.describe('header dropdown placement (pure)', () => {
  test('the closed list and the default match the backend twin (HEADER-ORDER-2620: 3, right after the title)', () => {
    expect(DD_PLACES).toEqual(['1', '2', '3', '4']);
    expect(DD_PLACE_DEFAULT).toBe('3');
  });

  test('asDdPlace accepts exactly the four strings', () => {
    for (const p of DD_PLACES) expect(asDdPlace(p)).toBe(p);
    for (const bad of ['', '0', '5', ' 4', 'auto', 4, null, undefined, {}]) expect(asDdPlace(bad)).toBeNull();
  });

  test('the installation value is read from the settings - a stored value is kept as it is; unreadable or missing falls back to 3', () => {
    setInstallationTabsMode({ 'ui.dd_place': '2' });
    expect(installationDdPlace()).toBe('2');
    expect(ddPlaceOf()).toBe('2');
    setInstallationTabsMode({ 'ui.dd_place': '1' });
    expect(ddPlaceOf()).toBe('1');
    setInstallationTabsMode({ 'ui.dd_place': 'nonsense' });
    expect(installationDdPlace()).toBe('3');
    setInstallationTabsMode(null);
    expect(ddPlaceOf()).toBe('3');
  });

  test('both languages label all four placements', () => {
    const he = placeStrings();
    for (const p of DD_PLACES) expect(he.places[p].length).toBeGreaterThan(0);
  });
});

// HEADER-ORDER-2620 (owner 10.12): placement 3 puts the chips DIRECTLY after the title; when the title's row has no room there, on the row
// under the title at its start edge (a page that can open it: sw-page); else nothing (the own row). Never further along the title row.
test.describe('placement 3: right after the title, else under it (afterTitle, pure)', () => {
  // RTL, a 1440 px row from x 0 to 1360 (its start edge is the right one); the title's glyphs at x 1000..1300, y 20..50
  const base: AfterTitleIn = {
    rtl: true, rowStart: 1360, title: { left: 1000, right: 1300, top: 20, bottom: 50 }, obstacles: [], corner: { left: 20, right: 260, top: 10, bottom: 50 },
    span: 200, chipH: 38, naturalTop: 16, vw: 1440, block: { start: 1300, bottom: 70 }, stickUnder: false,
  };
  test('a free row: the chips start a gap after the title (RTL: left of it)', () => {
    expect(afterTitle(base)).toEqual({ row: 'title', at: 1360 - 1000 + DD_GAP, drop: 0 });
  });
  test('LTR mirrors it', () => {
    const r = afterTitle({ ...base, rtl: false, rowStart: 80, title: { left: 140, right: 440, top: 20, bottom: 50 }, corner: { left: 1180, right: 1420, top: 10, bottom: 50 }, block: { start: 140, bottom: 70 } });
    expect(r).toEqual({ row: 'title', at: 440 - 80 + DD_GAP, drop: 0 });
  });
  test('an icon key attached to the title (the camera switcher) is part of it; the chips follow it', () => {
    const chevron = { left: 960, right: 990, top: 22, bottom: 48 };
    expect(afterTitle({ ...base, obstacles: [chevron] })).toEqual({ row: 'title', at: 1360 - 960 + DD_GAP, drop: 0 });
  });
  test('a wide control right after the title: the row under the title, at the title block start - never past the control', () => {
    const actions = { left: 700, right: 980, top: 18, bottom: 52 };
    const r = afterTitle({ ...base, obstacles: [actions] });
    expect(r).toEqual({ row: 'under', at: 1360 - 1300, drop: 70 + DD_UNDER_GAP - 16, room: 38 + DD_UNDER_GAP });
  });
  test('a long title that leaves no room before the floating corner: under it', () => {
    expect(afterTitle({ ...base, title: { left: 300, right: 1300, top: 20, bottom: 50 } }).row).toBe('under');
  });
  test('off the viewport counts as no room', () => {
    expect(afterTitle({ ...base, corner: null, title: { left: 150, right: 1300, top: 20, bottom: 50 } }).row).toBe('under');
  });
  test('a page that cannot open the row under its title: nothing (the caller falls back to the own row)', () => {
    expect(afterTitle({ ...base, block: null, obstacles: [{ left: 700, right: 980, top: 18, bottom: 52 }] })).toEqual({ row: 'none' });
  });
  test('once the route chose the row under the title it keeps it (the room it opens moves the actions; no flip back)', () => {
    expect(afterTitle({ ...base, stickUnder: true }).row).toBe('under');
  });
  test('a title drawn under a row of the screen\'s own segments: the chips come down to its line, centred on it', () => {
    const low = { ...base, title: { left: 1000, right: 1300, top: 90, bottom: 120 }, block: { start: 1300, bottom: 130 } };
    expect(afterTitle(low)).toEqual({ row: 'title', at: 1360 - 1000 + DD_GAP, drop: Math.round((90 + 120 - 38) / 2 - 16) });
    // a segment row above the title is not in the way of the title's line
    expect(afterTitle({ ...low, obstacles: [{ left: 600, right: 1300, top: 20, bottom: 60 }] }).row).toBe('title');
  });
  test('a control below the title row does not block the title row', () => {
    expect(afterTitle({ ...base, obstacles: [{ left: 700, right: 980, top: 70, bottom: 100 }] }).row).toBe('title');
  });
});

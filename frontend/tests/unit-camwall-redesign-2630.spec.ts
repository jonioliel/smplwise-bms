import { test, expect } from '@playwright/test';
import { COUNT_ALL } from '../src/screens/wall-count';
import { pageLiveCap, pageSlice, stepPage, wallLayoutMax } from '../src/screens/wall-paging';
import {
  DENSITY_STEPS,
  FOCUS_PHONE,
  FOCUS_STEPS,
  WALL_PAGE_LIMIT,
  defaultDensity,
  defaultFocus,
  densityKeyId,
  densityKeys,
  densityPageSize,
  eventMarkMinutes,
  flagSetting,
  floorBands,
  floorGroups,
  floorPages,
  floorsPerOf,
  floorsPerPage,
  focusKey,
  focusShape,
  freshMarks,
  listRowsFit,
  parseDensity,
  pickFocus,
  treeUseful,
  wallArrivalForm,
  wallMaxOf,
  wallModeOf,
  wallTreeRows,
  wallViewOf,
} from '../src/screens/wall-layout';
import { neighbours, parseOrigin } from '../src/screens/wall-context';

// CAMWALL-REDESIGN-2630 (owner approved the round-2 mockup on 10.12; private/planning/camwall_redesign_r2_2026-12-10/DECISIONS.md). Node only.
//   npx playwright test -c playwright.unit.config.ts tests/unit-camwall-redesign-2630.spec.ts

test.describe('the density keys (owner decisions 5, 6)', () => {
  test('12 / 20 / 30 / 42 under the total, then "all" while the wall fits one page of up to 100', () => {
    expect(DENSITY_STEPS).toEqual([12, 20, 30, 42]);
    expect(WALL_PAGE_LIMIT).toBe(100);
    expect(densityKeys(63, 100).map((k) => k.id)).toEqual(['12', '20', '30', '42', 'all']);
    expect(densityKeys(63, 100).at(-1)).toEqual({ id: 'all', n: 63, all: true });
    expect(densityKeys(100, 100).at(-1)).toEqual({ id: 'all', n: 100, all: true });
    expect(densityKeys(20, 100).map((k) => k.id)).toEqual(['12', 'all']); // 20 itself is "all"
    expect(densityKeys(8, 100).map((k) => k.id)).toEqual(['all']); // one key: the toolbar hides the control
    expect(densityKeys(0, 100)).toEqual([]);
  });

  test('more cameras than the page maximum: the maximum is the last key and the wall pages by it', () => {
    expect(densityKeys(120, 100).map((k) => k.id)).toEqual(['12', '20', '30', '42', '100']);
    expect(densityKeys(250, 48).map((k) => k.id)).toEqual(['12', '20', '30', '42', '48']);
    expect(densityKeys(250, 42).map((k) => k.id)).toEqual(['12', '20', '30', '42']); // the maximum is a key already
    expect(densityKeys(250, 30).map((k) => k.id)).toEqual(['12', '20', '30']);
    expect(densityPageSize(COUNT_ALL, 120, 100)).toBe(100);
    expect(pageSlice(Array.from({ length: 120 }, (_, i) => i), 100, 1).items).toHaveLength(20);
  });

  test('the default by the screen: 42 on a large screen, 30 on a laptop or tablet, 12 on a phone', () => {
    expect(defaultDensity(1920, false)).toBe(42);
    expect(defaultDensity(1600, false)).toBe(42);
    expect(defaultDensity(1599, false)).toBe(30);
    expect(defaultDensity(1440, false)).toBe(30);
    expect(defaultDensity(1024, false)).toBe(30);
    expect(defaultDensity(390, true)).toBe(12);
  });

  test('a stored count: "all", or 1-100; an older 16 / 48 marks the next key up, nothing is rewritten', () => {
    expect(parseDensity('all')).toBe(COUNT_ALL);
    expect(parseDensity('42')).toBe(42);
    expect(parseDensity(16)).toBe(16);
    expect(parseDensity('0')).toBe(0);
    expect(parseDensity('101')).toBe(0);
    expect(parseDensity('7.5')).toBe(0);
    expect(parseDensity('')).toBe(0);
    expect(parseDensity(null)).toBe(0);
    expect(densityKeyId(16, 63, 100)).toBe('20');
    expect(densityKeyId(48, 63, 100)).toBe('all');
    expect(densityKeyId(48, 120, 100)).toBe('100');
    expect(densityKeyId(42, 63, 100)).toBe('42');
    expect(densityKeyId(COUNT_ALL, 63, 100)).toBe('all');
    expect(densityKeyId(4, 63, 100)).toBe('12');
    expect(densityPageSize(16, 63, 100)).toBe(20);
    expect(densityPageSize(42, 63, 100)).toBe(42);
    expect(densityPageSize(COUNT_ALL, 63, 100)).toBe(63);
  });

  test('the page maximum is any number 4-100 (100 by default); the old ladder reading is unchanged for the kiosk', () => {
    expect(wallMaxOf(undefined)).toBe(100);
    expect(wallMaxOf('42')).toBe(42);
    expect(wallMaxOf(3)).toBe(4);
    expect(wallMaxOf(500)).toBe(100);
    expect(wallMaxOf('junk')).toBe(100);
    expect(wallLayoutMax(undefined)).toBe(100);
  });

  test('owner decision 6: a page of 100 plays live within the quota and shows stills beyond it (never "stills only" by default)', () => {
    expect(pageLiveCap(16, undefined, 100, undefined)).toBe(16);
    expect(pageLiveCap(16, undefined, 42, undefined)).toBe(16);
    expect(pageLiveCap(16, 8, 42, undefined)).toBe(8);
    expect(pageLiveCap(16, undefined, 80, 64)).toBe(0); // a stored threshold is still honoured
  });
});

test.describe('the pager', () => {
  test('wraps both ways and clamps a page past the end', () => {
    expect(stepPage(0, 3, -1)).toBe(2);
    expect(stepPage(2, 3, 1)).toBe(0);
    expect(stepPage(0, 1, 1)).toBe(0);
    const p = pageSlice(Array.from({ length: 63 }, (_, i) => i), 42, 5);
    expect(p.pages).toBe(2);
    expect(p.page).toBeLessThan(2);
    expect(pageSlice(Array.from({ length: 63 }, (_, i) => i), 42, 1).items).toHaveLength(21);
  });
});

test.describe('the modes (owner decision 3)', () => {
  test('grid is the default; focus and floors by name only', () => {
    expect(wallModeOf(undefined)).toBe('grid');
    expect(wallModeOf('focus')).toBe('focus');
    expect(wallModeOf('floors')).toBe('floors');
    expect(wallModeOf('Focus')).toBe('grid');
    expect(wallViewOf('list')).toBe('list');
    expect(wallViewOf('x')).toBe('tiles');
    expect(flagSetting('false', true)).toBe(false);
    expect(flagSetting(true, false)).toBe(true);
    expect(flagSetting('maybe', true)).toBe(true);
  });

  test('the focus page: 1+7 / 1+18 / 1+28 / 1+46, every shape holds exactly its small tiles', () => {
    expect(FOCUS_STEPS).toEqual([7, 18, 28, 46]);
    for (const n of FOCUS_STEPS) {
      const s = focusShape(n, false);
      expect(s.cols * s.rows - s.fc * s.fr, `1+${n}`).toBe(n);
      expect(s.fc).toBeLessThanOrEqual(s.cols);
      expect(s.fr).toBeLessThanOrEqual(s.rows);
    }
    const phone = focusShape(FOCUS_PHONE, true);
    expect(phone.cols * phone.rows - phone.fc * phone.fr).toBe(FOCUS_PHONE);
    expect(focusKey(30)).toBe(28);
    expect(focusKey(12)).toBe(7);
    expect(focusKey(100)).toBe(46);
    expect(defaultFocus(1920, false)).toBe(28);
    expect(defaultFocus(1440, false)).toBe(18);
    expect(defaultFocus(390, true)).toBe(FOCUS_PHONE);
  });

  test('the camera in focus: the chosen one, else the latest event, else the first online, else the first', () => {
    const cams = [{ id: 'a', status: 'offline' }, { id: 'b', status: 'online' }, { id: 'c', status: 'online' }];
    expect(pickFocus(cams, 'c')?.id).toBe('c');
    expect(pickFocus(cams, 'gone', 'c')?.id).toBe('c');
    expect(pickFocus(cams, '')?.id).toBe('b');
    expect(pickFocus([{ id: 'x', status: 'offline' }], '')?.id).toBe('x');
    expect(pickFocus([], '')).toBeNull();
  });

  test('the floors mode: groups by floor in the floors order, the rest last; pages by floors a page and never over 100 tiles', () => {
    const floors = [{ id: 'f1', name: 'קומה 1' }, { id: 'f2', name: 'קומה 2' }, { id: 'f3', name: 'קומה 3' }];
    const cams = [
      ...Array.from({ length: 5 }, (_, i) => ({ id: `a${i}`, floor_ids: ['f2'] })),
      ...Array.from({ length: 3 }, (_, i) => ({ id: `b${i}`, floor_ids: ['f1'] })),
      { id: 'x', floor_ids: [] },
    ];
    const groups = floorGroups(cams, floors, 'בלי קומה');
    expect(groups.map((g) => [g.id, g.cams.length])).toEqual([['f1', 3], ['f2', 5], ['-', 1]]);
    expect(floorPages(groups, 1).map((p) => p.map((g) => g.id))).toEqual([['f1'], ['f2'], ['-']]);
    expect(floorPages(groups, 2).map((p) => p.map((g) => g.id))).toEqual([['f1', 'f2'], ['-']]);
    expect(floorPages(groups, 0).map((p) => p.map((g) => g.id))).toEqual([['f1', 'f2', '-']]);
    const big = [{ id: 'g', name: 'G', cams: Array.from({ length: 150 }, (_, i) => i) }, { id: 'h', name: 'H', cams: [1, 2] }];
    const pages = floorPages(big, 0, 100);
    expect(pages.map((p) => p.map((g) => `${g.name}:${g.cams.length}`))).toEqual([['G (1/2):100'], ['G (2/2):50', 'H:2']]);
    expect(floorsPerOf('', 1920, false)).toBe('all');
    expect(floorsPerOf('', 1440, false)).toBe('two');
    expect(floorsPerOf('all', 390, true)).toBe('one');
    expect(floorsPerPage('all', 7)).toBe(7);
    expect(floorsPerPage('two', 7)).toBe(2);
  });

  test('the floor bands share one column count; tiles stay close to 16:9 and every band has its rows', () => {
    const b = floorBands([12, 7, 20], 1500, 800, { gap: 8, bandGap: 8, bandPad: 16, headW: 120 });
    expect(b.rows).toHaveLength(3);
    b.rows.forEach((r, i) => expect(r * b.cols).toBeGreaterThanOrEqual([12, 7, 20][i]));
    const totalRows = b.rows.reduce((a, r) => a + r, 0);
    const th = (800 - 2 * 8 - 3 * 16 - (totalRows - 3) * 8) / totalRows;
    const tw = (1500 - 120 - (b.cols - 1) * 8) / b.cols;
    expect(tw / th).toBeGreaterThan(1.2);
    expect(tw / th).toBeLessThan(2.6);
    expect(floorBands([], 100, 100, { gap: 8, bandGap: 8, bandPad: 16, headW: 0 })).toEqual({ cols: 1, rows: [] });
    expect(floorBands([9], 360, 600, { gap: 8, bandGap: 8, bandPad: 16, headW: 0, headH: 26, minCols: 2, maxCols: 2 }).cols).toBe(2);
  });
});

test.describe('the area tree (owner decision 4) and the list', () => {
  test('"all" then each floor with cameras, its count and its state dot', () => {
    const rows = wallTreeRows(
      [
        { status: 'online', recorder_id: 'r1', floor_ids: ['f1'] },
        { status: 'offline', recorder_id: 'r1', floor_ids: ['f1'] },
        { status: 'online', recorder_id: 'r2', floor_ids: ['f2'] },
        { status: 'online', recorder_id: 'r2', floor_ids: [] },
      ],
      [{ id: 'f1', name: 'קומה 1' }, { id: 'f2', name: 'קומה 2' }, { id: 'f3', name: 'ריקה' }],
      'כל הבניין',
    );
    expect(rows.map((r) => [r.id, r.count, r.dot])).toEqual([['all', 4, null], ['f1', 2, 'mixed'], ['f2', 1, 'live']]);
    expect(treeUseful(1, 1)).toBe(false);
    expect(treeUseful(2, 1)).toBe(true);
    expect(treeUseful(0, 2)).toBe(true);
    expect(listRowsFit(600, 53, 44)).toBe(10);
    expect(listRowsFit(100, 53, 44)).toBe(1); // LIST-FIT-REST-2830: was 3, and the rows without room were cut
  });
});

test.describe('event marks (owner decision 8) and the arrival badge (decision 11)', () => {
  test('the latest fresh event per camera within the minutes; a disconnection, a future or a stale event marks nothing', () => {
    const now = Date.parse('2026-12-10T14:00:00Z');
    const at = (minAgo: number) => new Date(now - minAgo * 60_000).toISOString();
    const marks = freshMarks(
      [
        { camera_id: 'a', occurred_at: at(3), type: 'motion' },
        { camera_id: 'a', occurred_at: at(1), type: 'person' },
        { camera_id: 'b', occurred_at: at(20), type: 'line' },
        { camera_id: 'c', occurred_at: at(2), type: 'offline' },
        { camera_id: null, occurred_at: at(1), type: 'motion' },
        { camera_id: 'd', occurred_at: new Date(now + 10 * 60_000).toISOString(), type: 'motion' },
      ],
      now,
      15,
    );
    expect([...marks.keys()]).toEqual(['a']);
    expect(marks.get('a')?.type).toBe('person');
    expect(freshMarks([{ camera_id: 'a', occurred_at: at(1), type: 'motion' }], now, 0).size).toBe(0);
    expect(eventMarkMinutes(undefined)).toBe(15);
    expect(eventMarkMinutes('0')).toBe(0);
    expect(eventMarkMinutes(30)).toBe(30);
    expect(eventMarkMinutes(999)).toBe(120);
    expect(wallArrivalForm(undefined)).toBe('issue');
    expect(wallArrivalForm('always')).toBe('short');
  });
});

test.describe('the camera screen origin (owner decisions 14, 18)', () => {
  test('previous / next in the wall order, wrapping; a camera outside the order has none', () => {
    expect(neighbours(['a', 'b', 'c'], 'a')).toEqual({ prev: 'c', next: 'b', index: 1, total: 3 });
    expect(neighbours(['a', 'b', 'c'], 'c')).toEqual({ prev: 'b', next: 'a', index: 3, total: 3 });
    expect(neighbours(['a'], 'a')).toEqual({ prev: '', next: '', index: 1, total: 1 });
    expect(neighbours(['a', 'b'], 'x')).toBeNull();
  });

  test('a stored origin is read field by field; malformed, foreign or stale ones are none', () => {
    const now = 1_000_000_000_000;
    const ok = JSON.stringify({ href: '#/live/wall?view=v1', page: 2, ids: ['a', 'b', 3], label: 'קיר', at: now - 1000 });
    expect(parseOrigin(ok, now)).toEqual({ href: '#/live/wall?view=v1', page: 2, ids: ['a', 'b'], label: 'קיר', at: now - 1000 });
    expect(parseOrigin(null, now)).toBeNull();
    expect(parseOrigin('{', now)).toBeNull();
    expect(parseOrigin(JSON.stringify({ href: 'https://evil.example/', ids: [], at: now }), now)).toBeNull();
    expect(parseOrigin(JSON.stringify({ href: '#/live/wall', ids: [], at: now - 13 * 3_600_000 }), now)).toBeNull();
    expect(parseOrigin(JSON.stringify({ href: '#/live/wall', ids: [], page: -1, at: now }), now)?.page).toBe(0);
  });
});

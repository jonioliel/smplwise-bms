import { expect, test } from '@playwright/test';
import { groupRooms, type SubAreaRef } from '../src/api/sub-areas';
import type { Meter } from '../src/api/electricity-meters';
import { withSubAreas, type RoomRow } from '../src/components/sub-area-rows';
import { inArea } from '../src/electricity/totals-mock';
import { inPlace, placeTree, type Placed } from '../src/insights/model';
import { filterWallCameras, NO_FILTER, resolveArea, areaStillListed, subKey } from '../src/screens/wall-filter';
import { wallTreeRows } from '../src/screens/wall-layout';
import { derivePlaces, inPlaceFilter, placeRows, type PlaceRow } from '../src/screens/wiskey-stations-logic';

// FLOOR-SUBAREAS-2850: the rows of the places trees, without a page. The screens themselves: unit-floor-sub-areas-filters-2850 and -screens-2850.
//   npx playwright test -c playwright.unit.config.ts tests/unit-floor-sub-areas-trees-2850.spec.ts
const NORTH: SubAreaRef = { sub_area_id: 'n', name: 'אגף 2' };
const SOUTH: SubAreaRef = { sub_area_id: 's', name: 'אגף 10' };
const room = (n: string, sub?: SubAreaRef, count = 1): RoomRow => ({ row: { id: n, kind: 'area', name: `חדר ${n}`, depth: 1, count, dot: null }, sub });
const said = (rows: readonly PlaceRow[]) => rows.map((r) => `${'-'.repeat(r.depth)}${r.kind}:${r.name}:${r.count}`);

test('rooms by sub-area: the numbers in the names set the order, and the rooms in none are last', () => {
  const rows = withSubAreas([room('12', SOUTH), room('7'), room('9', NORTH), room('2'), room('10', NORTH, 3)], 'open');
  expect(said(rows)).toEqual(['-sub:אגף 2:4', '--area:חדר 9:1', '--area:חדר 10:3', '-sub:אגף 10:1', '--area:חדר 12:1', '-area:חדר 2:1', '-area:חדר 7:1']);
});

test('a sub-area starts folded, and opens once it is turned over', () => {
  const rooms = [room('12', SOUTH), room('9', NORTH), room('2')];
  expect(said(withSubAreas(rooms, []))).toEqual(['-sub:אגף 2:1', '-sub:אגף 10:1', '-area:חדר 2:1']);
  expect(said(withSubAreas(rooms, ['sub:s']))).toEqual(['-sub:אגף 2:1', '-sub:אגף 10:1', '--area:חדר 12:1', '-area:חדר 2:1']);
});

test('an order that the manager set comes before the numbers, and one that was added later is last', () => {
  const rows = withSubAreas([room('1', { ...NORTH, position: 1 }), room('2', { ...SOUTH, position: 0 }), room('3', { sub_area_id: 'x', name: 'אגף 1' })], []);
  expect(rows.map((r) => r.name)).toEqual(['אגף 10', 'אגף 2', 'אגף 1']);
});

test('a floor that is not divided keeps its rows and their order', () => {
  const rooms = [room('12'), room('9'), room('2')];
  expect(withSubAreas(rooms, [])).toEqual(rooms.map((r) => r.row));
  expect(groupRooms([{ area_id: 'a', name: 'א' }], undefined)).toBeNull();
  expect(groupRooms([{ area_id: 'a', name: 'א' }], [])).toBeNull();
});

const FLOORS = [{ id: 'f1', name: 'קומה 1' }, { id: 'f2', name: 'קומה 2' }];
const ROOMS = [{ id: 'r1', name: 'חדר 1', sub_area: NORTH }, { id: 'r2', name: 'חדר 2', sub_area: NORTH }, { id: 'r3', name: 'חדר 3' }, { id: 'r4', name: 'חדר 4', sub_area: NORTH }];
const cam = (room_id: string, floor_ids: string[]) => ({ name: room_id, status: 'online', recorder_id: 'r', room_id, floor_ids });
const CAMS = [cam('r1', ['f1']), cam('r2', ['f2']), cam('r3', ['f2']), cam('r4', [])];

test('the wall: the rooms of one sub-area on two of our floors are a row on each, and the number is what the filter leaves', () => {
  const rows = wallTreeRows(CAMS, FLOORS, 'הכול', ROOMS).filter((r) => r.kind === 'sub');
  expect(rows.map((r) => [r.id, r.count, r.depth])).toEqual([[subKey('f1', 'n'), 1, 1], [subKey('f2', 'n'), 1, 1], [subKey('', 'n'), 1, 0]]);
  const ids = new Set(FLOORS.map((f) => f.id));
  for (const r of wallTreeRows(CAMS, FLOORS, 'הכול', ROOMS, 'open').filter((x) => x.id !== 'all')) expect(filterWallCameras(CAMS, { ...NO_FILTER, area: r.id }, ids, ROOMS), r.name).toHaveLength(r.count);
});

test('the wall: a sub-area that is gone is not listed any more, and an address of one says it is missing', () => {
  expect(areaStillListed(subKey('f2', 'n'), FLOORS, ROOMS)).toBe(true);
  expect(resolveArea(subKey('f2', 'n'), FLOORS, ROOMS)).toMatchObject({ name: 'קומה 2 · אגף 2', missing: false });
  for (const area of [subKey('f2', 'gone'), subKey('f9', 'n')]) {
    expect(areaStillListed(area, FLOORS, ROOMS)).toBe(false);
    expect(resolveArea(area, FLOORS, ROOMS).missing).toBe(true);
  }
});

test('the insights: every number is the weight of the rows that the place leaves', () => {
  const rows: Placed[] = [{ floor: 'א', area: 'חדר 9', sub_area: NORTH, w: 2 }, { floor: 'א', area: 'חדר 12', sub_area: NORTH, w: 3 }, { floor: 'א', area: 'לובי' }, { floor: 'ב', area: 'לובי' }, { floor: null, area: null }];
  const tree = placeTree(rows, 'open');
  expect(said(tree).slice(1, 6)).toEqual(['floor:א:6', '-sub:אגף 2:5', '--area:חדר 9:2', '--area:חדר 12:3', '-area:לובי:1']);
  for (const n of tree) expect(rows.filter((r) => inPlace(r, n.id)).reduce((s, r) => s + (r.w ?? 1), 0), n.name).toBe(n.count);
});

test('the electricity meters of the demo: the numbers of a sub-area are of the meters that the list shows for it', () => {
  const meter = (area: string, sub: string | null, place: object | null = null) => ({ area_id: area, place, ...(sub ? { sub_area: { sub_area_id: sub, name: sub } } : {}) }) as unknown as Meter;
  const all = [meter('r1', 's1'), meter('r2', 's2'), meter('r3', null), meter('r4', 's1', { floor_id: 'f', unit_id: null })];
  expect(all.filter((m) => inArea(m, 'sub:s1', false))).toEqual([all[0]]);
  expect(all.filter((m) => inArea(m, 'sub:gone', false))).toEqual([]);
});

test('the stations: the sub-areas come from the tree of places, in its order', () => {
  const area = (id: string) => ({ area_id: id, name: `חדר ${id}` });
  const tree = { floors: [{ floor_id: 'f2', name: 'קומה 2', areas: ['1', '2', '3'].map(area), sub_areas: [{ sub_area_id: 's', name: 'אגף 10', area_ids: ['3'] }, { sub_area_id: 'n', name: 'אגף 2', area_ids: ['1'] }] }] };
  const stations = ['1', '2', '3'].map((id) => ({ id: `x${id}`, camera_entity: `camera.${id}`, online: true }));
  const map = derivePlaces(stations, tree as unknown as Parameters<typeof derivePlaces>[1], ['1', '2', '3'].map((id) => ({ entity_id: `camera.${id}`, area_id: id })));
  const rows = placeRows(stations, map);
  expect(rows.map((r) => r.id)).toEqual(['all', 'floor:f2', 'sub:s', 'sub:n', 'area:2']);
  for (const r of rows) expect(stations.filter((s) => inPlaceFilter(s.id, r.id, map)), r.name).toHaveLength(r.count);
});

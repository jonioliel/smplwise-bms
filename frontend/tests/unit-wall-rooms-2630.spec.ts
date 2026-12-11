import { test, expect } from '@playwright/test';
import { areaStillListed, filterFromParams, filterParams, filterWallCameras, inArea, parseRoomKey, roomKey, NO_FILTER } from '../src/screens/wall-filter';
import { treeUseful, wallTreeRows } from '../src/screens/wall-layout';

// WALL-ROOMS-2630 (the frontend hook of docs/changes/WALL-ROOMS-2630.md, built in CAMWALL-REDESIGN-2630 step 4): the rooms of the camera
// wall's area tree - the pure rules. GET /cameras gives each camera `room_id` and the list `rooms` ({id, name, floor_id}).
//   - tree rows: a floor whose cameras are in rooms is a foldable row with a row per room under it; rooms of cameras on no listed floor
//     are top-level rows after the floors;
//   - the filter: `room:<floor>:<room>` and `room::<room>`;
//   - a stored filter is kept only while it names something of the list.
// No browser page: the modules run in Node.
//   npx playwright test tests/unit-wall-rooms-2630.spec.ts --project=desktop

const FLOORS = [{ id: 'f1', name: 'קומת כניסה' }, { id: 'f2', name: 'קומה 1' }];
const ROOMS = [{ id: 'lobby', name: 'לובי', floor_id: 'f1' }, { id: 'office', name: 'משרד', floor_id: 'f2' }, { id: 'yard', name: 'חצר', floor_id: null }];
const cam = (id: string, floor: string | null, room: string | null, status = 'online') => ({ id, name: id, recorder_id: 'r1', status, floor_ids: floor ? [floor] : [], ...(room ? { room_id: room } : {}) });
const CAMS = [
  cam('a', 'f1', 'lobby'), cam('b', 'f1', 'lobby', 'offline'), cam('c', 'f1', null), cam('d', 'f1', 'office'),
  cam('e', 'f2', null), cam('f', 'f2', null),
  cam('g', null, 'yard'), cam('h', null, 'yard'), cam('i', null, 'lobby'), cam('j', null, null),
];

test('room keys: a floor and a room, or a room alone; anything else is not a room key', () => {
  expect(roomKey('f1', 'lobby')).toBe('room:f1:lobby');
  expect(roomKey('', 'yard')).toBe('room::yard');
  expect(parseRoomKey('room:f1:lobby')).toEqual({ floor: 'f1', room: 'lobby' });
  expect(parseRoomKey('room::yard')).toEqual({ floor: '', room: 'yard' });
  expect(parseRoomKey('room:a:b:lobby')).toEqual({ floor: 'a:b', room: 'lobby' }); // the room follows the LAST colon
  for (const x of ['', 'f1', 'room:', 'room:f1', 'room:f1:', 'rooms:f1:x']) expect(parseRoomKey(x), x).toBeNull();
});

test('tree rows: a floor with rooms folds and lists its rooms; a floor without rooms stays flat; rooms off the map follow the floors', () => {
  const rows = wallTreeRows(CAMS, FLOORS, 'כל הבניין', ROOMS);
  expect(rows.map((r) => [r.id, r.kind, r.depth, r.count, r.dot, r.open])).toEqual([
    ['all', 'all', 0, 10, null, undefined],
    ['f1', 'floor', 0, 4, 'mixed', true],
    ['room:f1:lobby', 'area', 1, 2, 'mixed', undefined],
    ['room:f1:office', 'area', 1, 1, 'live', undefined], // the room's order is the list's (the area registry), not the room's own floor
    ['f2', 'area', 0, 2, 'live', undefined], // no camera of this floor is in a room: the flat row it always was
    ['room::lobby', 'area', 0, 1, 'live', undefined],
    ['room::yard', 'area', 0, 2, 'live', undefined],
  ]);
  expect(rows.find((r) => r.id === 'room:f1:lobby')?.name).toBe('לובי');
});

test('tree rows: a folded floor hides its rooms and keeps its own count', () => {
  const rows = wallTreeRows(CAMS, FLOORS, 'כל הבניין', ROOMS, new Set(['f1']));
  expect(rows.map((r) => r.id)).toEqual(['all', 'f1', 'f2', 'room::lobby', 'room::yard']);
  expect(rows[1]).toMatchObject({ kind: 'floor', open: false, count: 4 });
});

test('tree rows: no rooms in the list - exactly the rows of before; no floors at all - the rooms are the tree', () => {
  expect(wallTreeRows(CAMS, FLOORS, 'x').map((r) => [r.id, r.kind, r.count])).toEqual([['all', 'all', 10], ['f1', 'area', 4], ['f2', 'area', 2]]);
  expect(wallTreeRows(CAMS, FLOORS, 'x', [])).toEqual(wallTreeRows(CAMS, FLOORS, 'x'));
  const mapless = [cam('a', null, 'lobby'), cam('b', null, 'yard'), cam('c', null, 'yard', 'offline'), cam('d', null, null)];
  expect(wallTreeRows(mapless, [], 'x', ROOMS).map((r) => [r.id, r.count, r.dot])).toEqual([['all', 4, null], ['room::lobby', 1, 'live'], ['room::yard', 2, 'mixed']]);
  // a room nobody is in gets no row
  expect(wallTreeRows(mapless, [], 'x', ROOMS).some((r) => r.id.endsWith(':office'))).toBe(false);
});

test('the tree is worth showing with two floors, two recorders or two rooms', () => {
  expect(treeUseful(1, 1)).toBe(false);
  expect(treeUseful(1, 1, 1)).toBe(false);
  expect(treeUseful(0, 1, 2)).toBe(true);
  expect(treeUseful(2, 1)).toBe(true);
  expect(treeUseful(1, 2, 0)).toBe(true);
});

test('the filter: a floor, a room on a floor, a room on no listed floor', () => {
  const floorIds = new Set(FLOORS.map((f) => f.id));
  const ids = (area: string) => filterWallCameras(CAMS, { ...NO_FILTER, area }, floorIds).map((c) => c.id);
  expect(ids('')).toHaveLength(10);
  expect(ids('f1')).toEqual(['a', 'b', 'c', 'd']);
  expect(ids('room:f1:lobby')).toEqual(['a', 'b']);
  expect(ids('room:f1:office')).toEqual(['d']);
  expect(ids('room:f2:lobby')).toEqual([]);
  expect(ids('room::yard')).toEqual(['g', 'h']);
  expect(ids('room::lobby')).toEqual(['i']); // the lobby's cameras on a floor are under that floor, not here
  expect(ids('room::nowhere')).toEqual([]);
  // every row of the tree filters to exactly its own count
  for (const r of wallTreeRows(CAMS, FLOORS, 'x', ROOMS).slice(1)) expect(ids(r.id).length, r.id).toBe(r.count);
  // a camera placed only on a floor the viewer was not given is "on no listed floor"
  const hidden = { ...cam('z', 'secret', 'yard') };
  expect(inArea(hidden, 'room::yard', floorIds)).toBe(true);
  expect(inArea(hidden, 'room::yard')).toBe(false); // without the list of floors every named floor counts
  // the room filter works with the recorder and the search
  expect(filterWallCameras(CAMS, { recorder: 'r2', area: 'room:f1:lobby', query: '' }, floorIds)).toEqual([]);
  expect(filterWallCameras(CAMS, { recorder: '', area: 'room:f1:lobby', query: 'b' }, floorIds).map((c) => c.id)).toEqual(['b']);
});

test('the kiosk address carries a room key unchanged', () => {
  const p = filterParams({ recorder: '', area: 'room:f1:lobby', query: '' });
  expect(p.get('area')).toBe('room:f1:lobby');
  expect(filterFromParams(new URLSearchParams(p.toString())).area).toBe('room:f1:lobby');
});

test('a stored filter is kept across a reload only while its floor / room is still listed', () => {
  expect(areaStillListed('', FLOORS, ROOMS)).toBe(true);
  expect(areaStillListed('f1', FLOORS, ROOMS)).toBe(true);
  expect(areaStillListed('f9', FLOORS, ROOMS)).toBe(false);
  expect(areaStillListed('room:f1:lobby', FLOORS, ROOMS)).toBe(true);
  expect(areaStillListed('room:f9:lobby', FLOORS, ROOMS)).toBe(false); // the floor is gone
  expect(areaStillListed('room:f1:gone', FLOORS, ROOMS)).toBe(false); // the room is gone
  expect(areaStillListed('room::yard', FLOORS, ROOMS)).toBe(true);
  expect(areaStillListed('room::yard', [], ROOMS)).toBe(true);
  expect(areaStillListed('room::yard', FLOORS, [])).toBe(false);
});

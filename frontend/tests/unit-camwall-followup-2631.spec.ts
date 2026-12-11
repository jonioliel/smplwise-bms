import { test, expect } from '@playwright/test';
import { ROOM_AUTO, ROOM_NONE, listedRoomId, roomAfterPick, roomItems, roomPickChanges, roomRequest, roomValue } from '../src/screens/camera-room';
import { filterWallCameras, inArea, resolveArea, roomKey, NO_FILTER } from '../src/screens/wall-filter';
import { treeUseful, wallTreeRows } from '../src/screens/wall-layout';
import { demoWall, demoWallFloors, demoWallRooms, demoWallTreeCameras } from '../src/fixtures/catalog';
import type { CameraRoom } from '../src/api/generated/wire-cameras';

// CAMWALL-FOLLOWUP-2631 (the follow-ups of CAMWALL-REDESIGN-2630 step 4 "not built / left as is"), the pure rules:
//   1. the room control of the camera's settings drawer (screens/camera-room.ts): the value shown, which press makes a request and which,
//      the optimistic model, the items (automatic, no room, the camera's floor first, the other floors, "no floor" last);
//   2. the kiosk's `area=` address read against the camera list exactly as the wall reads its filter (wall-filter.ts resolveArea);
//   3. the demo wall's floors and rooms (fixtures/catalog.ts): the tree rows and the filter of the demo.
// No browser page: the modules run in Node.
//   npx playwright test -c playwright.unit.config.ts tests/unit-camwall-followup-2631.spec.ts

const CHOICES = [
  { id: 'lobby', name: 'לובי', floor_name: 'קומת כניסה' },
  { id: 'yard', name: 'חצר', floor_name: null },
  { id: 'office', name: 'משרד', floor_name: 'קומה 1' },
  { id: 'kitchen', name: 'מטבחון', floor_name: 'קומה 1' },
  { id: 'gate', name: 'שער', floor_name: 'קומת כניסה' },
  { id: 'roof', name: 'גג', floor_name: 'גג' },
];
const info = (o: Partial<CameraRoom> = {}): CameraRoom => ({
  camera_id: 'c1', room: { id: 'lobby', name: 'לובי' }, source: 'home', automatic: { id: 'lobby', name: 'לובי', source: 'home' }, manual: false, choices: CHOICES, ...o,
});
const LABELS = { auto: (n: string | null) => (n ? `אוטומטי (${n})` : 'אוטומטי (ללא חדר)'), none: 'ללא חדר', noFloor: 'ללא קומה' };

test('the room control: the value shown - automatic, a manual room, a manual "no room"; a dangling manual row shows automatic', () => {
  expect(roomValue(info())).toBe(ROOM_AUTO);
  expect(roomValue(info({ source: 'manual', manual: true, room: { id: 'office', name: 'משרד' } }))).toBe('a:office');
  expect(roomValue(info({ source: 'manual', manual: true, room: null }))).toBe(ROOM_NONE);
  // the stored manual area is gone: the server answers the automatic room, `manual` stays true
  expect(roomValue(info({ manual: true, source: 'home' }))).toBe(ROOM_AUTO);
  expect(roomValue(info({ room: null, source: null, automatic: null }))).toBe(ROOM_AUTO);
  // an area whose id is "auto" or "none" never reads as one of the two special choices
  expect(roomValue(info({ source: 'manual', manual: true, room: { id: 'none', name: 'None' } }))).toBe('a:none');
});

test('the room control: which press makes a request, and which one', () => {
  const auto = info();
  expect(roomPickChanges(auto, ROOM_AUTO)).toBe(false); // already automatic
  expect(roomPickChanges(auto, ROOM_NONE)).toBe(true);
  expect(roomPickChanges(auto, 'a:office')).toBe(true);
  expect(roomPickChanges(auto, 'a:nowhere')).toBe(false); // not a choice of this answer
  expect(roomPickChanges(auto, 'office')).toBe(false); // not a value of the control
  const manual = info({ source: 'manual', manual: true, room: { id: 'office', name: 'משרד' } });
  expect(roomPickChanges(manual, 'a:office')).toBe(false);
  expect(roomPickChanges(manual, ROOM_AUTO)).toBe(true);
  // a dangling manual row: "automatic" forgets it
  expect(roomPickChanges(info({ manual: true }), ROOM_AUTO)).toBe(true);
  expect(roomRequest(ROOM_AUTO)).toEqual({ clear: true });
  expect(roomRequest(ROOM_NONE)).toEqual({ clear: false, areaId: null });
  expect(roomRequest('a:office')).toEqual({ clear: false, areaId: 'office' });
  expect(roomRequest('a:none')).toEqual({ clear: false, areaId: 'none' });
});

test('the room control: the optimistic model and the camera list\'s room', () => {
  const auto = info({ room: { id: 'lobby', name: 'לובי' }, automatic: { id: 'lobby', name: 'לובי', source: 'home' } });
  const office = roomAfterPick(auto, 'a:office');
  expect(office).toMatchObject({ room: { id: 'office', name: 'משרד' }, source: 'manual', manual: true });
  expect(roomValue(office)).toBe('a:office');
  expect(listedRoomId(office)).toBe('office');
  const none = roomAfterPick(office, ROOM_NONE);
  expect(none).toMatchObject({ room: null, source: 'manual', manual: true });
  expect(roomValue(none)).toBe(ROOM_NONE);
  expect(listedRoomId(none)).toBeUndefined();
  const back = roomAfterPick(none, ROOM_AUTO);
  expect(back).toMatchObject({ room: { id: 'lobby', name: 'לובי' }, source: 'home', manual: false });
  expect(listedRoomId(back)).toBe('lobby');
  // automatic with no automatic room: no room, no source
  expect(roomAfterPick(info({ automatic: null, source: 'manual', manual: true }), ROOM_AUTO)).toMatchObject({ room: null, source: null, manual: false });
  // the choices are kept as they were (the optimistic model never drops the list)
  expect(office.choices).toBe(auto.choices);
});

test('the room control\'s items: automatic, no room, the camera\'s floor first, the other floors in their order, "no floor" last', () => {
  const items = roomItems(info(), { floorName: 'קומה 1', here: new Set(), labels: LABELS });
  expect(items.map((i) => `${i.id}|${i.group ?? ''}|${i.label}`)).toEqual([
    'auto||אוטומטי (לובי)',
    'none||ללא חדר',
    'a:office|קומה 1|משרד',
    'a:kitchen|קומה 1|מטבחון',
    'a:lobby|קומת כניסה|לובי',
    'a:gate|קומת כניסה|שער',
    'a:roof|גג|גג',
    'a:yard|ללא קומה|חצר',
  ]);
  // a room the camera list puts on the camera's floor (rooms[].floor_id) joins that floor's group even when the home platform names
  // another floor (or none); the floor's name is ours
  const mapped = roomItems(info({ automatic: null }), { floorName: 'קומת כניסה', here: new Set(['yard']), labels: LABELS });
  expect(mapped[0].label).toBe('אוטומטי (ללא חדר)');
  expect(mapped.slice(2, 5).map((i) => `${i.id}|${i.group}`)).toEqual(['a:lobby|קומת כניסה', 'a:yard|קומת כניסה', 'a:gate|קומת כניסה']);
  expect(mapped.filter((i) => i.group === 'ללא קומה')).toEqual([]);
  // a camera on no floor: the rooms by the home platform's floors only
  const nowhere = roomItems(info(), { floorName: '', here: new Set(), labels: LABELS });
  expect(nowhere.slice(2).map((i) => i.group)).toEqual(['קומת כניסה', 'קומת כניסה', 'קומה 1', 'קומה 1', 'גג', 'ללא קומה']);
  // every choice is offered exactly once
  expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
  expect(items.length).toBe(CHOICES.length + 2);
});

// ---------- the kiosk ----------

const FLOORS = [{ id: 'f1', name: 'קומת כניסה' }, { id: 'f2', name: 'קומה 1' }];
const ROOMS = [{ id: 'lobby', name: 'לובי', floor_id: 'f1' }, { id: 'office', name: 'משרד', floor_id: 'f2' }, { id: 'shed', name: 'מחסן', floor_id: null }];
const cam = (id: string, floors: string[], room: string | null) => ({ id, name: id, recorder_id: 'r1', status: 'online', floor_ids: floors, ...(room ? { room_id: room } : {}) });
const CAMS = [
  cam('a', ['f1'], 'lobby'), cam('b', ['f1'], null), cam('c', ['f2'], 'office'), cam('d', ['f2'], 'lobby'),
  cam('e', [], 'shed'), cam('f', [], 'shed'), cam('g', [], 'lobby'), cam('h', ['f1', 'f2'], 'office'), cam('i', [], null),
];

test('the kiosk reads an area= address against the list exactly as the wall reads its filter', () => {
  // the wall's tree rows ARE the filter values; for each, the kiosk (resolveArea's floors) and the wall (its listed floors) agree
  const rows = wallTreeRows(CAMS, FLOORS, 'all', ROOMS).filter((r) => r.id !== 'all');
  expect(rows.map((r) => r.id)).toEqual(['f1', 'room:f1:lobby', 'room:f1:office', 'f2', 'room:f2:lobby', 'room:f2:office', 'room::lobby', 'room::shed']);
  for (const r of rows) {
    const k = resolveArea(r.id, FLOORS, ROOMS);
    expect(k.missing, r.id).toBe(false);
    const kiosk = filterWallCameras(CAMS, { ...NO_FILTER, area: r.id }, k.floorIds).map((c) => c.id);
    const wall = filterWallCameras(CAMS, { ...NO_FILTER, area: r.id }, new Set(FLOORS.map((f) => f.id))).map((c) => c.id);
    expect(kiosk, r.id).toEqual(wall);
    expect(kiosk.length, r.id).toBe(r.count);
  }
  expect(filterWallCameras(CAMS, { ...NO_FILTER, area: roomKey('', 'lobby') }, resolveArea('room::lobby', FLOORS, ROOMS).floorIds).map((c) => c.id)).toEqual(['g']);
  expect(filterWallCameras(CAMS, { ...NO_FILTER, area: roomKey('f1', 'office') }, resolveArea('room:f1:office', FLOORS, ROOMS).floorIds).map((c) => c.id)).toEqual(['h']);
});

test('the kiosk: the area\'s name for the title, and an area that names nothing of the list', () => {
  expect(resolveArea('', FLOORS, ROOMS)).toMatchObject({ name: '', missing: false });
  expect(resolveArea('f2', FLOORS, ROOMS)).toMatchObject({ name: 'קומה 1', missing: false });
  expect(resolveArea('room:f1:lobby', FLOORS, ROOMS)).toMatchObject({ name: 'קומת כניסה · לובי', missing: false });
  expect(resolveArea('room::shed', FLOORS, ROOMS)).toMatchObject({ name: 'מחסן', missing: false });
  // gone: a room no listed camera is in, a floor that is not listed, a room key on a floor that is gone, a server that sends no rooms
  expect(resolveArea('room::attic', FLOORS, ROOMS).missing).toBe(true);
  expect(resolveArea('f9', FLOORS, ROOMS).missing).toBe(true);
  expect(resolveArea('room:f9:lobby', FLOORS, ROOMS).missing).toBe(true);
  expect(resolveArea('room::shed', FLOORS, []).missing).toBe(true);
  // a site with no map (no floors): room::<room> is every camera of the room
  const k = resolveArea('room::lobby', [], ROOMS);
  expect(k.missing).toBe(false);
  expect(filterWallCameras(CAMS, { ...NO_FILTER, area: 'room::lobby' }, k.floorIds).map((c) => c.id)).toEqual(['a', 'd', 'g']);
});

// ---------- the demo ----------

test('the demo wall has floors and rooms: the tree shows a floor\'s rooms, a room off the map, and the filter narrows to them', () => {
  const cams = demoWallTreeCameras();
  expect(cams.length).toBe(demoWall.length);
  // every demo camera's floor and room are listed
  for (const c of demoWall) {
    if (c.floorId) expect(demoWallFloors.some((f) => f.id === c.floorId), c.id).toBe(true);
    if (c.roomId) expect(demoWallRooms.some((r) => r.id === c.roomId), c.id).toBe(true);
  }
  expect(treeUseful(demoWallFloors.length, 0, demoWallRooms.length)).toBe(true);
  const rows = wallTreeRows(cams, demoWallFloors, 'כל הבניין', demoWallRooms);
  expect(rows.map((r) => `${r.id}=${r.count}${r.depth ? ' (in)' : ''}`)).toEqual([
    'all=10', 'f0=6', 'room:f0:demo-entry=2 (in)', 'room:f0:demo-hall=1 (in)', 'f-1=3', 'room:f-1:demo-service=2 (in)', 'room::demo-yard=1',
  ]);
  const floorIds = new Set(demoWallFloors.map((f) => f.id));
  // what the demo wall does (live-wall.ts demoCams): the same area rule as the real wall's filter
  const pick = (area: string) => cams.filter((c) => inArea(c, area, floorIds)).map((c) => c.id);
  expect(pick('room:f0:demo-entry')).toEqual(['cam-1', 'cam-2']);
  expect(pick('room::demo-yard')).toEqual(['cam-10']);
  expect(pick('f-1')).toEqual(['cam-7', 'cam-8', 'cam-9']);
});

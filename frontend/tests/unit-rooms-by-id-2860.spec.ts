import { test, expect } from '@playwright/test';
import { roomLabels } from '../src/api/room-labels';
import { scopeTree, type SiteBuilding } from '../src/api/home-site';
import type { ClimateSummary, DeviceArea, DeviceCounts, DeviceFloor, DeviceTree } from '../src/api/devices';
import type { TargetMember } from '../src/api/schedule-targets';
import type { Schedule } from '../src/api/schedules';
import { floorKeyOf } from '../src/electricity/unit-name';
import { membersByRoom } from '../src/screens/schedule-target-logic';
import { devicesLine, groupSchedules, placeOptions } from '../src/screens/schedules-logic';
import { areasOfFloor, matchFloors } from '../src/xsection/xs-model';

// RENAME-PLACES-2860: every floor has its "מסדרון". What goes by a room goes by its id, and a list tells two of the same name apart.
//   npx playwright test -c playwright.unit.config.ts tests/unit-rooms-by-id-2860.spec.ts

const NAME = 'מסדרון';
const room = (id: string, floor: string) => ({ entity_id: `light.${id}`, name: 'תאורה', area_id: id, area_name: NAME, floor_id: floor, floor_name: `קומה ${floor}` });
const schedule = (id: string, ...rooms: ReturnType<typeof room>[]) => ({ id, name: id, tags: [], enabled: true, entities: rooms }) as unknown as Schedule;

test('a room is named by its name, and with its floor only when the list has another of that name', () => {
  expect([...roomLabels([room('a', '1'), { ...room('b', '2'), area_name: 'לשכה' }])]).toEqual([['a', NAME], ['b', 'לשכה']]);
  expect([...roomLabels([room('a', '1'), room('a', '1'), room('b', '2')])]).toEqual([['a', `קומה 1 · ${NAME}`], ['b', `קומה 2 · ${NAME}`]]);
  expect([...roomLabels([{ area_id: null, area_name: null }, { area_id: 'a', area_name: NAME }, { area_id: 'b', area_name: NAME }])]).toEqual([['a', NAME], ['b', NAME]]);
});

test('the schedules of two rooms of one name are two groups and two choices', () => {
  const items = [schedule('s1', room('a', '1')), schedule('s2', room('b', '2')), schedule('s3', room('a', '1'), room('b', '2'))];
  expect(groupSchedules(items, 'area').map((g) => [g.label, g.items.map((s) => s.id)])).toEqual([[`קומה 1 · ${NAME}`, ['s1']], [`קומה 2 · ${NAME}`, ['s2']], ['כמה אזורים', ['s3']]]);
  expect(placeOptions(items, 'area')).toEqual([{ value: 'a', label: `קומה 1 · ${NAME}` }, { value: 'b', label: `קומה 2 · ${NAME}` }]);
  expect(devicesLine(items[0])).toBe(`תאורה · ${NAME}`);
  expect(devicesLine(items[2])).toBe('תאורה · תאורה'); // two rooms: neither is said
});

const ZERO = { entities: 0, lights: 0, lights_on: 0 } as DeviceCounts;
const unit = (id: string, target: number): ClimateSummary => ({ entity_id: `climate.${id}`, name: id, area_name: NAME, hvac_mode: 'cool', hvac_action: null, current_temperature: 24, target_temperature: target, unit: '°C', available: true });
const area = (id: string, floor: string, target: number): DeviceArea => ({ area_id: id, name: NAME, icon: null, floor_id: floor, has_camera: false, counts: ZERO, climate: [unit(id, target)] });
const [ONE, TWO] = [area('a', '1', 20), area('b', '1', 28)];
const floorOf = (id: string, areas: DeviceArea[]) => ({ floor_id: id, name: `קומה ${id}`, level: Number(id), icon: null, areas, counts: ZERO, climate: areas.flatMap((a) => a.climate ?? []) });
const tree = (...floors: (ReturnType<typeof floorOf> & Pick<DeviceFloor, 'map_floors'>)[]) => ({ floors, building: ZERO, building_climate: floors.flatMap((f) => f.climate), scoped: false, sync: { connected: true }, unassigned: { area_id: 'unassigned', name: '', counts: ZERO } }) as unknown as DeviceTree;

test('a building has the air conditioners of its own rooms, not of a room of the same name in another building', () => {
  const b = { id: 'b', floors: [{ name: 'קומה 1', level: 1, areas: [ONE] }], areaIds: new Set(['a']) } as unknown as SiteBuilding;
  const t = scopeTree(tree(floorOf('1', [ONE, TWO])), b);
  expect(t.floors[0].climate.map((c) => c.entity_id)).toEqual(['climate.a']);
  expect(t.building_climate.map((c) => c.entity_id)).toEqual(['climate.a']);
});

test('the target of a floor is of its own rooms, not of a room of the same name on another floor', () => {
  const t = tree(floorOf('1', [ONE]), floorOf('2', [{ ...TWO, floor_id: '2' }]));
  const floors = [{ id: 'f1', name: 'קומה 1', level: 1 }, { id: 'f2', name: 'קומה 2', level: 2 }];
  expect(areasOfFloor(floors[0], t, floors).climateTargets).toEqual([20]);
  expect(areasOfFloor(floors[1], t, floors).climateTargets).toEqual([28]);
});

test('a floor that took a name of ours stays on the floor of the map that has the name of before', () => {
  const ours = [{ id: 'g', name: 'גלריה', level: 5 }];
  const under = (name: string, map_floors?: string[]) => tree({ ...floorOf('1', [ONE]), name, level: null as unknown as number, ...(map_floors ? { map_floors } : {}) });
  expect(matchFloors(ours, under('גלריה')).get('g')!.how).toBe('name');
  expect(matchFloors(ours, under('קומת הנהלה')).get('g')!.how).toBeNull();
  expect(matchFloors(ours, under('קומת הנהלה', ['g'])).get('g')).toMatchObject({ how: 'name', haFloors: [{ id: '1', name: 'קומת הנהלה' }] });
  // a name that is on two floors of the home system is no guess
  const two = tree({ ...floorOf('1', [ONE]), name: 'קומת הנהלה', level: null as unknown as number, map_floors: ['g'] }, { ...floorOf('2', [TWO]), name: 'גלריה', level: null as unknown as number });
  expect(matchFloors(ours, two).get('g')!.how).toBeNull();
});

test('a meter is listed under the floor the server says, and by itself when its name leads to two floors', () => {
  const place = { floor_id: 'p2', floor_name: 'קומה 2', building_id: 'b', building_name: 'מבנה', unit_id: null, unit_label: null, unit_kind: null };
  const named = new Map([['קומה 2', 'f1']]);
  expect(floorKeyOf({ ...place, home_floor_id: 'f2' }, named)).toBe('f2');
  expect(floorKeyOf({ ...place, home_floor_id: null }, named)).toBe('place:p2');
  expect(floorKeyOf(place, named)).toBe('f1');
  expect(floorKeyOf(place, new Map())).toBe('place:p2');
});

// SCHEDULE-AREA-CLIMATE: the same for a schedule whose target is a place.
const onPlaces = (id: string, ...places: { kind: 'floor' | 'sub_area' | 'area'; id: string; name: string; floor: string; state?: string }[]) => ({
  id, name: id, tags: [], enabled: true, entities: [],
  target: { kinds: [{ value: 'climate', label: 'מיזוג', off_only: false }], places: places.map((p) => ({ state: 'ready', area_ids: [], ...p, floor_id: p.floor, floor_name: `קומה ${p.floor}` })) },
}) as unknown as Schedule;
const corridor = (id: string, floor: string) => ({ kind: 'area' as const, id, name: NAME, floor });

test('two rooms of one name that are the places of schedules are two groups and two choices, together with the rooms of devices', () => {
  const items = [onPlaces('p1', corridor('a', '1')), schedule('s1', room('a', '1')), onPlaces('p2', corridor('b', '2')), onPlaces('p3', corridor('a', '1'), corridor('b', '2'))];
  expect(groupSchedules(items, 'area').map((g) => [g.label, g.items.map((s) => s.id)])).toEqual([[`קומה 1 · ${NAME}`, ['p1', 's1']], [`קומה 2 · ${NAME}`, ['p2']], ['כמה אזורים', ['p3']]]);
  expect(placeOptions(items, 'area')).toEqual([{ value: 'a', label: `קומה 1 · ${NAME}` }, { value: 'b', label: `קומה 2 · ${NAME}` }]);
  expect(placeOptions(items, 'floor')).toEqual([{ value: '1', label: 'קומה 1' }, { value: '2', label: 'קומה 2' }]);
  expect(devicesLine(items[0])).toBe(`${NAME} · מיזוג`);
  expect(devicesLine(items[3])).toBe(`קומה 1 · ${NAME}, קומה 2 · ${NAME} · מיזוג`);
});

test('a floor or a sub-area that has the id of a room keeps its own name, and a place that is gone is no choice', () => {
  const items = [onPlaces('f', { kind: 'floor', id: 'a', name: 'קומה 1', floor: '1' }), onPlaces('w', { kind: 'sub_area', id: 'a', name: 'אגף מערב', floor: '1' }), onPlaces('r', corridor('a', '1')), onPlaces('g', { ...corridor('z', '1'), name: 'ישן', state: 'gone' })];
  expect(groupSchedules(items, 'area').map((g) => [g.label, g.items.map((s) => s.id)])).toEqual([['אגף מערב', ['w']], ['ישן', ['g']], [NAME, ['r']], ['קומה 1', ['f']]]);
  expect(placeOptions(items, 'area')).toEqual([{ value: 'a', label: NAME }]);
});

test('who is in a place is listed by the rooms, and two rooms of one name are two parts', () => {
  const member = (entity_id: string, id: string | null, floor: string | null) => ({ entity_id, area_id: id, area_name: id ? NAME : null, floor_name: floor && `קומה ${floor}` }) as unknown as TargetMember;
  const parts = (...m: TargetMember[]) => membersByRoom(m).map((r) => [r.name, r.members.map((x) => x.entity_id)]);
  expect(parts(member('1', 'a', '1'), member('2', 'b', '2'), member('3', 'a', '1'), member('4', null, null))).toEqual([[`קומה 1 · ${NAME}`, ['1', '3']], [`קומה 2 · ${NAME}`, ['2']], ['', ['4']]]);
  expect(parts(member('1', 'a', '1'))).toEqual([[NAME, ['1']]]);
});

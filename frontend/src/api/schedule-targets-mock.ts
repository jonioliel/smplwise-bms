/**
 * SCHEDULE-AREA-SCREEN-2850: demo answers for a schedule on a place, computed from the demo devices the way the server resolves them: by the kinds, without the
 * protected ones and without the excluded ones. Loaded only with the demo store.
 */
import type { ClimateOptions, ClimateWish, PlaceOption, PlaceRef, SavedTargetNow, ScheduleTarget, TargetChoice, TargetKind, TargetMember, TargetNow, TargetPlace, TargetPlaces, TargetSpec } from './schedule-targets';

interface DemoDevice {
  entity_id: string;
  name: string;
  class: string;
  area_id: string;
  area_name: string;
  floor_id: string;
  floor_name: string;
  /** The demo home is not divided; a test may divide it. */
  sub_area_id?: string;
  sub_area_name?: string;
  attributes?: Record<string, unknown>;
}

const KINDS: TargetKind[] = [
  { value: 'lighting', label: 'תאורה', off_only: false },
  { value: 'climate', label: 'מיזוג', off_only: false },
  { value: 'heating', label: 'חימום', off_only: true },
  { value: 'outlets', label: 'שקעים', off_only: false },
  { value: 'switches', label: 'מתגים', off_only: false },
  { value: 'screens', label: 'טלוויזיות ונגנים', off_only: true },
];
const KIND_OF: Record<string, string> = { light: 'lighting', switch: 'switches', climate: 'climate', media: 'screens' };
const PROTECTED = new Set(['switch.boiler']);

const kindOf = (e: DemoDevice) => KIND_OF[e.class];
const registryId = (e: DemoDevice) => `reg_${e.entity_id}`;
const inside = (e: DemoDevice, p: PlaceRef) => (p.kind === 'floor' ? e.floor_id : p.kind === 'sub_area' ? e.sub_area_id : e.area_id) === p.id;

/** The kinds whose class is open in the settings; one without devices in the demo is always open. */
const openKinds = (classes: readonly string[]): TargetKind[] => KINDS.filter((k) => Object.entries(KIND_OF).every(([cls, kind]) => kind !== k.value || classes.includes(cls)));

/** Why the server would refuse a target; null when it would not. */
export function demoRefusal(t: TargetSpec, devices: readonly DemoDevice[], classes: readonly string[]): { path: string; message: string } | null {
  if (t.kinds.some((k) => !openKinds(classes).some((o) => o.value === k))) return { path: 'target.kinds', message: 'אחד הסוגים שנבחרו סגור לתזמונים בהגדרות המערכת.' };
  const onlyAir = t.kinds.every((k) => k === 'climate' || KINDS.find((x) => x.value === k)?.off_only);
  if (onlyAir && t.kinds.includes('climate') && t.slots.some((s, i) => s === 'on' && !t.climate?.[i])) return { path: 'target.climate', message: 'יש לבחור מצב פעולה למזגנים.' };
  return t.places.some((p) => placeOf(p, devices).state === 'gone') ? { path: 'target.places', message: 'אחד המקומות שנבחרו לא נמצא.' } : null;
}

export function demoPlaces(devices: readonly DemoDevice[], classes: readonly string[]): TargetPlaces {
  const floors = new Map<string, PlaceOption>();
  const subs = new Map<string, PlaceOption>();
  const rooms = new Map<string, PlaceOption>();
  for (const e of devices) {
    if (!floors.has(e.floor_id)) floors.set(e.floor_id, { kind: 'floor', id: e.floor_id, name: e.floor_name, parent_id: null, counts: {} });
    if (e.sub_area_id && !subs.has(e.sub_area_id)) subs.set(e.sub_area_id, { kind: 'sub_area', id: e.sub_area_id, name: e.sub_area_name ?? '', parent_id: e.floor_id, counts: {} });
    let room = rooms.get(e.area_id);
    if (!room) rooms.set(e.area_id, (room = { kind: 'area', id: e.area_id, name: e.area_name, parent_id: e.sub_area_id ?? e.floor_id, counts: {} }));
    const k = kindOf(e);
    if (k && !PROTECTED.has(e.entity_id)) room.counts[k] = (room.counts[k] ?? 0) + 1;
  }
  return { places: [...floors.values(), ...subs.values(), ...rooms.values()], kinds: openKinds(classes) };
}

function placeOf(p: PlaceRef, devices: readonly DemoDevice[]): TargetPlace {
  const here = devices.filter((e) => inside(e, p));
  const e = here[0];
  return {
    kind: p.kind, id: p.id, name: e ? (p.kind === 'floor' ? e.floor_name : p.kind === 'sub_area' ? e.sub_area_name ?? '' : e.area_name) : p.id, state: e ? 'ready' : 'gone',
    floor_id: e?.floor_id ?? null, floor_name: e?.floor_name ?? null, area_ids: [...new Set(here.map((x) => x.area_id))],
  };
}

function membersOf(t: TargetChoice, devices: readonly DemoDevice[]): TargetMember[] {
  return devices.filter((e) => t.kinds.includes(kindOf(e)) && !PROTECTED.has(e.entity_id) && t.places.some((p) => inside(e, p))).map((e, i) => ({
    entity_id: e.entity_id, registry_id: registryId(e), name: e.name, kind: kindOf(e), area_id: e.area_id, area_name: e.area_name, floor_name: e.floor_name, on: i % 3 === 0, joined_at: null,
    excluded: t.excluded.includes(registryId(e)),
  }));
}

const words = (e: DemoDevice, key: string): string[] => (Array.isArray(e.attributes?.[key]) ? (e.attributes[key] as string[]) : []);
const edge = (e: DemoDevice, key: string, none: number): number => (typeof e.attributes?.[key] === 'number' ? (e.attributes[key] as number) : none);

function airOptions(units: readonly DemoDevice[]): ClimateOptions | null {
  if (!units.length) return null;
  const count = (key: string) => [...new Set(units.flatMap((u) => words(u, key)))].filter((v) => key !== 'hvac_modes' || v !== 'off').map((value) => ({ value, count: units.filter((u) => words(u, key).includes(value)).length }));
  return { count: units.length, modes: count('hvac_modes'), fan_modes: count('fan_modes'), temperature_count: units.length, min_temp: Math.min(...units.map((u) => edge(u, 'min_temp', 5))), max_temp: Math.max(...units.map((u) => edge(u, 'max_temp', 35))), step: 1 };
}

/** How many of the units do not take all of the wish, as the server counts them. */
function airShort(units: readonly DemoDevice[], c: ClimateWish) {
  const able = units.filter((u) => words(u, 'hvac_modes').includes(c.hvac_mode));
  return { no_mode: units.length - able.length, no_temperature: 0, no_fan: c.fan_mode ? able.filter((u) => !words(u, 'fan_modes').includes(c.fan_mode!)).length : 0,
    other_temperature: c.temperature === null ? 0 : able.filter((u) => c.temperature! < edge(u, 'min_temp', 5) || c.temperature! > edge(u, 'max_temp', 35)).length };
}

export function demoNow(t: TargetSpec, devices: readonly DemoDevice[]): TargetNow {
  const members = membersOf(t, devices);
  const live = members.filter((m) => !m.excluded);
  const places = t.places.map((p) => placeOf(p, devices));
  const units = devices.filter((e) => live.some((m) => m.entity_id === e.entity_id && m.kind === 'climate'));
  return {
    state: places.every((p) => p.state === 'gone') ? 'gone' : live.length ? 'ready' : 'empty',
    members,
    left_out: devices.filter((e) => PROTECTED.has(e.entity_id) && t.kinds.includes(kindOf(e)) && t.places.some((p) => inside(e, p)))
      .map((e) => ({ entity_id: e.entity_id, name: e.name, area_name: e.area_name, reason: 'protected', reason_label: 'מוגן בידי מנהל' })),
    places: places.map(({ kind, id, name, state }) => ({ kind, id, name, state })),
    slots: t.slots.map((action, i) => {
      const climate = action === 'on' ? t.climate?.[i] ?? null : null;
      const able = new Set(units.filter((u) => climate && words(u, 'hvac_modes').includes(climate.hvac_mode)).map((u) => u.entity_id));
      const mine = live.filter((m) => action === 'off' || (m.kind === 'climate' ? able.has(m.entity_id) : !KINDS.find((k) => k.value === m.kind)?.off_only));
      return { action, climate, count: mine.length, send: mine.filter((m) => m.on !== null && m.on !== (action === 'on')).length, no_answer: mine.filter((m) => m.on === null).length, ...(climate ? airShort(units, climate) : { no_mode: 0, other_temperature: 0, no_temperature: 0, no_fan: 0 }) };
    }),
    climate: airOptions(units),
  };
}

export function demoTarget(t: TargetSpec, devices: readonly DemoDevice[]): ScheduleTarget {
  return {
    places: t.places.map((p) => placeOf(p, devices)), kinds: KINDS.filter((k) => t.kinds.includes(k.value)), excluded: [...t.excluded], slots: [...t.slots], climate: t.slots.map((_, i) => t.climate?.[i] ?? null),
    member_count: membersOf(t, devices).filter((m) => !m.excluded).length,
  };
}

export function demoSaved(t: TargetSpec, devices: readonly DemoDevice[], by: string | null, at: string | null): SavedTargetNow {
  const now = demoNow(t, devices);
  return {
    ...now, kinds: KINDS.filter((k) => t.kinds.includes(k.value)), excluded: now.members.filter((m) => m.excluded).map((m) => ({ registry_id: m.registry_id, name: m.name })),
    saved_by: by, saved_at: at, runs: [],
  };
}

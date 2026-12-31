/**
 * SCHEDULE-AREA-SCREEN-2850: a schedule that acts on a place (a floor, a sub-area or a room) instead of on a list of devices. The place is resolved by the server
 * each time the schedule acts, so a device that is added there joins by itself. The types of the contract and its calls; the kinds, their labels and which of them
 * are only ever turned off come from the server. Demo mode answers from the store of ./schedules-mock.ts.
 */
import { get, post } from './client';
import { lazy } from './demo-load';
import { isApi, session } from './session';
import type { ScheduleTargetsRoutes } from './generated/wire-schedule-targets';
import type { WireFit, WireFits } from './wire-fit';

/** What a slot of such a schedule does. */
export type Turn = 'on' | 'off';
/** What an hour that turns on asks of the air conditioners; null leaves the temperature or the fan speed as it is. */
export interface ClimateWish {
  hvac_mode: string;
  temperature: number | null;
  fan_mode: string | null;
}

/** What can be asked of the `count` air conditioners that are in, and how many of them take each choice. */
export interface ClimateOptions {
  count: number;
  modes: { value: string; count: number }[];
  fan_modes: { value: string; count: number }[];
  temperature_count: number;
  min_temp: number | null;
  max_temp: number | null;
  step: number;
}

export type PlaceKind = 'floor' | 'sub_area' | 'area';

export interface PlaceRef {
  kind: PlaceKind;
  id: string;
}

/** What the person chooses: where, which kinds of devices, and which of them stay out. */
export interface TargetChoice {
  places: PlaceRef[];
  kinds: string[];
  /** Registry ids: a device keeps its place in the list also when its name changes. */
  excluded: string[];
}

/** The choice as it is sent: with what each slot of the draft does, in the draft's order. */
export interface TargetSpec extends TargetChoice {
  slots: Turn[];
  /** What each of them asks of the air conditioners; missing or null: nothing. */
  climate?: (ClimateWish | null)[];
}

export interface TargetKind {
  value: string;
  label: string;
  /** Through a place it is only turned off (heating, a television). */
  off_only: boolean;
}

/** `gone`: deleted; the schedule does nothing there. `unread`: the rooms are not loaded yet. */
type PlaceState = 'ready' | 'empty' | 'gone' | 'unread';

/** A place of a saved schedule. */
export interface TargetPlace extends PlaceRef {
  name: string;
  state: PlaceState;
  floor_id: string | null;
  floor_name: string | null;
  /** The rooms that it holds now, as far as the viewer may see them. */
  area_ids: string[];
}

/** The target of a schedule in the list and in its details. */
export interface ScheduleTarget {
  places: TargetPlace[];
  kinds: TargetKind[];
  /** Those that the viewer may see; the server keeps the others when the target is sent back. */
  excluded: string[];
  slots: Turn[];
  climate?: (ClimateWish | null)[];
  member_count: number;
}

/** A place that can be chosen. The counts are of the rooms only. */
export interface PlaceOption extends PlaceRef {
  name: string;
  parent_id: string | null;
  counts: Record<string, number>;
}

export interface TargetPlaces {
  places: PlaceOption[];
  kinds: TargetKind[];
}

export interface TargetMember {
  entity_id: string;
  registry_id: string;
  name: string;
  kind: string;
  area_id: string | null;
  area_name: string | null;
  floor_name?: string | null;
  /** null: the device does not answer now. */
  on: boolean | null;
  /** When it joined after the target was saved; null for one that was there. */
  joined_at: string | null;
  excluded: boolean;
}

export interface TargetLeftOut {
  entity_id: string;
  name: string;
  area_name: string | null;
  reason: string;
  reason_label: string;
}

type TargetState = 'ready' | 'empty' | 'gone' | 'refused' | 'unread' | 'too_many';

/** Who the target holds now. */
export interface TargetNow {
  state: TargetState;
  members: TargetMember[];
  left_out: TargetLeftOut[];
  /** The name is null for a place that is not there any more. */
  places: (PlaceRef & { name: string | null; state: PlaceState })[];
  /** For each slot: how many devices it applies to, and how many of them are not yet as it leaves them. `no_answer`: those that do not answer now, so nobody knows how they are.
   * Air conditioners: `no_mode` do not have the mode, so they are not
   * turned on and not counted; `other_temperature` get the nearest one they take; `no_temperature` and `no_fan` are turned on without it. */
  slots: { action: Turn; climate?: ClimateWish | null; count: number; send: number; no_answer?: number; no_mode?: number; other_temperature?: number; no_temperature?: number; no_fan?: number }[];
  /** null: there are no air conditioners among them. */
  climate?: ClimateOptions | null;
}

export interface TargetRun {
  started_at: string;
  slot: number;
  result: string;
  /** Only of the devices that the viewer may see, so 0 says that there is nothing to tell. `lost`: those that the person who saved may not operate any more. */
  detail: { members?: number; sent?: number; left_out?: number; lost?: number; gone?: string[]; manual?: boolean;
    /** Still being sent: a large place goes out in parts. */
    open?: boolean;
    /** Got no command. `by_person` (not counted in it): skipped, because somebody operated them at that time. */
    not_sent?: number; by_person?: number;
    /** Left to a later start that acts for them; not counted in `not_sent`. */
    by_later?: number;
    /** The air conditioners that did not get all that was asked. `other_temperature`: what one of them got instead. */
    climate?: { entity_id: string; name: string; area_name: string | null; no_mode: boolean; other_temperature: number | null; no_temperature: boolean; no_fan: boolean }[];
    /** The time without a connection, when the run was skipped because of it. */
    code?: string;
    away_from?: string | null; away_to?: string | null } | null;
}

/** The same for a saved schedule, with what happened in its last runs. */
export interface SavedTargetNow extends TargetNow {
  kinds: TargetKind[];
  excluded: { registry_id: string; name: string | null }[];
  saved_by: string | null;
  saved_at: string | null;
  runs: TargetRun[];
}

/** The person of the demo. */
export const DEMO_ME = 'joni';
/** Whether the one who saved a target is the person who is here now. */
export const isMine = (savedBy: string | null): boolean => !!savedBy && savedBy === (isApi() ? session.me?.user.username : DEMO_ME);

export const placeKey = (p: PlaceRef): string => `${p.kind}:${p.id}`;

/** The same choice in one order, so that choosing a place, taking it down and choosing it again is not a change. */
export function normalTarget(t: TargetSpec | null | undefined): TargetSpec | null {
  if (!t) return null;
  return { places: [...t.places].map((p) => ({ kind: p.kind, id: p.id })).sort((a, b) => placeKey(a).localeCompare(placeKey(b))), kinds: [...t.kinds].sort(), excluded: [...t.excluded].sort(), slots: [...t.slots],
    climate: t.slots.map((_, i) => plainWish(t.climate?.[i])) };
}

const plainWish = (c: ClimateWish | null | undefined): ClimateWish | null => (c ? { hvac_mode: c.hvac_mode, temperature: c.temperature, fan_mode: c.fan_mode } : null);
export const sameWish = (a: ClimateWish | null | undefined, b: ClimateWish | null | undefined): boolean => JSON.stringify(plainWish(a)) === JSON.stringify(plainWish(b));

export const sameTarget = (a: TargetSpec | null | undefined, b: TargetSpec | null | undefined): boolean => JSON.stringify(normalTarget(a)) === JSON.stringify(normalTarget(b));

const schedulesMock = lazy(() => import('./schedules-mock'));
const demoStore = () => schedulesMock().then((m) => m.demoStore());

/** Every place that the caller may choose, and the kinds. */
export function getTargetPlaces(): Promise<TargetPlaces> {
  return isApi() ? get<TargetPlaces>('schedules/targets/places') : demoStore().then((s) => s.targetPlaces());
}

/** Who a target that is not saved yet would hold. */
export function previewTarget(target: TargetSpec, scheduleId: string | null = null, timeoutMs?: number): Promise<TargetNow> {
  return isApi() ? post<TargetNow>('schedules/targets/preview', { target, schedule_id: scheduleId }, { timeoutMs }) : demoStore().then((s) => s.targetPreview(target));
}

export function getScheduleTarget(id: string): Promise<SavedTargetNow> {
  return isApi() ? get<SavedTargetNow>(`schedules/${encodeURIComponent(id)}/target`) : demoStore().then((s) => s.targetNow(id));
}

/* WIRE-SCHEDULE-TARGETS-2870 (review FE2-14): what the screens read from these routes, compared at compile time with the backend's answers (api/wire-fit.ts). */
export type WireContract = WireFits<
  [
    WireFit<ScheduleTargetsRoutes['GET /api/v1/schedules/targets/places'], TargetPlaces>,
    WireFit<ScheduleTargetsRoutes['POST /api/v1/schedules/targets/preview'], TargetNow>,
    WireFit<ScheduleTargetsRoutes['GET /api/v1/schedules/{schedule_id}/target'], SavedTargetNow>,
  ]
>;

/**
 * CAMWALL-REDESIGN-2630 (owner approved the round-2 mockup on 10.12 at 22:05; the decisions:
 * private/planning/camwall_redesign_r2_2026-12-10/DECISIONS.md). The camera wall's pure logic, no DOM and no Lit, unit-tested in node
 * (tests/unit-camwall-redesign-2630.spec.ts):
 *
 *   - the density keys of the toolbar (question 5 / 6): 12 / 20 / 30 / 42 / "all", up to WALL_PAGE_LIMIT (100) a page - 42 by default on a
 *     large screen, 30 on a laptop, 12 on a phone; the last choice is kept per device (live-wall.ts);
 *   - the three modes of the ONE wall screen (question 3, "ד"): `grid` (A, the regular screen), `focus` (B, "מוקד": one camera large, the
 *     rest around it, the events panel at the side) and `floors` (C, the operator wall: the tiles grouped in a band per floor);
 *   - the focus mode's shape (1+7 / 1+18 / 1+28 / 1+46) and the floors mode's one-column-count-for-every-band chooser;
 *   - the area tree's rows (question 4: a side panel on a wide screen, a dropdown on a laptop and a phone);
 *   - the event marks on a tile (question 8: an orange ring and a small tag for a fresh event).
 */
import type { SubAreaRef } from '../api/sub-areas';
import { withSubAreas, type RoomRow } from '../components/sub-area-rows';
import { COUNT_ALL } from './wall-count';
import { roomKey, subKey } from './wall-filter';
import type { PlaceRow } from './wiskey-stations-logic';

/** The density keys of the regular wall (owner question 5: 42 by default on a large screen). */
export const DENSITY_STEPS: readonly number[] = [12, 20, 30, 42];
/** The most tiles a page may hold (owner question 6, "ב": up to 100 - live video within the quota, the rest refreshing stills). */
export const WALL_PAGE_LIMIT = 100;
/** From this window width a screen is "large": the area tree is a side panel, 42 a page, the focus mode 1+28. */
export const WIDE_MIN = 1600;

export type WallMode = 'grid' | 'focus' | 'floors';
type WallView = 'tiles' | 'list';

/** `ui.wall_mode` / the device's own choice / `?mode=` - anything unknown is the regular grid. */
export function wallModeOf(raw: unknown): WallMode {
  return raw === 'focus' || raw === 'floors' ? raw : 'grid';
}

export function wallViewOf(raw: unknown): WallView {
  return raw === 'list' ? 'list' : 'tiles';
}

/** A boolean setting stored as 'true' / 'false' (or a boolean); anything else = `def`. */
export function flagSetting(raw: unknown, def: boolean): boolean {
  if (raw === true || raw === false) return raw;
  const s = String(raw ?? '').trim().toLowerCase();
  return s === 'true' ? true : s === 'false' ? false : def;
}

// ---------- the regular grid's density ----------

interface DensityKey {
  /** the key's id: the number, or `all` */
  id: string;
  /** the tiles a page shows with it */
  n: number;
  all: boolean;
}

/** The density keys for `total` cameras under the page maximum `max`: the steps under the total, then "all" while every camera fits one page,
 * else the maximum itself (the cameras then page). No camera: no key. */
export function densityKeys(total: number, max: number): DensityKey[] {
  const limit = Math.max(1, Math.min(WALL_PAGE_LIMIT, Math.floor(max) || WALL_PAGE_LIMIT));
  if (!(total > 0)) return [];
  const keys: DensityKey[] = DENSITY_STEPS.filter((n) => n < total && n <= limit).map((n) => ({ id: String(n), n, all: false }));
  if (total <= limit) keys.push({ id: 'all', n: total, all: true });
  else if (!keys.some((k) => k.n === limit)) keys.push({ id: String(limit), n: limit, all: false });
  return keys;
}

/** The density a device starts with when it has no choice of its own and the installation set none (`ui.wall_count` 0 = automatic). */
export function defaultDensity(width: number, phone: boolean): number {
  if (phone) return 12;
  return width >= WIDE_MIN ? 42 : 30;
}

/** A stored count (this device's last choice, the installation's `ui.wall_count`): `all`, or a whole number 1-100; 0 = none usable. */
export function parseDensity(raw: string | number | null | undefined): number {
  if (raw === 'all') return COUNT_ALL;
  const n = Number(raw ?? 0);
  return Number.isInteger(n) && n >= 1 && n <= WALL_PAGE_LIMIT ? n : 0;
}

/** The key a count marks: "all" (or the maximum) for the whole wall, else the smallest key that holds the count (a stored 16 of an older
 * version marks 20, a stored 48 marks 42's successor). Nothing is written back. */
export function densityKeyId(count: number, total: number, max: number): string {
  const keys = densityKeys(total, max);
  if (!keys.length) return '';
  if (count === COUNT_ALL || count >= total) return keys[keys.length - 1].id;
  return (keys.find((k) => k.n >= count) ?? keys[keys.length - 1]).id;
}

/** The tiles a page of the regular wall shows for a count: the marked key's size. */
export function densityPageSize(count: number, total: number, max: number): number {
  const id = densityKeyId(count, total, max);
  const key = densityKeys(total, max).find((k) => k.id === id);
  return key ? key.n : Math.max(1, Math.min(total, max));
}

// ---------- the focus mode (B) ----------

/** The focus mode's keys: one camera in focus plus N around it (1+7 ... 1+46). */
export const FOCUS_STEPS: readonly number[] = [7, 18, 28, 46];
/** The phone's focus page: the focus on top, six tiles under it. */
export const FOCUS_PHONE = 6;

interface FocusShape {
  /** the grid's columns and rows */
  cols: number;
  rows: number;
  /** the columns and rows the focus tile spans (at the grid's start) */
  fc: number;
  fr: number;
}

/** The grid of a focus page: `cols` x `rows` cells, the focus tile spanning `fc` x `fr` of them, exactly `n` small tiles around it. */
export function focusShape(n: number, phone: boolean): FocusShape {
  if (phone) return { cols: 2, rows: 5, fc: 2, fr: 2 };
  const table: Record<number, FocusShape> = {
    7: { cols: 4, rows: 4, fc: 3, fr: 3 },
    18: { cols: 6, rows: 5, fc: 4, fr: 3 },
    28: { cols: 8, rows: 6, fc: 5, fr: 4 },
    46: { cols: 10, rows: 7, fc: 6, fr: 4 },
  };
  return table[focusKey(n)];
}

/** The focus key a count marks: the nearest of FOCUS_STEPS (a count of the regular wall carries over as the closest focus page). */
export function focusKey(n: number): number {
  let best = FOCUS_STEPS[0];
  for (const s of FOCUS_STEPS) if (Math.abs(s - n) < Math.abs(best - n)) best = s;
  return best;
}

export function defaultFocus(width: number, phone: boolean): number {
  if (phone) return FOCUS_PHONE;
  return width >= WIDE_MIN ? 28 : 18;
}

/** The camera in focus: the one chosen (still on the list), else the one with the latest event, else the first that is online, else the
 * first. null when there is none. */
export function pickFocus<T extends { id: string; status: string }>(cams: readonly T[], chosen: string, latestEventCam = ''): T | null {
  return cams.find((c) => c.id === chosen) ?? cams.find((c) => c.id === latestEventCam) ?? cams.find((c) => c.status === 'online') ?? cams[0] ?? null;
}

// ---------- the floors mode (C) ----------

export type FloorsPer = 'one' | 'two' | 'all';

export function floorsPerOf(raw: unknown, width: number, phone: boolean): FloorsPer {
  if (phone) return 'one';
  if (raw === 'one' || raw === 'two' || raw === 'all') return raw;
  return width >= WIDE_MIN ? 'all' : 'two';
}

export const floorsPerPage = (per: FloorsPer, groups: number): number => (per === 'one' ? 1 : per === 'two' ? 2 : Math.max(1, groups));

/** The cameras grouped by their first floor, in the floors' order; the cameras on no floor last (id `NO_FLOOR`). Empty groups are left out. */
export const NO_FLOOR = '-';
export function floorGroups<T extends { floor_ids?: string[] }>(cams: readonly T[], floors: readonly { id: string; name: string }[], noFloorName: string): { id: string; name: string; cams: T[] }[] {
  const known = new Set(floors.map((f) => f.id));
  const groups = floors.map((f) => ({ id: f.id, name: f.name, cams: cams.filter((c) => (c.floor_ids ?? []).find((id) => known.has(id)) === f.id) }));
  const none = cams.filter((c) => !(c.floor_ids ?? []).some((id) => known.has(id)));
  if (none.length) groups.push({ id: NO_FLOOR, name: noFloorName, cams: none });
  return groups.filter((g) => g.cams.length);
}

/** The floors mode's pages: `per` floors a page (0 = all of them), never more than `limit` tiles a page - a floor that would overflow a page
 * starts the next one, and a floor larger than `limit` is split into parts of `limit` (each part its own page, named "x (1/2)"). */
export function floorPages<T>(groups: readonly { id: string; name: string; cams: T[] }[], per: number, limit = WALL_PAGE_LIMIT): { id: string; name: string; cams: T[] }[][] {
  const parts = groups.flatMap((g) => {
    if (g.cams.length <= limit) return [g];
    const n = Math.ceil(g.cams.length / limit);
    return Array.from({ length: n }, (_, i) => ({ id: g.id, name: `${g.name} (${i + 1}/${n})`, cams: g.cams.slice(i * limit, i * limit + limit) }));
  });
  const max = per > 0 ? per : Infinity;
  const pages: { id: string; name: string; cams: T[] }[][] = [];
  let cur: { id: string; name: string; cams: T[] }[] = [];
  let tiles = 0;
  for (const g of parts) {
    if (cur.length && (cur.length >= max || tiles + g.cams.length > limit)) {
      pages.push(cur);
      cur = [];
      tiles = 0;
    }
    cur.push(g);
    tiles += g.cams.length;
  }
  if (cur.length) pages.push(cur);
  return pages;
}

/** One column count for every band of a floors page (the tiles are the same size on every floor), and each band's rows: the count whose
 * tiles come closest to 16:9 in the room (`w` x `h`), a little against empty cells. `bandPad` is a band's own height around its tiles,
 * `bandGap` the gap between bands, `headW` the band's name column (0 on a phone, where the name is a line above the tiles). */
export function floorBands(counts: readonly number[], w: number, h: number, o: { gap: number; bandGap: number; bandPad: number; headW: number; headH?: number; minCols?: number; maxCols?: number }): { cols: number; rows: number[] } {
  const bands = counts.length;
  if (!bands) return { cols: 1, rows: [] };
  const minCols = o.minCols ?? 3;
  const maxCols = o.maxCols ?? 18;
  const tw0 = w - o.headW;
  let best = { cols: minCols, rows: counts.map((n) => Math.ceil(n / minCols)), score: Infinity };
  for (let cols = minCols; cols <= maxCols; cols++) {
    const rows = counts.map((n) => Math.max(1, Math.ceil(n / cols)));
    const total = rows.reduce((a, b) => a + b, 0);
    const th = (h - (bands - 1) * o.bandGap - bands * (o.bandPad + (o.headH ?? 0)) - (total - bands) * o.gap) / total;
    const tw = (tw0 - o.gap * (cols - 1)) / cols;
    if (th <= 0 || tw <= 0) continue;
    const empty = rows.reduce((a, r, i) => a + (r * cols - counts[i]), 0);
    const score = Math.abs(Math.log(tw / th / (16 / 9))) + empty * 0.004;
    if (score < best.score) best = { cols, rows, score };
  }
  return { cols: best.cols, rows: best.rows };
}

// ---------- the area tree ----------

interface TreeCamera {
  status: string;
  recorder_id: string;
  floor_ids?: string[];
  room_id?: string | null;
}

/** WALL-ROOMS-2630: a room of the cameras list (`CameraList.rooms`, the area registry's order). */
interface WallRoom {
  id: string;
  name: string;
  floor_id?: string | null;
  /** FLOOR-SUBAREAS-2850: the sub-area the room is in, on the floor of the home system. */
  sub_area?: SubAreaRef | null;
}

const dotOf = (list: readonly TreeCamera[]): PlaceRow['dot'] => (!list.length ? null : list.every((c) => c.status === 'online') ? 'live' : list.some((c) => c.status === 'online') ? 'mixed' : 'off');

/** The tree's rows: "all" (every camera), then each floor that holds a camera, with its count and a state dot (all online / some / none).
 * WALL-ROOMS-2630: a floor whose cameras are in rooms is a foldable row with one row per room under it (the cameras of that room placed
 * on that floor; a camera of the floor in no room is counted on the floor only); a floor without rooms stays the flat row it was.
 * After the floors: one top-level row per room that has cameras on no listed floor (a site whose cameras are not on the map gets its
 * tree from these). `collapsed` = the rows the viewer turned over (a folded floor, an opened sub-area); 'open' = all of them open, for a picker.
 * A room row's id is its filter value (wall-filter.ts `roomKey`).
 * FLOOR-SUBAREAS-2850: rooms of a sub-area stand under it, on each of our floors they fall on (`subKey`). */
export function wallTreeRows(cams: readonly TreeCamera[], floors: readonly { id: string; name: string }[], allName: string, rooms: readonly WallRoom[] = [], collapsed: ReadonlySet<string> | 'open' = new Set()): PlaceRow[] {
  const rows: PlaceRow[] = [{ id: 'all', kind: 'all', name: allName, depth: 0, count: cams.length, dot: null }];
  const floorIds = new Set(floors.map((f) => f.id));
  for (const f of floors) {
    const inF = cams.filter((c) => (c.floor_ids ?? []).includes(f.id));
    if (!inF.length) continue;
    const inRooms = rooms.map((r) => ({ r, list: inF.filter((c) => c.room_id === r.id) })).filter((x) => x.list.length);
    if (!inRooms.length) {
      rows.push({ id: f.id, kind: 'area', name: f.name, depth: 0, count: inF.length, dot: dotOf(inF) });
      continue;
    }
    const open = collapsed === 'open' || !collapsed.has(f.id);
    rows.push({ id: f.id, kind: 'floor', name: f.name, depth: 0, count: inF.length, dot: dotOf(inF), open });
    if (open) rows.push(...withSubAreas(inRooms.map(({ r, list }) => ({ row: { id: roomKey(f.id, r.id), kind: 'area', name: r.name, depth: 1, count: list.length, dot: dotOf(list) }, sub: r.sub_area })), collapsed, (s) => subKey(f.id, s.sub_area_id)));
  }
  const offFloor: RoomRow[] = [];
  for (const r of rooms) {
    const list = cams.filter((c) => c.room_id === r.id && !(c.floor_ids ?? []).some((id) => floorIds.has(id)));
    if (list.length) offFloor.push({ row: { id: roomKey('', r.id), kind: 'area', name: r.name, depth: 0, count: list.length, dot: dotOf(list) }, sub: r.sub_area });
  }
  return [...rows, ...withSubAreas(offFloor, collapsed, (s) => subKey('', s.sub_area_id))];
}

/** The tree / the area dropdown are worth showing: two or more floors, two or more recorders, or (WALL-ROOMS-2630) two or more rooms -
 * a site whose cameras are not on the map still gets the tree. */
export const treeUseful = (floors: number, recorders: number, rooms = 0): boolean => floors >= 2 || recorders >= 2 || rooms >= 2;

// ---------- event marks ----------

/** `ui.wall_event_marks`: minutes an event marks its tile (an orange ring and a small tag); 0 = off. */
export function eventMarkMinutes(raw: unknown): number {
  const n = typeof raw === 'number' ? raw : Number(String(raw ?? '').trim() || NaN);
  return Number.isFinite(n) ? Math.min(120, Math.max(0, Math.round(n))) : 15;
}

interface MarkEvent {
  camera_id: string | null;
  occurred_at: string;
  type: string;
}

/** The latest fresh event per camera: within `minutes` of `now` (ms), not a disconnection (the tile already says that), not in the future. */
export function freshMarks<T extends MarkEvent>(events: readonly T[], now: number, minutes: number): Map<string, T> {
  const out = new Map<string, T>();
  if (!(minutes > 0)) return out;
  const from = now - minutes * 60_000;
  for (const e of events) {
    if (!e.camera_id || e.type === 'offline') continue;
    const t = Date.parse(e.occurred_at);
    if (!Number.isFinite(t) || t < from || t > now + 60_000) continue;
    const had = out.get(e.camera_id);
    if (!had || Date.parse(had.occurred_at) < t) out.set(e.camera_id, e);
  }
  return out;
}

/** The wall's page maximum (`ui.wall_layout_max`, 4-100, 100 by default) - any number, not snapped to a ladder step. */
export function wallMaxOf(raw: unknown): number {
  const n = typeof raw === 'number' ? raw : Number(String(raw ?? '').trim() || NaN);
  return Number.isFinite(n) ? Math.min(WALL_PAGE_LIMIT, Math.max(4, Math.round(n))) : WALL_PAGE_LIMIT;
}

/** The rows of the list view that fit the room without a scroll (the header row included), at least one: the first guess, before rows are drawn. */
export const listRowsFit = (roomH: number, rowH: number, headH: number): number => Math.max(1, Math.floor((roomH - headH) / rowH));

/** `ui.wall_arrival_badge`: the "how the video arrives" badge on a wall tile - `issue` (default: only when there is a problem) | `always`. */
export const wallArrivalForm = (raw: unknown): 'issue' | 'short' => (raw === 'always' ? 'short' : 'issue');

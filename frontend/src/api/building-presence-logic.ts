/**
 * BUILDING-PRESENCE-2271: the pure rules of the building-presence chip and the settings card (no DOM, unit-tested).
 * Green is reserved for status: only an occupied building is `ok`; empty and unknown are neutral.
 */
import { uiLocale } from '../i18n/locale';
import { BP } from '../i18n/building-presence';
import {
  CARD_CHOICES, EMPTY_RANGE, HOLD_RANGE, RETENTION_RANGE,
  type AreaPresence, type BuildingPresenceSettings, type BuildingSnapshot, type CardAllEmpty, type CardDetails, type CardEmptyRooms, type CardStyle, type PresenceCandidate,
} from './building-presence';

interface ChipView { show: boolean; tone: 'ok' | 'neutral'; text: string }

/** FIX-FE2-2570 (review FE2-06): the installation's IANA zone the server sent with the answer (`time_zone`); Asia/Jerusalem only when an
 * older server did not send it. Every formatter below defaults to it, so no caller shows "empty since HH:MM" on a fixed zone. */
export const zoneOf = (s: { time_zone?: string } | null | undefined): string => (s?.time_zone && validZone(s.time_zone) ? s.time_zone : 'Asia/Jerusalem');
function validZone(z: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: z });
    return true;
  } catch {
    return false;
  }
}

/** Local clock text (HH:MM, 24 h) of an ISO instant in the given zone; '' for anything unparsable. */
export function clockText(iso: string | null | undefined, zone = 'Asia/Jerusalem'): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat(uiLocale(), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: zone }).format(d);
}

/** Nothing at all unless the server says sensors are tagged (`configured`); a stale or unknown answer never reads as empty. */
export function chipView(s: BuildingSnapshot | null | undefined, zone = zoneOf(s)): ChipView {
  if (!s || !s.configured) return { show: false, tone: 'neutral', text: '' };
  if (s.settings?.home_display === 'card' || s.settings?.home_display === 'off') return { show: false, tone: 'neutral', text: '' };
  if (s.status === 'occupied') {
    const n = s.occupied_rooms ?? 0;
    return { show: true, tone: 'ok', text: n > 0 ? `${BP.occupied} · ${BP.occupiedRooms(n)}` : BP.occupied };
  }
  if (s.status === 'clear') {
    const at = clockText(s.empty_since, zone);
    return { show: true, tone: 'neutral', text: at ? BP.emptySince(at) : BP.empty };
  }
  return { show: true, tone: 'neutral', text: BP.unknown };
}

/** The chip's polling gap: a quiet 30 s while visible. */
export const POLL_MS = 30_000;
/** FIX-FE2-2570 (review FE2-12): how many reads in a row may fail before the last answer is no longer shown (3 x POLL_MS = 90 s). */
export const STALE_FAILS = 3;
/** The snapshot a view keeps after `fails` failed reads in a row: the last one for a moment, then none (nothing is shown, nothing invented). */
export const keptSnapshot = <T>(last: T | null, fails: number): T | null => (fails >= STALE_FAILS ? null : last);
/** FIX-FE3-2571 (FE3-16): one read of the home presence card, folded in: a success resets the count; a failure keeps the last answer only
 * until STALE_FAILS failures in a row (the chip's rule, FE2-12). */
export function presenceAfterRead<T>(st: { snap: T | null; fails: number }, read: { ok: true; snap: T } | { ok: false }): { snap: T | null; fails: number } {
  if (read.ok) return { snap: read.snap, fails: 0 };
  const fails = st.fails + 1;
  return { snap: keptSnapshot(st.snap, fails), fails };
}

export interface SettingsProblem { field: 'hold_seconds' | 'empty_minutes' | 'retention_days'; }

/** Whole numbers inside the server's ranges, or the first field that is not. */
export function settingsProblem(s: Pick<BuildingPresenceSettings, 'hold_seconds' | 'empty_minutes'> & Partial<BuildingPresenceSettings>): SettingsProblem | null {
  const ok = (v: unknown, lo: number, hi: number) => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
  if (!ok(s.hold_seconds, HOLD_RANGE.min, HOLD_RANGE.max)) return { field: 'hold_seconds' };
  if (!ok(s.empty_minutes, EMPTY_RANGE.min, EMPTY_RANGE.max)) return { field: 'empty_minutes' };
  if (s.retention_days !== undefined && !ok(s.retention_days, RETENTION_RANGE.min, RETENTION_RANGE.max)) return { field: 'retention_days' };
  return null;
}

/** The ids of the tagged candidates after one toggle (sorted; a toggle for an unknown id changes nothing). */
export function toggledTags(list: readonly PresenceCandidate[], entityId: string, on: boolean): string[] {
  const ids = new Set(list.filter((c) => c.tagged).map((c) => c.entity_id));
  if (list.some((c) => c.entity_id === entityId)) {
    if (on) ids.add(entityId);
    else ids.delete(entityId);
  }
  return [...ids].sort();
}

export type SensorFilter = 'all' | 'tagged' | 'untagged';

/** The settings table's rows for a filter: tagged first (by room, then name), the rest after. */
export function filterSensors(list: readonly PresenceCandidate[], f: SensorFilter): PresenceCandidate[] {
  const keep = list.filter((c) => (f === 'tagged' ? c.tagged : f === 'untagged' ? !c.tagged : true));
  const room = (c: PresenceCandidate) => c.area_name ?? '\uffff';
  return [...keep].sort((a, b) => Number(b.tagged) - Number(a.tagged) || room(a).localeCompare(room(b), 'he') || a.name.localeCompare(b.name, 'he'));
}

/** One page of a list (1-based, clamped); `pages` is at least 1. The table pages instead of scrolling (no scrolling in control screens). */
export function pageSlice<T>(items: readonly T[], page: number, size: number): { items: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(items.length / Math.max(1, size)));
  const p = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  return { items: items.slice((p - 1) * size, p * size), page: p, pages };
}

interface CardRoom { name: string; text: string; tone: 'ok' | 'neutral' | 'unknown' }
interface CardView { show: boolean; tone: 'ok' | 'neutral'; big: string; sub: string; rooms: CardRoom[] }

/** The overview card (display = card): the state word, one quiet line and the rooms with a sensor. Nothing unless the server says configured. */
export function cardView(s: BuildingSnapshot | null | undefined, zone = zoneOf(s)): CardView {
  const none: CardView = { show: false, tone: 'neutral', big: '', sub: '', rooms: [] };
  if (!s || !s.configured || s.settings?.home_display !== 'card') return none;
  const rooms = (s.rooms ?? []).filter((r) => r.name);
  const placed = rooms.length;
  const rows: CardRoom[] = rooms.map((r) => ({
    name: r.name ?? '',
    tone: r.status === 'occupied' ? 'ok' : r.status === 'clear' ? 'neutral' : 'unknown',
    text: r.status === 'occupied' ? BP.occupied : r.status === 'clear' ? (clockText(r.empty_since, zone) ? BP.emptySince(clockText(r.empty_since, zone)) : BP.empty) : BP.unknown,
  }));
  if (s.status === 'occupied') return { show: true, tone: 'ok', big: BP.occupied, sub: BP.cardSub(s.occupied_rooms ?? 0, placed), rooms: rows };
  if (s.status === 'clear') return { show: true, tone: 'neutral', big: BP.empty, sub: BP.cardAllEmpty(placed), rooms: rows };
  return { show: true, tone: 'neutral', big: BP.unknown, sub: BP.cardNoInfo, rooms: rows };
}

/** PRESENCE-2280: whether the home presence widget exists at all (enabled + configured + display "card"; the caller's permission is checked by the screen).
 * PRESENCE-COMPACT-2310: and the card style is not "off" (no card, the map only). */
export const presenceWidgetAvailable = (s: BuildingSnapshot | null | undefined): boolean => cardView(s).show && cardOptions(s?.settings).style !== 'off';

// ---- PRESENCE-COMPACT-2310: the compact home card (round-9 mockup, owner answers 31.10) ----

interface CardOptions { style: CardStyle; emptyRooms: CardEmptyRooms; details: CardDetails; allEmpty: CardAllEmpty }

const pick = <T extends string>(list: readonly T[], v: unknown): T => (list.includes(v as T) ? (v as T) : list[0]);

/** The card's four display options from the settings; a missing or unknown value is the default (the first choice). */
export function cardOptions(s: Partial<BuildingPresenceSettings> | null | undefined): CardOptions {
  return {
    style: pick(CARD_CHOICES.card_style, s?.card_style),
    emptyRooms: pick(CARD_CHOICES.card_empty_rooms, s?.card_empty_rooms),
    details: pick(CARD_CHOICES.card_details, s?.card_details),
    allEmpty: pick(CARD_CHOICES.card_all_empty, s?.card_all_empty),
  };
}

export interface CompactRoom { name: string; tone: 'ok' | 'neutral' | 'unknown'; title: string }
interface CompactFloor { name: string; on: number; of: number }
export interface CompactView {
  show: boolean;
  tone: 'ok' | 'clear' | 'unknown';
  word: string;
  /** "2 מתוך 5 חדרים" / "כל 5 החדרים ריקים" / "החיישנים לא מדווחים". */
  sub: string;
  /** The update time (HH:MM) or ''. */
  at: string;
  opts: CardOptions;
  /** The rooms with a sensor. */
  of: number;
  /** The active rooms, by name. */
  active: CompactRoom[];
  /** Empty (grey) then unknown rooms - only with "show empty rooms" and never beside the "last emptied" line. */
  others: CompactRoom[];
  /** All empty + "last": "<room> · ריק מ־HH:MM" (the room that emptied last); '' otherwise. */
  last: string;
  /** PRESENCE-COUNT-2400: the parts of `last` (the room and its HH:MM), null when there is no "last" line. */
  lastRoom: { name: string; at: string } | null;
  /** The "floors" style: one bar per floor, the most active first (a building without floors is one bar). */
  floors: CompactFloor[];
  /** Details inline (and the empty rooms are not pills): one quiet line of the empty / unknown names; '' otherwise. */
  rest: string;
  /** The tooltip: the update time, then the empty and the unknown names (capped with +N). */
  tip: string;
  /** PRESENCE-COUNT-2400: every room for the tick bar - the active ones, then the unknown ones, then the empty ones (each by name). */
  ticks: CompactRoom[];
  /** PRESENCE-COUNT-2400: the floors in the server's order (not by activity) for the large card's quiet floor line. */
  floorOrder: CompactFloor[];
  /** Whether any room names a floor (a building without floors has no floor line). */
  hasFloors: boolean;
}

// ---- PRESENCE-COUNT-2400: the "count and names" card (round-16 direction A, owner answers round 18, Q25-27) ----

/** One tick a room up to this many rooms; above it the bar is one share (owner answer 27 א). */
export const TICK_CAP = 40;
/** Active names handed to the names line (the line ends in an ellipsis; the rest count as "+N"). */
export const COUNT_NAMES = 8;
/** Floors in the large card's floor line before "+N קומות". */
export const COUNT_FLOORS = 5;
/** Active names in the count line's tooltip before "+N". */
const TITLE_NAMES = 30;

/** A room name isolated for the Hebrew line (FSI ... PDI - what <bdi> does, as text): a Latin name keeps its place, and the line stays ONE text
 * run, so a long list ends in the line's own ellipsis instead of name boxes running past the card. */
export const isolate = (s: string) => `\u2068${s}\u2069`;

interface CountBar {
  /** 'ticks' = one tick a room (at most TICK_CAP); 'share' = one bar filled to `pct`; 'none' = no room with a sensor. */
  kind: 'ticks' | 'share' | 'none';
  ticks: { tone: 'on' | 'off' | 'unk'; title: string }[];
  pct: number;
  title: string;
}

interface CountView {
  /** The big number: the active rooms ("–" while the sensors do not report). */
  num: string;
  /** "/5" beside it ('' when no room has a sensor). */
  of: string;
  /** "חדרים פעילים" / "חדר פעיל" / "המבנה ריק" / "אין מידע מהחיישנים". */
  word: string;
  /** The active names drawn and the count of the rest. */
  names: string[];
  more: number;
  /** The names line as one text run: the drawn names (each isolated) joined by " · ", then "+N". */
  line: string;
  /** The quiet line in place of the names: "<room> · ריק מ־HH:MM" / "כל 5 החדרים ריקים" / "החדרים יופיעו כשהחיישנים ידווחו"; '' while rooms are active. */
  quiet: string;
  /** Muted names after the active ones (with "show empty rooms" or details inline); '' otherwise. */
  extra: string;
  /** The tooltip of the count line: the active names, then the update time and the empty / unknown names. */
  title: string;
  /** What a screen reader hears for the number: "2 מתוך 5 חדרים פעילים". */
  aria: string;
  bar: CountBar;
  /** The large card's floor line ("קרקע 1/1 · קומה 2 1/2"), empty without floors. */
  floors: CompactFloor[];
  moreFloors: number;
  /** The floor line as one text run ('' without floors). */
  floorLine: string;
}

/** What the "count and names" card draws, from the compact view (pure; the widget only lays it out). */
export function countView(v: CompactView): CountView {
  const n = v.active.length;
  const num = v.tone === 'unknown' ? '–' : BP.count(n);
  const of = v.of ? `/${BP.count(v.of)}` : '';
  const word = v.tone === 'ok' ? BP.countWord(n) : v.tone === 'clear' ? (v.of ? BP.countEmpty : BP.cardAllEmpty(0)) : BP.countUnknown;
  const drawn = v.tone === 'ok' ? v.active.slice(0, COUNT_NAMES).map((r) => r.name) : [];
  const more = v.tone === 'ok' ? Math.max(0, n - drawn.length) : 0;
  const quiet = v.tone === 'ok' ? '' : v.tone === 'clear' ? (v.lastRoom ? BP.lastEmpty(isolate(v.lastRoom.name), v.lastRoom.at) : v.of ? BP.cardAllEmpty(v.of) : '') : BP.countUnknownSub;
  const line = [...drawn.map(isolate), ...(more ? [BP.plus(more)] : [])].join(' · ');
  // the muted rest after the names: only with "show empty rooms" or details inline (the default keeps them in the tooltip and the ticks)
  const empty = v.ticks.filter((r) => r.tone === 'neutral');
  const unknown = v.ticks.filter((r) => r.tone === 'unknown');
  const extra = v.tone === 'ok' && (v.opts.emptyRooms === 'show' || v.opts.details === 'inline')
    ? [empty.length ? `${BP.emptyNames}: ${names(empty, REST_NAMES)}` : '', unknown.length ? `${BP.unknownNames}: ${names(unknown, REST_NAMES)}` : ''].filter(Boolean).join(' · ')
    : '';
  const activeLine = v.tone === 'ok' ? names(v.active, TITLE_NAMES) : '';
  const title = [activeLine, v.tip].filter(Boolean).join('\n');
  const aria = v.tone === 'unknown' ? BP.countUnknown : v.of ? BP.countAria(n, v.of) : word;
  let bar: CountBar;
  if (!v.of) bar = { kind: 'none', ticks: [], pct: 0, title: '' };
  else if (v.of > TICK_CAP) {
    const pct = Math.round((n / v.of) * 100);
    bar = { kind: 'share', ticks: [], pct, title: BP.countShare(n, v.of, pct) };
  } else {
    bar = { kind: 'ticks', pct: 0, title: '', ticks: v.ticks.map((r) => ({ tone: r.tone === 'ok' ? 'on' : r.tone === 'unknown' ? 'unk' : 'off', title: r.title })) };
  }
  const floors = v.hasFloors ? v.floorOrder.slice(0, COUNT_FLOORS) : [];
  const moreFloors = v.hasFloors ? Math.max(0, v.floorOrder.length - floors.length) : 0;
  const floorLine = [...floors.map((f) => `${isolate(f.name)} ${BP.count(f.on)}/${BP.count(f.of)}`), ...(moreFloors ? [BP.moreFloors(moreFloors)] : [])].join('  ·  ');
  return { num, of, word, names: drawn, more, line, quiet, extra, title, aria, bar, floors, moreFloors, floorLine };
}

const TIP_NAMES = 12;
const REST_NAMES = 4;

function names(list: readonly CompactRoom[], cap: number): string {
  const head = list.slice(0, cap).map((r) => r.name).join(', ');
  return list.length > cap ? `${head} ${BP.plus(list.length - cap)}` : head;
}

/** Everything the compact card draws. `show` is false unless the widget exists (see `presenceWidgetAvailable`). */
export function compactView(s: BuildingSnapshot | null | undefined, zone = zoneOf(s)): CompactView {
  const opts = cardOptions(s?.settings);
  const base: CompactView = { show: false, tone: 'unknown', word: '', sub: '', at: '', opts, of: 0, active: [], others: [], last: '', lastRoom: null, floors: [], rest: '', tip: '', ticks: [], floorOrder: [], hasFloors: false };
  if (!s || !presenceWidgetAvailable(s)) return base;
  const rooms = (s.rooms ?? []).filter((r) => r.name);
  const byName = (a: CompactRoom, b: CompactRoom) => a.name.localeCompare(b.name, 'he');
  const toRoom = (r: (typeof rooms)[number]): CompactRoom => {
    const name = r.name ?? '';
    const since = clockText(r.empty_since, zone);
    const text = r.status === 'occupied' ? BP.occupied : r.status === 'clear' ? (since ? BP.emptySince(since) : BP.empty) : BP.unknown;
    return { name, tone: r.status === 'occupied' ? 'ok' : r.status === 'clear' ? 'neutral' : 'unknown', title: `${name} · ${text}` };
  };
  const active = rooms.filter((r) => r.status === 'occupied').map(toRoom).sort(byName);
  const empty = rooms.filter((r) => r.status === 'clear').map(toRoom).sort(byName);
  const unknown = rooms.filter((r) => r.status !== 'occupied' && r.status !== 'clear').map(toRoom).sort(byName);
  const of = rooms.length;
  const at = clockText(s.at, zone);
  const tone: CompactView['tone'] = s.status === 'occupied' ? 'ok' : s.status === 'clear' ? 'clear' : 'unknown';
  const word = tone === 'ok' ? BP.occupied : tone === 'clear' ? BP.empty : BP.unknown;
  const sub = tone === 'ok' ? BP.stripSub(s.occupied_rooms ?? active.length, of) : tone === 'clear' ? BP.cardAllEmpty(of) : BP.cardNoInfo;
  let last = '';
  let lastRoom: CompactView['lastRoom'] = null;
  if (tone === 'clear' && opts.allEmpty === 'last') {
    const timed = rooms.filter((r) => r.status === 'clear' && clockText(r.empty_since, zone));
    timed.sort((a, b) => Date.parse(b.empty_since ?? '') - Date.parse(a.empty_since ?? ''));
    if (timed[0]) {
      lastRoom = { name: timed[0].name ?? '', at: clockText(timed[0].empty_since, zone) };
      last = BP.lastEmpty(lastRoom.name, lastRoom.at);
    }
  }
  const others = opts.emptyRooms === 'show' && !last ? [...empty, ...unknown] : [];
  // floors in the order the rooms come (the server sorts them), the most active first; a stable sort keeps that order on a tie
  const hasFloors = rooms.some((r) => r.floor);
  const floors: CompactFloor[] = [];
  for (const r of rooms) {
    const name = hasFloors ? r.floor || BP.noFloor : BP.wholeBuilding;
    let f = floors.find((x) => x.name === name);
    if (!f) floors.push((f = { name, on: 0, of: 0 }));
    f.of++;
    if (r.status === 'occupied') f.on++;
  }
  const floorOrder = floors.map((f) => ({ ...f }));
  floors.sort((a, b) => b.on - a.on);
  const tipLines = [at ? BP.updated(at) : '', empty.length ? `${BP.emptyNames}: ${names(empty, TIP_NAMES)}` : '', unknown.length ? `${BP.unknownNames}: ${names(unknown, TIP_NAMES)}` : ''];
  const rest = opts.details === 'inline' && opts.emptyRooms === 'hide' && tone === 'ok'
    ? [empty.length ? `${BP.emptyNames}: ${names(empty, REST_NAMES)}` : '', unknown.length ? `${BP.unknownNames}: ${names(unknown, REST_NAMES)}` : ''].filter(Boolean).join(' · ')
    : '';
  return {
    show: true, tone, word, sub, at, opts, of, active, others, last, lastRoom, floors, rest, tip: tipLines.filter(Boolean).join('\n'),
    ticks: [...active, ...unknown, ...empty], floorOrder, hasFloors,
  };
}

/** PRESENCE-COMPACT-2310 (answer 4): the area window's quiet part of the sub-line - "פעיל" / "ריק מ־HH:MM" / "אין מידע". Shown while tracking
 * is on and the room has a tagged sensor; the map's own switch does not hide it (it is not the map). */
export function areaPresence(s: BuildingSnapshot | null | undefined, areaId: string | null | undefined, zone = zoneOf(s)): { text: string; tone: 'ok' | 'clear' | 'unknown' } | null {
  if (!s || !s.configured || !areaId) return null;
  const r = (s.rooms ?? []).find((x) => x.area_id === areaId);
  if (!r) return null;
  if (r.status === 'occupied') return { text: BP.occupied, tone: 'ok' };
  if (r.status === 'clear') {
    const at = clockText(r.empty_since, zone);
    return { text: at ? BP.emptySince(at) : BP.empty, tone: 'clear' };
  }
  return { text: BP.unknown, tone: 'unknown' };
}

/**
 * The plan map's chip of one room: "פעיל" / "ריק מ־HH:MM" / "אין מידע" (a room whose sensor does not report). Null when the master switch or
 * the map option is off, when nothing is configured, or when no tagged sensor sits in the room. No legend filter (owner decision): the list is
 * in the settings only.
 */
export function zoneChip(s: BuildingSnapshot | null | undefined, areaId: string | null | undefined, zone = zoneOf(s)): string | null {
  if (!s || !s.configured || s.settings?.map_tint === false || !areaId) return null;
  const r = (s.rooms ?? []).find((x) => x.area_id === areaId);
  if (!r) return null;
  if (r.status === 'occupied') return BP.occupied;
  if (r.status === 'clear') return clockText(r.empty_since, zone) ? BP.emptySince(clockText(r.empty_since, zone)) : BP.empty;
  return BP.unknown;
}

/** The occupancy tone of one room for the plan map (same rules as `zoneChip`): drives the chip's look and the green tint of an active room. */
export function zoneTone(s: BuildingSnapshot | null | undefined, areaId: string | null | undefined): 'occupied' | 'clear' | 'unknown' | null {
  if (!s || !s.configured || s.settings?.map_tint === false || !areaId) return null;
  const r = (s.rooms ?? []).find((x) => x.area_id === areaId);
  if (!r) return null;
  return r.status === 'occupied' ? 'occupied' : r.status === 'clear' ? 'clear' : 'unknown';
}

/** Candidates grouped by room (area name), rooms alphabetical, the unplaced last (kept for the unit spec and any list that groups). */
export function groupByRoom(list: readonly PresenceCandidate[]): { room: string; items: PresenceCandidate[] }[] {
  const by = new Map<string, PresenceCandidate[]>();
  for (const c of list) {
    const key = c.area_name || '';
    by.set(key, [...(by.get(key) ?? []), c]);
  }
  return [...by.entries()]
    .sort(([a], [b]) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b, 'he')))
    .map(([room, items]) => ({ room: room || BP.noRoom, items }));
}

// ---- AREA-PRESENCE-LINE-2351: the area screen's presence line ----

export interface AreaLineView {
  show: boolean;
  /** ok = someone is there (an occupied room or a person placed in it); quiet otherwise. Green is reserved for that state only. */
  tone: 'ok' | 'quiet';
  /** The sensor word ("פעיל" / "ריק מ־HH:MM" / "אין מידע") or ''. */
  room: string;
  /** "דנה, יוסי ועוד 2" / "3 אנשים" / "אין נוכחים" / '' (no people part). */
  people: string;
  /** The names drawn (each in its own bdi); empty for counts only. */
  names: string[];
  /** People beyond the drawn names ("ועוד N"). */
  rest: number;
  /** The tooltip: every name the server sent (a long line ends in an ellipsis on screen). */
  title: string;
}

/** Names drawn inline before "ועוד N" (the rest are in the tooltip). */
export const AREA_LINE_NAMES = 3;

/** What the area line draws. Nothing unless the administrator switched the line on and the caller may see at least one part that exists. */
export function areaLineView(a: AreaPresence | null | undefined, zone = zoneOf(a)): AreaLineView {
  const none: AreaLineView = { show: false, tone: 'quiet', room: '', people: '', names: [], rest: 0, title: '' };
  if (!a || !a.line || (!a.sensors && !a.people)) return none;
  let room = '';
  if (a.sensors) {
    const at = clockText(a.sensors.empty_since, zone);
    room = a.sensors.status === 'occupied' ? BP.occupied : a.sensors.status === 'clear' ? (at ? BP.emptySince(at) : BP.empty) : BP.unknown;
  }
  let people = '';
  let names: string[] = [];
  let rest = 0;
  let title = '';
  const p = a.people;
  if (p) {
    const all = (p.names ?? []).filter((n) => typeof n === 'string' && n.trim());
    if (p.names && all.length) {
      names = all.slice(0, AREA_LINE_NAMES);
      rest = Math.max(0, Math.max(p.count, all.length + p.more) - names.length);
      people = rest > 0 ? `${names.join(', ')} ${BP.andMore(rest)}` : names.join(', ');
      title = p.more > 0 ? `${all.join(', ')} ${BP.andMore(p.more)}` : all.join(', ');
    } else if (p.count > 0) {
      people = BP.people(p.count);
    } else if (!a.sensors) {
      people = BP.nobody; // the people part alone: say so instead of an empty line
    }
  }
  if (!room && !people) return none;
  const tone: AreaLineView['tone'] = a.sensors?.status === 'occupied' || (p?.count ?? 0) > 0 ? 'ok' : 'quiet';
  return { show: true, tone, room, people, names, rest, title: [room, title || people].filter(Boolean).join(' · ') };
}

/** AREA-PRESENCE-LINE-2351 (owner 02.11, round 14): the area quick pop-up shows the same line while the administrator switched it on
 * (the server's `line`), under its title. While the line is drawn, the sub-line's own room word (PRESENCE-COMPACT-2310) is left out - it
 * is the line's first part; with the line off the pop-up stays as before (the room word in the sub-line only). */
export function quickSheetPresence(
  roomWord: { text: string; tone: 'ok' | 'clear' | 'unknown' } | null | undefined,
  a: AreaPresence | null | undefined,
  zone = zoneOf(a),
): { line: AreaLineView; subWord: { text: string; tone: 'ok' | 'clear' | 'unknown' } | null } {
  const line = areaLineView(a, zone);
  return { line, subWord: line.show ? null : roomWord ?? null };
}

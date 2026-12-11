/**
 * CAMWALL-REDESIGN-2630 step 2 (owner approved the round-2 mockup, 10.12; decisions 12-18): the pure rules of the single-camera screen -
 * which form the screen takes at a width, how large the picture is, which cameras stand beside it, the order previous / next walk, the
 * day timeline's spans and marks, and where a press on the timeline or on an event goes. No DOM, no network: unit tested as is.
 */
import type { Camera } from '../api/types';
import type { EventKind } from '../api/events';
import { dateInZone, instantInZone, minuteInZone, wallRanges } from '../api/recordings';
import { WIDE_MIN } from './wall-layout';
import { neighbours, type WallOrigin } from './wall-context';

/** Decision 12: B on a large screen (picture, day timeline, the camera's events panel), A on a laptop and on a phone (large picture,
 * neighbours strip). */
export type CameraForm = 'wide' | 'laptop' | 'phone';
const PHONE_MAX = 768;

export function cameraForm(width: number): CameraForm {
  return width < PHONE_MAX ? 'phone' : width >= WIDE_MIN ? 'wide' : 'laptop';
}

/** The largest 16:9 picture inside the room (whole pixels); never larger than the room either way. */
export function pictureBox(roomW: number, roomH: number): { w: number; h: number } {
  const w = Math.max(0, Math.floor(Math.min(roomW, (roomH * 16) / 9)));
  return { w, h: Math.floor((w * 9) / 16) };
}

/** WALL-ROOMS-2630: the room a camera sits in - the server's `room_id` (a manual choice, else the room of its map anchor / its device),
 * else the area a camera without a recorder was given. */
const roomOf = (c: Camera): string => c.room_id || c.area_id || '';

/** The cameras beside the picture: the same room (area) first, then the same floor, then the rest - each group in the order given (the
 * wall's order when the camera was opened from a wall, else the list's). The camera itself is never among them. */
export function besideCameras(cams: readonly Camera[], cam: Camera, order: readonly string[] = []): Camera[] {
  const rank = new Map(order.map((id, i) => [id, i]));
  const at = (c: Camera, i: number) => rank.get(c.id) ?? order.length + i;
  const others = cams.map((c, i) => ({ c, i })).filter((x) => x.c.id !== cam.id).sort((a, b) => at(a.c, a.i) - at(b.c, b.i)).map((x) => x.c);
  const floors = new Set(cam.floor_ids ?? []);
  const room = roomOf(cam);
  const sameArea = (c: Camera) => !!room && roomOf(c) === room;
  const sameFloor = (c: Camera) => (c.floor_ids ?? []).some((f) => floors.has(f));
  return [...others.filter(sameArea), ...others.filter((c) => !sameArea(c) && sameFloor(c)), ...others.filter((c) => !sameArea(c) && !sameFloor(c))];
}

/** What the strip's heading says about the cameras it shows first. */
export function besideKind(cams: readonly Camera[], cam: Camera): 'area' | 'floor' | 'other' {
  const floors = new Set(cam.floor_ids ?? []);
  const room = roomOf(cam);
  if (room && cams.some((c) => c.id !== cam.id && roomOf(c) === room)) return 'area';
  if (cams.some((c) => c.id !== cam.id && (c.floor_ids ?? []).some((f) => floors.has(f)))) return 'floor';
  return 'other';
}

interface Step {
  prev: string;
  next: string;
  index: number;
  total: number;
}

/** Decision 18: previous / next in the order of the wall the camera was opened from; a camera that is not on that wall (opened by its
 * address, from a search, after the origin went stale) walks the whole list in its own order. Null when there is nowhere to step. */
export function stepOrder(origin: Pick<WallOrigin, 'ids'> | null, cams: readonly Pick<Camera, 'id'>[], id: string): Step | null {
  const known = new Set(cams.map((c) => c.id));
  // a camera removed (or hidden from this viewer) since the wall was opened is skipped, not stepped onto
  const fromWall = origin ? origin.ids.filter((x) => known.has(x)) : [];
  const ids = fromWall.includes(id) ? fromWall : cams.map((c) => c.id);
  const n = neighbours(ids, id);
  return n && n.total > 1 ? n : null;
}

/** Step 4: the keyboard on the camera screen - the arrow keys follow the page's direction (in a right-to-left page the LEFT arrow is
 * the next camera, as the toolbar's chevrons point), Page Down / Page Up are next / previous in every direction. 0 = not a step key. */
export function cameraKeyStep(key: string, rtl: boolean): 1 | -1 | 0 {
  if (key === 'PageDown') return 1;
  if (key === 'PageUp') return -1;
  if (key === 'ArrowLeft') return rtl ? 1 : -1;
  if (key === 'ArrowRight') return rtl ? -1 : 1;
  return 0;
}

const ARROW_TAGS = new Set(['input', 'select', 'textarea', 'sw-dialog', 'sw-player-pop', 'sw-drawer', 'sw-segmented', 'sw-timeline', 'sw-dropdown', 'sw-cast-picker', 'video']);
const ARROW_ROLES = new Set(['listbox', 'radiogroup', 'slider', 'tablist', 'menu', 'dialog', 'grid', 'tree']);

/** An element that uses the arrow keys itself (a field, a segmented choice, the timeline, an open menu or dialog): while the focus is
 * inside one, the arrows are its own and never change the camera. */
export function ownsArrowKeys(el: { tag: string; role: string | null; editable: boolean }): boolean {
  return el.editable || ARROW_TAGS.has(el.tag.toLowerCase()) || (!!el.role && ARROW_ROLES.has(el.role));
}

/** Decision 14: where the back button goes - the wall (the same page and filter), a saved view or the map's selection the camera was
 * opened from; the plain wall otherwise. `href` is a router path (no leading #). */
export function backTarget(origin: Pick<WallOrigin, 'href' | 'ids' | 'label'> | null, id: string): { href: string; label: string } {
  if (origin && origin.ids.includes(id) && /^#\/(live|explore)\//.test(origin.href)) return { href: origin.href.slice(1), label: origin.label };
  return { href: '/live/wall', label: '' };
}

// ---------------------------------------------------------------------------------------------------------------- the day timeline

interface DaySpan {
  startMin: number;
  endMin: number;
  kind: 'continuous' | 'motion';
}

/** Decision 16: the recorded spans of the camera's day as minutes of the installation's wall clock. Continuous recording is the low
 * band; motion / alarm / event / manual spans are the tall one. Spans are clipped to the day and to `nowMin` (nothing after now). */
export function daySpans(segments: readonly { start_at: string; end_at: string; kind: string }[], date: string, timeZone: string, nowMin = 1440): DaySpan[] {
  const out: DaySpan[] = [];
  for (const s of segments) {
    const a = new Date(s.start_at);
    const b = new Date(s.end_at);
    if (!Number.isFinite(a.getTime()) || !Number.isFinite(b.getTime()) || b <= a) continue;
    const startsToday = dateInZone(a, timeZone) === date;
    const endsToday = dateInZone(b, timeZone) === date;
    if (!startsToday && !endsToday && !(dateInZone(a, timeZone) < date && dateInZone(b, timeZone) > date)) continue;
    const ranges: [number, number][] = startsToday ? wallRanges(a, b, timeZone) : [[0, endsToday ? minuteInZone(b, timeZone) : 1440]];
    for (const [from, to] of ranges) {
      const startMin = Math.max(0, from);
      const endMin = Math.min(to, nowMin, 1440);
      if (endMin > startMin) out.push({ startMin, endMin, kind: s.kind === 'continuous' || s.kind === 'unknown' ? 'continuous' : 'motion' });
    }
  }
  return out.sort((x, y) => x.startMin - y.startMin);
}

export interface DayEvent {
  id: string;
  minute: number;
  type: EventKind;
  /** HH:MM on the installation's wall clock */
  time: string;
}

/** The camera's events of the day, newest first, each with its minute of the installation's day. Events of another local day (the
 * server answers by its own date) are left out. */
export function dayEvents(events: readonly { id: string; occurred_at: string; type: EventKind }[], date: string, timeZone: string): DayEvent[] {
  const out: DayEvent[] = [];
  for (const e of events) {
    const at = new Date(e.occurred_at);
    if (!Number.isFinite(at.getTime()) || dateInZone(at, timeZone) !== date) continue;
    const minute = Math.floor(minuteInZone(at, timeZone));
    out.push({ id: e.id, minute, type: e.type, time: `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}` });
  }
  return out.sort((a, b) => b.minute - a.minute);
}

/** Decision 16: a press on the day timeline opens the camera's recording of that hour (the start of the hour pressed); a press on an
 * event opens the recording a few seconds before it. Router path + params for `navigate`. */
export function recordingTarget(cameraId: string, date: string, minute: number, timeZone: string, mode: 'hour' | 'event'): { path: string; params: Record<string, string> } {
  const m = mode === 'hour' ? Math.floor(Math.max(0, Math.min(1439, minute)) / 60) * 60 : Math.max(0, minute - 0.25);
  return { path: '/investigate/playback', params: { camera: cameraId, t: instantInZone(date, m, timeZone).toISOString() } };
}

// ---------------------------------------------------------------------------------------------------------------- what fits (no scroll)

/** The heights the screen's rows take (px), kept beside the CSS that draws them (live-camera-frame-css.ts). */
export const FRAME = {
  gap: 8,
  /** the day timeline's row */
  timeline: 82,
  /** the phone's row of picture keys */
  phoneKeys: 52,
  /** an event row of the side panel */
  eventRow: 60,
  /** a panel heading */
  head: 34,
  /** the "all events" link */
  link: 44,
  /** a neighbour tile's height in the side panel's two-column grid */
  tile: 88,
  /** the side panel (wide) and the neighbours strip (laptop) */
  sideWide: 300,
  sideLaptop: 208,
} as const;

/** The wide form's side panel: how many event rows and how many rows of two neighbour tiles fit its height. The events take up to six
 * rows (three at least when there is any room), the neighbours what is left. */
export function sidePanelFit(height: number, events: number, beside: number): { eventRows: number; tileRows: number } {
  const inner = Math.max(0, height - 32); // the card's own padding
  const forEvents = inner - FRAME.head - FRAME.link - 2 * FRAME.gap;
  const maxRows = Math.max(0, Math.floor(forEvents / FRAME.eventRow));
  const eventRows = Math.min(events, Math.min(6, maxRows));
  const used = FRAME.head + Math.max(1, eventRows) * FRAME.eventRow + FRAME.link + 2 * FRAME.gap;
  const left = inner - used - FRAME.head - FRAME.gap;
  const tileRows = Math.max(0, Math.min(Math.ceil(beside / 2), Math.floor((left + FRAME.gap) / (FRAME.tile + FRAME.gap))));
  return { eventRows, tileRows };
}

/** The laptop form's strip: one column of neighbour tiles, as many as fit (each about 16:9 of the strip's width, 96 px at least). */
export function stripFit(height: number, beside: number): number {
  const room = height - FRAME.head;
  return Math.max(0, Math.min(beside, Math.floor((room + FRAME.gap) / (104 + FRAME.gap))));
}

/** Step 4 (the design pass, a tablet held upright): in the laptop form the picture beside the strip is as wide as the column allows; in a
 * TALL window that leaves a large empty band under the timeline while the strip runs down the whole side. When that band would be
 * STACK_MIN px or more, the neighbours go under the timeline instead (rows of tiles across the full width) and the picture takes the
 * whole width. null = keep the strip. `width` is the whole frame's width (not the picture column's). */
export const STACK_MIN = 220;
const STACK_TILE = { w: 200, h: 104 };

export function stackedBeside(width: number, height: number, timeline: boolean, beside: number): { cols: number; rows: number } | null {
  if (beside <= 0 || width <= 0) return null;
  const below = timeline ? FRAME.timeline + FRAME.gap : 0;
  const withStrip = pictureBox(Math.max(0, width - FRAME.sideLaptop - 12), Math.max(0, height - below));
  if (height - below - withStrip.h < STACK_MIN) return null;
  const cols = Math.max(2, Math.floor((width + FRAME.gap) / (STACK_TILE.w + FRAME.gap)));
  const picture = pictureBox(width, Math.max(0, height - below - FRAME.head - STACK_TILE.h - 3 * FRAME.gap));
  const left = height - below - picture.h - FRAME.head - 2 * FRAME.gap;
  const rows = Math.max(0, Math.min(Math.ceil(beside / cols), Math.floor((left + FRAME.gap) / (STACK_TILE.h + FRAME.gap))));
  return rows > 0 ? { cols, rows } : null;
}

/** the height the stacked neighbours need at least under the timeline (their heading and rows) */
export const stackedReserve = (rows: number): number => FRAME.head + FRAME.gap + rows * STACK_TILE.h + (rows - 1) * FRAME.gap + FRAME.gap;

/** The phone: rows of two neighbour tiles under the picture, its keys and the timeline (0 when nothing is left). */
export function phoneBesideRows(height: number, pictureH: number, timeline: boolean, beside: number): number {
  const left = height - pictureH - FRAME.phoneKeys - (timeline ? FRAME.timeline + FRAME.gap : 0) - FRAME.head - 3 * FRAME.gap;
  return Math.max(0, Math.min(Math.ceil(beside / 2), Math.floor((left + FRAME.gap) / (96 + FRAME.gap))));
}

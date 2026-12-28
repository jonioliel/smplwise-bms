/**
 * CAL-GRID-EDIT-2343: the pure logic of Outlook-style editing on the week / day grid (owner answers 02.11, round 13; the approved prototype
 * private/design-system-2026-10-27/round13/calendar-outlook). No DOM, no network: unit-tested in Node (tests/unit-calendars-grid-edit-2343.spec.ts).
 *
 * - geometry: a column's hour band in minutes, the minute under the pointer, snapping to the calendar's own time step (owner answer 2C);
 * - gestures: a press that becomes a click, a drag-select, a move or a resize - with the touch long-press (owner answer 4A);
 * - keyboard: arrows move the selection, Shift + arrows extend it, Enter opens the quick create (keyboard actions never animate);
 * - hints: what the server will say about a time, BEFORE saving - open hours, length (the calendar manager may exceed it), the past, a
 *   maintenance window through the maintenance-overlap mode, buffers, the overlap policy (a request after a confirmed entry waits for the
 *   manager, or is refused when `contested_requests` = reject), approval, and the per-calendar rule for moving an approved booking.
 *   These are hints only: every write goes through the server, which decides again.
 */
import type { Calendar, CalSettings, Occurrence } from '../api/calendars';
import { DAY_LONG, atMinute, hm, pad, sameDay, startOfDay } from './model';
import { tr } from '../i18n/msg/calendars';

export interface Band { from: number; to: number }
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** The minute of the day under a pointer at `frac` (0..1) of a column's height. */
export function minuteAt(frac: number, band: Band): number {
  return band.from + clamp(frac, 0, 1) * (band.to - band.from);
}
/** The step-aligned minute at or before `m`, inside the band so that one step still fits. */
export function snapFloor(m: number, step: number, band: Band): number {
  return clamp(Math.floor((m - band.from) / step) * step + band.from, band.from, band.to - step);
}
/** The nearest step-aligned minute (a moved start, a resized end). */
export const snapRound = (m: number, step: number) => Math.round(m / step) * step;

/** The calendar's time step (5 / 10 / 15 / 30 / 60; default 15 - owner answer 2C). */
export function stepOf(cal: Pick<Calendar, 'slot_step_min'> | undefined | null): number {
  const s = cal?.slot_step_min;
  return s && [5, 10, 15, 30, 60].includes(s) ? s : 15;
}

/** A single click on a free slot: 30 minutes from the step under the pointer (or one step when the step is longer). */
export function clickSpan(at: number, step: number, band: Band): { s: number; e: number } {
  const s = snapFloor(at, step, band);
  return { s, e: Math.min(band.to, s + Math.max(30, step)) };
}

/** A drag over free time: from the anchor's step to the step under the pointer, in either direction; a touch selection is at least 30 min. */
export function dragSpan(anchor: number, at: number, step: number, band: Band, minLen = step): { s: number; e: number } {
  const m = snapFloor(at, step, band);
  const s = Math.min(anchor, m);
  let e = Math.max(anchor, m) + step;
  if (e - s < minLen) e = Math.min(band.to, s + minLen);
  return { s, e };
}

/** A moved entry keeps its length; the pointer holds it where it was grabbed. */
export function moveSpan(cur: { s: number; e: number }, at: number, grab: number, step: number, band: Band): { s: number; e: number } {
  const len = cur.e - cur.s;
  const s = clamp(snapRound(at - grab, step), band.from, Math.max(band.from, band.to - len));
  return { s, e: s + len };
}

/** A resized entry keeps its start; at least one step long. */
export function resizeSpan(cur: { s: number; e: number }, at: number, step: number, band: Band): { s: number; e: number } {
  return { s: cur.s, e: clamp(snapRound(at, step), cur.s + step, band.to) };
}

/** Local (wall-clock) minutes of a day -> an instant, and back. SCR-37: by the clock, so a 10:00 selection is 10:00 on the DST days too. */
export const instantAt = (day: Date, min: number) => atMinute(day, min);
export const minOfDay = (d: Date | string) => {
  const x = typeof d === 'string' ? new Date(d) : d;
  return x.getHours() * 60 + x.getMinutes();
};

// ---------------------------------------------------------------- the press: click, drag-select, move, resize, long-press

const LONG_PRESS_SLOT_MS = 450; // touch: holding a free slot starts a selection
const LONG_PRESS_EVENT_MS = 350; // touch: holding an entry picks it up
const MOVE_TOLERANCE = { mouse: 4, touch: 8 };

export type PressTarget = { kind: 'slot'; col: number; at: number } | { kind: 'event'; col: number; at: number; id: string; editable: boolean; mode: 'move' | 'resize' } | { kind: 'none' };
type PressStep = 'none' | 'cancel' | 'start' | 'drag';
type PressEnd = 'click' | 'drop' | 'coach' | 'none';

/** One pointer press. A mouse is armed at once (a drag starts after a few pixels); a touch is armed only by the long-press timer, and a move
 * before it means the user is scrolling or swiping: the press is cancelled, nothing is selected. */
export class Press {
  armed: boolean;
  started = false;
  cancelled = false;
  constructor(readonly target: PressTarget, readonly x0: number, readonly y0: number, readonly touch: boolean) {
    this.armed = !touch;
  }

  get delay(): number {
    return this.target.kind === 'event' ? LONG_PRESS_EVENT_MS : LONG_PRESS_SLOT_MS;
  }

  /** The long-press timer fired (touch). For a slot the selection starts now; for an entry it is lifted (only if it may be dragged). */
  onTimer(): 'select' | 'lift' | 'none' {
    if (this.cancelled || this.armed) return 'none';
    if (this.target.kind === 'slot') {
      this.armed = true;
      this.started = true;
      return 'select';
    }
    if (this.target.kind === 'event' && this.target.editable) {
      this.armed = true;
      return 'lift';
    }
    return 'none';
  }

  onMove(x: number, y: number): PressStep {
    const far = Math.hypot(x - this.x0, y - this.y0) > (this.touch ? MOVE_TOLERANCE.touch : MOVE_TOLERANCE.mouse);
    if (this.cancelled) return 'none';
    if (!this.armed) {
      if (far) {
        this.cancelled = true;
        return 'cancel';
      }
      return 'none';
    }
    if (this.target.kind === 'none' || (this.target.kind === 'event' && !this.target.editable)) return 'none';
    if (!this.started) {
      if (!far) return 'none';
      this.started = true;
      return 'start';
    }
    return 'drag';
  }

  onUp(): PressEnd {
    if (this.target.kind === 'none') return 'none';
    if (this.started) return this.target.kind === 'slot' ? 'click' : 'drop';
    if (this.cancelled) return 'none';
    // a short tap on a free slot on touch does not create (the hint says "hold"); a tap on an entry opens its card
    if (this.target.kind === 'slot' && this.touch) return 'coach';
    return 'click';
  }
}

// ---------------------------------------------------------------- keyboard

export interface KbSel { col: number; anchor: number; focus: number }
type KbResult = { kind: 'select'; sel: KbSel; span: { col: number; s: number; e: number } } | { kind: 'open'; span: { col: number; s: number; e: number } } | { kind: 'none' };

/** Arrows move the selection by one step (Up / Down) or one column (Left / Right - in RTL the next column is to the left), Shift extends,
 * Enter opens the quick create on the selection. `cols` columns; `first` is where a new keyboard selection starts. */
export function kbStep(cur: KbSel | null, key: string, shift: boolean, cols: number, step: number, band: Band, first: { col: number; min: number }, rtl = true): KbResult {
  if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter'].includes(key)) return { kind: 'none' };
  const sel: KbSel = cur ? { ...cur } : { col: clamp(first.col, 0, Math.max(0, cols - 1)), anchor: snapFloor(first.min, step, band), focus: snapFloor(first.min, step, band) };
  const span = () => ({ col: sel.col, s: Math.min(sel.anchor, sel.focus), e: Math.max(sel.anchor, sel.focus) + step });
  if (key === 'Enter') return { kind: 'open', span: span() };
  if (key === 'ArrowUp') sel.focus = Math.max(band.from, sel.focus - step);
  if (key === 'ArrowDown') sel.focus = Math.min(band.to - step, sel.focus + step);
  const next = (key === 'ArrowLeft') === rtl ? 1 : -1;
  if (key === 'ArrowLeft' || key === 'ArrowRight') sel.col = clamp(sel.col + next, 0, Math.max(0, cols - 1));
  if ((key === 'ArrowUp' || key === 'ArrowDown') && !shift) sel.anchor = sel.focus;
  return { kind: 'select', sel, span: span() };
}

// ---------------------------------------------------------------- hints (the server decides again)

type HintLevel = 'ok' | 'pend' | 'contest' | 'bad';
/** `unread`: the entries of the range did not come, so nobody can say that the time is free (CALENDAR-LOAD-FAILED-2830). */
export interface Hint { level: HintLevel; reason: string | null; warn: string | null; peers: number; contested: Occurrence | null; approver: string | null; unread?: boolean }
export interface Candidate { cal: Calendar; start: Date; end: Date; ignoreId?: string; behalf?: string; moving?: 'confirmed' | 'pending' | null; started?: boolean; headcount?: number }
export type HintSettings = Pick<CalSettings, 'contested_requests' | 'maintenance_overlap' | 'editors_bypass_approval' | 'pending_holds_slot'>;

export const durText = (m: number) => (m < 60 ? tr('{n} דק׳', { n: m }) : m === 60 ? tr('שעה') : m === 120 ? tr('שעתיים') : m % 60 ? tr('{time} שעות', { time: `${Math.floor(m / 60)}:${pad(m % 60)}` }) : tr('{n} שעות', { n: m / 60 }));
const strongRole = (c: Calendar) => c.my_role === 'edit' || c.my_role === 'manage';

/** The open window of a calendar on a day (local minutes), or null when it is closed that day; undefined hours = always open. */
export function openOn(cal: Pick<Calendar, 'open_hours'>, day: Date): { from: number; to: number } | null {
  const h = cal.open_hours;
  if (!h) return { from: 0, to: 1440 };
  const iso = day.getDay() === 0 ? 7 : day.getDay();
  if (!h.weekdays.includes(iso)) return null;
  const [sh, sm] = h.start.split(':').map(Number);
  const [eh, em] = h.end.split(':').map(Number);
  return { from: sh * 60 + sm, to: eh * 60 + em };
}

/** What saving `c` would meet, from the entries on screen (`busy`: the occurrences of the day, held slots included). */
export function hintFor(c: Candidate, busy: Occurrence[], s: HintSettings, now: Date): Hint {
  const cal = c.cal;
  const out: Hint = { level: 'ok', reason: null, warn: null, peers: 0, contested: null, approver: cal.owner?.name || null };
  const block: string[] = [];
  const strong = strongRole(cal);
  if (!cal.my_role || cal.my_role === 'view') block.push(cal.my_role === 'view' ? tr('{name}: צפייה בלבד', { name: cal.name }) : tr('אין לך הרשאה ליצור אירועים'));
  const day = startOfDay(c.start);
  const sMin = minOfDay(c.start);
  const eMin = sameDay(c.end, day) ? minOfDay(c.end) : 1440; // SCR-37: by the date, not 24 h of elapsed time (23 / 25 on the DST days)
  let needsApproval = cal.approval_mode === 'always' || (cal.approval_mode === 'on_behalf' && !!c.behalf && c.behalf !== 'self');
  if (hoursRule(cal, day, sMin, eMin, strong, out, block)) needsApproval = true;
  bookingRules(c, cal, strong, sMin, eMin, now, out, block);
  conflictRule(c, cal, busy, s, out, block);
  if (needsApproval && strong && s.editors_bypass_approval) needsApproval = false;
  const toRequest = needsApproval || !!out.contested;
  if (toRequest && c.moving === 'confirmed' && cal.approved_move === 'managers' && !strong) block.push(tr('הזמנה מאושרת: שינוי רק דרך מנהל החדר'));
  verdictOf(out, block, needsApproval);
  return out;
}

/** CR-FE-COMPLEXITY-2450 (split of hintFor, moved verbatim): the opening hours. Pushes a block or sets a manager's warning; true = the entry needs approval (outside the hours of an
 * `outside_hours` calendar). */
function hoursRule(cal: Calendar, day: Date, sMin: number, eMin: number, strong: boolean, out: Hint, block: string[]): boolean {
  let approval = false;
  const open = openOn(cal, day);
  if (!open) {
    if (strong) out.warn = tr('{name} סגור ב{day}. כמנהל היומן מותר לך', { name: cal.name, day: DAY_LONG[day.getDay()] });
    else if (cal.approval_mode === 'outside_hours') approval = true;
    else block.push(day.getDay() === 6 ? tr('{name} סגור בשבת', { name: cal.name }) : tr('{name} סגור ביום הזה', { name: cal.name }));
  } else if (sMin < open.from || eMin > open.to) {
    const txt = tr('מחוץ לשעות הפתיחה של {name}: {from}–{to}', { name: cal.name, from: `${pad(Math.floor(open.from / 60))}:${pad(open.from % 60)}`, to: `${pad(Math.floor(open.to / 60))}:${pad(open.to % 60)}` });
    if (strong) out.warn = tr('{text}. כמנהל היומן מותר לך', { text: txt });
    else if (cal.approval_mode === 'outside_hours') approval = true;
    else block.push(txt);
  }
  return approval;
}

/** CR-FE-COMPLEXITY-2450 (split of hintFor, moved verbatim): the start in the past, the shortest and longest booking, the step and the capacity. */
function bookingRules(c: Candidate, cal: Calendar, strong: boolean, sMin: number, eMin: number, now: Date, out: Hint, block: string[]): void {
  if (c.started ? c.end <= now : c.start < now) block.push(tr('המועד כבר התחיל או עבר'));
  const len = Math.round((c.end.getTime() - c.start.getTime()) / 60000);
  if (cal.max_minutes && len > cal.max_minutes) {
    if (strong) out.warn ??= tr('ארוך מ-{dur}. כמנהל היומן מותר לך לחרוג', { dur: durText(cal.max_minutes) });
    else block.push(tr('ב{name} אפשר להזמין עד {dur}', { name: cal.name, dur: durText(cal.max_minutes) }));
  }
  if (cal.min_minutes && len < cal.min_minutes) {
    if (strong) out.warn ??= tr('קצר מ-{dur}. כמנהל היומן מותר לך', { dur: durText(cal.min_minutes) });
    else block.push(tr('ב{name} ההזמנה הקצרה ביותר היא {dur}', { name: cal.name, dur: durText(cal.min_minutes) }));
  }
  const step = stepOf(cal);
  if (sMin % step || eMin % step) block.push(tr('השעות ב{name} בקפיצות של {n} דק׳', { name: cal.name, n: step }));
  if (cal.capacity && c.headcount && c.headcount > cal.capacity) block.push(tr('ב{name} יש {n} מקומות', { name: cal.name, n: cal.capacity }));
}

/** CR-FE-COMPLEXITY-2450 (split of hintFor, moved verbatim): the clashes with the entries on screen (an exclusive calendar only): blocks, the contested entry, pending peers. */
function conflictRule(c: Candidate, cal: Calendar, busy: Occurrence[], s: HintSettings, out: Hint, block: string[]): void {
  // conflicts: only an exclusive calendar; buffers on both sides (touching is not a clash)
  if ((cal.conflict_policy ?? 'exclusive') === 'exclusive') {
    const margin = ((cal.buffer_before_min ?? 0) + (cal.buffer_after_min ?? 0)) * 60000;
    const a = c.start.getTime() - margin;
    const b = c.end.getTime() + margin;
    for (const o of busy) {
      if (c.ignoreId && o.event_id === c.ignoreId) continue; // itself, and the slot its own change request keeps
      if (o.calendar_id !== cal.id && !o.room_calendar_ids.includes(cal.id)) continue;
      if (!(new Date(o.start).getTime() < b && new Date(o.end).getTime() > a)) continue;
      const holds = o.state === 'confirmed' || (s.pending_holds_slot && o.state === 'pending');
      if (o.kind === 'maintenance' && o.state === 'confirmed') {
        const mode = cal.overlap_override ?? s.maintenance_overlap;
        if (mode === 'override_notify' || mode === 'block') {
          block.push(o.title ? tr('חלון תחזוקה "{title}" {from}–{to}', { title: o.title, from: hm(o.start), to: hm(o.end) }) : tr('חלון תחזוקה {from}–{to}', { from: hm(o.start), to: hm(o.end) }));
          continue;
        }
      }
      if (holds) {
        if (s.contested_requests === 'reject') block.push(o.title ? tr('חופף ל"{title}" {from}–{to}', { title: o.title, from: hm(o.start), to: hm(o.end) }) : tr('חופף להזמנה קיימת {from}–{to}', { from: hm(o.start), to: hm(o.end) }));
        else out.contested ??= o;
      } else if (o.state === 'pending') out.peers += 1;
    }
  }
}

/** CR-FE-COMPLEXITY-2450 (split of hintFor, moved verbatim): the level and the reason: the first block, else the contested entry, else approval. */
function verdictOf(out: Hint, block: string[], needsApproval: boolean): void {
  if (block.length) {
    out.level = 'bad';
    out.reason = block[0];
  } else if (out.contested) {
    out.level = 'contest';
    const t = out.contested.title;
    out.reason = t ? tr('חופף ל"{title}" · יישלח כבקשה מתחרה', { title: t }) : tr('חופף להזמנה קיימת · יישלח כבקשה מתחרה');
  } else if (needsApproval) {
    out.level = 'pend';
    out.reason = out.approver ? tr('באישור {name}', { name: out.approver }) : tr('באישור מנהל היומן');
  }
}

/** The short line under a dragged entry / a selection: the reason it cannot go there, or that it goes to approval, or a manager's warning. */
export function hintTag(h: Hint): { cls: '' | 'pend' | 'warn'; text: string } | null {
  if (h.level === 'bad' || h.level === 'contest') return { cls: '', text: h.reason as string };
  if (h.level === 'pend') return { cls: 'pend', text: h.reason as string };
  if (h.unread) return { cls: 'warn', text: tr('לא נבדק אם המועד פנוי') };
  if (h.warn) return { cls: 'warn', text: h.warn };
  return null;
}

/** What a toast says after a move / resize (the server's answer decides the state). */
export function movedText(kind: 'move' | 'resize', toCal: string | null, day: string | null, s: Date, e: Date, state: string, held: boolean, contested: boolean): string {
  const parts = [toCal, day, `${hm(s)}–${hm(e)}`].filter(Boolean).join(' · ');
  const tail = state === 'pending' ? ` · ${held ? tr('ממתין לאישור, המועד הקודם שמור') : contested ? tr('בקשה מתחרה, ממתין לאישור') : tr('ממתין לאישור')}` : '';
  return `${kind === 'resize' ? tr('האורך עודכן') : tr('הועבר')}: ${parts}${tail}`;
}

// ---------------------------------------------------------------- undo (the toast's "בטל" and Ctrl+Z)

/** `rev` is the entry's revision after the action (the undo call must name it, or the server answers 409 stale). */
export type UndoItem =
  | { kind: 'move'; eventId: string; rev: number; before: { calendarId: string; start: string; end: string } }
  | { kind: 'delete'; eventId: string; rev: number }
  | { kind: 'create'; eventId: string; rev: number };

/** The last 40 actions of this view; undo takes the newest. */
export class UndoStack {
  private items: UndoItem[] = [];
  push(u: UndoItem): void {
    this.items.push(u);
    if (this.items.length > 40) this.items.shift();
  }
  pop(): UndoItem | undefined {
    return this.items.pop();
  }
  peek(): UndoItem | undefined {
    return this.items[this.items.length - 1];
  }
  get size(): number {
    return this.items.length;
  }
  /** an entry changed by someone else / reloaded away: its actions can no longer be undone */
  drop(eventId: string): void {
    this.items = this.items.filter((u) => u.eventId !== eventId);
  }
}

/** The peek card's delete label: withdrawing a change request, withdrawing a request, or deleting. */
export function deleteLabel(o: Pick<Occurrence, 'state' | 'held'>): string {
  return o.held ? tr('משיכת השינוי') : o.state === 'pending' ? tr('משיכה') : tr('מחק');
}

/** Placing a popover next to an anchor rectangle inside the viewport: to its left first (RTL reading flows that way), then right, else centred
 * under it; the transform origin points at the anchor (popovers grow from their trigger). */
export function placePopover(a: { x: number; y: number; w: number; h: number }, pw: number, ph: number, vw: number, vh: number, gap = 10): { left: number; top: number; origin: string } {
  let left: number;
  let ox: string;
  if (a.x - gap - pw >= 8) {
    left = a.x - gap - pw;
    ox = 'right';
  } else if (a.x + a.w + gap + pw <= vw - 8) {
    left = a.x + a.w + gap;
    ox = 'left';
  } else {
    left = clamp(a.x + a.w / 2 - pw / 2, 8, Math.max(8, vw - pw - 8));
    ox = 'center';
  }
  const top = clamp(a.y - 8, 8, Math.max(8, vh - ph - 8));
  return { left, top, origin: `${ox} ${clamp(a.y - top + 12, 0, ph)}px` };
}

/** LOWS-FRONTEND-2550 (review SCR-56): an entry dragged to a new time goes back where it was when the server refused the move - the
 * optimistic position stayed on screen when the reload after the failure failed too. */
export function rollbackMove<T extends { occurrence_id: string; calendar_id: string; start: string; end: string }>(
  occ: readonly T[], occurrenceId: string, before: { calendarId: string; start: string; end: string },
): T[] {
  return occ.map((x) => (x.occurrence_id === occurrenceId ? { ...x, calendar_id: before.calendarId, start: before.start, end: before.end } : x));
}

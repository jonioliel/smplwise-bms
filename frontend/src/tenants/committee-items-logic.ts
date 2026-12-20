/**
 * TENANTS-COMMITTEE-SCHEDULES-UI-2750: the pure logic of the third column of the "committee and permissions" tab - the schedule values a
 * system administrator exposed to the building's committee (design docs/changes/CR-TENANTS-1B-2740.md sections 5.5 and 9; the routes:
 * routers/tenants_committee_items.py). No element, so tests/unit-tenants-committee-items-2750.spec.ts runs it in Node. The server decides
 * every permission and checks every value again (the bound, the step, the current value, the schedule's fingerprint, sensitivity);
 * this only draws and keeps an obviously wrong bound from being sent.
 */
import type {
  TenantCommitteeCandidate, TenantCommitteeChange, TenantCommitteeItem,
} from '../api/generated/wire-tenants-committee-items';

export type ValueField = TenantCommitteeItem['field'];
export type ValueKind = TenantCommitteeItem['kind'];
export type PreviewWarning = 'relay' | 'protected' | 'door' | 'lowering' | 'disabled' | 'other_building';

/** The closed steps of a bound (services/tenants/committee_items.py STEPS). */
export const STEPS: readonly number[] = [1, 5, 10, 15, 30, 60];
/** Why a manager declines (committee_items.DECLINE_REASONS). */
export const DECLINE_REASONS = ['not_now', 'out_of_policy', 'safety', 'other'] as const;
export type DeclineReason = (typeof DECLINE_REASONS)[number];
/** The preview's warnings in the order the server sends them (committee_schedules.PREVIEW_WARNINGS). */
export const WARNINGS: readonly PreviewWarning[] = ['relay', 'protected', 'door', 'lowering', 'disabled', 'other_building'];
/** A request nothing has finished yet (committee_items.OPEN_STATES). */
export const OPEN_STATES: readonly TenantCommitteeChange['state'][] = ['queued', 'waiting_approval', 'applying', 'unknown'];

export const kindOf = (field: ValueField): ValueKind => (field === 'duration' ? 'duration' : 'time');

/** The widest bound a field may have: a start 0..1439, a stop 1..1440 (midnight at the end of the day), a duration 1..1440. */
export function rangeOf(field: ValueField): [number, number] {
  return field === 'start' ? [0, 1439] : [1, 1440];
}

/** Minutes after midnight as a clock (24 h, Western digits); the end of the day is 24:00. */
export function clock(minutes: number): string {
  const m = Math.max(0, Math.min(1440, Math.round(minutes)));
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** A clock typed in an `<input type="time">` as minutes; a stop of 00:00 is the end of the day (a stop is never at the start). */
export function parseClock(text: string, field: ValueField): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  const v = h * 60 + min;
  return field === 'stop' && v === 0 ? 1440 : v;
}

/** A clock for an `<input type="time">` (the end of the day reads 00:00 there). */
export const inputClock = (minutes: number): string => clock(minutes === 1440 ? 0 : minutes);

/** A duration as hours and minutes. */
export function hoursMinutes(minutes: number): { h: number; m: number } {
  return { h: Math.floor(minutes / 60), m: minutes % 60 };
}

/** The values a bound offers: min, min + step, ... max. */
export function valuesOf(b: { min: number; max: number; step: number }): number[] {
  const out: number[] = [];
  if (!(b.step > 0) || b.max < b.min) return out;
  for (let v = b.min; v <= b.max && out.length <= 1441; v += b.step) out.push(v);
  return out;
}

/** Why a bound cannot be exposed (null = fine): the server's closed rules (committee_items.bound_problem), so an obviously wrong bound
 * is never sent. The slot rules (no crossing of another slot) are the server's alone. */
export function boundProblem(field: ValueField, lo: number, hi: number, step: number, current: number): 'step' | 'range' | 'current_outside' | null {
  const [rlo, rhi] = rangeOf(field);
  if (!STEPS.includes(step)) return 'step';
  if (!Number.isInteger(lo) || !Number.isInteger(hi) || !(rlo <= lo && lo <= hi && hi <= rhi)) return 'range';
  if ((hi - lo) % step) return 'step';
  if (hi === lo) return 'range';
  if (!(lo <= current && current <= hi) || (current - lo) % step) return 'current_outside';
  return null;
}

/** The new bound offers a value the item's bound did not (min, min + step, ... max): a lower start, a higher end, or a grid that is not a
 * sub-grid of the old one - the server's offers_more (services/committee_schedules.py). Such a bound of a schedule with a relay needs the
 * relay confirmation (row TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750), so the bound dialog sends it only while this holds. */
export function offersMore(old: { min: number; max: number; step: number }, lo: number, hi: number, step: number): boolean {
  return lo < old.min || hi > old.max || (lo - old.min) % old.step !== 0 || step % old.step !== 0;
}

/** A first bound for an exposure: the largest closed step the current value sits on (at most 15 minutes), an hour each side, inside
 * the field's range. The administrator changes it before the preview; the server judges the slot. */
export function defaultBound(field: ValueField, current: number): { min: number; max: number; step: number } {
  const step = [15, 10, 5, 1].find((s) => current % s === 0) ?? 1;
  const [rlo, rhi] = rangeOf(field);
  let min = current - 60;
  let max = current + 60;
  while (min < rlo) min += step;
  while (max > rhi) max -= step;
  if (max <= min) max = Math.min(rhi, current + step);
  return { min, max, step };
}

/** One line of the item list: active, paused, stopped (needs a new exposure), a request waiting for a manager, or one being carried out. */
export type ItemTone = 'active' | 'paused' | 'stopped' | 'waiting' | 'busy';
export function toneOf(it: Pick<TenantCommitteeItem, 'state' | 'change'>): ItemTone {
  if (it.state === 'needs_exposure') return 'stopped';
  if (it.state === 'paused') return 'paused';
  const st = it.change?.state;
  if (st === 'waiting_approval') return 'waiting';
  if (st === 'queued' || st === 'applying' || st === 'unknown') return 'busy';
  return 'active';
}

/** A request in four words the screen says (the request's own closed reason is said next to it). */
type RequestGroup = 'pending' | 'done' | 'failed' | 'unknown';
export function groupOf(state: TenantCommitteeChange['state']): RequestGroup {
  if (state === 'queued' || state === 'waiting_approval' || state === 'applying') return 'pending';
  if (state === 'applied' || state === 'undone') return 'done';
  if (state === 'unknown') return 'unknown';
  return 'failed';
}

/** The requests waiting for a manager in a list of items (the column's count). */
export const waitingCount = (items: readonly Pick<TenantCommitteeItem, 'change'>[]): number =>
  items.filter((i) => i.change?.state === 'waiting_approval').length;

/** A manager may approve or decline only a request that waits; undo only the item's last applied change while its value is current. */
export const mayDecide = (it: Pick<TenantCommitteeItem, 'change' | 'state'>): boolean => it.state === 'active' && it.change?.state === 'waiting_approval';
export const mayUndo = (it: Pick<TenantCommitteeItem, 'change' | 'state' | 'value'>): boolean =>
  it.state === 'active' && it.change?.state === 'applied' && it.change.kind === 'change' && it.change.to === it.value;

/** Item rows on one page of the column (the control screen never scrolls; committee-logic.rowsFor's sizes). */
export function itemRowsFor(height: number, narrow: boolean): number {
  if (narrow) return height >= 800 ? 4 : height >= 700 ? 3 : 2;
  return height >= 860 ? 4 : 3;
}

/** The fields one candidate slot offers, in the screen's order. */
export function fieldsOf(c: TenantCommitteeCandidate | undefined, slot: number): ValueField[] {
  const s = c?.slots.find((x) => x.index === slot);
  return (['start', 'stop', 'duration'] as const).filter((f) => typeof s?.values[f] === 'number');
}

/** The candidates an administrator may still expose (one live item per schedule). */
export const openCandidates = (list: readonly TenantCommitteeCandidate[]): TenantCommitteeCandidate[] => list.filter((c) => !c.taken);

/** The warnings in the server's order, only the closed words this screen knows (an unknown word from a newer server is dropped). */
export const orderedWarnings = (list: readonly string[] | undefined): PreviewWarning[] =>
  WARNINGS.filter((w) => (list ?? []).includes(w));

/** The relay warning asks the administrator to confirm it knowingly before exposing. */
export const needsRelayConfirm = (list: readonly string[] | undefined): boolean => (list ?? []).includes('relay');

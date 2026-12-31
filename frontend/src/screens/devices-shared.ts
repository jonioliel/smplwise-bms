import { html, type TemplateResult } from 'lit';
import { CARD_IDS, type CardId, type DeviceAreaDetail, type DeviceRow, type EntityRow } from '../api/devices';
import type { HaSyncState } from '../api/ha';
import type { AreaLineView } from '../api/building-presence-logic';
import { BP } from '../i18n/building-presence';
import { ltrNum } from '../i18n/bidi';
export { FIT_MIN_WIDTH, REFRESH_WINDOW_MS, STRUCTURE_FLASH_MS, scrollParentOf, alarmTone, fitStep, ReloadThrottle, routeDevicePush, withConnected, gridsKey, jsonClone, areaIndex, findArea, SKELETON_CSS } from './devices-shared-entry';

/**
 * CR-G1-HOME-AREA-2440 (code review 06:DUP-10, 06:PERF-6): the small pieces the home screen (devices-building.ts), the area screen
 * (devices-area.ts) and the area quick sheet (area-quick-sheet.ts) each carried a copy of - the refetch throttle, the fit step, the push
 * routing, the sensor value text, the presence line's names, the loading skeleton's CSS - and the per-render lookups they now memoise.
 *
 * The area screen used to import five of these from the 220 KB home module; it imports this file instead. Nothing here reads the DOM at
 * import time, so node unit specs load it (tests/unit-g1-home-area-2440.spec.ts).
 */

// ------------------------------------------------------------------------------------------------ the fit step (06:DUP-10)

/** How tight a control screen is packed so it fits the viewport without a vertical scroll: 0 = as designed, 1 / 2 = tighter. */
export type FitLevel = 0 | 1 | 2;

// ------------------------------------------------------------------------------------------------ the refetch throttle (06:DUP-10)

/** The timer source of the throttle (the window's by default; node specs pass a fake clock). */
export interface TimerEnv {
  set(run: () => void, ms: number): number;
  clear(handle: number): void;
}

// ------------------------------------------------------------------------------------------------ the push routing (06:DUP-10)

/** What a devices screen does with each kind of push (a missing handler = that kind is ignored). */
export interface DevicePushHandlers {
  entity?: (entityId: string) => void;
  structure?: (reason?: string) => void;
  /** The HA link went up or down (ha_sync_state). */
  connected?: (connected: boolean) => void;
  heartbeat?: (sync: HaSyncState) => void;
}

export type RowIndex = Map<string, { row: DeviceRow; card: CardId }>;

/** No extra rows (the quick sheet draws the area's own cards only). */
export const NO_EXTRA: ReadonlyMap<string, EntityRow> = new Map();

/**
 * Remembers the last answer for the last two inputs (by identity). The area screen rebuilt its row index and its entity-id set up to six
 * times per render and once per push; both depend only on the loaded detail and the extra rows, which are replaced, never mutated.
 */
export class Memo2<A, B, R> {
  private last: { a: A; b: B; out: R } | null = null;

  constructor(private readonly fn: (a: A, b: B) => R) {}

  get(a: A, b: B): R {
    const l = this.last;
    if (l && l.a === a && l.b === b) return l.out;
    const out = this.fn(a, b);
    this.last = { a, b, out };
    return out;
  }
}

/** Every row of the area by entity id with its card; the layout's devices of other areas (`extra`) after the area's own. */
export function rowIndexOf(d: DeviceAreaDetail | null, extra: ReadonlyMap<string, EntityRow>): RowIndex {
  const out: RowIndex = new Map();
  if (!d) return out;
  for (const id of CARD_IDS) for (const r of d.cards[id]?.entities ?? []) out.set(r.entity_id, { row: r, card: id }); // P6 item 13: a missing card never blanks the screen
  for (const [id, r] of extra) if (!out.has(id)) out.set(id, { row: r, card: r.card }); // devices of other areas the layout lists
  return out;
}

/** The entity ids of a loaded area (every card) plus the extra rows' ids - the push filter of the area screen and the quick sheet. */
export function areaEntityIds(d: DeviceAreaDetail | null, extra?: ReadonlyMap<string, unknown>): Set<string> {
  if (!d) return new Set();
  const out = new Set<string>();
  for (const id of CARD_IDS) for (const r of d.cards[id]?.entities ?? []) out.add(r.entity_id);
  for (const id of extra?.keys() ?? []) out.add(id);
  return out;
}

// ------------------------------------------------------------------------------------------------ shared text (06:DUP-10)

/** How a sensor value meets its unit: `spaced` = always a space ("21.5 °C"), `tight` = no space before a degree sign or a percent
 * ("21.5°C", "40%") and a space before any other unit. Kept as a parameter so the screens draw exactly what they drew before. */
type UnitSpacing = 'spaced' | 'tight';

/** A sensor's number (an integer as is, else one decimal; marked left-to-right) and its unit - written three times before. */
export function sensorValueText(value: number, unit: string | null | undefined, spacing: UnitSpacing): string {
  const n = ltrNum(Number.isInteger(value) ? value : value.toFixed(1));
  if (!unit) return n;
  return spacing === 'tight' && (unit.startsWith('°') || unit === '%') ? `${n}${unit}` : `${n} ${unit}`;
}

/** The people part of the area presence line: the names the server sent (each isolated) and "ועוד N", or the count text. */
export function presenceWho(v: AreaLineView): TemplateResult | string {
  return v.names.length ? html`${v.names.map((n, i) => html`${i ? ', ' : ''}<bdi>${n}</bdi>`)}${v.rest > 0 ? ` ${BP.andMore(v.rest)}` : ''}` : v.people;
}

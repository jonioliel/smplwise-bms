/**
 * ENTRY-SLIM-2860: the part of temperature/model.ts that the first screen needs, in the entry chunk. The rest of that module stays out of it
 * (scripts/lazy-tags-check.mjs, NOT_IN_ENTRY): a module of the entry chunk imports from here, every other one from ./model.
 */
import type { TempUnit, UnitStatus } from '../api/temperature';
import type { EntryKey } from '../i18n/temperature-entry';
import type { Look } from './model';

export const TEMPERATURE_HREF = '#/infra/temperature';

export const LOOK_OF: Record<UnitStatus, Look> = { ok: 'ok', warning: 'warn', alarm: 'alarm', offline: 'off', off: 'idle', unknown: 'unk' };

export const STATUS_KEY: Record<UnitStatus, EntryKey> = { ok: 'stOk', warning: 'stWarning', alarm: 'stAlarm', offline: 'stOffline', off: 'stOff', unknown: 'stUnknown' };

/** The temperature with one decimal and a real minus sign (−18.4). */
export function fmt1(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  const r = Math.round(v * 10) / 10;
  return (Object.is(r, -0) ? 0 : r).toFixed(1).replace('-', '−');
}

/** A unit with a sensor problem the operator should fix (idea 8: the "sensors offline" tile widened to sensor health). */
export function hasHealthIssue(u: TempUnit): boolean {
  return !!u.health && (u.health.battery_low || !!u.health.frozen_since || u.health.signal_weak);
}

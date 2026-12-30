/**
 * ENTRY-SLIM-2860: the part of api/devices.ts that the first screen needs, in the entry chunk. The rest of that module stays out of it
 * (scripts/lazy-tags-check.mjs, NOT_IN_ENTRY): a module of the entry chunk imports from here, every other one from ./devices.
 */
import { get, post } from './client';
import type * as Wire from './generated/wire-devices';
import { tr } from '../i18n/msg/api-devices';
import type { DeviceTree, TileKind, DevicesRefreshResult, PoolEntity } from './devices';

export const getDevicesTree = () => get<DeviceTree>('devices/tree');

export const TILE_KINDS: TileKind[] = ['lights', 'switches', 'covers', 'climate', 'heating', 'media', 'locks', 'alarm'];

export const refreshDevicesFromHa = () => post<DevicesRefreshResult>('devices/refresh');

export const getEntityPool = () => get<Omit<Wire.DeviceEntityPool, 'entities'> & { entities: PoolEntity[] }>('devices/entity-pool');

export const HVAC_HE: Record<string, string> = { heat: tr('חימום'), cool: tr('קירור'), heat_cool: tr('חימום/קירור'), auto: tr('אוטומטי'), dry: tr('ייבוש'), fan_only: tr('מאוורר'), off: tr('כבוי') };

export const ALARM_HE: Record<string, string> = {
  disarmed: tr('מנוטרלת'),
  armed_home: tr('דרוכה (בית)'),
  armed_away: tr('דרוכה (חוץ)'),
  armed_night: tr('דרוכה (לילה)'),
  armed_vacation: tr('דרוכה (חופשה)'),
  armed_custom_bypass: tr('דרוכה (מותאם)'),
  pending: tr('ממתינה'),
  arming: tr('נדרכת…'),
  disarming: tr('מנוטרלת…'),
  triggered: tr('הופעלה!'),
  unavailable: tr('לא זמינה'),
  unknown: tr('לא ידוע'),
};

/* AREA-HONEST-COUNT-2540 (deep review SCR-09): the alarm summary of several panels / scopes - the server's rule (services/devices.py
 * ALARM_RANKS), repeated for the sums the client makes itself (several buildings, the demo trees): the most urgent KNOWN state wins -
 * triggered > pending > armed_* (or a state the table does not name) > arming > disarming > disarmed; "unknown" / "unavailable" only
 * when no state is known ("unknown" before "unavailable"). Equal ranks keep the first. */
const ALARM_RANKS: Record<string, number> = { unavailable: 0, unknown: 1, disarmed: 2, disarming: 3, arming: 4, pending: 6, triggered: 7 };

export function alarmRank(state: string | null | undefined): number {
  return !state ? 1 : (ALARM_RANKS[state] ?? 5);
}

/** A summary state the screen can vouch for (not unknown / unavailable). */
export const alarmKnown = (state: string | null | undefined): boolean => !!state && alarmRank(state) >= 2;

/** A known state other than disarmed: the summary is drawn stronger ("needs a look"). An unknown state never is. */
export const alarmWarm = (state: string | null | undefined): boolean => alarmKnown(state) && state !== 'disarmed';

export function mergeAlarm(current: string | null, other: string | null | undefined): string | null {
  if (!other) return current;
  return current === null || alarmRank(other) > alarmRank(current) ? other : current;
}

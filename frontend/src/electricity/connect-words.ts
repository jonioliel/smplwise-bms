import type { ConnectCheck, ConnectPlaces, FoundMeter, LinkState, MeterPlace } from '../api/electricity-connect';
import { tr } from '../i18n/msg/electricity';
import { kindOf } from './connect-logic';
import { unitName } from './unit-name';

/** METERS-EASY-CONNECT-2780: the words for the codes of the meter connection (services/meter_connect.py, meter_discovery.py). */

const LINK: Record<Exclude<LinkState, 'ok' | 'none'>, string> = {
  waiting: tr('מחכה לקריאה הראשונה'),
  communication_error: tr('אין תקשורת עם המונה'),
  serial_mismatch: tr('המספר הסידורי שונה מזה שהוגדר'),
  model_mismatch: tr('דגם המונה שונה מזה שהוגדר'),
  identity_error: tr('לא הצלחנו לזהות את המונה'),
  format_detection_pending: tr('המונה עדיין מזוהה, נסו שוב בקרוב'),
  read_error: tr('חלק מהקריאות נכשלו'),
  unknown: tr('מצב הקריאה לא ידוע'),
};
/** What the meter's connection says, '' when it is fine or says nothing. */
export const linkText = (state: LinkState): string => (state === 'ok' || state === 'none' ? '' : LINK[state]);

const REASON: Record<string, string> = {
  no_reading: tr('אין קריאה כרגע'),
  periodic: tr('מתאפס בכל יום או חודש'),
  resets: tr('מתאפס מדי פעם'),
  phase_only: tr('נמצא רק מונה של פאזה אחת'),
  tariff_only: tr('נמצא רק מונה של תעריף אחד'),
  several_counters: tr('במכשיר יש כמה מונים'),
  no_device: tr('לא ידוע לאיזה מכשיר הוא שייך'),
  no_device_class: tr('סוג המונה לא מוגדר'),
  no_state_class: tr('לא ברור אם המונה מצטבר'),
};
/** Why a found meter deserves a look before it is connected ('' = nothing). The link's own fault comes first. */
export function doubtText(m: FoundMeter): string {
  return linkText(m.link.state) || (m.counter.value == null ? tr('אין קריאה כרגע') : m.confidence === 'high' ? '' : (m.reasons.map((r) => REASON[r]).find(Boolean) ?? tr('כדאי לבדוק שזה המונה הנכון')));
}

const PROBLEM: Record<string, string> = {
  exists: tr('המונה כבר מחובר'),
  duplicate_ref: tr('המונה נבחר פעמיים'),
  source_missing: tr('המונה לא נמצא יותר'),
  name_taken: tr('יש כבר מונה בשם הזה'),
  place_missing: tr('המיקום שנבחר לא נמצא יותר'),
  no_reading: tr('אין קריאה כרגע'),
  reading_changed: tr('הקריאה ירדה מאז הבדיקה. בדקו שוב'),
  sensor_missing: tr('אחת המדידות של המונה לא נמצאה'),
  sensor_unsuitable: tr('אחת המדידות של המונה לא מתאימה'),
  ratio_included: tr('הקריאות כבר כוללות את מקדם השנאי'),
  ratio_not_supported: tr('למונה מים אין מקדם שנאי'),
  water_off: tr('מודול המים כבוי'),
  water_denied: tr('אין לכם הרשאה לנהל מוני מים'),
  not_saved: tr('השמירה נכשלה. נסו שוב'),
  returned_energy: tr('זה מונה של אנרגיה שחוזרת לרשת'),
};
const WARNING: Record<string, string> = {
  no_reading: tr('יחובר בלי קריאה'),
  resets: tr('מתאפס מדי פעם'),
  no_device_class: tr('סוג המונה לא מוגדר'),
  power_mismatch: tr('ההספק לא מתאים לזרם. בדקו את מקדם השנאי'),
};
export const problemText = (code: string | null | undefined): string => (code ? (PROBLEM[code] ?? tr('המונה לא מתאים לחיבור')) : '');

/** One line for a checked meter: the fault of its connection explains a missing reading better than "no reading". */
export function checkText(c: ConnectCheck): string {
  const code = c.problems[0] ?? c.warnings[0];
  if (!code) return '';
  const link = code === 'no_reading' ? linkText(c.link.state) : '';
  if (link) return link;
  return c.problems.length ? problemText(code) : (WARNING[code] ?? '');
}

const MEASURE: Record<string, string> = {
  power: tr('הספק'), current: tr('זרם'), voltage: tr('מתח'), power_factor: tr('מקדם הספק'), frequency: tr('תדר'),
  reactive_power: tr('הספק ריאקטיבי'), apparent_power: tr('הספק מדומה'), energy_export: tr('אנרגיה חוזרת'),
};
/** What the meter's device measures besides its counter: a short line and the full list for its tooltip. */
export function measuresText(m: FoundMeter): { short: string; full: string } {
  if (m.medium === 'water') return { short: tr('מונה מים'), full: '' };
  const roles = Object.keys(MEASURE).filter((r) => m.sensors.some((s) => s.role === r)).map((r) => MEASURE[r]);
  if (!roles.length) return { short: tr('צריכה בלבד'), full: '' };
  const phases = new Set(m.sensors.map((s) => s.slot).filter((s) => s && /^[123]$/.test(s))).size;
  const parts = [phases > 1 ? tr('{n} פאזות', { n: phases }) : '', m.tariffs.length > 1 ? tr('{n} תעריפים', { n: m.tariffs.length }) : ''].filter(Boolean);
  const n = m.sensors.length;
  return { short: [n === 1 ? tr('צריכה ומדידה אחת') : tr('צריכה ועוד {n} מדידות', { n }), ...parts].join(' · '), full: roles.join(', ') };
}

export const placeText = (p: MeterPlace): string => (p.unit_label ? `${unitName(p.unit_kind, p.unit_label)} · ${p.floor_name}` : p.floor_name);

/** The places of a select, floor by floor: the whole floor (a shared meter) and its units. The building is named only when there are several. */
export interface PlaceGroup {
  label: string;
  options: { key: string; label: string }[];
}
export function placeGroups(places: ConnectPlaces): PlaceGroup[] {
  const several = new Set(places.floors.map((f) => f.building_id)).size > 1;
  return places.floors.map((f) => ({
    label: several ? `${f.building_name} · ${f.name}` : f.name,
    options: [{ key: `f:${f.id}`, label: tr('{floor}, משותף', { floor: f.name }) }, ...places.units.filter((u) => u.floor_id === f.id).map((u) => ({ key: `u:${u.id}`, label: unitName(u.kind, u.label) }))],
  }));
}
/** A suggested place in words ("משרד 7 · קומה 1"), '' when it is not offered. */
export function placeKeyText(key: string, places: ConnectPlaces): string {
  const u = key.startsWith('u:') ? places.units.find((x) => x.id === key.slice(2)) : undefined;
  const f = places.floors.find((x) => x.id === (u ? u.floor_id : key.slice(2)));
  return f ? (u ? `${unitName(u.kind, u.label)} · ${f.name}` : f.name) : '';
}

/** Why a found meter cannot be chosen ('' = it can). */
export function closedText(m: FoundMeter): string {
  const k = kindOf(m);
  return k === 'connected' ? tr('מחובר') : k === 'blocked' ? problemText(m.blocked) : '';
}

/**
 * SCHEDULE-AREA-CLIMATE: what an hour that turns on asks of the air conditioners of a place - a mode, a temperature and a fan speed. The units are not alike: the server says
 * how many of them take each choice, and the lines here say what the others do. Pure, no DOM.
 */
import { climateWord } from '../api/devices';
import type { ClimateOptions, ClimateWish, TargetNow, TargetRun, TargetSpec } from '../api/schedule-targets';
import { sameWish } from '../api/schedule-targets';
import { tr } from '../i18n/msg/schedule-targets';

/** These modes aim at no temperature. */
const NO_TEMPERATURE = ['dry', 'fan_only'];
export const takesTemperature = (mode: string): boolean => !NO_TEMPERATURE.includes(mode);

/** "קירור 24° · מאוורר גבוה" */
export const wishWords = (c: ClimateWish): string =>
  [`${climateWord('hvac', c.hvac_mode)}${c.temperature === null ? '' : ` ${c.temperature}°`}`, c.fan_mode ? tr('מאוורר {speed}', { speed: climateWord('fan', c.fan_mode) }) : ''].filter(Boolean).join(' · ');

/** The wish with another mode; '' leaves the air conditioners as they are. */
export function withMode(c: ClimateWish | null, mode: string): ClimateWish | null {
  return mode ? { hvac_mode: mode, temperature: takesTemperature(mode) ? c?.temperature ?? null : null, fan_mode: c?.fan_mode ?? null } : null;
}

/** A temperature as it was typed, inside what the units of the place take; null for none. */
export function typedTemperature(text: string, o: ClimateOptions | null): number | null {
  const n = Number(text.trim().replace(',', '.'));
  return !text.trim() || !Number.isFinite(n) ? null : Math.min(o?.max_temp ?? 35, Math.max(o?.min_temp ?? 5, n));
}

/** What to choose from, with how many of the units take it when not all of them do. A choice that no unit takes now stays in the list while it is chosen. */
export function choicesOf(list: readonly { value: string; count: number }[], all: number, chosen: string | null, word: (v: string) => string): { value: string; label: string }[] {
  const same = (v: string) => v.toLowerCase() === chosen?.toLowerCase();
  const rows = chosen && !list.some((x) => same(x.value)) ? [...list, { value: chosen, count: all ? 0 : -1 }] : list;
  return rows.map((x) => ({ value: same(x.value) ? chosen! : x.value, label: x.count < 0 || x.count === all ? word(x.value) : tr('{word} ({n} מתוך {all})', { word: word(x.value), n: x.count, all }) }));
}

/** What the units that do not take all of the wish do, from the server's answer for the same wish. */
export function wishNotes(now: TargetNow | null, c: ClimateWish | null): string[] {
  const s = c ? now?.slots.find((x) => x.action === 'on' && sameWish(x.climate, c)) : undefined;
  if (!s) return [];
  const out: string[] = [];
  if (s.no_mode) out.push(s.no_mode === 1 ? tr('מזגן אחד לא תומך במצב הזה, ולכן לא יידלק.') : tr('{n} מזגנים לא תומכים במצב הזה, ולכן לא יידלקו.', { n: s.no_mode }));
  if (s.other_temperature) out.push(s.other_temperature === 1 ? tr('מזגן אחד יקבל את הטמפרטורה הקרובה ביותר שהוא מאפשר.') : tr('{n} מזגנים יקבלו את הטמפרטורה הקרובה ביותר שהם מאפשרים.', { n: s.other_temperature }));
  if (s.no_temperature) out.push(s.no_temperature === 1 ? tr('מזגן אחד יידלק בלי הטמפרטורה, כי אי אפשר לקבוע לו אותה.') : tr('{n} מזגנים יידלקו בלי הטמפרטורה, כי אי אפשר לקבוע להם אותה.', { n: s.no_temperature }));
  if (s.no_fan) out.push(s.no_fan === 1 ? tr('מזגן אחד יידלק בלי לשנות את מהירות המאוורר, כי אין לו המהירות הזאת.') : tr('{n} מזגנים יידלקו בלי לשנות את מהירות המאוורר, כי אין להם המהירות הזאת.', { n: s.no_fan }));
  return out;
}

const some = (names: string[]): string => (names.length > 3 ? tr('{name} ועוד {n}', { name: names.slice(0, 3).join(', '), n: names.length - 3 }) : names.join(', '));

/** The same after a run, with the names. */
export function runNotes(d: NonNullable<TargetRun['detail']>): string[] {
  const list = d.climate ?? [];
  const of = (pick: (x: (typeof list)[number]) => boolean, word = (x: (typeof list)[number]) => x.name) => some(list.filter(pick).map(word));
  const none = of((x) => x.no_mode), other = of((x) => x.other_temperature !== null, (x) => `${x.name} (${x.other_temperature}°)`), bare = of((x) => x.no_temperature), fan = of((x) => x.no_fan);
  return [
    none && tr('לא נדלקו, כי אין להם את המצב שנבחר: {names}.', { names: none }),
    other && tr('קיבלו את הטמפרטורה הקרובה ביותר: {names}.', { names: other }),
    bare && tr('נדלקו בלי הטמפרטורה: {names}.', { names: bare }),
    fan && tr('נדלקו בלי מהירות המאוורר: {names}.', { names: fan }),
  ].filter(Boolean);
}

/** The wish of each hour; an hour that turns off, and a schedule without air conditioners, ask for nothing. */
export const wishesOf = (t: Pick<TargetSpec, 'kinds' | 'slots' | 'climate'>): (ClimateWish | null)[] => t.slots.map((s, i) => (s === 'on' && t.kinds.includes('climate') ? t.climate?.[i] ?? null : null));

/**
 * VIRTUAL-METER-UI-2810: what is said about a virtual meter, the same on every screen: that it is virtual, how many of its meters are in a number, who is not and
 * since when, which way the number is wrong. No DOM; the marks themselves are in marks.ts.
 */
import type { VirtualItem, VirtualMissing, VirtualOffer, VirtualOverlap, VirtualSum } from '../api/electricity-virtual';
import { inLang, type UnitWords } from '../i18n/unit-name';
import { inHebrew, vt, type VirtualKey } from '../i18n/virtual-meters';
import { sinceText } from '../meter-control/when';
import { isPart, takeOff, twiceOf, type Lack, type Sides } from './model';

type Count = Pick<VirtualSum, 'counted' | 'of'>;
/** "7 of 8 counted". */
export const countedText = (s: Count): string => vt(s.counted === 1 ? 'countedOne' : 'counted', { n: s.counted, of: s.of });
export const countedShort = (s: Count): string => vt('countedShort', { n: s.counted, of: s.of });

/** Why a meter is not counted, with the time it is known from. */
export function whyText(m: Pick<VirtualMissing, 'reason' | 'since'>): string {
  const key = `why_${m.reason}` as VirtualKey;
  const dated = ['paused', 'not_reporting', 'late', 'removed', 'connected_later'].includes(m.reason);
  return m.since && dated ? vt(`${key}At` as VirtualKey, { t: sinceText(Date.parse(m.since)) }) : vt(key);
}
export const nameOf = (name: string | null): string => name || vt('gone');
const list = (names: readonly string[], max: number): string => names.slice(0, max).join(', ') + (names.length > max ? ` ${vt('more', { n: names.length - max })}` : '');
export const namesText = (names: readonly (string | null)[], max = 3): string => list(names.map(nameOf), max);
export const missingText = (missing: readonly VirtualMissing[], max = 3): string => list(missing.map((m) => vt('who', { name: nameOf(m.name), why: whyText(m) })), max);

/** The times in which a line lacks somebody, with the words a chart writes on them. */
export const lackSpans = (lacks: readonly Lack[]): { from: number; to: number; label: string }[] =>
  lacks.map((l) => ({ from: l.from, to: l.to, label: l.who.length === 1 ? vt('without', { name: nameOf(l.who[0] ?? null) }) : vt('withoutN', { n: l.who.length }) }));

/** Which way the truth lies: `actual` is the server's. */
export const wayText = (s: Pick<VirtualSum, 'actual'>): string => (s.actual ? vt(s.actual) : '');
/** Everything about a number that lacks somebody: how many, who, since when, and which way. */
export function lackText(s: VirtualSum, max = 3): string {
  if (!isPart(s)) return countedText(s);
  return [countedText(s), vt(s.missing.length === 1 ? 'lackOne' : 'lackMany', { who: missingText(s.missing, max) }), wayText(s)].filter(Boolean).join('. ');
}
/** The same beside the number it speaks of, without the count. */
export const lackNow = (s: VirtualSum, max = 3): string => [vt(s.missing.length === 1 ? 'lackNowOne' : 'lackNowMany', { who: missingText(s.missing, max) }), wayText(s)].filter(Boolean).join('. ');

const some = (n: number): string => (n === 1 ? vt('one') : vt('many', { n }));
/** "The sum of 8 meters", "3 meters less 2 meters". `after`: it goes on a line that has begun, so no capital in the middle of it. */
export function madeOf(v: Pick<VirtualItem, 'add' | 'subtract' | 'plain'>, after = false): string {
  const sum = !v.subtract.length ? vt('sumOf', { n: some(v.add.length) }) : vt('less', { a: some(v.add.length), b: some(v.subtract.length) });
  const text = v.plain ? sum : `${sum}, ${vt('byFormula')}`;
  return after ? text.charAt(0).toLowerCase() + text.slice(1) : text;
}

/** Where it stands: a floor, a whole building, or no place at all. `several`: the installation has more than one building, so the name of the building is said. */
export function placeText(place: VirtualItem['place'], several: boolean): string {
  if (!place) return vt(several ? 'wholeSite' : 'wholeBuilding');
  if (!place.floor_id) return several ? place.building_name : vt('wholeBuilding');
  return several ? `${place.building_name}, ${place.floor_name ?? ''}` : (place.floor_name ?? '');
}

/** "All the shops" in Hebrew is one word joined to the noun: on the last word of a construct ("עמדות טעינה"), on both of a noun with its adjective ("שטחים משותפים"). */
export function allOf(what: string): string {
  if (!inHebrew() || !/^[\u05d0-\u05ea]/.test(what)) return vt('allOfPlain', { what });
  const words = what.trim().split(/\s+/);
  const last = words.at(-1) ?? '';
  if (words.length === 1) return vt('allOf', { what });
  if (!/^[\u05d0-\u05ea]/.test(last)) return vt('allOfPlain', { what });
  const pair = words.length === 2 && /(ים|ות)$/.test(last) && !/י$/.test(words[0] ?? '');
  const the = vt('theWord', { word: last });
  return pair ? vt('allOf', { what: `${words[0]} ${the}` }) : vt('allOfPlain', { what: [...words.slice(0, -1), the].join(' ') });
}
const MANY: readonly VirtualKey[] = ['many_shop', 'many_office', 'many_apartment', 'many_parking', 'many_storage', 'many_shared', 'many_board'];
/** Many meters of one kind; a kind the building named itself is said by its own word, and units nobody gave a kind are units. */
export function manyName(type: string, typeName: string): string {
  const key = MANY.find((k) => k === `many_${type}`);
  return vt(key ?? (!typeName ? 'many_other' : type ? 'ofType' : 'many_unit'), { name: typeName });
}
const capital = (s: string): string => (inHebrew() ? s : s.charAt(0).toUpperCase() + s.slice(1));
/** The name an offer gives. `twin`: another offer has the same words (a second building), so the building is named too. */
export function offerName(o: VirtualOffer, twin = false): string {
  const label = inLang(o.label as unknown as UnitWords | null);
  const name = o.kind === 'unit_type' ? allOf(inHebrew() ? label : label.toLowerCase()) : o.kind === 'main_minus_units' ? vt('minusUnits', { name: o.name ?? '' }) : (o.name ?? '');
  return capital(twin && o.place ? vt('allOfAt', { name, place: o.place.building_name }) : name);
}
/** The offers by their names, each name once. */
export function named(offers: readonly VirtualOffer[]): { offer: VirtualOffer; name: string }[] {
  const plain = offers.map((o) => offerName(o));
  return offers.map((offer, i) => ({ offer, name: plain.filter((n) => n === plain[i]).length > 1 ? offerName(offer, true) : (plain[i] ?? '') }));
}

/** Meters that are counted twice, in words; `take` = the ones a press takes out. */
export function twiceText(overlaps: readonly VirtualOverlap[]): { text: string; take: string[]; sure: boolean }[] {
  const { sure, maybe } = twiceOf(overlaps);
  const say = (l: readonly VirtualOverlap[], one: VirtualKey, many: VirtualKey): string => {
    const [first] = l;
    const above = new Set(l.map((o) => o.above_id));
    return vt(l.length === 1 ? one : above.size > 1 && many === 'twiceMany' ? 'twiceSome' : many, { n: l.length, name: first?.name ?? '', above: [...new Set(l.map((o) => o.above_name))].slice(0, 2).join(', ') });
  };
  return [
    ...(sure.length ? [{ text: say(sure, 'twiceOne', 'twiceMany'), take: sure.map((o) => o.meter_id), sure: true }] : []),
    ...(maybe.length ? [{ text: say(maybe, 'maybeOne', 'maybeMany'), take: maybe.map((o) => o.meter_id), sure: false }] : []),
  ];
}
/** What a press takes out, and its words: the meters inside the other one, or that one where nothing would be left to sum without them. */
export function outOf(s: Sides, t: { take: readonly string[] }, overlaps: readonly VirtualOverlap[]): { ids: readonly string[]; text: string } {
  const left = (ids: readonly string[]): number => ((x) => (x.add.length ? x.add.length + x.subtract.length : 0))(takeOff(s, ids));
  const above = overlaps.filter((o) => t.take.includes(o.meter_id));
  const ids = [...new Set(above.map((o) => o.above_id))];
  if (left(t.take) < 2 && left(ids) >= 2) return { ids, text: vt('takeOutAbove', { name: [...new Set(above.map((o) => o.above_name))].join(', ') }) };
  return { ids: t.take, text: vt(t.take.length === 1 ? 'takeOutOne' : 'takeOutMany') };
}
/** The same on the page of a sum that was saved like this. */
export function isTwiceText(overlaps: readonly VirtualOverlap[]): string {
  const { sure, maybe } = twiceOf(overlaps);
  const say = (l: readonly VirtualOverlap[], one: VirtualKey, many: VirtualKey): string[] =>
    l.length ? [vt(l.length === 1 ? one : many, { n: l.length, name: l[0]?.name ?? '', above: [...new Set(l.map((o) => o.above_name))].slice(0, 2).join(', ') })] : [];
  return [...say(sure, 'isTwiceOne', 'isTwiceMany'), ...say(maybe, 'isMaybeOne', 'isMaybeMany')].join(' ');
}

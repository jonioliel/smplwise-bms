/**
 * SCHEDULE-AREA-SCREEN-2850: the pure rules of a schedule on a place (no DOM): the tree of places, what a press on one does, what each slot does, the checks before
 * the save, and the lines that the editor, the list and the details share. Who is in the place is always the server's answer, never counted here from a saved list.
 */
import type { DraftSlot, Problem, Schedule, ScheduleDraft } from '../api/schedules';
import type { ClimateWish, PlaceKind, PlaceOption, PlaceRef, ScheduleTarget, TargetChoice, TargetKind, TargetLeftOut, TargetMember, TargetNow, TargetRun, TargetSpec, Turn } from '../api/schedule-targets';
import { placeKey, sameWish } from '../api/schedule-targets';
import { roomLabels } from '../api/room-labels';
import { byRoomNumber } from '../api/sub-areas';
import { intentOfAction, type EditSlot, type Intent } from './schedule-edit-logic';
import { runNotes, wishWords, wishesOf } from './schedule-target-climate';
import { tr } from '../i18n/msg/schedule-targets';

// ------------------------------------------------------------------------------------------------ places

export interface PlaceNode extends PlaceRef {
  key: string;
  name: string;
  /** Devices of the chosen kinds in it. */
  count: number;
  children: PlaceNode[];
}

const LEVEL: Record<PlaceKind, number> = { floor: 0, sub_area: 1, area: 2 };

/** The flat answer as a tree: a floor, its sub-areas, their rooms. A place whose parent is not in the answer stands by itself. On a divided floor the rooms stand by their
 * numbers, those in no sub-area last, as in the other trees of places. */
export function placeTree(list: readonly PlaceOption[], kinds: readonly string[]): PlaceNode[] {
  const nodes = list.map((p) => ({ from: p, node: { kind: p.kind, id: p.id, key: placeKey(p), name: p.name, count: p.kind === 'area' ? kinds.reduce((n, k) => n + (p.counts[k] ?? 0), 0) : 0, children: [] } as PlaceNode }));
  const roots: PlaceNode[] = [];
  for (const { from, node } of nodes) {
    // the nearest level above: a floor and a sub-area may carry the same id
    const up = nodes.filter((x) => x.from.id === from.parent_id && LEVEL[x.from.kind] < LEVEL[from.kind]).sort((a, b) => LEVEL[b.from.kind] - LEVEL[a.from.kind])[0];
    (up ? up.node.children : roots).push(node);
  }
  const rooms = (list: PlaceNode[]) => list.filter((n) => n.kind === 'area').sort(byRoomNumber);
  for (const { node: n } of nodes) {
    if (n.kind === 'sub_area' || n.children.some((c) => c.kind === 'sub_area')) n.children = [...n.children.filter((c) => c.kind !== 'area'), ...rooms(n.children)];
  }
  const sum = (n: PlaceNode): number => (n.count = n.children.length ? n.children.reduce((s, c) => s + sum(c), 0) : n.count);
  roots.forEach(sum);
  return roots;
}

const below = (n: PlaceNode): PlaceNode[] => n.children.flatMap((c) => [c, ...below(c)]);

export function findPlace(tree: readonly PlaceNode[], p: PlaceRef): PlaceNode | undefined {
  return tree.flatMap((n) => [n, ...below(n)]).find((n) => n.key === placeKey(p));
}

/** A place that was chosen before, as the schedule or the last choice named it. */
export type KnownPlace = PlaceRef & { name: string; state?: string };

const notOffered = (list: readonly PlaceOption[], chosen: readonly PlaceRef[]): PlaceRef[] => {
  const keys = new Set(list.map(placeKey));
  return chosen.filter((p) => !keys.has(placeKey(p)));
};
const stateIn = (p: PlaceRef, known: readonly KnownPlace[]): string => known.find((k) => !!k.state && placeKey(k) === placeKey(p))?.state ?? '';
const isThere = (p: PlaceRef, known: readonly KnownPlace[]): boolean => !['', 'gone'].includes(stateIn(p, known));

/** The chosen places that are there and are not offered: a sub-area without rooms, a room without devices, or one that this person does not choose from. They stay in the
 * schedule until they are taken off. */
export const emptiedPlaces = (list: readonly PlaceOption[], chosen: readonly PlaceRef[], known: readonly KnownPlace[]): PlaceRef[] => notOffered(list, chosen).filter((p) => isThere(p, known));

/** The chosen places that are not found: deleted, or never known here. */
export const missingPlaces = (list: readonly PlaceOption[], chosen: readonly PlaceRef[], known: readonly KnownPlace[] = []): PlaceRef[] => notOffered(list, chosen).filter((p) => !isThere(p, known));

/** Why a place that is there is not among those to choose from. */
export function apartText(p: PlaceRef, known: readonly KnownPlace[]): string {
  if (stateIn(p, known) !== 'empty') return tr('המקום לא מופיע עכשיו ברשימה.');
  return p.kind === 'sub_area' ? tr('אין בו כרגע חדרים שאפשר לבחור. חדר שיתווסף אליו ייכלל בתזמון.') : tr('אין בו כרגע התקנים שאפשר לבחור.');
}

/** The chosen kinds that are not offered any more: closed in the settings after the save. */
export const closedKinds = (chosen: readonly string[], offered: readonly TargetKind[]): string[] => chosen.filter((v) => !offered.some((k) => k.value === v));

/** How a place stands: chosen itself, covered by a chosen place above it, or with a chosen place inside. */
export function placeMark(n: PlaceNode, above: readonly PlaceNode[], chosen: readonly PlaceRef[]): 'on' | 'covered' | 'some' | 'off' {
  const keys = new Set(chosen.map(placeKey));
  if (above.some((a) => keys.has(a.key))) return 'covered';
  if (keys.has(n.key)) return 'on';
  return below(n).some((c) => keys.has(c.key)) ? 'some' : 'off';
}

/** A chosen place takes the place of the chosen ones inside it. */
export function pressPlace(chosen: readonly PlaceRef[], n: PlaceNode, on: boolean): PlaceRef[] {
  const drop = new Set([n.key, ...(on ? below(n).map((c) => c.key) : [])]);
  const rest = chosen.filter((p) => !drop.has(placeKey(p)));
  return on ? [...rest, { kind: n.kind, id: n.id }] : rest;
}

/** The rows that open at first: those above a chosen place, or the only floor. */
export function openAtFirst(tree: readonly PlaceNode[], chosen: readonly PlaceRef[]): string[] {
  const out = tree.flatMap((n) => [n, ...below(n)]).filter((n) => placeMark(n, [], chosen) === 'some').map((n) => n.key);
  return out.length || tree.length !== 1 ? out : [tree[0].key];
}

// ------------------------------------------------------------------------------------------------ slots

const OFF: readonly Intent['kind'][] = ['off', 'close'];

/** What a slot does when its schedule moves from devices to a place: it turns off only when all that it did was to turn off. */
export function turnOf(s: EditSlot): Turn {
  if (s.turn) return s.turn;
  const read = s.actions.length ? s.actions.map((a) => intentOfAction(a)?.kind) : [s.intent?.kind];
  return read.every((k) => !!k && OFF.includes(k)) ? 'off' : 'on';
}

/** What the hour asked of its air conditioners when it named them; null when it asked nothing, or not the same of all of them. */
function wishOfActions(s: EditSlot): ClimateWish | null {
  if (s.turn) return s.climate ?? null;
  const all = s.actions.filter((a) => a.service === 'climate.set_temperature' || a.service === 'climate.set_hvac_mode').map((a) => ({
    hvac_mode: typeof a.data.hvac_mode === 'string' ? a.data.hvac_mode : '', temperature: typeof a.data.temperature === 'number' ? a.data.temperature : null, fan_mode: null }));
  return all.length && !['', 'off'].includes(all[0].hvac_mode) && all.every((c) => sameWish(c, all[0])) ? all[0] : null;
}

export const slotsForPlace = (slots: readonly EditSlot[]): EditSlot[] => slots.map((s) => ({ uid: s.uid, start: s.start, stop: s.stop, actions: [], turn: turnOf(s), climate: wishOfActions(s) }));

/** Back to devices: each slot keeps what it did, for the devices that are chosen now. */
export const slotsForDevices = (slots: readonly EditSlot[]): EditSlot[] => slots.map(({ turn, climate, ...s }) => (turn ? { ...s, intent: backTo(turn, climate) } : s));

const backTo = (turn: Turn, c: ClimateWish | null | undefined): Intent =>
  turn === 'on' && c && c.temperature !== null && (c.hvac_mode === 'cool' || c.hvac_mode === 'heat') ? { kind: 'climate', mode: c.hvac_mode, temp: c.temperature } : { kind: turn };

/** The slots of a draft with what each of them does; a draft on devices is given back as it is. */
export const withTurns = (slots: readonly DraftSlot[], t: TargetSpec | null | undefined): (DraftSlot & Pick<EditSlot, 'turn' | 'climate'>)[] => slots.map((s, i) => (t ? { ...s, actions: [], turn: t.slots[i] ?? 'off', climate: t.climate?.[i] ?? null } : s));

/**
 * The draft as it is sent. The hours are shown by the clock, and that order moves with the sun, while the server reads what each hour does by the order it holds. As long as
 * the hours of a saved schedule on a place are the same ones, they go back in the order of the server. `shown[i]` is where the sent hour `i` is on the screen.
 */
export function asStored(d: ScheduleDraft, held: ScheduleDraft | null): { draft: ScheduleDraft; shown: number[] } {
  const shown = d.slots.map((_, i) => i);
  if (!d.target || !held?.target || held.slots.length !== shown.length) return { draft: d, shown };
  const keys = (x: ScheduleDraft) => x.slots.map((s, i) => { const c = x.target?.climate?.[i]; return `${s.start}|${s.stop ?? ''}|${x.target?.slots[i] ?? ''}|${c ? [c.hvac_mode, c.temperature, c.fan_mode].join('|') : ''}`; });
  const mine = keys(d), order: number[] = [];
  for (const k of keys(held)) order.push(mine.findIndex((x, i) => x === k && !order.includes(i)));
  if (order.includes(-1)) return { draft: d, shown };
  const { slots, target } = d;
  return { draft: { ...d, slots: order.map((i) => slots[i]), target: { ...target, slots: order.map((i) => target.slots[i]), ...(target.climate ? { climate: order.map((i) => target.climate![i] ?? null) } : {}) } }, shown: order };
}

/** What the server said of a sent hour, about the hour as it is shown. */
export const problemsShown = <P extends Problem>(list: readonly P[], shown: readonly number[]): P[] =>
  list.map((p) => (p.path ? { ...p, path: p.path.replace(/^((?:target\.)?slots\[)(\d+)(?=\])/, (_, a: string, i: string) => `${a}${shown[Number(i)] ?? i}`) } : p));

/** A new slot does the opposite of the last one of the day; the first one turns on, unless nothing there may be turned on. */
export function nextTurn(slots: readonly EditSlot[], startOf: (s: EditSlot) => number, offOnly: boolean): Turn {
  if (offOnly) return 'off';
  const last = [...slots].sort((a, b) => startOf(a) - startOf(b)).pop();
  return last && turnOf(last) === 'on' ? 'off' : 'on';
}

export function offAtEnd(s: EditSlot | undefined): Pick<EditSlot, 'start' | 'stop' | 'actions' | 'turn'> | null {
  return s?.turn === 'on' && s.stop && s.stop !== '00:00:00' ? { start: s.stop, stop: null, actions: [], turn: 'off' } : null;
}

export function pairedOffTurn(slots: readonly EditSlot[], i: number): number | null {
  const off = offAtEnd(slots[i]);
  const j = off ? slots.findIndex((o) => o.start === off.start && o.turn === 'off') : -1;
  return j >= 0 ? j : null;
}

export const turnWord = (t: Turn): string => (t === 'on' ? tr('הדלקה') : tr('כיבוי'));
/** "הדלקה · קירור 24°" */
export const turnWords = (t: Turn, c: ClimateWish | null | undefined): string => (t === 'on' && c ? `${turnWord(t)} · ${wishWords(c)}` : turnWord(t));

// ------------------------------------------------------------------------------------------------ the draft

export function specOf(c: TargetChoice, slots: readonly EditSlot[]): TargetSpec {
  const t = { places: c.places.map((p) => ({ kind: p.kind, id: p.id })), kinds: [...c.kinds], excluded: [...c.excluded], slots: slots.map(turnOf), climate: slots.map((s) => s.climate ?? null) };
  return { ...t, climate: wishesOf(t) };
}

/** Every chosen kind may only be turned off. */
export const onlyOff = (chosen: readonly string[], kinds: readonly TargetKind[]): boolean => chosen.length > 0 && chosen.every((v) => !!kinds.find((k) => k.value === v)?.off_only);

export const kindWords = (chosen: readonly string[], kinds: readonly TargetKind[]): string => kinds.filter((k) => chosen.includes(k.value)).map((k) => k.label).join(', ');

/** The kinds that are only turned off, in the words of a sentence; a kind that is new here keeps the server's label. */
const offWord = (k: TargetKind): string => (k.value === 'heating' ? tr('החימום') : k.value === 'screens' ? tr('הטלוויזיות והנגנים') : k.label);

/** The chosen kinds that a slot that turns on leaves as they are; '' when there are none. */
export function leftOnText(chosen: readonly string[], kinds: readonly TargetKind[]): string {
  const off = kinds.filter((k) => k.off_only && chosen.includes(k.value)).map(offWord);
  if (!off.length) return '';
  const last = off.pop()!;
  return tr('באזור שלם אפשר רק לכבות את {kinds} שבו.', { kinds: off.length ? tr('{names} ואת {last}', { names: off.reduce((a, b) => tr('{a}, את {b}', { a, b })), last }) : last });
}

/** Nothing but air conditioners can be turned on there, so an hour that turns on needs their mode. */
export const onlyAir = (chosen: readonly string[], kinds: readonly TargetKind[]): boolean => chosen.includes('climate') && chosen.every((v) => v === 'climate' || !!kinds.find((k) => k.value === v)?.off_only);

/** The target as it is asked about. A kind that is only turned off is counted as such also while a slot still turns on; that slot is an error of its own. */
export const askedOf = (t: TargetSpec, kinds: readonly TargetKind[]): TargetSpec => {
  if (!t.slots.length || onlyOff(t.kinds, kinds)) return { ...t, slots: ['off'], climate: [null] };
  const wishes = wishesOf(t), air = onlyAir(t.kinds, kinds); // the same for an hour whose mode was not chosen yet
  return { ...t, slots: t.slots.map((s, i) => (air && !wishes[i] ? 'off' : s)), climate: wishes };
};

/** What is missing in the target of a draft, for the checks before the save. */
export function targetProblems(t: TargetSpec, kinds: readonly TargetKind[]): Problem[] {
  const out: Problem[] = [];
  if (!t.places.length) out.push({ path: 'target.places', code: 'required', message: tr('עוד לא נבחר מקום.') });
  if (!t.kinds.length) out.push({ path: 'target.kinds', code: 'required', message: tr('בוחרים לפחות סוג אחד.') });
  if (onlyOff(t.kinds, kinds)) t.slots.forEach((s, i) => { if (s === 'on') out.push({ path: `slots[${i}].actions`, code: 'off_only', message: leftOnText(t.kinds, kinds) }); });
  if (onlyAir(t.kinds, kinds)) wishesOf(t).forEach((c, i) => { if (t.slots[i] === 'on' && !c) out.push({ path: `slots[${i}].actions`, code: 'climate_mode', message: tr('יש לבחור מצב פעולה למזגנים.') }); });
  return out;
}

// ------------------------------------------------------------------------------------------------ lines

export const placeWords = (names: readonly string[]): string => (names.length > 2 ? tr('{name} ועוד {n}', { name: names[0], n: names.length - 1 }) : names.join(', '));

/** "קומה 2 · תאורה": the target in one line. */
export function targetLine(places: readonly { name: string }[], kinds: readonly TargetKind[]): string {
  return [placeWords(places.map((p) => p.name)), kinds.map((k) => k.label).join(', ')].filter(Boolean).join(' · ');
}

/** The names of the places. Two rooms of one name are told apart by their floors (RENAME-PLACES-2860). */
function named(t: Pick<ScheduleTarget, 'places'>): { name: string }[] {
  const rooms = roomLabels(t.places.filter((p) => p.kind === 'area').map((p) => ({ area_id: p.id, area_name: p.name, floor_name: p.floor_name })));
  return t.places.map((p) => ({ name: (p.kind === 'area' ? rooms.get(p.id) : null) ?? p.name }));
}

export const scheduleTargetLine = (t: ScheduleTarget): string => targetLine(named(t), t.kinds);

/** The devices by their rooms, each room with the name that tells it apart. No room: the last part, without a name. */
export function membersByRoom(members: readonly TargetMember[]): { name: string; members: TargetMember[] }[] {
  const names = roomLabels(members);
  const rooms = new Map<string, TargetMember[]>();
  for (const m of members) rooms.set(m.area_id ?? '', [...(rooms.get(m.area_id ?? '') ?? []), m]);
  return [...rooms].map(([id, list]) => ({ name: names.get(id) ?? '', members: list }));
}

/** The one action of a slot of a schedule on a place, as the component holds it. It is seen here only when the place itself is not in the system. */
export const isPlaceAction = (a: { service: string }): boolean => a.service === 'smplwise_bridge.run_target';

/** The component holds a place that is not in the system (an older backup was restored): the schedule does nothing. Such a schedule comes without a target. */
export const placeUnknown = (s: { target?: ScheduleTarget | null; warnings?: readonly Problem[] }): Problem | undefined => (s.target ? undefined : s.warnings?.find((w) => w.code === 'place_unknown'));
/** The short mark of a row or a card; the line under the name says it in full. */
export const placeUnknownMark = (): string => tr('המקום לא נמצא');
export const placeUnknownText = (): string => tr('המקום לא נמצא במערכת');

/** The names of the places alone, for a slot of the list. */
export const targetPlaceNames = (t: Pick<ScheduleTarget, 'places'>): string => placeWords(named(t).map((p) => p.name));

/** The floor of a target when all its places are on one, and it is not said already by the place itself. */
export function targetFloor(t: ScheduleTarget): string {
  const floors = [...new Set(t.places.map((p) => p.floor_name).filter((x): x is string => !!x))];
  return floors.length === 1 && t.places.every((p) => p.kind !== 'floor') ? floors[0] : '';
}

/** Whether a target touches a floor or a room: one on a floor is found also by a room of it. */
export const targetTouches = (s: Pick<Schedule, 'target'>, floor: string, area: string): boolean =>
  !!s.target?.places.some((p) => (!floor || p.floor_id === floor) && (!area || p.area_ids.includes(area)));

export const membersIn = (now: TargetNow): TargetMember[] => now.members.filter((m) => !m.excluded);
export const joinedOf = (now: TargetNow): TargetMember[] => now.members.filter((m) => !!m.joined_at);

export const devicesWord = (n: number): string => (n === 0 ? tr('אין התקנים כאלה') : n === 1 ? tr('התקן אחד') : tr('{n} התקנים', { n }));

/** "34 התקנים נכללים עכשיו". */
export const countNow = (n: number): string => (n === 1 ? tr('התקן אחד נכלל עכשיו') : tr('{n} התקנים נכללים עכשיו', { n }));

/** "2 מהם דולקים · 3 לא עונים", said after `countNow`. `silent`: those that do not answer; they are never said to be off. */
export function onNow(on: number, all: number, silent = 0): string {
  if (all === 1) return silent ? tr('הוא לא עונה') : on ? tr('הוא דולק') : tr('הוא לא דולק');
  if (silent >= all) return tr('אף אחד מהם לא עונה');
  if (!on && silent) return silent === 1 ? tr('אחד מהם לא עונה, ואף אחד אחר לא דולק') : tr('{n} מהם לא עונים, ואף אחד אחר לא דולק', { n: silent });
  const lit = !on ? tr('אף אחד מהם לא דולק') : on === 1 ? tr('אחד מהם דולק') : tr('{n} מהם דולקים', { n: on });
  return silent ? `${lit} · ${silent === 1 ? tr('אחד לא עונה') : tr('{n} לא עונים', { n: silent })}` : lit;
}

/** Why the target holds nobody, or cannot be read; '' while it is ready. */
export function stateText(now: TargetNow): string {
  switch (now.state) {
    case 'ready': return '';
    case 'empty': return tr('אין כרגע התקנים מהסוג הזה במקום שנבחר. אפשר לשמור, ומי שיתווסף יצטרף.');
    case 'gone': return tr('המקום נמחק, ולכן התזמון לא מפעיל דבר.');
    case 'refused': return tr('למי ששמר את התזמון אין הרשאה למקום הזה, ולכן התזמון לא מפעיל בו דבר.');
    case 'too_many': return tr('יש במקום הזה יותר מדי התקנים לתזמון אחד. אפשר לבחור מקום קטן יותר או פחות סוגים.');
    default: return tr('רשימת החדרים עוד לא נטענה. אפשר לנסות שוב בעוד רגע.');
  }
}

/** "2 לא נכללים, כי מנהל סימן אותם כמוגנים.", or without the reason when there is more than one. */
export function leftOutText(list: readonly TargetLeftOut[]): string {
  const n = list.length;
  if (!n) return '';
  if (list.every((x) => x.reason === 'protected')) return n === 1 ? tr('אחד לא נכלל, כי מנהל סימן אותו כמוגן.') : tr('{n} לא נכללים, כי מנהל סימן אותם כמוגנים.', { n });
  return n === 1 ? tr('אחד לא נכלל.') : tr('{n} לא נכללים.', { n });
}

export const joinedText = (n: number): string => (n === 0 ? '' : n === 1 ? tr('התקן אחד הצטרף מאז השמירה.') : tr('{n} התקנים הצטרפו מאז השמירה.', { n }));

/** The schedule on a place does nothing now, and the place itself says why (deleted, no right, too many, not read). */
export const standsStill = (now: TargetNow | null): boolean => !!now && now.state !== 'ready' && now.state !== 'empty';

/** What a save changes when another person saved the target before. A null number could not be read. */
export interface Takeover {
  by: string | null;
  before: number | null;
  after: number | null;
}

/** Whose rights the schedule acts by. */
export const rightsText = (by: string | null, mine: boolean): string => (mine ? tr('פועל לפי ההרשאות שלך.') : tr('פועל לפי ההרשאות של {name}.', { name: by || tr('מי ששמר אותו') }));

export const takeoverTexts = (t: Takeover): string[] => [
  tr('עכשיו הוא פועל לפי ההרשאות של {name}. אחרי השמירה הוא יפעל לפי ההרשאות שלך.', { name: t.by || tr('מי ששמר אותו') }),
  t.before === null || t.after === null ? tr('לא הצלחנו לבדוק כמה התקנים ייכללו אחרי השמירה.') : tr('התקנים שנכללים: {a} עכשיו, {b} אחרי השמירה.', { a: t.before, b: t.after }),
];

/** The same for a copy, which belongs to whoever makes it; the numbers only when both are known and differ. */
export const copyTexts = (before: number | null, after: number | null): string[] => [
  tr('העותק יפעל לפי ההרשאות שלך.'),
  ...(before === null || after === null || before === after ? [] : [tr('התקנים שנכללים: {a} בתזמון המקורי, {b} בעותק.', { a: before, b: after })]),
];

/** What each slot would do if it acted now, once for each action, and for each thing that is asked of the air conditioners. */
export function effectLines(now: TargetNow): string[] {
  const seen = new Set<string>();
  const key = (s: TargetNow['slots'][number]) => (s.climate ? wishWords(s.climate) : s.action);
  return now.slots.filter((s) => !seen.has(key(s)) && !!seen.add(key(s))).map((s) => {
    const silent = Math.min(s.no_answer ?? 0, s.count), v = { n: s.count, a: s.send, b: s.count - s.send - silent };
    const said = (line: string) => (silent ? `${line} ${silent === 1 ? tr('התקן אחד לא עונה עכשיו.') : tr('{n} התקנים לא עונים עכשיו.', { n: silent })}` : line);
    if (!s.count) return s.action === 'on' ? tr('הדלקה: אין כרגע במקום הזה מה להדליק.') : tr('כיבוי: אין כרגע במקום הזה מה לכבות.');
    if (silent === s.count) {
      const none = s.count === 1 ? tr('חל על התקן אחד, והוא לא עונה עכשיו.') : tr('חל על {n} התקנים, ואף אחד מהם לא עונה עכשיו.', v);
      return s.climate ? tr('{what}: {then}', { what: turnWords('on', s.climate), then: none }) : none;
    }
    if (s.climate) return tr('{what}: {then}', { what: turnWords('on', s.climate), then: s.count === 1 ? (s.send ? tr('חל על התקן אחד. אילו פעל עכשיו, הוא ישתנה.') : tr('חל על התקן אחד, והוא כבר במצב הזה.')) : said(tr('חל על {n} התקנים. אילו פעל עכשיו: {a} ישתנו, {b} כבר במצב הזה.', v)) });
    if (s.action === 'on') return s.count === 1 ? (s.send ? tr('חל על התקן אחד. אילו פעל עכשיו, הוא יידלק.') : tr('חל על התקן אחד, והוא כבר דולק.')) : said(tr('חל על {n} התקנים. אילו פעל עכשיו: {a} יידלקו, {b} כבר דולקים.', v));
    return s.count === 1 ? (s.send ? tr('חל על התקן אחד. אילו פעל עכשיו, הוא ייכבה.') : tr('חל על התקן אחד, והוא כבר כבוי.')) : said(tr('חל על {n} התקנים. אילו פעל עכשיו: {a} ייכבו, {b} כבר כבויים.', v));
  });
}

/** Why a run was not done; a word that is not known here is still "not done". `later` and `before_save` are as they should be, so they are not called that. */
export function notDoneText(why: string): string {
  switch (why) {
    case 'gone': return tr('לא בוצע: המקום נמחק');
    case 'refused': return tr('לא בוצע: למי ששמר אין הרשאה');
    case 'too_many': return tr('לא בוצע: יותר מדי התקנים');
    case 'busy': return tr('לא בוצע: פעולה אחרת עוד רצה');
    case 'late': return tr('לא בוצע: עברו יותר מ־10 דקות מהשעה');
    case 'no_bridge': return tr('לא בוצע: רכיב החיבור אינו מחובר');
    case 'unsure': return tr('לא בוצע: התזמון החד־פעמי נמחק או כובה כשהמערכת הייתה מנותקת');
    case 'later': return tr('לא נדרש: תזמון מאוחר יותר כבר פועל על ההתקנים');
    case 'before_save': return tr('לא נדרש: השעה הייתה לפני השמירה');
    default: return tr('לא בוצע');
  }
}

const clock = (iso: string | null | undefined): string => {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : '';
};

/** One run in words: what was sent, and what was not and why. */
export function runText(r: TargetRun): string {
  const d = r.detail ?? {};
  const more: string[] = [];
  if (d.open) more.push(tr('השליחה נמשכת.'));
  more.push(...runNotes(d));
  if (d.lost) more.push(d.lost === 1 ? tr('התקן אחד דולג, כי למי ששמר אין יותר הרשאה אליו.') : tr('{n} התקנים דולגו, כי למי ששמר אין יותר הרשאה אליהם.', { n: d.lost }));
  if (d.by_person) more.push(d.by_person === 1 ? tr('לא נשלח להתקן אחד: מישהו הפעיל אותו באותו זמן.') : tr('לא נשלח ל־{n} התקנים: מישהו הפעיל אותם באותו זמן.', { n: d.by_person }));
  if (d.by_later) more.push(d.by_later === 1 ? tr('התקן אחד הושאר לתזמון מאוחר יותר.') : tr('{n} התקנים הושארו לתזמון מאוחר יותר.', { n: d.by_later }));
  if (d.not_sent && !d.open) more.push(d.not_sent === 1 ? tr('התקן אחד לא קיבל פקודה.') : tr('{n} התקנים לא קיבלו פקודה.', { n: d.not_sent }));
  const names = d.gone?.filter(Boolean).join(', ');
  if (names) more.push(tr('נמחק: {names}.', { names }));
  const from = clock(d.away_from), to = clock(d.away_to);
  if (from && to) more.push(tr('לא היה חיבור בין {from} ל־{to}.', { from, to }));
  const head = r.result === 'sent' ? (!d.sent ? tr('נשלח') : d.sent === 1 ? tr('נשלח להתקן אחד') : tr('נשלח ל־{n} התקנים', { n: d.sent })) : r.result === 'nothing' ? tr('לא היה מה לשנות') : notDoneText(d.code === 'bridge_not_paired' ? 'no_bridge' : r.result);
  // the names of the deleted places say nothing new beside "the place was deleted"
  const rest = r.result === 'gone' ? [] : more;
  return rest.length ? `${head}. ${rest.join(' ')}` : head;
}

/** Televisions, amplifiers, speakers and players: a person who turns off "an area" may not think of them, so they are named before the save. */
export const isPlayer = (m: TargetMember): boolean => m.entity_id.startsWith('media_player.');

/** The players that a slot turns off, named; '' without such a slot or without players that are in. */
export function playersText(now: TargetNow): string {
  const names = now.slots.some((s) => s.action === 'off') ? membersIn(now).filter(isPlayer).map((m) => m.name) : [];
  if (!names.length) return '';
  if (names.length === 1) return tr('הכיבוי כולל גם את {name}.', { name: names[0] });
  const shown = names.slice(0, 3).join(', ');
  return tr('הכיבוי כולל גם {n} טלוויזיות, מגברים, רמקולים ונגנים: {names}.', { n: names.length, names: names.length > 3 ? tr('{name} ועוד {n}', { name: shown, n: names.length - 3 }) : shown });
}

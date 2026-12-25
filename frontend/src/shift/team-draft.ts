/** SHIFT-SCREENS-2820: a team while it is written - the form's own draft, and what the server gets from it. Pure. */
import type { AlertKind, PartHours, Pattern, PatternIn, Person, Reach, ShiftTeam, TeamIn } from '../api/shift-area';
import { tr } from '../i18n/msg/shift-area';
import { addDays } from './area-text';

export interface TeamDraft {
  name: string; place: { type: string; id: string }; kinds: AlertKind[]; manager: string; backup: string; take: number | null;
  order: (string | null)[]; parts: PartHours[]; days: number[]; every: 1 | 2 | 7; start: string;
  /** The names of everybody the draft speaks of: the list of users is a page of a search. */
  names: Readonly<Record<string, { name: string; reach: Reach | null }>>;
  /** Somebody of the saved team is an active user here. */
  covers: boolean;
}
const part = (key: string, start: string, end: string, need: number): PartHours => ({ key, name: '', start, end, need });
/** The day in one, two or three parts, as the form proposes it. */
export const DAY_PARTS: Readonly<Record<1 | 2 | 3, readonly PartHours[]>> = {
  1: [part('day', '07:00', '07:00', 1)],
  2: [part('day', '07:00', '19:00', 1), part('night', '19:00', '07:00', 1)],
  3: [part('morning', '07:00', '15:00', 1), part('evening', '15:00', '23:00', 1), part('night', '23:00', '07:00', 1)],
};
const USUAL: Readonly<Record<string, string>> = { morning: tr('בוקר'), evening: tr('ערב'), night: tr('לילה'), day: tr('יום') };
export const partName = (p: Pick<PartHours, 'key' | 'name' | 'start' | 'end'>): string => p.name || (p.start === p.end ? tr('יממה') : USUAL[p.key]) || p.key;
export const emptyDraft = (today: string): TeamDraft => ({ name: '', place: { type: 'installation', id: '*' }, kinds: [], manager: '', backup: '', take: null, order: [], parts: DAY_PARTS[3].map((p) => ({ ...p })), days: [0, 1, 2, 3, 4, 5, 6], every: 2, start: today ? addDays(today, 1) : '', names: {}, covers: true });

/** The draft of a team that exists. New hours are proposed from tomorrow: a day whose first shift has begun is refused by the server. */
export function draftOf(t: ShiftTeam, today: string): TeamDraft {
  const p: Pattern<Person | null> = t.next_pattern ?? t.pattern ?? { from_day: today, days: [0, 1, 2, 3, 4, 5, 6], rotate_days: 2, parts: [...DAY_PARTS[3]], order: [] };
  const people = [...p.order, ...t.members, t.manager, t.backup].filter((x): x is Person => !!x);
  return { covers: t.covers, name: t.name, place: { type: t.place.type, id: t.place.id }, kinds: [...t.kinds], manager: t.manager?.user_id ?? '', backup: t.backup?.user_id ?? '', take: t.take_minutes, order: p.order.map((x) => x?.user_id ?? null),
    parts: p.parts.map((x) => ({ ...x })), days: [...p.days], every: p.rotate_days, start: p.from_day > today ? p.from_day : addDays(today, 1), names: Object.fromEntries(people.map((x) => [x.user_id, { name: x.name, reach: null }])) };
}
export const patternOf = (d: TeamDraft): PatternIn => ({ from_day: d.start, days: [...d.days].sort(), rotate_days: d.every, parts: d.parts, order: d.order });
export const teamOf = (d: TeamDraft): TeamIn => ({ name: d.name.trim(), place: d.place, kinds: d.kinds, manager_user_id: d.manager || null, backup_user_id: d.backup || null, take_minutes: d.take });
export const peopleOf = (d: TeamDraft): string[] => d.order.filter((x): x is string => !!x);
/** Moves one place of the order to another. */
export function moved<T>(list: readonly T[], from: number, to: number): T[] {
  const out = [...list];
  const [x] = out.splice(from, 1);
  if (x !== undefined) out.splice(Math.max(0, Math.min(out.length, to)), 0, x);
  return out;
}

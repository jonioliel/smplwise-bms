/**
 * MOCKUP-2820: who is on call - the rules without a screen. A duty is one person for one team over a span of time (a shift may cross
 * midnight), as the main person or as the backup. `now`, the week's bars, the spans nobody covers and the escalation chain are all read
 * from the same list, so the screen, the settings and the notification can never disagree about who is on call.
 */
export type Slot = 'main' | 'backup';
export interface Person { id: string; name: string; phone: boolean; push: boolean }
export interface Team { id: string; name: string; covers: string; icon: 'wrench' | 'shield' | 'cpu'; slots: readonly Slot[] }
export interface Duty { id: string; team: string; slot: Slot; who: string; from: string; to: string; instead?: string }
export interface Swap { id: string; duty: string; from: string; to: string; state: 'asked' | 'agreed' | 'refused' }
export interface Gap { team: string; slot: Slot; from: string; to: string }
export interface Bar { duty: Duty; start: number; size: number; now: boolean; past: boolean }

const DAY = 86_400_000;
export const at = (local: string): number => new Date(local).getTime();
export const covers = (d: Pick<Duty, 'from' | 'to'>, now: number): boolean => at(d.from) <= now && now < at(d.to);

const lane = (duties: readonly Duty[], team: string, slot: Slot): Duty[] => duties.filter((d) => d.team === team && d.slot === slot).sort((a, b) => at(a.from) - at(b.from));
export const nowOf = (duties: readonly Duty[], team: string, slot: Slot, now: number): Duty | null => lane(duties, team, slot).find((d) => covers(d, now)) ?? null;
export const nextOf = (duties: readonly Duty[], team: string, slot: Slot, now: number): Duty | null => lane(duties, team, slot).find((d) => at(d.from) > now) ?? null;

/** The week's bars of one lane, in percent of the week (a duty that began before it or ends after it is cut at the edge). */
export function barsOf(duties: readonly Duty[], team: string, slot: Slot, week: number, now: number): Bar[] {
  const end = week + 7 * DAY;
  return lane(duties, team, slot).filter((d) => at(d.to) > week && at(d.from) < end).map((d) => {
    const from = Math.max(at(d.from), week);
    const to = Math.min(at(d.to), end);
    return { duty: d, start: ((from - week) / (7 * DAY)) * 100, size: ((to - from) / (7 * DAY)) * 100, now: covers(d, now), past: at(d.to) <= now };
  });
}

/** What nobody covers from now to the end of the week. */
export function gapsOf(duties: readonly Duty[], teams: readonly Team[], week: number, now: number): Gap[] {
  const end = week + 7 * DAY;
  const out: Gap[] = [];
  for (const t of teams) for (const slot of t.slots) {
    let cursor = Math.max(week, now);
    for (const d of lane(duties, t.id, slot)) {
      if (at(d.to) <= cursor) continue;
      if (at(d.from) >= end) break;
      if (at(d.from) > cursor) out.push({ team: t.id, slot, from: local(cursor), to: d.from });
      cursor = Math.max(cursor, at(d.to));
    }
    if (cursor < end) out.push({ team: t.id, slot, from: local(cursor), to: local(end) });
  }
  return out;
}

const two = (n: number): string => String(n).padStart(2, '0');
export function local(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`;
}

export type Target = 'on_call' | 'backup' | 'managers' | 'people' | 'all';
export interface Step { after: number; to: Target }
export interface ChainLine { minute: number; to: Target; who: string | null }
/** Who each step reaches for one team now. No one on call: the step's place is taken by the notification managers, never by nobody. */
export function chainOf(steps: readonly Step[], duties: readonly Duty[], team: string, now: number): ChainLine[] {
  return steps.map((s) => {
    if (s.to !== 'on_call' && s.to !== 'backup') return { minute: s.after, to: s.to, who: null };
    const d = nowOf(duties, team, s.to === 'on_call' ? 'main' : 'backup', now);
    return d ? { minute: s.after, to: s.to, who: d.who } : { minute: s.after, to: 'managers', who: null };
  });
}

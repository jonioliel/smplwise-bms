/**
 * SHIFT-HANDOVER-2640: the pure rules of the shift screen (no DOM, no fetch), unit-tested in tests/unit-shift-handover-2640.spec.ts:
 * which periods the screen offers and which window each reads, how a summary section becomes a ledger of figures with its tone, and
 * how the end-of-shift form is checked before it is sent (the server checks every rule again).
 */
import type { ShiftHandoverCurrent, ShiftSummarySection } from './shift-handover';

/** The period keys of the screen: the shift running now (since the latest handover, else the default length), the shift the latest
 * handover covered, the last 24 hours, or one handover of the history (`h:<id>`). */
export type ShiftPeriod = 'current' | 'previous' | 'day' | `h:${string}`;
type SummaryWindow = { from: string; to?: string } | { hours: 24 };

/** The keys of the period control, in their order: "previous" only once a handover exists and its window can still be summarised. */
export function periodKeys(cur: ShiftHandoverCurrent | null): ShiftPeriod[] {
  const prev = cur?.latest && cur.latest.summary_available ? (['previous'] as const) : [];
  return [...prev, 'current', 'day'];
}

/** The period the screen opens on: the shift handed to this reader while its handover waits for them, else the shift running now. */
export function defaultPeriod(cur: ShiftHandoverCurrent | null): ShiftPeriod {
  return cur?.pending && cur.latest?.summary_available ? 'previous' : 'current';
}

/** The window a period reads (GET /reports/shift); null when it cannot be read (no handover for "previous"). */
export function windowOf(period: ShiftPeriod, cur: ShiftHandoverCurrent | null, history: ReadonlyMap<string, { from: string; to: string }> = new Map()): SummaryWindow | null {
  if (period === 'day') return { hours: 24 };
  if (period === 'current') return cur ? { from: cur.draft.from } : null;
  if (period === 'previous') return cur?.latest ? { from: cur.latest.window.from, to: cur.latest.window.to } : null;
  const w = history.get(period.slice(2));
  return w ? { from: w.from, to: w.to } : null;
}

/** How a figure is drawn: `alarm` / `warn` = something still going on at the end of the window and not zero. */
type FigureTone = 'alarm' | 'warn' | '';
export interface Figure {
  key: string;
  n: number;
  /** minutes, drawn as a duration */
  minutes?: boolean;
  tone: FigureTone;
}
interface FigureDef {
  key: string;
  now?: 'alarm' | 'warn';
  minutes?: true;
}

/** The figures of each section, in their order (the count keys of services/shift_summary.py). A key the answer lacks is skipped. */
export const LEDGER: Readonly<Record<string, readonly FigureDef[]>> = {
  tickets: [{ key: 'opened' }, { key: 'closed' }, { key: 'open' }, { key: 'overdue', now: 'warn' }],
  alarms: [{ key: 'raised' }, { key: 'active', now: 'alarm' }, { key: 'safety' }, { key: 'safety_active', now: 'alarm' }],
  incidents: [{ key: 'opened' }, { key: 'closed' }, { key: 'open', now: 'alarm' }],
  doors: [{ key: 'emergency' }, { key: 'relock_unconfirmed' }, { key: 'window_not_started' }, { key: 'left_open' }, { key: 'rings' }],
  devices: [{ key: 'dropped' }, { key: 'unavailable_now', now: 'warn' }],
  temperature: [{ key: 'excursions' }, { key: 'alarm' }, { key: 'ongoing', now: 'warn' }],
  elevators: [{ key: 'affected' }, { key: 'down_minutes', minutes: true }, { key: 'fire_service' }, { key: 'down_now', now: 'warn' }],
  generator: [{ key: 'alerts' }, { key: 'critical' }, { key: 'active', now: 'warn' }],
};

export function figuresOf(section: Pick<ShiftSummarySection, 'key' | 'counts'>): Figure[] {
  const defs = LEDGER[section.key] ?? Object.keys(section.counts).map((key) => ({ key }));
  const out: Figure[] = [];
  for (const d of defs) {
    const n = section.counts[d.key];
    if (typeof n !== 'number') continue;
    out.push({ key: d.key, n, ...(d.minutes ? { minutes: true } : {}), tone: d.now && n > 0 ? d.now : '' });
  }
  return out;
}

/** The tone of a section's tile: `alarm` / `warn` while one of its "now" figures is not zero, `quiet` when nothing needed attention. */
type SectionTone = 'alarm' | 'warn' | 'quiet' | '';
export function sectionTone(section: Pick<ShiftSummarySection, 'key' | 'counts' | 'attention'>): SectionTone {
  const figs = figuresOf(section);
  if (figs.some((f) => f.tone === 'alarm')) return 'alarm';
  if (figs.some((f) => f.tone === 'warn')) return 'warn';
  return section.attention === 0 ? 'quiet' : '';
}

/** The figures a compact row shows (the phone): the first figure, then every "now" figure that is not zero; at most `max`. */
export function leadFigures(section: Pick<ShiftSummarySection, 'key' | 'counts'>, max = 3): Figure[] {
  const figs = figuresOf(section);
  if (!figs.length) return [];
  const lead = [figs[0], ...figs.slice(1).filter((f) => f.tone)];
  return lead.slice(0, max);
}

// ---------------------------------------------------------------- the end-of-shift form

export const NOTES_MAX = 2000;
export const ITEM_MAX = 200;
export const ITEMS_MAX = 10;

/** One line, inner runs of white space folded, ends trimmed (the server's rule). */
export function cleanItem(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** The open items as they will be sent: cleaned, empty ones dropped, each text once, the closed ones left out. */
export function openItems(items: readonly string[], closed: readonly string[] = []): string[] {
  const out: string[] = [];
  for (const raw of items) {
    const s = cleanItem(raw);
    if (s && !out.includes(s) && !closed.includes(s)) out.push(s);
  }
  return out;
}

export type DraftProblem = 'notes' | 'items' | 'item' | '';
/** What stops the form from being sent (the first problem), or ''. */
export function draftProblem(notes: string, items: readonly string[]): DraftProblem {
  if (notes.length > NOTES_MAX) return 'notes';
  if (items.length > ITEMS_MAX) return 'items';
  if (items.some((i) => i.length > ITEM_MAX)) return 'item';
  return '';
}

/** The start choices of the form: since the latest handover (when the draft starts there), or N hours back. */
export type StartChoice = 'last' | 8 | 12 | 24;
export function startChoices(cur: ShiftHandoverCurrent): StartChoice[] {
  return [...(cur.draft.source === 'last_handover' ? (['last'] as const) : []), 8, 12, 24];
}
export function defaultStart(cur: ShiftHandoverCurrent): StartChoice {
  if (cur.draft.source === 'last_handover') return 'last';
  const h = cur.draft.default_hours;
  return h === 8 || h === 24 ? h : 12;
}
/** The ISO instant the shift began for a start choice (`now` in ms). */
export function startOf(choice: StartChoice, cur: ShiftHandoverCurrent, now: number): string {
  if (choice === 'last') return cur.draft.from;
  return new Date(now - choice * 3600_000).toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/** Whole minutes between two ISO instants (never below zero). */
export function minutesBetween(from: string, to: string | number): number {
  const a = Date.parse(from);
  const b = typeof to === 'number' ? to : Date.parse(to);
  return Number.isFinite(a) && Number.isFinite(b) ? Math.max(0, Math.floor((b - a) / 60_000)) : 0;
}

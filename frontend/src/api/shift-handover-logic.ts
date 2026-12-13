/**
 * SHIFT-HANDOVER-2640: the pure rules of the shift screen (no DOM, no fetch), unit-tested in tests/unit-shift-handover-2640.spec.ts:
 * which periods the screen offers and which window each reads, how a summary section becomes a ledger of figures with its tone, and
 * how the end-of-shift form is checked before it is sent (the server checks every rule again).
 */
import type { ShiftHandoverCurrent, ShiftStart, ShiftSummarySection } from './shift-handover';

/** The period keys of the screen: the shift running now (since the latest handover, else the default length), the shift the latest
 * handover covered, the last 24 hours, or one handover of the history (`h:<id>`). */
export type ShiftPeriod = 'current' | 'previous' | 'day' | `h:${string}`;
type SummaryWindow = { from: string; to?: string } | { hours: 24 };

/** The keys of the period control, in their order: "previous" only once a handover exists and its window can still be summarised (the
 * window comes without the handover's text, so a holder bound to floors has the period too). */
export function periodKeys(cur: ShiftHandoverCurrent | null): ShiftPeriod[] {
  const prev = cur?.previous?.summary_available ? (['previous'] as const) : [];
  return [...prev, 'current', 'day'];
}

/** The period the screen opens on: the shift handed to this reader while its handover waits for them, else the shift running now. */
export function defaultPeriod(cur: ShiftHandoverCurrent | null): ShiftPeriod {
  return cur?.pending && cur.previous?.summary_available ? 'previous' : 'current';
}

/** The summary's shortest window (services/shift_summary.parse_window): a shift that began less than a minute ago has no summary yet. */
export const MIN_WINDOW_MS = 60_000;

/** The current shift began less than a minute ago (right after a handover - review L4): the screen shows it empty until then. */
export function justBegan(cur: ShiftHandoverCurrent | null, now: number): boolean {
  return !!cur && now - Date.parse(cur.draft.from) < MIN_WINDOW_MS;
}

/** The window a period reads (GET /reports/shift); null when it cannot be read (no handover for "previous", a current shift in its
 * first minute). */
export function windowOf(period: ShiftPeriod, cur: ShiftHandoverCurrent | null, history: ReadonlyMap<string, { from: string; to: string }> = new Map(), now = Date.now()): SummaryWindow | null {
  if (period === 'day') return { hours: 24 };
  if (period === 'current') return cur && !justBegan(cur, now) ? { from: cur.draft.from } : null;
  if (period === 'previous') return cur?.previous ? { from: cur.previous.from, to: cur.previous.to } : null;
  const w = history.get(period.slice(2));
  return w ? { from: w.from, to: w.to } : null;
}

/** A period's window as a key: the screen re-reads the summary only when this changes (review M2), never on the minute's poll. */
export function windowKey(w: SummaryWindow | null): string {
  if (!w) return '';
  return 'hours' in w ? `${w.hours}h` : `${w.from}|${w.to ?? 'now'}`;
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

/** The start choices of the form: since the latest handover (once one exists), or N hours back. The server computes the instant. */
export type StartChoice = 'since_last' | 8 | 12 | 24;
export function startChoices(cur: ShiftHandoverCurrent): StartChoice[] {
  return [...(cur.draft.source !== 'default' ? (['since_last'] as const) : []), 8, 12, 24];
}
export function defaultStart(cur: ShiftHandoverCurrent): StartChoice {
  if (cur.draft.source !== 'default') return 'since_last';
  const h = cur.draft.default_hours;
  return h === 8 || h === 24 ? h : 12;
}
/** The value sent for a start choice (POST /shift-handovers `start`; review L7 - the client never sends an instant). */
export function startParam(choice: StartChoice): ShiftStart {
  return choice === 'since_last' ? 'since_last' : `${choice}h`;
}
/** The instant a start choice stands for, for the form's line only (`now` in ms; the server computes the one it keeps). */
export function startOf(choice: StartChoice, cur: ShiftHandoverCurrent, now: number): string {
  if (choice === 'since_last') return cur.draft.from;
  return new Date(now - choice * 3600_000).toISOString().replace(/\.\d{3}Z$/, 'Z');
}
/** The since-the-last-handover start was cut to the summary's longest window: the last handover is more than 72 hours old. */
export function startClamped(choice: StartChoice, cur: ShiftHandoverCurrent): boolean {
  return choice === 'since_last' && cur.draft.source === 'clamped';
}

// ---------------------------------------------------------------- pages instead of scrolling (review M3)

/** Rows of the end-of-shift form's open-items list on one page. */
export const FORM_ROWS = 5;

/** The page count of `n` rows at `per` a page (at least one). */
export function pageCount(n: number, per: number): number {
  return Math.max(1, Math.ceil(n / per));
}

/** How much text one page holds: `chars` a line, `lines` lines. */
export interface PageBudget {
  chars: number;
  lines: number;
}

/** The lines a paragraph takes at `chars` a line (an empty one still takes a line). */
function linesOf(text: string, chars: number): number {
  return Math.max(1, Math.ceil(text.length / chars));
}

/** Free text cut into pages that each fit `budget` (whole paragraphs where they fit, a long one cut at a space). Never empty: '' gives
 * one empty page. The history's detail shows them one at a time (no scrolling). */
export function textPages(text: string, budget: PageBudget): string[] {
  const pages: string[] = [];
  let page: string[] = [];
  let used = 0;
  const flush = () => {
    pages.push(page.join('\n'));
    page = [];
    used = 0;
  };
  for (const para of text.split('\n')) {
    let rest = para;
    for (;;) {
      const need = linesOf(rest, budget.chars);
      if (used + need <= budget.lines) {
        page.push(rest);
        used += need;
        break;
      }
      const room = (budget.lines - used) * budget.chars;
      if (room < budget.chars) {
        flush();
        continue;
      }
      let cut = rest.lastIndexOf(' ', room);
      if (cut < room / 2) cut = room;
      page.push(rest.slice(0, cut).trimEnd());
      flush();
      rest = rest.slice(cut).trimStart();
    }
  }
  if (page.length || !pages.length) flush();
  return pages;
}

/** Open items in pages that each fit `budget` and hold at most `max` items (an item longer than a page has a page of its own). */
export function itemPages(items: readonly string[], budget: PageBudget, max = FORM_ROWS): string[][] {
  const pages: string[][] = [];
  let page: string[] = [];
  let used = 0;
  for (const it of items) {
    const need = linesOf(it, budget.chars);
    if (page.length && (used + need > budget.lines || page.length >= max)) {
      pages.push(page);
      page = [];
      used = 0;
    }
    page.push(it);
    used += need;
  }
  if (page.length) pages.push(page);
  return pages;
}

/** Whole minutes between two ISO instants (never below zero). */
export function minutesBetween(from: string, to: string | number): number {
  const a = Date.parse(from);
  const b = typeof to === 'number' ? to : Date.parse(to);
  return Number.isFinite(a) && Number.isFinite(b) ? Math.max(0, Math.floor((b - a) / 60_000)) : 0;
}

/** One page of a handover in the history's detail: notes (a later page of them is "continued"), open items, or both when they fit. */
export interface DetailPage {
  notes: string | null;
  notesCont: boolean;
  items: string[] | null;
  itemsCont: boolean;
}

/** A handover's notes and open items as detail pages (review M3): everything on one page when it fits, else the notes first (as many
 * pages as they need) and then the items (a heading line comes off each items page). */
export function detailPages(notes: string, items: readonly string[], budget: PageBudget, maxItems = FORM_ROWS): DetailPage[] {
  const noteLines = notes.split('\n').reduce((n, p) => n + linesOf(p, budget.chars), 0);
  const itemLines = items.reduce((n, it) => n + linesOf(it, budget.chars), 0);
  if (noteLines + (items.length ? 1 + itemLines : 0) <= budget.lines && items.length <= maxItems) {
    return [{ notes, notesCont: false, items: items.length ? [...items] : null, itemsCont: false }];
  }
  const out: DetailPage[] = textPages(notes, budget).map((t, i) => ({ notes: t, notesCont: i > 0, items: null, itemsCont: false }));
  itemPages(items, { chars: budget.chars, lines: budget.lines - 1 }, maxItems).forEach((p, i) => out.push({ notes: null, notesCont: false, items: p, itemsCont: i > 0 }));
  return out;
}

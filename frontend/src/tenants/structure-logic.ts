/**
 * TENANTS-STRUCT-2690: the pure logic of the structure editor (no element, so tests/unit-tenants-structure-2690.spec.ts runs it in
 * Node) - the quick start's form to the wizard's request, the picture's rows (the stored structure, or a dry run's plan with its
 * marks), the floors' paging (a control screen never scrolls), the plan's summary, and the file of an import's rows with errors.
 * The server checks and decides everything again; nothing here writes.
 */
import type { TenantsEditorFloor, TenantsImportPreview, TenantsImportRow, TenantsStructurePlan, UnitKind, WizardInput } from '../api/tenants-structure';
import { unitName, type UnitWords } from '../i18n/unit-name';

/** How many floors one page of the picture shows where it is not measured (the editor's and the file import's are: `floorPages`). */
export const FLOORS_PER_PAGE = 10;
/** The per-floor stepper's bound (the server's own bound is `limits.per_floor`). */
export const STEPPER_MAX = 30;

export type Ground = 'same' | 'shops' | 'none';
export type Mark = '' | 'new' | 'renamed' | 'changed' | 'blocked';

export interface WizardForm {
  perFloor: number;
  /** the top floor's count (null: like the other floors) */
  topCount: number | null;
  /** the ground floor (level 0), when the building has one */
  ground: Ground;
  numbering: 'run' | 'floor' | 'keep';
  addFloors: { level: number; name: string }[];
}

/** One cell of the picture. */
export interface PicUnit {
  key: string;
  id: string | null;
  label: string;
  kind: UnitKind;
  /** UNIT-TYPES-2780: what the unit is called (null: vacant, and nobody gave it a type), and its name as people read it */
  type: string | null;
  unit_name: UnitWords;
  cards: number;
  mark: Mark;
  revision: number;
  /** TENANTS-PAY-BY-SIZE-2730: the stored unit's area in hundredths of a square metre (null: none, or a planned unit) */
  area?: number | null;
}
/** One row (floor) of the picture. */
export interface PicFloor {
  key: string;
  id: string | null;
  level: number;
  name: string;
  fresh: boolean;
  /** an empty floor this screen added to the tree and nothing else uses - the editor may remove it (stored rows only) */
  removable?: boolean;
  units: PicUnit[];
}

/** The floors as the picture draws them (highest first) from the stored structure. */
export function storedRows(floors: readonly TenantsEditorFloor[]): PicFloor[] {
  return [...floors]
    .sort((a, b) => b.level - a.level)
    .map((f) => ({
      key: f.id, id: f.id, level: f.level, name: f.name, fresh: false, removable: !!f.removable,
      units: f.units.map((u) => ({ key: u.id, id: u.id, label: u.label, kind: u.kind, type: u.type, unit_name: u.unit_name, cards: u.cards, mark: '' as Mark, revision: u.revision, area: u.area_centi ?? null })),
    }));
}

/** The floors as a dry run will leave them (highest first): removed units are left out, the rest marked by what happens to them. */
export function planRows(plan: Pick<TenantsStructurePlan, 'floors'>): PicFloor[] {
  return [...plan.floors]
    .sort((a, b) => b.level - a.level)
    .map((f) => ({
      key: f.floor_id ?? `new:${f.level}`, id: f.floor_id, level: f.level, name: f.name, fresh: f.new,
      units: f.units.filter((u) => u.action !== 'remove').map((u, i) => ({
        key: u.id ?? `new:${f.level}:${i}`, id: u.id, label: u.label, kind: u.kind, type: u.type, unit_name: u.unit_name, cards: u.cards, revision: 0,
        mark: (u.action === 'create' ? 'new' : u.action === 'blocked' ? 'blocked' : u.action === 'change'
          ? (u.from_label !== null && u.from_label !== u.label ? 'renamed' : 'changed') : '') as Mark,
      })),
    }));
}

/** The building as an import preview will leave it (highest first): the stored floors and units, the new floors (fresh) and the new
 * units marked new at the end of their floor. An import never removes or renames anything. */
export function importRows(floors: readonly TenantsEditorFloor[], preview: Pick<TenantsImportPreview, 'floors_new' | 'units_new'>): PicFloor[] {
  const rows = storedRows(floors);
  for (const f of preview.floors_new) {
    if (!rows.some((r) => r.level === f.level)) rows.push({ key: `new:${f.level}`, id: null, level: f.level, name: f.name, fresh: true, units: [] });
  }
  rows.sort((a, b) => b.level - a.level);
  preview.units_new.forEach((u, i) => {
    const row = rows.find((r) => r.level === u.level);
    row?.units.push({ key: `new:${u.level}:${i}`, id: null, label: u.label, kind: u.kind, type: u.type, unit_name: u.unit_name, cards: 0, mark: 'new', revision: 0 });
  });
  return rows;
}

/** The first floor of every page of FLOORS_PER_PAGE floors. */
const byCount = (n: number): number[] => Array.from({ length: Math.max(1, Math.ceil(n / FLOORS_PER_PAGE)) }, (_, p) => p * FLOORS_PER_PAGE);

/** One page of floors (page 0 = the top of the building); `starts`: the first floor of every page, `from`: the first floor of this one. */
export function floorsPage<T>(rows: readonly T[], page: number, starts: readonly number[] = byCount(rows.length)): { rows: T[]; page: number; pages: number; from: number } {
  // pages measured for a taller building than the one drawn now have no floor of it
  const at = starts.filter((s) => s === 0 || s < rows.length);
  const p = Math.min(Math.max(0, page), at.length - 1);
  return { rows: rows.slice(at[p], at[p + 1]), page: p, pages: at.length, from: at[p] };
}

/** The page that holds the floor with this key (the picture follows the chosen floor). */
export function pageOfFloor(rows: readonly { key: string }[], key: string, starts: readonly number[] = byCount(rows.length)): number {
  const i = rows.findIndex((r) => r.key === key);
  return Math.max(0, starts.filter((s) => s <= i).length - 1);
}

/** The picture's floors divided into pages: the first floor of every page, and the height of the tallest page, px. `lines`: the most lines
 * of cells a floor shows, when one floor alone is higher than a page can be (a car park of 60 spaces on a phone); the rest is counted. */
export interface FloorPages { starts: readonly number[]; tall: number; lines?: number }

/** Every floor on one page: the loosest picture, drawn first and measured (`floorFitStep`). */
export const ONE_PAGE: FloorPages = { starts: [0], tall: 0 };

/**
 * TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760: the building's floors in pages of `room` px at most (`heights`: every floor's, from the
 * roof down; `gap`: between two floors of a page). The fewest pages that hold them all; of those, the fewest pages with a floor alone,
 * and then the most even ones - eleven floors where ten fit are six and five, not ten and one. A floor taller than `room` stands alone.
 */
export function floorPages(heights: readonly number[], room: number, gap: number): FloorPages {
  type Cut = { from: number; cost: readonly [pages: number, alone: number, uneven: number]; tall: number };
  const less = (a: Cut['cost'], b: Cut['cost']) => (a[0] - b[0] || a[1] - b[1] || a[2] - b[2]) < 0;
  // best[i]: the best way to divide the first i floors, by where its last page starts
  const best: Cut[] = [{ from: 0, cost: [0, 0, 0], tall: 0 }];
  for (let end = 1; end <= heights.length; end++) {
    let cut: Cut | null = null;
    let px = -gap;
    for (let from = end - 1; from >= 0; from--) {
      px += heights[from] + gap;
      const alone = from === end - 1;
      if (px > room && !alone) break;
      const before = best[from];
      const cost = [before.cost[0] + 1, before.cost[1] + (alone ? 1 : 0), before.cost[2] + px * px] as const;
      if (!cut || less(cost, cut.cost)) cut = { from, cost, tall: Math.max(before.tall, px) };
    }
    best.push(cut as Cut);
  }
  const starts: number[] = [];
  for (let i = heights.length; i > 0; i = best[i].from) starts.unshift(best[i].from);
  return { starts: starts.length ? starts : [0], tall: best[heights.length].tall };
}

/** The level a new floor most likely has: one above the top floor (the tree's levels and the floors already queued). */
export function nextLevel(levels: readonly number[]): number {
  return levels.length ? Math.max(...levels) + 1 : 1;
}

/** The quick start's request: the per-floor default, the top floor's and the ground floor's exceptions, the floors to add. The type of the
 * units is the server's (the floor's or the building's default, UNIT-TYPES-2780), except the ground floor's shops. */
export function wizardInput(form: WizardForm, floors: readonly Pick<TenantsEditorFloor, 'id' | 'level'>[]): WizardInput {
  const levels = [...floors.map((f) => f.level), ...form.addFloors.map((f) => f.level)];
  const exceptions: NonNullable<WizardInput['exceptions']> = [];
  const ref = (level: number) => {
    const f = floors.find((x) => x.level === level);
    return f ? { floor_id: f.id } : { level };
  };
  const top = levels.length ? Math.max(...levels) : null;
  const ground = levels.includes(0) ? 0 : null;
  if (ground !== null && form.ground !== 'same') {
    exceptions.push({ ...ref(ground), count: form.ground === 'none' ? 0 : form.perFloor, ...(form.ground === 'shops' ? { type: 'shop' } : {}) });
  }
  if (top !== null && top !== ground && form.topCount !== null && form.topCount !== form.perFloor) {
    exceptions.push({ ...ref(top), count: form.topCount });
  }
  return {
    per_floor: form.perFloor, numbering: form.numbering, start: 1,
    add_floors: form.addFloors.map((f) => ({ level: f.level, name: f.name })), exceptions,
  };
}

/** The labels a numbering gives one floor, for the example under the control (the server computes the real ones). */
export function numberingExample(numbering: WizardForm['numbering'], level: number, perFloor: number, below: number): string {
  const n = Math.max(1, Math.min(3, perFloor));
  if (numbering === 'floor') return Array.from({ length: n }, (_, k) => `${level}${k + 1}`).join(', ');
  if (numbering === 'run') return Array.from({ length: n }, (_, k) => String(below + k + 1)).join(', ');
  return '';
}

interface SummaryTag {
  key: 'plan.floors' | 'plan.created' | 'plan.renamed' | 'plan.changed' | 'plan.removed' | 'plan.blocked';
  n: number;
  tone: '' | 'acc' | 'warn' | 'bad';
}

/** The plan's totals as tags (only what happens). */
export function planTags(totals: TenantsStructurePlan['totals']): SummaryTag[] {
  const all: SummaryTag[] = [
    { key: 'plan.floors', n: totals.floors_added, tone: 'acc' },
    { key: 'plan.created', n: totals.created, tone: 'acc' },
    { key: 'plan.renamed', n: totals.renamed, tone: '' },
    { key: 'plan.changed', n: Math.max(0, totals.changed - totals.renamed), tone: '' },
    { key: 'plan.removed', n: totals.removed, tone: 'warn' },
    { key: 'plan.blocked', n: totals.blocked, tone: 'bad' },
  ];
  return all.filter((t) => t.n > 0);
}

/** Whether a plan changes anything at all. */
export const planEmpty = (totals: TenantsStructurePlan['totals']): boolean => planTags(totals).length === 0;

/** The units of the building a removed unit's cards may move to (every other unit that is not vacant - a vacant unit takes no card -
 * floor by floor from the top). */
export function moveTargets(rows: readonly PicFloor[], unitId: string): { id: string; unit: string; floor: string }[] {
  return rows.flatMap((f) => f.units.filter((u) => u.id && u.id !== unitId && u.kind !== 'vacant')
    .map((u) => ({ id: u.id as string, unit: unitName(u), floor: f.name })));
}

/** The quick start's numbering on opening a building: keep the labels of a building that already has units (renumbering is a choice,
 * never the default), one running number on an empty building. */
export const defaultNumbering = (floors: readonly Pick<TenantsEditorFloor, 'units'>[]): WizardForm['numbering'] =>
  floors.some((f) => f.units.length) ? 'keep' : 'run';

/** A cell of a CSV file: quoted when it holds a separator, a quote or a line break; a leading formula sign is neutralised. */
export function csvCell(value: string): string {
  const v = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

/** The rows with an error, as a CSV file the user fixes and imports again (UTF-8 with a BOM, so Excel reads the Hebrew). The phone
 * number is not in it: the preview only ever had the masked one. */
export function errorRowsCsv(rows: readonly TenantsImportRow[], head: readonly string[], errorText: (code: string) => string): string {
  const lines = [head.map(csvCell).join(',')];
  for (const r of rows) {
    if (!r.errors.length) continue;
    lines.push([String(r.row), r.floor, r.unit, r.name, r.errors.map(errorText).join('; ')].map(csvCell).join(','));
  }
  return `﻿${lines.join('\r\n')}\r\n`;
}

/** The file name of that download: `<word>-<building>.<ext>`, without characters a file system refuses (TENANTS-IMPORT-TEMPLATE-2740:
 * the import's template is named the same way, `xlsx` or `csv`). */
export function errorsFileName(word: string, building: string, ext: 'csv' | 'xlsx' = 'csv'): string {
  return `${word}-${building}`.replace(/[\\/:*?"<>|\s]+/g, '-').replace(/-+/g, '-').slice(0, 80) + `.${ext}`;
}

/**
 * TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750: how the editor's floor step fits the height it is given (a control screen never scrolls,
 * at any size). The layout is MEASURED, not chosen by fixed thresholds of width and height: the screen draws its loosest layout for the
 * key, measures how far the shell's scroller overflows, and `floorFitStep` answers the next, tighter layout - until it fits or nothing of
 * the floor step's is left to take:
 *   1. the panels side by side (a wide screen): the floor's unit list takes fewer rows, never under FIT_MIN_TOGETHER - when the floor
 *      panel is the one that sets the height; otherwise, or still over,
 *   2. the panels one at a time (`steps`, as below 1024 px), from the width's rows again: fewer rows, to FIT_MIN_TOGETHER; then
 *   3. the floor step's list or chosen unit's card one at a time (`one`; when there is a card to open), from the width's rows again;
 *   4. fewer rows, to one.
 * The same measure fits the other two panels when one of them sets the height:
 *   - the building picture (TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760): drawn with every floor first, so every floor is measured; its
 *     floors then divide into pages of the height that is left (`floorPages`). Side by side a page of a floor alone is no page: the panels
 *     stand one at a time instead, where the picture has the whole width. A floor that is higher than the height left all by itself shows
 *     fewer lines of its cells, then;
 *   - the quick start (TENANTS-STRUCTURE-QUICKSTART-SHORTER-2760), alone on a screen too low for all of it: its two parts one at a time.
 * Per key the layout only ever tightens, so the measure cannot move it back and forth (no jitter) and ends within a few steps; a new key
 * (another size of the scroller, another floor or count of its units, the language, the fonts) starts over from the loosest layout.
 */
export interface FloorFit {
  /** what the layout was measured for */
  key: string;
  /** the panels one at a time with the steps, on a screen wide enough for them side by side */
  steps: boolean;
  /** rows of two units a page of the floor's list shows */
  rows: number;
  /** the floor step shows the list or the chosen unit's card, never both */
  one: boolean;
  /** the building picture's pages (none: every floor on one page) */
  pages?: FloorPages;
  /** the quick start shows its two parts one at a time */
  parts?: boolean;
}

/** What the screen measured for a step of the fit. */
export interface FloorFitRead {
  key: string;
  /** the rows a page shows at most at this width (the phone 2, a tablet 3, a computer 4) */
  cap: number;
  /** the screen is wide enough for the panels side by side */
  wide: boolean;
  /** how far the shell's scroller overflows, px (0 = it fits) */
  over: number;
  /** the floor panel sets the height: the panel shown, or the tallest of the panels side by side */
  floor: boolean;
  /** the unit list is on screen (not the card alone, not an empty floor) */
  list: boolean;
  /** one row of the list with its gap, px */
  step: number;
  /** the list-or-card view can be used: an editor, no dry run, a floor with units */
  canOne: boolean;
  /** the building's panel sets the height: every floor's height and the gap between two, and the height its floors are drawn in now, px */
  picture?: { heights: readonly number[]; gap: number; drawn: number;
    /** the lines of cells of the floor with the most of them, and every floor's height with `most` lines at most */
    lines?: number; folded?: (most: number) => readonly number[] };
  /** the quick start is the panel shown, alone */
  wizard?: boolean;
}

/** Below 1024 px the panels stand one at a time with the steps (the screens' CSS); wider, side by side while they fit the height. */
export const STEPS_MQ = '(max-width: 63.9375em)';

/** The fewest rows the list keeps beside the card, and the fewest floors a page of the picture side by side with the other panels: below
 * that the step shows the list or the card, or the panels, one at a time instead. */
export const FIT_MIN_TOGETHER = 2;

/** The loosest layout of a key: the panels side by side, the width's rows, the list and the card together. */
export const looseFit = (key: string, cap: number): FloorFit => ({ key, steps: false, rows: cap, one: false });

/** A restart of the fit: the key it restarted for, and when (ms). */
export interface FitRestart { key: string; at: number }

/** The window a key that keeps coming back is counted in, ms. */
export const FIT_FLAP_MS = 1000;

/**
 * Review F-3: a key that flaps - a size that comes and goes with the layout itself (a bar that shows only while the page is short) -
 * would restart the fit over and over, the loosest layout and the tight one in turn. A key the fit restarted for twice in the last
 * FIT_FLAP_MS holds the tight layout the third time (`floorFitStep`'s `hold`): it stays as drawn and only tightens. A window dragged
 * through new sizes never repeats a key so fast, and is never held.
 */
export function fitRestarts(log: readonly FitRestart[], key: string, now: number): { log: FitRestart[]; hold: boolean } {
  const recent = log.filter((r) => now - r.at < FIT_FLAP_MS);
  return { log: [...recent, { key, at: now }], hold: recent.filter((r) => r.key === key).length >= 2 };
}

/**
 * The next, tighter layout for what was measured; null = it fits (not a pixel over: one pixel scrolls too) or nothing is left to take.
 * `hold` (a key that keeps coming back, `fitRestarts`): a new key keeps the layout drawn - its rows within the width's - and only
 * tightens from it.
 */
export function floorFitStep(fit: FloorFit, m: FloorFitRead, hold = false): FloorFit | null {
  if (fit.key !== m.key) {
    if (hold) {
      const kept = { ...fit, key: m.key, rows: Math.min(fit.rows, m.cap) };
      return tighter(kept, m) ?? kept;
    }
    const loose = looseFit(m.key, m.cap);
    // the loosest layout of the new key is what was measured: it goes on from there at once; else it is drawn first, then measured
    if (fit.steps || fit.one || fit.rows !== m.cap || fit.pages || fit.parts) return loose;
    return tighter(loose, m) ?? loose;
  }
  return tighter(fit, m);
}

/** Shorter pages of the building picture, for what it is over the height: every floor whole, and only when one of them is too high alone,
 * fewer lines of its cells. null: it has no shorter ones (floors of one line each). */
function shorterPages(m: FloorFitRead): FloorPages | null {
  if (!m.picture) return null;
  const { heights, gap, drawn, lines = 1, folded } = m.picture;
  const room = drawn - m.over;
  let pages = floorPages(heights, room, gap);
  for (let most = lines - 1; folded && most > 0 && pages.tall > room; most--) pages = { ...floorPages(folded(most), room, gap), lines: most };
  return pages.tall < drawn ? pages : null;
}

function tighter(f: FloorFit, m: FloorFitRead): FloorFit | null {
  if (m.over <= 0) return null;
  const fewer = (min: number) => Math.max(min, f.rows - Math.ceil(m.over / Math.max(1, m.step)));
  const side = m.wide && !f.steps;
  const pages = shorterPages(m);
  const alone = pages?.starts.some((s, i) => (pages.starts[i + 1] ?? m.picture?.heights.length ?? 0) - s < FIT_MIN_TOGETHER);
  if (pages && !(side && alone)) return { ...f, pages };
  if (side) {
    if (m.floor && m.list && f.rows > FIT_MIN_TOGETHER) return { ...f, rows: fewer(FIT_MIN_TOGETHER) };
    return { ...looseFit(f.key, m.cap), steps: true };
  }
  if (m.wizard) return f.parts ? null : { ...f, parts: true };
  if (!m.floor) return null;
  if (!f.one) {
    if (m.list && f.rows > FIT_MIN_TOGETHER) return { ...f, rows: fewer(FIT_MIN_TOGETHER) };
    if (m.canOne) return { ...f, one: true, rows: m.cap };
  }
  return m.list && f.rows > 1 ? { ...f, rows: fewer(1) } : null;
}

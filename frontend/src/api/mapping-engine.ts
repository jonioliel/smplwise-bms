/**
 * MAPPING-ASSIST-2330 (owner approval 31.10, round 10 mapping mockup v3 + answers 1A-6A): the mapping assistant's engine. Pure - nothing here
 * draws, fetches or writes. Ported from the mockup's tokenizer / rule engine (private/design-system-2026-10-27/round10/mapping/mapping3.js).
 *
 * The home system names its floors and areas ("א · לובי", "ג-גג", "לובי צפון"). The installation says WHERE the building is marked in a name
 * (MarkSpec: start / end / label / a word inside), with which separators and what kind of token; the engine reads every name into a token,
 * the token table says which of our buildings a token is (answer 1A: remembered for future names), and the result is a building per item:
 *
 *   manual decision (answer: manual beats rules forever)  >  the ordered rules (slice 3 "מתקדם"; without it, one rule = the token table)
 *   >  the area's floor (answer 2A, setting `floor_inherit`)  >  nothing ("לא משויך" / a question in the exceptions step).
 *
 * Conflicts never decide silently: the item carries the recommended answer and is OPEN until the user answers (the exceptions step, slice 2);
 * an open item is left as it is on apply. buildPlan() turns the result into the rows of the existing mapping (SYNOPTIC-HA-2310 layer 1 floor
 * rows and layer 2 area overrides) plus the area -> building rows of the home's site level; the server checks and stores it, versioned.
 */

import { tr } from '../i18n/msg/api-home';
import { DEFAULT_SPEC, itemKey, sameTarget, TABLE_RULE, tokenize, buildingForToken, tableTarget, hitsOf, resolve } from './mapping-engine-entry';
export { POSITIONS, TOKEN_KINDS, TOKEN_MAX, RULE_KINDS, MAPPING_SETTINGS_DEFAULT, MAPPING_SETTING_CHOICES, LEVEL_MIN, LEVEL_MAX, emptyState, kindOk, newBuildingName, levelFromName, buildPlan, health, levelQuestions, levelWaiting, levelAnswerOf, stateOf, settingsOf } from './mapping-engine-entry';
export { DEFAULT_SPEC, itemKey, TABLE_RULE, tokenize, buildingForToken, hitsOf, resolve };

export type Position = 'start' | 'end' | 'label' | 'word';
export type TokenKind = 'letter' | 'number' | 'word' | 'any';
/** The separator chips (" · ", "-", ":", a space); any other string is a custom separator ("אחר…"). */
export const SEP_CHIPS = ['·', '-', ':', ' '] as const;

export interface MarkSpec {
  position: Position;
  /** Separators between the mark and the rest of the name (start / end). */
  seps: string[];
  kind: TokenKind;
  /** position `word`: the word that introduces the mark ("לובי בניין צפון" -> "צפון"). */
  marker: string;
}

/** One floor or area of the home system, as the assistant reads it. */
export interface MapItem {
  id: string;
  kind: 'floor' | 'area';
  name: string;
  /** floors: the platform level (null = none). */
  level?: number | null;
  /** areas: the platform floor id (null = no floor). */
  floorId?: string | null;
  labels?: string[];
}

/** Where something goes: one of our buildings, a building to create on apply, or "לא משויך" on purpose. */
export type Target = { t: 'b'; id: string } | { t: 'new'; name: string } | { t: 'none' };
export const targetKey = (t: Target | null | undefined): string => (!t ? '' : t.t === 'b' ? `b:${t.id}` : t.t === 'new' ? `n:${t.name}` : 'none');

export type RuleKind = 'table' | 'starts' | 'ends' | 'contains' | 'label' | 'regex';
export interface Rule {
  id: string;
  kind: RuleKind;
  /** The text (starts / ends / contains / label) or the pattern (regex). Unused by `table`. */
  value: string;
  /** The building; null for `table` and for a regex whose first group is looked up in the token table. */
  to: Target | null;
  on: boolean;
}

/** The owner's "changeable" behaviours (answers 2A, 3A, 4A): installation settings, defaults = the recommended answers. */
export interface MappingSettings {
  /** 2A: an area without a mark on a floor of a clear building goes with its floor ("לפי הקומה"). */
  floor_inherit: 'on' | 'off';
  /** 3A: a new name after apply waits for "אשר" (off) or goes in by itself (on). */
  auto_insert: 'off' | 'on';
  /** 4A: a mark with no building - which answer is offered first. */
  new_token: 'new_first' | 'existing_first' | 'unassigned_first';
}

/** What the assistant stores on the server: the mark, the token table, the rules (advanced) and the manual decisions. */
export interface MappingState {
  v: 1;
  spec: MarkSpec;
  /** token -> building (1A: remembered). A token absent here is looked up among our building names, else it is a question. */
  tokens: Record<string, Target>;
  /** Tokens added by hand ("A" -> בניין א) - listed even when no name carries them yet. */
  manual_tokens: string[];
  /** Slice 3: the ordered rules are used when `advanced` is on; else the one rule is the token table. */
  advanced: boolean;
  rules: Rule[];
  /** itemKey -> the user's answer. Beats every rule, forever. */
  decisions: Record<string, Target>;
  /** MAPPING-IMPROVE-2351 "קומות ללא מפלס": platform floor id -> the answer for a floor with no level (none in the home system, none in
   * its name). Without an answer such a floor would land on a new floor of level 0; "skip" keeps exactly that. */
  levels: Record<string, LevelAnswer>;
}
/** A level answer: a level for the new floor, the same as one of our existing floors, or skipped (level 0, the behaviour before). */
export type LevelAnswer = { t: 'level'; level: number } | { t: 'floor'; id: string } | { t: 'skip' };

/** Our building, as the engine needs it. */
export interface BuildingRef {
  id: string;
  name: string;
  shared?: boolean;
}

export interface Tok {
  token: string;
  /** The separator chip that matched (start / end); '' for label and word. */
  sep: string;
  /** The name without the mark ("א · לובי" -> "לובי"). */
  rest: string;
}

// ------------------------------------------------------------------------------------------------------------------------------- detection

interface TokenStat {
  token: string;
  floors: number;
  areas: number;
  /** Up to six names that carry it (the table's samples). */
  samples: string[];
  /** separator chip -> how many names used it with this token. */
  seps: Record<string, number>;
}

export interface Detection {
  total: number;
  marked: number;
  /** Whole percent of the names the spec explains. */
  pct: number;
  /** separator chip -> uses (the chips' small counters). */
  sepUse: Record<string, number>;
  tokens: TokenStat[];
  /** The names without a mark. */
  unmarked: MapItem[];
}

/** How a spec reads all the names: the live preview, the per-token counts of the table and the "%" of the first question. */
export function detect(items: MapItem[], spec: MarkSpec): Detection {
  const stats = new Map<string, TokenStat>();
  const sepUse: Record<string, number> = {};
  const unmarked: MapItem[] = [];
  let marked = 0;
  for (const it of items) {
    const t = tokenize(it, spec);
    if (!t) {
      unmarked.push(it);
      continue;
    }
    marked += 1;
    if (t.sep) sepUse[t.sep] = (sepUse[t.sep] ?? 0) + 1;
    let s = stats.get(t.token);
    if (!s) stats.set(t.token, (s = { token: t.token, floors: 0, areas: 0, samples: [], seps: {} }));
    if (it.kind === 'floor') s.floors += 1;
    else s.areas += 1;
    if (s.samples.length < 6) s.samples.push(it.name);
    if (t.sep) s.seps[t.sep] = (s.seps[t.sep] ?? 0) + 1;
  }
  const tokens = [...stats.values()].sort((a, b) => b.floors + b.areas - (a.floors + a.areas) || a.token.localeCompare(b.token, 'he'));
  return { total: items.length, marked, pct: items.length ? Math.round((100 * marked) / items.length) : 0, sepUse, tokens, unmarked };
}

/** The first question's pre-selected answer: the position (with the separators actually used) that explains the most names. Ties keep the
 * order start > end > label > word. `alternatives` = the "%" of every position card. */
export function suggestSpec(items: MapItem[]): { spec: MarkSpec; pct: number; alternatives: Record<Position, number> } {
  const seps = ['·', '-', ':'];
  const tries: MarkSpec[] = [
    { position: 'start', seps, kind: 'any', marker: DEFAULT_SPEC.marker },
    { position: 'end', seps, kind: 'any', marker: DEFAULT_SPEC.marker },
    { position: 'label', seps, kind: 'any', marker: DEFAULT_SPEC.marker },
    { position: 'word', seps, kind: 'any', marker: DEFAULT_SPEC.marker },
  ];
  const alternatives = {} as Record<Position, number>;
  let best = tries[0];
  let bestPct = -1;
  let bestKey: [number, number, number] = [-1, 0, 0];
  // the most names explained; on a tie the reading with fewer distinct marks, then the shorter marks (a building mark repeats and is short:
  // "לובי · א" read from the end gives "א", from the start "לובי")
  const better = (a: [number, number, number], b: [number, number, number]) => a[0] !== b[0] ? a[0] > b[0] : a[1] !== b[1] ? a[1] < b[1] : a[2] < b[2];
  for (const s of tries) {
    const d = detect(items, s);
    alternatives[s.position] = d.pct;
    const len = d.tokens.length ? d.tokens.reduce((n, t) => n + t.token.length, 0) / d.tokens.length : 0;
    const key: [number, number, number] = [d.pct, d.tokens.length, len];
    if (better(key, bestKey)) {
      best = s;
      bestPct = d.pct;
      bestKey = key;
    }
  }
  if (best.position === 'start' || best.position === 'end') {
    const used = detect(items, best).sepUse;
    const keep = seps.filter((x) => used[x]);
    best = { ...best, seps: keep.length ? keep : ['·'] };
  }
  return { spec: best, pct: Math.max(0, bestPct), alternatives };
}

export interface TableRow {
  token: string;
  stat: TokenStat;
  target: Target | undefined;
  /** The table says so (vs a suggestion from a building's name). */
  own: boolean;
  /** Another token above goes to the same building ("מאוחד", answer 5C). */
  merged: boolean;
  manual: boolean;
}

/** The token table of step 1: every detected token and the hand-added ones, in detection order; merged = a second token of one building. */
export function tableRows(det: Detection, state: MappingState, buildings: BuildingRef[]): TableRow[] {
  const rows: TableRow[] = [];
  const seen = new Set<string>();
  const add = (token: string, stat: TokenStat, manual: boolean) => {
    if (seen.has(token)) return;
    seen.add(token);
    const target = tableTarget(token, state, buildings);
    const merged = !!target && target.t !== 'none' && rows.some((r) => sameTarget(r.target, target));
    rows.push({ token, stat, target, own: !!state.tokens[token], merged, manual });
  };
  for (const s of det.tokens) add(s.token, s, state.manual_tokens.includes(s.token));
  for (const t of state.manual_tokens) add(t, { token: t, floors: 0, areas: 0, samples: [], seps: {} }, true);
  return rows;
}

/** Merge by drag (answer 5C): the dragged token takes the drop row's building. */
export function mergeTokens(state: MappingState, dragged: string, onto: string, buildings: BuildingRef[]): MappingState {
  const to = tableTarget(onto, state, buildings);
  if (!to || dragged === onto) return state;
  return { ...state, tokens: { ...state.tokens, [dragged]: to } };
}

// ------------------------------------------------------------------------------------------------------------------------------- rules

export interface Hit {
  rule: Rule;
  to: Target | undefined;
  token: string | null;
  sep: string;
}

/** How many floors / areas each rule decides (the first hit with a building), for the advanced list's counters. */
export function ruleCounts(items: MapItem[], state: MappingState, buildings: BuildingRef[]): Record<string, { floors: number; areas: number }> {
  const out: Record<string, { floors: number; areas: number }> = {};
  for (const r of state.rules) out[r.id] = { floors: 0, areas: 0 };
  for (const it of items) {
    const h = hitsOf(it, state, buildings).find((x) => x.to);
    if (!h) continue;
    const c = (out[h.rule.id] ??= { floors: 0, areas: 0 });
    if (it.kind === 'floor') c.floors += 1;
    else c.areas += 1;
  }
  return out;
}

/** Moves a rule (drag = priority). */
export function moveRule(rules: Rule[], from: number, to: number): Rule[] {
  if (from === to || from < 0 || to < 0 || from >= rules.length || to >= rules.length) return rules;
  const out = [...rules];
  const [r] = out.splice(from, 1);
  out.splice(to, 0, r);
  return out;
}

// ------------------------------------------------------------------------------------------------------------------------------- resolution

export type Source = 'manual' | 'rule' | 'floor' | 'none';
type ConflictKind = 'floor' | 'label' | 'rules' | 'unknown_token' | 'no_mark';

export interface Conflict {
  kind: ConflictKind;
  /** The recommended answer first (the highlighted button), then the others. */
  options: Target[];
  /** floor: the floor's building; label: the label's; rules: the second rule's. */
  alt?: Target;
  token?: string;
}

export interface Res {
  to: Target | null;
  src: Source;
  rule?: string;
  token?: string | null;
  sep?: string;
  /** Needs the user (the exceptions step). An open item is left as it is on apply. */
  open: boolean;
  conflict?: Conflict;
}

export interface ResolveCtx {
  buildings: BuildingRef[];
  settings: MappingSettings;
}

/** The order of the three answers to a mark without a building (answer 4A): new / existing / unassigned. */
export function exceptionOrder(s: MappingSettings): ('new' | 'existing' | 'none')[] {
  if (s.new_token === 'existing_first') return ['existing', 'new', 'none'];
  if (s.new_token === 'unassigned_first') return ['none', 'new', 'existing'];
  return ['new', 'existing', 'none'];
}

/** The recommended answer of an open item (the highlighted button); what a "pick the recommended for all" would set. */
export const recommended = (r: Res): Target | null => r.conflict?.options[0] ?? r.to;

// ------------------------------------------------------------------------------------------------------------------------------- exceptions

export interface Question {
  /** itemKey, or `t:<token>` for a mark without a building (one answer sets the table for every name with it). */
  key: string;
  kind: ConflictKind;
  item: MapItem | null;
  token?: string;
  /** How many names wait on it (a token question). */
  count: number;
  conflict: Conflict;
  res: Res | null;
}

/** Slice 2: only the exceptions, as questions - one per token without a building, one per other open item. */
export function questions(items: MapItem[], res: Map<string, Res>): Question[] {
  const byToken = new Map<string, Question>();
  const out: Question[] = [];
  for (const it of items) {
    const r = res.get(itemKey(it));
    if (!r || !r.open || !r.conflict) continue;
    if (r.conflict.kind === 'unknown_token' && r.conflict.token) {
      const q = byToken.get(r.conflict.token);
      if (q) q.count += 1;
      else {
        const nq: Question = { key: `t:${r.conflict.token}`, kind: 'unknown_token', item: it, token: r.conflict.token, count: 1, conflict: r.conflict, res: r };
        byToken.set(r.conflict.token, nq);
        out.push(nq);
      }
      continue;
    }
    out.push({ key: itemKey(it), kind: r.conflict.kind, item: it, count: 1, conflict: r.conflict, res: r });
  }
  // floors before areas, then by name (a floor answer can close its areas' questions)
  return out.sort((a, b) => (a.item?.kind === 'floor' ? 0 : 1) - (b.item?.kind === 'floor' ? 0 : 1) || (a.item?.name ?? '').localeCompare(b.item?.name ?? '', 'he'));
}

/** Answers one question: a token question sets the table (1A: remembered), any other a manual decision (beats rules forever). */
export function answer(state: MappingState, q: Pick<Question, 'key' | 'token'>, to: Target): MappingState {
  if (q.key.startsWith('t:') && q.token) return { ...state, tokens: { ...state.tokens, [q.token]: to } };
  return { ...state, decisions: { ...state.decisions, [q.key]: to } };
}

/** "השאר את כולם לא משויך לעכשיו": every open question answered "לא משויך". */
export function leaveAllUnassigned(state: MappingState, qs: Question[]): MappingState {
  let s = state;
  for (const q of qs) s = answer(s, q, { t: 'none' });
  return s;
}

/** A rule / table change: how many manual decisions the new rules would have changed (they stay - manual wins - but the user is told). */
export function manualImpact(items: MapItem[], before: MappingState, after: MappingState, ctx: ResolveCtx): number {
  const keys = Object.keys(after.decisions);
  if (!keys.length) return 0;
  const strip = (s: MappingState): MappingState => ({ ...s, decisions: {} });
  const a = resolve(items, strip(before), ctx);
  const b = resolve(items, strip(after), ctx);
  let n = 0;
  for (const k of keys) {
    const ra = a.get(k);
    const rb = b.get(k);
    if (!rb) continue;
    const was = ra ? recommended(ra) : null;
    const now = recommended(rb);
    if (!sameTarget(was, now) && !sameTarget(now, after.decisions[k])) n += 1;
  }
  return n;
}

// ------------------------------------------------------------------------------------------------------------------------------- summary

interface BuildingSummary {
  key: string;
  target: Target;
  floors: number;
  areas: number;
  manual: number;
  byFloor: number;
  tokens: string[];
}

export interface Summary {
  buildings: BuildingSummary[];
  unassigned: { floors: number; areas: number };
  open: number;
  manual: number;
  byFloor: number;
  total: number;
}

/** Step 3's sentence per building and the counters of the settings page. Existing buildings in their order, then the new ones. */
export function summarize(items: MapItem[], res: Map<string, Res>, buildings: BuildingRef[], rows: TableRow[] = []): Summary {
  const by = new Map<string, BuildingSummary>();
  const ensure = (t: Target) => {
    const k = targetKey(t);
    let s = by.get(k);
    if (!s) by.set(k, (s = { key: k, target: t, floors: 0, areas: 0, manual: 0, byFloor: 0, tokens: [] }));
    return s;
  };
  for (const b of buildings) ensure({ t: 'b', id: b.id });
  const un = { floors: 0, areas: 0 };
  let open = 0;
  let manual = 0;
  let byFloor = 0;
  for (const it of items) {
    const r = res.get(itemKey(it));
    if (!r) continue;
    if (r.open) open += 1;
    if (r.src === 'manual') manual += 1;
    if (r.src === 'floor') byFloor += 1;
    if (r.open || !r.to || r.to.t === 'none') {
      if (it.kind === 'floor') un.floors += 1;
      else un.areas += 1;
      continue;
    }
    const s = ensure(r.to);
    if (it.kind === 'floor') s.floors += 1;
    else s.areas += 1;
    if (r.src === 'manual') s.manual += 1;
    if (r.src === 'floor') s.byFloor += 1;
  }
  for (const row of rows) if (row.target && row.target.t !== 'none') ensure(row.target).tokens.push(row.token);
  return { buildings: [...by.values()], unassigned: un, open, manual, byFloor, total: items.length };
}

// ------------------------------------------------------------------------------------------------------------------------------- the plan

/** A reference the server resolves: an existing id, or `new:<key>` of a building / floor created by the same apply. */
export type Ref = string;

export interface PlanFloor {
  key: string;
  building: Ref;
  name: string;
  level: number;
}

export interface Plan {
  new_buildings: { key: string; name: string }[];
  new_floors: PlanFloor[];
  /** Layer 1: platform floor -> our floor (null = take the row away: "לא משויך" on purpose). */
  floors: { ha_floor_id: string; floor: Ref | null }[];
  /** Layer 2 + the site level: per area - floor: a floor ref / null (taken off every floor) / 'keep' (leave the row) / 'auto' (delete
   * the row: the area follows its platform floor); building: the building of an area without one of our floors (null = delete). */
  areas: { area_id: string; floor: Ref | null | 'keep' | 'auto'; building: Ref | null }[];
  /** Every item key the plan saw (the health card's "new since the last apply"). */
  items: string[];
}

export interface OurFloor {
  id: string;
  building_id: string;
  name: string;
  level: number;
}

export interface CurrentLinks {
  floors: { ha_floor_id: string; floor_id: string }[];
  areas: { area_id: string; floor_id: string | null }[];
  buildings?: { area_id: string; building_id: string }[];
}

/** A floor of "קומות ללא מפלס" (MAPPING-IMPROVE-2351): a platform floor with no level of its own nor in its name that would otherwise land on
 * a NEW floor of level 0 in `building` (an id, or `new:<key>` of a building the same apply creates). */
export interface LevelQuestion {
  id: string;
  /** The building reference of the plan. */
  building: Ref;
  /** The floor's name without the building mark ("א · גלריה" -> "גלריה"). */
  rest: string;
  answer: LevelAnswer | undefined;
}

// ------------------------------------------------------------------------------------------------------------------------------- health

export interface Health {
  /** Items the last apply did not see. */
  fresh: MapItem[];
  /** Of those: resolved by the rules / table / floor - "אשר N". */
  ready: MapItem[];
  /** Of those: need a decision. */
  open: MapItem[];
}

// ------------------------------------------------------------------------------------------------------------------------------- labels

/** HA-LABELS-SYNC-2351: one label of the home system, as the sync mirrored it (read-only). `areas` = how many areas carry it. */
export interface HaLabel {
  id: string;
  name: string;
  color: string | null;
  icon: string | null;
  areas: number;
}

interface LabelCoverageRow {
  name: string;
  color: string | null;
  /** Areas that carry this label. */
  areas: number;
  /** Of those: placed BY a label ("התווית היא" rule, or the token table read from labels). */
  byLabel: number;
  /** Of those: placed by something else (name / floor / manual) and the label points to the same building. */
  agrees: number;
  /** Of those: the label points to another building (a "label" conflict, or a manual answer that differs). */
  differs: number;
  /** The building the label points to (table / building name), if any. */
  to: Target | null;
}

export interface LabelCoverage {
  /** The label registry was listed at least once (false = an old core, or not synced yet - not "no labels"). */
  synced: boolean;
  /** Areas of the home system. */
  areas: number;
  /** Areas with at least one label. */
  labelled: number;
  /** Areas whose building comes from a label. */
  byLabel: number;
  /** Labelled areas where the label and the name / floor / manual answer disagree. */
  differs: number;
  /** Per label, in the registry's order (labels no area carries last). */
  rows: LabelCoverageRow[];
}

/** The building a label points to on its own: the token table, else one of our buildings with that name. */
export function labelPointsTo(label: string, state: Pick<MappingState, 'tokens'>, buildings: BuildingRef[]): Target | null {
  const t = state.tokens[label.trim()];
  if (t) return t;
  const b = buildingForToken(label, buildings);
  return b ? { t: 'b', id: b.id } : null;
}

function decidedByLabel(r: Res | undefined, state: MappingState): boolean {
  if (!r || r.src !== 'rule' || !r.to) return false;
  const rule = (state.advanced ? state.rules : [TABLE_RULE]).find((x) => x.id === r.rule);
  return !!rule && (rule.kind === 'label' || (rule.kind === 'table' && state.spec.position === 'label'));
}

/** The health card's "coverage by label": how much of the home system the real labels explain, and where they disagree with the names. */
export function labelCoverage(items: MapItem[], res: Map<string, Res>, state: MappingState, buildings: BuildingRef[], labels: HaLabel[] | null | undefined): LabelCoverage {
  const areas = items.filter((it) => it.kind === 'area');
  const rows = new Map<string, LabelCoverageRow>();
  for (const l of labels ?? []) rows.set(l.name.trim(), { name: l.name, color: l.color, areas: 0, byLabel: 0, agrees: 0, differs: 0, to: labelPointsTo(l.name, state, buildings) });
  let labelled = 0;
  let byLabel = 0;
  let differs = 0;
  for (const it of areas) {
    const names = [...new Set((it.labels ?? []).map((l) => l.trim()).filter(Boolean))];
    if (!names.length) continue;
    labelled += 1;
    const r = res.get(itemKey(it));
    const viaLabel = decidedByLabel(r, state);
    if (viaLabel) byLabel += 1;
    let any = false;
    for (const n of names) {
      let row = rows.get(n);
      if (!row) rows.set(n, (row = { name: n, color: null, areas: 0, byLabel: 0, agrees: 0, differs: 0, to: labelPointsTo(n, state, buildings) }));
      row.areas += 1;
      if (viaLabel) row.byLabel += 1;
      else if (row.to && row.to.t !== 'none' && r?.to && r.to.t !== 'none') {
        if (sameTarget(row.to, r.to)) row.agrees += 1;
        else {
          row.differs += 1;
          any = true;
        }
      }
    }
    if (any || r?.conflict?.kind === 'label') differs += 1;
  }
  const ordered = [...rows.values()].sort((a, b) => (b.areas > 0 ? 1 : 0) - (a.areas > 0 ? 1 : 0));
  return { synced: labels != null, areas: areas.length, labelled, byLabel, differs, rows: ordered };
}

/** One plain sentence about the labels (the health card's last line). */
export function labelCoverageText(c: LabelCoverage): string {
  if (!c.synced) return tr('תוויות: עדיין לא נקראו ממערכת הבית, ולכן כללי "בתווית" לא נבדקים כאן.');
  const known = c.rows.length;
  if (!c.labelled) return known ? tr('תוויות: יש {known} {v} במערכת הבית, אבל אף אזור לא מסומן באחת מהן.', { known, v: known === 1 ? tr('תווית') : tr('תוויות') }) : tr('תוויות: אין תוויות במערכת הבית.');
  const top = c.rows.filter((r) => r.areas > 0).slice(0, 3).map((r) => `${r.name} (${r.areas})`).join(', ');
  const parts = [tr('תוויות: {labelled} מתוך {areas} אזורים מסומנים בתווית - {top}{v}', { labelled: c.labelled, areas: c.areas, top, v: c.rows.filter((r) => r.areas > 0).length > 3 ? tr(' ועוד') : '' })];
  parts.push(c.byLabel ? tr('{byLabel} משויכים לפי התווית', { byLabel: c.byLabel }) : tr('אף אזור לא משויך לפי התווית'));
  if (c.differs) parts.push(tr('ב-{differs} התווית מצביעה על בניין אחר מהשם', { differs: c.differs }));
  return `${parts.join('; ')}.`;
}

/** The items of the health card's "אשר": only those, so the apply touches nothing else - and only the new buildings / floors their rows
 * still name (MAPPING-IMPROVE-2351: before, every new building / floor of the whole plan went along). */
export function subsetPlan(plan: Plan, keys: Set<string>): Plan {
  const floors = plan.floors.filter((f) => keys.has(`f:${f.ha_floor_id}`));
  const areas = plan.areas.filter((a) => keys.has(`a:${a.area_id}`));
  const usedF = new Set<string>([...floors.map((f) => f.floor), ...areas.map((a) => a.floor)].filter((x): x is string => typeof x === 'string'));
  const new_floors = plan.new_floors.filter((f) => usedF.has(`new:${f.key}`));
  const usedB = new Set<string>([...new_floors.map((f) => f.building), ...areas.map((a) => a.building).filter((x): x is string => !!x)]);
  const new_buildings = plan.new_buildings.filter((b) => usedB.has(`new:${b.key}`));
  return { ...plan, floors, areas, new_floors, new_buildings };
}

/** The health card's notice (MAPPING-IMPROVE-2351): what the background auto-insert placed since the last version made by a person - the
 * `auto` versions at the head of the list. */
export function autoAdded(versions: { kind: string; summary: Record<string, unknown> }[]): { areas: number; floors: number } {
  let areas = 0;
  let floors = 0;
  for (const v of versions) {
    if (v.kind !== 'auto') break;
    const n = (k: string) => (typeof v.summary[k] === 'number' ? (v.summary[k] as number) : 0);
    // a client-side auto version (before 2351) carries only `confirmed`
    areas += v.summary.auto_added === undefined ? n('confirmed') : n('auto_areas');
    floors += n('auto_floors');
  }
  return { areas, floors };
}

/** "נוספו אוטומטית N אזורים" - what the background auto-insert placed since the last version made by a person. */
export function autoNoticeText(d: { versions: { kind: string; summary: Record<string, unknown> }[] }): string {
  const a = autoAdded(d.versions);
  if (!a.areas && !a.floors) return '';
  const areas = a.areas === 1 ? tr('אזור אחד') : tr('{areas} אזורים', { areas: a.areas });
  const floors = a.floors === 1 ? tr('קומה אחת') : tr('{floors} קומות', { floors: a.floors });
  const what = a.areas && a.floors ? `${areas} ${a.floors === 1 ? tr('וקומה אחת') : tr('ו-{floors} קומות', { floors: a.floors })}` : a.areas ? areas : floors;
  return tr('{v} אוטומטית {what}', { v: a.areas + a.floors > 1 ? tr('נוספו') : a.areas ? tr('נוסף') : tr('נוספה'), what });
}

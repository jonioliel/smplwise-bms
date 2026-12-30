/**
 * ENTRY-SLIM-2860: the part of api/mapping-engine.ts that the first screen needs, in the entry chunk. The rest of that module stays out of it
 * (scripts/lazy-tags-check.mjs, NOT_IN_ENTRY): a module of the entry chunk imports from here, every other one from ./mapping-engine.
 */
import type { Position, TokenKind, MarkSpec, MapItem, Target, RuleKind, Rule, MappingSettings, MappingState, LevelAnswer, BuildingRef, Tok, Hit, Res, ResolveCtx, Ref, Plan, OurFloor, CurrentLinks, LevelQuestion, Health } from './mapping-engine';

export const POSITIONS: readonly Position[] = ['start', 'end', 'label', 'word'];

export const TOKEN_KINDS: readonly TokenKind[] = ['letter', 'number', 'word', 'any'];

/** A token longer than this is not a building mark (a whole phrase before a separator). */
export const TOKEN_MAX = 12;

// i18n-keep: text compared / matched: the building marker word and separators
export const DEFAULT_SPEC: MarkSpec = { position: 'start', seps: ['·', '-', ':'], kind: 'any', marker: 'בניין' };

export const itemKey = (it: Pick<MapItem, 'kind' | 'id'>): string => `${it.kind === 'floor' ? 'f' : 'a'}:${it.id}`;

export const sameTarget = (a: Target | null | undefined, b: Target | null | undefined): boolean =>
  !!a && !!b && a.t === b.t && (a.t === 'b' ? a.id === (b as { id: string }).id : a.t === 'new' ? a.name === (b as { name: string }).name : true);

export const RULE_KINDS: readonly RuleKind[] = ['table', 'starts', 'ends', 'contains', 'label', 'regex'];

export const TABLE_RULE: Rule = { id: 'table', kind: 'table', value: '', to: null, on: true };

export const MAPPING_SETTINGS_DEFAULT: MappingSettings = { floor_inherit: 'on', auto_insert: 'off', new_token: 'new_first' };

export const MAPPING_SETTING_CHOICES: { [K in keyof MappingSettings]: readonly MappingSettings[K][] } = {
  floor_inherit: ['on', 'off'],
  auto_insert: ['off', 'on'],
  new_token: ['new_first', 'existing_first', 'unassigned_first'],
};

export const LEVEL_MIN = -50;

export const LEVEL_MAX = 300;

export const emptyState = (spec: MarkSpec = DEFAULT_SPEC): MappingState => ({ v: 1, spec: { ...spec, seps: [...spec.seps] }, tokens: {}, manual_tokens: [], advanced: false, rules: [{ ...TABLE_RULE }], decisions: {}, levels: {} });

// ------------------------------------------------------------------------------------------------------------------------------- tokenizer

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The regex of one separator: surrounding spaces are part of it (" · " = "·" = "· "); a space chip = any run of spaces. */
function sepRe(sep: string): RegExp {
  if (sep === ' ') return /\s+/gu;
  const core = sep.trim();
  return new RegExp(`\\s*${escapeRe(core || sep)}\\s*`, 'gu');
}

/** Every place a separator occurs in the name: [start, end) of the match. A "-" that is a minus sign ("חניון -1": a space before, a digit
 * after) is not a separator. */
function sepMatches(name: string, sep: string): { i: number; j: number }[] {
  const out: { i: number; j: number }[] = [];
  const re = sepRe(sep);
  for (let m = re.exec(name); m; m = re.exec(name)) {
    if (m[0].length === 0) {
      re.lastIndex += 1;
      continue;
    }
    const i = m.index;
    const j = i + m[0].length;
    if (sep.trim() === '-' && /^\s/.test(m[0]) && !/\s$/.test(m[0]) && /\d/.test(name[j] ?? '')) continue;
    out.push({ i, j });
  }
  return out;
}

/** Whether a token is of the asked kind. */
export function kindOk(token: string, kind: TokenKind): boolean {
  if (!token || token.length > TOKEN_MAX) return false;
  switch (kind) {
    case 'letter':
      return /^\p{L}$/u.test(token);
    case 'number':
      return /^\p{Nd}{1,4}$/u.test(token);
    case 'word':
      return /^[\p{L}\p{N}][\p{L}\p{N}'"׳״_.]*$/u.test(token); // i18n-keep: a regex of name characters (the Hebrew geresh / gershayim), not text
    default:
      return (token.match(/\s+/g)?.length ?? 0) <= 1;
  }
}

/** Reads the building mark of one name. Null = the name carries no mark of this kind. */
export function tokenize(it: Pick<MapItem, 'name' | 'labels'>, spec: MarkSpec): Tok | null {
  const name = (it.name ?? '').trim();
  if (spec.position === 'label') {
    for (const l of it.labels ?? []) {
      const t = l.trim();
      if (kindOk(t, spec.kind === 'any' ? 'any' : spec.kind) || (spec.kind === 'any' && t.length <= 40 && t)) return { token: t, sep: '', rest: name };
    }
    return null;
  }
  if (!name) return null;
  if (spec.position === 'word') {
    const marker = spec.marker.trim();
    if (!marker) return null;
    const m = new RegExp(`(?:^|\\s)${escapeRe(marker)}\\s+(\\S+)`, 'u').exec(name);
    if (!m) return null;
    const token = m[1];
    if (!kindOk(token, spec.kind === 'any' ? 'word' : spec.kind)) return null;
    const rest = (name.slice(0, m.index) + name.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim();
    return { token, sep: '', rest: rest || name };
  }
  // start / end: every separator's occurrences, the nearest to the edge first; the first that leaves a valid token wins
  const cands: { sep: string; i: number; j: number }[] = [];
  for (const sep of spec.seps) for (const m of sepMatches(name, sep)) cands.push({ sep, ...m });
  if (spec.position === 'start') cands.sort((a, b) => a.i - b.i || b.j - a.j);
  else cands.sort((a, b) => b.j - a.j || a.i - b.i);
  for (const c of cands) {
    const token = (spec.position === 'start' ? name.slice(0, c.i) : name.slice(c.j)).trim();
    const rest = (spec.position === 'start' ? name.slice(c.j) : name.slice(0, c.i)).trim();
    if (!rest || !kindOk(token, spec.kind)) continue;
    return { token, sep: c.sep, rest };
  }
  return null;
}

// ------------------------------------------------------------------------------------------------------------------------------- the table

const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();

/** An existing building a token names: "א" -> "בניין א", "משותף" -> "משותף", "צפון" -> "בניין צפון" / "צפון". */
export function buildingForToken(token: string, buildings: BuildingRef[]): BuildingRef | null {
  const t = norm(token);
  if (!t) return null;
  const strip = (n: string) => norm(n).replace(/^(בניין|מבנה|מגדל|building|tower)\s+/u, '');
  return buildings.find((b) => norm(b.name) === t) ?? buildings.find((b) => strip(b.name) === t) ?? null;
}

/** A token's building: the table, else an existing building of that name, else undefined (a question). */
export function tableTarget(token: string, state: Pick<MappingState, 'tokens'>, buildings: BuildingRef[]): Target | undefined {
  const own = state.tokens[token];
  if (own) return own;
  const b = buildingForToken(token, buildings);
  return b ? { t: 'b', id: b.id } : undefined;
}

/** The name a "בניין חדש" for a token gets: "ה" -> "בניין ה"; a token that already reads as a building keeps its words. */
// i18n-keep: text compared / matched: building words compared with the saved name
export const newBuildingName = (token: string): string => (/^(בניין|מבנה|מגדל)\s/u.test(token) || token === 'משותף' ? token : `בניין ${token}`);

function safeRe(p: string): RegExp | null {
  try {
    return p ? new RegExp(p, 'u') : null;
  } catch {
    return null;
  }
}

/** Every rule that matches the item, in order. A table / capture hit whose token has no building carries `to: undefined`. */
export function hitsOf(it: MapItem, state: MappingState, buildings: BuildingRef[]): Hit[] {
  const rules = state.advanced ? state.rules : [TABLE_RULE];
  const hits: Hit[] = [];
  const name = it.name.trim();
  for (const r of rules) {
    if (!r.on) continue;
    const v = r.value.trim();
    switch (r.kind) {
      case 'table': {
        const t = tokenize(it, state.spec);
        if (t) hits.push({ rule: r, to: tableTarget(t.token, state, buildings), token: t.token, sep: t.sep });
        break;
      }
      case 'starts':
        if (v && name.startsWith(v)) hits.push({ rule: r, to: r.to ?? undefined, token: null, sep: '' });
        break;
      case 'ends':
        if (v && name.endsWith(v)) hits.push({ rule: r, to: r.to ?? undefined, token: null, sep: '' });
        break;
      case 'contains':
        if (v && name.includes(v)) hits.push({ rule: r, to: r.to ?? undefined, token: null, sep: '' });
        break;
      case 'label':
        if (v && (it.labels ?? []).some((l) => l.trim() === v)) hits.push({ rule: r, to: r.to ?? undefined, token: null, sep: '' });
        break;
      case 'regex': {
        const m = safeRe(r.value)?.exec(name);
        if (!m) break;
        if (r.to) hits.push({ rule: r, to: r.to, token: null, sep: '' });
        else if (m[1]) hits.push({ rule: r, to: tableTarget(m[1], state, buildings), token: m[1], sep: '' });
        break;
      }
    }
  }
  return hits;
}

/** The answers offered for a mark with no building, in the order of the setting (answer 4A). */
function newTokenOptions(token: string, s: MappingSettings): Target[] {
  const nw: Target = { t: 'new', name: newBuildingName(token) };
  const none: Target = { t: 'none' };
  // "existing" is a building picker in the UI - not a fixed target - so it is represented by its position only (see exceptionOrder)
  return s.new_token === 'unassigned_first' ? [none, nw] : [nw, none];
}

function labelTarget(it: MapItem, state: MappingState, buildings: BuildingRef[]): Target | undefined {
  for (const l of it.labels ?? []) {
    const t = state.tokens[l.trim()] ?? (() => {
      const b = buildingForToken(l, buildings);
      return b ? ({ t: 'b', id: b.id } as Target) : undefined;
    })();
    if (t && t.t !== 'none') return t;
  }
  return undefined;
}

/** The rule result of one item, ignoring the manual decisions (the floor inheritance needs the floor's result first). */
function byRules(it: MapItem, state: MappingState, ctx: ResolveCtx): Res {
  const hits = hitsOf(it, state, ctx.buildings);
  const first = hits.find((h) => h.to);
  if (!first) {
    const unknown = hits.find((h) => h.token && !h.to);
    if (unknown) return { to: null, src: 'none', token: unknown.token, sep: unknown.sep, open: true, conflict: { kind: 'unknown_token', options: newTokenOptions(unknown.token!, ctx.settings), token: unknown.token! } };
    const lt = labelTarget(it, state, ctx.buildings);
    return { to: null, src: 'none', token: null, open: true, conflict: { kind: 'no_mark', options: lt ? [lt, { t: 'none' }] : [{ t: 'none' }] } };
  }
  const res: Res = { to: first.to!, src: 'rule', rule: first.rule.id, token: first.token, sep: first.sep, open: false };
  const other = hits.find((h) => h !== first && h.to && !sameTarget(h.to, first.to));
  if (other) {
    res.open = true;
    res.conflict = { kind: 'rules', options: [first.to!, other.to!], alt: other.to };
  } else if (first.rule.kind !== 'label') {
    const lt = labelTarget(it, state, ctx.buildings);
    if (lt && !sameTarget(lt, first.to)) {
      res.open = true;
      res.conflict = { kind: 'label', options: [first.to!, lt], alt: lt };
    }
  }
  return res;
}

/** Every item -> its building, source and conflict. Floors first (the areas inherit from them). */
export function resolve(items: MapItem[], state: MappingState, ctx: ResolveCtx): Map<string, Res> {
  const out = new Map<string, Res>();
  const manual = (k: string): Res | null => {
    const d = state.decisions[k];
    return d ? { to: d, src: 'manual', open: false } : null;
  };
  for (const it of items) {
    if (it.kind !== 'floor') continue;
    const k = itemKey(it);
    out.set(k, manual(k) ?? byRules(it, state, ctx));
  }
  for (const it of items) {
    if (it.kind !== 'area') continue;
    const k = itemKey(it);
    const m = manual(k);
    if (m) {
      out.set(k, m);
      continue;
    }
    const r = byRules(it, state, ctx);
    const fr = it.floorId ? out.get(`f:${it.floorId}`) : undefined;
    const floorTo = fr && !fr.open && fr.to && fr.to.t !== 'none' ? fr.to : null;
    if (r.src === 'rule' && floorTo && !sameTarget(r.to, floorTo) && !r.conflict) {
      // the name says one building, the floor it sits on another: recommended = the floor (where it physically is)
      r.open = true;
      r.conflict = { kind: 'floor', options: [floorTo, r.to!], alt: floorTo };
    } else if (r.src === 'none' && floorTo && ctx.settings.floor_inherit === 'on' && r.conflict?.kind === 'no_mark') {
      out.set(k, { to: floorTo, src: 'floor', token: null, open: false });
      continue;
    }
    if (r.conflict?.kind === 'no_mark' && floorTo) r.conflict.options = [floorTo, ...r.conflict.options.filter((o) => !sameTarget(o, floorTo))];
    out.set(k, r);
  }
  return out;
}

/** "קומה 2" -> 2, "קרקע" -> 0, "חניון -1" -> -1; null when the name says no level. */
export function levelFromName(s: string): number | null {
  if (/קרקע|lobby|ground/iu.test(s)) return 0;
  const m = /(-?\d{1,3})/.exec(s.replace(/‎/g, ''));
  return m ? Number(m[1]) : null;
}

/** The rows of an apply: our floor of every platform floor resolved to a building (the existing row when it is already in the building, else
 * the building's floor of the same level, else of the same name, else a new floor), and per area the override / site-level row when it does
 * not simply follow its platform floor. Open items and unresolved items are left as they are. A floor with no level anywhere follows its
 * answer in `levels` ("קומות ללא מפלס"); without one it gets a new floor of level 0. `asked` (optional) collects those floors. */
export function buildPlan(items: MapItem[], res: Map<string, Res>, buildings: BuildingRef[], ourFloors: OurFloor[], links: CurrentLinks, levels: Record<string, LevelAnswer> = {}, asked?: LevelQuestion[]): Plan {
  const plan: Plan = { new_buildings: [], new_floors: [], floors: [], areas: [], items: items.map(itemKey) };
  const newB = new Map<string, string>();
  const ref = (t: Target): Ref | null => {
    if (t.t === 'b') return buildings.some((b) => b.id === t.id) ? t.id : null;
    if (t.t === 'new') {
      // a "new" building that exists by now (an older state, a restored version) is not created twice
      const same = buildings.find((b) => norm(b.name) === norm(t.name));
      if (same) return same.id;
      let k = newB.get(t.name);
      if (!k) {
        k = `b${newB.size + 1}`;
        newB.set(t.name, k);
        plan.new_buildings.push({ key: k, name: t.name });
      }
      return `new:${k}`;
    }
    return null;
  };
  const floorsOf = (b: Ref) => ourFloors.filter((f) => f.building_id === b);
  const floorBuilding = new Map(ourFloors.map((f) => [f.id, f.building_id]));
  const rowOf = new Map(links.floors.map((r) => [r.ha_floor_id, r.floor_id]));
  const areaRow = new Map(links.areas.map((r) => [r.area_id, r.floor_id]));
  const areaB = new Map((links.buildings ?? []).map((r) => [r.area_id, r.building_id]));
  const newFloorFor = (b: Ref, name: string, level: number): Ref => {
    let f = plan.new_floors.find((x) => x.building === b && norm(x.name) === norm(name) && x.level === level);
    if (!f) plan.new_floors.push((f = { key: `f${plan.new_floors.length + 1}`, building: b, name, level }));
    return `new:${f.key}`;
  };
  const refBuildingOf = (floorRef: Ref): Ref | undefined => (floorRef.startsWith('new:') ? plan.new_floors.find((f) => `new:${f.key}` === floorRef)?.building : floorBuilding.get(floorRef));
  // platform floor -> (our floor ref, building ref); missing = unresolved / open (it keeps its row, if any)
  const floorOut = new Map<string, { floor: Ref | null; building: Ref | null }>();
  const pickFloor = (b: Ref, hid: string, name: string, level: number | null | undefined): Ref => {
    const cur = rowOf.get(hid);
    if (cur && floorBuilding.get(cur) === b) return cur;
    const mine = b.startsWith('new:') ? [] : floorsOf(b);
    const rest = tokenRest(name, res.get(`f:${hid}`));
    let lv = level ?? levelFromName(rest);
    if (lv === null) {
      const a = levels[hid];
      const sameName = mine.filter((f) => norm(f.name) === norm(rest));
      if (!a && sameName.length === 1) return sameName[0].id; // the building already has this floor by name: nothing to ask
      asked?.push({ id: hid, building: b, rest: rest || name, answer: a });
      if (a?.t === 'floor' && floorBuilding.get(a.id) === b) return a.id;
      if (a?.t === 'level') lv = a.level;
    }
    const sameLevel = lv === null ? [] : mine.filter((f) => f.level === lv);
    if (sameLevel.length === 1) return sameLevel[0].id;
    const sameName = mine.filter((f) => norm(f.name) === norm(rest));
    if (sameName.length === 1) return sameName[0].id;
    return newFloorFor(b, rest || name, lv ?? 0);
  };
  for (const it of items) {
    if (it.kind !== 'floor') continue;
    const r = res.get(itemKey(it));
    if (!r || r.open || !r.to) continue;
    if (r.to.t === 'none') {
      if (rowOf.has(it.id)) plan.floors.push({ ha_floor_id: it.id, floor: null });
      floorOut.set(it.id, { floor: null, building: null });
      continue;
    }
    const b = ref(r.to);
    if (!b) continue;
    const f = pickFloor(b, it.id, it.name, it.level);
    plan.floors.push({ ha_floor_id: it.id, floor: f });
    floorOut.set(it.id, { floor: f, building: b });
  }
  const levelOf = new Map(items.filter((x) => x.kind === 'floor').map((x) => [x.id, x.level ?? null]));
  for (const it of items) {
    if (it.kind !== 'area') continue;
    const r = res.get(itemKey(it));
    if (!r || r.open || !r.to) continue;
    // the building the area reaches through its platform floor (this plan, else today's row)
    const viaPlan = it.floorId ? floorOut.get(it.floorId) : undefined;
    const curRow = it.floorId ? rowOf.get(it.floorId) : undefined;
    const viaFloor: Ref | null = viaPlan ? viaPlan.building : curRow ? floorBuilding.get(curRow) ?? null : null;
    const hadRow = areaRow.has(it.id);
    const hadB = areaB.has(it.id);
    if (r.to.t === 'none') {
      if (r.src === 'manual' || r.src === 'rule') plan.areas.push({ area_id: it.id, floor: null, building: null });
      continue;
    }
    const b = ref(r.to);
    if (!b) continue;
    if (viaFloor === b) {
      // follows its floor: a row that sends it elsewhere goes away; a row inside the building (the floor dialog) stays
      const rowFloor = areaRow.get(it.id);
      const rowInB = rowFloor ? refBuildingOf(rowFloor) === b : false;
      if ((hadRow && !rowInB) || hadB) plan.areas.push({ area_id: it.id, floor: hadRow && !rowInB ? 'auto' : 'keep', building: null });
      continue;
    }
    // another building than its floor's (or no floor): our floor of the same level in that building, else the building only
    const lv = it.floorId ? levelOf.get(it.floorId) ?? null : null;
    const mine = b.startsWith('new:') ? plan.new_floors.filter((f) => f.building === b).map((f) => ({ id: `new:${f.key}`, level: f.level })) : floorsOf(b);
    const same = lv === null ? [] : mine.filter((f) => f.level === lv);
    if (same.length === 1) plan.areas.push({ area_id: it.id, floor: same[0].id, building: null });
    else plan.areas.push({ area_id: it.id, floor: viaFloor || hadRow ? null : 'keep', building: b });
  }
  return plan;
}

function tokenRest(name: string, r: Res | undefined): string {
  if (r?.token && r.sep !== undefined) {
    const t = tokenize({ name }, { position: 'start', seps: r.sep ? [r.sep] : ['·', '-', ':'], kind: 'any', marker: '' });
    if (t && t.token === r.token) return t.rest;
    const e = tokenize({ name }, { position: 'end', seps: r.sep ? [r.sep] : ['·', '-', ':'], kind: 'any', marker: '' });
    if (e && e.token === r.token) return e.rest;
  }
  return name.trim();
}

/** Slice 2's health card: what is new in the home system since the last apply (3A: waits for "אשר" unless auto-insert is on). */
export function health(items: MapItem[], res: Map<string, Res>, seen: Iterable<string> | null, waiting: ReadonlySet<string> = new Set()): Health {
  if (!seen) return { fresh: [], ready: [], open: [] };
  const s = new Set(seen);
  const fresh = items.filter((it) => !s.has(itemKey(it)));
  const ready: MapItem[] = [];
  const open: MapItem[] = [];
  for (const it of fresh) {
    const r = res.get(itemKey(it));
    // `waiting`: a floor still without its level ("קומות ללא מפלס") needs the assistant, not "אשר"
    if (r && !r.open && r.to && r.to.t !== 'none' && !waiting.has(itemKey(it))) ready.push(it);
    else open.push(it);
  }
  return { fresh, ready, open };
}

/** "קומות ללא מפלס" (MAPPING-IMPROVE-2351): every floor the plan would place with no level to go by, with its current answer. */
export function levelQuestions(items: MapItem[], res: Map<string, Res>, buildings: BuildingRef[], ourFloors: OurFloor[], links: CurrentLinks, levels: Record<string, LevelAnswer>): LevelQuestion[] {
  const asked: LevelQuestion[] = [];
  buildPlan(items, res, buildings, ourFloors, links, levels, asked);
  return asked;
}

/** The floor keys (`f:<id>`) still waiting for their level: the health card sends them to the assistant instead of "אשר". */
export function levelWaiting(items: MapItem[], res: Map<string, Res>, buildings: BuildingRef[], ourFloors: OurFloor[], links: CurrentLinks, levels: Record<string, LevelAnswer>): Set<string> {
  return new Set(levelQuestions(items, res, buildings, ourFloors, links, levels).filter((q) => !q.answer).map((q) => `f:${q.id}`));
}

/** A stored level answer read back (null = junk). */
export function levelAnswerOf(x: unknown): LevelAnswer | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  if (o.t === 'level' && Number.isInteger(o.level) && (o.level as number) >= LEVEL_MIN && (o.level as number) <= LEVEL_MAX) return { t: 'level', level: o.level as number };
  if (o.t === 'floor' && typeof o.id === 'string' && o.id) return { t: 'floor', id: o.id };
  if (o.t === 'skip') return { t: 'skip' };
  return null;
}

// ------------------------------------------------------------------------------------------------------------------------------- normalize

/** A stored state read back: unknown / broken fields fall back to the defaults (the server keeps the object as sent). */
export function stateOf(raw: unknown): MappingState {
  const s = emptyState();
  if (!raw || typeof raw !== 'object') return s;
  const o = raw as Partial<MappingState>;
  const sp = (o.spec ?? {}) as Partial<MarkSpec>;
  s.spec = {
    position: POSITIONS.includes(sp.position as Position) ? (sp.position as Position) : DEFAULT_SPEC.position,
    seps: Array.isArray(sp.seps) ? sp.seps.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 4).slice(0, 8) : [...DEFAULT_SPEC.seps],
    kind: TOKEN_KINDS.includes(sp.kind as TokenKind) ? (sp.kind as TokenKind) : DEFAULT_SPEC.kind,
    marker: typeof sp.marker === 'string' ? sp.marker.slice(0, 20) : DEFAULT_SPEC.marker,
  };
  const tgt = (x: unknown): Target | null => {
    if (!x || typeof x !== 'object') return null;
    const t = x as Record<string, unknown>;
    if (t.t === 'b' && typeof t.id === 'string') return { t: 'b', id: t.id };
    if (t.t === 'new' && typeof t.name === 'string' && t.name.trim()) return { t: 'new', name: t.name.trim().slice(0, 120) };
    if (t.t === 'none') return { t: 'none' };
    return null;
  };
  for (const [k, v] of Object.entries(o.tokens ?? {})) {
    const t = tgt(v);
    if (t) s.tokens[k] = t;
  }
  for (const [k, v] of Object.entries(o.decisions ?? {})) {
    const t = tgt(v);
    if (t && /^[fa]:/.test(k)) s.decisions[k] = t;
  }
  for (const [k, v] of Object.entries((o as { levels?: Record<string, unknown> }).levels ?? {})) {
    const a = levelAnswerOf(v);
    if (a) s.levels[k] = a;
  }
  s.manual_tokens = Array.isArray(o.manual_tokens) ? o.manual_tokens.filter((x): x is string => typeof x === 'string' && !!x.trim()).slice(0, 200) : [];
  s.advanced = o.advanced === true;
  if (Array.isArray(o.rules)) {
    const rules: Rule[] = [];
    for (const r of o.rules as unknown[]) {
      if (!r || typeof r !== 'object') continue;
      const x = r as Partial<Rule>;
      if (!RULE_KINDS.includes(x.kind as RuleKind) || typeof x.id !== 'string') continue;
      rules.push({ id: x.id, kind: x.kind as RuleKind, value: typeof x.value === 'string' ? x.value : '', to: tgt(x.to), on: x.on !== false });
    }
    if (!rules.some((r) => r.kind === 'table')) rules.unshift({ ...TABLE_RULE });
    s.rules = rules;
  }
  return s;
}

export function settingsOf(raw: unknown): MappingSettings {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out = { ...MAPPING_SETTINGS_DEFAULT };
  for (const k of Object.keys(MAPPING_SETTING_CHOICES) as (keyof MappingSettings)[]) {
    const v = o[k];
    if ((MAPPING_SETTING_CHOICES[k] as readonly string[]).includes(v as string)) (out as Record<string, string>)[k] = v as string;
  }
  return out;
}

/**
 * METERS-DIAGRAM-ALL-2830: invented buildings of the size and the shape the whole tree must show, for the development server and the tests only (boot.ts).
 * Every name and number is made up.
 *   tower      118 meters: a transformer, two boards under it, four floor boards and four feeds under one of them, 18 to 22 shops and offices on a floor, and
 *              29 meters nobody placed. The board of floor 2 does not report; the meters under it do
 *   tower300   the same with twelve floors: 300 meters
 *   crowd      the tower with 40 meters at the top that feed nothing, and 200 nobody placed
 *   states     the tower with boards that say no load of their own: one without a power measurement for days, one that a manager paused, one that does not
 *              report with a meter missing under it; and a board whose difference lacks two meters. `deepstates`: `deeper` with such boards at the bottom
 *   deep       six levels, one under the other; `deeper`: fourteen
 *   mains      three transformers
 *   few        four floors of eight and 20 meters nobody placed; `tops`: 30 meters fed from a board that is not here
 *   three2     three levels: three boards under the transformer, six floor boards under each, two meters on a floor; `three4`: four meters
 *   names      `tower` with names as installers type them
 *   none       no meter at all; `unplaced`: the tower before anybody said what feeds what
 */
import { docLang, fill } from '../i18n/core';
import { mt } from '../i18n/meter-control';
import { NOW, at, even, rebuild, typeName, type Curve, type Spec } from './fixtures';

// i18n-keep-start: the names of an invented building, Hebrew beside English
const WORDS = {
  n_top: ['שנאי', 'Transformer'],
  n_top2: ['שנאי {n}', 'Transformer {n}'],
  n_rent: ['לוח שוכרים', 'Tenants board'],
  n_sys: ['לוח מערכות', 'Systems board'],
  n_floor: ['לוח קומה {n}', 'Floor {n} board'],
  n_wing: ['לוח אגף {n}', 'Wing {n} board'],
  n_mach: ['לוח מכונות {n}', 'Machines board {n}'],
  n_machine: ['מכונה {n}', 'Machine {n}'],
  long1: ['מונה ראשי של מגדל המשרדים והמסחר, הזנה צפונית מתחנת השנאה', 'Main meter of the offices and shops tower, north feed from the transformer station'],
  long2: ['לוח קומה 2 המזרחית, משרדים 201 עד 220 ושטחי הציבור', 'Floor 2 east board, offices 201 to 220 and the shared areas'],
  long3: ['משרד 212 ו־213 (מאוחדים) עם חדר שרתים וגלריה', 'Offices 212 and 213 (joined) with a server room and a gallery'],
  long4: ['QF-GF-03/B-EXT.OFFICE_0214', 'QF-GF-03/B-EXT.OFFICE_0214'],
} as const;
// i18n-keep-end
const dt = (key: keyof typeof WORDS, vars?: { n: number }): string => fill(WORDS[key][docLang(['en']) === 'en' ? 1 : 0], vars);

const TOWERS = ['tower', 'tower300', 'crowd', 'deep', 'deeper', 'mains', 'names', 'none', 'unplaced', 'states', 'deepstates', 'few', 'tops', 'three2', 'three4'] as const;
type TowerKind = (typeof TOWERS)[number];
type Item = Omit<Spec, 'seed'>;

const floorOf = (n: number): string => `f${Math.min(9, n)}`;
const load = (n: number, from: number, to: number): number => {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return from + (x - Math.floor(x)) * (to - from);
};
const base = { unit: null, customer: null, pf: 0.95, model: 'PM335' };
const feeder = (id: string, name: string, parent: string | null, floor = 'p1'): Item => ({ ...base, id, name, role: parent ? 'board' : 'main', parent, floor, type: 'board', peak: 1, curve: 'flat', share: even(id.length) });
const alone = (id: string, name: string, parent: string | null, peak: number, curve: Curve, floor = 'p1'): Item => ({ ...base, id, name, role: 'shared', parent, floor, type: 'shared', peak, curve, share: even(peak * 10), customer: 'house' });
const unit = (type: 'shop' | 'office' | 'store' | 'ev', kind: string, n: number, parent: string | null, floor: string, more: Partial<Item> = {}): Item => ({
  ...base, id: `${type}${n}`, name: mt('unit', { type: typeName(type), n }), role: 'unit', parent, floor, unit: { label: String(n), kind }, type, model: 'BFM II',
  peak: type === 'shop' ? load(n, 2, 12) : type === 'office' ? load(n, 0.8, 6.4) : type === 'ev' ? load(n, 3, 11) : 0.3, curve: type === 'store' ? 'light' : type, share: even(n), ...more,
});

/** `per[f]` units on floor f (0 = the ground, with the shops). */
function building(per: readonly number[], loose: { store: number; ev: number; office: number }): Item[] {
  const out = [feeder('top', dt('n_top'), null), feeder('rent', dt('n_rent'), 'top'), alone('sys', dt('n_sys'), 'top', 44, 'cool')];
  per.forEach((_, f) => out.push(feeder(`fl${f}`, dt('n_floor', { n: f }), 'rent', floorOf(f))));
  out.push(alone('lift1', mt('n_lift1'), 'rent', 6.2, 'lift'), alone('lift2', mt('n_lift2'), 'rent', 5.6, 'lift'), alone('pumps', mt('n_pumps'), 'rent', 3.4, 'flat'), alone('lights', mt('n_lights'), 'rent', 4.2, 'light'));
  per.forEach((n, f) => {
    for (let i = 1; i <= n; i += 1) {
      const customer = f === 0 && i <= 8 ? `s${i}` : f === 1 && i <= 7 ? `o${i}` : null;
      out.push(f === 0 ? unit('shop', 'shop', i, 'fl0', 'f0', { customer }) : unit('office', 'office', f * 100 + i, `fl${f}`, floorOf(f), { customer }));
    }
  });
  for (let i = 1; i <= loose.store; i += 1) out.push(unit('store', 'storage', i, null, 'p1', { loose: true }));
  for (let i = 1; i <= loose.ev; i += 1) out.push(unit('ev', 'parking', i, null, 'p1', { loose: true }));
  for (let i = 1; i <= loose.office; i += 1) out.push(unit('office', 'office', per.length * 100 + i, null, floorOf(per.length), { loose: true }));
  return out;
}
const change = (list: Item[], id: string, to: Partial<Item>): void => {
  const m = list.find((x) => x.id === id);
  if (m) Object.assign(m, to);
};

function build(kind: TowerKind): void {
  const floors = ['p1', 'f0', 'f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'f9'];
  if (kind === 'none') return rebuild([], floors);
  if (kind === 'deep') {
    const out = [feeder('top', dt('n_top'), null), feeder('rent', dt('n_rent'), 'top'), alone('sys', dt('n_sys'), 'top', 44, 'cool')];
    for (let f = 1; f <= 2; f += 1) {
      out.push(feeder(`fl${f}`, dt('n_floor', { n: f }), 'rent', floorOf(f)));
      for (let w = 1; w <= 2; w += 1) {
        out.push(feeder(`w${f}${w}`, dt('n_wing', { n: w }), `fl${f}`, floorOf(f)));
        for (let i = 1; i <= 8; i += 1) out.push(unit('office', 'office', f * 100 + w * 10 - 10 + i, `w${f}${w}`, floorOf(f)));
        if (w === 2) {
          out.push(feeder(`k${f}`, dt('n_mach', { n: f }), `w${f}${w}`, floorOf(f)));
          for (let i = 1; i <= 6; i += 1) out.push(alone(`q${f}${i}`, dt('n_machine', { n: i }), `k${f}`, load(i * f, 2, 9), 'shop', floorOf(f)));
        }
      }
    }
    change(out, 'w12', { down: { at: at(9, 12), reason: 'communication_error' } });
    return rebuild(out, floors);
  }
  if (kind === 'deeper' || kind === 'deepstates') {
    const out = [feeder('top', dt('n_top'), null)];
    for (let d = 1; d <= 13; d += 1) {
      out.push(feeder(`d${d}`, dt('n_wing', { n: d }), d > 1 ? `d${d - 1}` : 'top', floorOf(d)));
      for (let i = 1; i <= 3; i += 1) out.push(unit('office', 'office', d * 100 + i, `d${d}`, floorOf(d)));
      if (kind === 'deepstates' && d > 1) change(out, `d${d}`, { old: NOW - 3 * 86_400_000 });
    }
    return rebuild(out, floors);
  }
  if (kind === 'few') return rebuild(building([8, 8, 8, 8], { store: 8, ev: 6, office: 6 }), floors);
  if (kind === 'tops') return rebuild(Array.from({ length: 30 }, (_, i) => alone(`m${i + 1}`, dt('n_machine', { n: i + 1 }), null, load(i, 2, 9), 'flat')), floors);
  if (kind === 'three2' || kind === 'three4') {
    const out = [feeder('top', dt('n_top'), null)];
    for (let s = 1; s <= 3; s += 1) {
      out.push(feeder(`s${s}`, dt('n_wing', { n: s }), 'top'));
      for (let f = 1; f <= 6; f += 1) {
        out.push(feeder(`s${s}f${f}`, dt('n_floor', { n: s * 10 + f }), `s${s}`, floorOf(f)));
        for (let i = 1; i <= (kind === 'three2' ? 2 : 4); i += 1) out.push(unit('office', 'office', s * 1000 + f * 100 + i, `s${s}f${f}`, floorOf(f)));
      }
    }
    for (let i = 1; i <= 7; i += 1) out.push(unit('store', 'storage', i, null, 'p1', { loose: true }));
    return rebuild(out, floors);
  }
  if (kind === 'mains') {
    const out: Item[] = [];
    for (let t = 1; t <= 3; t += 1) {
      out.push(feeder(`top${t}`, dt('n_top2', { n: t }), null));
      for (let f = 1; f <= 3; f += 1) {
        out.push(feeder(`fl${t}${f}`, dt('n_floor', { n: (t - 1) * 3 + f }), `top${t}`, floorOf((t - 1) * 3 + f)));
        for (let i = 1; i <= 8 + t; i += 1) out.push(unit('office', 'office', ((t - 1) * 3 + f) * 100 + i, `fl${t}${f}`, floorOf((t - 1) * 3 + f)));
      }
    }
    change(out, 'top2', { down: { at: at(9, 12), reason: 'communication_error' } });
    return rebuild(out, floors);
  }
  const out = kind === 'tower300' ? building([18, 22, 22, 20, 22, 22, 20, 22, 22, 20, 22, 22], { store: 12, ev: 9, office: 6 }) : building([18, 20, 18, 22], kind === 'crowd' ? { store: 100, ev: 60, office: 40 } : { store: 12, ev: 9, office: 8 });
  if (kind === 'crowd') for (let i = 1; i <= 40; i += 1) out.push(alone(`m${i}`, dt('n_machine', { n: i }), null, load(i, 2, 9), 'flat'));
  change(out, 'fl2', { down: { at: at(9, 12), reason: 'communication_error' } });
  change(out, 'office109', { down: { at: NOW - 3 * 3_600_000, reason: 'communication_error' } });
  change(out, 'shop7', { odd: { slot: '2', v: 205.4, at: at(11, 20) } });
  change(out, 'office316', { peak: 0 });
  if (kind === 'states') {
    change(out, 'fl1', { old: NOW - 3 * 86_400_000 });
    change(out, 'fl3', { paused: true });
    for (const id of ['office214', 'shop3', 'shop4']) change(out, id, { down: { at: at(9, 12), reason: 'communication_error' } });
  }
  if (kind === 'names') {
    change(out, 'top', { name: dt('long1') });
    change(out, 'fl2', { name: dt('long2') });
    change(out, 'office212', { name: dt('long3') });
    change(out, 'office214', { name: dt('long4') });
    change(out, 'shop1', { name: dt('long3') });
    change(out, 'shop2', { peak: 41_000 });
    change(out, 'store1', { name: dt('long3') });
  }
  if (kind === 'unplaced') for (const m of out) Object.assign(m, { parent: null, loose: true });
  rebuild(out, floors);
}

/** Puts one of them in the place of the invented building; false = the address asks for another one. */
export function tower(kind: string | null): boolean {
  const known = TOWERS.find((t) => t === kind);
  if (known) build(known);
  return !!known;
}

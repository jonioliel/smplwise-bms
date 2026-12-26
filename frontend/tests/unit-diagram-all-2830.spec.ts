/**
 * METERS-DIAGRAM-ALL-2830: where every meter of the whole tree stands, with no DOM. Whatever the tree is - 118 meters, 300, fourteen levels, forty meters at the
 * top - every meter is on one of the pages and once only, and everything fits the box. The pages themselves are in unit-diagram-all-pages-2830.spec.ts.
 */
import { expect, test } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { farGap, toCheck, underOf, type ControlMeter, type MeterAlert, type Reading } from '../src/meter-control/model';
import { DEFAULT_LIMITS, belowOf, gapOf } from '../src/meter-control/rules';
import { formOf } from '../src/meter-control/whole-choice';
import { GAP, SIDE, fold, forestOf, headHeight, layoutOf, levels, looseGrid, looseRows, takes, through, type Forest, type Layout, type Plan, type Size } from '../src/meter-control/whole-forest';
import { between, loadIn, quietIn, roomIn, sumIn, textIn, widthOf } from '../src/meter-control/whole-fit';
import { nextSpot, type Spot } from '../src/meter-control/whole-keys';
import { CELL_LEAST, FOOT, ROW, metersIn, openAt, rowsOf } from '../src/meter-control/whole-rows';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');
const ok = (value: number): Reading => ({ value, state: 'ok', reason: null, readAt: 1, last: value });
const meter = (id: string, parent: string | null, kw: number | null = 1, more: Partial<ControlMeter> = {}): ControlMeter => ({
  id, name: id, status: kw === null ? 'stale' : 'reporting', model: 'm', role: 'unit', parent, placed: true, floor: 'f0', floorName: 'f0', spotId: 's', spot: 's', type: 'apartment', typeName: 'apartment', customer: null, customerId: null, whose: '', accounts: [], address: 1,
  powerReadAt: 1, detailReadAt: 1, values: kw === null ? {} : { 'power:': ok(kw) }, reading: 0, today: 0, month: 0, yesterday: 0, gap: null, below: null, ...more,
});
const many = (n: number, parent: string | null, name: string, more: Partial<ControlMeter> = {}): ControlMeter[] => Array.from({ length: n }, (_, i) => meter(`${name}${i + 1}`, parent, 1, more));
/** A transformer, a board under it, `floors` boards with these meters. */
const tower = (floors: readonly number[]): ControlMeter[] => [meter('top', null), meter('rent', 'top'), meter('sys', 'top'), ...floors.flatMap((n, f) => [meter(`fl${f}`, 'rent'), ...many(n, `fl${f}`, `u${f}-`)]), ...many(4, 'rent', 'x')];
const WIDE: readonly Size[] = ([[104, 48], [96, 44], [88, 42], [80, 38], [74, 34]] as const).map(([w, h]) => ({ w, h, head: [58, 50, 62], drop: 12 }));

/** Every meter that is drawn on a page, and how far down the lowest one reaches. */
function drawn(l: Layout, page: readonly Plan[]): { ids: string[]; deep: number } {
  const ids: string[] = [];
  let deep = 0;
  const walk = (p: Plan, y: number, depth: number): void => {
    if (p.b) ids.push(p.b.m.id);
    ids.push(...p.leaves.map((m) => m.id));
    const top = p.b ? y + headHeight(l.size, depth, l.low) + l.size.drop : y;
    if (p.leaves.length) deep = Math.max(deep, top + Math.ceil(p.leaves.length / p.cols) * (l.h + GAP) - GAP);
    p.subs.forEach((s) => walk(s, top, depth + 1));
  };
  page.forEach((p) => walk(p, 0, 0));
  return { ids, deep };
}
const least = (p: Plan, s: Size): number => Math.max(p.cols ? p.cols * s.w + (p.cols - 1) * GAP : 0, p.subs.reduce((a, x) => a + least(x, s), 0) + SIDE * Math.max(0, p.subs.length - 1));
function whole(f: Forest, meters: readonly ControlMeter[], w: number, h: number): Layout {
  const l = layoutOf(f, w, h, WIDE) as Layout;
  expect(l, `${w}x${h}`).not.toBeNull();
  const boards = new Set(meters.map((m) => m.parent));
  const seen = l.pages.flatMap((p) => drawn(l, p).ids);
  const placed = meters.filter((m) => m.placed || boards.has(m.id));
  expect([...new Set(seen)].sort(), 'every meter is on a page').toEqual(placed.map((m) => m.id).sort());
  expect(seen.filter((id) => !boards.has(id)).length, 'and once only').toBe(placed.filter((m) => !boards.has(m.id)).length);
  for (const p of l.pages) {
    expect(drawn(l, p).deep, 'no lower than the box').toBeLessThanOrEqual(h);
    expect(p.reduce((a, x) => a + least(x, l.size), 0) + SIDE * (p.length - 1), 'no wider than the box').toBeLessThanOrEqual(w);
  }
  return l;
}

test('a tower of 89 placed meters is one page, and in a small box it is two', () => {
  const meters = tower([18, 20, 18, 22]);
  const f = forestOf(meters);
  expect([f.roots.length, f.roots[0]?.under.length, f.loose.length]).toEqual([1, meters.length - 1, 0]);
  expect(whole(f, meters, 1130, 600).pages.length).toBe(1);
  expect(whole(f, meters, 980, 470).pages.length).toBe(2);
});

test('three hundred meters are cut between the floors, and the way up stands on every page', () => {
  const meters = tower([18, 22, 22, 20, 22, 22, 20, 22, 22, 20, 22, 22]);
  const l = whole(forestOf(meters), meters, 1130, 600);
  expect(l.pages.length).toBeGreaterThan(1);
  for (const p of l.pages) expect(drawn(l, p).ids).toEqual(expect.arrayContaining(['top', 'rent']));
  const floors = l.pages.map((p) => drawn(l, p).ids.filter((id) => id.startsWith('fl')));
  expect(floors.flat().sort(), 'a floor is not cut in two').toEqual([...new Set(floors.flat())].sort());
});

test('a board of more meters than a page goes on to the next one, and says so', () => {
  const meters = [meter('top', null), ...many(400, 'top', 'm')];
  const l = whole(forestOf(meters), meters, 900, 400);
  expect(l.pages.length).toBeGreaterThan(1);
  expect(l.pages.map((p) => p[0]?.again)).toEqual(l.pages.map((_, i) => i > 0));
});

test('the meters at the top that feed nothing are there too, also when there are pages', () => {
  const few = [...tower([4]), ...many(3, null, 'z')];
  whole(forestOf(few), few, 1130, 600);
  const lots = [...tower([22, 22, 22, 22, 22, 22]), ...many(60, null, 'z')];
  expect(whole(forestOf(lots), lots, 900, 420).pages.length).toBeGreaterThan(1);
});

test('meters that were placed and feed nothing, with no board at all, are drawn as well', () => {
  const flat = many(30, null, 'z');
  expect(whole(forestOf(flat), flat, 900, 420).pages.length).toBe(1);
});

test('a tree of more levels than the screen is folded: its low boards are tiles that say how many are under them', () => {
  const meters = [meter('d0', null), ...Array.from({ length: 13 }, (_, i) => [meter(`d${i + 1}`, `d${i}`), ...many(3, `d${i + 1}`, `u${i + 1}-`)]).flat()];
  const f = forestOf(meters);
  expect(levels(f)).toBe(14);
  expect(layoutOf(f, 1130, 600, WIDE)).toBeNull();
  const cut = fold(f, 5);
  expect(levels(cut)).toBe(5);
  expect([...cut.folded]).toEqual([['d5', 35]]);
  const l = layoutOf(cut, 1130, 600, WIDE) as Layout;
  expect(l.pages.flatMap((p) => drawn(l, p).ids)).toContain('d5');
});

test('one building of several: a meter fed from the other one is at the top here, and nobody vanishes', () => {
  const f = forestOf([meter('b', 'elsewhere'), meter('u1', 'b'), meter('lone', 'elsewhere'), meter('new', null, 1, { placed: false })]);
  expect([f.roots.map((r) => r.m.id), f.tops.map((m) => m.id), f.loose.map((m) => m.id)]).toEqual([['b'], ['lone'], ['new']]);
});

test('a board nobody placed that feeds others is in the tree', () => {
  const f = forestOf([meter('b', null, 1, { placed: false }), meter('u1', 'b')]);
  expect([f.roots.length, f.loose.length]).toEqual([1, 0]);
});

test('a box with no room, and a tree with no meters, draw nothing and do not hang', () => {
  const meters = tower([18, 20]);
  for (const [w, h] of [[0, 0], [150, 500], [900, 100], [210, 130]] as const) layoutOf(forestOf(meters), w, h, WIDE);
  expect(layoutOf(forestOf([]), 900, 500, WIDE)).toBeNull();
});

test('three hundred meters are laid out in well under a frame of thought', () => {
  const f = forestOf(tower([18, 22, 22, 20, 22, 22, 20, 22, 22, 20, 22, 22]));
  const t = performance.now();
  for (let i = 0; i < 10; i += 1) layoutOf(f, 1130, 600, WIDE);
  const each = (performance.now() - t) / 10;
  console.log(`DIAGRAM layout of ${f.roots[0]?.under.length} meters: ${each.toFixed(1)} ms`);
  expect(each).toBeLessThan(250);
});

// ---- the numbers
/** Three levels: three boards under the transformer, six floor boards under each, `n` meters on a floor; 29 meters nobody placed. */
const three = (n: number): ControlMeter[] => [meter('top', null), ...[1, 2, 3].flatMap((s) => [meter(`s${s}`, 'top'), ...[1, 2, 3, 4, 5, 6].flatMap((f) => [meter(`s${s}f${f}`, `s${s}`), ...many(n, `s${s}f${f}`, `u${s}${f}-`)])]), ...many(29, null, 'l', { placed: false })];
const chain = (n: number): ControlMeter[] => [meter('d0', null), ...Array.from({ length: n }, (_, i) => [meter(`d${i + 1}`, `d${i}`), ...many(3, `d${i + 1}`, `c${i + 1}-`)]).flat(), ...many(29, null, 'l', { placed: false })];

test('a phone with a board open: whatever its height, its meters are not crushed, nothing is under the edge, and every meter is on the screen or counted', () => {
  let crowded = 0;
  for (const meters of [three(2), three(4), three(6), three(22), tower([18, 20, 18, 22]), chain(5), chain(14)]) {
    const list = rowsOf(forestOf(meters), false);
    expect(list.reduce((a, r) => a + metersIn(r), 0), 'the rows stand for every meter').toBe(meters.length);
    for (const w of [336, 358, 366, 700]) {
      for (let h = 150; h <= 760; h += 4) {
        list.forEach((r, at) => {
          if (!('leaves' in r) || !r.leaves.length) return;
          for (const links of [0, 1]) {
            const o = openAt(list, at, w, h, links);
            const where = `${meters.length} meters, ${w}x${h}, ${r.id}`;
            const pages = Math.ceil(r.leaves.length / o.per);
            const tiles = Math.min(o.per, r.leaves.length) + links + (o.rest ? 1 : 0);
            const tall = Math.ceil(tiles / o.cols) * (o.grow + GAP) - GAP + 6 + (pages > 1 ? FOOT : 0);
            const bad = !(o.per >= 1) || o.grow < CELL_LEAST || o.here.length * ROW + tall > h || !o.here.includes(r) || o.here.reduce((a, x) => a + metersIn(x), 0) + o.rest !== meters.length
              || ((o.rest === 0 || h >= 300) && list.some((x) => x.kind === 'loose') && !o.here.some((x) => x.kind === 'loose'));
            if (bad) expect({ per: o.per, grow: o.grow, rows: o.here.length, tall, h, rest: o.rest }, where).toBeNull();
            if (h >= 300 && o.rest) crowded += 1;
          }
        });
      }
    }
  }
  expect(crowded, 'a chain of fourteen boards has no room for the way up: the board is alone, with the number of the others').toBeGreaterThan(0);
});

test('the box of the meters nobody placed shows all of them whenever they fit, as high as there is room for', () => {
  expect(looseGrid(20, 2, 640, 48, 60), '20 of them, where the high ones have room for 16').toEqual({ rows: 10, each: 50 });
  for (let n = 1; n <= 60; n += 1) for (const h of [420, 560, 640, 760]) for (const [least, tall] of [[48, 60], [42, 48], [31, 60], [48, 48]] as const) for (const cols of [2, 3, 5]) {
    const { rows, each } = looseGrid(n, cols, h, least, tall);
    if (n <= cols * looseRows(h, least)) expect(cols * rows, `${n} in ${cols}x${rows}`).toBeGreaterThanOrEqual(n);
    expect(each).toBeGreaterThanOrEqual(least);
    expect(each).toBeLessThanOrEqual(tall);
    expect(86 + 16 - GAP + Math.min(rows, Math.ceil(n / cols)) * (each + GAP), 'inside the box').toBeLessThanOrEqual(h);
  }
});

test('what passes through a meter: its own load, else what the server counted for it, and never a sum of the screen', () => {
  const below = (load: number | null, worked: boolean) => ({ below: { load, worked, measured: 2, count: 2 } });
  const last: Reading = { value: null, state: 'old', reason: 'not_read', readAt: 1, last: 7 } as Reading;
  expect(through(meter('b', null, 12, below(10, true)))).toEqual({ value: 12, worked: false });
  expect(through(meter('b', null, null, below(10, true)))).toEqual({ value: 10, worked: true });
  expect(through(meter('b', null, null, { ...below(10, true), status: 'reporting' })), 'it reports, and does not measure its load').toEqual({ value: 10, worked: true });
  expect(through(meter('b', null, null, { ...below(10, true), status: 'reporting', values: { 'power:': last } })), 'an old value does not stand beside the number the board above counted').toEqual({ value: 10, worked: true });
  expect(through(meter('b', null, null, { ...below(65, false), status: 'paused' })), 'paused and still read: the number of the server is its own').toEqual({ value: 65, worked: false });
  expect(through(meter('b', null, 65, { ...below(65, false), status: 'stale' })), 'its counter is not counted, its load is read').toEqual({ value: 65, worked: false });
  expect(through(meter('b', null, null, { ...below(null, true), status: 'reporting', values: { 'power:': last } }))).toEqual({ value: 7, worked: false });
  expect(through(meter('b', null, null, below(null, true)))).toEqual({ value: null, worked: false });
  expect(through(meter('b', null, null))).toEqual({ value: null, worked: false });
  expect(through(meter('b', null, 0))).toEqual({ value: 0, worked: false });
  const up = meter('up', null, 40);
  const old = meter('b', 'up', null, { ...below(null, true), status: 'reporting', values: { 'power:': last } });
  expect(takes(meter('b', 'up', 10), up)).toEqual({ kw: 10, of: 40 });
  expect(takes(meter('b', 'up', null, below(10, true)), up)).toEqual({ kw: 10, of: 40 });
  expect(takes(old, up), 'an old number is no part of the load of now').toBeNull();
  expect(takes(meter('b', 'up', 10), old)).toBeNull();
  expect(takes(meter('b', null, 10), null)).toBeNull();
  for (const f of readdirSync(path.join(SRC, 'meter-control')).filter((x) => x.startsWith('whole'))) {
    const text = readFileSync(path.join(SRC, 'meter-control', f), 'utf8');
    expect(text, `${f} asks the server nothing`).not.toMatch(/from '\.\.\/api\/|controlApi|fetch\(/);
    expect(text, `${f} knows no rule of the demo and no virtual meter`).not.toMatch(/'\.\/(rules|fixtures|building|demo-tower)'|virtual/);
  }
});

test('the demo follows the rule of the server: a silent board stands for the meters under it', () => {
  const all = [meter('top', null, 100), meter('b', 'top', null), meter('c', 'b', null), meter('u1', 'c', 30), meter('u2', 'c', 20), meter('u3', 'b', null), meter('s', 'top', 40)];
  const by = (id: string) => all.find((m) => m.id === id) as ControlMeter;
  expect(gapOf(by('top'), all)).toEqual({ own: 100, sum: 90, gap: 10, pct: 10, missing: 1, count: 2 });
  expect(belowOf(by('top'), all)).toEqual({ load: 100, worked: false, measured: 3, count: 6 });
  expect(belowOf(by('c'), all)).toEqual({ load: 50, worked: true, measured: 2, count: 2 });
  expect(belowOf(by('s'), all)).toBeNull();
  expect(belowOf(by('c'), all.map((m) => (m.id === 'u2' ? { ...m, status: 'paused' as const } : m))), 'a paused meter is not said to be measured').toEqual({ load: 50, worked: true, measured: 1, count: 2 });
});

test('a difference is marked by the rule of its alert: a few percent of a small load are not', () => {
  const far = (own: number, pct: number | null) => farGap({ own, pct }, DEFAULT_LIMITS);
  expect([far(100, 5.1), far(100, 5), far(100, -9), far(1, 7), far(0.3, 7), far(-20, null)]).toEqual([true, false, true, true, false, false]);
});

test('how many to check under a board is one count for both views: every level, once', () => {
  const all = [meter('top', null), meter('b', 'top', null), meter('c', 'b'), meter('u1', 'c', null), meter('u2', 'c'), meter('u3', 'b', 1, { status: 'paused' }), meter('u4', 'top')];
  const alerts = new Map<string, readonly MeterAlert[]>([['u2', [{ kind: 'voltage' } as MeterAlert]]]);
  const f = forestOf(all);
  const boards = (b: (typeof f.roots)[number]): (typeof f.roots)[number][] => [b, ...b.subs.flatMap(boards)];
  for (const b of f.roots.flatMap(boards)) expect(underOf(b.m, all).map((m) => m.id).sort(), b.m.id).toEqual(b.under.map((m) => m.id).sort());
  expect(['top', 'b', 'c', 'u4'].map((id) => toCheck(underOf({ id }, all), alerts))).toEqual([3, 2, 2, 0]);
  expect(readFileSync(path.join(SRC, 'meter-control/diagram.ts'), 'utf8')).toContain('toCheck(underOf(');
});

// ---- the address, the device and the keys
test('the address says which diagram; without a word of it the device does, and at first it is the whole tree', () => {
  expect(formOf(new URLSearchParams('view=diagram'))).toBe('whole');
  expect(formOf(new URLSearchParams('view=diagram&tree=one'))).toBe('one');
  expect(formOf(new URLSearchParams('view=diagram&board=b')), 'an address of a board from before').toBe('one');
  expect(formOf(new URLSearchParams('view=diagram&board=b&tree=whole'))).toBe('whole');
});

test('the arrows go to the meter that stands there', () => {
  const at = (x: number, y: number, w = 10, h = 10): Spot => ({ x: { from: x, to: x + w }, y: { from: y, to: y + h } });
  //  [      head      ]
  //  [a][b]   [c][d]
  //  [e]      [f]
  const spots = { head: at(0, 0, 62, 10), a: at(0, 20), b: at(12, 20), c: at(40, 20), d: at(52, 20), e: at(0, 32), f: at(40, 32) };
  const names = Object.keys(spots) as (keyof typeof spots)[];
  const go = (from: keyof typeof spots, key: string): string | undefined => {
    const others = names.filter((n) => n !== from);
    return others[nextSpot(spots[from], others.map((n) => spots[n]), key)];
  };
  expect([go('a', 'ArrowRight'), go('b', 'ArrowRight'), go('c', 'ArrowLeft'), go('a', 'ArrowDown'), go('f', 'ArrowUp'), go('d', 'ArrowUp'), go('e', 'ArrowRight')]).toEqual(['b', 'c', 'b', 'e', 'c', 'head', 'f']);
  expect([go('a', 'ArrowLeft'), go('head', 'ArrowUp'), go('a', 'x')]).toEqual([undefined, undefined, undefined]);
  expect(['b', 'c']).toContain(go('head', 'ArrowDown'));
});

test('what a board says has room for it, whatever its width: a sum with its mark, and a sign where a number has no room', () => {
  const words = ['computed', 'calc.'];
  for (let px = 62; px <= 400; px += 1) {
    const free = roomIn(px, 16);
    const gap = between(px);
    for (const load of ['0', '4.2', '61.1', '123.4', '1,234', '12,345']) {
      const own = loadIn(free, load);
      expect(own.w, `${load} at ${px}`).toBeLessThanOrEqual(free);
      expect(own.load || own.sign).toBe(true);
      for (const part of ['', '17/18', '117/118']) {
        const said = sumIn(free, { load, part, words }, gap);
        expect(said.w, `${load} ${part} at ${px}`).toBeLessThanOrEqual(free);
        expect(said.sign || (part ? said.part === part : words.includes(said.word)), `${load} ${part} at ${px}: the sum says so`).toBe(true);
        for (const since of [['Silent since 24.12 21:20', 'Silent since 24.12', 'Silent'], []]) {
          const q = quietIn(free, gap, since, part ? ['17 of 18 measured'] : [], { load, part, words });
          const w = (q.since === null ? 13 + gap : q.since ? widthOf(q.since) + gap : 0) + (q.words ? widthOf(q.words) + gap : 0) + (q.sum?.w ?? 0);
          if (px >= 84) expect(w, `${load} ${part} ${since[0]} at ${px}`).toBeLessThanOrEqual(free);
          expect(!!q.sum && (q.sum.sign || !!q.sum.word || !!q.sum.part)).toBe(true);
          if (part) expect(!!q.words || q.sum?.sign || q.sum?.part === part, 'a part that is missing is said').toBe(true);
        }
      }
    }
  }
  // the unit goes before the number, the hour before the date
  expect(sumIn(200, { load: '61.1', part: '17/18', words }, 8)).toMatchObject({ unit: true, word: 'calc.', part: '17/18' });
  // 32 for the number, 8 between, 39 for the mark in its frame: in 79 px it has room, and in 78 a sign is there
  expect(sumIn(80, { load: '61.1', part: '17/18', words }, 8)).toMatchObject({ load: true, unit: false, part: '17/18' });
  expect(sumIn(78, { load: '61.1', part: '17/18', words }, 8)).toMatchObject({ load: true, part: '', sign: true });
  expect(textIn(widthOf('Silent since 24.12') + 1, ['Silent since 24.12 21:20', 'Silent since 24.12', 'Silent'])).toBe('Silent since 24.12');
});

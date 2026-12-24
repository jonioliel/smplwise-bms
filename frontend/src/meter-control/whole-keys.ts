/**
 * METERS-DIAGRAM-ALL-2830: the arrow keys in the whole tree. The Tab key stops on the boards alone (118 stops would be a wall before the next control); the arrows
 * go from a meter to the one that stands beside it on the screen, in every direction and in both languages alike, and Home and End to the first and the last.
 */
const AXIS: Readonly<Record<string, readonly [axis: 'x' | 'y', sign: 1 | -1]>> = { ArrowLeft: ['x', -1], ArrowRight: ['x', 1], ArrowUp: ['y', -1], ArrowDown: ['y', 1] };
interface Span {
  from: number;
  to: number;
}
export interface Spot {
  x: Span;
  y: Span;
}
const apart = (a: Span, b: Span): number => Math.max(0, b.from - a.to, a.from - b.to);
const mid = (s: Span): number => (s.from + s.to) / 2;

/** Which of the places stands nearest in the direction of the key; -1 = none does. */
export function nextSpot(at: Spot, all: readonly Spot[], key: string): number {
  const way = AXIS[key];
  if (!way) return -1;
  const [axis, sign] = way;
  const across = axis === 'x' ? 'y' : 'x';
  let best = -1;
  let least = Infinity;
  all.forEach((s, i) => {
    const step = sign > 0 ? s[axis].from - at[axis].to : at[axis].from - s[axis].to;
    if (step < -1) return;
    // straight on, however far, before aside; between two that are both straight on, the one nearer to the middle
    const aside = apart(at[across], s[across]);
    const cost = (aside ? 1e6 : 0) + step + 3 * aside + Math.abs(mid(s[across]) - mid(at[across])) / 100;
    if (cost < least) {
      least = cost;
      best = i;
    }
  });
  return best;
}

const spot = (el: Element): Spot => {
  const r = (el.closest('.hd') ?? el).getBoundingClientRect();
  return { x: { from: r.left, to: r.right }, y: { from: r.top, to: r.bottom } };
};
/** A key pressed on a meter inside `box`. */
export function moveIn(box: HTMLElement, e: KeyboardEvent): void {
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  const at = (e.target as HTMLElement).closest<HTMLElement>('.nm, .lf, .solo');
  if (!at) return;
  const all = [...box.querySelectorAll<HTMLElement>('.nm, .lf')];
  const here = at.matches('.solo') ? (at.closest('.hd')?.querySelector<HTMLElement>('.nm') ?? at) : at;
  const others = all.filter((x) => x !== here);
  const to = e.key === 'Home' ? all[0] : e.key === 'End' ? all.at(-1) : others[nextSpot(spot(here), others.map(spot), e.key)];
  if (!to) return;
  e.preventDefault();
  to.focus();
}

/** SHIFT-SCREENS-2820: how much of the plan fits the height the board has. Pure: the board never scrolls, it draws fewer lines or turns a page. */
import type { BoardTeam, PartHours } from '../api/shift-area';

const REM = 16;
const NAME = 2.5 * REM;
const BACKUP = 2.5 * REM;
const lane = (lines: number): number => lines * 1.25 * REM + 14 + 4;
export const MAX_LINES = 3;

/** The parts of a team in this week; a pattern that changes in the middle of it may add one. */
export function partsOf(t: Pick<BoardTeam, 'parts' | 'slots'>): PartHours[] {
  const more = t.slots.filter((s, i) => !t.parts.some((p) => p.key === s.part) && t.slots.findIndex((x) => x.part === s.part) === i).map((s): PartHours => ({ key: s.part, name: s.part_name, start: s.start, end: s.end, need: s.need }));
  // a slot whose number was changed for once may need more lines than its part says
  return [...t.parts, ...more].map((p) => ({ ...p, need: Math.max(p.need, ...t.slots.filter((s) => s.part === p.key).map((s) => s.need)) })).sort((a, b) => a.start.localeCompare(b.start));
}
export const heightOf = (t: BoardTeam, cap: number): number => NAME + partsOf(t).reduce((h, p) => h + lane(Math.min(cap, Math.max(1, p.need))), 0) + (t.backup ? BACKUP : 0);

/** The most lines a slot may have, 3 to 1, so that these teams fit the height. */
export function linesOf(teams: readonly BoardTeam[], room: number): number {
  for (let cap = MAX_LINES; cap > 1; cap -= 1) if (teams.reduce((h, t) => h + heightOf(t, cap), 0) <= room) return cap;
  return 1;
}
/** The teams in pages, each page as many as fit with two lines in a slot; a team that is higher alone has a page of its own. */
export function packTeams(teams: readonly BoardTeam[], room: number): BoardTeam[][] {
  const pages: BoardTeam[][] = [];
  let used = Infinity;
  for (const t of teams) {
    const h = heightOf(t, 2);
    if (used + h > room) { pages.push([]); used = 0; }
    pages[pages.length - 1]?.push(t);
    used += h;
  }
  return pages.length ? pages : [[]];
}

/**
 * METER-CONTROL-2780: what the electrical diagram draws of a tree of meters, with no DOM. Any tree fits: one main meter over boards, a main meter
 * that feeds a hundred units with no board between, boards under boards, several main meters.
 */
import { childrenOf, type ControlMeter } from './model';

export interface Branches {
  /** The meters at the top, each with its own diagram. */
  roots: ControlMeter[];
  /** The meter that feeds the bus. */
  head: ControlMeter;
  /** The meters on the bus that feed others: a press opens them under it. */
  boards: ControlMeter[];
  /** The other meters on the bus: one by one when they fit, else together behind one node. */
  leaves: ControlMeter[];
  grouped: boolean;
  /** The meter whose own meters are drawn under the bus, and those meters. */
  open: ControlMeter;
  kids: ControlMeter[];
}

/** `asked`: the opened meter (null = the first one); `direct`: open the meters the asked one feeds without a board between; `fit`: how many nodes stand on
 * the bus beside each other. null = nobody said what feeds what. */
export function branchesOf(meters: readonly ControlMeter[], asked: string | null, direct: boolean, fit: number): Branches | null {
  const kidsOf = (m: ControlMeter) => childrenOf(m, meters);
  const roots = meters.filter((m) => !m.parent && kidsOf(m).length);
  const at = meters.find((m) => m.id === asked && kidsOf(m).length);
  const head = at ? (direct ? at : (meters.find((m) => m.id === at.parent) ?? at)) : roots[0];
  if (!head) return null;
  const all = kidsOf(head);
  const boards = all.filter((m) => kidsOf(m).length);
  const leaves = all.filter((m) => !kidsOf(m).length);
  const grouped = leaves.length > 0 && all.length > fit;
  const open = at && at !== head ? at : direct && grouped ? head : (boards[0] ?? head);
  return { roots, head, boards, leaves, grouped, open, kids: open === head && boards.length ? leaves : kidsOf(open) };
}

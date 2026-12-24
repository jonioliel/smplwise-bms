/**
 * METER-CONTROL-2780: "which meter feeds which", as the settings edit it, with no DOM. A draft holds only what a person changed; the tree the screen draws
 * is the stored one with the draft over it. A proposal of the server is never in the draft until somebody takes it.
 */
import type { MeterFeed } from '../api/electricity-control';

/** What was changed: the meter that feeds this one, null = nothing feeds it. */
export type TreeDraft = ReadonlyMap<string, string | null>;

export const isPlaced = (i: MeterFeed, d: TreeDraft): boolean => i.placed || d.has(i.meter_id);
export const parentOf = (i: MeterFeed, d: TreeDraft): string | null => (d.has(i.meter_id) ? (d.get(i.meter_id) ?? null) : i.parent_id);

/** The changes worth saving: a meter that was put back where it stood is not one. */
export const changesOf = (items: readonly MeterFeed[], d: TreeDraft): { meter_id: string; parent_id: string | null }[] =>
  items.filter((i) => d.has(i.meter_id) && (!i.placed || i.parent_id !== parentOf(i, d))).map((i) => ({ meter_id: i.meter_id, parent_id: parentOf(i, d) }));

/** The meter and everything under it: what may not feed it. */
export function branchOf(items: readonly MeterFeed[], d: TreeDraft, id: string): Set<string> {
  const out = new Set([id]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const i of items) {
      const up = parentOf(i, d);
      if (up && out.has(up) && !out.has(i.meter_id)) grew = !!out.add(i.meter_id);
    }
  }
  return out;
}
/** The meters that may feed all of `ids`: any but themselves and what is under them, so a circle cannot be chosen. */
export function feedersFor(items: readonly MeterFeed[], d: TreeDraft, ids: readonly string[]): MeterFeed[] {
  const under = new Set(ids.flatMap((id) => [...branchOf(items, d, id)]));
  return items.filter((i) => !under.has(i.meter_id));
}
/** The meters that already feed others, are marked as main, or are proposed as somebody's feeder: the short list of a row. */
export function boardsOf(items: readonly MeterFeed[], d: TreeDraft): Set<string> {
  return new Set(items.flatMap((i) => [parentOf(i, d), i.suggested_parent_id, i.main ? i.meter_id : null].filter((x): x is string => !!x)));
}

/** The proposals still on offer. A main meter that others are proposed under, and that nothing is proposed for, is the top itself. */
export function proposals(items: readonly MeterFeed[], d: TreeDraft): Map<string, string | null> {
  const open = items.filter((i) => !isPlaced(i, d));
  const above = new Set(items.map((i) => i.suggested_parent_id));
  return new Map(open.flatMap((i): [string, string | null][] => (i.suggested_parent_id ? [[i.meter_id, i.suggested_parent_id]] : i.main && above.has(i.meter_id) ? [[i.meter_id, null]] : [])));
}
/** The proposals a person sees before they are taken together: what rests only on there being one main meter, and a main meter that is put under another
 * by the name alone, unless both are known to stand in one building. */
export function weakOf(items: readonly MeterFeed[], d: TreeDraft): MeterFeed[] {
  const building = new Map(items.map((i) => [i.meter_id, i.place?.building_id]));
  const together = (i: MeterFeed): boolean => !!i.place?.building_id && i.place.building_id === building.get(i.suggested_parent_id ?? '');
  return items.filter((i) => !isPlaced(i, d) && !!i.suggested_parent_id && (i.suggestion === 'only_main' || (i.suggestion === 'main_name' && !together(i))));
}
/** Every proposal that does not close a circle with what is already there. */
export function takeAll(items: readonly MeterFeed[], d: TreeDraft): TreeDraft {
  let next: Map<string, string | null> = new Map(d);
  for (const [id, parent] of proposals(items, d)) if (!parent || !branchOf(items, next, id).has(parent)) next = new Map(next).set(id, parent);
  return next;
}

export interface TreeRow {
  item: MeterFeed;
  /** How many meters stand between it and the top; a meter nobody placed stands at 0, after the tree. */
  depth: number;
  placed: boolean;
}
/** The tree from the top down, each meter right under the one that feeds it, and after it the meters nobody placed. */
export function rowsOf(items: readonly MeterFeed[], d: TreeDraft): TreeRow[] {
  const out: TreeRow[] = [];
  const ids = new Set(items.map((i) => i.meter_id));
  const seen = new Set<string>();
  const kids = new Map<string, MeterFeed[]>();
  for (const i of items) {
    const up = parentOf(i, d);
    if (up && ids.has(up)) kids.set(up, [...(kids.get(up) ?? []), i]);
  }
  const walk = (item: MeterFeed, depth: number): void => {
    if (seen.has(item.meter_id)) return;
    seen.add(item.meter_id);
    out.push({ item, depth, placed: isPlaced(item, d) });
    for (const k of kids.get(item.meter_id) ?? []) walk(k, depth + 1);
  };
  const tops = items.filter((i) => !ids.has(parentOf(i, d) ?? ''));
  for (const i of tops) if (isPlaced(i, d) || kids.has(i.meter_id)) walk(i, 0);
  for (const i of items) if (!seen.has(i.meter_id)) walk(i, 0);
  return out;
}

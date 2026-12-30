/**
 * ENTRY-SLIM-2860: the part of screens/wall-paging.ts that the first screen needs, in the entry chunk. The rest of that module stays out of it
 * (scripts/lazy-tags-check.mjs, NOT_IN_ENTRY): a module of the entry chunk imports from here, every other one from ./wall-paging.
 */

/** Still refreshes spread over a few seconds instead of one tick for every tile: a stable delay per camera, in steps of `step` ms (so a
 * page of 32 stills re-renders a handful of times, and asks the recorders a few at a time). */
export function jitterMs(id: string, spreadMs: number, step = 250): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  const slots = Math.max(1, Math.floor(spreadMs / step));
  return ((h >>> 0) % slots) * step;
}

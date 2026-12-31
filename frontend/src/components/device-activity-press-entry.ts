/**
 * ENTRY-SLIM-2860: the part of components/device-activity-press.ts that the first screen needs, in the entry chunk. The rest of that module stays out of it
 * (scripts/lazy-tags-check.mjs, NOT_IN_ENTRY): a module of the entry chunk imports from here, every other one from ./device-activity-press.
 */

export const OPEN_EVENT = 'sw-device-activity';

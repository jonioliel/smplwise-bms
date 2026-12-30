/**
 * ENTRY-SLIM-2860: the part of api/setup.ts that the first screen needs, in the entry chunk. The rest of that module stays out of it
 * (scripts/lazy-tags-check.mjs, NOT_IN_ENTRY): a module of the entry chunk imports from here, every other one from ./setup.
 */
import { get } from './client';
import type { SetupState } from './setup';

export const setupState = () => get<SetupState>('setup/state');

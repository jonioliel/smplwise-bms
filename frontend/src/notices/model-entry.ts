/**
 * ENTRY-SLIM-2860: the part of notices/model.ts that the first screen needs, in the entry chunk. The rest of that module stays out of it
 * (scripts/lazy-tags-check.mjs, NOT_IN_ENTRY): a module of the entry chunk imports from here, every other one from ./model.
 */
import type { Severity } from '../api/notices';
import type { EntryKey } from '../i18n/notices-entry';

export const SEV_KEY: Record<Severity, EntryKey> = { info: 'sevInfo', alert: 'sevAlert', critical: 'sevCritical' };

export const SEV_LOOK: Record<Severity, 'acc' | 'warn' | 'alarm'> = { info: 'acc', alert: 'warn', critical: 'alarm' };

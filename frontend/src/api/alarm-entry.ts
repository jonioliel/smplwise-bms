/**
 * ENTRY-SLIM-2860: the part of api/alarm.ts that the first screen needs, in the entry chunk. The rest of that module stays out of it
 * (scripts/lazy-tags-check.mjs, NOT_IN_ENTRY): a module of the entry chunk imports from here, every other one from ./alarm.
 */
import { get } from './client';
import type { AlarmPanels, AlarmConfig } from './alarm';

export const alarmPanels = () => get<AlarmPanels>('alarm/panels');

export const alarmConfig = () => get<AlarmConfig>('alarm/config');

import { post } from './client';

/** The Arx-only restart (the shared helper of the "הפעלות מחדש" card and of the video service picker; the route is the add-on
 * restart's). 202: the process ends after the answer.
 * RELEASE-2590-ALL gate run 1 (entry-chunk budget): a module of its own - the picker is in the entry chunk (through the live player),
 * and importing this one call from api/system-update-runs.ts kept the whole update-run module there (~6 KB raw). */
export const restartArx = () => post<{ restarting: true }>('system/restart', { confirm: true });

/**
 * SHIFT-SCREENS-2820: what the shell shows of the shift area (GET /shift/access): the area, its tabs and its dot. One small read every
 * POLL_MS while the page is visible. An older server has no such route (404): the area then follows the summary's switch, as before.
 */
import { ApiError } from '../api/client';
import { shiftArea, type ShiftAccess } from '../api/shift-area';
import { applyShiftAccess, shiftSummaryOn } from '../shell/nav';

const POLL_MS = 60_000;
let timer = 0;
let running = false;
let missing = false; // this server has no shift area
let current: ShiftAccess | null = null;

export const shiftAccess = (): ShiftAccess | null => current;
/** No team yet, and this person may set the first one up. With the summary of today switched on, that page stays the first one. */
export const shiftNeedsTeam = (): boolean => !!current?.show && !current.teams && current.can_create_team && !shiftSummaryOn();

function publish(a: ShiftAccess | null) {
  current = a;
  applyShiftAccess(a ? { enabled: a.enabled, tabs: a.show ? a.tabs : [], waiting: a.open_alerts > 0 ? 'alert' : a.waiting_swaps > 0 || a.whatsapp_waiting ? 'warn' : '' } : null);
}
/** Read it now: after a team was made, a swap was answered or an alert was taken. */
export async function refreshShiftAccess(): Promise<void> {
  if (!running) return;
  try {
    const a = await shiftArea.access();
    if (Array.isArray(a.tabs)) publish(a);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) { missing = true; publish(null); stop(); }
  }
}
function stop() {
  running = false;
  window.clearTimeout(timer);
}
function tick() {
  window.clearTimeout(timer);
  if (!running) return;
  if (document.visibilityState === 'visible') void refreshShiftAccess();
  timer = window.setTimeout(tick, POLL_MS);
}
/** `on`: a signed-in person on a backend. */
export function startShiftArea(on: boolean): void {
  if (!on) { stop(); publish(null); return; }
  if (running || missing) return;
  running = true;
  tick();
}

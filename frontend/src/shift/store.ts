/**
 * SHIFT-HANDOVER-2640: the handover state the shell draws (the dot on the "משמרת" tab while the latest handover waits for this reader).
 * One small read (GET /shift-handovers/pending) every POLL_MS while the part is on, the reader holds `reports.shift` and the page is
 * visible; nothing at all otherwise. Navigation only: the screen and every route check the permissions themselves.
 */
import { shiftPending, type ShiftHandoverPending } from '../api/shift-handover';
import { applyShift } from '../shell/nav';

export const POLL_MS = 60_000;

let timer = 0;
let running = false;
let current: ShiftHandoverPending = { enabled: false, pending: false, latest_id: null };

function publish(s: ShiftHandoverPending) {
  current = s;
  applyShift(s.enabled, s.pending);
}

/** Read the state now (after a handover was written or acknowledged, or when the part was switched in Settings). */
export async function refreshShift(): Promise<void> {
  if (!running) return;
  try {
    publish(await shiftPending());
  } catch {
    /* a failed read keeps the last answer; the next poll tries again */
  }
}

function tick() {
  window.clearTimeout(timer);
  if (!running) return;
  if (document.visibilityState === 'visible') void refreshShift();
  timer = window.setTimeout(tick, POLL_MS);
}

/** Start (part on and the right held) or stop the poll. `on` comes from `/me` modules.shift; `permitted` = reports.shift at any scope. */
export function startShift(on: boolean, permitted = true): void {
  if (!on || !permitted) {
    running = false;
    window.clearTimeout(timer);
    publish({ enabled: on, pending: false, latest_id: null });
    return;
  }
  applyShift(true, current.pending);
  if (running) return;
  running = true;
  tick();
}

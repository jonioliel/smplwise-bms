/**
 * ALARM-PROCEDURE-2660 re-review RM3: whether an intercom call screen is up on this station (the incoming-call banner says so when it
 * draws or removes its sheet), so the incident station's automatic jump can wait for it without walking the page's elements. The home
 * interface's full-screen call is a modal layer of `modal-stack` and needs nothing here.
 */
let up = false;
const WATCHERS = new Set<() => void>();

export function callScreenUp(): boolean {
  return up;
}

export function setCallScreenUp(on: boolean): void {
  if (on === up) return;
  up = on;
  for (const fn of [...WATCHERS]) {
    try {
      fn();
    } catch {
      /* a watcher's own fault stays its own */
    }
  }
}

/** Called after the call screen came up or went; returns the stop function. */
export function onCallScreenChange(fn: () => void): () => void {
  WATCHERS.add(fn);
  return () => WATCHERS.delete(fn);
}

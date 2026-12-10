/**
 * XBROWSER-FIX-2620 (cross-browser run of 2.61.0, finding D2): when a waiting service worker is a new release.
 *
 * The update card ("גרסה חדשה של Arx זמינה") used to latch the first time the page saw a waiting worker and a controller together.
 * Firefox shows both for a moment during the very FIRST install (the worker installs, activates and claims the page that registered
 * it), so a fresh load now and then showed a false card (about one load in ten in a plain script; 14-17 timeouts per phone run).
 * A new release is a worker that waits behind the one that already runs this page:
 *  - the page was controlled when it loaded, or a worker has since taken it over with nothing waiting (the first install settled);
 *  - a controller is there and the waiting worker is not the active one.
 * The first take-over of a page that loaded uncontrolled clears a flag that is up (it can only be the first install's).
 * A page that was controlled at load keeps its card on a take-over: another tab applied the release, and this page still runs
 * the previous bundle (its lazy screens are no longer in the new worker's cache), so "רענון" is still the right advice.
 *
 * No DOM here: the unit spec drives it with plain objects.
 */

/** What the page knows about its registration at one moment. */
interface SwView {
  controller: unknown;
  waiting: unknown;
  active: unknown;
}

export class UpdateFlag {
  /** A worker settled on this page: controlled at load, or taken over later with nothing waiting. */
  private settled: boolean;
  /** The flag raised by a waiting worker (the server-build path keeps its own: register.ts noteServerBuild). */
  private up = false;

  constructor(controlledAtLoad: boolean) {
    this.settled = controlledAtLoad;
  }

  get raised(): boolean {
    return this.up;
  }

  /** A moment to look (start-up, a worker reached `installed`): true when the flag went up just now. */
  look(v: SwView): boolean {
    if (this.up || !this.settled || !v.controller || !v.waiting || v.waiting === v.active) return false;
    this.up = true;
    return true;
  }

  /** `controllerchange`: true when the flag came down just now (the first install's take-over on a page that loaded uncontrolled). */
  controllerChanged(v: SwView): boolean {
    if (v.waiting) return false;
    const first = !this.settled;
    this.settled = true;
    if (first && this.up) {
      this.up = false;
      return true;
    }
    return false;
  }
}

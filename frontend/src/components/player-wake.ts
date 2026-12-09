/**
 * PLAYER-HA2612-2590 (owner decision 5, 08.12): the screen stays on while a camera is watched - the Screen Wake Lock API - and goes back to
 * its own behaviour when the video stops, the page is hidden or the viewer leaves the camera. On by default, with an off switch kept per
 * device (a wall tablet and a phone decide each for itself). A browser without the API, or one that refuses the lock (a battery saver),
 * leaves the screen as it is and the camera screen says so ("the screen may turn off").
 *
 * No DOM beyond what is handed in: the unit spec drives it with stand-ins for `navigator` and `document`.
 */

export interface WakeSentinelLike {
  readonly released?: boolean;
  release(): Promise<void>;
  addEventListener?(type: 'release', fn: () => void): void;
}
export interface WakeNavigatorLike {
  wakeLock?: { request(type: 'screen'): Promise<WakeSentinelLike> };
}
export interface WakeDocumentLike {
  readonly visibilityState: string;
  addEventListener(type: 'visibilitychange', fn: () => void): void;
  removeEventListener(type: 'visibilitychange', fn: () => void): void;
}
interface WakeStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** The device's choice (localStorage): absent = on. */
export const WAKE_PREF_KEY = 'sw.player.keep_awake';

export function keepAwakePref(storage: WakeStorageLike | null | undefined = safeStorage()): boolean {
  try {
    return storage?.getItem(WAKE_PREF_KEY) !== 'false';
  } catch {
    return true;
  }
}

export function setKeepAwakePref(on: boolean, storage: WakeStorageLike | null | undefined = safeStorage()): void {
  try {
    storage?.setItem(WAKE_PREF_KEY, on ? 'true' : 'false');
  } catch {
    /* storage unavailable: the choice lasts for this page only (the keeper holds it) */
  }
}

function safeStorage(): WakeStorageLike | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function wakeSupported(nav: WakeNavigatorLike | null | undefined = typeof navigator === 'undefined' ? null : (navigator as unknown as WakeNavigatorLike)): boolean {
  return !!nav?.wakeLock && typeof nav.wakeLock.request === 'function';
}

/** What the camera screen shows: `on` the lock is held (or will be while the video plays), `off` the viewer switched it off,
 * `unavailable` the browser has no API or refused the lock. */
type WakeView = 'on' | 'off' | 'unavailable';

/**
 * One holder of the screen lock for one screen. `set(true)` while the video plays (and the device's choice is on), `set(false)` when it
 * stops; `detach()` when the screen goes. A hidden page loses the lock (the browser releases it); it is asked again when the page shows
 * and the video still wants it.
 */
export class WakeKeeper {
  private want = false;
  private sentinel: WakeSentinelLike | null = null;
  private pending: Promise<void> | null = null;
  private attached = false;
  /** detach() was called: the screen is gone, nothing is asked any more (a late update of the gone screen must not take the lock back) */
  private gone = false;
  /** the last request was refused (a battery saver, a permission policy) */
  refused = false;

  constructor(
    private readonly nav: WakeNavigatorLike | null,
    private readonly doc: WakeDocumentLike | null,
    private readonly onChange: () => void = () => undefined,
  ) {}

  get supported(): boolean {
    return wakeSupported(this.nav);
  }

  /** The lock is held right now. */
  get held(): boolean {
    return !!this.sentinel && !this.sentinel.released;
  }

  attach(): void {
    this.gone = false;
    if (this.attached || !this.doc) return;
    this.doc.addEventListener('visibilitychange', this.onVisibility);
    this.attached = true;
  }

  detach(): void {
    if (this.attached && this.doc) this.doc.removeEventListener('visibilitychange', this.onVisibility);
    this.attached = false;
    this.gone = true;
    void this.set(false);
  }

  /** Want the lock (true) or not (false); quiet when nothing changes. */
  set(want: boolean): Promise<void> {
    this.want = want && !this.gone;
    return this.sync();
  }

  private onVisibility = () => {
    void this.sync();
  };

  private visible(): boolean {
    return !this.doc || this.doc.visibilityState === 'visible';
  }

  private async sync(): Promise<void> {
    if (this.pending) await this.pending;
    if (this.want && this.visible() && this.supported && !this.held) {
      this.pending = this.acquire();
      await this.pending;
      this.pending = null;
      // the video stopped (or the page hid) while the request was out: give it back at once
      if ((!this.want || !this.visible()) && this.held) await this.release();
      return;
    }
    if ((!this.want || !this.visible()) && this.held) await this.release();
  }

  private async acquire(): Promise<void> {
    try {
      const s = await this.nav!.wakeLock!.request('screen');
      this.sentinel = s;
      this.refused = false;
      s.addEventListener?.('release', () => {
        if (this.sentinel === s) this.sentinel = null;
        this.onChange();
      });
    } catch {
      this.sentinel = null;
      this.refused = true;
    }
    this.onChange();
  }

  private async release(): Promise<void> {
    const s = this.sentinel;
    this.sentinel = null;
    try {
      await s?.release();
    } catch {
      /* already released by the browser */
    }
    this.onChange();
  }
}

/** The chip's state: the device's choice first, then whether this browser can keep the screen on at all. */
export function wakeView(pref: boolean, supported: boolean, refused: boolean): WakeView {
  if (!pref) return 'off';
  if (!supported || refused) return 'unavailable';
  return 'on';
}

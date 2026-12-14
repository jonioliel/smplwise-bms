/**
 * WALL-FOLLOWUPS-2660: how long a camera wall waits before it asks again for a camera that is listed as online and sends nothing.
 *
 * Every live player asked again after 3, 6, 12, 24 and then every 30 s, for ever, and each try the server accepts is a live session with two
 * audit rows kept for a year: a wall that runs for weeks in front of one dead camera wrote thousands of rows a day. The tiles of the two walls
 * (`sw-live-player patient`: the camera wall, the kiosk wall) now wait longer after the fifth try - 1, 2 and then 5 minutes, the longest wait
 * the wall display already had. Every other player (one camera on the screen, somebody in front of it) goes on as before.
 *
 * One record per camera for the whole tab, not per player: the kiosk gives its tiles other cameras at every page turn, and the turn must not
 * make a dead camera new again. What ends a wait at once:
 *  - the camera plays in any player of this tab (`played`); after a long silence the others are asked once too - what came back may be shared
 *    (their recorder, the network), and their count stays;
 *  - the wall knows it returned: the camera's status turns to online, the server answers again, the video service is back (`clear`);
 *  - a person asks: the key on the tile, a page turned by hand, the wall opened.
 * Only a try the server accepted lengthens the wait (sw-live-player `fail`): while the server itself does not answer, or the stream quota is
 * full, the camera is not to blame and the wait stays at 30 s at most. Nothing is stored: a reload starts afresh.
 */
import { videoService } from './video-service';

const RETRY_BASE_MS = 3000;
export const RETRY_MAX_MS = 30000;
/** Automatic reconnect after a transient failure (not after 4401/4403/4404/4410): 3 s, 6 s, 12 s ... max 30 s. */
export const retryDelayMs = (fails: number): number => Math.min(RETRY_MAX_MS, RETRY_BASE_MS * 2 ** Math.max(0, Math.min(fails, 6)));

/** the tries that wait like every player's: 3, 6, 12, 24 and 30 s */
export const FAST_TRIES = 5;
const LONG_WAITS_MS = [60_000, 120_000, 300_000];
/** The same for a tile of a wall: from the sixth silent try on 1, 2 and 5 minutes. */
export const patientDelayMs = (fails: number): number => (fails < FAST_TRIES ? retryDelayMs(fails) : LONG_WAITS_MS[Math.min(fails - FAST_TRIES, LONG_WAITS_MS.length - 1)]);

export interface LiveWait {
  /** the silent tries in a row */
  fails: number;
  /** when the next one is due, and how long the whole wait is */
  until: number;
  delay: number;
  /** what the tile says meanwhile */
  message: string;
}

export class LiveWaits {
  private readonly waits = new Map<string, LiveWait>();
  private readonly waiting = new Map<string, Set<() => void>>();

  constructor(private readonly now: () => number = () => performance.now()) {}

  get(id: string): LiveWait | undefined {
    return this.waits.get(id);
  }

  /** ms until the camera may be asked again; 0 = now (a few ms count as now: a timer may fire that early) */
  left(id: string): number {
    const ms = (this.waits.get(id)?.until ?? 0) - this.now();
    return ms > 20 ? ms : 0;
  }

  /** One more accepted try that gave no picture: the wait before the next one. */
  silent(id: string, message: string): number {
    const fails = this.waits.get(id)?.fails ?? 0;
    const delay = patientDelayMs(fails);
    this.waits.set(id, { fails: fails + 1, until: this.now() + delay, delay, message });
    return delay;
  }

  /** The camera plays (in any player of this tab). */
  played(id: string): void {
    const long = (this.waits.get(id)?.fails ?? 0) > FAST_TRIES;
    this.clear([id]);
    if (!long) return;
    for (const [other, w] of this.waits) {
      w.until = this.now();
      this.wake(other);
    }
  }

  /** These cameras (none named: all of them) are asked at once and from the first wait again. */
  clear(ids?: Iterable<string>): void {
    for (const id of [...(ids ?? this.waits.keys())]) if (this.waits.delete(id)) this.wake(id);
  }

  /** A player that waits for this camera is told when the wait ends early. */
  onWake(id: string, fn: () => void): () => void {
    const set = this.waiting.get(id) ?? new Set();
    this.waiting.set(id, set.add(fn));
    return () => {
      set.delete(fn);
      if (!set.size && this.waiting.get(id) === set) this.waiting.delete(id);
    };
  }

  private wake(id: string): void {
    for (const fn of [...(this.waiting.get(id) ?? [])]) fn();
  }
}

export const liveWaits = new LiveWaits();
videoService.subscribe((down) => {
  if (!down) liveWaits.clear();
});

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
 *  - the page is seen again or the browser's network is back (`clearWhenSeen`);
 *  - a person asks: the key on the tile, a page turned by hand, the wall opened.
 * Only a try the server accepted lengthens the wait (sw-live-player `fail`): while the server itself does not answer, or the stream quota is
 * full, the camera is not to blame and the wait stays at 30 s at most. Nothing is stored: a reload starts afresh.
 *
 * Independent review (15.12), accepted by the owner:
 *  1. A try that a page turn cuts off is not a whole silent try (`cut`): its accepted time adds up per camera, and one silent try is counted
 *     per whole try's worth of it. A camera whose first picture comes late (a long key-frame interval, a loaded tablet) used to be counted
 *     silent at every visit it missed, and was then skipped for minutes although it works.
 *  2. Players woken together do not all ask in the same instant (`wake`): the n-th one waits n * WAKE_GAP_MS, as the kiosk starts a page.
 *  3. The page seen again, or the browser's network back (`clearWhenSeen`): every camera is asked again.
 *  5. (WALL-MORE-2670) Two tiles of one camera count one silent try per round, not two (`silent`).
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
/** Review 2: players woken together start this far apart - the kiosk's own start gap (screens/wall-paging KIOSK_START_GAP_MS; a unit test
 * holds the two equal; not imported from there: this module is part of every player, that one of the wall screens). */
export const WAKE_GAP_MS = 400;
/** A player told that the wait ended early; `after`: in how many ms it may ask (0 for the first one woken). */
type Wake = (after: number) => void;

interface LiveWait {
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
  private readonly waiting = new Map<string, Set<Wake>>();
  /** review 1: the accepted time of the tries a page turn cut off, per camera, not yet counted as a silent try */
  private readonly cuts = new Map<string, number>();

  constructor(private readonly now: () => number = () => performance.now()) {}

  get(id: string): LiveWait | undefined {
    return this.waits.get(id);
  }

  /** ms until the camera may be asked again; 0 = now (a few ms count as now: a timer may fire that early) */
  left(id: string): number {
    const ms = (this.waits.get(id)?.until ?? 0) - this.now();
    return ms > 20 ? ms : 0;
  }

  /** One more accepted try that gave no picture: the wait before the next one. WALL-MORE-2670 (review 15.12, finding 5): one camera in two
   * tiles (the camera wall's focus tile and the same camera in the grid) fails in both, and each failure used to count: the camera reached
   * the 5-minute wait after four rounds instead of eight. A silent try while the wait another one set still runs adds nothing; the answer
   * is the rest of that wait (one tile alone never gets here: it holds its socket for the whole wait, sw-live-player `holdTry`). */
  silent(id: string, message: string): number {
    const running = this.left(id);
    if (running) return running;
    const fails = this.waits.get(id)?.fails ?? 0;
    const delay = patientDelayMs(fails);
    this.waits.set(id, { fails: fails + 1, until: this.now() + delay, delay, message });
    return delay;
  }

  /**
   * Review 1: a try of `ms` accepted time without a picture that a page turn (or the tile leaving) cut off. It is not a whole silent try:
   * the cut tries of a camera add up, and each `whole` ms of them (the player's own bound for a first picture, MSE_TIMEOUT_MS or longer
   * for a long key-frame interval) is one silent try - a camera that says nothing on a page of 15 s is still found silent, at about three
   * visits in four, and a camera that plays at one of the visits is forgotten (`played`). A cut try counts as one silent try at most. Returns
   * the wait that was set, 0 when none was.
   */
  cut(id: string, ms: number, whole: number, message: string): number {
    if (!(ms > 0) || !(whole > 0)) return 0;
    const sum = (this.cuts.get(id) ?? 0) + ms;
    if (sum < whole) {
      this.cuts.set(id, sum);
      return 0;
    }
    this.cuts.set(id, Math.min(sum - whole, whole - 1));
    return this.silent(id, message);
  }

  /** The camera plays (in any player of this tab). */
  played(id: string): void {
    const long = (this.waits.get(id)?.fails ?? 0) > FAST_TRIES;
    this.clear([id]);
    if (!long) return;
    for (const w of this.waits.values()) w.until = this.now();
    this.wake([...this.waits.keys()]);
  }

  /** These cameras (none named: all of them) are asked again, from the first wait, spread WAKE_GAP_MS apart (`wake`). */
  clear(ids?: Iterable<string>): void {
    const woken: string[] = [];
    for (const id of [...(ids ?? new Set([...this.waits.keys(), ...this.cuts.keys()]))]) {
      this.cuts.delete(id);
      if (this.waits.delete(id)) woken.push(id);
    }
    this.wake(woken);
  }

  /** A player that waits for this camera is told when the wait ends early, and in how many ms it may ask. */
  onWake(id: string, fn: Wake): () => void {
    const set = this.waiting.get(id) ?? new Set();
    this.waiting.set(id, set.add(fn));
    return () => {
      set.delete(fn);
      if (!set.size && this.waiting.get(id) === set) this.waiting.delete(id);
    };
  }

  /** Review 2: every player that waits for one of `ids`, the n-th after n * WAKE_GAP_MS - up to a page of tiles with three or four sockets
   * each used to ask in one turn of the event loop, at a recorder or a server that came back a moment ago. A person's own key does not
   * wait for this (sw-live-player `retryNow` connects by itself). */
  private wake(ids: readonly string[]): void {
    let n = 0;
    for (const id of ids) for (const fn of [...(this.waiting.get(id) ?? [])]) fn(WAKE_GAP_MS * n++);
  }
}

/** Review 3: the page is seen again (a wall tablet woke, the tab was shown) or the browser has its network back: what the cameras did
 * meanwhile is not known, so every camera is asked again (spread, `clear`). A sleeping device stops its timers and its monotonic clock
 * together: a 5-minute wait would otherwise go on for its rest after waking, for a camera repaired hours ago whose status never changed. */
export function clearWhenSeen(waits: LiveWaits, win: EventTarget, doc: EventTarget & { readonly visibilityState?: string }): () => void {
  const seen = () => {
    if (doc.visibilityState !== 'hidden') waits.clear();
  };
  const online = () => waits.clear();
  doc.addEventListener('visibilitychange', seen);
  win.addEventListener('online', online);
  return () => {
    doc.removeEventListener('visibilitychange', seen);
    win.removeEventListener('online', online);
  };
}

export const liveWaits = new LiveWaits();
videoService.subscribe((down) => {
  if (!down) liveWaits.clear();
});
if (typeof window !== 'undefined' && typeof document !== 'undefined') clearWhenSeen(liveWaits, window, document);

/**
 * KIOSK-WALL-2641: what a camera wall does about a device that cannot decode its page, for every wall of the product. WALL-PERF-2640 built it
 * inside the main wall (live-wall.ts); the wiring moved here unchanged so the displays share it instead of repeating it. The decisions are
 * `DecodeShortage`'s (wall-paging.ts, pure); these two controllers connect it to the page:
 *
 *  - `WallShortage` (the main wall): hears the players (`player-decode`, `player-status`), asks the MSE tiles of a starved group to move,
 *    looks every 15 s for the way back, turns the chrome's glass solid (`<html data-decode-lean>`, design/css.ts), and forgets
 *    everything when the wall leaves the page.
 *  - `DisplayShortage` (the kiosk wall, the wall display) adds what a screen needs that nobody operates and that turns its own pages.
 *
 * The tiles are the host's `sw-camera-tile[data-cam]`; the host draws them by `state` (the plain look, which tiles are live).
 */
import type { LitElement, ReactiveController } from 'lit';
import { PollController } from '../components/poll-controller';
import type { SwCameraTile } from '../components/sw-camera-tile';
import type { Transport } from '../api/media';
import type { TurnSeen } from '../api/video-policy';
import { AFRESH_MS, DecodeShortage, type ShortageStep, type ShortageVia } from './wall-paging';

// WALL-PERF-2640: how often the wall asks whether a decode shortage has been quiet long enough for a step back up
const DECODE_RECOVER_POLL_MS = 15_000;
// WALL-PERF-2640 re-review (N10): the gap between two tiles of an MSE group that are asked to reconnect over WebRTC
const MSE_MOVE_GAP_MS = 150;

interface WallShortageOptions {
  /** how the log lines begin ('live wall') */
  name: string;
  /** the transport the wall asks its tiles to play (an explicit MSE wall moves nothing) */
  transport: () => Transport;
}

interface MainWallOptions extends WallShortageOptions {
  /** the tiles that hold a live stream now */
  live: () => ReadonlySet<string>;
  /** the state changed: the wall allocates its live tiles again (the redraw is asked for here) */
  changed: () => void;
}

/** The camera a player event came from: the id of its tile. */
export function tileIdOf(e: Event): string | undefined {
  return (e.composedPath().find((n) => n instanceof HTMLElement && n.dataset?.cam) as HTMLElement | undefined)?.dataset.cam;
}

abstract class ShortageController implements ReactiveController {
  private tickAt = 0;
  private moveTimers: number[] = [];
  private readonly poller: PollController;

  constructor(
    protected readonly host: LitElement,
    private readonly opts: WallShortageOptions,
    readonly state: DecodeShortage,
  ) {
    this.poller = new PollController(host);
    host.addController(this);
  }

  /** the tiles that hold a live stream now */
  protected abstract get live(): ReadonlySet<string>;
  protected changed(): void {}
  /** is anything watched right now (a look at the clock while nothing is says nothing about the device)? */
  protected get watching(): boolean {
    return true;
  }

  hostConnected(): void {
    // WALL-PERF-2640 review (H1): the way back from a decode shortage - one step up after a quiet wait (DecodeShortage.tick)
    // Re-review N3: nothing is observed while the tab is hidden (the poller does not run then), so a tick after a gap restarts the
    // quiet wait instead of counting the hidden time
    this.poller.every('decode', DECODE_RECOVER_POLL_MS, () => {
      const now = performance.now();
      if (document.hidden || !this.watching) return;
      if (this.tickAt && now - this.tickAt > DECODE_RECOVER_POLL_MS * 3) this.state.resume(now);
      this.tickAt = now;
      if (this.state.tick(now)) this.redraw();
    }, { fresh: false });
  }

  hostUpdated(): void {
    // the plain step also turns the chrome's glass solid while this wall is shown (design/css.ts)
    document.documentElement.toggleAttribute('data-decode-lean', this.state.lean);
  }

  hostDisconnected(): void {
    this.poller.cancel('decode');
    this.state.reset();
    this.tickAt = 0;
    this.stopMoves();
    document.documentElement.removeAttribute('data-decode-lean');
  }

  /** A live tile says this device does not keep up with decoding (sw-live-player `player-decode`); `DecodeShortage` weighs it. */
  readonly onPlayerDecode = (e: Event): void => {
    const d = (e as CustomEvent<{ state?: string; share?: number | null; transport?: string }>).detail;
    if (d?.state !== 'starved') return;
    const id = tileIdOf(e);
    if (!id) return;
    // re-review N4: the transport the tile says so over comes with the event (the tile may be reconnecting when the page is weighed)
    const via: ShortageVia = d.transport === 'mse' || d.transport === 'webrtc' ? d.transport : '';
    const step = this.state.report(id, this.live, performance.now(), typeof d.share === 'number' ? d.share : null, this.mseTiles(), via);
    if (!step) return;
    if (step === 'mse-move') this.move();
    this.log(step);
    this.redraw();
  };

  /** A tile's `player-status`: one that plays again over another transport is a new connection (re-review N15). */
  readonly onPlayerStatus = (e: Event): void => {
    const d = (e as CustomEvent<{ status?: string; transport?: string }>).detail;
    const id = tileIdOf(e);
    if (id && d?.status === 'playing' && (d.transport === 'mse' || d.transport === 'webrtc')) this.state.played(id, d.transport);
  };

  /** One log line per step. */
  protected log(step: ShortageStep): void {
    const { name } = this.opts;
    if (step === 'mse-move') console.warn(`${name}: the MSE tiles of this page are not decoded well on this device;`, this.state.moving.length, 'asked to play over WebRTC');
    else if (step === 'mse-still') console.warn(`${name}: the MSE tiles of this page are not decoded well on this device;`, this.state.still.size, 'show stills, the WebRTC tiles stay live');
    else if (step === 'lean') console.warn(`${name}: this device does not keep up with`, this.live.size, 'live tiles; plain tiles first');
    else if (step === 'shed') console.warn(`${name}: this device does not keep up with`, this.live.size, 'live tiles; keeping', this.state.ceiling);
    else if (step === 'stream') console.warn(`${name}: one stream is not decoded well on this device while the page is fine; nothing is taken off`);
    else if (step === 'stalled') console.warn(`${name}: fewer live tiles did not help twice; those steps are given back and the page stays as it is`);
  }

  /** "נסה שוב את כולן": the whole live budget and the usual look again (the device may have been busy with something else). */
  retry(): void {
    this.state.retry(performance.now());
    this.redraw();
  }

  private redraw(): void {
    this.host.requestUpdate();
    this.changed();
  }

  protected tiles(): SwCameraTile[] {
    return [...(this.host.renderRoot?.querySelectorAll<SwCameraTile>('sw-camera-tile[data-cam]') ?? [])];
  }

  /** Re-review N10: one after the other, not every socket of the group closed and opened in the same task. */
  private move(): void {
    this.stopMoves(); // the moves of an earlier step are long done: nothing is kept for them
    this.state.moving.forEach((cam, i) => this.moveTimers.push(window.setTimeout(() => this.tiles().find((t) => t.dataset.cam === cam)?.moveToWebrtc(), i * MSE_MOVE_GAP_MS)));
  }

  private stopMoves(): void {
    for (const t of this.moveTimers) window.clearTimeout(t);
    this.moveTimers = [];
  }

  /** WALL-PERF-2640 (MSE group): the live tiles that play over MSE right now -> can this one play over WebRTC instead. The wall's own
   * transport choice decides first (an explicit MSE wall moves nothing). */
  private mseTiles(): Map<string, boolean> {
    const out = new Map<string, boolean>();
    const wall = this.opts.transport();
    for (const t of this.tiles()) {
      const id = t.dataset.cam;
      if (id && this.live.has(id) && t.playingTransport === 'mse') out.set(id, wall !== 'mse' && t.canMoveToWebrtc);
    }
    return out;
  }
}

/** The main wall: it allocates its live tiles itself (scrolling, the viewer's modes) and resets the state for another page. */
export class WallShortage extends ShortageController {
  constructor(host: LitElement, private readonly wall: MainWallOptions) {
    super(host, wall, new DecodeShortage());
  }

  protected get live(): ReadonlySet<string> {
    return this.wall.live();
  }

  protected changed(): void {
    this.wall.changed();
  }
}

/** One page of a display, as its render knows it. */
interface DisplayPage {
  /** what the display shows: its cameras' source and the layout; another one starts fresh */
  layout: string;
  /** which page of the rotation (the wall display's shuffle included: another order is another page) */
  page: string;
  /** every camera of the display (what is remembered about the ones that left goes) */
  all: readonly string[];
  /** tiles that play whatever the device does: the camera of an alert. They are first in the count. */
  keep?: readonly string[];
  /** the page's other tiles that can stream, in the order they keep their stream */
  order: readonly string[];
  /** how many tiles can stream on the rotation's largest page: a much smaller one says nothing about the device */
  largest: number;
}

/**
 * A wall nobody operates. The differences from the main wall, all of them decided in `DecodeShortage`:
 *  - another page of the rotation keeps what was learned (a page of 15 - 60 s would be gone before it is learned again), and the page
 *    being left is weighed by what its tiles have seen so far (`turn`);
 *  - the usual look and a stalled page are tried again after hours of quiet (AFRESH_MS): there is no key to press;
 *  - time in which nothing plays (the night, the picture frame, a lost server) is not quiet time.
 */
export class DisplayShortage extends ShortageController {
  private shown: ReadonlySet<string> = new Set();
  private layout: string | null = null;
  private page = '';
  private all = '';

  constructor(host: LitElement, opts: WallShortageOptions) {
    super(host, opts, new DecodeShortage(AFRESH_MS));
  }

  protected get live(): ReadonlySet<string> {
    return this.shown;
  }

  protected get watching(): boolean {
    return this.tiles().some((t) => t.live);
  }

  hostDisconnected(): void {
    super.hostDisconnected();
    this.shown = new Set();
    this.layout = null;
    this.all = '';
  }

  /** Called from the display's render, before its tiles are drawn (the tiles of the page being left are still there): the tiles of this
   * page that play live. */
  show(p: DisplayPage): ReadonlySet<string> {
    if (this.layout !== p.layout) {
      if (this.layout !== null) this.state.reset();
      this.layout = p.layout;
    } else if (this.page !== p.page) this.turn();
    this.page = p.page;
    this.state.sized((p.keep?.length ?? 0) + p.order.length, p.largest);
    const all = p.all.join(',');
    if (all !== this.all) {
      if (this.all) this.state.reclamp(new Set(p.all));
      this.all = all;
    }
    const keep = p.keep ?? [];
    const room = this.state.room(p.order, keep.length + p.order.length);
    this.shown = new Set([...keep, ...p.order.filter((id) => !this.state.still.has(id)).slice(0, Math.max(0, room - keep.length))]);
    return this.shown;
  }

  private turn(): void {
    const seen = new Map<string, TurnSeen>();
    const failing = new Set<string>();
    for (const t of this.tiles()) {
      const id = t.dataset.cam;
      if (!id) continue;
      const s = t.decodeSeen;
      if (s) seen.set(id, s);
      else if (t.failing) failing.add(id);
    }
    this.log(this.state.turn(seen, this.shown, performance.now(), failing));
  }

  /** '' = the display is as it always is, `plain` = the plain look, `fewer` = fewer live tiles on this page of `tiles`. */
  level(tiles: number): '' | 'plain' | 'fewer' {
    return !this.state.active ? '' : this.state.fewer(tiles) ? 'fewer' : 'plain';
  }
}

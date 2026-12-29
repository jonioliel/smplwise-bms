import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state, query } from 'lit/decorators.js';
import { keyed } from 'lit/directives/keyed.js';
import './sw-icon';
import './sw-badge';
import './sw-scene';
import './sw-live-player';
import type { StateKind } from './sw-badge';
import type { SceneKind } from './sw-scene';
import type { CameraEncoding } from '../api/types';
import { encodeGop, playerPlan, type TurnSeen } from '../api/video-policy';
import { stillDue, stillIntervalMs, withBust } from '../api/frigate-entry';
import { he } from '../i18n/he';
import { tr } from '../i18n/msg/components';
// the zoom (`<sw-zoom-surface>`) and the explanation (`<sw-player-pop>`, `<sw-arrival-panel>`) load on demand (player-lazy.ts)
import { arrivalPopFor, loadArrivalPop, loadZoomSurface, zoomReady } from './player-lazy';
import type { SwZoomSurface } from './sw-zoom-surface';
import { arrivalFacts, arrivalLabel, stillCountdown } from './player-arrival';
import { isBusyAnswer, retryAfterSeconds, stillRetryDue, stillRetryMs } from './still-retry';

export type { SceneKind } from './sw-scene';

/**
 * Camera tile as drawn on the boards: only a picture with the camera name and a green dot overlaid at
 * the bottom-start corner, a small state pill at the top when the state is not plain "live". Until a
 * stream is attached (T017) the picture is an illustrated scene tagged "דמו"; it never pretends to be a
 * real frame. Offline / forbidden / unknown tiles show a grey card with an icon and the reason.
 */

@customElement('sw-camera-tile')
export class SwCameraTile extends LitElement {
  @property() name = '';
  @property() meta = '';
  @property({ reflect: true }) state: StateKind = 'unknown';
  @property({ reflect: true }) scene: SceneKind = 'lobby';
  @property({ type: Boolean, reflect: true }) selected = false;
  @property({ type: Boolean, reflect: true }) compact = false;
  /** CAMWALL-FILL-2620: a short wall tile (the wall sets it under 100 px tall - pages of 56 / 64, the filled rows of a wide screen): the
   * down field keeps its ring, its reason and the name inside the tile (a smaller ring, tighter gaps). Nothing else changes. */
  @property({ type: Boolean, reflect: true }) short = false;
  @property({ type: Boolean, reflect: true }) dark = false;
  @property({ type: Boolean, reflect: true }) noDemo = false;
  @property() stamp = '';
  /** Real picture: snapshot URL (poster) and/or a live stream through the relay. */
  @property() poster = '';
  /** The wall holds no stream for this tile (over the cap, or out of view): a refreshed snapshot with the hint that a tap opens live. */
  @property({ type: Boolean, reflect: true }) snapshotOnly = false;
  @property() cameraId = '';
  /** A live relay path the server named for a source that is not a catalogue camera (sw-live-player `livePath`). */
  @property() livePath = '';
  @property({ type: Boolean }) live = false;
  /** WALL-PERF-2640: the wall's tile - its live picture is not clipped round; corner caps keep the look (the note in the styles) */
  @property({ type: Boolean, reflect: true }) caps = false;
  /** WALL-PERF-2640: a wall tile - no resting / hover shadow around its playing picture (with or without `caps`) */
  @property({ type: Boolean, reflect: true }) flat = false;
  /** WALL-PERF-2640 review (H2): this stream alone is not decoded well on this device - the player's quality chip says so */
  @property({ type: Boolean }) decodeIssue = false;
  @property() profile: 'sub' | 'main' = 'sub';
  @property() transport: 'auto' | 'webrtc' | 'mse' = 'auto';
  /** Passed through to sw-live-player's `fit` (contain | cover | fill) - see there. */
  @property() fit: 'contain' | 'cover' | 'fill' = 'contain';
  /** CR-008 D7: the camera's stream encodings (a remote plan skips WebRTC for a stream the NVR says cannot play there). */
  @property({ attribute: false }) encoding: CameraEncoding | null = null;
  /** The profile is the installation's default, not the viewer's choice: the player may fall back to the other profile
   * when this one proves undecodable (sw-live-player `autoProfile`); VIDEO-SUB-FALLBACK-2402: also when its sub stream gives no media or
   * never connects (the main stream on the same transport), on both channels. VIDEO-2403 (owner round 21, Q1 = a): the kiosk and the display
   * wall set it too (they have no quality choice: automatic). */
  @property({ type: Boolean }) autoProfile = false;
  /** CAMWALL-SCALE-2590: a camera-wall / kiosk tile - the player's quick WebRTC -> MSE move on the remote channel too (sw-live-player). */
  @property({ type: Boolean }) fastFallback = false;
  /** WALL-FOLLOWUPS-2660: a wall tile - asks for a silent camera ever more rarely (sw-live-player `patient`) */
  @property({ type: Boolean }) patient = false;
  /** NN5-F1B: seconds between refreshes of a camera that has no live stream (a Frigate recorder in F1): the tile re-reads its `poster`
   * itself, never faster than 5 s, never while the tab is hidden or the tile is out of view, and says so ("תמונה מתעדכנת"). 0 = off. */
  @property({ type: Number }) stillRefresh = 0;
  /** HOME-V3-AUDITFIX-2437: the host draws its own state word (the home interface's camera tiles) - no still / snapshot label here */
  @property({ type: Boolean }) noLabel = false;
  /** PLAYER-HA2612-2590 (owner decision 2, 08.12): the "how the video arrives" badge - passed to the live player; on a refreshing still
   * the tile draws it itself ("תמונה מתרעננת", a thin bar that fills up to the next picture, the countdown in the `full` form) with the same
   * explanation panel. `full` on a camera's own screen, `short` on the wall, '' = the tile's own label as before.
   * CAMWALL-REDESIGN-2630 (owner decision 11): `issue` = the wall's default form - the short badge only when the picture is not plain live
   * video (a still camera's badge here, the live player's server route, fallback or still); no label on a tile beyond the live quota (the
   * wall's "עוד" says it). */
  @property({ reflect: true }) arrival: '' | 'full' | 'short' | 'issue' = '';
  /** CAMWALL-REDESIGN-2630 (owner decision 8): the wall's event tag (a fresh camera event) - drawn at the tile's top start corner, '' = none. */
  @property() mark = '';
  /** PLAYER-HA2612-2590: digital zoom of the still (a camera's own screen when the camera has stills only); the tile is then a picture,
   * not a button (no press scale, no hover lift) */
  @property({ type: Boolean, reflect: true }) zoomable = false;
  @query('sw-zoom-surface') private surface?: SwZoomSurface;
  @state() private stillBust = 0;
  /** PLAYER-HA2612-2590: seconds to the next still, and the still's explanation panel */
  @state() private stillLeft = 0;
  @state() private stillOpen = false;
  @state() private stillBlink = 0;
  /** the server marked the last still it sent as an old copy (X-Snapshot-Stale): no new frame could be had */
  @state() private stillStale = false;
  @state() private stillBlob = '';
  private stillAt = 0;
  private stillInView = true;
  private stillTimer = 0;
  private stillObs: IntersectionObserver | null = null;
  /** KIOSK-WALL-2641: the run of refreshes a request belongs to: one that is answered after its run ended (another camera in the tile,
   * the tile gone) changes nothing and keeps nothing */
  private stillRun = 0;

  // CAMWALL-REDESIGN-2630 step 4: a picture the server could not fetch because the recorder was busy (503 + Retry-After) is asked
  // again by the tile itself, with a growing wait, only while the tile is on screen (components/still-retry.ts)
  /** the picture a retry fetched, and the address it stands for */
  @state() private retryBlob = '';
  private retryFor = '';
  private retryTimer = 0;
  private retryAttempt = 0;
  /** the server refused this camera's picture for a real reason: not asked again until a picture loads */
  private retryDead = false;

  private stopRetry() {
    window.clearTimeout(this.retryTimer);
    this.retryTimer = 0;
    this.retryAttempt = 0;
    this.retryFor = '';
    if (this.retryBlob) URL.revokeObjectURL(this.retryBlob);
    this.retryBlob = '';
  }

  private get onScreen(): boolean {
    const r = this.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < window.innerHeight && r.left < window.innerWidth;
  }

  /** HOME-V3-AUDITFIX-2437 (audit item 6): a still that fails to load is hidden (the tile's dark ground shows), never the browser's
   * broken-image glyph; the next still that loads shows again. Step 4: and it may be asked again (a busy recorder). */
  private onPosterError = (e: Event) => {
    const img = e.target as HTMLImageElement;
    img.style.visibility = 'hidden';
    const url = img.getAttribute('src') ?? '';
    if (!url || /^(blob|data):/.test(url) || this.retryTimer || this.retryFor === url) return;
    this.scheduleRetry(url, null);
  };

  private onPosterLoad = (e: Event) => {
    (e.target as HTMLImageElement).style.visibility = '';
    this.retryDead = false;
  };

  private scheduleRetry(url: string, retryAfterS: number | null) {
    if (!stillRetryDue({ attempt: this.retryAttempt, hidden: document.hidden, onScreen: this.onScreen, dead: this.retryDead })) return;
    this.retryFor = url;
    this.retryTimer = window.setTimeout(() => void this.retryStill(url), stillRetryMs(this.retryAttempt, retryAfterS, this.cameraId || url));
  }

  private async retryStill(url: string) {
    this.retryTimer = 0;
    // the tile left the screen, the tab was hidden or the picture's address changed while waiting: the wall's next refresh asks again
    if (!this.isConnected || this.retryFor !== url || document.hidden || !this.onScreen) return;
    this.retryAttempt += 1;
    try {
      const r = await fetch(url, { credentials: 'same-origin' });
      if (!this.isConnected || this.retryFor !== url) return;
      if (r.ok) {
        const blob = await r.blob();
        if (!this.isConnected || this.retryFor !== url) return;
        if (this.retryBlob) URL.revokeObjectURL(this.retryBlob);
        this.retryBlob = URL.createObjectURL(blob);
        this.retryAttempt = 0;
        return;
      }
      const after = r.headers.get('Retry-After');
      if (isBusyAnswer(r.status, after)) this.scheduleRetry(url, retryAfterSeconds(after));
      else this.retryDead = true;
    } catch {
      // the network itself failed: not a busy recorder, the next refresh of the wall asks again
    }
  }

  protected willUpdate(changed: Map<string, unknown>) {
    if (changed.has('poster')) this.stopRetry();
    // KIOSK-WALL-2641: another camera in the same tile (a wall that turns its pages) starts over - it kept showing the refreshed picture
    // of the camera before it, under the new name, until its own refresh was due
    if (changed.has('stillRefresh') || (changed.has('cameraId') && this.stillRefresh > 0)) {
      this.stopStill();
      if (this.stillRefresh > 0) this.startStill();
    }
  }

  private startStill() {
    this.stillAt = Date.now();
    this.stillBust = this.stillAt;
    this.stillLeft = Math.round(stillIntervalMs(this.stillRefresh) / 1000);
    if (typeof IntersectionObserver !== 'undefined') {
      this.stillObs = new IntersectionObserver((es) => {
        this.stillInView = es.some((e) => e.isIntersecting);
        this.stillTick();
      });
      this.stillObs.observe(this);
    }
    this.stillTimer = window.setInterval(this.stillTick, 1000);
  }

  private stopStill() {
    this.stillRun += 1;
    this.dropStill();
    this.stillStale = false;
    window.clearInterval(this.stillTimer);
    this.stillTimer = 0;
    this.stillObs?.disconnect();
    this.stillObs = null;
  }

  private dropStill() {
    if (this.stillBlob) URL.revokeObjectURL(this.stillBlob);
    this.stillBlob = '';
  }

  private stillTick = () => {
    if (this.stillRefresh <= 0) return;
    const now = Date.now();
    if (this.arrival) this.stillLeft = Math.max(0, Math.ceil((this.stillAt + stillIntervalMs(this.stillRefresh) - now) / 1000));
    if (stillDue({ hidden: document.hidden, inView: this.stillInView, lastAt: this.stillAt, now, intervalMs: stillIntervalMs(this.stillRefresh) })) {
      this.stillAt = now;
      void this.refreshStill(now);
    }
  };

  /** One request per refresh: the picture is read with fetch (so the response header X-Snapshot-Stale is visible) and shown from a
   * blob URL; when the read fails the image falls back to loading the URL itself, as before. The first picture is the plain image. */
  private async refreshStill(bust: number) {
    const url = withBust(this.poster, bust);
    const run = this.stillRun;
    try {
      const r = await fetch(url, { credentials: 'same-origin' });
      if (!r.ok) throw new Error(String(r.status));
      const blob = await r.blob();
      if (run !== this.stillRun) return;
      this.dropStill();
      this.stillBlob = URL.createObjectURL(blob);
      this.stillStale = r.headers.get('X-Snapshot-Stale') === 'true';
      this.stillBlink += 1;
      if (this.arrival) this.stillLeft = Math.round(stillIntervalMs(this.stillRefresh) / 1000);
    } catch {
      if (run !== this.stillRun) return;
      this.dropStill();
      this.stillStale = false;
      this.stillBust = bust;
    }
  }

  // WALL-PERF-2640: nothing drawn over the live picture uses backdrop-filter. A blurred pill over a <video> makes the browser draw that
  // video into an off-screen picture and blur it again for every frame, in the GPU process - the same process that decodes. Measured
  // 12-13.12 on a 31-tile wall (704x576, 25 fps; docs/changes/WALL-PERF-2640.md). The pills keep their scrim (--sw-video-scrim), which is
  // readable on its own: the lite look never had the blur.
  static styles = css`
    :host {
      display: block;
      position: relative;
      aspect-ratio: 16 / 9;
      border-radius: var(--sw-r-md);
      overflow: hidden;
      background: var(--sw-surface-3);
      cursor: pointer;
      min-inline-size: 0;
      box-shadow: var(--sw-shadow-1);
      transition: box-shadow var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-fast) var(--sw-ease);
      isolation: isolate;
      outline: none;
      /* COLOR-LITERAL-A-2480: the stamp / meta ink shadow, written once (the same literal) */
      --ct-ink-shadow: 0 1px 2px color-mix(in srgb, var(--sw-video-shadow-ink) 60%, transparent);
    }
    /* R5-LIVE-297 (mobile-native, emil press): the lift follows a hovering pointer only (a tapped tile kept it on a phone), and a
       tile answers the pointer-down at once - it sinks a step, the shadow drops */
    @media (hover: hover) and (pointer: fine) {
      :host(:hover) {
        box-shadow: var(--sw-shadow-2);
        transform: translateY(var(--sw-hover-lift));
      }
    }
    /* WALL-PERF-2640: a rounded clip around a playing picture costs a drawing pass per picture (31 tiles: 13-15 of 25 pictures a
       second against 25, docs/changes/WALL-PERF-2640.md), and so does a soft shadow around it (15.9 against 24.2). A wall tile that
       plays (flat, set by live-wall; data-real='live' = it draws a player, not a still or the offline card) has no resting or hover
       shadow where a mouse is used (the many-tile walls). With caps it also keeps the rounded look without the clip: the host keeps
       its radius but does not clip, the picture is a plain rectangle, and four corner caps repaint what lies behind the tile
       (--sw-tile-backdrop, the app's canvas, placed by the window like the canvas itself) over the picture's corners; the radius is
       --ct-r where the container gives one (the wall's focus tile). Touch devices keep the clip: few tiles, and a window-placed
       background is not dependable there.
       Review 13.12: the selected / focus rings are drawn ABOVE the caps (::after, complete arcs - M1); such a tile does not move on
       hover or press, because any transform - translateY(0) too - makes a window-placed background a local one (M2); the hover cue is
       a hairline inside the tile instead of the lift and its shadow (L1). */
    .cap {
      display: none;
    }
    @media (hover: hover) and (pointer: fine) {
      :host([flat][data-real='live']:not([selected]):not(:focus-visible)) {
        box-shadow: none;
      }
      :host([caps][data-real='live']) {
        overflow: visible;
        box-shadow: none;
      }
      :host([caps][data-real='live']:hover),
      :host([caps][data-real='live']:active) {
        transform: none;
      }
      :host([caps][data-real='live'])::after {
        content: '';
        position: absolute;
        inset: 0;
        z-index: 4;
        border-radius: inherit;
        pointer-events: none;
      }
      :host([caps][data-real='live']:hover)::after {
        box-shadow: inset 0 0 0 1px var(--sw-border-strong);
      }
      /* re-review N14: the press answers without a transform - a heavier hairline while the button is down */
      :host([caps][data-real='live']:active)::after {
        box-shadow: inset 0 0 0 2px var(--sw-border-strong);
      }
      :host([caps][data-real='live']:focus-visible)::after {
        box-shadow: 0 0 0 var(--sw-focus-w) var(--sw-focus);
      }
      :host([caps][data-real='live'][selected])::after {
        box-shadow: 0 0 0 2px var(--sw-accent);
      }
      :host([caps][data-real='live']) .cap {
        display: block;
        position: absolute;
        z-index: 3;
        inline-size: var(--ct-r, var(--sw-r-md));
        block-size: var(--ct-r, var(--sw-r-md));
        pointer-events: none;
        background: var(--sw-tile-backdrop, var(--sw-bg));
        background-attachment: fixed;
      }
      .cap.tl {
        top: 0;
        left: 0;
        -webkit-mask: radial-gradient(circle at 100% 100%, transparent calc(var(--ct-r, var(--sw-r-md)) - 0.5px), black var(--ct-r, var(--sw-r-md)));
        mask: radial-gradient(circle at 100% 100%, transparent calc(var(--ct-r, var(--sw-r-md)) - 0.5px), black var(--ct-r, var(--sw-r-md)));
      }
      .cap.tr {
        top: 0;
        right: 0;
        -webkit-mask: radial-gradient(circle at 0 100%, transparent calc(var(--ct-r, var(--sw-r-md)) - 0.5px), black var(--ct-r, var(--sw-r-md)));
        mask: radial-gradient(circle at 0 100%, transparent calc(var(--ct-r, var(--sw-r-md)) - 0.5px), black var(--ct-r, var(--sw-r-md)));
      }
      .cap.bl {
        bottom: 0;
        left: 0;
        -webkit-mask: radial-gradient(circle at 100% 0, transparent calc(var(--ct-r, var(--sw-r-md)) - 0.5px), black var(--ct-r, var(--sw-r-md)));
        mask: radial-gradient(circle at 100% 0, transparent calc(var(--ct-r, var(--sw-r-md)) - 0.5px), black var(--ct-r, var(--sw-r-md)));
      }
      .cap.br {
        bottom: 0;
        right: 0;
        -webkit-mask: radial-gradient(circle at 0 0, transparent calc(var(--ct-r, var(--sw-r-md)) - 0.5px), black var(--ct-r, var(--sw-r-md)));
        mask: radial-gradient(circle at 0 0, transparent calc(var(--ct-r, var(--sw-r-md)) - 0.5px), black var(--ct-r, var(--sw-r-md)));
      }
    }
    /* the plain tile of a wall on a device short of decoding (live-wall sets lean): no rounding at all and no shadow - the caps and
       the clip are cheap, not free; the selected / focus rings stay (square) */
    :host([lean][data-real='live']) {
      border-radius: 0;
    }
    :host([lean][data-real='live']:not([selected]):not(:focus-visible)) {
      box-shadow: none;
    }
    :host([lean][data-real='live']) .cap {
      display: none;
    }
    :host {
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
      user-select: none;
      -webkit-user-select: none;
      -webkit-touch-callout: none;
    }
    :host(:active) {
      transform: scale(var(--sw-press-scale, 0.985));
      box-shadow: none;
      transition-duration: var(--sw-t-press);
    }
    :host(:focus-visible) {
      box-shadow: 0 0 0 var(--sw-focus-w) var(--sw-focus), var(--sw-shadow-2);
    }
    :host([selected]) {
      box-shadow: 0 0 0 2px var(--sw-accent), var(--sw-shadow-2);
    }
    /* an offline / forbidden / unknown tile is a quiet card with a dashed edge: the absence of a picture reads as a state, not a loading gap */
    :host([state='offline']),
    :host([state='forbidden']),
    :host([state='unknown']) {
      box-shadow: inset 0 0 0 1px var(--sw-border-strong);
    }
    /* R5-LIVE-297 (status as a filled field): a camera that is down is a filled offline field - the panel in the offline tint, a
       solid ring with the icon, the name 15 px bold over a "disconnected" line - not a white card with a dashed edge that read as
       a picture still loading; forbidden takes the danger tint */
    :host([state='offline']:not([dark])) .off,
    :host([state='unknown']:not([dark])) .off {
      background: color-mix(in srgb, var(--sw-offline) 40%, var(--sw-surface-3)); /* loop 1: 22 % read as an empty card in light */
    }
    :host([dark][state='offline']) .off,
    :host([dark][state='unknown']) .off {
      background: color-mix(in srgb, var(--sw-offline) 22%, var(--sw-video-bg));
    }
    :host([state='forbidden']:not([dark])) .off {
      background: color-mix(in srgb, var(--sw-danger) 12%, var(--sw-surface-3));
    }
    :host([state='offline']:not([dark])) .off .ring,
    :host([state='unknown']:not([dark])) .off .ring,
    :host([state='forbidden']:not([dark])) .off .ring {
      border: 0;
      background: var(--sw-surface);
      box-shadow: var(--sw-shadow-1);
    }
    :host([state='offline']) .off .ring sw-icon,
    :host([state='unknown']) .off .ring sw-icon {
      color: var(--sw-offline-text);
    }
    :host(:not([compact])) .off .label {
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-bold);
    }
    :host(:not([compact])) .off {
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-medium);
    }
    :host([state='offline']) .off sw-icon,
    :host([state='unknown']) .off sw-icon {
      color: var(--sw-offline);
    }
    :host([state='forbidden']) .off sw-icon {
      color: var(--sw-forbidden);
    }
    sw-scene,
    sw-live-player,
    img.poster {
      color: transparent; /* HOME-V3-AUDITFIX-2437: no alt text / broken-image glyph while a still fails (hidden by onPosterError too) */
      position: absolute;
      inset: 0;
      inline-size: 100%;
      block-size: 100%;
      object-fit: cover;
    }
    .shade {
      position: absolute;
      inset: 0;
      background: linear-gradient(180deg, rgba(0, 0, 0, 0.12) 0%, rgba(0, 0, 0, 0) 30%, rgba(0, 0, 0, 0) 55%, rgba(0, 0, 0, 0.45) 100%);
      pointer-events: none;
    }
    .off {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      background: var(--sw-surface-3);
      text-align: center;
      padding: 8px;
    }
    .off .ring {
      inline-size: 44px;
      block-size: 44px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      border: 1px dashed var(--sw-border-strong);
      background: var(--sw-surface-2);
    }
    :host([compact]) .off .ring {
      inline-size: 34px;
      block-size: 34px;
    }
    :host([dark]) .off .ring {
      border-color: var(--sw-video-line);
      background: var(--sw-video-hover);
    }
    :host([dark]) .off {
      background: var(--sw-video-bg);
      color: var(--sw-on-video-2);
    }
    .off sw-icon {
      color: var(--sw-text-3);
    }
    .demo {
      position: absolute;
      inset-inline-end: 8px;
      inset-block-start: 8px;
      font-size: var(--sw-fs-2xs);
      letter-spacing: 0.04em;
      background: var(--sw-video-scrim);
      color: var(--sw-on-video);
      border-radius: var(--sw-r-2xs);
      padding: 1px 6px;
    }
    .pill {
      position: absolute;
      inset-inline-start: 8px;
      inset-block-start: 8px;
    }
    /* CAMWALL-REDESIGN-2630 (owner decision 8): a fresh camera event - an orange ring inside the tile's edge and a small tag at its top start */
    .evring {
      position: absolute;
      inset: 0;
      z-index: 2;
      border: calc(var(--sw-s-1) / 2) solid var(--sw-warning);
      border-radius: inherit;
      pointer-events: none;
    }
    .mark {
      position: absolute;
      z-index: 2;
      inset-inline-start: var(--sw-s-2);
      inset-block-start: var(--sw-s-2);
      max-inline-size: calc(100% - var(--sw-s-4));
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      padding: calc(var(--sw-s-1) / 2) var(--sw-s-2);
      border-radius: var(--sw-r-pill);
      background: var(--sw-warning);
      color: var(--sw-text-inverse);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
      font-variant-numeric: tabular-nums;
      pointer-events: none;
    }
    :host([short]) .mark {
      inset-inline-start: var(--sw-s-1);
      inset-block-start: var(--sw-s-1);
      padding-block: 0;
    }
    .label {
      position: absolute;
      inset-inline-start: 10px;
      inset-block-end: 8px;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: var(--sw-on-video);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      text-shadow: 0 1px 2px var(--sw-video-scrim);
      max-inline-size: calc(100% - 20px);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    /* R5-LIVE-297: the camera's name is the tile's title - 14 px bold on the picture */
    /* loop 2: on a phone's two-column wall a 14 px name ran into the floor line - the step up is for tablet and desktop widths */
    @media (min-width: 768px) {
      :host(:not([compact])) .label {
        font-size: var(--sw-fs-md);
        font-weight: var(--sw-fw-bold);
      }
    }
    :host([compact]) .label {
      font-size: var(--sw-fs-xs);
      inset-inline-start: 8px;
      inset-block-end: 6px;
    }
    .label .dot {
      inline-size: 7px;
      block-size: 7px;
      border-radius: 50%;
      background: var(--sw-live);
      box-shadow: 0 0 0 1.5px var(--sw-on-video-2);
      flex-shrink: 0;
    }
    /* the live dot breathes while the picture is live (the same rhythm as sw-badge); still under reduced motion */
    :host([state='live']) .label .dot {
      animation: breathe 2.4s ease-in-out infinite;
    }
    @keyframes breathe {
      0%,
      100% {
        opacity: 1;
      }
      50% {
        opacity: 0.45;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      :host([state='live']) .label .dot {
        animation: none;
      }
      :host(:hover) {
        transform: none;
      }
    }
    :host([state='stale']) .label .dot {
      background: var(--sw-stale);
      animation: none;
    }
    :host([state='recorded']) .label .dot,
    :host([state='historic']) .label .dot {
      background: var(--sw-accent);
    }
    .off .label {
      position: static;
      color: var(--sw-text);
      text-shadow: none;
      font-weight: var(--sw-fw-semibold);
    }
    :host([dark]) .off .label {
      color: var(--sw-on-video);
    }
    .off .label .dot {
      background: var(--sw-offline);
      box-shadow: none;
    }
    :host([state='forbidden']) .off .label .dot {
      background: var(--sw-danger);
    }
    /* R5-LIVE-297 Fable pass (the Opus offline tile was a flat grey field with a 44 px dashed ring: it still read as a picture that had
       not loaded): the down tile is a filled offline FIELD with a 60 px solid ring that floats (surface, the second shadow), the name
       18 px / 800 in the heading ink, the reason 14 px semibold; dark tiles tint deeper (34 %) so the field reads on the video ink */
    :host(:not([compact])) .off {
      gap: 10px;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
    }
    :host(:not([compact])) .off .ring {
      inline-size: 60px;
      block-size: 60px;
      border: 0;
      background: var(--sw-surface);
      box-shadow: var(--sw-shadow-2);
    }
    :host(:not([compact])) .off .ring sw-icon {
      inline-size: 26px;
      block-size: 26px;
    }
    :host(:not([compact])) .off .label {
      font-size: var(--sw-fs-xl);
      font-weight: 800;
      letter-spacing: -0.01em;
      color: var(--sw-heading);
    }
    :host([dark]:not([compact])) .off .label {
      color: var(--sw-on-video);
    }
    :host([dark][state='offline']) .off,
    :host([dark][state='unknown']) .off {
      background: color-mix(in srgb, var(--sw-offline) 34%, var(--sw-video-bg));
    }
    :host([dark]:not([compact])) .off .ring {
      background: color-mix(in srgb, var(--sw-on-video) 14%, var(--sw-video-bg));
      box-shadow: var(--sw-shadow-2);
    }
    .off .label .dot {
      inline-size: 9px;
      block-size: 9px;
    }
    /* R5 fix (phone): the 60 px ring in a ~100 px tall two-column tile was flex-shrunk into an oval; the ring never shrinks, and on a
       phone the down tile keeps the earlier 44 px ring and smaller type (the filled field and the solid ring stay) */
    .off .ring {
      flex: none;
    }
    @media (max-width: 767px) {
      :host(:not([compact])) .off {
        gap: 6px;
        font-size: var(--sw-fs-xs);
      }
      :host(:not([compact])) .off .ring {
        inline-size: 44px;
        block-size: 44px;
      }
      :host(:not([compact])) .off .ring sw-icon {
        inline-size: 20px;
        block-size: 20px;
      }
      :host(:not([compact])) .off .label {
        font-size: var(--sw-fs-base);
      }
    }
    /* R5 fix: the name and the floor line share one footer row with a real gap - the larger R5 type made two absolutely placed
       labels overlap on a phone; the floor line gives way first (ellipsis), the name keeps its room */
    .foot {
      position: absolute;
      inset-inline: 10px;
      inset-block-end: 8px;
      display: flex;
      align-items: center;
      gap: 8px;
      min-inline-size: 0;
    }
    :host([compact]) .foot {
      inset-inline: 8px;
      inset-block-end: 6px;
    }
    /* SKIN-QA-FOLLOWUP-2404: the player draws its "moved to main" chip at the bottom-end corner of a narrow tile (sw-live-player
       data-subchip): the name's row stops short of it, so a long name ends in its ellipsis before the chip instead of under it */
    sw-live-player[data-subchip] ~ .foot {
      padding-inline-end: 22px;
      pointer-events: none; /* the row's box spans the chip's corner: a press there reaches the chip (the row holds no control) */
    }
    .foot .label {
      position: static;
      flex: 0 1 auto;
      min-inline-size: 0;
      max-inline-size: none;
    }
    .foot .meta,
    .foot .stamp {
      position: static;
      flex: 0 100 auto;
      min-inline-size: 0;
      margin-inline-start: auto;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .stamp {
      position: absolute;
      inset-inline-end: 10px;
      inset-block-end: 8px;
      font-family: var(--sw-font-mono);
      font-size: var(--sw-fs-2xs);
      color: var(--sw-on-video);
      text-shadow: var(--ct-ink-shadow);
      direction: ltr;
    }
    :host([compact]) .stamp {
      display: none;
    }
    .meta {
      position: absolute;
      inset-inline-end: 10px;
      inset-block-end: 8px;
      font-size: var(--sw-fs-xs);
      color: var(--sw-on-video-2);
      text-shadow: var(--ct-ink-shadow);
    }
    /* PLAYER-HA2612-2590: the refreshing still's badge (the same look as the live player's arrival badge), its bar and its soft flash */
    :host([zoomable]) {
      cursor: default;
    }
    :host([zoomable]:active),
    :host([zoomable]:hover) {
      transform: none;
    }
    sw-zoom-surface img.poster {
      position: absolute;
      inset: 0;
    }
    :host([arrival='short']),
    :host([arrival='issue']),
    :host([arrival='full']) {
      container: swct / inline-size;
    }
    .abadge {
      position: absolute;
      inset-inline-end: var(--sw-s-2);
      inset-block-start: var(--sw-s-2);
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-1h);
      min-block-size: calc(var(--sw-s-1) * 6.5);
      box-sizing: border-box;
      padding: calc(var(--sw-s-1) * 0.75) var(--sw-s-2);
      padding-inline-start: calc(var(--sw-s-1) * 2.5);
      border: 0;
      border-radius: var(--sw-r-pill);
      background: var(--sw-video-scrim);
      color: var(--sw-on-video);
      font: inherit;
      font-size: var(--sw-fs-xs);
      font-weight: 600;
      line-height: 1.2;
      white-space: nowrap;
      cursor: pointer;
      /* over a still, never over the playing picture (WALL-PERF-2640 review L7: the blur stays) */
      -webkit-backdrop-filter: var(--sw-perf-blur, blur(var(--sw-s-1h)));
      backdrop-filter: var(--sw-perf-blur, blur(var(--sw-s-1h)));
      touch-action: manipulation;
      transition: background-color 160ms ease, transform 120ms var(--sw-ease-out, ease);
    }
    .abadge::after {
      content: '';
      position: absolute;
      inset: calc(var(--sw-s-1) * -2.25);
    }
    :host([arrival='short']) .abadge,
    :host([arrival='issue']) .abadge {
      min-block-size: calc(var(--sw-s-1) * 5.5);
      padding: calc(var(--sw-s-1) * 0.5) var(--sw-s-1h);
      padding-inline-start: var(--sw-s-2);
      font-size: var(--sw-fs-2xs);
    }
    .abadge[aria-expanded='true'] {
      background: var(--sw-video-scrim-strong);
    }
    @media (hover: hover) and (pointer: fine) {
      .abadge:hover {
        background: var(--sw-video-scrim-strong);
      }
    }
    .abadge:active {
      transform: scale(0.97);
    }
    .abadge:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-on-video);
      outline-offset: var(--sw-focus-offset);
    }
    .abadge .dot {
      inline-size: calc(var(--sw-s-1) * 1.75);
      block-size: calc(var(--sw-s-1) * 1.75);
      border-radius: 50%;
      background: var(--sw-on-video-2);
      flex: none;
    }
    .abadge .num {
      font-variant-numeric: tabular-nums;
    }
    .abadge sw-icon {
      opacity: 0.85;
    }
    @container swct (max-width: 15rem) {
      .abadge .w {
        display: none;
      }
      .abadge {
        gap: var(--sw-s-1);
        padding-inline: calc(var(--sw-s-1) * 1.75);
      }
    }
    .stillbar {
      position: absolute;
      inset-inline: 0;
      inset-block-end: 0;
      block-size: calc(var(--sw-s-1) * 0.75);
      background: color-mix(in srgb, var(--sw-on-video) 16%, transparent);
      direction: ltr;
      pointer-events: none;
      z-index: 1;
    }
    .stillbar i {
      display: block;
      block-size: 100%;
      background: var(--sw-on-video);
      opacity: 0.8;
      transform-origin: 0 50%;
      transition: transform 1s linear;
    }
    /* a new picture flashes in softly (two names: the animation restarts on every refresh) */
    img.poster.blink {
      animation: stillblink 420ms ease-out;
    }
    img.poster.blink2 {
      animation: stillblink2 420ms ease-out;
    }
    @keyframes stillblink {
      from {
        opacity: 0.55;
      }
      to {
        opacity: 1;
      }
    }
    @keyframes stillblink2 {
      from {
        opacity: 0.55;
      }
      to {
        opacity: 1;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .abadge,
      .stillbar i {
        transition: none;
      }
      .abadge:active {
        transform: none;
      }
      img.poster.blink,
      img.poster.blink2 {
        animation: none;
      }
    }
    /* CAMWALL-FILL-2620: the down field of a short compact tile (the short property) - 24 px ring, 2 px gaps: ring, reason and name fit 70 px */
    :host([short][compact]) .off {
      gap: calc(var(--sw-s-1) / 2);
      padding: var(--sw-s-1);
    }
    :host([short][compact]) .off .ring {
      inline-size: var(--sw-s-6);
      block-size: var(--sw-s-6);
    }
  `;

  private offMessage() {
    return this.state === 'forbidden' ? tr('אין הרשאת צפייה') : this.state === 'offline' ? tr('המצלמה מנותקת') : tr('מצב לא ידוע');
  }

  connectedCallback() {
    super.connectedCallback();
    document.addEventListener('visibilitychange', this.stillTick);
    // a tile is a control (it opens the camera): reachable from the keyboard, Enter / Space press it like a click
    if (!this.hasAttribute('tabindex')) this.tabIndex = 0;
    if (!this.hasAttribute('role')) this.setAttribute('role', 'button');
    this.addEventListener('keydown', this.onKey);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    document.removeEventListener('visibilitychange', this.stillTick);
    this.removeEventListener('keydown', this.onKey);
    this.stopStill();
    this.stopRetry();
  }

  private onKey = (e: KeyboardEvent) => {
    if (e.target !== this || e.defaultPrevented) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      this.click();
    }
  };

  protected updated(changed: Map<string, unknown>) {
    if (changed.has('name')) this.setAttribute('aria-label', this.name || tr('מצלמה'));
    // WALL-PERF-2640 review (M3): the styles of a tile that PLAYS (caps, flat, lean) follow what is drawn, not what was asked for -
    // an offline / unknown camera in the live set draws its card, a tile without a source its still
    const plays = this.live && !!(this.cameraId || this.livePath) && this.state !== 'offline' && this.state !== 'forbidden' && this.state !== 'unknown';
    if (plays) this.setAttribute('data-real', 'live');
    else this.removeAttribute('data-real');
    // the on-demand parts (player-lazy.ts): the zoom of a zoomable still, the explanation once the still's badge is drawn
    if (this.zoomable) void loadZoomSurface();
    arrivalPopFor(this.renderRoot);
  }

  /** PLAYER-HA2612-2590: a press on the still's badge opens its explanation; it never opens the camera (the tile's own click). */
  private onStillBadge = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
    void loadArrivalPop();
    this.stillOpen = !this.stillOpen;
  };

  private keepKeys = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') e.stopPropagation();
  };

  private renderStillBadge() {
    const short = this.arrival === 'short' || this.arrival === 'issue';
    const period = Math.round(stillIntervalMs(this.stillRefresh) / 1000);
    const words = this.stillStale ? he.frigate.live.stillStale : arrivalLabel('still', 'sub', short ? 'short' : 'full');
    const facts = arrivalFacts('still', { profile: 'sub', stillSeconds: period });
    const anchor = this.renderRoot?.querySelector?.('.abadge') as HTMLElement | null;
    const fill = Math.min(1, Math.max(0, 1 - this.stillLeft / Math.max(1, period)));
    return html`<button
        type="button"
        class="abadge"
        data-snapshot-label
        data-arrival="still"
        data-still=${this.stillStale ? 'stale' : 'refreshing'}
        aria-haspopup="dialog"
        aria-expanded=${this.stillOpen ? 'true' : 'false'}
        aria-label=${`${tr('איך הווידאו מגיע')}: ${words}`}
        @click=${this.onStillBadge}
        @keydown=${this.keepKeys}
        @pointerdown=${(e: Event) => e.stopPropagation()}
      ><span class="dot"></span><span class="w" data-arrival-words>${words}</span>${short ? nothing : html`<span class="w num" data-arrival-countdown>· ${stillCountdown(this.stillLeft)}</span>`}<sw-icon name="info" size=${13} aria-hidden="true"></sw-icon></button
      ><div class="stillbar" data-still-bar aria-hidden="true"><i style="transform:scaleX(${fill})"></i></div>
      <sw-player-pop
        .open=${this.stillOpen}
        .anchor=${anchor}
        heading=${tr('איך הווידאו מגיע')}
        data-arrival-pop
        @pop-close=${() => (this.stillOpen = false)}
        @click=${(e: Event) => e.stopPropagation()}
        @pointerdown=${(e: Event) => e.stopPropagation()}
        @keydown=${this.keepKeys}
        >${this.stillOpen
          ? html`<sw-arrival-panel
              .facts=${facts}
              @arrival-action=${(e: Event) => {
                e.stopPropagation();
                this.stillOpen = false;
                this.stillAt = Date.now();
                void this.refreshStill(this.stillAt);
              }}
            ></sw-arrival-panel>`
          : nothing}</sw-player-pop
      >`;
  }

  /** The tile's picture: the plain image, or (zoomable) the image inside the digital zoom with its copy as the mini-map. */
  private renderPoster() {
    const asked = this.stillRefresh > 0 ? this.stillBlob || withBust(this.poster, this.stillBust) : this.poster;
    // a picture a retry fetched stands in for the address that failed (until the next address)
    const src = this.retryBlob && this.retryFor === asked ? this.retryBlob : asked;
    // KIOSK-WALL-2641: an <img> goes on drawing the picture it has until the next one is here: another camera gets another <img>
    const img = html`${keyed(this.cameraId, html`<img class="poster ${this.arrival && this.stillRefresh > 0 && this.stillBlink ? (this.stillBlink % 2 ? 'blink' : 'blink2') : ''}" src=${src} alt="" loading="lazy" @error=${this.onPosterError} @load=${this.onPosterLoad} />`)}`;
    if (!this.zoomable) return img;
    return html`<sw-zoom-surface label=${this.name}>${img}<img slot="map" src=${src} alt="" /></sw-zoom-surface>`;
  }

  /** PLAYER-HA2612-2590: the camera screen's zoom group (a zoomable still). */
  zoomBy(factor: number) {
    zoomReady(this.surface)?.zoomBy(factor);
  }

  zoomReset() {
    zoomReady(this.surface)?.reset();
  }

  /** CAMWALL-REDESIGN-2630 (owner decision 8): a fresh event - the orange ring and a small tag with its kind and time */
  private renderMark() {
    return this.mark ? html`<span class="evring" aria-hidden="true"></span><span class="mark" data-tile-mark>${this.mark}</span>` : nothing;
  }

  /** WALL-PERF-2640 (MSE group): the transport this tile's player plays over right now ('' while it does not play), whether an MSE
   * tile could play over WebRTC instead, and the request to do so (sw-live-player `canMoveToWebrtc` / `moveToWebrtc`). */
  private get player(): (HTMLElement & { transport: string; status: string; decodeSeen: TurnSeen | null; failing: boolean; canMoveToWebrtc: boolean; moveToWebrtc(): boolean }) | null {
    return this.renderRoot?.querySelector?.('sw-live-player') ?? null;
  }
  get playingTransport(): string {
    const p = this.player;
    return p && p.status === 'playing' ? p.transport : '';
  }
  get canMoveToWebrtc(): boolean {
    return this.player?.canMoveToWebrtc ?? false;
  }
  moveToWebrtc(): boolean {
    return this.player?.moveToWebrtc() ?? false;
  }
  /** KIOSK-WALL-2641: what this tile's player has seen so far of its connection (sw-live-player `decodeSeen`); null = nothing plays */
  get decodeSeen(): TurnSeen | null {
    return this.player?.decodeSeen ?? null;
  }
  /** KIOSK-WALL-2641: this tile's stream failed and does not play (sw-live-player `failing`) */
  get failing(): boolean {
    return this.player?.failing ?? false;
  }

  render() {
    const off = this.state === 'offline' || this.state === 'forbidden' || this.state === 'unknown';
    if (off) {
      return html`<div class="off">
        <span class="ring" aria-hidden="true"><sw-icon name=${this.state === 'forbidden' ? 'lock' : 'offline'} size=${this.compact ? 16 : 20}></sw-icon></span>
        <span>${this.offMessage()}</span>
        ${this.name ? html`<span class="label"><span class="dot"></span>${this.name}</span>` : nothing}
      </div>${this.renderMark()}`; // CAMWALL-REDESIGN-2630: an offline camera's fresh event (its going offline too) is marked as well
    }
    const real = this.live && (this.cameraId || this.livePath) ? 'live' : this.poster ? 'poster' : 'scene';
    // CR-008 D7: on the remote channel the tile keeps its own profile (the wall's) but plays it by the remote policy
    const plan = real === 'live' ? playerPlan(this.profile, this.encoding, this.transport, undefined, this.autoProfile) : { plan: '', preferred: '' as const, gop: '' };
    return html`
      ${real === 'live'
        ? html`<sw-live-player .cameraId=${this.cameraId} .livePath=${this.livePath} .profile=${this.profile} .mode=${this.transport} .plan=${plan.plan} .preferred=${plan.preferred} .gop=${plan.gop || encodeGop(this.encoding)} .encoding=${this.encoding} .autoProfile=${this.autoProfile} .fastFallback=${this.fastFallback} .patient=${this.patient} .cameraName=${this.name} .poster=${this.poster} .fit=${this.fit} .decodeIssue=${this.decodeIssue} arrival=${this.arrival} compact></sw-live-player>`
        : real === 'poster'
          ? this.renderPoster()
          : html`<sw-scene kind=${this.scene}></sw-scene>`}
      <div class="shade"></div>
      ${real === 'poster' && !this.noLabel && this.arrival && this.stillRefresh > 0 ? this.renderStillBadge() : real === 'scene' && !this.noDemo ? html`<span class="demo">${tr('דמו')}</span>` : real === 'poster' && !this.noLabel && this.arrival !== 'issue' ? html`<span class="demo" data-snapshot-label data-still=${this.stillRefresh > 0 ? (this.stillStale ? 'stale' : 'refreshing') : nothing}>${this.stillRefresh > 0 && this.stillStale ? he.frigate.live.stillStale : this.stillRefresh > 0 ? (this.compact ? he.frigate.live.stillLabel : `${he.frigate.live.stillLabelEvery} ${Math.round(stillIntervalMs(this.stillRefresh) / 1000)} ${he.frigate.live.seconds}`) : this.snapshotOnly ? tr('תמונה · לחץ לצפייה חיה') : tr('צילום')}</span>` : nothing}
      ${this.state === 'stale' || this.state === 'recorded' || this.state === 'historic' ? html`<sw-badge class="pill" onImage kind=${this.state}></sw-badge>` : nothing}
      ${this.renderMark()}
      ${this.caps && real === 'live' ? html`<i class="cap tl" data-tile-cap aria-hidden="true"></i><i class="cap tr" aria-hidden="true"></i><i class="cap bl" aria-hidden="true"></i><i class="cap br" aria-hidden="true"></i>` : nothing}
      <div class="foot">
        ${this.name ? html`<span class="label"><span class="dot"></span>${this.name}</span>` : nothing}
        ${this.stamp ? html`<span class="stamp">${this.stamp}</span>` : this.meta && !this.compact ? html`<span class="meta">${this.meta}</span>` : nothing}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'sw-camera-tile': SwCameraTile;
  }
}

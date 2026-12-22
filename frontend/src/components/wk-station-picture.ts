import { LitElement, html, css, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import './sw-camera-tile';
import './sw-icon';
import { effectiveTransport, productSettings } from '../api/prefs';
import { liveCapOf, wallProfileOf } from '../api/camera-card';
import type { ProductSettings } from '../api/media';
import { fill, smt } from '../i18n/wiskey-station-media';
import { PICTURE_EVENT, stationBudget, stationMediaFor, videoOf, type PictureMode, type StationVideo } from '../wiskey/station-picture';

let seq = 0;

/**
 * STATION-LIVE-TOGGLE-2770: the camera layer of one station card on the entry screens (wiskey-stations' card, wiskey-overview's door
 * card), drawn over the card's own still. It adds three things and nothing else:
 *  - the live picture (`on`): the product's camera tile on the station's relay path (the read of `GET access-control/stations/{id}/media`,
 *    shared by the cards: wiskey/station-picture.ts `stationMediaFor`), only while the card is on screen in a visible tab and holds a
 *    slot of the entry screens' live budget (`stationBudget`, capped like the camera cards: `liveCapOf`). Out of view or a hidden tab:
 *    let go after the budget's grace, the still underneath shows again. The still is the tile's poster until the first frame.
 *  - the card's own button (`button`): picture <-> live video for this station only (`picture-toggle`); it reads the station's own mode.
 *  - the small tag: "חי" while it plays, "מתחבר" before, "וידאו לא זמין" over the still after a stream that failed (`mark`).
 * A stream that fails raises `picture-failed` (the screen shows the still with the mark and asks again after LIVE_RETRY_MS); the relay's
 * remote cap gives the slot back (the camera cards' rule). The layer never takes a pointer except on its button, so a press anywhere else
 * still opens the station as before. Video geometry is not mirrored by RTL (AGENTS.md): the tile sets its own direction.
 */
@customElement('wk-station-picture')
export class WkStationPicture extends LitElement {
  @property() stationId = '';
  @property() stationName = '';
  /** The still's address (the tile's poster until the first frame). */
  @property() poster = '';
  /** The card wants live video now (wiskey/station-picture.ts `cardLive(...).show === 'live'`). */
  @property({ type: Boolean }) on = false;
  /** The card's own button is offered. */
  @property({ type: Boolean }) button = false;
  /** The station's own mode (the button switches to the other one). */
  @property() mode: PictureMode = 'still';
  /** `failed`: the stream failed - the still shows with a small mark. */
  @property() mark: '' | 'failed' = '';
  /** Which top corner the tag takes (the corner of the card's own still tag). */
  @property({ reflect: true }) corner: 'start' | 'end' = 'start';

  @state() private granted = false;
  @state() private playing = false;
  @state() private settings: ProductSettings | null = null;
  private budgetId = `sp-${++seq}`;
  private io: IntersectionObserver | undefined;
  private inView = false;

  static styles = css`
    /* no stacking context of its own: the picture lies with the card's still (under the card's name and its cover button, which
       let it show through), the key rises over the card's cover button so a press on it is its own */
    :host {
      position: absolute;
      inset: 0;
      display: block;
      pointer-events: none;
    }
    sw-camera-tile {
      position: absolute;
      z-index: 1;
      inset: 0;
      inline-size: 100%;
      block-size: 100%;
      aspect-ratio: auto;
      border-radius: 0;
      box-shadow: none;
      pointer-events: none;
      /* the card's own still stays in view until the first frame (the tag says "מתחבר"), then the live picture fades in over it */
      opacity: 0;
      transition: opacity var(--sw-t-med, 240ms) var(--sw-ease-out);
    }
    :host([data-picture='playing']) sw-camera-tile {
      opacity: 1;
    }
    .tag {
      position: absolute;
      z-index: 2;
      inset-block-start: 10px;
      inset-inline-start: 10px;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 2px 7px;
      border-radius: var(--sw-r-2xs);
      background: var(--sw-video-scrim);
      color: var(--sw-on-video);
      font-size: var(--sw-fs-2xs);
      font-weight: var(--sw-fw-semibold);
      line-height: 1.5;
      white-space: nowrap;
    }
    :host([corner='end']) .tag {
      inset-inline-start: auto;
      inset-inline-end: var(--sw-s-2);
      inset-block-start: var(--sw-s-2);
    }
    .tag .dot {
      inline-size: var(--sw-s-1h);
      block-size: var(--sw-s-1h);
      border-radius: 50%;
      background: var(--sw-on-video-2);
    }
    .tag[data-picture-tag='live'] .dot {
      background: var(--sw-danger);
      animation: sp-pulse 1.6s ease-in-out infinite;
    }
    .tag[data-picture-tag='failed'] {
      background: var(--sw-video-scrim-strong);
    }
    .tag sw-icon {
      color: var(--sw-warning);
    }
    @keyframes sp-pulse {
      50% {
        opacity: 0.35;
      }
    }
    /* the card's own key: a round glass key in the bottom end corner of the picture, 32 px (44 px under a finger) */
    .key {
      position: absolute;
      z-index: 3;
      inset-block-end: var(--sw-s-2);
      inset-inline-end: var(--sw-s-2);
      display: grid;
      place-items: center;
      inline-size: var(--sw-s-8);
      block-size: var(--sw-s-8);
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: var(--sw-video-scrim-strong);
      color: var(--sw-on-video);
      cursor: pointer;
      pointer-events: auto;
      touch-action: manipulation;
      -webkit-tap-highlight-color: transparent;
      transition: background var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-press) var(--sw-ease-out);
    }
    .key::after {
      content: '';
      position: absolute;
      inset: calc(-1 * var(--sw-s-1h));
    }
    .key[aria-pressed='true'] {
      background: var(--sw-accent);
      color: var(--sw-text-inverse);
    }
    @media (hover: hover) and (pointer: fine) {
      .key:hover {
        background: var(--sw-video-scrim);
        box-shadow: inset 0 0 0 1px var(--sw-on-video-2);
      }
      .key[aria-pressed='true']:hover {
        background: var(--sw-accent);
      }
    }
    .key:active {
      transform: scale(var(--sw-press-scale, 0.96));
    }
    .key:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    @media (pointer: coarse) {
      .key {
        inline-size: calc(var(--sw-s-8) + var(--sw-s-1));
        block-size: calc(var(--sw-s-8) + var(--sw-s-1));
      }
      .key::after {
        inset: calc(-1 * var(--sw-s-1));
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .tag[data-picture-tag='live'] .dot {
        animation: none;
      }
      .key,
      sw-camera-tile {
        transition: none;
      }
      .key:active {
        transform: none;
      }
    }
  `;

  connectedCallback(): void {
    super.connectedCallback();
    stationBudget.register(this.budgetId, this.onSlot);
    document.addEventListener('visibilitychange', this.report);
    window.addEventListener(PICTURE_EVENT, this.onPicture);
    void productSettings()
      .then((s) => {
        this.settings = s;
        stationBudget.setCap(liveCapOf(s));
      })
      .catch(() => undefined);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    document.removeEventListener('visibilitychange', this.report);
    window.removeEventListener(PICTURE_EVENT, this.onPicture);
    this.io?.disconnect();
    this.io = undefined;
    stationBudget.unregister(this.budgetId);
  }

  protected firstUpdated(): void {
    if (typeof IntersectionObserver === 'undefined') {
      this.inView = true;
      this.report();
      return;
    }
    this.io = new IntersectionObserver((entries) => {
      for (const e of entries) this.inView = e.isIntersecting;
      this.report();
    });
    this.io.observe(this);
  }

  /** What the layer does now, for the screens' checks (`data-picture`): still | waiting (no slot yet / out of view) | connecting | playing | failed. */
  private phase = 'still';

  protected updated(changed: PropertyValues<this>): void {
    if (this.dataset.picture !== this.phase) this.dataset.picture = this.phase;
    if (changed.has('on') || changed.has('stationId')) {
      if (!this.on) this.playing = false;
      this.report();
    }
  }

  private onSlot = (live: boolean): void => {
    this.granted = live;
    if (!live) this.playing = false;
  };

  private onPicture = (): void => this.requestUpdate();

  /** On screen, in a visible tab, and live wanted: ask for a slot (let go after the budget's grace otherwise). */
  private report = (): void => {
    if (!this.isConnected) return;
    stationBudget.setVisible(this.budgetId, this.on && this.inView && !document.hidden);
  };

  /** The station's video for this card (undefined = read now, null = none). */
  private video(): StationVideo | null | undefined {
    if (!this.on || !this.stationId) return undefined;
    const m = stationMediaFor(this.stationId);
    return m === undefined ? undefined : videoOf(m, wallProfileOf(this.settings), effectiveTransport(this.settings));
  }

  private onStatus = (e: Event): void => {
    e.stopPropagation();
    const d = (e as CustomEvent<{ status?: string; code?: string | number }>).detail;
    if (d?.code === 'remote_live_cap') {
      stationBudget.refuse(this.budgetId);
      return;
    }
    if (d?.status === 'playing') this.playing = true;
    else if (d?.status === 'error') {
      this.playing = false;
      this.dispatchEvent(new CustomEvent('picture-failed', { detail: { stationId: this.stationId }, bubbles: true, composed: true }));
    }
  };

  private toggle = (e: Event): void => {
    e.preventDefault();
    e.stopPropagation();
    this.dispatchEvent(new CustomEvent('picture-toggle', { detail: { stationId: this.stationId, mode: this.mode === 'live' ? 'still' : 'live' }, bubbles: true, composed: true }));
  };

  render() {
    const t = smt().picture;
    const v = this.video();
    const play = this.on && this.granted && !!v;
    this.phase = play ? (this.playing ? 'playing' : 'connecting') : this.mark ? 'failed' : this.on ? 'waiting' : 'still';
    const live = this.mode === 'live';
    const action = fill(live ? t.showStill : t.showLive, { name: this.stationName });
    return html`${play
        ? html`<sw-camera-tile
            data-picture-live
            tabindex="-1"
            role="presentation"
            aria-hidden="true"
            dark
            noDemo
            noLabel
            fit="cover"
            state="live"
            live
            .livePath=${v!.path}
            profile=${v!.profile}
            transport=${v!.mode}
            poster=${this.poster}
            @player-status=${this.onStatus}
          ></sw-camera-tile>`
        : nothing}
      ${this.on
        ? html`<span class="tag" data-picture-tag=${play && this.playing ? 'live' : 'connecting'} role="status"><span class="dot" aria-hidden="true"></span>${play && this.playing ? t.liveTag : t.connecting}</span>`
        : this.mark === 'failed'
          ? html`<span class="tag" data-picture-tag="failed" role="status"><sw-icon name="warning" size=${12}></sw-icon>${t.failed}</span>`
          : nothing}
      ${this.button
        ? html`<button type="button" class="key" data-picture-toggle=${this.stationId} aria-pressed=${live ? 'true' : 'false'} aria-label=${`${t.live} · ${this.stationName}`} title=${action} @click=${this.toggle} @keydown=${(e: KeyboardEvent) => e.stopPropagation()}>
            <sw-icon name="live" size=${16}></sw-icon>
          </button>`
        : nothing}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'wk-station-picture': WkStationPicture;
  }
}

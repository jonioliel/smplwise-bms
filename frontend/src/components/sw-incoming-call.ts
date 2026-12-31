import { LitElement, adoptStyles, html, css, nothing, type CSSResultGroup, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import './sw-icon';
import './wk-action-button';
import { ApiUnreachable, describeError } from '../api/client';
import { intercomSnapshotUrl, releaseIntercomDoor, signalIntercomCall, subscribeIntercom } from '../api/intercom';
import { getActiveCalls, getScreenCalls, screenPictureUrl, stationDrawerHref, type ActiveCalls, type IncomingCall } from '../api/intercom-calls';
import { canAnywhere, isApi, onSession } from '../api/session';
import { getStationMedia, newRequestId, stopTalk, talkSocketUrl, type StationMedia, type StationMediaTalk } from '../api/station-media';
import { fill, ict } from '../i18n/incoming-calls';
import { smt } from '../i18n/wiskey-station-media';
import { onRouteChange, parseRoute, type RouteState } from '../router';
import { wkIcon } from '../screens/wiskey-stations-icons';
import { armRingTone, Ringer, ringBlocked } from '../wiskey/ring-tone';
import { endOutgoing, outgoingTalk, startPageTalk, talksClosed, watchOutgoing } from '../wiskey/page-talks';
import { openMic } from '../wiskey/talk-mic';
import { TalkSession, type TalkDeps } from '../wiskey/talk-session';
import { answerPlan, clockText, doorFailure, doorLabel, doorQuestion, elapsedNow, frontCall, frontSettled, noticeWait, offeredDoors, pollDelay, pollFailure, RETRY_READS, retryWait, SCREEN_STALE_MS, screenCalls, shouldRing, STUCK_READ_MS, talkReasonText, visibleCalls } from './incoming-call-logic';
import { srOnlyStyles } from '../styles/fragments';
import { setCallScreenUp } from './call-presence';
import { callSpot, onCallSpot, within } from './call-cover';
import { IN_WINDOW, deepActive, focusLost } from './modal-stack';
import { setTopLayer } from './top-layer';
import { QuestionSettle } from './question-settle';
import { doorFailure as doorResultFailure, doorSuccess, type DoorOutcome } from '../api/door-result';
// STATION-CAPS-2600: a door is offered only when the station reports its relay (today's behaviour while not reported)
import { loadStationCaps } from '../api/station-capabilities';
import { canCall, capsNoteAt, capsView, LEGACY_VIEW, type CapsView } from '../access-control/station-caps-logic';

const HIDDEN_KEY = 'sw.calls.hidden';
const PICTURE_MS = 2_000;

/** The details of a station end after this: answer and decline are busy while a pressed answer waits for them. */
const DETAILS_DEADLINE_MS = 8_000;

/** DOOR-RESULT-2630: door - the door release's outcome when the note is one (api/door-result.ts), on the line as data-door-outcome. */
type Note = { text: string; tone: 'ok' | 'info' | 'warn' | 'error'; door?: DoorOutcome };

/**
 * WISKEY-INBOUND-CALLS-2382: the incoming-call banner, over every screen of the application (sw-app mounts it once). When someone
 * presses the call button at a door station, the users the setting names (routers/intercom_calls.py: OFF by default; then everyone
 * holding the call right on that station, or only chosen roles / stations) see the station's name, its picture (a still refreshed
 * every PICTURE_MS) and three actions: answer, decline, open the door.
 *
 *   answer   - when the station's media offers talk: the call is answered (POST intercom/stations/{id}/call, the same route and audit
 *              as the stations screen) and Arx's own talk session opens from here (POST access-control/stations/{id}/talk, the
 *              microphone asked in the same gesture); when talk is not offered (off in Settings, only in the classic panel, no
 *              permission) nothing is sent: the station opens in the stations screen, and the reason is said in one line.
 *   decline  - one signal; the banner goes when the station stops ringing.
 *   door     - an inline confirmation ("open X?") and ONE release (POST intercom/stations/{id}/release, confirmed); "sent", never "opened".
 *              PHYSICAL-CONFIRM-2540 (review SCR-12): an answer that is not a structured "not sent" / "refused" is "unknown, check on
 *              site" (amber), and that door's button waits as long as the backend holds the relay; the release has its own busy
 *              state per door, so it never wipes an answer in flight.
 *
 * PHYSICAL-CONFIRM-2540 (review SCR-11): the call in front is held by its id. A newer station ringing never swaps the sheet under the
 * finger - it waits one tap away ("עוד 1"); when the front call leaves, the next one takes over and ignores taps for FRONT_SETTLE_MS.
 * An open door question belongs to its call: it is dropped when another call comes to the front, and it never disables another
 * call's doors.
 *
 * The ring is a short chime (wiskey/ring-tone.ts) only while the server says it may sound (quiet hours hold it; the critical sound
 * never applies to a doorbell), until silenced here. "Hide" puts a ringing call away on this device. A ringing call whose station
 * drawer is open right now is left to the drawer. On a phone the banner is a bottom sheet with large buttons.
 *
 * CALL-ON-WALL-KIOSK-2830: with `screen` it is the same card on a wall display and on the kiosk page. What is shown there is the server's
 * answer for the account of that screen (off until an administrator switches it on): the place and the time, for whoever is signed in. No
 * control, so no talk and no open microphone, and a screen that lost the server shows no call.
 *
 * Kept apart from the station drawer's talk / dial (another slice): its own file, its own talk session over the same routes.
 */
@customElement('sw-incoming-call')
export class SwIncomingCall extends LitElement {
  @property({ type: Boolean, reflect: true }) screen = false;
  /** Something that matters more is on the wall display (a critical alert, an emergency announcement): no card and no ring now. */
  @property({ type: Boolean }) held = false;
  @state() protected active: ActiveCalls | null = null;
  @state() protected tick = 0;
  /** PHYSICAL-CONFIRM-2540 (SCR-11): the front call by id (null = the first shown) and when it last came to the front by itself. */
  @state() protected frontId: string | null = null;
  protected frontAt = Number.NEGATIVE_INFINITY; // performance.now() (monotonic: a clock change never stretches the settle time)
  @state() protected muted = false;
  @state() protected notes: Record<string, Note> = {};
  @state() protected busy: Record<string, string> = {};
  @state() protected doorAsk: string | null = null;
  /** HOME-CONFIRM-DOUBLE-2830: the door question takes a "yes" only once it has stood. */
  protected doorYes = new QuestionSettle(this, () => this.doorAsk);
  @state() protected caps: CapsView = LEGACY_VIEW;
  /** PHYSICAL-CONFIRM-2540 (SCR-12): the doors (`station/lock`) whose release is on its way, and those held after an unknown outcome
   * (until when, wall clock ms). */
  @state() protected doorSending: ReadonlySet<string> = new Set();
  @state() protected doorHeld: Readonly<Record<string, number>> = {};
  protected holdTimer = 0;
  @state() protected picture = Date.now();
  protected fetchedAt = 0;
  /** FIX-WISKEY-2570 (SCR-51): the last read of the call list failed (not a 403) - what is shown is the last state read. */
  @state() protected unread = false;
  protected hiddenCalls = new Set<string>();
  protected talking = new Set<string>();
  /** Calls whose "answer" opened the station (no talk here): kept in view with the reason, even over their open drawer. */
  protected kept = new Set<string>();
  protected sessions = new Map<string, TalkSession>();
  protected media = new Map<string, StationMedia | null | Promise<StationMedia | null>>();
  protected route: RouteState | null = null;
  protected ringer = new Ringer();
  protected socketUp = false;
  protected stops: Array<() => void> = [];
  protected pollTimer = 0;
  protected clockTimer = 0;
  protected pictureTimer = 0;
  protected started = false;
  /** Counts the times the element left the page: what was asked for before that (a microphone above all) is not done after it, also when it came back. */
  protected left = 0;
  /** Counts the answers that were pressed: only the last one goes on after a wait. */
  protected turn = 0;
  /** The calls whose answer was pressed once and got no details of the station in time: the next press reads them anew. */
  protected late = new Set<string>();
  protected loading = false;
  /** RING-DURING-READ-2820: something changed while the list was on its way - its answer may be older than that, so it is read once more. */
  protected missed = false;
  protected askedAt = Number.NEGATIVE_INFINITY; // performance.now()
  /** STREAM-HEARTBEAT-2820: the reads by number - the last one asked, the newest one answered - and how many are open (two at most). */
  protected asked = 0;
  protected answered = 0;
  protected open = 0;
  /** The reads a notice is still worth while they fail (a long outage goes back to the usual pace). */
  protected tries = 0;

  /** CALL-OVER-DRAWER-2820: the card is drawn in a box of its own, which moves into the window that would cover it (call-cover.ts). The home
   * interface opens no such window: its sheet is drawn as before. */
  protected moves = true;
  protected box: HTMLElement | null = null;
  /** WINDOW-OVER-CALL-2820: on a phone the card is a sheet at the bottom, where a window's form is: that window stands on the card while it is
   * there (sw-dialog, sw-drawer read --sw-call-room). The window that has the room now, and what watches the card's height. */
  protected raised: HTMLElement | null = null;
  protected height: ResizeObserver | null = null;
  protected measured: Element | null = null;
  /** What had the focus in that window before the card was pressed. */
  protected back: HTMLElement | null = null;

  static styles: CSSResultGroup = css`
    :host {
      display: contents;
    }
    /* the box while it is inside a window: in the top layer, without the browser's own [popover] look; the card places itself */
    :host([data-call-in-window]) {
      display: block;
      position: fixed;
      inset: 0 auto auto 0;
      inline-size: 0;
      block-size: 0;
      margin: 0;
      border: 0;
      padding: 0;
      overflow: visible;
      background: none;
    }
    .sheet {
      position: fixed;
      inset-block-start: max(12px, env(safe-area-inset-top));
      inset-inline-end: 16px;
      z-index: 2147482000;
      inline-size: min(380px, calc(100vw - 32px));
      box-sizing: border-box;
      display: grid;
      gap: var(--sw-s-3, 12px);
      padding: var(--sw-s-3, 12px);
      border-radius: var(--sw-r-lg, 16px);
      border: 1px solid var(--sw-border-strong);
      background: var(--sw-surface);
      color: var(--sw-text);
      box-shadow: 0 18px 48px rgba(0, 0, 0, 0.28), 0 2px 6px rgba(0, 0, 0, 0.12);
      font-size: var(--sw-fs-base, 14px);
    }
    .sheet[data-state='ringing'] {
      border-color: color-mix(in srgb, var(--sw-success) 55%, var(--sw-border-strong));
    }
    @media (prefers-reduced-motion: no-preference) {
      .sheet {
        animation: enter 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
      }
      .sheet[data-state='ringing'] .ring {
        animation: pulse 1.6s ease-in-out infinite;
      }
    }
    /* OVERLAY-FADE-2520: the call card drops in by transform only - the caller's name and the keys are at full contrast from the first frame */
    @keyframes enter {
      from {
        transform: translateY(-8px) scale(0.98);
      }
    }
    @keyframes pulse {
      0%,
      100% {
        box-shadow: 0 0 0 0 color-mix(in srgb, var(--sw-success) 45%, transparent);
      }
      50% {
        box-shadow: 0 0 0 8px transparent;
      }
    }
    .head {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2, 8px);
      min-inline-size: 0;
    }
    .ring {
      flex: none;
      display: grid;
      place-items: center;
      inline-size: 36px;
      block-size: 36px;
      border-radius: 50%;
      background: var(--sw-success-soft);
      color: var(--sw-success-text);
    }
    .sheet[data-state='in_call'] .ring {
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
    }
    .ttl {
      flex: 1 1 auto;
      min-inline-size: 0;
      display: grid;
      line-height: 1.25;
    }
    .ttl small {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm, 13px);
    }
    .ttl b {
      font-size: var(--sw-fs-md, 16px);
      font-weight: var(--sw-fw-semibold, 600);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .clock {
      flex: none;
      font-variant-numeric: tabular-nums;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm, 13px);
    }
    .icon-btn {
      flex: none;
      display: inline-grid;
      place-items: center;
      inline-size: var(--sw-touch-desktop, 40px);
      block-size: var(--sw-touch-desktop, 40px);
      border-radius: var(--sw-r-sm, 8px);
      border: 0;
      background: transparent;
      color: var(--sw-text-2);
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
    }
    .icon-btn:hover {
      background: var(--sw-surface-2);
    }
    .icon-btn:focus-visible,
    a:focus-visible {
      outline: var(--sw-focus-w, 2px) solid var(--sw-focus);
      outline-offset: 2px;
    }
    .pic {
      position: relative;
      aspect-ratio: 16 / 9;
      border-radius: var(--sw-r-md, 12px);
      overflow: hidden;
      background: var(--sw-surface-sunken, var(--sw-surface-3));
      display: grid;
      place-items: center;
      color: var(--sw-text-3);
    }
    .pic img {
      inline-size: 100%;
      block-size: 100%;
      object-fit: cover;
      display: block;
    }
    .pic .none {
      display: grid;
      justify-items: center;
      gap: 6px;
      font-size: var(--sw-fs-sm, 13px);
    }
    .line {
      margin: 0;
      font-size: var(--sw-fs-sm, 13px);
      color: var(--sw-text-2);
    }
    .line[data-tone='ok'] {
      color: var(--sw-success-text);
    }
    .line[data-tone='warn'] {
      color: var(--sw-warning-text);
    }
    .line[data-tone='error'] {
      color: var(--sw-danger-text);
    }
    /* the call's own actions on one row (answer + decline, or end); the doors under them, each as wide as its name needs */
    .acts {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(0, 1fr));
      gap: var(--sw-s-2, 8px);
    }
    .acts.doors {
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    }
    .acts wk-action-button {
      display: flex;
    }
    .ask {
      display: grid;
      gap: var(--sw-s-2, 8px);
      padding: var(--sw-s-2, 8px);
      border-radius: var(--sw-r-md, 12px);
      background: var(--sw-surface-2);
    }
    .ask .row {
      display: flex;
      gap: var(--sw-s-2, 8px);
    }
    .ask .row wk-action-button {
      flex: 1 1 0;
      display: flex;
    }
    .talk {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2, 8px);
      justify-content: space-between;
    }
    .foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-2, 8px);
      font-size: var(--sw-fs-sm, 13px);
    }
    .foot a,
    .foot button.link {
      color: var(--sw-accent-text);
      text-decoration: none;
      background: none;
      border: 0;
      font: inherit;
      cursor: pointer;
      padding: 6px 2px;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-block-size: 32px;
    }
    ${srOnlyStyles}
    /* a phone: a bottom sheet over the screen's lower part, large press targets, clear of the home indicator */
    @media (max-width: 600px) {
      .sheet {
        inset-block-start: auto;
        inset-block-end: 0;
        inset-inline: 0;
        inline-size: auto;
        border-radius: var(--sw-r-lg, 16px) var(--sw-r-lg, 16px) 0 0;
        border-inline: 0;
        border-block-end: 0;
        padding-block-end: max(12px, env(safe-area-inset-bottom));
        box-shadow: 0 -12px 40px rgba(0, 0, 0, 0.3);
      }
      .pic {
        max-block-size: 34vh;
      }
      /* WINDOW-OVER-CALL-2820: a low screen (the on-screen keyboard is open) with a form above the card - the form gets the picture's room */
      @media (max-height: 700px) {
        :host([data-call-in-window]) .pic {
          max-block-size: 20vh;
        }
        :host([data-call-in-window]) .pic img {
          object-fit: contain;
        }
      }
      @media (max-height: 560px) {
        /* a door is opened from here, and who stands at it can change after the answer: the picture stays, small, beside the buttons */
        :host([data-call-in-window]) .sheet {
          grid-template-columns: min(calc(var(--sw-s-10) * 4), 45%) minmax(0, 1fr);
        }
        :host([data-call-in-window]) .sheet > * {
          grid-column: 1 / -1;
        }
        :host([data-call-in-window]) .sheet > .pic {
          grid-column: 1;
          order: 1;
          align-self: start;
          max-block-size: none;
        }
        :host([data-call-in-window]) .sheet > .doors {
          grid-column: 2;
          grid-template-columns: minmax(0, 1fr);
          order: 3;
        }
        :host([data-call-in-window]) .sheet > .foot {
          order: 4;
        }
        :host([data-call-in-window]) .sheet[data-state='in_call'] > .pic {
          grid-row: span 2;
        }
        :host([data-call-in-window]) .sheet[data-state='in_call'] > .acts:not(.doors) {
          grid-column: 2;
          order: 2;
        }
      }
    }
    /* CALL-ON-WALL-KIOSK-2830: read from a distance, in the middle of the display; the phone keeps its bottom sheet */
    .pic[hidden] {
      display: none;
    }
    :host([screen]) .sheet .ttl b {
      font-size: clamp(1.25rem, 1.9vw, 2.1rem);
      line-height: 1.3;
      white-space: normal;
      overflow-wrap: anywhere;
    }
    :host([screen]) .sheet .head {
      gap: clamp(0.75rem, 1vw, 1.25rem);
    }
    :host([screen]) .sheet .clock {
      font-size: clamp(1.05rem, 1.4vw, 1.6rem);
    }
    @media (min-width: 37.6rem) {
      :host([screen]) .sheet {
        position: var(--call-position, fixed); /* the kiosk page holds it under its header, whose height changes */
        inset-block-start: var(--call-top, max(9vh, env(safe-area-inset-top)));
        inset-inline: 0;
        margin-inline: auto;
        inline-size: clamp(26rem, 36vw, 45rem);
        padding: clamp(1rem, 1.3vw, 1.6rem);
      }
    }
    @media (prefers-color-scheme: dark) {
      .sheet {
        box-shadow: 0 18px 48px rgba(0, 0, 0, 0.6);
      }
    }
  `;

  protected createRenderRoot(): HTMLElement | DocumentFragment {
    const own = super.createRenderRoot() as ShadowRoot;
    if (!this.moves || this.screen) return own; // a display has no window over it, and its styles stand on :host([screen])
    const box = (this.box = document.createElement('div'));
    const root = box.attachShadow({ mode: 'open' });
    // every sheet of an element's own root (the skin, the focus ring, the closed links), not only the styles above
    if (own.adoptedStyleSheets?.length) root.adoptedStyleSheets = [...own.adoptedStyleSheets];
    else {
      adoptStyles(root, (this.constructor as typeof LitElement).elementStyles);
      this.renderOptions.renderBefore = root.firstChild;
    }
    // a key pressed on the card is the call's: Escape never closes the window it is in, with its form (Tab stays with that window's ring)
    box.addEventListener('keydown', (e) => {
      if (!box.hasAttribute(IN_WINDOW) || e.key === 'Tab') return;
      e.stopPropagation();
      if (e.key === 'Escape') e.preventDefault();
    });
    box.addEventListener('pointerdown', () => {
      if (box.hasAttribute(IN_WINDOW) && !root.activeElement && !focusLost()) this.back = deepActive();
    });
    own.appendChild(box);
    return root;
  }

  /** The card goes into the window that covers it, and comes back when that window closes. When the call leaves an open window, the field that
   * was written in has the focus again; a window that closes gives it to its own opener. */
  protected place(): void {
    const { box, shadowRoot: own } = this;
    if (!box || !own) return;
    const spot = this.started && this.shown().length ? callSpot() : null;
    const [parent, before] = spot ?? [own, null];
    if (box.parentNode === parent) return;
    const held = box.shadowRoot!.activeElement ? deepActive() : null;
    parent.insertBefore(box, before);
    box.toggleAttribute(IN_WINDOW, !!spot);
    if (spot) box.setAttribute('popover', 'manual');
    else box.removeAttribute('popover');
    setTopLayer(box, !!spot);
    if (spot) held?.focus({ preventScroll: true });
    else if (held || focusLost()) (this.back?.isConnected ? this.back : held)?.focus({ preventScroll: true });
    if (!spot) this.back = null;
    this.lift();
  }

  /** WINDOW-OVER-CALL-2820: the window the card is in learns how high the card is, on a phone alone; every other window has no such value. */
  protected lift(): void {
    if (!this.box) return;
    const card = this.box.shadowRoot!.querySelector<HTMLElement>('.sheet');
    if (card !== this.measured) {
      this.height?.disconnect();
      this.measured = card;
      if (card) (this.height ??= new ResizeObserver(() => this.lift())).observe(card);
    }
    const inside = this.box.hasAttribute(IN_WINDOW) && window.matchMedia('(max-width: 600px)').matches;
    const room = inside && card ? `${card.offsetHeight}px` : '';
    const to = room ? this.box.parentElement : null;
    if (this.raised !== to) this.raised?.style.removeProperty('--sw-call-room');
    this.raised = to;
    if (!to || to.style.getPropertyValue('--sw-call-room') === room) return;
    to.style.setProperty('--sw-call-room', room);
    // the field that is being written in stays in sight
    const field = deepActive();
    if (field && !focusLost() && within(field, to) && !this.box.shadowRoot!.activeElement) field.scrollIntoView({ block: 'nearest' });
  }

  connectedCallback(): void {
    super.connectedCallback();
    armRingTone();
    this.stops.push(onCallSpot(() => this.place()));
    try {
      for (const id of JSON.parse(sessionStorage.getItem(HIDDEN_KEY) || '[]') as string[]) this.hiddenCalls.add(String(id));
    } catch {
      /* storage unavailable: nothing hidden */
    }
    this.route = parseRoute();
    this.stops.push(onRouteChange((r) => ((this.route = r), this.requestUpdate())));
    this.stops.push(onSession(() => this.maybeStart()));
    this.stops.push(watchOutgoing(() => this.requestUpdate()));
    this.maybeStart();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    setCallScreenUp(false);
    this.stops.forEach((s) => s());
    this.stops = [];
    window.clearTimeout(this.pollTimer);
    window.clearInterval(this.clockTimer);
    window.clearInterval(this.pictureTimer);
    window.clearTimeout(this.holdTimer);
    this.clockTimer = this.pictureTimer = this.holdTimer = 0;
    this.ringer.dispose();
    for (const s of this.sessions.values()) s.dispose();
    this.sessions.clear();
    this.started = false;
    this.place(); // the card never stays behind in a window
    this.left += 1;
  }

  /** Only a signed-in user who may take calls somewhere ever asks the server (the banner is off for everyone else). */
  protected maybeStart(): void {
    const calls = canAnywhere('access.call');
    if (this.started || !isApi() || !(calls || this.screen)) return;
    this.started = true;
    // a screen account may not listen to the stations: it asks, every few seconds
    if (calls) this.stops.push(
      subscribeIntercom(
        (m) => {
          if (m.type === 'intercom_refresh' || m.type === 'intercom_state') this.notice();
        },
        (up) => {
          this.socketUp = up;
          if (up) this.notice();
        },
      ),
    );
    void this.refresh();
  }

  /** Something changed at the stations (the notice says no more than that): the list is read now, or in a moment when notices come close
   * together. While a read is on its way the notice is kept: one more read follows it, however many notices came - or goes beside it, when
   * that read is open for STUCK_READ_MS (a line that hangs would hold the ring back until its deadline). */
  protected notice(): void {
    this.missed = true;
    this.tries = RETRY_READS;
    this.schedule();
  }

  protected schedule(): void {
    window.clearTimeout(this.pollTimer);
    if (this.loading && (!this.missed || this.open > 1)) return; // the end of a read comes here again
    const a = this.active;
    const since = performance.now() - this.askedAt;
    const usual = retryWait(this.unread ? this.tries : 0, pollDelay(!!a?.enabled, this.socketUp, !!a?.calls.length));
    const wait = this.loading ? Math.max(0, STUCK_READ_MS - since) : this.missed ? noticeWait(since) : usual;
    if (wait) this.pollTimer = window.setTimeout(() => void this.refresh(), wait);
    else void this.refresh();
  }

  protected async refresh(): Promise<void> {
    if (this.loading && (this.open > 1 || performance.now() - this.askedAt < STUCK_READ_MS)) {
      this.notice();
      return;
    }
    const n = ++this.asked;
    this.open += 1;
    this.loading = true;
    this.missed = false;
    this.askedAt = performance.now();
    try {
      const answer = this.screen ? screenCalls(await getScreenCalls()) : await getActiveCalls();
      if (!this.started) return; // it left the page meanwhile: a list set now would still draw - and ring - in the element nobody sees
      if (n < this.answered) return; // a newer read was answered first
      this.answered = n;
      const prev = new Set((this.active?.calls ?? []).map((c) => c.call_id));
      this.active = answer;
      this.fetchedAt = Date.now();
      this.unread = false;
      if (n < this.asked) this.missed ||= !this.loading; // the newer read failed, and this answer may be older than its notice: one more read. The quick tries stay
      else if (!this.missed) this.tries = 0;
      const now = new Set(this.active.calls.map((c) => c.call_id));
      for (const id of prev) if (!now.has(id)) this.ended(id);
      const live = new Set(this.active.calls.map((c) => c.station_id));
      for (const id of [...this.media.keys()]) if (!live.has(id)) this.media.delete(id); // read again at the next call (the setting may change)
      if (this.screen) return;
      for (const c of this.active.calls) void this.mediaOf(c.station_id);
      if (this.active.calls.length) void loadStationCaps().then((r) => (this.caps = capsView(r)));
    } catch (err) {
      if (n < this.answered) return;
      const failure = pollFailure(err);
      this.tries = Math.max(0, this.tries - 1);
      this.unread = failure === 'unread'; // the last list stays, its buttons live (owner: LOWS-FRONTEND-2550 Q2 a); the banner says so
      if (failure === 'forbidden') {
        // the call right was removed: quiet until the next check. LOWS-FRONTEND-2550 (review SCR-51): every call it showed ends here too -
        // a live talk session (microphone open) used to stay with no banner and no hang-up until the server closed it
        for (const id of new Set([...this.sessions.keys(), ...(this.active?.calls ?? []).map((c) => c.call_id)])) this.ended(id);
        this.active = null;
      }
    } finally {
      this.open -= 1;
      if (n === this.asked) this.loading = false;
      if (this.started) {
        // not when it left the page meanwhile (disconnectedCallback): no timer and no tone of an element nobody sees
        this.schedule();
        this.sync();
      }
    }
  }

  /** A call left the server's list (ended, answered elsewhere, no longer offered): its talk ends with it. */
  protected ended(callId: string): void {
    const s = this.sessions.get(callId);
    if (s) {
      s.dispose();
      this.sessions.delete(callId);
    }
    this.talking.delete(callId);
    this.kept.delete(callId);
    this.late.delete(callId);
    const { [callId]: _n, ...notes } = this.notes;
    this.notes = notes;
    if (this.doorAsk?.startsWith(`${callId}/`)) this.doorAsk = null;
  }

  /** The station's media descriptor (talk or not, and why) - read once per station while its call is shown. */
  protected mediaOf(stationId: string): Promise<StationMedia | null> {
    const have = this.media.get(stationId);
    if (have instanceof Promise) return have;
    if (have !== undefined) return Promise.resolve(have);
    const mine = () => this.media.get(stationId) === p; // not when a newer read took its place
    const p: Promise<StationMedia | null> = getStationMedia(stationId, DETAILS_DEADLINE_MS).then(
      (m) => {
        if (mine()) this.media.set(stationId, m);
        return m;
      },
      (err) => {
        // a server that is only slow may answer the next read; any other failure is "no talk" to the end of the call
        if (mine() && err instanceof ApiUnreachable && err.reason === 'timeout') this.media.delete(stationId);
        else if (mine()) this.media.set(stationId, null);
        return null;
      },
    );
    this.media.set(stationId, p);
    return p;
  }

  protected shown(): IncomingCall[] {
    if (this.screen && (this.held || Date.now() - this.fetchedAt > SCREEN_STALE_MS)) return [];
    return visibleCalls(this.active, this.hiddenCalls, this.route, new Set([...this.talking, ...this.kept]));
  }

  /** The ring, the clocks and the picture follow what is shown. */
  protected sync(): void {
    const shown = this.shown();
    this.ringer.set(shouldRing(this.active, shown, this.muted));
    const any = shown.length > 0;
    if (any && !this.clockTimer) this.clockTimer = window.setInterval(() => (this.tick += 1), 1000);
    if (!any && this.clockTimer) (window.clearInterval(this.clockTimer), (this.clockTimer = 0));
    // CALL-CARD-STALE-2870: a call of a screen becomes old by itself, with nothing that changes: the card that is still drawn goes now, no beat follows
    if (!any && this.frontId !== null) this.requestUpdate();
    if (any && !this.pictureTimer) this.pictureTimer = window.setInterval(() => (document.hidden ? undefined : (this.picture = Date.now())), PICTURE_MS);
    if (!any && this.pictureTimer) (window.clearInterval(this.pictureTimer), (this.pictureTimer = 0));
  }

  /** PHYSICAL-CONFIRM-2540 (SCR-11): keeps the front call by id; when another call comes to the front by itself (the front one ended
   * or was hidden), it ignores taps for a moment and an open door question of the call that left is dropped. */
  protected willUpdate(): void {
    this.place();
    const c = frontCall(this.shown(), this.frontId);
    const id = c?.call_id ?? null;
    if (id === this.frontId) return;
    if (this.frontId !== null && id !== null) this.frontAt = performance.now(); // the first call to appear is not a swap
    this.frontId = id;
    if (this.doorAsk && (!id || !this.doorAsk.startsWith(`${id}/`))) this.doorAsk = null;
  }

  /** The operator's "next": his own choice, no settle time. */
  protected showNext(shown: readonly IncomingCall[], c: IncomingCall): void {
    const at = shown.findIndex((x) => x.call_id === c.call_id);
    const next = shown[(at + 1) % shown.length];
    this.frontId = next.call_id;
    this.frontAt = Number.NEGATIVE_INFINITY;
    if (this.doorAsk && !this.doorAsk.startsWith(`${next.call_id}/`)) this.doorAsk = null;
  }

  /** A tap on a control of the front call counts only once that call has settled in front (FRONT_SETTLE_MS). */
  protected settled(c: IncomingCall): boolean {
    return c.call_id !== this.frontId || frontSettled(this.frontAt, performance.now());
  }

  protected updated(): void {
    if (!this.started) return; // an element off the page still updates when something it waited for arrives
    this.lift();
    this.ringer.set(shouldRing(this.active, this.shown(), this.muted));
    setCallScreenUp(!!this.renderRoot.querySelector('[data-incoming-call]')); // ALARM-PROCEDURE-2660 RM3: the incident jump waits for it
    if (this.screen && this.frontId !== null && !this.clockTimer) this.sync(); // drawn again (an alert went) after its clock had stopped
  }

  // ------------------------------------------------------------------ actions

  protected note(callId: string, n: Note | null): void {
    const { [callId]: _old, ...rest } = this.notes;
    this.notes = n ? { ...rest, [callId]: n } : rest;
  }

  protected setBusy(callId: string, what: string | null): void {
    const { [callId]: _old, ...rest } = this.busy;
    this.busy = what ? { ...rest, [callId]: what } : rest;
  }

  protected talkFor(c: IncomingCall, t: StationMediaTalk): TalkSession {
    const have = this.sessions.get(c.call_id);
    if (have) return have;
    const frameBytes = Math.max(80, Math.round(((t.sample_rate ?? 8000) * (t.frame_ms ?? 20)) / 1000));
    const deps: TalkDeps = {
      start: (id, rid) => startPageTalk(id, rid),
      stop: (s) => stopTalk(s),
      socket: (path) => new WebSocket(talkSocketUrl(path)) as unknown as ReturnType<TalkDeps['socket']>,
      mic: (codec, bytes, onFrame) => openMic(codec, bytes, onFrame),
      requestId: () => newRequestId(),
      now: () => Date.now(),
      after: (fn, ms) => window.setTimeout(fn, ms),
      cancel: (id) => window.clearTimeout(id),
      changed: () => this.requestUpdate(),
    };
    const s = new TalkSession(c.station_id, t.codec === 'pcma' ? 'pcma' : 'pcmu', frameBytes, deps);
    this.sessions.set(c.call_id, s);
    return s;
  }

  protected async answer(c: IncomingCall): Promise<void> {
    if (this.busy[c.call_id] || !this.settled(c)) return;
    const t = ict();
    const here = this.left;
    const turn = ++this.turn;
    this.setBusy(c.call_id, 'answer'); // from the press on: a second press while the details are on their way sent a second answer
    this.note(c.call_id, null);
    if (this.late.has(c.call_id) && this.media.get(c.station_id) instanceof Promise) this.media.delete(c.station_id); // a read of its own, with all of its time
    const have = this.media.get(c.station_id);
    const media = have instanceof Promise || have === undefined ? await this.mediaOf(c.station_id) : have;
    // no microphone, no answer and no other screen for somebody who left meanwhile, or for a call that is not drawn any more (it has no "hang up")
    const off = () => here !== this.left || turn !== this.turn || !this.shown().some((x) => x.call_id === c.call_id);
    if (off()) return this.setBusy(c.call_id, null);
    if (!media && !this.media.has(c.station_id) && !this.late.has(c.call_id)) {
      // the details did not come in time: said here, and the next press reads them again - the station's screen, without talk, only after that
      this.late.add(c.call_id);
      this.note(c.call_id, { text: t.banner.detailsLate, tone: 'warn' });
      return this.setBusy(c.call_id, null);
    }
    const plan = answerPlan(media);
    if (plan.kind === 'drawer') {
      // no talk from here: nothing is sent - the station opens (its drawer, or the classic panel where the native screen is off)
      this.note(c.call_id, { text: fill(t.banner.noTalk, { why: talkReasonText(plan.reason, t) }), tone: 'warn' });
      this.kept.add(c.call_id);
      this.setBusy(c.call_id, null);
      window.location.hash = stationDrawerHref(c.station_id);
      return;
    }
    // one talk at a time: the other one ends, and this call is answered once the server let go of it - answered earlier it had no sound,
    // while the first station went on hearing
    for (const s of this.sessions.values()) s.end();
    endOutgoing(); // TALK-OUT-THEN-RING-2820: "talk to the entrance" and the station's drawer too
    const closed = await talksClosed();
    if (off()) return this.setBusy(c.call_id, null);
    if (!closed) {
      this.note(c.call_id, { text: smt().talk.problems.user_busy, tone: 'error' });
      return this.setBusy(c.call_id, null);
    }
    const session = this.talkFor(c, media!.talk!);
    this.talking.add(c.call_id);
    const opening = session.start(); // the microphone is asked for in the operator's own gesture
    try {
      await signalIntercomCall(c.station_id, 'answer');
    } catch (err) {
      session.end();
      this.talking.delete(c.call_id);
      this.note(c.call_id, { text: fill(t.banner.failed, { why: describeError(err) }), tone: 'error' });
      this.setBusy(c.call_id, null);
      return;
    }
    this.setBusy(c.call_id, null);
    const gone = () => here !== this.left || this.sessions.get(c.call_id) !== session;
    if (gone()) {
      session.end(); // the screen, or the call, left while the answer was on its way: the talk and its microphone close with it
      return;
    }
    void this.refresh();
    await opening;
    if (gone()) session.end();
  }

  protected async signal(c: IncomingCall, command: 'reject' | 'hangUp'): Promise<void> {
    if (this.busy[c.call_id] || !this.settled(c)) return;
    this.setBusy(c.call_id, command);
    if (command === 'hangUp') this.sessions.get(c.call_id)?.end();
    try {
      await signalIntercomCall(c.station_id, command);
      this.note(c.call_id, null);
    } catch (err) {
      this.note(c.call_id, { text: fill(ict().banner.failed, { why: describeError(err) }), tone: 'error' });
    } finally {
      this.setBusy(c.call_id, null);
      void this.refresh();
    }
  }

  static doorKey(c: IncomingCall, lock: number): string {
    return `${c.station_id}/${lock}`;
  }

  protected isHeld(key: string): boolean {
    return (this.doorHeld[key] ?? 0) > Date.now();
  }

  /** ONE release from the question's own button. PHYSICAL-CONFIRM-2540 (SCR-12): nothing is sent while this door's release is on
   * its way or held after an unknown outcome; an unknown outcome is said as unknown (amber) and holds the door's button. */
  protected async openDoor(c: IncomingCall, lock: number): Promise<void> {
    const t = ict();
    const key = SwIncomingCall.doorKey(c, lock);
    this.doorAsk = null;
    if (this.doorSending.has(key) || this.isHeld(key)) return;
    this.doorSending = new Set([...this.doorSending, key]);
    try {
      // DOOR-RESULT-2630: worded by what the release answer says (api/door-result.ts - the stations screen's words): accepted / completed /
      // received / relay not back at rest, never "opened"
      const r = doorSuccess(await releaseIntercomDoor(c.station_id, lock));
      // `received`: neutral, not green; review 2630 M1: a relay that did not read back at rest is amber
      this.note(c.call_id, { text: r.text, tone: r.tone === 'info' || r.tone === 'warn' ? r.tone : 'ok', door: r.outcome });
    } catch (err) {
      const f = doorFailure(err);
      this.note(c.call_id, f.unknown ? { text: t.banner.doorUnknown, tone: 'warn', door: 'unknown' } : { text: fill(t.banner.doorFailed, { why: describeError(err) }), tone: 'error', door: doorResultFailure(err).outcome });
      if (f.holdMs > 0) this.hold(key, f.holdMs);
    } finally {
      const next = new Set(this.doorSending);
      next.delete(key);
      this.doorSending = next;
    }
  }

  /** The door's button waits until the backend's hold ends (one timer for the nearest end, then a re-render). */
  protected hold(key: string, ms: number): void {
    const now = Date.now();
    this.doorHeld = { ...Object.fromEntries(Object.entries(this.doorHeld).filter(([, until]) => until > now)), [key]: Math.max(this.doorHeld[key] ?? 0, now + ms) };
    window.clearTimeout(this.holdTimer);
    const soonest = Math.min(...Object.values(this.doorHeld));
    this.holdTimer = window.setTimeout(() => this.holdEnd(), Math.max(0, soonest - now) + 50);
  }

  protected holdEnd(): void {
    const now = Date.now();
    this.doorHeld = Object.fromEntries(Object.entries(this.doorHeld).filter(([, until]) => until > now));
    const left = Object.values(this.doorHeld);
    if (left.length) this.holdTimer = window.setTimeout(() => this.holdEnd(), Math.max(0, Math.min(...left) - now) + 50);
  }

  protected hide(c: IncomingCall): void {
    this.hiddenCalls.add(c.call_id);
    this.kept.delete(c.call_id);
    try {
      sessionStorage.setItem(HIDDEN_KEY, JSON.stringify([...this.hiddenCalls].slice(-50)));
    } catch {
      /* storage unavailable: hidden for this page only */
    }
    this.requestUpdate();
    this.sync();
  }

  // ------------------------------------------------------------------ view

  protected picture_(c: IncomingCall): TemplateResult {
    const t = ict().banner;
    if (this.screen) {
      if (!c.still) return html``;
      const seen = (on: boolean) => (e: Event) => ((e.target as HTMLElement).parentElement!.hidden = !on);
      return html`<div class="pic" data-call-picture="still"><img src=${screenPictureUrl(c.call_id, this.picture)} alt=${ict().screen.pictureAlt} decoding="async" @load=${seen(true)} @error=${seen(false)} /></div>`;
    }
    if (!c.online) return html`<div class="pic" data-call-picture="offline"><span class="none"><sw-icon name="offline" size=${22}></sw-icon>${t.offline}</span></div>`;
    if (!c.has_camera || !c.still) return html`<div class="pic" data-call-picture="none"><span class="none"><sw-icon name="camera" size=${22}></sw-icon>${t.noPicture}</span></div>`;
    return html`<div class="pic" data-call-picture="still"><img src=${intercomSnapshotUrl(c.station_id, this.picture)} alt=${fill(t.pictureAlt, { name: c.station_name })} decoding="async" /></div>`;
  }

  protected talkLine(c: IncomingCall): TemplateResult | typeof nothing {
    const s = this.sessions.get(c.call_id);
    if (!s) return nothing;
    const t = ict().banner;
    if (s.problem) return html`<p class="line" data-tone="error" data-call-talk="problem">${(smt().talk.problems as Record<string, string>)[s.problem] ?? smt().talk.problems.failed}</p>`;
    if (s.phase === 'idle') return s.outcome ? html`<p class="line" data-call-talk="ended">${smt().talk.ended}</p>` : nothing;
    const word = s.phase === 'starting' ? t.mic.starting : s.muted ? t.mic.muted : t.mic.talking;
    return html`<div class="talk" data-call-talk=${s.phase} data-muted=${s.muted ? 'true' : 'false'}>
      <span class="line">${word}</span>
      ${s.phase === 'starting' ? nothing : html`<wk-action-button icon="mic" data-call-mute @click=${() => s.toggleMute()}>${s.muted ? t.mic.unmute : t.mic.mute}</wk-action-button>`}
    </div>`;
  }

  /** The open talk of a call that is not the one in front (null: none): its microphone must not stay open with nothing that says so. */
  protected talkElsewhere(front: IncomingCall): { call: IncomingCall; muted: boolean } | null {
    for (const call of this.active?.calls ?? []) {
      const s = this.sessions.get(call.call_id);
      if (call.call_id !== front.call_id && s && s.phase !== 'idle') return { call, muted: s.muted };
    }
    return null;
  }

  /** The same in words, with its end. HOME-SECOND-CALL-2820: the staff card and the home sheet say it alike, each in its own look. */
  protected micBehind(front: IncomingCall): { id: string; text: string; end: string; busy: boolean; stop: () => void } | null {
    const t = ict().banner;
    const said = (muted: boolean, name: string) => ({ text: fill(muted ? t.micAt.muted : t.micAt.talking, { name }), end: t.disconnect });
    const e = this.talkElsewhere(front);
    if (e) return { ...said(e.muted, e.call.station_name), id: e.call.call_id, busy: !!this.busy[e.call.call_id], stop: () => void this.signal(e.call, 'hangUp') };
    const out = outgoingTalk(); // TALK-OUT-THEN-RING-2820: no call of a station, so nothing is sent to one: the talk ends, as with its own button
    return out && { ...said(out.session.muted, out.name), id: `out-${out.session.stationId}`, busy: false, stop: () => out.session.end() };
  }

  /** The calls behind the one in front, and the way to the next of them (null: there is none). `rings`: somebody waits there. `said`: SECOND-CALL-SPOKEN-2820,
   * the words for a screen reader, with the entrance that rings ('' when only a talk is behind: its own line says it). */
  protected moreCalls(shown: readonly IncomingCall[], front: IncomingCall): { text: string; label: string; rings: boolean; said: string; go: () => void } | null {
    const others = shown.filter((x) => x.call_id !== front.call_id);
    if (!others.length) return null;
    const t = ict().banner;
    const text = fill(t.more, { n: others.length });
    const rings = others.find((x) => x.state === 'ringing' && !x.answered_by_me && !this.talking.has(x.call_id));
    return { text, label: `${text}, ${t.next}`, rings: !!rings, said: rings ? `${text}: ${t.ringing} ${fill(t.from, { name: rings.station_name })}` : '', go: () => this.showNext(shown, front) };
  }

  protected elsewhereLine(front: IncomingCall): TemplateResult | typeof nothing {
    const m = this.micBehind(front);
    if (!m) return nothing;
    return html`<div class="talk" data-call-elsewhere=${m.id}>
      <span class="line" role="status" data-tone="warn">${m.text}</span>
      <wk-action-button tone="danger" icon="hangup" data-call-disconnect ?disabled=${m.busy} @click=${m.stop}>${m.end}</wk-action-button>
    </div>`;
  }

  protected soundLine(): TemplateResult | typeof nothing {
    const a = this.active;
    const t = ict().banner;
    if (!a || this.muted) return nothing;
    if (a.sound === 'silent' && a.sound_reason === 'quiet_hours') return html`<p class="line" data-call-sound="quiet">${t.quiet}</p>`;
    if (a.sound === 'ring' && ringBlocked()) return html`<p class="line" data-call-sound="blocked">${t.soundBlocked}</p>`;
    return nothing;
  }

  protected doorPart(c: IncomingCall): TemplateResult | typeof nothing {
    if (!c.can_open_door || !c.locks.length) return nothing;
    const t = ict().banner;
    const ask = this.doorAsk?.startsWith(`${c.call_id}/`) ? Number(this.doorAsk.split('/')[1]) : null;
    if (ask !== null) {
      // DOOR-FINDINGS-2810: as on the home screen, the question stays in its place and only its "yes" waits while the door is not offered
      const offered = offeredDoors(c, this.caps).some((l) => l.physical_index === ask);
      return html`<div class="ask" role="group" data-call-door-ask=${ask}>
        <span>${doorQuestion(c, ask, ict())}</span>
        <div class="row">
          <wk-action-button tone="primary" icon="unlock" size="lg" block data-call-door-yes ?disabled=${!offered} ?waiting=${!this.doorYes.ready} @click=${() => { if (offered && this.doorYes.ready && this.settled(c)) void this.openDoor(c, ask); }}>${t.doorYes}</wk-action-button>
          <wk-action-button size="lg" block data-call-door-no @click=${() => (this.doorAsk = null)}>${t.doorNo}</wk-action-button>
        </div>
        ${offered ? nothing : html`<span class="line" role="status" data-call-door-wait>${t.doorNotNow}</span>`}
      </div>`;
    }
    return nothing;
  }

  /** STATION-CAPS-2600 review fixes (Fable 09.12, finding 2): WisKey offers the stations' capabilities but they could not be read - a
   * small note under a call whose doors the gate decides (with the default switch the doors stay exactly as before). */
  protected capsLine(c: IncomingCall): TemplateResult | typeof nothing {
    const note = c.can_open_door && c.locks.length ? capsNoteAt(this.caps, c.station_id) : '';
    return note ? html`<p class="line" role="note" data-call-caps-unread=${this.caps.fallback ? 'fallback' : 'strict'}>${note}</p>` : nothing;
  }

  protected doorButtons(c: IncomingCall): TemplateResult | typeof nothing {
    if (!c.can_open_door || !c.online) return nothing;
    const t = ict().banner;
    // PHYSICAL-CONFIRM-2540 (SCR-11 / SCR-12): sending / held per door; only this call's own open question disables its doors
    const asking = !!this.doorAsk?.startsWith(`${c.call_id}/`);
    // by the call and the door, not by the place in the row: a button never becomes another door's (ANNOUNCE-TARGET-2790)
    const doors = offeredDoors(c, this.caps);
    return html`${repeat(doors, (l) => SwIncomingCall.doorKey(c, l.physical_index), (l) => {
      const key = SwIncomingCall.doorKey(c, l.physical_index);
      const sending = this.doorSending.has(key);
      const held = !sending && this.isHeld(key);
      return html`<wk-action-button icon="unlock" size="lg" block data-call-door=${l.physical_index} data-call-door-held=${held ? 'true' : 'false'} ?busy=${sending} ?disabled=${sending || held || asking}
        @click=${() => { if (this.settled(c)) this.doorAsk = `${c.call_id}/${l.physical_index}`; }}>${sending ? t.doorSending : held ? t.doorHeld : doorLabel(l, c.locks, ict())}</wk-action-button>`;
    })}`;
  }

  render() {
    void this.tick;
    const shown = this.shown();
    if (!shown.length) return nothing;
    const t = ict().banner;
    const c = frontCall(shown, this.frontId) ?? shown[0];
    const mine = c.answered_by_me || this.talking.has(c.call_id);
    const st = mine ? 'in_call' : 'ringing';
    const busy = this.busy[c.call_id];
    const sec = elapsedNow(c, this.fetchedAt, Date.now());
    const n = this.notes[c.call_id];
    const more = this.moreCalls(shown, c);
    if (this.screen) return this.shownOnly(c, sec, shown.length - 1);
    return html`<section class="sheet" role="region" aria-label=${t.region} data-incoming-call=${c.call_id} data-station=${c.station_id} data-state=${st}>
      <span class="sr" role="status">${st === 'ringing' ? `${t.ringing} ${fill(t.from, { name: c.station_name })}` : ''}</span>
      <span class="sr" role="status" data-call-more-said>${more?.said ?? ''}</span>
      <div class="head">
        <span class="ring">${st === 'ringing' ? html`<sw-icon name="bell" size=${18}></sw-icon>` : wkIcon('phone', 18)}</span>
        <span class="ttl"><small>${st === 'ringing' ? t.ringing : t.inCall}</small><b data-call-station>${c.station_name}</b></span>
        <span class="clock" dir="ltr" data-call-clock>${clockText(sec)}</span>
        ${st === 'ringing' && this.active?.sound === 'ring'
          ? html`<button class="icon-btn" data-call-silence aria-pressed=${this.muted ? 'true' : 'false'} aria-label=${this.muted ? t.unmute : t.mute} title=${this.muted ? t.unmute : t.mute}
              @click=${() => ((this.muted = !this.muted), this.sync())}><sw-icon name="volume" size=${18}></sw-icon></button>`
          : nothing}
        ${st === 'ringing' ? html`<button class="icon-btn" data-call-hide aria-label=${t.hide} title=${t.hide} @click=${() => this.hide(c)}><sw-icon name="close" size=${18}></sw-icon></button>` : nothing}
      </div>
      ${this.elsewhereLine(c)}
      ${this.picture_(c)}
      ${n ? html`<p class="line" data-tone=${n.tone} role="status" data-call-note=${n.tone} data-door-outcome=${n.door ?? nothing}>${n.text}</p>` : nothing}
      ${this.unread ? html`<p class="line" data-tone="warn" role="status" data-call-unread>${t.unread}</p>` : nothing}
      ${this.capsLine(c)}
      ${st === 'ringing' ? this.soundLine() : this.talkLine(c)}
      ${this.doorPart(c)}
      ${canCall(this.caps, c.station_id).allowed ? this.callActs(c, st, busy, t) : nothing /* AKUVOX-READONLY-2610: a read-only station's ring is shown, never answered here */}
      ${offeredDoors(c, this.caps).length ? html`<div class="acts doors">${this.doorButtons(c)}</div>` : nothing}
      <div class="foot">
        <a href=${stationDrawerHref(c.station_id)} data-call-open-station>${wkIcon('window', 14)}${t.station}</a>
        ${more ? html`<button class="link" data-call-next aria-label=${more.label} @click=${more.go}>${more.text}</button>` : nothing}
      </div>
    </section>`;
  }

  /** CALL-ON-WALL-KIOSK-2830: that somebody rings, where and how long. No control: a press on the display does nothing. */
  private shownOnly(c: IncomingCall, sec: number, others: number): TemplateResult {
    const words = fill(ict().screen.ringing, { name: c.station_name });
    return html`<section class="sheet" role="region" aria-label=${ict().banner.region} data-incoming-call=${c.call_id} data-state="ringing" data-only-shown>
      <span class="sr" role="status">${words}</span>
      <div class="head">
        <span class="ring"><sw-icon name="bell" size=${18}></sw-icon></span>
        <span class="ttl"><b data-call-station>${words}</b>${others > 0 ? html`<small data-call-others>${fill(ict().banner.more, { n: others })}</small>` : nothing}</span>
        <span class="clock" dir="ltr" data-call-clock>${clockText(sec)}</span>
      </div>
      ${this.picture_(c)}
    </section>`;
  }

  /** The call's own controls: answer / decline while it rings, hang up in a call. */
  private callActs(c: IncomingCall, st: string, busy: string | undefined, t: ReturnType<typeof ict>['banner']) {
    return html`<div class="acts">
      ${st === 'ringing'
        ? html`<wk-action-button tone="ok" icon="phone" size="lg" block data-call-answer ?busy=${busy === 'answer'} ?disabled=${!!busy || !c.online} @click=${() => void this.answer(c)}
              >${busy === 'answer' ? t.answering : t.answer}</wk-action-button
            ><wk-action-button tone="danger" icon="close" size="lg" block data-call-reject ?busy=${busy === 'reject'} ?disabled=${!!busy || !c.online} @click=${() => void this.signal(c, 'reject')}
              >${t.reject}</wk-action-button
            >`
        : html`<wk-action-button tone="danger" icon="hangup" size="lg" block data-call-hangup ?busy=${busy === 'hangUp'} ?disabled=${!!busy} @click=${() => void this.signal(c, 'hangUp')}
            >${t.hangUp}</wk-action-button
          >`}
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'sw-incoming-call': SwIncomingCall;
  }
}

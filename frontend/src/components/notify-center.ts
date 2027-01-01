import { NO_TRAP, removeLayer, syncLayer, takesEscape } from './modal-stack';
import { PressSettle } from './press-settle';
import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { repeat } from 'lit/directives/repeat.js';
import {
  CATEGORY_LABEL, DOOR_OPEN_IDLE, centerBanners, centerPresentation, doorOpenQuestion, hasDeliveryProblem, layoutInbox, notify, reduceDoorOpen, runDoorOpen,
  type Category, type DoorOpenState, type InboxFilter, type Notification,
} from '../api/notifications';
import { mediaGlassStyles } from '../styles/media-glass';
import { nIcon } from './notify-icons';
import { notifyControls, notifyKnobs } from './notify-css';
import { filterCounts, menuArrow, sourceOptions, subtitleText, visibleRows } from './notify-logic-entry';
import { applyNotifyGlass, notifyStore, type NotifyState } from './notify-store';
import './sw-dialog';
import './sw-segmented';
import './sw-state-panel';
import type { SegmentedChange } from './sw-segmented';
import './notify-row';
import type { RowAction } from './notify-row';
import type { DetailAction } from './notify-detail';
import { tr } from '../i18n/msg/components';
import { chunkLoader, reloadPage, type ChunkState } from './chunk-loader';
import { loadPushHelp } from './recorder-push-help-lazy';
import { pushHelpOfNotification, type PushHelpTarget } from './recorder-alert-link-logic';

/**
 * RELEASE-2600-ALL (entry-chunk budget, 2.60 pre-gate): the detail view (`<notify-detail>`, 11.6 KB raw) is a chunk of its own - it is
 * drawn only after a press on a row of the open center, and the center is part of the shell (entry chunk). Asked for as soon as the
 * center is open (long before a press). scripts/lazy-tags-check.mjs keeps it out of the entry.
 * REVIEW-2600C M3 (the alarm path): the load settles true or false (components/chunk-loader.ts). Until it landed the detail pane says
 * "loading"; when it failed (an add-on update under an open tab: the old hashed chunk is gone and a retry cannot help, or a brief offline
 * moment) it shows "לא ניתן להציג את הפרטים" with "רענן את הדף" instead of an empty, unupgraded element. The list, its row actions and
 * the way back stay; the next open of the center tries the chunk once more. Kept lazy: the detail back in the entry chunk measured
 * 672,548 B gzip, over the 670,000 B budget (docs/changes/REVIEW-2600C-FIXES.md).
 */
const loadDetail = chunkLoader(() => import('./notify-detail'), 'notification detail');

const SETTINGS_HREF = '#/system/notifications';

/**
 * CR-018 / CR §6.1: the notification center. Opened from the user menu's bell; desktop: a glass sheet at the content's start edge (the administrator's
 * `notify.center_layout` = 'sheet', the default) or a full screen ('page'); phone: a full-height bottom sheet. Rows grouped by day with the open critical
 * rows pinned on top, folded repeats with counts, read / unread, snooze, acknowledge, the filters (all / unread / critical + a source filter), the row menu,
 * the detail view with its door confirmation (CR §9: "פתח דלת" opens the in-app dialog only; nothing is sent until the signed-in user confirms) and the states
 * loading / empty / error with the banners quiet hours, push unavailable on this device and delivery failed. The data and the actions live in the store
 * (notify-store.ts); this element only presents them. Events: `close`, `navigate` {href}.
 */
@customElement('notify-center')
export class NotifyCenter extends LitElement {
  @property({ type: Boolean, reflect: true }) open = false;
  /** A deep link (#/doors/<id>?confirm=<notification id>): the row whose detail opens first. */
  @property() focusId = '';
  /** Open the door confirmation of `focusId` as soon as the row is loaded (the push button "פתח דלת"). */
  @property({ type: Boolean }) confirmDoor = false;
  @state() private st: NotifyState = notifyStore.state;
  @state() private filter: InboxFilter = 'all';
  @state() private category: Category | null = null;
  @state() private srcMenu = false;
  @state() private detailId: string | null = null;
  @state() private door: DoorOpenState = DOOR_OPEN_IDLE;
  @state() private doorWho = '';
  @state() private toast: { text: string; bad: boolean } | null = null;
  /** REVIEW-2600C M3: where the detail view's chunk stands (see loadDetail). */
  @state() private detailChunk: ChunkState = customElements.get('notify-detail') ? 'ok' : 'idle';
  /** RECORDER-ALERT-LINK-2630: the recorder whose push-setup steps are open over the centre ("איך מגדירים?" on the "no events" row). */
  @state() private pushHelp: PushHelpTarget | null = null;
  @state() private phone = false;
  private phoneMq = window.matchMedia('(max-width: 767px)');
  private stop: (() => void) | null = null;
  private tickTimer = 0;
  /** ROW-UNDER-FINGER-2880: a notification that comes in moves the rows; the rows are drawn by key, so an open menu stays with its own, and a press that was on its way does nothing */
  private readonly settle = new PressSettle(this);
  private toastTimer = 0;
  private deepDone = false;

  static styles = [
    ...mediaGlassStyles,
    notifyKnobs,
    notifyControls,
    css`
      :host {
        position: fixed;
        inset: 0;
        z-index: var(--sw-z-modal);
        pointer-events: none;
        visibility: hidden;
        transition: visibility 0s linear var(--mm-motion);
        font-family: var(--dv-font);
        color: var(--dv-text);
        font-size: var(--sw-fs-md);
        line-height: 1.5;
        -webkit-font-smoothing: antialiased;
      }
      /* FIX-FLAKY-POLISH-WORSTCASE-2439 (as sw-user-menu): the delayed hide is for closing only - the host's first style ran it too,
         so a centre that was never opened stayed visible (accessibility tree, layout and contrast checks) for the first --mm-motion
         after each page load */
      :host(:not([data-was-open])) {
        transition: none;
      }
      :host([open]) {
        pointer-events: auto;
        visibility: visible;
        transition: none;
      }
      .scrim {
        position: absolute;
        inset: 0;
        background: transparent;
      }
      :host([data-phone]) .scrim {
        background: var(--dv-overlay);
        opacity: 0;
        transition: opacity var(--mm-motion) var(--mm-ease);
      }
      :host([data-phone][open]) .scrim {
        opacity: 1;
      }
      .panel {
        position: absolute;
        inset-block: 12px;
        inset-inline-start: calc(var(--sw-rail-w) + 12px);
        inline-size: var(--nt-sheet-w);
        /* DIALOG-DRAWER-ONE-2439 (owner round 33, Q-DES-8B): an opaque surface with no blur, like every drawer; it opens from the same
           side (the inline start, beside the rail). The panel keeps its own structure (list / detail, filters, the phone sheet). */
        background: var(--sw-menu-surface);
        border: 1px solid var(--sw-menu-border);
        border-radius: var(--dv-radius-lg);
        box-shadow: var(--dv-shadow-3);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        isolation: isolate;
        outline: none;
        opacity: 0;
        transform: translateX(32px);
        transition: opacity var(--mm-motion) var(--mm-ease), transform 300ms var(--mm-ease);
      }
      /* OVERLAY-FADE-2520: the entrance moves by transform only (no opacity in the open state's transition: the centre's texts are at full
         contrast from the first frame); the exit above still fades - the closed panel is inert (render) and the host takes no pointer */
      :host([open]) .panel {
        opacity: 1;
        transform: none;
        transition: transform 300ms var(--mm-ease);
      }
      /* the full-screen presentation of a wide screen (notify.center_layout = 'page'): the content column beside the rail */
      :host([data-presentation='page']) .panel {
        inset-block: 0;
        inset-inline: var(--sw-rail-w) 0;
        inline-size: auto;
        border: 0;
        border-radius: 0;
        box-shadow: none;
        background: var(--dv-page-fill);
        -webkit-backdrop-filter: none;
        backdrop-filter: none;
        transform: translateY(14px);
      }
      :host([data-presentation='page']) .inner {
        inline-size: min(760px, 100%);
        margin-inline: auto;
        padding-block-start: 10px;
      }
      /* the phone: a full-height bottom sheet */
      :host([data-presentation='bottom_sheet']) .panel {
        inset: auto 0 0 0;
        inline-size: auto;
        block-size: calc(100% - 20px);
        border-radius: var(--sw-r-2xl) var(--sw-r-2xl) 0 0;
        border-block-end: 0;
        transform: translateY(56px);
        padding-block-end: env(safe-area-inset-bottom, 0px);
      }
      :host([open][data-presentation='bottom_sheet']) .panel {
        transform: none;
      }
      :host([open][data-presentation='page']) .panel {
        transform: none;
      }
      .inner {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-block-size: 0;
        inline-size: 100%;
      }
      .grab {
        display: none;
        inline-size: 40px;
        block-size: 5px;
        border-radius: 3px;
        background: var(--dv-border-strong);
        margin: 8px auto 0;
        flex: none;
      }
      :host([data-presentation='bottom_sheet']) .grab {
        display: block;
      }
      .nh {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 18px 18px 10px;
        flex: none;
      }
      :host([data-presentation='bottom_sheet']) .nh {
        padding: 8px 16px;
      }
      .nh .tx {
        flex: 1;
        min-inline-size: 0;
        display: flex;
        flex-direction: column;
        line-height: 1.25;
      }
      .nh h3 {
        margin: 0;
        font-size: var(--sw-fs-3xl);
        font-weight: 700;
        letter-spacing: -0.025em;
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .nh h3 .cnt {
        display: inline-grid;
        place-items: center;
        min-inline-size: 26px;
        block-size: 26px;
        padding: 0 8px;
        border-radius: var(--sw-r-md);
        background: var(--dv-accent);
        color: var(--sw-text-inverse);
        font-size: var(--sw-fs-sm);
        font-weight: 700;
        font-variant-numeric: tabular-nums;
      }
      .nh small {
        font-size: var(--sw-fs-sm);
        color: var(--dv-text-2);
      }
      .nh .crumb {
        font-size: var(--sw-fs-md);
        color: var(--dv-text-2);
      }
      .nh .x,
      .nh .back {
        inline-size: 44px;
        block-size: 44px;
        border-radius: 50%;
        border: 0;
        background: var(--dv-surface-3);
        display: grid;
        place-items: center;
        color: var(--dv-text);
        flex: none;
      }
      .nh .back {
        border: 1px solid var(--dv-border);
        background: var(--mm-sheen), var(--dv-surface);
        box-shadow: var(--dv-shadow-control);
      }
      .nh .x .ic,
      .nh .back .ic {
        font-size: var(--sw-fs-xl);
      }
      .nbars {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 0 16px 8px;
        flex: none;
      }
      .nfilt {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 4px 16px 12px;
        flex: none;
        overflow-x: auto;
        scrollbar-width: none;
      }
      .nfilt::-webkit-scrollbar {
        display: none;
      }
      /* CR-CMP2-SEGMENTED-C-2450: the filter keys stay on one line; the row scrolls sideways */
      .nfilt sw-segmented {
        --sw-seg-wrap: nowrap;
      }
      .srcbtn {
        position: relative;
        flex: none;
      }
      .srcbtn .rc .ic:last-child {
        font-size: var(--sw-fs-md);
        transition: transform var(--mm-motion) var(--mm-ease);
      }
      .srcbtn .rc[aria-expanded='true'] .ic:last-child {
        transform: rotate(180deg);
      }
      .srcbtn .pop {
        inset-block-start: calc(100% + 6px);
        inset-inline-end: 0;
        min-inline-size: 250px;
        /* the source filter's menu is never see-through (owner 2026-10-13): the opaque menu surface, nothing blurred behind it */
        background: var(--sw-menu-surface);
        -webkit-backdrop-filter: none;
        backdrop-filter: none;
      }
      .nbody {
        flex: 1;
        overflow: auto;
        padding: 0 10px 18px;
        display: flex;
        flex-direction: column;
        gap: 4px;
        scrollbar-width: thin;
        overscroll-behavior: contain;
      }
      .nbody > * {
        flex-shrink: 0;
      }
      .gh {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 14px 10px 6px;
        font-size: var(--sw-fs-sm);
        font-weight: 600;
        color: var(--dv-text-3);
        letter-spacing: 0.02em;
      }
      .gh:first-child {
        padding-block-start: 4px;
      }
      .gh i {
        flex: 1;
        block-size: 1px;
        background: var(--dv-border);
      }
      /* OVERLAY-FADE-2520 (question C a): the "requires approval" heading is text - the danger TEXT token (light #b91c1c, dark #ff8a82:
         >= 4.5:1 on the menu surface); the severity fill colour read 3.76:1. The siren keeps the severity colour (a graphic, 3:1 is enough). */
      .gh.pin {
        color: var(--sw-danger-text);
      }
      .gh.pin .ic {
        color: var(--nt-sev-critical);
      }
      .gh .ic {
        font-size: var(--sw-fs-md);
      }
      .more-btn {
        align-self: center;
        margin-block-start: 8px;
      }
      .nfoot {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 10px 16px 14px;
        border-block-start: 1px solid var(--dv-border);
        flex: none;
      }
      :host([data-presentation='bottom_sheet']) .nfoot {
        padding-block-end: 16px;
      }
      .nfoot .btn {
        flex: 1;
      }
      .skrow {
        display: grid;
        grid-template-columns: 4px 40px minmax(0, 1fr);
        gap: 12px;
        align-items: center;
        min-block-size: var(--nt-row-min);
        padding: 10px 10px;
      }
      .skrow .skl:first-child {
        block-size: 48px;
        border-radius: var(--sw-r-2xs);
      }
      .skrow .skl:nth-child(2) {
        inline-size: 40px;
        block-size: 40px;
        border-radius: 50%;
      }
      .skrow .ln {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .skrow .ln .skl {
        block-size: 12px;
      }
      .statebox {
        padding-block: 56px;
      }
      /* the door confirmation (CR §9) is a sibling of the sheet: a fixed element inside a backdrop-filtered parent would be clipped by it */
      .dlg {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .dlg .dh3 {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .dlg .dh3 .ring {
        inline-size: 46px;
        block-size: 46px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        background: var(--dv-warning-soft);
        color: var(--dv-warning);
        font-size: var(--sw-fs-3xl);
        flex: none;
      }
      .dlg .dh3 .ring.ok {
        background: var(--dv-success-soft);
        color: var(--dv-success);
      }
      .dlg .dh3 .ring.info {
        background: var(--dv-surface-2);
        color: var(--dv-text-2);
      }
      .dlg .dh3 .ring.bad {
        background: var(--dv-danger-soft);
        color: var(--dv-danger);
      }
      .dlg h3 {
        margin: 0;
        font-size: var(--sw-fs-xl);
        font-weight: 700;
        letter-spacing: -0.01em;
        line-height: 1.3;
      }
      .dlg .who {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: var(--sw-fs-sm);
        color: var(--dv-text-2);
      }
      .dlg .who .ic {
        font-size: var(--sw-fs-md);
        color: var(--dv-success);
      }
      .acts {
        display: flex;
        gap: 8px;
        flex: 1;
      }
      .acts .btn {
        flex: 1;
        min-block-size: 46px;
      }
      .toast {
        position: absolute;
        z-index: 8;
        inset-inline: 0;
        margin-inline: auto;
        inline-size: max-content;
        max-inline-size: calc(100% - 24px);
        inset-block-end: 78px;
        background: var(--sw-toast-bg);
        -webkit-backdrop-filter: var(--sw-perf-blur, blur(20px));
        backdrop-filter: var(--sw-perf-blur, blur(20px));
        color: var(--sw-toast-text);
        padding: 11px 20px 11px 16px;
        border-radius: var(--sw-r-pill);
        border: 1px solid color-mix(in srgb, var(--sw-toast-text) 12%, transparent);
        font-size: var(--sw-fs-base);
        font-weight: 500;
        box-shadow: var(--sw-shadow-3);
        display: flex;
        gap: 9px;
        align-items: center;
        animation: mm-pop var(--mm-motion) var(--mm-ease);
      }
      .toast .ic {
        color: var(--sw-product-success);
        font-size: var(--sw-fs-lg);
      }
      .toast.bad .ic {
        color: var(--sw-product-danger);
      }
      .nh .x:focus-visible,
      .nh .back:focus-visible,
      .gh:focus-visible {
        outline: 2px solid var(--dv-focus);
        outline-offset: 2px;
      }
      .nh .x:hover,
      .nh .back:hover {
        background: var(--dv-surface-2);
      }
      /* the empty state: a ring, one line, nothing to do */
      .statebox {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
        text-align: center;
        color: var(--dv-text-2);
      }
      .statebox .ring {
        inline-size: 64px;
        block-size: 64px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        background: var(--dv-surface-3);
        color: var(--dv-text-3);
      }
      .statebox b {
        font-size: var(--sw-fs-lg);
        color: var(--dv-text);
      }
      .statebox p {
        margin: 0;
        font-size: var(--sw-fs-sm);
      }
      @media (prefers-reduced-motion: reduce) {
        /* the host too: its delayed visibility (--mm-motion, a literal 240 ms in the glass layer) kept the closed, click-through layer visible */
        :host,
        .panel,
        :host([open]) .panel {
          transition: none;
        }
        .dlg,
        .toast {
          animation: none;
        }
      }
    `,
  ];

  connectedCallback() {
    super.connectedCallback();
    void applyNotifyGlass(this);
    this.phone = this.phoneMq.matches;
    this.phoneMq.addEventListener('change', this.onMq);
    this.stop = notifyStore.subscribe((s) => (this.st = s));
    this.st = notifyStore.state;
    window.addEventListener('keydown', this.onKey);
  }
  disconnectedCallback() {
    this.phoneMq.removeEventListener('change', this.onMq);
    window.removeEventListener('keydown', this.onKey);
    removeLayer(this);
    this.stop?.();
    window.clearInterval(this.tickTimer);
    window.clearTimeout(this.toastTimer);
    super.disconnectedCallback();
  }
  private onMq = () => (this.phone = this.phoneMq.matches);

  protected willUpdate(changed: Map<string, unknown>) {
    if (changed.has('open')) {
      if (this.open) {
        this.toggleAttribute('data-was-open', true); // from now on a close keeps the panel visible while it slides away
        void applyNotifyGlass(this); // the installation's scheme (devices.scheme): the element exists before the session is known
        this.filter = 'all';
        this.category = null;
        this.srcMenu = false;
        this.detailId = null;
        this.door = DOOR_OPEN_IDLE;
        this.pushHelp = null;
        this.deepDone = false;
        void notifyStore.load();
        if (this.detailChunk === 'failed') this.detailChunk = 'idle'; // a new open tries the detail's chunk once more
        window.clearInterval(this.tickTimer);
        this.tickTimer = window.setInterval(() => notifyStore.tick(), 30_000);
      } else {
        window.clearInterval(this.tickTimer);
        this.pushHelp = null; // RECORDER-ALERT-LINK-2630: the steps close with the centre
      }
    }
    // the detail's chunk is asked for as soon as the center is open (long before a press); a failed one is not asked for again here (a
    // render loop of failed fetches) - the next open does
    if (this.open && this.detailChunk !== 'failed') this.askDetail();
    // the deep link of a push (#/doors/<id>?confirm=<notification id>): the row's detail, and the door confirmation when asked for
    if (this.open && this.focusId && !this.deepDone && this.st.phase === 'ready') {
      this.deepDone = true;
      const row = this.st.rows.find((n) => n.id === this.focusId);
      if (!row) this.say(tr('ההתראה כבר לא זמינה'), true);
      else {
        this.detailId = row.id;
        if (this.confirmDoor) this.door = reduceDoorOpen(DOOR_OPEN_IDLE, { type: 'press', notification: row });
      }
    }
  }
  /** REVIEW-2600C M3: start the detail's chunk once; its outcome is drawn (loading, the detail, or the failed state). */
  private askDetail(): void {
    if (this.detailChunk === 'ok' || this.detailChunk === 'loading') return;
    this.detailChunk = 'loading';
    void loadDetail().then((ok) => (this.detailChunk = ok ? 'ok' : 'failed'));
  }

  protected updated(changed: Map<string, unknown>) {
    syncLayer(this, this.open, NO_TRAP); // CR-MODAL-STACK-B-2442: the open centre is a layer of the shared modal stack
    this.toggleAttribute('data-phone', this.phone);
    this.setAttribute('data-presentation', centerPresentation({ center_layout: this.st.layout }, this.phone));
    if (changed.has('open') && this.open) requestAnimationFrame(() => this.renderRoot.querySelector<HTMLElement>('.panel')?.focus({ preventScroll: true }));
    if (changed.has('door') && this.door.phase === 'confirm') void notifyStore.me().then((n) => (this.doorWho = n));
  }

  private onKey = (e: KeyboardEvent) => {
    if (!this.open) return;
    if (this.srcMenu && menuArrow(e, this.renderRoot.querySelector('[data-source-menu]'))) {
      e.preventDefault();
      return;
    }
    if (e.key !== 'Escape') return;
    if (!takesEscape(this, e)) return; // CR-MODAL-STACK-B-2442: a layer above the centre (the door dialog, a confirmation) takes the key
    e.stopPropagation();
    if (this.door.phase === 'confirm' || this.door.phase === 'step_up') this.door = reduceDoorOpen(this.door, { type: 'cancel' });
    else if (this.door.phase === 'done' || this.door.phase === 'failed') this.door = reduceDoorOpen(this.door, { type: 'dismiss' });
    else if (this.door.phase === 'sending') return; // a command is on its way: nothing closes it
    else if (this.srcMenu) this.toggleSourceMenu();
    else if (this.detailId) this.detailId = null;
    else this.close();
  };

  private close() {
    this.dispatchEvent(new CustomEvent('close', { bubbles: true, composed: true }));
  }
  /** The source menu: opened, it takes the focus on its first item (arrow keys move, Escape closes it and returns to the button). */
  private toggleSourceMenu() {
    this.srcMenu = !this.srcMenu;
    void this.updateComplete.then(() => this.renderRoot.querySelector<HTMLElement>(this.srcMenu ? '[data-source-menu] [role^="menuitem"]' : '[data-source-filter]')?.focus({ preventScroll: true }));
  }
  private go(href: string) {
    this.dispatchEvent(new CustomEvent('navigate', { detail: { href }, bubbles: true, composed: true }));
  }
  private say(text: string, bad = false) {
    this.toast = { text, bad };
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => (this.toast = null), 3500);
  }
  private row(id: string | null): Notification | undefined {
    return id ? this.st.rows.find((n) => n.id === id) : undefined;
  }

  // ---------------------------------------------------------------------------------------------- actions

  private openRow(id: string) {
    this.detailId = id;
    const n = this.row(id);
    if (n && n.me.read_at === null) void notifyStore.read(id);
  }
  private async doAction(id: string, action: RowAction | DetailAction) {
    const n = this.row(id);
    if (!n) return;
    if (action === 'read') return void notifyStore.read(id);
    if (action === 'open') {
      if (n.me.read_at === null) void notifyStore.read(id);
      if (n.link) this.go(n.link);
      return;
    }
    if (action === 'door') {
      this.door = reduceDoorOpen(this.door, { type: 'press', notification: n });
      return;
    }
    if (action === 'push_help') {
      // RECORDER-ALERT-LINK-2630: the push-setup steps of the row's recorder, in place over the centre (any reader of the row: the dialog
      // itself shows the values only to the system administrator, on a press, and tells anyone else to ask for them)
      const target = pushHelpOfNotification(n);
      if (!target) return;
      if (n.me.read_at === null) void notifyStore.read(id);
      const ok = await loadPushHelp();
      if (ok) this.pushHelp = target;
      else this.say(`${tr('ההסבר לא נטען')} · ${tr('רעננו את הדף ונסו שוב')}`, true);
      return;
    }
    const err = action === 'ack' ? await notifyStore.ack(id) : await notifyStore.snooze(id, action === 'snooze' ? 60 : 'until_morning');
    if (err) this.say(err, true);
    else this.say(action === 'ack' ? tr('ההתראה אושרה') : action === 'snooze' ? tr('הושתק לשעה') : tr('הושתק עד הבוקר'));
  }

  private async doorConfirm() {
    this.door = reduceDoorOpen(this.door, { type: 'confirm' });
    await this.doorRun();
  }
  private async doorRun() {
    const done = await runDoorOpen(notify(), this.door, (s) => (this.door = s));
    this.door = done;
  }
  private async doorStepUp() {
    // CR-011's step-up sheet is not part of the frontend yet: the request goes out as an event (the future sheet answers it); the demo's mock completes it itself
    window.dispatchEvent(new CustomEvent('sw-step-up-needed', { detail: { origin: 'notification' } }));
    if (!(await import('../api/session')).isApi()) (await import('../api/notifications-mock')).notifyMock().completeStepUp();
    this.door = reduceDoorOpen(this.door, { type: 'step_up_done' });
    await this.doorRun();
  }

  /** ✕ / Escape / the scrim on the door dialog: cancel a question, dismiss a result; a command on its way is never closed. */
  private doorCloseRequest() {
    const p = this.door.phase;
    if (p === 'confirm' || p === 'step_up') this.door = reduceDoorOpen(this.door, { type: 'cancel' });
    else if (p === 'done' || p === 'failed') this.door = reduceDoorOpen(this.door, { type: 'dismiss' });
  }

  // ---------------------------------------------------------------------------------------------- render

  private renderDoorDialog() {
    const d = this.door;
    if (d.phase === 'idle' || !d.door) return nothing;
    const name = d.door.name;
    const sending = d.phase === 'sending';
    let ring = 'doorOpen';
    let ringCls = '';
    let head = doorOpenQuestion(name);
    let body: unknown = html`<div class="who">${nIcon('check')}${tr('מחובר כ־{name} · הפתיחה נרשמת ביומן', { name: this.doorWho || '—' })}</div>`;
    let acts: unknown = html`<button type="button" class="btn quiet" data-door-cancel @click=${() => (this.door = reduceDoorOpen(d, { type: 'cancel' }))}>${tr('ביטול')}</button>
      <button type="button" class="btn door" data-door-confirm ?disabled=${sending} @click=${() => void this.doorConfirm()}>${nIcon(sending ? 'refresh' : 'doorOpen')}${sending ? tr('פותח…') : tr('פתח דלת')}</button>`;
    if (d.phase === 'step_up') {
      head = tr('נדרש אימות נוסף');
      ring = 'lock';
      body = nothing;
      acts = html`<button type="button" class="btn quiet" data-door-cancel @click=${() => (this.door = reduceDoorOpen(d, { type: 'cancel' }))}>${tr('ביטול')}</button>
        <button type="button" class="btn door" data-door-stepup @click=${() => void this.doorStepUp()}>${nIcon('shield')}${tr('אימות')}</button>`;
    } else if (d.phase === 'done' || d.phase === 'failed') {
      // DOOR-RESULT-2630: the tone of what the answer says - green only for a success, amber (the ring's own colour) for an outcome that is
      // not known, red for a refusal
      const tone = d.tone ?? (d.phase === 'done' ? 'ok' : 'err');
      head = d.text ?? '';
      ring = tone === 'ok' ? 'check' : tone === 'info' ? 'doorOpen' : 'warning';
      ringCls = tone === 'ok' ? 'ok' : tone === 'err' ? 'bad' : tone === 'info' ? 'info' : ''; // info: a release only "received" - neutral
      body = nothing;
      acts = html`<button type="button" class="btn" data-door-close @click=${() => (this.door = reduceDoorOpen(d, { type: 'dismiss' }))}>${tr('סגור')}</button>`;
    }
    // DIALOG-DRAWER-ONE-2439 (owner round 33, Q-DES-8A): the door confirmation is the system's one dialog (sw-dialog: the scrim, the opaque
    // box, the door's name and the close button on top, the actions on the bottom, focus trap, focus return). A close request (✕, Escape,
    // the scrim) is cancelled and answered by the door flow itself: it cancels a question, dismisses a result, and does nothing while the
    // command is on its way.
    return html`<sw-dialog open heading=${name} data-door-dialog=${d.phase} data-door-outcome=${d.outcome ?? nothing} ?locked=${sending} @beforeclose=${(e: Event) => { e.preventDefault(); this.doorCloseRequest(); }}>
        <div class="dlg"><div class="dh3"><span class=${classMap({ ring: true, [ringCls]: !!ringCls })}>${nIcon(ring)}</span><h3 id="door-h" data-door-text>${head}</h3></div>
        ${body}</div>
        <div slot="footer" class="acts">${acts}</div>
      </sw-dialog>`;
  }

  /** "המסירה לטלפון נכשלה · התראה אחת / 3 התראות" (the contract helper's text reads "1 התראות"). */
  private failedText(): string {
    const n = this.st.rows.filter(hasDeliveryProblem).length;
    return `${tr('המסירה לטלפון נכשלה')} · ${n === 1 ? tr('התראה אחת') : tr('{n} התראות', { n })}`;
  }

  private renderBanners() {
    const s = this.st;
    const list = centerBanners({ settings: s.settings, now: s.now, tz: s.tz, support: s.support, registeredHere: s.registeredHere, rows: s.rows });
    if (!list.length) return nothing;
    return html`<div class="nbars" data-center-banners>${list.map((b) => html`<div class="bnr ${b.kind}" data-banner=${b.kind}>${nIcon(b.kind === 'quiet' ? 'moon' : b.kind === 'push' ? 'bellOff' : 'warning')}<span>${b.kind === 'failed' ? this.failedText() : b.text}</span>
      ${b.kind === 'push' ? html`<button type="button" class="btn sm" data-banner-act @click=${() => this.go(SETTINGS_HREF)}>${tr('איך מפעילים')}</button>` : nothing}
      ${b.kind === 'failed' ? html`<button type="button" class="btn sm" data-banner-act @click=${() => this.go(`${SETTINGS_HREF}?section=log`)}>${tr('פרטים')}</button>` : nothing}</div>`)}</div>`;
  }

  private renderFilters() {
    const s = this.st;
    const c = filterCounts(s.rows, s.now);
    const opts = sourceOptions(s.rows);
    const seg = (f: InboxFilter, label: string, n?: number) => ({ value: f, label, count: n !== undefined && n > 0 ? String(n) : undefined, attrs: { 'data-filter': f } });
    return html`<div class="nfilt" data-center-filters>
      <sw-segmented label=${tr('סינון')} value=${this.filter} @change=${(e: CustomEvent<SegmentedChange>) => (this.filter = e.detail.value as InboxFilter)}
        .options=${[seg('all', tr('הכל')), seg('unread', tr('לא נקראו'), c.unread), seg('critical', tr('קריטי'), c.critical)]}></sw-segmented>
      <div class="srcbtn"><button type="button" class=${classMap({ rc: true, on: this.category !== null })} data-source-filter aria-haspopup="menu" aria-expanded=${String(this.srcMenu)} @click=${() => this.toggleSourceMenu()}>${nIcon('filter')}${this.category ? CATEGORY_LABEL[this.category] : tr('מקור')}${nIcon('chevronDown')}</button>
        ${this.srcMenu ? html`<div class="pop" role="menu" data-source-menu>
          <button type="button" role="menuitemradio" aria-checked=${String(this.category === null)} data-source-opt="all" @click=${() => { this.category = null; this.srcMenu = false; }}>${nIcon('list')}${tr('כל המקורות')}<span class="cnt n">${s.rows.length}</span></button>
          ${opts.map((o) => html`<button type="button" role="menuitemradio" aria-checked=${String(this.category === o.category)} data-source-opt=${o.category} @click=${() => { this.category = o.category; this.srcMenu = false; }}>${nIcon(o.icon)}${o.label}<span class="cnt n">${o.count}</span></button>`)}
        </div>` : nothing}</div>
    </div>`;
  }

  private renderList() {
    const s = this.st;
    if (s.phase === 'loading' || s.phase === 'idle') {
      return html`<div class="nbody" data-center-state="loading" aria-busy="true">${[0, 1, 2, 3, 4].map(() => html`<div class="skrow"><span class="skl"></span><span class="skl"></span><span class="ln"><span class="skl" style="inline-size:55%"></span><span class="skl" style="inline-size:35%"></span></span></div>`)}</div>`;
    }
    if (s.phase === 'error') {
      return html`<div class="nbars" data-center-state="error"><div class="errbar" role="alert">${nIcon('warning')}<span>${s.error || tr('לא ניתן לטעון התראות')}</span><button type="button" class="btn sm" data-center-retry @click=${() => void notifyStore.load()}>${nIcon('refresh')}${tr('נסה שוב')}</button></div></div>`;
    }
    const rows = visibleRows(s.rows, this.filter, this.category, s.now);
    if (!rows.length) {
      const empty = s.rows.length === 0;
      return html`<div class="nbody" data-center-state="empty"><div class="statebox"><span class="ring">${nIcon(empty ? 'bell' : 'filter', 32)}</span><b>${tr('אין התראות')}</b>${empty ? html`<p>${s.settings ? tr('{n} הימים האחרונים', { n: s.settings.retention_days }) : tr('הכול רגוע')}</p>` : nothing}</div></div>`;
    }
    const lay = layoutInbox(rows, s.now, s.tz);
    this.settle.sync([...lay.pinned, ...lay.days.flatMap((g) => g.rows)].map((n) => n.id), `${this.filter}|${this.category ?? ''}`);
    const row = (n: Notification) => html`<notify-row .n=${n} .now=${s.now} .tz=${s.tz} .areas=${s.areas} ?selected=${this.detailId === n.id} @row-open=${(e: CustomEvent<{ id: string }>) => this.openRow(e.detail.id)} @row-action=${(e: CustomEvent<{ id: string; action: RowAction; press: Event }>) => {
      if (this.settle.late(e.detail.id, e.detail.press)) e.preventDefault();
      else void this.doAction(e.detail.id, e.detail.action);
    }}></notify-row>`;
    const rowsOf = (list: readonly Notification[]) => repeat(list, (n) => n.id, row);
    return html`<div class="nbody" data-center-state="ready" data-center-list>
      ${lay.pinned.length ? html`<div class="gh pin" data-group="pinned">${nIcon('siren')}${tr('דורש אישור')}<i></i></div>${rowsOf(lay.pinned)}` : nothing}
      ${repeat(lay.days, (g) => g.key, (g) => html`<div class="gh" data-group=${g.key}><span>${g.label}</span><i></i></div>${rowsOf(g.rows)}`)}
      ${s.nextBefore ? html`<button type="button" class="btn sm more-btn" data-center-more @click=${() => void notifyStore.loadMore()}>${tr('טען עוד')}</button>` : nothing}
    </div>`;
  }

  private renderListView() {
    const s = this.st;
    const c = filterCounts(s.rows, s.now);
    const err = s.phase === 'error';
    return html`
      <div class="nh"><div class="tx"><h3>${tr('התראות')}${s.phase === 'ready' && c.unread > 0 ? html`<span class="cnt n" data-center-unread>${c.unread}</span>` : nothing}</h3>${s.phase === 'ready' ? html`<small data-center-sub>${subtitleText(s.rows.length, s.settings?.retention_days ?? null)}</small>` : nothing}</div>
        <button type="button" class="btn quiet sm" data-center-readall ?disabled=${err || c.unread === 0} @click=${() => void notifyStore.readAll()}>${nIcon('checkAll')}${tr('הכל נקרא')}</button>
        <button type="button" class="x" data-center-close aria-label=${tr('סגור')} title=${tr('סגור')} @click=${() => this.close()}>${nIcon('close')}</button></div>
      ${this.renderBanners()}
      ${this.renderFilters()}
      ${this.renderList()}
      <div class="nfoot"><button type="button" class="btn full" data-center-settings @click=${() => this.go(SETTINGS_HREF)}>${nIcon('settings')}${tr('הגדרות התראות')}</button></div>`;
  }

  private renderDetailView(n: Notification) {
    const s = this.st;
    const chunk = this.detailChunk === 'ok' || customElements.get('notify-detail') ? 'ok' : this.detailChunk;
    return html`
      <div class="nh"><button type="button" class="back" data-detail-back aria-label=${tr('חזרה לרשימה')} title=${tr('חזרה')} @click=${() => (this.detailId = null)}>${nIcon('chevronBack')}</button>
        <span class="crumb tx" data-detail-crumb>${CATEGORY_LABEL[n.category]}</span>
        <button type="button" class="x" data-center-close aria-label=${tr('סגור')} title=${tr('סגור')} @click=${() => this.close()}>${nIcon('close')}</button></div>
      ${chunk === 'ok'
        ? html`<notify-detail .n=${n} .now=${s.now} .tz=${s.tz} .areas=${s.areas} .esc=${s.settings?.escalation ?? null} .snapshot=${n.has_snapshot ? notify().snapshotUrl(n.id) : null}
        @detail-action=${(e: CustomEvent<{ id: string; action: DetailAction }>) => void this.doAction(e.detail.id, e.detail.action)}></notify-detail>`
        : chunk === 'failed'
          ? html`<sw-state-panel compact state="error" data-detail-chunk-failed heading=${tr('לא ניתן להציג את הפרטים')} hint=${tr('רעננו את הדף ונסו שוב')} actionLabel=${tr('רענן את הדף')} @action=${reloadPage}></sw-state-panel>`
          : html`<sw-state-panel compact state="loading" data-detail-chunk-loading></sw-state-panel>`}`;
  }

  render() {
    const n = this.row(this.detailId);
    return html`<div class="scrim" data-center-scrim @click=${() => this.close()}></div>
      <div class="panel" role="dialog" aria-modal="true" aria-label=${tr('מרכז התראות')} tabindex="-1" data-notify-center ?inert=${!this.open}>
        <span class="grab" aria-hidden="true"></span>
        <div class="inner">${n ? this.renderDetailView(n) : this.renderListView()}</div>
        ${this.toast ? html`<div class="toast ${this.toast.bad ? 'bad' : ''}" role="status" data-center-toast>${nIcon(this.toast.bad ? 'warning' : 'check')}${this.toast.text}</div>` : nothing}
      </div>
      ${this.renderDoorDialog()}
      ${this.pushHelp ? html`<recorder-push-help open recorder-id=${this.pushHelp.id} name=${this.pushHelp.name} data-center-push-help=${this.pushHelp.id} @close=${(e: Event) => {
        // the inner sw-dialog's own `close` is bubbles + composed: past this host it would reach the shell's `@close` on the centre
        // and close the centre with the steps (the door dialog avoids it with `beforeclose`); the steps close alone
        e.stopPropagation();
        this.pushHelp = null;
      }}></recorder-push-help>` : nothing}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'notify-center': NotifyCenter;
  }
}

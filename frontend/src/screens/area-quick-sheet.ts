import { LitElement, html, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { repeat } from 'lit/directives/repeat.js';
import '../components/sw-icon';
import '../components/sw-button';
import '../components/sw-toggle';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import './devices-camera-card';
import type { IconName } from '../components/sw-icon';
import { deepFocusables } from '../components/sw-drawer';
import { holdsTab, removeLayer, syncLayer, takesEscape } from '../components/modal-stack';
import { lockScrollChain } from '../components/scroll-lock';
import { can, canAnywhere, isApi } from '../api/session';
import { ApiError } from '../api/client';
import { fmtTime, subscribeHa } from '../api/ha';
import { getDevicesArea, isDimmable, type CardId, type DeviceArea, type DeviceAreaDetail, type DeviceRow } from '../api/devices';
import type { BulkKind } from '../api/device-bulk';
import { activateScene, automations, mapAutomationError, type Item } from '../api/automations';
import { runConfirmed } from '../api/run-confirm';
import { physicalOutcome } from '../api/physical-outcome';
import { TapOnce } from '../components/tap-once';
import { askRun } from './run-confirm-ask';
import { HOME_SCREEN_DEFAULT, loadHomeScreen, type HomeScreenOptions, type PopupAlert } from '../api/home-screen';
import { EMPTY_LAYOUT, POPUP_ITEM_SECTIONS, isVersionConflict, savePopupLayout, type PopupLayout } from '../api/popup-layout';
import { invalidateSettings } from '../api/prefs';
import { getAreaPresence, type AreaPresence } from '../api/building-presence'; // AREA-PRESENCE-LINE-2351 (owner 02.11, round 14)
import { POLL_MS as PRESENCE_POLL_MS, quickSheetPresence, type AreaLineView } from '../api/building-presence-logic';
import { BP } from '../i18n/building-presence';
import { listSchedules, type Schedule } from '../api/schedules';
import { EVENT_LABEL, listEvents, type VmsEvent } from '../api/events';
import { bidi, ltrNum } from '../i18n/bidi';
import { counted } from '../i18n/core';
import { hs, type HsKey } from '../i18n/home-screen';
import { deg, DeviceControls, EQUIPMENT_DOMAINS, rowLabel } from './devices-controls';
import {
  EditRow, buildLayout, editItems, editSections, hiddenCount, isAlarming, isTechnical, layoutFor, moveTo, nothingVisible, shownItems, shownSections, toggleItem, toggleSection, withItemOrder, withSectionOrder,
} from './area-quick-edit-logic';
import {
  CLOSE_MS, OPEN_MS, SPRING_FLICK, SPRING_OPEN, controllableRows, detentHeight, dragOffset, flipFrom, flipTransform, peekSections, releaseDetent, sectionsFor, sensorRows,
  sideSectionsAllowed, springLinear, type Box, type Detent, type QuickMode, type QuickSection,
} from './area-quick-logic';
import { FrameCoalescer } from '../components/frame-coalescer';
import { areaEntityIds, Memo2, NO_EXTRA, presenceWho, ReloadThrottle, routeDevicePush, sensorValueText } from './devices-shared'; // CR-G1-HOME-AREA-2440 (06:DUP-10)
import { areaQuickSheetStyles } from './area-quick-sheet-css';
import { tr } from '../i18n/msg/devices';

const reducedMotion = () => {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
};

/** The element that really holds focus (through nested roots). */
function deepActive(): HTMLElement | null {
  let a: Element | null = document.activeElement;
  while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement;
  return a as HTMLElement | null;
}

/** CR-HOME-RELOAD-2436 (06:HOME-1 b): pushes are throttled, not debounced (as devices-shared.ts REFRESH_WINDOW_MS): the first push opens
 * this window, every push inside it rides the same reload, so a busy site still refreshes the sheet about this often instead of never. */
export const SHEET_RELOAD_WINDOW_MS = 400;

const SECTION_LABEL: Record<Exclude<QuickSection, 'quick'>, HsKey> = {
  lighting: 'qcSecLighting', switches: 'qcSecSwitches', climate: 'qcSecClimate', heating: 'qcSecHeating', covers: 'qcSecCovers', media: 'qcSecMedia', sensors: 'qcSecSensors',
  cameras: 'qcSecCameras', scenes: 'qcSecScenes', schedules: 'qcSecSchedules', events: 'qcSecEvents',
};
const SECTION_ICON: Record<Exclude<QuickSection, 'quick'>, IconName> = {
  lighting: 'light', switches: 'bolt', climate: 'snow', heating: 'flame', covers: 'layers', media: 'play', sensors: 'sensor', cameras: 'camera', scenes: 'sparkle', schedules: 'clock', events: 'history',
};

/**
 * AREAPOPUP-297 (round 4, owner requirement 2026-10-27): the area quick-control pop-up. Pressing an area on the home screen (a tile, a
 * card row, a tree row) or a neighbouring area on the area screen's plan opens it over the page with fast control of everything in
 * the area - the quick strip (the area's bulk actions), the devices a person may control (the SAME controls as the area screen,
 * devices-controls.ts: optimistic, confirmed by the reported state, rolled back on timeout), its sensors, cameras, scenes, schedules
 * and recent events - and it can grow to a larger view.
 *
 * Three shapes, all drawn through the semantic tokens (so every skin dresses it, no skin rule of its own):
 *   - `drawer` (the installation's default, home.screen.desktop_area): a side panel at the inline start; "expand" widens it to two columns;
 *   - `popup`: a centred pop-up that grows out of the pressed element (a FLIP from its rectangle) and shrinks back into it;
 *   - `sheet` (a phone): a bottom sheet with three detents - peek, half, full - dragged by the grabber or the head; a release projects the
 *     finger's momentum to the nearest detent, past the peek it closes, above the full height it rubber-bands.
 * The motion is a spring (Apple's damping 1.0 / response 0.36, sampled into a CSS `linear()` easing so the compositor runs it), every
 * transition retargets from where the panel is (a second press, Escape mid-open, a drag released early), and `prefers-reduced-motion`
 * keeps only a short cross-fade. Accessibility: role dialog, focus moves in and is trapped, Escape and the scrim close, focus returns
 * to the opener, the page behind stops scrolling. Events: `close`, `area-bulk` (detail: { kind, position? } - the host's confirmation
 * dialog sends it, the server authorises it again), `open-screen` (the area's own screen).
 */
@customElement('area-quick-sheet')
export class AreaQuickSheet extends LitElement {
  @property({ attribute: false }) area: DeviceArea | null = null;
  @property() floorName = '';
  /** PRESENCE-COMPACT-2310 (answer 4): the room's occupancy as one quiet part of the sub-line, after the floor and the temperature; null = none. */
  @property({ attribute: false }) presence: { text: string; tone: 'ok' | 'clear' | 'unknown' } | null = null;
  @property() icon: IconName = 'home';
  @property({ reflect: true }) mode: QuickMode = 'drawer';
  @property({ type: Boolean, reflect: true }) open = false;
  /** The pressed element's rectangle (viewport): the pop-up grows out of it. */
  @property({ attribute: false }) origin: Box | null = null;
  /** The caller may start a bulk action on this area (the quick strip). */
  @property({ type: Boolean }) canBulk = false;
  @property({ type: Boolean }) offline = false;

  @state() private expanded = false;
  @state() private detent: Detent = 'half';
  @state() private detail: DeviceAreaDetail | null = null;
  @state() private error = '';
  @state() private scenes: Item[] = [];
  @state() private schedules: Schedule[] = [];
  @state() private events: VmsEvent[] = [];
  @state() private sceneBusy = '';
  private readonly taps = new TapOnce();
  /** FIX-FE2-2570 (FE2-01): the answer to the last scene press (null = none yet). */
  @state() private sceneNote: { text: string; bad: boolean; warn?: boolean } | null = null;
  /** AREA-PRESENCE-LINE-2351 (owner 02.11, round 14): the area's presence line, as on the area screen (null = not read / not permitted). */
  @state() private areaPres: AreaPresence | null = null;
  private presTimer = 0;
  // AREAEDIT-2290: the installation's pop-up layout and the editor (managers only; the server stays the authority)
  @state() private opts: HomeScreenOptions = HOME_SCREEN_DEFAULT;
  @state() private editing = false;
  @state() private draft: PopupLayout = EMPTY_LAYOUT;
  @state() private applyTo: 'area' | 'site' = 'area';
  @state() private alertDraft: PopupAlert = 'show';
  @state() private openSec: string | null = null;
  @state() private moreItems = false;
  @state() private confirmReset = false;
  @state() private saving = false;
  @state() private saveError = '';
  @state() private conflict = false;
  private edDrag: { list: string; id: string; pid: number } | null = null;

  private ctl = new DeviceControls(this, () => this.scheduleReload());
  private opener: HTMLElement | null = null;
  private releaseScroll: (() => void) | null = null;
  private stopHa: (() => void) | null = null;
  /** CR-G1-HOME-AREA-2440 (06:DUP-10): the throttle shared with the home and the area screens (devices-shared.ts ReloadThrottle). */
  private readonly reloads = new ReloadThrottle(SHEET_RELOAD_WINDOW_MS, () => void this.reloadQuiet());
  /** CR-HOME-RELOAD-2436 (06:HOME-1 b): a quiet reload in flight, and a push during it (exactly one more reload after it). */
  private reloading = false;
  private reloadAgain = false;
  private loadSeq = 0;
  private drag: { y0: number; t0: number; id: number; base: number; last: number; lastT: number; v: number } | null = null;
  /** The last pointer sequence moved the sheet: its trailing click is not a tap. */
  private dragged = false;
  /** The close in flight came from the keyboard: focus goes back to the opener. */
  private closedByKey = false;
  private hideTimer = 0;
  /** CR-FE-NITS-2442 (06:TIMER-1): the one timer that ends a flick's spring (was an untracked timer per release). */
  private flickTimer = 0;

  static styles = areaQuickSheetStyles;

  connectedCallback() {
    super.connectedCallback();
    this.style.setProperty('--qc-spring', springLinear(SPRING_OPEN.response, SPRING_OPEN.bounce));
    this.style.setProperty('--qc-spring-flick', springLinear(SPRING_FLICK.response, SPRING_FLICK.bounce));
    this.style.setProperty('--qc-open-ms', `${OPEN_MS}ms`);
    this.style.setProperty('--qc-close-ms', `${CLOSE_MS}ms`);
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('resize', this.onResize);
  }

  disconnectedCallback() {
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('resize', this.onResize);
    removeLayer(this);
    this.resizeFrame.cancel();
    this.stopLive();
    this.releaseScroll?.();
    this.releaseScroll = null;
    window.clearTimeout(this.hideTimer);
    window.clearTimeout(this.flickTimer);
    this.flickTimer = 0;
    this.removeAttribute('data-flick');
    super.disconnectedCallback();
  }

  protected willUpdate(changed: PropertyValues<this>) {
    if (changed.has('area') && this.area) {
      const prev = changed.get('area') as DeviceArea | null | undefined;
      if (prev?.area_id !== this.area.area_id) {
        this.detail = null;
        this.areaPres = null;
        this.scenes = [];
        this.sceneNote = null;
        this.schedules = [];
        this.events = [];
        this.error = '';
        this.editing = false;
        this.confirmReset = false;
      }
    }
    if (changed.has('mode') || changed.has('open')) {
      if (this.mode === 'sheet' && this.editing) this.editing = false; // a resize to phone width closes the editor
      if (this.open && this.mode === 'sheet') this.expanded = false;
    }
  }

  protected updated(changed: PropertyValues<this>) {
    syncLayer(this, this.open); // CR-MODAL-STACK-B-2442: the open sheet is a layer of the shared modal stack
    this.toggleAttribute('data-expanded', this.expanded && this.mode !== 'sheet');
    this.toggleAttribute('data-editing', this.editing);
    this.toggleAttribute('data-ltr', getComputedStyle(this.parentElement ?? document.documentElement).direction === 'ltr');
    this.applyRest();
    // CR-HOME-RELOAD-2436 (06:HOME-1 b): the home screen passes a fresh area object after every tree refetch (its live counts, drawn from
    // `area` itself); only ANOTHER area reloads the body - the same area's own changes arrive by the pushes below
    const areaSwitched = changed.has('area') && (changed.get('area') as DeviceArea | null | undefined)?.area_id !== this.area?.area_id;
    if (changed.has('open') || (areaSwitched && this.open)) {
      if (this.open) this.onOpen(changed.has('open'));
      else if (changed.get('open') === true) this.onClose();
    }
  }

  // ------------------------------------------------------------------------------------------------ open / close

  private onOpen(fresh: boolean) {
    window.clearTimeout(this.hideTimer);
    if (fresh) {
      const a = deepActive();
      if (a && !this.contains(a)) this.opener = a;
      this.detent = 'half';
      this.placeAtOrigin();
      this.releaseScroll?.();
      this.releaseScroll = lockScrollChain(this);
      this.startLive();
      // the frame after the start transform painted: the panel springs to its place (a FLIP, a slide or a rise)
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (!this.open) return;
        this.toggleAttribute('data-shown', true); // the panel is in its resting place: the spring runs from the painted start

        void this.updateComplete.then(() => this.focusIn());
      }));
    }
    void this.load();
  }

  private onClose() {
    this.editing = false;
    this.confirmReset = false;
    this.toggleAttribute('data-shown', false);
    this.removeAttribute('data-flick');
    this.releaseScroll?.();
    this.releaseScroll = null;
    this.stopLive();
    // CR-HOME-RELOAD-2436 (06:HOME-1 c): once the close transition is over, the closed sheet lets go of the area's body (its camera cards
    // and lists unmount); a reopen inside CLOSE_MS clears this timer in onOpen and keeps the body
    window.clearTimeout(this.hideTimer);
    this.hideTimer = window.setTimeout(() => this.dropBody(), CLOSE_MS);
    const back = this.opener;
    this.opener = null;
    // focus returns to the opener after a KEYBOARD close (Escape, the grabber's keys); a pointer close (scrim, flick, the close button)
    // leaves focus alone - a programmatic focus after a tap counts as keyboard focus and opened the row's own focus summary on a phone
    const byKey = this.closedByKey;
    this.closedByKey = false;
    if (byKey && back?.isConnected) requestAnimationFrame(() => back.focus({ preventScroll: true }));
  }

  /** CR-HOME-RELOAD-2436 (06:HOME-1 c): a closed sheet keeps no area body; an answer still in flight is dropped (loadSeq). */
  private dropBody() {
    this.hideTimer = 0;
    if (this.open) return;
    ++this.loadSeq;
    this.detail = null;
    this.scenes = [];
    this.sceneNote = null;
    this.schedules = [];
    this.events = [];
    this.error = '';
  }

  /** The pop-up starts where the pressed element is (its rectangle moved and scaled onto the panel's resting box). */
  private placeAtOrigin() {
    if (this.mode !== 'popup') {
      this.style.removeProperty('--qc-from');
      return;
    }
    const o = this.origin;
    if (!o || reducedMotion()) {
      this.style.removeProperty('--qc-from');
      return;
    }
    const w = Math.min(this.expanded ? 1040 : 620, window.innerWidth - 32);
    const h = Math.min(window.innerHeight * 0.86, 900, Math.max(320, (this.detail ? 620 : 420)));
    const to: Box = { x: (window.innerWidth - w) / 2, y: (window.innerHeight - h) / 2, w, h };
    this.style.setProperty('--qc-from', flipTransform(flipFrom(o, to)));
  }

  /** The sheet's resting offset for its detent (a share of the viewport); the drawer and pop-up ignore it. */
  private applyRest() {
    if (this.mode !== 'sheet') return;
    const H = window.innerHeight;
    const rest = H - detentHeight(this.detent, H);
    this.style.setProperty('--qc-rest', `${rest}px`);
  }

  /** CR-FE-NITS-2442 (06:RESIZE-1): the sheet is placed again once per animation frame, and only while it is open. */
  private resizeFrame = new FrameCoalescer(() => {
    if (!this.open) return; // closed between the event and the frame
    this.applyRest();
    this.requestUpdate();
  });

  private onResize = () => {
    // a closed sheet has nothing to place: updated() places it (applyRest) when it opens
    if (this.open) this.resizeFrame.schedule();
  };

  close() {
    if (!this.open) return;
    this.open = false;
    this.dispatchEvent(new CustomEvent('close', { bubbles: true, composed: true }));
  }

  private onKey = (e: KeyboardEvent) => {
    if (!this.open) return;
    if (e.key === 'Escape') {
      // a nested confirmation (the host's bulk dialog) keeps Escape for itself
      const path = e.composedPath();
      if (path.some((n) => n instanceof Element && (n.tagName === 'SW-DIALOG' || n.tagName === 'DEVICES-BULK-DIALOG'))) return;
      if (!takesEscape(this, e)) return; // CR-MODAL-STACK-B-2442: a layer above the sheet takes the key, wherever focus is
      e.preventDefault();
      if (this.confirmReset) {
        this.confirmReset = false;
        return;
      }
      if (this.editing) {
        this.cancelEdit();
        return;
      }
      this.closedByKey = true;
      this.close();
      return;
    }
    if (e.key === 'Tab' && holdsTab(this)) this.trapTab(e);
  };

  private trapTab(e: KeyboardEvent) {
    const panel = this.renderRoot.querySelector('.panel');
    if (!panel) return;
    const all = deepFocusables(panel).filter((el) => !el.classList.contains('grab'));
    if (!all.length) {
      e.preventDefault();
      return;
    }
    const active = deepActive();
    const inside = active ? panel.contains(active) || this.contains(active) : false;
    const first = all[0];
    const last = all[all.length - 1];
    if (!inside) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus({ preventScroll: true });
    } else if (e.shiftKey && active === first) {
      e.preventDefault();
      last.focus({ preventScroll: true });
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus({ preventScroll: true });
    }
  }

  private focusIn() {
    const panel = this.renderRoot.querySelector('.panel');
    if (!panel || !this.open) return;
    const active = deepActive();
    if (active && panel.contains(active)) return;
    const all = deepFocusables(panel).filter((el) => !el.classList.contains('grab'));
    (all.find((el) => el.hasAttribute('data-qc-close')) ?? all[0])?.focus({ preventScroll: true });
  }

  // ------------------------------------------------------------------------------------------------ expand / detents

  private toggleExpand() {
    if (this.mode === 'sheet') {
      this.detent = this.detent === 'full' ? 'half' : 'full';
      return;
    }
    this.expanded = !this.expanded;
  }

  /** A single tap on the grabber steps through the detents (WCAG 2.2: a pointer alternative to the drag); the keys do the same. */
  private onGrabClick() {
    if (this.mode !== 'sheet' || this.drag) return;
    if (this.dragged) {
      this.dragged = false; // the click that follows a real drag is the drag, not a tap
      return;
    }
    this.detent = this.detent === 'peek' ? 'half' : this.detent === 'half' ? 'full' : 'peek';
  }

  private onGrabKey(e: KeyboardEvent) {
    if (this.mode !== 'sheet') return;
    if (e.key === 'ArrowUp') this.detent = this.detent === 'peek' ? 'half' : 'full';
    else if (e.key === 'ArrowDown') {
      if (this.detent === 'peek') {
        this.closedByKey = true;
        this.close();
      }
      else this.detent = this.detent === 'full' ? 'half' : 'peek';
    } else return;
    e.preventDefault();
  }

  // ------------------------------------------------------------------------------------------------ the sheet's drag

  private currentOffset(panel: HTMLElement): number {
    try {
      const m = new DOMMatrixReadOnly(getComputedStyle(panel).transform);
      return m.f;
    } catch {
      return window.innerHeight - detentHeight(this.detent, window.innerHeight);
    }
  }

  private onDown = (e: PointerEvent) => {
    if (this.mode !== 'sheet' || !this.open || this.drag) return;
    const control = 'button:not(.grab), a, input, select, textarea, [role="slider"], sw-button, sw-toggle, devices-camera-card';
    const path = e.composedPath();
    if (path.some((n) => n instanceof Element && n.matches(control))) return;
    // only the grabber and the head drag the sheet: a finger on the list scrolls the list
    if (!path.some((n) => n instanceof Element && (n.matches('header') || n.classList.contains('grab')))) return;
    const panel = e.currentTarget as HTMLElement;
    // interruptible: the drag starts from where the panel IS (mid-spring too), with the grab offset kept
    const base = this.currentOffset(panel);
    this.drag = { y0: e.clientY, t0: performance.now(), id: e.pointerId, base, last: e.clientY, lastT: performance.now(), v: 0 };
    try {
      panel.setPointerCapture(e.pointerId);
    } catch {
      /* no capture */
    }
    this.toggleAttribute('data-dragging', true);
    panel.style.transform = `translateY(${base}px)`;
  };

  private onMove = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    const now = performance.now();
    const dt = Math.max(1, now - d.lastT);
    d.v = d.v * 0.6 + ((e.clientY - d.last) / dt) * 0.4; // a short velocity history, not one sample
    d.last = e.clientY;
    d.lastT = now;
    const H = window.innerHeight;
    const dy = e.clientY - d.y0;
    const restNow = H - detentHeight(this.detent, H);
    // the finger's travel applied to where the panel was grabbed, rubber-banded above the full height
    const off = dragOffset(this.detent, dy + (d.base - restNow), H);
    (e.currentTarget as HTMLElement).style.transform = `translateY(${off}px)`;
  };

  private onUp = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    this.drag = null;
    const panel = e.currentTarget as HTMLElement;
    const H = window.innerHeight;
    const restNow = H - detentHeight(this.detent, H);
    const dy = e.clientY - d.y0 + (d.base - restNow);
    const target = releaseDetent(this.detent, dy, d.v, H);
    const flick = Math.abs(d.v) > 0.45;
    this.dragged = Math.abs(e.clientY - d.y0) > 6;
    this.toggleAttribute('data-dragging', false);
    this.toggleAttribute('data-flick', flick);
    panel.style.transform = ''; // the stylesheet's resting transform takes over: the spring runs from the current value
    if (target === 'closed') this.close();
    else this.detent = target;
    window.clearTimeout(this.flickTimer); // an earlier release's timer must not end this one's spring early
    this.flickTimer = window.setTimeout(() => {
      this.flickTimer = 0;
      this.removeAttribute('data-flick');
    }, OPEN_MS);
  };

  // ------------------------------------------------------------------------------------------------ data

  private startLive() {
    this.stopLive();
    if (!isApi()) return;
    // CR-HOME-RELOAD-2436 (06:HOME-1 b, as devices-area.ts): only a push about one of this area's own entities reloads it (until the body
    // is loaded every push may be one of them); a structure change may move an entity in or rename: it always reloads
    this.stopHa = subscribeHa((m) =>
      routeDevicePush(m, {
        entity: (id) => {
          if (!this.detail || this.entityIds.has(id)) this.scheduleReload();
        },
        structure: () => this.scheduleReload(),
      }),
    );
    // AREA-PRESENCE-LINE-2351: the people part does not come from entity pushes - a quiet 30 s read while open, the line on and visible
    this.presTimer = window.setInterval(() => {
      const a = this.area;
      if (!a || !this.open || document.hidden || !this.areaPres?.line) return;
      void this.readPresence(a.area_id).then((p) => {
        if (p !== undefined && this.area?.area_id === a.area_id) this.areaPres = p;
      });
    }, PRESENCE_POLL_MS);
  }

  private stopLive() {
    this.stopHa?.();
    this.stopHa = null;
    this.reloads.cancel(); // the throttle's guard: a stale booking would block every later reload
    this.reloadAgain = false;
    window.clearInterval(this.presTimer);
    this.presTimer = 0;
  }

  /** AREA-PRESENCE-LINE-2351: the area's presence line answer - nothing is asked without presence.building.view or presence.view (the
   * server decides what each may see: names, an anonymous count, the room word). undefined after a failed read: the last answer stays. */
  private async readPresence(areaId: string): Promise<AreaPresence | null | undefined> {
    if (!isApi() || !(canAnywhere('presence.building.view') || canAnywhere('presence.view'))) return null;
    try {
      return await getAreaPresence(areaId);
    } catch {
      return undefined;
    }
  }

  /** CR-HOME-RELOAD-2436 (06:HOME-1 b): a throttle, not a resetting debounce (that starves while pushes keep coming): the first push opens
   * a SHEET_RELOAD_WINDOW_MS window, later pushes ride it, a push during the reload itself queues exactly one more. */
  private scheduleReload() {
    this.reloads.schedule();
  }

  private async reloadQuiet() {
    if (this.reloading) {
      this.reloadAgain = true;
      return;
    }
    this.reloading = true;
    try {
      await this.load(true);
    } finally {
      this.reloading = false;
    }
    if (this.reloadAgain) {
      this.reloadAgain = false;
      this.scheduleReload();
    }
  }

  /** The entity ids of the loaded body (every row the sheet draws comes from the area's cards). CR-G1-HOME-AREA-2440 (06:PERF-6): built once
   * per loaded body (was: a new set for every push). */
  private readonly idsMemo = new Memo2(areaEntityIds);
  private get entityIds(): Set<string> {
    return this.idsMemo.get(this.detail, NO_EXTRA);
  }

  private async load(quiet = false) {
    const a = this.area;
    if (!a || !this.open) return;
    const seq = ++this.loadSeq;
    try {
      // AREA-PRESENCE-LINE-2351: the presence line is read WITH the area, so it lands in the same render as the body (no extra jump)
      const [d, pres] = await Promise.all([getDevicesArea(a.area_id), this.readPresence(a.area_id)]);
      if (seq !== this.loadSeq) return;
      if (pres !== undefined) this.areaPres = pres;
      this.detail = d;
      this.error = '';
      this.placeAtOrigin();
    } catch (err) {
      if (seq !== this.loadSeq) return;
      if (!this.detail) this.error = hs('qcLoadFailed');
    }
    if (!quiet) {
      void this.loadSide(a, seq);
      void loadHomeScreen().then((o) => {
        if (seq === this.loadSeq && !this.editing) this.opts = o;
      });
    }
  }

  /** The side lists, each behind its permission and each tolerant of a 403 (hidden) or a failure (hidden) - the server is the authority. */
  private async loadSide(a: DeviceArea, seq: number) {
    const allowed = sideSectionsAllowed((p) => !isApi() || canAnywhere(p));
    const quiet = <T,>(p: Promise<T>, empty: T) => p.catch((err) => (err instanceof ApiError && (err.status === 403 || err.status === 404) ? empty : empty));
    const [scenes, schedules, events] = await Promise.all([
      allowed.scenes ? quiet(automations().list({ kind: 'scene', area: a.area_id, limit: 8 }).then((r) => r.items.filter((i) => i.can.run)), [] as Item[]) : Promise.resolve([] as Item[]),
      allowed.schedules ? quiet(listSchedules({ area: a.area_id }).then((r) => r.items.slice(0, 6)), [] as Schedule[]) : Promise.resolve([] as Schedule[]),
      allowed.events && a.map?.zone_id ? quiet(listEvents({ zoneId: a.map.zone_id, limit: 5 }).then((r) => r.events.slice(0, 5)), [] as VmsEvent[]) : Promise.resolve([] as VmsEvent[]),
    ]);
    if (seq !== this.loadSeq) return;
    this.scenes = scenes;
    this.schedules = schedules;
    this.events = events;
  }

  /** FIX-FE2-2570 (review FE2-01, outside-area note): a sensitive scene asks first (the shared confirmation, as the scenes panel and the
   * launcher); a refusal is SHOWN under the chips (it was swallowed, so the press did nothing at all); a sent request says "sent". */
  private async runScene(it: Item) {
    if (this.sceneBusy || this.taps.again(it.id)) return;
    this.sceneBusy = it.id;
    this.sceneNote = null;
    try {
      const r = await runConfirmed(it, (o) => activateScene(it.id, o), askRun);
      if (r.sent) this.sceneNote = { text: hs('qcSceneSent'), bad: false };
      else this.taps.forget(it.id);
    } catch (err) {
      // VD2-05: no answer / a time-out = the scene may have run - amber "unknown, check on site", never "failed"
      this.sceneNote = physicalOutcome(err) === 'unknown' ? { text: hs('qcSceneUnknown'), bad: false, warn: true } : { text: mapAutomationError(err).message, bad: true };
    } finally {
      this.sceneBusy = '';
    }
  }

  private bulk(kind: BulkKind, position?: number) {
    if (!this.area || this.offline) return;
    this.dispatchEvent(new CustomEvent('area-bulk', { detail: { kind, position, area: this.area }, bubbles: true, composed: true }));
  }

  private openScreen(e: Event) {
    e.preventDefault();
    const a = this.area;
    if (!a) return;
    this.dispatchEvent(new CustomEvent('open-screen', { detail: { area: a }, bubbles: true, composed: true }));
    this.close();
    location.hash = `#/devices/areas/${encodeURIComponent(a.area_id)}`;
  }


  // ------------------------------------------------------------------------------------------------ AREAEDIT-2290: the editor

  private startEdit() {
    if (!this.canEdit) return;
    this.draft = this.layout;
    this.applyTo = 'area';
    this.alertDraft = this.opts.popup_alert;
    this.openSec = null;
    this.moreItems = false;
    this.confirmReset = false;
    this.saveError = '';
    this.conflict = false;
    this.editing = true;
    if (this.mode === 'sheet') this.detent = 'full'; // the editor needs the whole sheet
    void this.updateComplete.then(() => (this.renderRoot.querySelector('[data-qc-ed-save]') as HTMLElement | null)?.focus({ preventScroll: true }));
  }

  private cancelEdit() {
    this.editing = false;
    this.confirmReset = false;
    this.saveError = '';
    this.conflict = false;
  }

  private get listedSections(): EditRow[] {
    return editSections(this.availableSections, this.draft);
  }

  private edToggleSection(id: string) {
    this.draft = toggleSection(this.draft, id);
  }

  private edToggleItem(sec: string, id: string) {
    const order = editItems(this.itemRows(sec), sec, this.draft).map((x) => x.row.entity_id);
    this.draft = toggleItem(this.draft, sec, id, order);
  }

  /** Move a section or an item: `list` = 'sections' or the section id; `to` = the index it lands on. */
  private edMove(list: string, id: string, to: number) {
    const ids = list === 'sections' ? this.listedSections.map((r) => r.id) : editItems(this.itemRows(list), list, this.draft).map((x) => x.row.entity_id);
    const next = moveTo(ids, ids.indexOf(id), to);
    this.draft = list === 'sections' ? withSectionOrder(this.draft, next) : withItemOrder(this.draft, list, next);
  }

  private edStep(list: string, id: string, delta: -1 | 1) {
    const ids = list === 'sections' ? this.listedSections.map((r) => r.id) : editItems(this.itemRows(list), list, this.draft).map((x) => x.row.entity_id);
    this.edMove(list, id, ids.indexOf(id) + delta);
  }

  private onGripKey(e: KeyboardEvent, list: string, id: string) {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    this.edStep(list, id, e.key === 'ArrowUp' ? -1 : 1);
    void this.updateComplete.then(() => (this.renderRoot.querySelector(`[data-ed-grip="${CSS.escape(id)}"]`) as HTMLElement | null)?.focus({ preventScroll: true }));
  }

  private onGripDown(e: PointerEvent, list: string, id: string) {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation(); // the sheet's own drag listens on the panel: a handle never drags the sheet
    this.edDrag = { list, id, pid: e.pointerId };
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      /* no capture */
    }
    this.toggleAttribute('data-ed-dragging', true);
  }

  private onGripMove(e: PointerEvent) {
    const d = this.edDrag;
    if (!d || e.pointerId !== d.pid) return;
    const rows = [...this.renderRoot.querySelectorAll(`[data-ed-list="${CSS.escape(d.list)}"] > [data-ed-row]`)] as HTMLElement[];
    const at = rows.findIndex((r) => {
      const b = r.getBoundingClientRect();
      return e.clientY >= b.top && e.clientY <= b.bottom;
    });
    const from = rows.findIndex((r) => r.dataset.edRow === d.id);
    if (at >= 0 && from >= 0 && at !== from) this.edMove(d.list, d.id, at);
  }

  private onGripUp(e: PointerEvent) {
    if (!this.edDrag || e.pointerId !== this.edDrag.pid) return;
    this.edDrag = null;
    this.toggleAttribute('data-ed-dragging', false);
  }

  private async saveEdit(force = false) {
    if (this.saving || !this.area) return;
    const toSite = this.applyTo === 'site';
    const layout = buildLayout(this.draft, this.listedSections.map((r) => r.id));
    const installation = can('system.configure');
    const alert = installation && this.alertDraft !== this.opts.popup_alert ? this.alertDraft : undefined;
    this.saving = true;
    this.saveError = '';
    try {
      const r = await savePopupLayout(toSite ? null : this.area.area_id, this.opts.popup.version, layout, { force, alert });
      this.opts = { ...this.opts, popup: r.popup, popup_alert: r.popup_alert };
      this.editing = false;
      this.conflict = false;
    } catch (err) {
      if (isVersionConflict(err)) this.conflict = true;
      else this.saveError = err instanceof ApiError && err.status === 403 ? err.message : hs('qcSaveFailed');
    } finally {
      this.saving = false;
    }
  }

  /** "Reload": take what the other manager saved, keep the editor open on it. */
  private async reloadEdit() {
    invalidateSettings();
    this.opts = await loadHomeScreen(true);
    this.draft = this.layout;
    this.alertDraft = this.opts.popup_alert;
    this.conflict = false;
  }

  private doReset() {
    this.draft = EMPTY_LAYOUT;
    this.confirmReset = false;
    this.openSec = null;
  }

  private renderEditor() {
    const a = this.area!;
    const rows = this.listedSections;
    const phone = this.mode === 'sheet';
    const site = this.applyTo === 'site';
    const installation = can('system.configure');
    const label = (id: string) => (id === 'quick' ? hs('qcQuickLabel') : hs(SECTION_LABEL[id as Exclude<QuickSection, 'quick'>]));
    const eye = (hidden: boolean, name: string, onClick: () => void) =>
      html`<button type="button" class="eye" data-ed-eye aria-pressed=${String(!hidden)} aria-label=${hidden ? hs('qcShowIt', { name }) : hs('qcHideIt', { name })} title=${hidden ? hs('qcShowIt', { name }) : hs('qcHideIt', { name })} @click=${onClick}><sw-icon name=${hidden ? 'eyeOff' : 'eye'} size=${16}></sw-icon></button>`;
    const mv = (list: string, id: string, i: number, n: number) => html`
      <button type="button" class="mv" data-ed-up aria-label=${hs('qcMoveUp')} title=${hs('qcMoveUp')} ?disabled=${i === 0} @click=${() => this.edStep(list, id, -1)}><sw-icon name="arrowUp" size=${14}></sw-icon></button>
      <button type="button" class="mv" data-ed-down aria-label=${hs('qcMoveDown')} title=${hs('qcMoveDown')} ?disabled=${i === n - 1} @click=${() => this.edStep(list, id, 1)}><sw-icon name="arrowDown" size=${14}></sw-icon></button>`;
    const grip = (list: string, id: string) =>
      html`<button type="button" class="grip" data-ed-grip=${id} aria-label=${hs('qcDragHandle')} title=${hs('qcDragHandle')} @pointerdown=${(e: PointerEvent) => this.onGripDown(e, list, id)} @pointermove=${(e: PointerEvent) => this.onGripMove(e)} @pointerup=${(e: PointerEvent) => this.onGripUp(e)} @pointercancel=${(e: PointerEvent) => this.onGripUp(e)} @keydown=${(e: KeyboardEvent) => this.onGripKey(e, list, id)}><sw-icon name="grip" size=${15}></sw-icon></button>`;
    const itemSection = (id: string) => (POPUP_ITEM_SECTIONS as readonly string[]).includes(id) && this.itemRows(id).length > 0;
    const limit = phone ? 4 : 6;
    const renderItems = (sec: string) => {
      const items = editItems(this.itemRows(sec), sec, this.draft);
      const shown = this.moreItems ? items : items.slice(0, limit);
      return html`<div class="ed-items" role="list" data-ed-list=${sec} aria-label=${hs('qcItemsOf', { name: label(sec) })}>
        ${repeat(shown, (x) => x.row.entity_id, (x, i) => html`<div class=${classMap({ er: true, it: true, off: x.hidden })} role="listitem" data-ed-row=${x.row.entity_id}>
          ${grip(sec, x.row.entity_id)}${eye(x.hidden, x.row.name, () => this.edToggleItem(sec, x.row.entity_id))}
          <span class="nm">${bidi(x.row.name)}</span>${sec === 'sensors' && isTechnical(x.row) ? html`<span class="tag" data-ed-tech>${hs('qcTechTag')}</span>` : nothing}${x.hidden ? html`<span class="hidtag">${hs('qcHiddenTag')}</span>` : nothing}
          <span class="grow"></span>${mv(sec, x.row.entity_id, i, items.length)}</div>`)}
        ${items.length > limit && !this.moreItems ? html`<button type="button" class="more" data-ed-more @click=${() => (this.moreItems = true)}>${hs('qcShowMoreN', { n: items.length - limit })}</button>` : nothing}
      </div>`;
    };
    return html`<div class="ed" data-qc-editor>
      <div class="ed-main">
        <div class="ed-list" role="list" data-ed-list="sections" aria-label=${hs('qcEditTitle')}>
          ${repeat(rows, (r) => r.id, (r, i) => {
            const open = this.openSec === r.id;
            const hc = hiddenCount(this.draft, r.id);
            return html`<div class=${classMap({ er: true, sr: true, off: r.hidden, open })} role="listitem" data-ed-row=${r.id}>
                ${grip('sections', r.id)}${eye(r.hidden, label(r.id), () => this.edToggleSection(r.id))}
                <span class="nm">${label(r.id)}</span>${hc ? html`<span class="meta">· ${hs('qcHiddenN', { n: hc })}</span>` : nothing}${r.hidden ? html`<span class="hidtag">${hs('qcHiddenTag')}</span>` : nothing}
                <span class="grow"></span>${mv('sections', r.id, i, rows.length)}
                ${itemSection(r.id) ? html`<button type="button" class="exp" data-ed-expand=${r.id} aria-expanded=${String(open)} aria-label=${hs('qcItemsOf', { name: label(r.id) })} @click=${() => { this.openSec = open ? null : r.id; this.moreItems = false; }}><sw-icon name="chevronDown" size=${14}></sw-icon></button>` : html`<span class="exp-gap"></span>`}
              </div>${open ? renderItems(r.id) : nothing}`;
          })}
        </div>
        <aside class="ed-side">
          <div class="fld">
            <b class=${phone ? 'vh' : ''}>${hs('qcApplyTo')}</b>
            <sw-segmented radio block label=${hs('qcApplyTo')} value=${this.applyTo} @change=${(e: CustomEvent<SegmentedChange>) => (this.applyTo = e.detail.value as 'area' | 'site')}
              .options=${[
                { value: 'area', label: hs('qcApplyArea'), icon: html`<sw-icon name="pin" size=${13}></sw-icon>`, attrs: { 'data-ed-apply': 'area' } },
                { value: 'site', label: hs('qcApplySite'), icon: html`<sw-icon name="home" size=${13}></sw-icon>`, disabled: !installation, attrs: { 'data-ed-apply': 'site' } },
              ]}></sw-segmented>
            ${site ? html`<div class="sitewarn" data-ed-sitewarn><sw-icon name="warning" size=${13}></sw-icon><span>${hs('qcSiteWarn')}</span></div>` : phone ? nothing : html`<small>${hs('qcAreaNote', { name: a.name })}</small>`}
          </div>
          ${installation ? html`<div class="fld tgrow"><div><b>${hs('qcAlertTitle')}</b>${phone ? nothing : html`<small>${this.alertDraft === 'show' ? hs('qcAlertOn') : hs('qcAlertOff')}</small>`}</div>
            <sw-toggle data-ed-alert .checked=${this.alertDraft === 'show'} label=${hs('qcAlertTitle')} labelHidden @change=${(e: CustomEvent<{ checked: boolean }>) => (this.alertDraft = e.detail.checked ? 'show' : 'hide')}></sw-toggle></div>` : nothing}
          ${phone ? nothing : html`<div class="fine"><sw-icon name="info" size=${13}></sw-icon><span>${hs('qcFine')}</span></div>`}
        </aside>
      </div>
      ${nothingVisible(rows) ? html`<div class="warn" data-ed-allhidden role="status"><sw-icon name="warning" size=${13}></sw-icon>${hs('qcAllHiddenWarn')}</div>` : nothing}
      ${this.saveError ? html`<div class="warn" data-ed-error role="alert">${this.saveError}</div>` : nothing}
      ${this.conflict ? html`<div class="warn" data-ed-conflict role="alert"><span>${hs('qcConflict')}</span><button type="button" class="qb" data-ed-reload @click=${() => void this.reloadEdit()}>${hs('qcReload')}</button><button type="button" class="qb main" data-ed-force @click=${() => void this.saveEdit(true)}>${hs('qcOverwrite')}</button></div>` : nothing}
      <footer class="ed-foot">
        <button type="button" class="qb" data-ed-reset @click=${() => (this.confirmReset = true)}>${hs('qcResetBtn')}</button>
        ${phone ? nothing : html`<span class="lockn"><sw-icon name="lock" size=${13}></sw-icon>${hs('qcLockNote')}</span>`}
        <span class="grow"></span>
        <button type="button" class="qb" data-ed-cancel @click=${() => this.cancelEdit()}>${hs('qcCancel')}</button>
        <button type="button" class="qb pri" data-qc-ed-save ?disabled=${this.saving} @click=${() => void this.saveEdit()}>${site ? hs('qcSaveSite') : hs('qcSaveArea')}</button>
      </footer>
      ${this.confirmReset ? html`<div class="cf-scrim" @click=${() => (this.confirmReset = false)}></div>
        <div class="cf" role="alertdialog" aria-labelledby="qc-cf-t" data-ed-confirm><h3 id="qc-cf-t">${hs('qcResetTitle')}</h3><p>${site ? hs('qcResetBodySite') : hs('qcResetBody')}</p>
          <div class="row2"><button type="button" class="qb" data-ed-confirm-no @click=${() => (this.confirmReset = false)}>${hs('qcCancel')}</button><button type="button" class="qb pri" data-ed-confirm-yes @click=${() => this.doReset()}>${hs('qcResetGo')}</button></div></div>` : nothing}
    </div>`;
  }

  // ------------------------------------------------------------------------------------------------ render

  /** Every camera this person may see here (before the layout hides or orders them). */
  private get allCameras(): DeviceRow[] {
    const allowed = sideSectionsAllowed((p) => !isApi() || canAnywhere(p));
    if (!allowed.cameras) return [];
    return (this.detail?.cards.security?.entities ?? []).filter((r) => r.kind === 'camera' && r.available);
  }

  private get cameras(): DeviceRow[] {
    return shownItems(this.allCameras, 'cameras', this.layout, false).rows.slice(0, 4);
  }

  private get layout(): PopupLayout {
    return layoutFor(this.opts.popup, this.area?.area_id);
  }

  /** The editor shows to a manager only: the server refuses a save from anyone else (system.configure on the area's scope). */
  private get canEdit(): boolean {
    // the editor is not offered on a phone (the sheet mode): hiding / ordering is a tablet and desktop task (owner 2026-10-30)
    return this.mode !== 'sheet' && isApi() && canAnywhere('system.configure') && !!this.area;
  }

  /** The items of a section that this person may see, before the layout (what the editor lists). */
  private itemRows(s: string): DeviceRow[] {
    const d = this.detail;
    if (s === 'sensors') return sensorRows(d?.cards.sensors, Infinity);
    if (s === 'cameras') return this.allCameras;
    return controllableRows(d?.cards[s as CardId], EQUIPMENT_DOMAINS);
  }

  /** A hidden sensor is in alarm now and the installation shows such a sensor: the sensors section appears for it. */
  private get alarmingHidden(): boolean {
    if (this.opts.popup_alert !== 'show') return false;
    const hid = this.layout.items.sensors?.hidden ?? [];
    return this.itemRows('sensors').some((r) => hid.includes(r.entity_id) && isAlarming(r));
  }

  /** Every section this person may see (before the layout), in today's order. */
  private get availableSections(): QuickSection[] {
    const d = this.detail;
    return sectionsFor({ cards: d?.cards ?? null, cameras: this.allCameras.length, scenes: this.scenes.length, schedules: this.schedules.length, events: this.events.length, canBulk: this.canBulk && !!this.area && (d?.can_bulk ?? true) }, EQUIPMENT_DOMAINS);
  }

  private get sections(): QuickSection[] {
    const lay = this.layout;
    const showAlert = this.opts.popup_alert === 'show';
    // the layout hides / orders what this person may already see; a section whose every item is hidden drops out
    const all = shownSections(this.availableSections, lay, this.alarmingHidden).filter(
      (s) => !(POPUP_ITEM_SECTIONS as readonly string[]).includes(s) || shownItems(this.itemRows(s), s, lay, showAlert && s === 'sensors').rows.length > 0,
    );
    return this.mode === 'sheet' && this.detent === 'peek' ? peekSections(all) : all;
  }

  render() {
    const a = this.area;
    const c = a?.counts;
    const on = !!c && (c.lights_on > 0 || c.switches_on > 0 || c.climate_active > 0 || c.media_on > 0);
    const temp = a?.temperature !== null && a?.temperature !== undefined ? ltrNum(`${a.temperature.toFixed(1)}°`) : '';
    const expandLabel = this.mode === 'sheet' ? (this.detent === 'full' ? hs('qcCollapse') : hs('qcExpand')) : this.expanded ? hs('qcCollapse') : hs('qcExpand');
    const expandedNow = this.mode === 'sheet' ? this.detent === 'full' : this.expanded;
    // AREA-PRESENCE-LINE-2351 (owner 02.11, round 14): the area line under the title while switched on; the sub-line's room word otherwise
    const pres = quickSheetPresence(this.presence, this.areaPres);
    return html`<div class="scrim" data-qc-scrim @click=${() => this.close()}></div>
      <section class="panel" role="dialog" aria-modal="true" aria-label=${a?.name ?? ''} data-qc-panel data-qc-mode=${this.mode} data-qc-detent=${this.mode === 'sheet' ? this.detent : nothing} ?data-qc-expanded=${expandedNow}
        ?inert=${!this.open} @pointerdown=${this.onDown} @pointermove=${this.onMove} @pointerup=${this.onUp} @pointercancel=${this.onUp}>
        <button type="button" class="grab" aria-label=${hs('qcGrab')} data-qc-grab @keydown=${this.onGrabKey} @click=${this.onGrabClick}></button>
        <header>
          <span class="ring" ?data-on=${on}><sw-icon .name=${this.icon} size=${20}></sw-icon></span>
          <div class="ttl">
            <h2><span class="hn">${a ? bidi(a.name) : ''}</span>${this.editing ? html`<span class="editing" data-qc-editing><sw-icon name="edit" size=${12}></sw-icon>${hs('qcEditing')}</span>` : nothing}</h2>
            <span class="sub">${this.editing ? html`<span class="ed-hint">${this.mode === 'sheet' ? hs('qcEditHintPhone') : hs('qcEditHintDesk')}</span>` : [this.floorName ? html`<span>${bidi(this.floorName)}</span>` : '', temp ? html`<span><b>${temp}</b></span>` : '', pres.subWord ? html`<span class="pres" data-qc-presence data-tone=${pres.subWord.tone}><i aria-hidden="true"></i>${pres.subWord.text}</span>` : '', c ? html`<span>${counted(ltrNum(c.entities), hs('qcDevicesLabel'))}</span>` : ''].filter((x) => x !== '').map((x, i) => (i ? html` · ${x}` : x))}</span>
            ${this.editing ? nothing : this.renderPresenceLine(pres.line)}
          </div>
          <span class="acts">
            ${this.canEdit && !this.editing ? html`<button type="button" class="ib" data-qc-edit aria-label=${hs('qcEditTitle')} title=${hs('qcEditTitle')} @click=${() => this.startEdit()}><sw-icon name="edit" size=${17}></sw-icon></button>` : nothing}
            <button type="button" class="ib" data-qc-expand aria-label=${expandLabel} title=${expandLabel} aria-pressed=${String(expandedNow)} @click=${() => this.toggleExpand()}><sw-icon name="expand" size=${17}></sw-icon></button>
            ${a ? html`<a class="ib" href=${`#/devices/areas/${encodeURIComponent(a.area_id)}`} data-qc-open-screen aria-label=${hs('qcOpenScreen')} title=${hs('qcOpenScreen')} @click=${(e: Event) => this.openScreen(e)}><sw-icon name="chevron" size=${17}></sw-icon></a>` : nothing}
            <button type="button" class="ib" data-qc-close aria-label=${hs('close')} title=${hs('close')} @click=${(e: MouseEvent) => {
              // A11Y-POLISHED-2342: Enter / Space on the close button (a click with no pointer) is a keyboard close - focus returns to the opener
              if (e.detail === 0) this.closedByKey = true;
              this.close();
            }}><sw-icon name="close" size=${18}></sw-icon></button>
          </span>
        </header>
        ${this.editing ? this.renderEditor() : html`<div class="body" data-qc-body><div class="cols">${this.renderBody()}</div></div>`}
      </section>`;
  }

  /** AREA-PRESENCE-LINE-2351 (owner 02.11, round 14): the area screen's presence line in the pop-up - "נוכחות · פעיל · דנה, יוסי ועוד 2".
   * Names only when the server sent them; an anonymous count otherwise (presence.building.view without presence.view). */
  private renderPresenceLine(v: AreaLineView) {
    if (!v.show) return nothing;
    const who = presenceWho(v);
    return html`<span class="pline" data-qc-area-presence data-tone=${v.tone} role="status" aria-label=${BP.areaLineAria} title=${v.title}>
      <sw-icon name="users" size=${14}></sw-icon><span class="plbl">${BP.areaLineLabel}</span>
      ${v.room ? html`<span class="psep" aria-hidden="true">·</span><b data-qc-area-presence-room>${v.room}</b>` : nothing}
      ${v.people ? html`<span class="psep" aria-hidden="true">·</span><span class="pwho" data-qc-area-presence-people>${who}</span>` : nothing}
    </span>`;
  }

  private renderBody() {
    if (this.error && !this.detail) return html`<div class="note" data-qc-error role="alert">${this.error}</div>`;
    if (!this.detail) return html`<div class="spin" role="status" aria-label=${tr('טוען')}></div>`;
    const secs = this.sections;
    if (!secs.length) return html`<div class="note" data-qc-empty>${this.availableSections.length ? hs('qcEmptyLayout') : hs('qcEmpty')}</div>`;
    return repeat(secs, (s) => s, (s) => this.renderSection(s));
  }

  private renderSection(s: QuickSection) {
    if (s === 'quick') return this.renderQuick();
    const head = (n: number) => html`<div class="sh"><sw-icon .name=${SECTION_ICON[s]} size=${13}></sw-icon>${hs(SECTION_LABEL[s])}<span class="n">${ltrNum(n)}</span></div>`;
    if (s === 'sensors') {
      const shown = shownItems(this.itemRows('sensors'), 'sensors', this.layout, this.opts.popup_alert === 'show');
      const rows = shown.rows.slice(0, 6);
      return html`<div class="sec" data-qc-section="sensors">${head(rows.length)}<div class="sens">${rows.map((r) => this.renderSensor(r, shown.revealed.has(r.entity_id)))}</div></div>`;
    }
    if (s === 'cameras') {
      const cams = this.cameras;
      return html`<div class="sec" data-qc-section="cameras">${head(cams.length)}<div class="cams">${cams.map((r) => html`<devices-camera-card .source=${{ kind: 'ha' as const, entity_id: r.entity_id }} .title=${r.name} size="s"></devices-camera-card>`)}</div></div>`;
    }
    if (s === 'scenes') {
      return html`<div class="sec" data-qc-section="scenes">${head(this.scenes.length)}<div class="scenes">${this.scenes.map(
        (it) => html`<button type="button" class="scene" data-qc-scene=${it.id} ?data-busy=${this.sceneBusy === it.id} ?disabled=${!!this.sceneBusy} @click=${() => void this.runScene(it)}><sw-icon name="play" size=${13}></sw-icon>${bidi(it.name)}</button>`,
      )}</div>${this.sceneNote ? html`<div class=${classMap({ 'scene-note': true, bad: this.sceneNote.bad, warn: !!this.sceneNote.warn })} data-qc-scene-note role=${this.sceneNote.bad ? 'alert' : 'status'}>${this.sceneNote.text}</div>` : nothing}</div>`;
    }
    if (s === 'schedules') {
      return html`<div class="sec" data-qc-section="schedules">${head(this.schedules.length)}<div class="rows">${this.schedules.map(
        (sc) => html`<div class=${classMap({ line: true, off: !sc.enabled })} data-qc-schedule=${sc.id}><span class="dot" aria-hidden="true"></span><span class="nm">${bidi(sc.display_name)}</span>${sc.next_run ? html`<span class="tm">${hs('qcNext', { t: fmtTime(sc.next_run.at) })}</span>` : nothing}</div>`,
      )}</div></div>`;
    }
    if (s === 'events') {
      return html`<div class="sec" data-qc-section="events">${head(this.events.length)}<div class="rows">${this.events.map(
        (ev) => html`<div class="line" data-qc-event=${ev.id}><sw-icon name="camera" size=${13}></sw-icon><span class="nm">${EVENT_LABEL[ev.type] ?? ev.type}${ev.camera_name ? ` · ${bidi(ev.camera_name)}` : ''}</span><span class="tm">${fmtTime(ev.occurred_at)}</span></div>`,
      )}</div></div>`;
    }
    const rows = shownItems(this.itemRows(s), s, this.layout, false).rows;
    return html`<div class="sec" data-qc-section=${s}>${head(rows.length)}<div class="rows">${repeat(rows, (r) => r.entity_id, (r) => this.renderRow(r, s as CardId))}</div></div>`;
  }

  /** The quick strip: the area's group actions through the host's confirmation dialog (the server authorises them again). */
  private renderQuick() {
    const c = this.area!.counts;
    const off = this.offline;
    const b = (kind: BulkKind, label: string, icon: IconName, main = false) =>
      html`<button type="button" class=${classMap({ qb: true, main })} data-qc-quick=${kind} ?disabled=${off} @click=${() => this.bulk(kind)}><sw-icon .name=${icon} size=${14}></sw-icon>${label}</button>`;
    return html`<div class="quick" data-qc-section="quick">
      ${c.lights_on > 0 ? b('lights_off', hs('qcLightsOff'), 'light') : nothing}
      ${b('all_off', hs('qcOffNow'), 'power', true)}
      ${c.covers > 0 ? html`${b('covers_open', hs('coversOpen'), 'arrowUp')}${b('covers_close', hs('coversClose'), 'arrowDown')}` : nothing}
      ${c.climate_active > 0 ? b('climate_off', `${hs('qClimate')} · ${hs('climateOff')}`, 'snow') : nothing}
    </div>`;
  }

  private renderSensor(r: DeviceRow, revealed = false) {
    const value = r.domain === 'sensor' && r.value !== null && r.value !== undefined ? sensorValueText(r.value, r.unit, 'spaced') : rowLabel(r);
    return html`<div class=${classMap({ sv: true, alarm: revealed })} data-qc-sensor=${r.entity_id} data-qc-alarm=${revealed ? 'true' : nothing} title=${revealed ? `${r.name} - ${hs('qcRevealed')}` : r.name}><b>${value}</b><span>${bidi(r.name)}</span>${revealed ? html`<em>${hs('qcRevealed')}</em>` : nothing}</div>`;
  }

  private renderRow(raw: DeviceRow, card: CardId) {
    const simple = card === 'lighting' || card === 'switches';
    const r = simple ? this.ctl.shownRow(raw) : raw;
    const on = r.active && r.available && r.state !== 'unavailable';
    const icon: IconName = card === 'lighting' ? 'light' : card === 'switches' ? 'bolt' : card === 'climate' ? 'snow' : card === 'heating' ? 'flame' : card === 'covers' ? 'layers' : 'play';
    // a climate unit: its mode, the room now and the target - words, not an arrow (an arrow flips its meaning in a right-to-left line)
    const state = card === 'climate' && r.domain === 'climate' ? `${rowLabel(r)} · ${deg(r.current_temperature)}${r.target_temperature !== null && r.target_temperature !== undefined ? tr(' · יעד {deg}', { deg: deg(r.target_temperature) }) : ''}` : rowLabel(r);
    return html`<div class=${classMap({ row: true, on, pending: this.ctl.rowPendingVisible(r.entity_id) })} data-qc-row=${r.entity_id} data-card=${card} data-active=${String(on)}>
      <sw-icon .name=${icon} size=${16}></sw-icon>
      <span class="nm">${bidi(r.name)}</span>
      <span class="st">${state}</span>
      ${simple ? html`<span class="ct">${this.ctl.renderPowerToggle(r)}</span>` : nothing}
      ${simple && card === 'lighting' && isDimmable(r) && (on || this.ctl.live<boolean>(r.entity_id, 'power') === true) && r.brightness_pct !== undefined ? this.ctl.renderBrightnessSlider(r) : nothing}
      ${card === 'climate' || card === 'heating' ? this.ctl.renderClimateControls(r) : nothing}
      ${card === 'covers' ? this.ctl.renderCoverControls(r) : nothing}
      ${card === 'media' ? this.ctl.renderMediaControls(r) : nothing}
      ${this.ctl.renderCmdStatus(r.entity_id)}
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'area-quick-sheet': AreaQuickSheet;
  }
}

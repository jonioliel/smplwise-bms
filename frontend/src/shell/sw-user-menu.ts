import { holdsTab, removeLayer, syncLayer, takesEscape } from '../components/modal-stack';
import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-avatar';
import '../components/sw-icon';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import '../components/sw-state-panel';
import { chunkLoader, reloadPage } from '../components/chunk-loader';
// CR-SHELL-LAZY-2436 (review 07:F24) / MFA-SCREENS-2510: החשבון שלי › אבטחה (<sw-account-security>: the authenticator code with its QR
// library, passkeys, phone keys, access tokens) is imported when its section is first opened (onFactorToggle)
import { nativeCan } from '../arx/native-app';
// PERF-2490: <sw-home-personal> is fetched when "המסך שלי" first opens (onHomeToggle)
import { t } from '../i18n/he';
// ENTRY-BUDGET-2830: the other sections of החשבון שלי (language, video, WisKey, sign-ins, device) are fetched when that level opens
import { tr } from '../i18n/msg/shell';
import { tr as trm } from '../i18n/msg/mfa';
import { tr as trc } from '../i18n/msg/components';
import { can, canAnywhere, cap } from '../api/session';
import { WISKEY_HIDDEN } from './nav';
import { ticketsEnabled } from '../tickets/gate';
import { REMOTE } from '../arx/pre-gate';
import { logout as arxLogout, logoutAfterRevoke } from '../arx/auth';
import { inAndroidApp, switchServer } from '../arx/android-app';

/** "99+" for a long list: the dot and the chip stay compact. */
function alertCountText(n: number): string {
  return n > 99 ? '99+' : String(n);
}

/** The elements of shell/account-sections.ts. */
const SECTION_TAGS = ['sw-lang-prefs', 'sw-video-prefs', 'sw-wiskey-prefs', 'sw-remote-sessions', 'sw-native-device-card'];
const loadSections = chunkLoader(() => import('./account-sections'), 'account sections', () => SECTION_TAGS.every((tag) => !!customElements.get(tag)));
type Section = 'langOpen' | 'videoOpen' | 'wiskeyOpen' | 'sessionsOpen' | 'deviceOpen';

/** "התראה פתוחה אחת" / "N התראות פתוחות" (the avatar's accessible name, the chip's label). */
export function openAlertsText(n: number): string {
  return n === 1 ? tr('התראה פתוחה אחת') : tr('{n} התראות פתוחות', { n: alertCountText(n) });
}

/**
 * CR-013: the user menu of the app shell (design SW A). One panel for every width, opened from the user avatar - the
 * last item of the side rail (a popover beside the rail's foot) and of the phone bottom bar (a bottom sheet). Two
 * levels in the same panel, no explanatory text:
 * - first: a header (avatar, name, role; on the phone the status pills that lived in the top bar), התראות (opens the notification
 *   center, CR-018: `open-notifications`; a count chip only when there are unread notifications), עריכת המסך הראשי (the home screen's layout editor: system.configure only), מערכת (a user holding a settings permission), החשבון שלי, and a destructive-styled
 *   יציאה at the foot (the remote channel only: under the local entry the platform owns the sign-in);
 * - החשבון שלי: סדר הלשוניות, הגדרות התראות, וידאו (VIDEO-TRANSPORT-2400: the viewer's own live transport), הכניסות שלי, החלף שרת
 *   (inside the Android app), אבטחה (MFA-SCREENS-2510: every factor of the user in one place, and the access tokens).
 * The shell owns the open state; this element reports `close` and `nav-order` (open the tab-order dialog).
 */
@customElement('sw-user-menu')
export class SwUserMenu extends LitElement {
  @property({ type: Boolean, reflect: true }) open = false;
  @property() name = '';
  @property() role = '';
  /** A backend answers (the sign-ins section needs one). */
  @property({ type: Boolean }) api = false;
  /** The user sees no tab at all (no role yet): nothing to order, no notifications to set. */
  @property({ type: Boolean }) gated = false;
  /** Open alerts in the user's scope; null = the user may not read alerts (no item). */
  @property({ type: Number }) alerts: number | null = null;
  /** CR-018: the open-critical state (the avatar's red dot): the bell's icon turns red. */
  @property({ type: Boolean }) alertsHot: boolean | undefined = undefined;
  /** CR-018: the count is the center's unread count (`/notifications/summary`), not the legacy open rule alerts. */
  @property({ type: Boolean }) notifyCenter = false;
  @property() alertsHref = '#/investigate/rules?tab=alerts';
  /** "מערכת" for a user with a settings permission (nav.ts settingsEntry); '' = no item. */
  @property() settingsHref = '';
  /** CR-021 S2: "עדכון זמין" - an update exists and the user holds system.update (the shell decides; '' = no row). */
  @property() updateHref = '';
  /** CR-021 S3: "נדרשת הפעלה מחדש" - the platform needs a restart and no update row is shown ('' = no row). */
  @property() restartHref = '';
  /** "עריכת המסך הראשי": the home screen in its layout-edit mode (the shell decides who may; '' = no item). */
  @property() editHomeHref = '';
  /** HOME-SIMPLE-2420: the switch to the home interface ('' = this person may not switch). */
  @property() homeHref = '';
  /** UI round 1c (shell/screen-edit.ts): the edit modes the CURRENT screen registered that this user may enter ("עריכת פריסה", ...). */
  @property({ attribute: false }) screenEdits: { id: string; label: string; icon: string }[] = [];
  /** shell/screen-view.ts: the CURRENT screen's view choices (the home screen's cards | tiles), each an inline two-option control. */
  @property({ attribute: false }) screenViews: { id: string; label: string; icon?: string; options: { value: string; label: string }[]; current: string }[] = [];
  @state() private level: 'main' | 'account' = 'main';
  /** The sign-ins list loads only while its section is open (it asks the server). */
  @state() private sessionsOpen = false;
  /** The WisKey start choices section (WisKey rc.37) loads only while it is open. */
  @state() private wiskeyOpen = false;
  /** VIDEO-TRANSPORT-2400: החשבון שלי › וידאו (the viewer's own live transport) */
  @state() private videoOpen = false;
  /** I18N-EN-SWITCH-2438: the interface language section. */
  @state() private langOpen = false;
  /** The personal home screen section (screen.personalize) loads only while it is open. */
  @state() private homeOpen = false;
  /** K11 / MFA-SCREENS-2510: the security section (every factor, the access tokens) loads only while it is open. */
  @state() private factorOpen = false;
  /** CR-SHELL-LAZY-2436: <sw-account-security>'s chunk landed (see onFactorToggle). */
  @state() private factorReady = typeof customElements !== 'undefined' && !!customElements.get('sw-account-security');
  /** PERF-2490: <sw-home-personal>'s chunk landed (see onHomeToggle). */
  @state() private homeReady = typeof customElements !== 'undefined' && !!customElements.get('sw-home-personal');
  /** ENTRY-BUDGET-2830: the section that was pressed before its chunk landed; it opens when the chunk did, or did not. */
  @state() private waiting: Section | '' = '';
  /** "נסו שוב" did not help: only a new page load is left (components/chunk-loader.ts). */
  @state() private retryFailed = false;
  @state() private deviceOpen = false;
  @state() private staffOpen = false; // TKSTAFF1 review F3: the own work-link mobile

  static styles = css`
    :host {
      position: fixed;
      inset: 0;
      z-index: var(--sw-z-modal);
      pointer-events: none;
      visibility: hidden;
      transition: visibility 0s linear var(--sw-t-med);
    }
    /* FIX-FLAKY-POLISH-WORSTCASE-2439: the delayed hide is for closing only. The host's first style arrives as a change from
       visible, and that change ran the delayed hide too: a menu that was never opened stayed visible (to the accessibility tree
       and to every layout check) for the first --sw-t-med after each page load - longer on a busy machine */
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
      background: var(--sw-overlay);
      opacity: 0;
      transition: opacity var(--sw-t-med) var(--sw-ease);
    }
    :host([open]) .scrim {
      opacity: 1;
    }
    .panel {
      position: absolute;
      display: flex;
      flex-direction: column;
      /* a menu is never see-through (owner 2026-10-13): the opaque menu surface in every skin, scheme and glass palette, no blur */
      background: var(--sw-menu-surface);
      color: var(--sw-text);
      box-shadow: var(--sw-shadow-3);
      overflow: auto;
      overscroll-behavior: contain;
      text-align: start;
      outline: none;
    }
    /* desktop and tablet: a popover beside the rail's foot (RTL: the rail is on the right, the panel opens to its left) */
    @media (min-width: 768px) {
      .scrim {
        background: transparent;
      }
      .panel {
        inset-inline-start: calc(var(--sw-rail-w) + 10px);
        inset-block-end: max(12px, env(safe-area-inset-bottom, 0px));
        inline-size: 300px;
        max-block-size: min(640px, calc(100dvh - 24px));
        border: 1px solid var(--sw-menu-border);
        border-radius: var(--sw-r-lg);
        opacity: 0;
        transform: translateY(8px) scale(0.98);
        transform-origin: bottom right;
        transition: opacity var(--sw-t-med) var(--sw-ease), transform var(--sw-t-med) var(--sw-ease);
      }
      /* OVERLAY-FADE-2520: the entrance moves by transform only (no opacity in the open state's transition: the texts are at full contrast
         from the first frame); the exit above still fades - the closed panel is inert (render) and the host takes no pointer */
      /* PAGE-ACCESS-2770: a person with one open page has no rail; his avatar is in the page's corner and the panel opens under it */
      :host([corner]) .panel {
        inset-inline: auto var(--sw-s-3h);
        inset-block: calc(var(--sw-safe-top, 0px) + var(--sw-s-10) + var(--sw-s-3h)) auto;
        transform: translateY(calc(var(--sw-s-2) * -1)) scale(0.98);
        transform-origin: top left;
      }
      :host([open]) .panel {
        opacity: 1;
        transform: none;
        transition: transform var(--sw-t-med) var(--sw-ease);
      }
      .panel > .grab,
      .panel > .pills {
        display: none;
      }
    }
    /* phone: a bottom sheet over the bottom bar */
    @media (max-width: 767px) {
      .panel {
        inset-inline: 0;
        inset-block-end: 0;
        max-block-size: min(88dvh, 720px);
        border-radius: var(--sw-r-2xl) var(--sw-r-2xl) 0 0;
        padding-block-end: env(safe-area-inset-bottom, 0px);
        padding-inline: env(safe-area-inset-right, 0px) env(safe-area-inset-left, 0px);
        transform: translateY(100%);
        transition: transform var(--sw-t-med) var(--sw-ease);
      }
      :host([open]) .panel {
        transform: none;
      }
    }
    .grab {
      align-self: center;
      inline-size: 38px;
      block-size: 4px;
      border-radius: var(--sw-r-2xs);
      background: var(--sw-border-strong);
      margin-block: 8px 2px;
      flex: none;
    }
    header {
      display: flex;
      align-items: center;
      gap: var(--sw-s-3);
      padding: var(--sw-s-3) var(--sw-s-4);
    }
    header sw-avatar {
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
    }
    .id {
      display: flex;
      flex-direction: column;
      min-inline-size: 0;
      flex: 1;
      line-height: 1.3;
    }
    .id b {
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading, var(--sw-text));
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .id span {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    header h2 {
      flex: 1;
      margin: 0;
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading, var(--sw-text));
    }
    button.x {
      all: unset;
      display: grid;
      place-items: center;
      inline-size: 44px;
      block-size: 44px;
      margin-inline: -8px;
      border-radius: 50%;
      color: var(--sw-text-3);
      cursor: pointer;
      flex: none;
    }
    button.x:hover {
      background: var(--sw-surface-3);
      color: var(--sw-text);
    }
    .pills {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-1h);
      padding: 0 16px 12px;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: var(--sw-s-1h) var(--sw-s-2);
      border-block-start: 1px solid var(--sw-menu-border);
    }
    li > a,
    li > button,
    footer > button,
    summary {
      all: unset;
      box-sizing: border-box;
      display: flex;
      align-items: center;
      gap: var(--sw-s-3);
      inline-size: 100%;
      min-block-size: 48px;
      padding: 6px 10px;
      border-radius: var(--sw-r-md);
      color: var(--sw-text);
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-medium);
      cursor: pointer;
      transition: background var(--sw-t-fast) var(--sw-ease);
    }
    @media (hover: hover) {
      li > a:hover,
      li > button:hover,
      footer > button:hover,
      summary:hover {
        background: var(--sw-surface-3);
      }
      footer > button:hover {
        background: var(--sw-danger-soft);
      }
    }
    li > a:focus-visible,
    li > button:focus-visible,
    footer > button:focus-visible,
    summary:focus-visible,
    button.x:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: -2px;
    }
    /* a view choice: the label and, at the end, a compact two-option control (the menu stays open when it is used) */
    li.view {
      display: flex;
      align-items: center;
      gap: var(--sw-s-3);
      min-block-size: 48px;
      padding: 6px 10px;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-medium);
      color: var(--sw-text);
    }
    /* FIX-FLAKY-POLISH-WORSTCASE-2439: three options (the building screen with the live plan: cards, tiles, plan) are wider
       than the 300 px popover leaves beside the label - the label was squeezed to 11 px and the word ran under the control.
       The label keeps its own width and the control moves to a second line, at the row's end; two options still share one line */
    li.view {
      flex-wrap: wrap;
      row-gap: var(--sw-s-1h);
    }
    li.view .txt {
      flex: 1 1 auto;
    }
    /* CR-CMP2-SEGMENTED-C-2450: the view choice is sw-segmented; the menu keeps its compact pill (2 px track, 1 px apart, the 32 px
       key with the small label in the row's medium weight, the chosen key on the menu surface in the text ink) */
    li.view sw-segmented {
      margin-inline-start: auto;
      --sw-seg-pad: 2px;
      --sw-seg-gap: 1px;
      --sw-seg-radius: 999px;
      --sw-seg-btn-radius: 999px;
      --sw-seg-h: 32px;
      --sw-seg-key-pad: 12px;
      --sw-seg-fs: var(--sw-fs-sm);
      --sw-seg-fw: var(--sw-fw-medium);
      --sw-seg-on-fw: var(--sw-fw-semibold);
      --sw-seg-on-bg: var(--sw-seg-key, var(--sw-menu-surface));
      --sw-seg-on-fg: var(--sw-seg-key-ink, var(--sw-text));
    }
    .ic {
      display: grid;
      place-items: center;
      inline-size: 32px;
      block-size: 32px;
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
      flex: none;
    }
    .txt {
      flex: 1;
      min-inline-size: 0;
    }
    .chev {
      color: var(--sw-text-3);
    }
    .count {
      min-inline-size: 22px;
      block-size: 22px;
      padding: 0 7px;
      box-sizing: border-box;
      border-radius: var(--sw-r-pill);
      background: var(--sw-danger);
      color: var(--sw-text-inverse);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-bold);
      display: inline-grid;
      place-items: center;
      font-variant-numeric: tabular-nums;
    }
    li.update .dot {
      inline-size: 8px;
      block-size: 8px;
      border-radius: 50%;
      background: var(--sw-accent);
      flex: none;
      margin-inline-end: var(--sw-s-1);
    }
    li.alerts.hot .ic {
      background: var(--sw-danger-soft);
      color: var(--sw-danger);
    }
    .wait {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    details > summary::-webkit-details-marker {
      display: none;
    }
    details > summary::marker {
      content: '';
    }
    details sw-icon.chev {
      /* the chevron mirrors in RTL (points left): -90deg turns it down, +90deg up */
      transform: rotate(-90deg);
      transition: transform var(--sw-t-fast) var(--sw-ease);
    }
    details[open] sw-icon.chev {
      transform: rotate(90deg);
    }
    .sessions {
      padding: 4px 10px 10px;
    }
    footer {
      padding: 6px 8px 10px;
      border-block-start: 1px solid var(--sw-menu-border);
    }
    footer > button {
      color: var(--sw-danger);
    }
    footer > button .ic {
      background: var(--sw-danger-soft);
      color: var(--sw-danger);
    }
  `;

  private close() {
    this.dispatchEvent(new CustomEvent('close', { bubbles: true, composed: true }));
  }

  /** A menu link: the shell navigates (after dropping the sheet's history entry, so Back is not spent on it). A plain
   * click only - a modified click (new tab) keeps the browser's own behaviour. */
  private go(e: MouseEvent) {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const href = (e.currentTarget as HTMLAnchorElement).getAttribute('href');
    if (!href) return;
    e.preventDefault();
    this.dispatchEvent(new CustomEvent('navigate', { detail: { href }, bubbles: true, composed: true }));
  }

  private onKey = (e: KeyboardEvent) => {
    if (!this.open) return;
    if (e.key === 'Escape') {
      if (!takesEscape(this, e)) return; // CR-MODAL-STACK-B-2442: only the top layer answers Escape
      e.stopPropagation();
      if (this.level === 'account') this.goLevel('main');
      else this.close();
      return;
    }
    if (e.key !== 'Tab' || !holdsTab(this)) return;
    // keep the keyboard inside the open menu (a modal on the phone, and a small popover elsewhere)
    const items = this.focusables();
    if (!items.length) return;
    const active = this.renderRoot instanceof ShadowRoot ? this.renderRoot.activeElement : null;
    const i = items.indexOf(active as HTMLElement);
    if (e.shiftKey && i <= 0) {
      e.preventDefault();
      items[items.length - 1].focus();
    } else if (!e.shiftKey && i === items.length - 1) {
      e.preventDefault();
      items[0].focus();
    }
  };

  private focusables(): HTMLElement[] {
    // CR-CMP2-SEGMENTED-C-2450: a view choice's keys live in sw-segmented's shadow root - the root's activeElement is the element itself
    return Array.from(this.renderRoot.querySelectorAll<HTMLElement>('button, a[href], summary, sw-segmented'));
  }

  /** The sections are <details> inside the account level: they are re-created closed whenever the level is drawn again, so the
   * "open" flags (which gate the lazily loaded children) must be dropped with them - else a hidden section keeps its child
   * mounted and loaded, and the flag disagrees with what the person sees. */
  private closeSections() {
    this.sessionsOpen = false;
    this.wiskeyOpen = false;
    this.videoOpen = false;
    this.langOpen = false;
    this.homeOpen = false;
    this.factorOpen = false;
    this.deviceOpen = false;
    this.staffOpen = false;
    this.waiting = '';
  }

  /** CR-SHELL-LAZY-2436 (review 07:F24): the security section opened - its element (and the QR library it carries) is a chunk of
   * its own, fetched on the first opening; the tag is rendered once the chunk landed (GATE2342: never upgraded in place). */
  private onFactorToggle(open: boolean) {
    this.factorOpen = open;
    if (!open || this.factorReady) return;
    void import('../components/sw-account-security').then(
      () => (this.factorReady = true),
      (err: unknown) => console.warn('security chunk failed to load', err),
    );
  }

  /** PERF-2490: "המסך שלי" opened - <sw-home-personal> is a chunk of its own, fetched on the first opening and rendered once it landed. */
  private onHomeToggle(open: boolean) {
    this.homeOpen = open;
    if (!open || this.homeReady) return;
    void import('./sw-home-personal').then(
      () => (this.homeReady = true),
      (err: unknown) => console.warn('my screen chunk failed to load', err),
    );
  }

  /** ENTRY-BUDGET-2830: a section that is pressed before the chunk landed stays closed until it did, with "loading" at the end of its row: the row
   * keeps the focus and nothing jumps. When the chunk did not load, the section opens on its failed state. */
  private async onSectionPress(section: Section, e: Event) {
    const details = (e.currentTarget as HTMLElement).parentElement as HTMLDetailsElement;
    if (details.open || loadSections.state() === 'ok') return; // the browser opens and closes it
    e.preventDefault();
    this.waiting = section;
    await loadSections();
    if (this.waiting !== section) return; // the menu or the level was left, or another section was pressed
    this.waiting = '';
    details.open = true;
  }

  private async retrySections(e: Event) {
    const details = (e.currentTarget as HTMLElement).closest('details');
    this.retryFailed = !(await loadSections());
    if (this.retryFailed) return;
    this.requestUpdate();
    details?.querySelector('summary')?.focus({ preventScroll: true }); // the button that was pressed goes away
  }

  private sectionEnd(section: Section) {
    return this.waiting === section ? html`<span class="wait" role="status" data-section-loading>${trc('טוען…')}</span>` : html`<sw-icon class="chev" name="chevron" size=${14}></sw-icon>`;
  }

  private sectionBody(section: Section, content: TemplateResult) {
    if (!this.open || !this[section]) return nothing;
    if (loadSections.state() === 'ok') return content;
    return html`<sw-state-panel compact state="error" data-section-failed hint=${this.retryFailed ? trc('רעננו את הדף ונסו שוב') : trc('ייתכן שהחיבור נקטע לרגע')}
      actionLabel=${this.retryFailed ? trc('רענן את הדף') : trc('נסו שוב')} @action=${(e: Event) => (this.retryFailed ? reloadPage() : void this.retrySections(e))}></sw-state-panel>`;
  }

  private goLevel(level: 'main' | 'account') {
    this.level = level;
    if (level === 'account') void loadSections();
    this.closeSections();
    void this.updateComplete.then(() => this.renderRoot.querySelector<HTMLElement>(level === 'account' ? 'header button[data-menu-back]' : 'ul a[href], ul button')?.focus({ preventScroll: true }));
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('keydown', this.onKey);
  }

  disconnectedCallback() {
    window.removeEventListener('keydown', this.onKey);
    removeLayer(this);
    super.disconnectedCallback();
  }

  protected willUpdate(changed: Map<string, unknown>) {
    if (changed.has('open') && this.open) {
      this.level = 'main';
      this.closeSections();
      this.toggleAttribute('data-was-open', true); // from now on a close keeps the panel visible while it slides away
    }
  }

  protected updated(changed: Map<string, unknown>) {
    syncLayer(this, this.open); // CR-MODAL-STACK-B-2442: the open menu is a layer of the shared modal stack
    if (changed.has('open') && this.open) {
      // the first item, not the ✕: the menu is for going somewhere
      requestAnimationFrame(() => this.renderRoot.querySelector<HTMLElement>('ul a[href], ul button')?.focus({ preventScroll: true }));
    }
  }

  private accountItems() {
    const android = inAndroidApp();
    // WisKey rc.37: the user's own start choices of the embedded panel - only for a user who may see the WisKey area
    const wiskey = this.api && !this.gated && !WISKEY_HIDDEN && can('access.read');
    // home redesign: the personal home screen - only for a holder of screen.personalize (the server checks it again)
    const home = this.api && !this.gated && canAnywhere('screen.personalize');
    // TKSTAFF1 (security review F3 / F4): the user's own mobile for no-login work links - for a user who may hold tickets
    const staff = this.api && !this.gated && ticketsEnabled() && canAnywhere('tickets.view');
    // VIDEO-TRANSPORT-2400: the viewer's own live-video transport - for a user who may watch live video somewhere
    const video = this.api && !this.gated && canAnywhere('video.live') && cap('live_video'); // VIDEO-2403: no live video, no transport choice
    // I18N-EN-SWITCH-2438: the interface language - for every signed-in user (stored on the server, so only with a backend)
    const lang = this.api;
    // MFA-TOKENS-2490 / MFA-SCREENS-2510: the user's own access tokens are part of the security section (`factor`)
    return { order: !this.gated, prefs: !this.gated, sessions: this.api, factor: this.api, android, device: this.api && nativeCan('deviceStatus'), wiskey, home, staff, video, lang };
  }

  private renderMain() {
    const alerts = this.alerts;
    const acc = this.accountItems();
    const hasAccount = acc.order || acc.prefs || acc.sessions || acc.factor || acc.android || acc.device || acc.wiskey || acc.home || acc.staff || acc.video || acc.lang;
    return html`
      <header data-user-menu-header>
        <sw-avatar name=${this.name} size=${40}></sw-avatar>
        <div class="id"><b data-user-name>${this.name}</b>${this.role ? html`<span data-user-role>${this.role}</span>` : nothing}</div>
        <button type="button" class="x" aria-label=${tr('סגור')} title=${tr('סגור')} @click=${() => this.close()}><sw-icon name="close" size=${18}></sw-icon></button>
      </header>
      <div class="pills" data-user-menu-pills><slot name="pills"></slot></div>
      <ul data-menu-level="main">
        ${alerts !== null
          ? html`<li class="alerts ${(this.notifyCenter ? this.alertsHot : !!alerts) ? 'hot' : ''}"><button type="button" data-menu-alerts aria-haspopup="dialog" @click=${() => this.dispatchEvent(new CustomEvent('open-notifications', { bubbles: true, composed: true }))}>
              <span class="ic"><sw-icon name="bell" size=${18}></sw-icon></span><span class="txt">${tr('התראות')}</span>
              ${alerts ? html`<span class="count" data-alert-count aria-label=${this.notifyCenter ? tr('{n} התראות שלא נקראו', { n: alertCountText(alerts) }) : openAlertsText(alerts)}>${alertCountText(alerts)}</span>` : nothing}</button></li>`
          : nothing}
        ${this.screenEdits.map(
          (a) => html`<li><button type="button" data-menu-screen-edit=${a.id} @click=${() => this.dispatchEvent(new CustomEvent('screen-edit', { detail: { id: a.id }, bubbles: true, composed: true }))}>
            <span class="ic"><sw-icon name=${a.icon} size=${18}></sw-icon></span><span class="txt">${a.label}</span></button></li>`,
        )}
        ${this.screenViews.map(
          (v) => html`<li class="view" data-menu-screen-view=${v.id}>
            <span class="ic"><sw-icon name=${v.icon ?? 'layers'} size=${18}></sw-icon></span><span class="txt" id=${`mv-${v.id}`}>${v.label}</span>
            <sw-segmented label=${v.label} value=${v.current} @change=${(e: CustomEvent<SegmentedChange>) => this.dispatchEvent(new CustomEvent('screen-view', { detail: { id: v.id, value: e.detail.value }, bubbles: true, composed: true }))}
              .options=${v.options.map((o) => ({ value: o.value, label: o.label, attrs: { 'data-menu-view-option': o.value } }))}></sw-segmented>
          </li>`,
        )}
        ${this.homeHref
          ? html`<li><a href=${this.homeHref} data-menu-home-interface @click=${(e: MouseEvent) => this.go(e)}>
              <span class="ic"><sw-icon name="home" size=${18}></sw-icon></span><span class="txt">${tr('לממשק הביתי')}</span></a></li>`
          : nothing}
        ${this.editHomeHref
          ? html`<li><a href=${this.editHomeHref} data-menu-edit-home @click=${(e: MouseEvent) => this.go(e)}>
              <span class="ic"><sw-icon name="edit" size=${18}></sw-icon></span><span class="txt">${tr('עריכת המסך הראשי')}</span></a></li>`
          : nothing}
        ${this.settingsHref
          ? html`<li><a href=${this.settingsHref} data-menu-settings @click=${(e: MouseEvent) => this.go(e)}>
              <span class="ic"><sw-icon name="system" size=${18}></sw-icon></span><span class="txt">${tr('מערכת')}</span></a></li>`
          : nothing}
        ${this.updateHref
          ? html`<li class="update"><a href=${this.updateHref} data-menu-update @click=${(e: MouseEvent) => this.go(e)}>
              <span class="ic"><sw-icon name="refresh" size=${18}></sw-icon></span><span class="txt">${tr('עדכון זמין')}</span><span class="dot" aria-hidden="true"></span></a></li>`
          : this.restartHref
            ? html`<li class="update"><a href=${this.restartHref} data-menu-restart @click=${(e: MouseEvent) => this.go(e)}>
                <span class="ic"><sw-icon name="power" size=${18}></sw-icon></span><span class="txt">${tr('נדרשת הפעלה מחדש')}</span><span class="dot" aria-hidden="true"></span></a></li>`
            : nothing}
        ${hasAccount
          ? html`<li><button type="button" data-menu-account aria-haspopup="true" @click=${() => this.goLevel('account')}>
              <span class="ic"><sw-icon name="user" size=${18}></sw-icon></span><span class="txt">${tr('החשבון שלי')}</span><sw-icon class="chev" name="chevron" size=${16}></sw-icon></button></li>`
          : nothing}
      </ul>
      ${REMOTE
        ? html`<footer><button type="button" data-profile-signout data-arx-signout @click=${() => void arxLogout('logout')}>
            <span class="ic"><sw-icon name="logout" size=${18}></sw-icon></span><span class="txt">${tr('יציאה')}</span></button></footer>`
        : nothing}
    `;
  }

  private renderAccount() {
    const acc = this.accountItems();
    return html`
      <header>
        <button type="button" class="x" data-menu-back aria-label=${tr('חזרה')} title=${tr('חזרה')} @click=${() => this.goLevel('main')}><sw-icon name="chevronBack" size=${18}></sw-icon></button>
        <h2>${tr('החשבון שלי')}</h2>
        <button type="button" class="x" aria-label=${tr('סגור')} title=${tr('סגור')} @click=${() => this.close()}><sw-icon name="close" size=${18}></sw-icon></button>
      </header>
      <ul data-menu-level="account">
        ${acc.order
          ? html`<li><button type="button" data-menu-nav-order @click=${() => this.dispatchEvent(new CustomEvent('nav-order', { bubbles: true, composed: true }))}>
              <span class="ic"><sw-icon name="grip" size=${18}></sw-icon></span><span class="txt">${tr('סדר הלשוניות')}</span></button></li>`
          : nothing}
        ${acc.prefs
          ? html`<li><a href="#/system/notifications" data-menu-notify-prefs @click=${(e: MouseEvent) => this.go(e)}>
              <span class="ic"><sw-icon name="bellSettings" size=${18}></sw-icon></span><span class="txt">${tr('הגדרות התראות')}</span></a></li>`
          : nothing}
        ${acc.home
          ? html`<li><details data-my-home @toggle=${(e: Event) => this.onHomeToggle((e.currentTarget as HTMLDetailsElement).open)}>
              <summary><span class="ic"><sw-icon name="dashboard" size=${18}></sw-icon></span><span class="txt">${tr('המסך שלי')}</span><sw-icon class="chev" name="chevron" size=${14}></sw-icon></summary>
              <div class="sessions">${this.open && this.homeOpen && this.homeReady ? html`<sw-home-personal></sw-home-personal>` : nothing}</div>
            </details></li>`
          : nothing}
        ${acc.lang
          ? html`<li><details data-my-lang @toggle=${(e: Event) => (this.langOpen = (e.currentTarget as HTMLDetailsElement).open)}>
              <summary aria-busy=${this.waiting === 'langOpen'} @click=${(e: Event) => void this.onSectionPress('langOpen', e)}><span class="ic"><sw-icon name="globe" size=${18}></sw-icon></span><span class="txt">${tr('שפה')}</span>${this.sectionEnd('langOpen')}</summary>
              <div class="sessions">${this.sectionBody('langOpen', html`<sw-lang-prefs></sw-lang-prefs>`)}</div>
            </details></li>`
          : nothing}
        ${acc.video
          ? html`<li><details data-my-video @toggle=${(e: Event) => (this.videoOpen = (e.currentTarget as HTMLDetailsElement).open)}>
              <summary aria-busy=${this.waiting === 'videoOpen'} @click=${(e: Event) => void this.onSectionPress('videoOpen', e)}><span class="ic"><sw-icon name="live" size=${18}></sw-icon></span><span class="txt">${tr('וידאו')}</span>${this.sectionEnd('videoOpen')}</summary>
              <div class="sessions">${this.sectionBody('videoOpen', html`<sw-video-prefs></sw-video-prefs>`)}</div>
            </details></li>`
          : nothing}
        ${acc.wiskey
          ? html`<li><details data-my-wiskey @toggle=${(e: Event) => (this.wiskeyOpen = (e.currentTarget as HTMLDetailsElement).open)}>
              <summary aria-busy=${this.waiting === 'wiskeyOpen'} @click=${(e: Event) => void this.onSectionPress('wiskeyOpen', e)}><span class="ic"><sw-icon name="door" size=${18}></sw-icon></span><span class="txt">WisKey</span>${this.sectionEnd('wiskeyOpen')}</summary>
              <div class="sessions">${this.sectionBody('wiskeyOpen', html`<sw-wiskey-prefs></sw-wiskey-prefs>`)}</div>
            </details></li>`
          : nothing}
        ${acc.sessions
          ? html`<li><details data-my-sessions @toggle=${(e: Event) => (this.sessionsOpen = (e.currentTarget as HTMLDetailsElement).open)}>
              <summary aria-busy=${this.waiting === 'sessionsOpen'} @click=${(e: Event) => void this.onSectionPress('sessionsOpen', e)}><span class="ic"><sw-icon name="users" size=${18}></sw-icon></span><span class="txt">${tr('הכניסות שלי')}</span>${this.sectionEnd('sessionsOpen')}</summary>
              <div class="sessions">${this.sectionBody('sessionsOpen', html`<sw-remote-sessions compact scope="own" @remote-signed-out=${(e: CustomEvent<{ everywhere?: boolean; unanswered?: boolean }>) => void logoutAfterRevoke(e.detail)}></sw-remote-sessions>`)}</div>
            </details></li>`
          : nothing}
        ${acc.staff
          ? html`<li><details data-my-staff-mobile @toggle=${(e: Event) => {
              this.staffOpen = (e.currentTarget as HTMLDetailsElement).open;
              if (this.staffOpen) void import('../tickets/staff-mine'); // loaded only when opened (the tickets texts stay out of the shell)
            }}>
              <summary><span class="ic"><sw-icon name="link" size=${18}></sw-icon></span><span class="txt">${tr('נייד לקישורי עבודה')}</span><sw-icon class="chev" name="chevron" size=${14}></sw-icon></summary>
              <div class="sessions">${this.open && this.staffOpen ? html`<tickets-staff-mine></tickets-staff-mine>` : nothing}</div>
            </details></li>`
          : nothing}
        ${acc.factor
          ? html`<li><details data-my-security data-my-second-factor @toggle=${(e: Event) => this.onFactorToggle((e.currentTarget as HTMLDetailsElement).open)}>
              <summary><span class="ic"><sw-icon name="shield" size=${18}></sw-icon></span><span class="txt">${trm('אבטחה')}</span><sw-icon class="chev" name="chevron" size=${14}></sw-icon></summary>
              <div class="sessions">${this.open && this.factorOpen && this.factorReady ? html`<sw-account-security></sw-account-security>` : nothing}</div>
            </details></li>`
          : nothing}
        ${acc.device
          ? html`<li><details data-my-device @toggle=${(e: Event) => (this.deviceOpen = (e.currentTarget as HTMLDetailsElement).open)}>
              <summary aria-busy=${this.waiting === 'deviceOpen'} @click=${(e: Event) => void this.onSectionPress('deviceOpen', e)}><span class="ic"><sw-icon name="sensor" size=${18}></sw-icon></span><span class="txt">${t('nativeDevice.title')}</span>${this.sectionEnd('deviceOpen')}</summary>
              <div class="sessions">${this.sectionBody('deviceOpen', html`<sw-native-device-card></sw-native-device-card>`)}</div>
            </details></li>`
          : nothing}
        ${acc.android
          ? html`<li><button type="button" data-arx-switch-server @click=${() => {
              this.close();
              switchServer();
            }}><span class="ic"><sw-icon name="list" size=${18}></sw-icon></span><span class="txt">${tr('החלף שרת')}</span></button></li>`
          : nothing}
      </ul>
    `;
  }

  render() {
    return html`
      <div class="scrim" @click=${() => this.close()}></div>
      <div class="panel" role="dialog" aria-modal="true" aria-label=${tr('תפריט המשתמש')} data-profile-menu-panel data-user-menu data-level=${this.level} ?inert=${!this.open}>
        <span class="grab" aria-hidden="true"></span>
        ${this.level === 'account' ? this.renderAccount() : this.renderMain()}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'sw-user-menu': SwUserMenu;
  }
}

import { LitElement, html, nothing, css, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-icon';
import '../components/sw-state-panel';
import '../components/sw-page';
import '../components/sw-button';
import { describeError } from '../api/client';
import { calendarsApi, type CalendarsApi, type Calendar } from '../api/calendars';
import { getDevicesTree } from '../api/devices';
import { isApi } from '../api/session';
import type { RouteState } from '../router';
import { calendarsBase, CALENDARS_SETTINGS_HREF } from '../shell/nav';
import { calAccess, onCalAccess, refreshCalendars, type CalAccess } from './access';
import { CAL_EVENTS, CAL_VIEWS, calSub, type CalCtx, type CalView, type NewEventDetail, type NewMaintDetail } from './ctx';
import { calCss } from './styles';
import { PageLookController } from '../design/page-look';
import { tr } from '../i18n/msg/calendars';
import './view-calendar';
import './view-rooms';
import './event-drawer';
import './view-approvals';
import './view-maint';
import './maint-drawer';
import './view-manage';
import './resident';
import { ToastController } from '../components/toast-controller';
import { canOpen } from '../shell/can-open';

const TAB_LABEL: Record<CalView, string> = { cal: tr('יומן'), rooms: tr('חדרים לפי שעות'), approvals: tr('אישורים'), maint: tr('תחזוקה'), manage: tr('ניהול יומנים') };
const TAB_SHORT: Record<CalView, string> = { cal: tr('יומן'), rooms: tr('חדרים'), approvals: tr('אישורים'), maint: tr('תחזוקה'), manage: tr('ניהול') };

/**
 * CALENDARS-UI-2310: "יומנים" - the module's page (the approved round-8 mock-up). The head (title, floor chips), the view tabs (יומן · חדרים לפי
 * שעות · אישורים · תחזוקה · ניהול יומנים, each offered by the viewer's rights), the search and "חדש"; below, one view that fills the rest of
 * the screen without a page scroll (owner rule 2026-10-24: views page instead). On the phone a viewer without a managing right gets the
 * resident flow (הזמנת חדר · ההזמנות שלי). The module off, no right, loading (skeleton after 300 ms, or the spinner - owner answer 26 as a
 * setting), error and "no calendar yet" are their own states.
 */
@customElement('calendars-page')
export class CalendarsPage extends LitElement {
  protected readonly pageLook = new PageLookController(this); // the page's scheme / skin on the host (SW-TOGGLE-LTR-2640)
  static styles = [calCss, css`
    /* AUDIT30-F2 (#6): the page frame is the shared sw-page (title, actions at the row's end); the frame fills the screen, the view the rest */
    :host { display: flex; flex-direction: column; min-block-size: 0; flex: 1; overflow: hidden; }
    sw-page { flex: 1; min-block-size: 0; }
    .page-state { display: flex; flex-direction: column; flex: 1; min-block-size: 0; padding: 14px var(--sw-page-pad) 20px; }
    .floors { display: flex; gap: 8px; flex-wrap: nowrap; overflow: hidden; min-inline-size: 0; }
    .bar { display: flex; align-items: center; gap: 10px 12px; flex-wrap: wrap; }
    .tabs { display: inline-flex; gap: 2px; padding: 4px; border-radius: var(--sw-r-pill); background: var(--sw-surface-3); max-inline-size: 100%; overflow: hidden; }
    .tab { font: inherit; font-size: var(--sw-fs-md); border: 0; background: transparent; color: var(--sw-text-2); padding: 0 14px; min-block-size: 34px; border-radius: var(--sw-r-pill);
      cursor: pointer; display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; text-decoration: none; -webkit-tap-highlight-color: transparent; }
    .tab[aria-current='page'] { background: var(--sw-seg-key, var(--sw-surface-solid)); color: var(--sw-seg-key-ink, var(--sw-heading)); font-weight: var(--sw-fw-semibold); box-shadow: var(--sw-seg-thumb-shadow, var(--sw-shadow-1)); }
    /* AUDIT30-F5 (touch): the view tabs are 44 px targets on a coarse pointer */
    @media (pointer: coarse) { .tab { min-block-size: 44px; } }
    .tab .n { color: var(--sw-text-3); font-weight: var(--sw-fw-semibold); }
    /* DARK-SEG-ALL-2380: on the dark light pill the count takes the key's dark label (light keeps the muted ink) */
    .tab[aria-current='page'] .n { color: var(--sw-seg-key-ink, var(--sw-text-3)); }
    .search { display: inline-flex; align-items: center; gap: 8px; min-block-size: var(--sw-ctl-h-lg); padding: 0 14px; border-radius: var(--sw-r-pill); border: 1px solid var(--sw-border);
      background: var(--sw-surface-solid); inline-size: 220px; max-inline-size: 100%; }
    .search input { font: inherit; font-size: var(--sw-fs-md); border: 0; outline: 0; background: transparent; color: var(--sw-text); min-inline-size: 0; flex: 1; }
    .body { flex: 1; min-block-size: 0; display: flex; flex-direction: column; }
    .body > * { flex: 1; min-block-size: 0; }
    .loading { display: grid; grid-template-columns: minmax(0, 1fr) 280px; gap: 14px; flex: 1; min-block-size: 0; }
    .loading .panel { gap: 10px; }
    .center { display: grid; place-items: center; flex: 1; }
    /* AUDIT30-F2 (#8, owner Q5 option A assumed): on the phone the one primary action is a floating button in the bottom corner */
    @media (max-width: 767px) {
      .new { position: fixed; z-index: var(--sw-z-drawer); inset-block-end: calc(var(--sw-bottomnav-h) + var(--sw-s-3) + env(safe-area-inset-bottom, 0px));
        inset-inline-end: var(--sw-page-pad-phone); box-shadow: var(--sw-shadow-3); border-radius: var(--sw-r-pill); }
    }
    .toast { position: fixed; inset-block-end: 24px; inset-inline-start: 50%; transform: translateX(50%); background: var(--sw-toast-bg); color: var(--sw-toast-text); padding: 10px 16px;
      border-radius: var(--sw-r-pill); font-size: var(--sw-fs-md); z-index: var(--sw-z-toast); box-shadow: var(--sw-shadow-3); max-inline-size: calc(100vw - 32px); }
    @media (max-width: 1179px) { .loading { grid-template-columns: minmax(0, 1fr); } .loading .side { display: none; } }
    @media (max-width: 699px) {
      .page-state { padding: 10px var(--sw-page-pad-phone); }
      .bar { gap: 8px; }
      .tabs { inline-size: 100%; }
      .tab { flex: 1; justify-content: center; padding: 0 6px; font-size: var(--sw-fs-sm); }
      .search { display: none; }
      .toast { inset-block-end: calc(var(--sw-bottomnav-h) + 16px + env(safe-area-inset-bottom)); }
    }
  `];

  @property({ attribute: false }) route: RouteState | null = null;
  @state() private access: CalAccess = calAccess();
  @state() private cals: Calendar[] | null = null;
  @state() private error = '';
  @state() private floor = '';
  @state() private q = '';
  @state() private floorNames: Record<string, string> = {};
  @state() private slow = false;
  @state() private device: CalCtx['device'] = 'desktop';
  @state() private drawer: { kind: 'event'; d: NewEventDetail } | { kind: 'maint'; d: NewMaintDetail } | null = null;
  /** CR-CMP2-TOAST-2440 (07:F12): the flash message and its one timer (stopped when the element leaves the page). */
  private readonly toaster = new ToastController(this, { ms: 3200 });
  private get toastText(): string {
    return this.toaster.text;
  }
  private api: CalendarsApi | null = null;
  private stop: (() => void) | null = null;
  private slowTimer = 0;
  private onResize = () => this.measure();

  connectedCallback(): void {
    super.connectedCallback();
    this.measure();
    window.addEventListener('resize', this.onResize);
    this.stop = onCalAccess((a) => (this.access = a));
    // always re-read the module state on open (one shared request): rights or settings changed elsewhere since the navigation read it
    void refreshCalendars();
    void this.load();
    this.addEventListener(CAL_EVENTS.newEvent, (e: Event) => (this.drawer = { kind: 'event', d: (e as CustomEvent<NewEventDetail>).detail ?? {} }));
    this.addEventListener(CAL_EVENTS.newMaint, (e: Event) => (this.drawer = { kind: 'maint', d: (e as CustomEvent<NewMaintDetail>).detail ?? {} }));
    this.addEventListener(CAL_EVENTS.changed, () => void this.load(true));
    this.addEventListener(CAL_EVENTS.toast, (e: Event) => this.toast((e as CustomEvent<string>).detail));
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener('resize', this.onResize);
    this.stop?.();
    clearTimeout(this.slowTimer);
  }

  protected willUpdate(changed: PropertyValues<this>): void {
    // a view tab or a hash parameter of the demo changed: the data may differ (data=worst / empty / error)
    const old = changed.get('route') as RouteState | undefined;
    if (changed.has('route') && old && old.params.toString() !== this.route?.params.toString()) {
      if (old.params.get('role') !== this.route?.params.get('role')) void refreshCalendars(); // the demo's role decides the rights
      void this.load();
    }
  }

  private measure(): void {
    const w = window.innerWidth;
    this.device = w < 700 ? 'phone' : w < 1180 ? 'tablet' : 'desktop';
  }

  private async load(quiet = false): Promise<void> {
    if (!quiet) {
      this.error = '';
      this.slow = false;
      clearTimeout(this.slowTimer);
      // owner answer 26A: the skeleton only after 300 ms, so a fast answer never flashes
      this.slowTimer = window.setTimeout(() => (this.slow = true), 300);
    }
    try {
      this.api ??= await calendarsApi();
      const [{ calendars }] = await Promise.all([this.api.calendars(), this.loadFloors()]);
      this.cals = calendars.filter((c) => !c.archived);
      this.error = '';
    } catch (e) {
      if (!quiet) this.cals = null;
      this.error = describeError(e);
    } finally {
      clearTimeout(this.slowTimer);
    }
  }

  private async loadFloors(): Promise<void> {
    if (!isApi() || Object.keys(this.floorNames).length) return;
    try {
      const t = await getDevicesTree();
      this.floorNames = Object.fromEntries((t.floors ?? []).map((f) => [f.floor_id, f.name]));
    } catch {
      /* the chips fall back to the names the calendars carry */
    }
  }

  private toast(text: string): void {
    this.toaster.show(text);
  }

  private get view(): CalView {
    const s = this.route?.segments ?? [];
    const v = (this.route?.mode === 'devices' ? s[2] : s[1]) as CalView | undefined;
    return v && CAL_VIEWS.includes(v) ? v : 'cal';
  }

  private get sub(): string {
    return calSub(this.route); // FIX-FE-2570: a broken `%` link must not throw
  }

  private manages(): boolean {
    return (this.cals ?? []).some((c) => c.my_role === 'manage');
  }

  private offered(v: CalView): boolean {
    const can = this.access.can;
    if (v === 'approvals') return this.manages();
    if (v === 'maint') return can.maintenance;
    if (v === 'manage') return can.manage || this.manages();
    return true;
  }

  private ctx(): CalCtx {
    return { api: this.api as CalendarsApi, access: this.access, cals: this.cals ?? [], floor: this.floor, q: this.q, base: calendarsBase(this.route), sub: this.sub, now: new Date(),
      device: this.device, manages: this.manages() };
  }

  private floors(): { id: string; name: string }[] {
    const seen = new Map<string, string>();
    for (const c of this.cals ?? []) if (c.floor_id && !seen.has(c.floor_id)) seen.set(c.floor_id, this.floorNames[c.floor_id] ?? c.floor_name ?? c.floor_id);
    return [...seen].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, 'he'));
  }

  render() {
    const a = this.access;
    if (a.enabled === false && isApi()) {
      return html`<sw-page heading=${tr('יומנים')} wide><div class="center"><sw-state-panel icon="calendar" state="empty" data-cal-state="off" heading=${tr('מודול היומנים כבוי')}
        hint=${a.can.configure ? tr('אפשר להפעיל אותו בהגדרות ‹ יומנים.') : tr('מנהל המערכת יכול להפעיל אותו.')} actionLabel=${a.can.configure && canOpen(CALENDARS_SETTINGS_HREF) ? tr('הפעלת מודול היומנים') : '' /* CAL-SWITCH-REACH-2321: leads to Settings › יומנים, the module's switch */}
        @action=${() => (location.hash = CALENDARS_SETTINGS_HREF)}></sw-state-panel></div></sw-page>`;
    }
    if (a.enabled && !a.can.view) return html`<sw-page heading=${tr('יומנים')} wide><div class="center"><sw-state-panel state="forbidden" data-cal-state="forbidden" heading=${tr('אין לך גישה ליומנים')}></sw-state-panel></div></sw-page>`;
    const phoneResident = this.device === 'phone' && !!this.cals && !this.manages() && !a.can.manage && !a.can.maintenance;
    const body = html`<div class="body" data-cal-body data-view=${this.view}>${this.content(phoneResident)}</div>`;
    // AUDIT30-F2 (#6): the shared page frame; the resident's phone flow keeps its own compact head (no page title)
    return html`
      ${phoneResident ? html`<div class="page-state">${body}</div>` : html`<sw-page heading=${tr('יומנים')} wide data-cal-page>${this.newButton()}${this.head()}${body}</sw-page>`}
      ${this.drawer?.kind === 'event' && this.api ? html`<cal-event-drawer .ctx=${this.ctx()} .detail=${this.drawer.d} @close=${() => (this.drawer = null)}></cal-event-drawer>` : nothing}
      ${this.drawer?.kind === 'maint' && this.api ? html`<cal-maint-drawer .ctx=${this.ctx()} .detail=${this.drawer.d} @close=${() => (this.drawer = null)}></cal-maint-drawer>` : nothing}
      ${this.toastText ? html`<div class="toast" role="status" data-cal-toast>${this.toastText}</div>` : nothing}`;
  }

  private head() {
    const floors = this.floors();
    const views = CAL_VIEWS.filter((v) => this.offered(v));
    const base = calendarsBase(this.route);
    const phone = this.device === 'phone';
    const pending = (this.cals ?? []).filter((c) => c.my_role === 'manage').reduce((n, c) => n + c.pending_count, 0);
    return html`
      <div class="bar">
        <nav class="tabs" aria-label=${tr('תצוגות היומנים')}>
          ${views.map((v) => html`<a class="tab" href=${`${base}/${v}${this.demoQuery()}`} aria-current=${this.view === v ? 'page' : 'false'} data-cal-tab=${v}>
            ${phone ? TAB_SHORT[v] : TAB_LABEL[v]}${v === 'approvals' && pending ? html`<span class="count num">${pending > 99 ? '99+' : pending}</span>` : nothing}${v === 'manage' && !phone ? html`<span class="n num">${(this.cals ?? []).length}</span>` : nothing}</a>`)}
        </nav>
        ${floors.length > 1 ? html`<div class="floors" role="group" aria-label=${tr('קומה')}>
          <button type="button" class="chipb" aria-pressed=${String(this.floor === '')} data-floor="" @click=${() => (this.floor = '')}>${tr('הכל')}</button>
          ${floors.map((f) => html`<button type="button" class="chipb" aria-pressed=${String(this.floor === f.id)} data-floor=${f.id} @click=${() => (this.floor = f.id)}>${f.name}</button>`)}
        </div>` : nothing}
        <span class="sp"></span>
        <label class="search"><sw-icon name="search" size="16"></sw-icon><span class="vh">${tr('חיפוש ביומנים')}</span>
          <input type="search" placeholder=${tr('חיפוש ביומנים')} .value=${this.q} @input=${(e: Event) => (this.q = (e.target as HTMLInputElement).value)} data-cal-search></label>
      </div>`;
  }

  /** The demo's hash parameters (data / role / mode) travel with the tabs, so a worst-case screen stays worst-case. */
  private demoQuery(): string {
    if (isApi()) return '';
    const p = this.route?.params.toString() ?? '';
    return p ? `?${p}` : '';
  }

  private newButton() {
    const can = this.access.can;
    if (this.view === 'maint') {
      return can.maintenance ? this.primary(tr('חלון תחזוקה'), () => (this.drawer = { kind: 'maint', d: {} })) : nothing;
    }
    return can.book ? this.primary(tr('חדש'), () => (this.drawer = { kind: 'event', d: {} })) : nothing;
  }

  /** AUDIT30-F2 (#8): the one primary action - the shared button in the page's actions slot (a floating button on the phone). */
  private primary(label: string, open: () => void) {
    return html`<sw-button slot="actions" class="new" variant="primary" size=${this.device === 'phone' ? 'lg' : 'md'} icon="plus" data-cal-new @click=${open}>${label}</sw-button>`;
  }

  private content(resident: boolean) {
    if (this.error && !this.cals) {
      return html`<div class="center"><sw-state-panel state="error" data-cal-state="error" heading=${tr('לא הצלחנו לטעון את היומנים')} hint=${this.error} actionLabel=${tr('לנסות שוב')}
        @action=${() => void this.load()}></sw-state-panel></div>`;
    }
    if (!this.cals || !this.api) return this.slow ? this.loadingView() : nothing;
    const ctx = this.ctx();
    if (resident) return html`<cal-resident .ctx=${ctx}></cal-resident>`;
    if (!this.cals.length && this.view !== 'manage') {
      return html`<div class="center"><sw-state-panel icon="calendar" state="empty" data-cal-state="empty" heading=${tr('אין עדיין יומנים')}
        hint=${this.access.can.manage ? tr('יומן לכל חדר, צוות, אחזקה או אירועים. אפשר להתחיל מחדר אחד.') : tr('כשיוגדר יומן שיש לך בו הרשאה, הוא יופיע כאן.')}
        actionLabel=${this.access.can.manage ? tr('יצירת יומן ראשון') : ''} @action=${() => (location.hash = `${calendarsBase(this.route)}/manage${this.demoQuery()}`)}></sw-state-panel></div>`;
    }
    switch (this.view) {
      case 'rooms': return html`<cal-view-rooms .ctx=${ctx}></cal-view-rooms>`;
      case 'approvals': return html`<cal-view-approvals .ctx=${ctx}></cal-view-approvals>`;
      case 'maint': return html`<cal-view-maint .ctx=${ctx}></cal-view-maint>`;
      case 'manage': return html`<cal-view-manage .ctx=${ctx}></cal-view-manage>`;
      default: return html`<cal-view-calendar .ctx=${ctx}></cal-view-calendar>`;
    }
  }

  /** Owner answer 26 as a setting: the skeleton of the page (default) or one spinner. */
  private loadingView() {
    if (this.access.ui.loading_style === 'spinner') return html`<div class="center" data-cal-state="loading"><div class="spin" role="status" aria-label=${tr('טוען')}></div></div>`;
    return html`<div class="loading" data-cal-state="loading" role="status" aria-label=${tr('טוען')}>
      <div class="panel">${Array.from({ length: 6 }, (_, i) => html`<div class="skel" style=${`block-size:${i ? 64 : 32}px`}></div>`)}</div>
      <div class="panel side">${Array.from({ length: 8 }, () => html`<div class="skel" style="block-size:22px"></div>`)}</div></div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'calendars-page': CalendarsPage;
  }
}

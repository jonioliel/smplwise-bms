import { LitElement, html, nothing, css, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { countHtml } from '../i18n/count-html';
import '../components/sw-icon';
import '../components/sw-drawer';
import '../components/sw-button';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import { ApiError, describeError } from '../api/client';
import { dateInputLang } from '../api/day-format';
import type { CalEvent, Calendar, EventPatch, EventPreview, NewEvent, OnBehalfKind, Occurrence } from '../api/calendars';
import { CAL_EVENTS, attendeeSlot, emit, type CalCtx, type NewEventDetail } from './ctx';
import { hintFor, stepOf } from './grid-logic';
import { DAY_SHORT, STATE_LABEL, addDays, atMinute, colorVar, ddmm, hm, isoDate, minutesOf, sameDay, startOfDay, whenText } from './model';
import { calCss } from './styles';
import { PageLookController } from '../design/page-look';
import { tr } from '../i18n/msg/calendars';
import { BEHALF_LABEL, localInstant, repeatSummary, rruleOf, type Repeat } from './booking-logic';
import { editableInDrawer } from './event-drawer-logic';
import { calErrorText } from './conflict-hint';
import './attendees-section'; // CAL-ATTENDEES-2343: the "מוזמנים" section (self-contained; reads / writes its own API)
import type { CalAttendeesSection } from './attendees-section';
import { errLineStyles } from '../styles/fragments';
import { LOADING, loadFailed, readLoad, valueOf, type Load } from '../components/load-state';

/**
 * CALENDARS-UI-2310 slice A: the new / edit booking drawer (the approved round-8 mock-up, screen 4). Permission-aware: an operator books for
 * himself only (the "on behalf" line is locked with the reason); a holder of calendar.book_for_others books on behalf of a team, class,
 * customer, department or vendor, with guest name + phone when the installation allows it (and the retention notice); a calendar's manager
 * needs no approval. The availability bar and the answer of POST /calendar/events/preview say before saving whether the time is free in
 * every occurrence and whether the request goes to approval (a request does not hold the time: the first approved wins, owner C2). The
 * server decides everything; errors 409 / 422 are shown in place.
 *
 * CAL-GRID-EDIT-2343 (owner, 02.11: approved): an existing entry is EDITABLE here for whoever may change it - a booker his own, an editor or
 * manager every entry (`can.edit`), a viewer never (read-only with the reason). A series edits its title / people only (its times stay; the
 * grid moves single entries). Moving an approved booking in a calendar that needs approval follows the calendar's `approved_move`: the change
 * goes to approval and the old slot stays held until the decision. The quick create's draft arrives with "פרטים נוספים". The attendee
 * picker (another branch) plugs into the marked slot (ctx.ts `calHooks.attendees`).
 */
@customElement('cal-event-drawer')
export class CalEventDrawer extends LitElement {
  protected readonly pageLook = new PageLookController(this); // the page's scheme / skin on the host (SW-TOGGLE-LTR-2640)
  static styles = [calCss, css`
    /* AUDIT30-F3 (#11, owner Q9 option A assumed): the shared modal drawer (sw-drawer modal: scrim, focus trap, Escape, focus return, the
       same header and action row as every drawer). CAL-GRID-EDIT-2343: a tall form scrolls inside the drawer's body, never the page. */
    :host { display: contents; }
    /* DIALOG-DRAWER-ONE-2439 (Q-DES-8B): on a phone the drawer rises to the full screen, like every drawer (was an 88 % sheet) */
    .content { display: flex; flex-direction: column; gap: 10px; min-inline-size: 0; }
    .lockline { display: flex; align-items: center; gap: 8px; color: var(--sw-text-2); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); padding: 8px 12px; border-radius: var(--sw-r-md);
      background: var(--sw-surface-3); }
    .ctls { display: flex; gap: 8px; min-inline-size: 0; align-items: center; }
    .ctls > .inp { flex: 1; }
    .ctls > .short { flex: 0 0 104px; }
    .selrow { position: relative; display: flex; align-items: center; }
    .selrow .dot { position: absolute; inset-inline-start: 12px; pointer-events: none; }
    .selrow select { padding-inline-start: 30px; }
    .selrow sw-icon { position: absolute; inset-inline-end: 10px; color: var(--sw-text-3); pointer-events: none; }
    .hint { display: flex; gap: 6px; align-items: flex-start; font-size: var(--sw-fs-sm); color: var(--sw-text-2); min-inline-size: 0; }
    .hint.ok { color: var(--sw-success-text); }
    .hint.bad { color: var(--sw-danger-text); }
    .hint.warn { color: var(--sw-warning-text); }
    .mini { position: relative; direction: ltr; block-size: 26px; border-radius: var(--sw-r-sm); background: var(--sw-surface-2); overflow: hidden; }
    .mini .busy { position: absolute; inset-block: 4px; border-radius: var(--sw-r-2xs); background: var(--sw-surface-3); box-shadow: inset 0 0 0 1px var(--sw-border-strong); }
    .mini .busy[data-mark='pending'] { background: transparent; box-shadow: none; outline: 1.5px dashed var(--sw-text-3); outline-offset: -1.5px; }
    .mini .slot { position: absolute; inset-block: 2px; border-radius: var(--sw-r-2xs); background: var(--sw-accent-soft); box-shadow: inset 0 0 0 2px var(--sw-accent); }
    .mini .slot.clash { background: var(--sw-danger-soft); box-shadow: inset 0 0 0 2px var(--sw-danger); }
    .scale { display: flex; justify-content: space-between; direction: ltr; font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
    .sugg { display: flex; gap: 6px; flex-wrap: wrap; }
    .sugg button { font: inherit; min-block-size: 30px; padding-inline: 12px; border-radius: var(--sw-r-pill); background: var(--sw-accent-soft); color: var(--sw-accent-text); border: 0;
      font-weight: var(--sw-fw-bold); font-size: var(--sw-fs-sm); cursor: pointer; }
    .col { display: flex; flex-direction: column; gap: 6px; min-inline-size: 0; }
    /* DIALOG-DRAWER-ONE-2439 (owner round 33, Q-DES-8B): the labels sit ABOVE the fields, as in every drawer and dialog (they were a
       96 px column beside them) */
    .fld { grid-template-columns: minmax(0, 1fr); gap: 4px; }
    .fld > label, .fld > .lbl { font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .fld > span:empty { display: none; }
    .note sw-icon { flex: none; color: var(--sw-accent-text); margin-block-start: 2px; }
    .note.warn sw-icon { color: var(--sw-warning-text); }
    .note.bad sw-icon { color: var(--sw-danger-text); }
    .note .muted { display: block; }
    ${errLineStyles}
    .slot:empty { display: none; }
    dl { margin: 0; display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 10px 14px; font-size: var(--sw-fs-md); }
    dt { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    dd { margin: 0; min-inline-size: 0; overflow-wrap: anywhere; color: var(--sw-text); }
    input[type='date'], input[type='time'] { font-variant-numeric: tabular-nums; }
    @media (max-width: 699px) {
      .content { gap: 8px; }
      .ctls { flex-wrap: wrap; }
      .ctls > .inp { flex: 1 1 120px; }
      .inp { min-block-size: 44px; }
    }
  `];

  @property({ attribute: false }) ctx: CalCtx | null = null;
  @property({ attribute: false }) detail: NewEventDetail | null = null;
  @state() private calId = '';
  @state() private evTitle = '';
  @state() private date = '';
  @state() private from = '';
  @state() private to = '';
  @state() private repeat: Repeat = 'none';
  @state() private count = 9;
  @state() private behalf: OnBehalfKind = 'self';
  @state() private behalfLabel = '';
  @state() private headcount = '';
  @state() private guestName = '';
  @state() private guestPhone = '';
  /** The entries of the chosen day; a day that was not read is unknown, never free (LOAD-FAILED-REST-B-2830). */
  @state() private day: Load<Occurrence[]> = LOADING;
  @state() private preview: EventPreview | null = null;
  /** What `preview` is worth: only `ready` answers for the time that is on the screen (CALENDAR-LOAD-FAILED-2830). */
  @state() private previewAt: 'none' | 'checking' | 'ready' | 'failed' = 'none';
  private previewSeq = 0;
  @state() private error = '';
  @state() private suggestions: { start: string; end: string }[] = [];
  @state() private busy = false;
  @state() private event: CalEvent | null = null;
  @state() private confirmCancel = false;
  /** SCR-38: what a cancel of a recurring entry covers - the one date the drawer was opened on, or the whole series (always said, never implied) */
  @state() private cancelScope: 'occurrence' | 'series' = 'series';
  @state() private retention: number | null = null;
  @state() private guestKinds: OnBehalfKind[] = ['customer', 'class'];
  @state() private editMode = false;
  @state() private notes = '';
  @state() private attendees: unknown = undefined;
  private previewTimer = 0;
  private dayKey = '';

  connectedCallback(): void {
    super.connectedCallback();
    const d = this.detail ?? {};
    if (d.eventId) {
      void this.loadEvent(d.eventId);
      return;
    }
    const ctx = this.ctx;
    const now = ctx?.now ?? new Date();
    const cal = this.bookable().find((c) => c.id === d.calendarId) ?? this.defaultCal();
    this.calId = cal?.id ?? '';
    const start = d.start ? new Date(d.start) : new Date(Math.ceil(now.getTime() / (30 * 60000)) * 30 * 60000);
    const end = d.end ? new Date(d.end) : new Date(start.getTime() + 60 * 60000);
    this.date = isoDate(start);
    this.from = hm(start);
    this.to = hm(end);
    // the quick create's draft ("פרטים נוספים"): nothing typed is lost
    if (d.title) this.evTitle = d.title;
    if (d.repeat) this.repeat = d.repeat;
    if (d.count) this.count = d.count;
    if (d.behalf && d.behalf in BEHALF_LABEL) this.behalf = d.behalf as OnBehalfKind;
    if (d.behalfLabel) this.behalfLabel = d.behalfLabel;
    if (d.headcount) this.headcount = String(d.headcount);
    if (Array.isArray(d.attendees) && d.attendees.length) this.attendees = [...d.attendees]; // CAL-ATTENDEES-2343: the quick create's attendees
    void this.loadSettings();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this.previewTimer);
  }

  protected firstUpdated(): void {
    // AUDIT30-F3: after the shared drawer moved focus into itself (its first frame), the booking's title takes it
    requestAnimationFrame(() => requestAnimationFrame(() => (this.renderRoot.querySelector('[data-cal-field="title"]') as HTMLInputElement | null)?.focus({ preventScroll: true })));
  }

  protected willUpdate(changed: PropertyValues): void {
    if (this.editMode && (changed.has('calId') || changed.has('date'))) void this.loadDay();
    if (this.event || this.detail?.eventId) return;
    if (['calId', 'date', 'from', 'to', 'repeat', 'count', 'behalf', 'headcount'].some((k) => changed.has(k))) this.schedulePreview();
    if (changed.has('calId') || changed.has('date')) void this.loadDay();
  }

  private bookable(): Calendar[] {
    return (this.ctx?.cals ?? []).filter((c) => !c.archived && c.my_role && c.my_role !== 'view' && c.type !== 'maintenance');
  }

  /** The first room the viewer manages (a calendar manager's own room), else the first room he may book, else any bookable calendar. */
  private defaultCal(): Calendar | undefined {
    const list = this.bookable();
    return list.find((c) => c.type === 'room' && c.my_role === 'manage') ?? list.find((c) => c.type === 'room') ?? list[0];
  }

  private cal(): Calendar | undefined {
    return this.ctx?.cals.find((c) => c.id === this.calId);
  }

  private async loadSettings(): Promise<void> {
    try {
      const { settings } = await (this.ctx as CalCtx).api.settings();
      this.retention = settings.guest_retention_days;
      this.guestKinds = settings.guest_details_kinds?.length ? settings.guest_details_kinds : this.guestKinds;
    } catch {
      /* the retention line falls back to a sentence without the number */
    }
  }

  private async loadEvent(id: string): Promise<void> {
    try {
      const ev = (await (this.ctx as CalCtx).api.event(id)).event;
      this.event = ev;
      this.cancelScope = ev.recurring && this.detail?.occurrenceKey ? 'occurrence' : 'series';
      if (editableInDrawer(ev, this.ctx?.now ?? new Date())) {
        const s = new Date(ev.start);
        this.calId = ev.calendar_id;
        this.evTitle = ev.title ?? '';
        this.notes = ev.notes ?? '';
        this.date = isoDate(s);
        this.from = hm(s);
        this.to = hm(ev.end);
        this.behalf = ev.on_behalf_kind ?? 'self';
        this.behalfLabel = ev.on_behalf_label ?? '';
        this.headcount = ev.headcount ? String(ev.headcount) : '';
        this.editMode = true;
        void this.loadSettings();
      }
    } catch (e) {
      this.error = describeError(e);
    }
  }

  /** The PATCH of the edit form: only what changed (times only for a single entry). */
  private patchBody(): EventPatch | null {
    const ev = this.event;
    const s = localInstant(this.date, this.from);
    const e = localInstant(this.date, this.to);
    if (!ev || !s || !e) return null;
    const ctx = this.ctx as CalCtx;
    const out: EventPatch = { revision: ev.revision };
    if (this.evTitle.trim() !== (ev.title ?? '')) out.title = this.evTitle.trim();
    if (this.notes !== (ev.notes ?? '')) out.notes = this.notes;
    if (!ev.recurring) {
      if (s.toISOString() !== new Date(ev.start).toISOString() || e.toISOString() !== new Date(ev.end).toISOString()) {
        out.start = s.toISOString();
        out.end = e.toISOString();
      }
      if (this.calId !== ev.calendar_id) out.calendar_id = this.calId;
    }
    const hc = parseInt(this.headcount, 10);
    const hcv = hc > 0 ? hc : null;
    if (hcv !== (ev.headcount ?? null)) out.headcount = hcv;
    if (ctx.access.can.book_for_others && (this.behalf !== (ev.on_behalf_kind ?? 'self') || this.behalfLabel.trim() !== (ev.on_behalf_label ?? ''))) {
      out.on_behalf = { kind: this.behalf, label: this.behalfLabel.trim() };
    }
    return out;
  }

  private async saveEdit(): Promise<void> {
    const p = this.problem();
    if (p) {
      this.error = p;
      return;
    }
    const body = this.patchBody();
    if (!body) return;
    if (Object.keys(body).length === 1) {
      this.close();
      return;
    }
    this.busy = true;
    this.error = '';
    try {
      const r = await (this.ctx as CalCtx).api.patchEvent((this.event as CalEvent).id, body);
      emit(this, CAL_EVENTS.changed);
      emit(this, CAL_EVENTS.toast, r.change_withdrawn ? tr('השינוי בוטל · ההזמנה חזרה למועד המאושר') : r.event.state === 'pending' && r.event.held ? tr('השינויים נשמרו · ממתין לאישור, המועד הקודם שמור')
        : r.event.state === 'pending' ? tr('השינויים נשמרו · ממתין לאישור') : tr('השינויים נשמרו'));
      this.close();
    } catch (e) {
      this.error = calErrorText(e);
    } finally {
      this.busy = false;
    }
  }

  /** CAL-GRID-EDIT-2343: the edit form's hint, from the day's entries (the preview endpoint is for new bookings). */
  private editHint() {
    const cal = this.cal();
    const s = localInstant(this.date, this.from);
    const e = localInstant(this.date, this.to);
    const ev = this.event;
    if (!cal || !s || !e || !ev || e <= s) return null;
    const moved = s.getTime() !== new Date(ev.start).getTime() || e.getTime() !== new Date(ev.end).getTime() || cal.id !== ev.calendar_id;
    if (!moved || this.day.at !== 'ready') return null;
    return hintFor({ cal, start: s, end: e, ignoreId: ev.id, moving: ev.state === 'confirmed' ? 'confirmed' : 'pending', behalf: this.behalf, headcount: parseInt(this.headcount, 10) || undefined },
      this.day.value, { contested_requests: 'queue', maintenance_overlap: 'first_holds', editors_bypass_approval: true, pending_holds_slot: false }, this.ctx?.now ?? new Date());
  }

  private async loadDay(): Promise<void> {
    const ctx = this.ctx;
    const day = localInstant(this.date, '00:00');
    if (!ctx || !day || !this.calId) return;
    const key = `${this.calId}|${this.date}`;
    if (key === this.dayKey) return;
    this.dayKey = key;
    this.day = LOADING;
    const calId = this.calId;
    const read = await readLoad(async () => (await ctx.api.occurrences(day.toISOString(), addDays(day, 1).toISOString(), [calId])).occurrences.filter((o) => ['confirmed', 'pending'].includes(o.state)));
    if (key !== this.dayKey) return;
    this.day = read;
    if (read.at === 'failed') this.dayKey = ''; // the same day may be asked for again
  }

  private body(): NewEvent | null {
    const s = localInstant(this.date, this.from);
    const e = localInstant(this.date, this.to);
    if (!s || !e || !this.calId) return null;
    const ctx = this.ctx as CalCtx;
    const out: NewEvent = { calendar_id: this.calId, kind: 'booking', title: this.evTitle.trim(), start: s.toISOString(), end: e.toISOString() };
    const rr = rruleOf(this.repeat, this.count);
    if (rr) out.rrule = rr;
    if (ctx.access.can.book_for_others && this.behalf !== 'self') out.on_behalf = { kind: this.behalf, label: this.behalfLabel.trim() };
    const hc = parseInt(this.headcount, 10);
    if (hc > 0) out.headcount = hc;
    if (this.guestsOffered() && (this.guestName.trim() || this.guestPhone.trim())) out.guests = [{ name: this.guestName.trim(), phone: this.guestPhone.trim() }];
    const attendees = (this.renderRoot.querySelector('cal-attendees-section') as CalAttendeesSection | null)?.payload() ?? []; // CAL-ATTENDEES-2343
    if (attendees.length) Object.assign(out, { attendees });
    return out;
  }

  private guestsOffered(): boolean {
    const ctx = this.ctx as CalCtx;
    return ctx.access.ui.guest_details_enabled && ctx.access.can.book_for_others && this.behalf !== 'self' && this.guestKinds.includes(this.behalf);
  }

  private schedulePreview(): void {
    clearTimeout(this.previewTimer);
    this.previewSeq += 1; // the answers on their way are for a time that changed
    this.previewAt = 'checking';
    this.previewTimer = window.setTimeout(() => void this.runPreview(), 250);
  }

  private async runPreview(): Promise<void> {
    const b = this.body();
    const seq = ++this.previewSeq;
    if (!b || new Date(b.end) <= new Date(b.start)) {
      this.preview = null;
      this.previewAt = 'none';
      return;
    }
    this.previewAt = 'checking';
    try {
      const preview = await (this.ctx as CalCtx).api.previewEvent({ ...b, title: b.title || tr('בדיקה') });
      if (seq !== this.previewSeq) return;
      this.preview = preview;
      this.previewAt = 'ready';
    } catch {
      if (seq !== this.previewSeq) return;
      this.preview = null;
      this.previewAt = 'failed';
    }
  }

  private close(): void {
    this.dispatchEvent(new Event('close'));
  }

  /** The shared drawer closed itself (Escape, the scrim, its close button): its composed event stops here, the page gets the module's own. */
  private onDrawerClose = (e: Event): void => {
    e.stopPropagation();
    this.close();
  };

  private problem(): string {
    const s = localInstant(this.date, this.from);
    const e = localInstant(this.date, this.to);
    if (!this.calId) return tr('אין יומן שאפשר להזמין בו.');
    if (!this.evTitle.trim()) return tr('חסרה כותרת.');
    if (!s || !e) return tr('חסר תאריך או שעה.');
    if (e <= s) return tr('שעת הסיום לפני שעת ההתחלה.');
    if (this.behalf !== 'self' && !this.behalfLabel.trim()) return tr('חסר שם ה{who}.', { who: BEHALF_LABEL[this.behalf] });
    return '';
  }

  private async submit(): Promise<void> {
    const p = this.problem();
    if (p) {
      this.error = p;
      return;
    }
    const b = this.body() as NewEvent;
    this.busy = true;
    this.error = '';
    this.suggestions = [];
    try {
      const r = await (this.ctx as CalCtx).api.createEvent(b);
      emit(this, CAL_EVENTS.changed);
      emit(this, CAL_EVENTS.toast, r.state === 'pending' ? tr('הבקשה נשלחה לאישור') : tr('ההזמנה נשמרה'));
      this.close();
    } catch (e) {
      this.error = calErrorText(e);
      if (e instanceof ApiError && Array.isArray((e.body.details as { suggestions?: unknown }).suggestions)) {
        this.suggestions = ((e.body.details as { suggestions: { start: string; end: string }[] }).suggestions).slice(0, 3);
      }
    } finally {
      this.busy = false;
    }
  }

  private take(s: { start: string; end: string }): void {
    const a = new Date(s.start);
    this.date = isoDate(a);
    this.from = hm(a);
    this.to = hm(s.end);
    this.suggestions = [];
    this.error = '';
  }

  render() {
    const ctx = this.ctx;
    if (!ctx) return nothing;
    const existing = !!this.detail?.eventId;
    return this.editMode ? this.form() : existing ? this.viewEvent() : this.form();
  }

  /** AUDIT30-F3: every face of the drawer (an entry, a new booking, an edit) is the one shared modal drawer. */
  private frame(kind: string, heading: string, sub: string, body: unknown, footer: unknown, end: unknown = nothing) {
    return html`<sw-drawer modal open heading=${heading} subheading=${sub} data-cal-drawer=${kind} @close=${this.onDrawerClose}>
        <div class="content">${body}</div>
        <div slot="footer" style="display:contents">${footer}</div>
        ${end === nothing ? nothing : html`<div slot="footer-end" style="display:contents">${end}</div>`}
      </sw-drawer>`;
  }

  // ---------- an existing entry ----------
  private viewEvent() {
    const ctx = this.ctx as CalCtx;
    const ev = this.event;
    const cal = ev ? ctx.cals.find((c) => c.id === ev.calendar_id) : undefined;
    const canCancel = !!ev && ev.can.cancel && ['confirmed', 'displaced'].includes(ev.state);
    const canWithdraw = !!ev && ev.state === 'pending' && (ev.can.cancel || ev.can.edit);
    return this.frame('event', ev ? ev.title ?? tr('תפוס') : tr('טוען…'), cal?.name ?? '', html`
        ${ev ? html`<dl>
          <dt>${tr('מתי')}</dt><dd class="num">${whenText(ev.start, ev.end, ctx.now).split(' · ')[0]} · <span class="ltr">${hm(ev.start)}–${hm(ev.end)}</span>${ev.recurring ? ` · ${tr('חוזר')}` : ''}</dd>
          <dt>${tr('מצב')}</dt><dd><span class=${`chip ${ev.state === 'confirmed' ? 'ok' : ev.state === 'pending' ? 'dash' : ev.state === 'displaced' ? 'warn' : ''}`}>${STATE_LABEL[ev.state]}</span>${ev.contested ? html` <span class="chip warn">${tr('מתחרה על החלון')}</span>` : nothing}</dd>
          ${ev.organizer ? html`<dt>${tr('מארגן')}</dt><dd>${ev.organizer.name}</dd>` : nothing}
          ${ev.on_behalf_label ? html`<dt>${tr('בשם')}</dt><dd>${ev.on_behalf_label}</dd>` : nothing}
          ${ev.headcount ? html`<dt>${tr('משתתפים')}</dt><dd class="num">${ev.headcount}</dd>` : nothing}
          ${ev.notes ? html`<dt>${tr('הערות')}</dt><dd>${ev.notes}</dd>` : nothing}
        </dl>
        <cal-attendees-section .eventId=${ev.id}></cal-attendees-section>
        ${ev.sync_flag ? html`<div class="note bad" role="note"><sw-icon name="warning" size="18"></sw-icon><div><b>${tr('מסומן להחלטה')}</b><span class="muted">${ev.sync_flag === 'conflict' ? tr('התנגשות עם יומן חיצוני: שתי ההזמנות נשמרו. ההחלטה בהגדרות ‹ חיבורי יומן.') : ev.sync_flag === 'unsynced' ? tr('האירוע יובא מיומן חיצוני שכבר לא מסונכרן. ההחלטה בהגדרות ‹ חיבורי יומן.') : ev.sync_flag === 'push_failed' ? tr('היומן החיצוני סירב לפרסם את האירוע. ההחלטה בהגדרות ‹ חיבורי יומן.') : ev.sync_flag === 'delete_failed' ? tr('היומן החיצוני סירב למחוק את האירוע: הוא עדיין מופיע שם. ההחלטה בהגדרות ‹ חיבורי יומן.') : tr('האירוע נמחק ביומן החיצוני.')}</span></div></div>` : nothing}
        ${!editableInDrawer(ev, ctx.now) && ['pending', 'confirmed'].includes(ev.state) ? html`<div class="note" role="note" data-cal-readonly-why><sw-icon name="lock" size="18"></sw-icon><div><b>${tr('צפייה בלבד')}</b>
          <span class="muted">${!ev.can.edit ? tr('רק המארגן או מנהל היומן יכולים לשנות.') : new Date(ev.end) <= ctx.now ? tr('המועד כבר עבר.') : ev.kind === 'maintenance' ? tr('חלון תחזוקה נערך בלשונית "תחזוקה".') : tr('אירוע מיומן חיצוני.')}</span></div></div>` : nothing}
        ${ev.state === 'displaced' ? html`<div class="note warn" role="note"><sw-icon name="warning" size="18"></sw-icon><div><b>${tr('ההזמנה נדחקה בגלל תחזוקה')}</b><span class="muted">${tr('היא לא נמחקה. אפשר לבחור מועד אחר ולבטל אותה.')}</span></div></div>` : nothing}
        ${this.confirmCancel ? this.cancelNote(ev, canWithdraw) : nothing}`
        : this.error ? nothing : html`<div class="skel" style="block-size:120px"></div>`}
        ${this.error ? html`<div class="err" role="alert" data-cal-error>${this.error}</div>` : nothing}`,
      html`<sw-button variant="secondary" data-cal-close @click=${() => this.close()}>${tr('סגירה')}</sw-button>`,
      canCancel || canWithdraw ? html`<sw-button variant=${this.confirmCancel ? 'danger' : 'ghost'} icon="trash" ?disabled=${this.busy} data-cal-cancel-event @click=${() => void this.cancelEvent(canWithdraw)}>
          ${this.confirmCancel ? this.confirmLabel(ev as CalEvent, canWithdraw) : canWithdraw ? tr('משיכת הבקשה') : tr('ביטול ההזמנה')}</sw-button>` : nothing);
  }

  /** SCR-38: the one date this drawer was opened on (its local key, as the grid's delete sends it), when the entry is a recurring booking
   * (a pending request is withdrawn or cancelled as a whole, as on the home screen - home-p2-api.ts `cancelBody`). */
  private occurrence(ev: CalEvent): { key: string; label: string } | null {
    const key = ev.recurring && ev.state !== 'pending' ? this.detail?.occurrenceKey : undefined;
    if (!key || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(key)) return null;
    const at = new Date(this.detail?.occurrenceStart ?? key);
    return { key, label: Number.isNaN(at.getTime()) ? key.slice(0, 10) : `${DAY_SHORT[at.getDay()]} ${ddmm(at)}` };
  }

  /** The confirm step: a recurring entry asks WHAT to cancel (this date / the whole series); without a known date it says the series. */
  private cancelNote(ev: CalEvent, withdraw: boolean) {
    const occ = !withdraw ? this.occurrence(ev) : null;
    const series = ev.recurring && (!occ || this.cancelScope === 'series');
    return html`<div class="note warn" role="alert" data-cal-cancel-note><sw-icon name="warning" size="18"></sw-icon><div class="col"><b>${withdraw ? tr('למשוך את הבקשה?') : ev.recurring ? tr('מה לבטל?') : tr('לבטל את ההזמנה?')}</b>
      ${occ ? html`<sw-segmented radio label=${tr('מה לבטל')} value=${this.cancelScope} data-cal-cancel-scope @change=${(e: CustomEvent<SegmentedChange>) => (this.cancelScope = e.detail.value as 'occurrence' | 'series')}
          .options=${[{ value: 'occurrence', label: tr('רק {date}', { date: occ.label }), attrs: { 'data-scope': 'occurrence' } }, { value: 'series', label: tr('כל הסדרה'), attrs: { 'data-scope': 'series' } }]}></sw-segmented>` : nothing}
      <span class="muted">${series ? tr('הביטול חל על כל הסדרה.') : ev.recurring ? tr('שאר המועדים נשארים') : tr('המועד יתפנה לאחרים.')}</span></div></div>`;
  }

  private confirmLabel(ev: CalEvent, withdraw: boolean): string {
    if (withdraw || !ev.recurring) return tr('כן, לבטל');
    return this.occurrence(ev) && this.cancelScope === 'occurrence' ? tr('ביטול המועד') : tr('ביטול הסדרה');
  }

  private async cancelEvent(withdraw: boolean): Promise<void> {
    if (!this.confirmCancel) {
      this.confirmCancel = true;
      // SCR-38: the question (and its choice) is where the eye is, also in a long form scrolled down
      void this.updateComplete.then(() => this.renderRoot.querySelector('[data-cal-cancel-note]')?.scrollIntoView({ block: 'nearest' }));
      return;
    }
    const ev = this.event as CalEvent;
    const occ = !withdraw && this.cancelScope === 'occurrence' ? this.occurrence(ev) : null;
    this.busy = true;
    try {
      const api = (this.ctx as CalCtx).api;
      if (withdraw) await api.withdrawEvent(ev.id, ev.revision);
      else await api.cancelEvent(ev.id, ev.revision, occ?.key, ev.recurring && !occ);
      emit(this, CAL_EVENTS.changed);
      emit(this, CAL_EVENTS.toast, withdraw && ev.held ? tr('בקשת השינוי נמשכה · ההזמנה חזרה למועד הקודם') : withdraw ? tr('הבקשה נמשכה') : occ ? tr('המועד {date} בוטל', { date: occ.label }) : ev.recurring ? tr('הסדרה בוטלה') : tr('ההזמנה בוטלה'));
      this.close();
    } catch (e) {
      this.error = describeError(e);
      this.confirmCancel = false;
    } finally {
      this.busy = false;
    }
  }

  // ---------- a new booking ----------
  private roleLine(cal: Calendar | undefined): string {
    const ctx = this.ctx as CalCtx;
    if (cal?.my_role === 'manage') return tr('ניהול היומן "{name}" · ללא צורך באישור', { name: cal.name });
    if (ctx.access.can.book_for_others) return tr('מזמין גם בשם אחרים');
    return tr('יוצר הזמנות שלו בלבד');
  }

  private form() {
    const ctx = this.ctx as CalCtx;
    const cal = this.cal();
    const list = this.bookable();
    const behalfOk = ctx.access.can.book_for_others;
    const start = localInstant(this.date, this.from);
    const end = localInstant(this.date, this.to);
    const conflicts = this.previewAt === 'ready' ? this.preview?.conflicts ?? [] : [];
    const needsApproval = !!this.preview?.needs_approval_by.length && cal?.my_role !== 'manage';
    const toApproval = needsApproval || conflicts.length > 0;
    const hc = parseInt(this.headcount, 10);
    const over = !!cal?.capacity && hc > cal.capacity;
    const sub = cal ? [cal.name, cal.floor_name].filter(Boolean).join(' · ') : '';
    const ev = this.editMode ? this.event : null;
    const series = !!ev?.recurring;
    const hint = ev ? this.editHint() : null;
    const toReq = ev ? !!hint && (hint.level === 'pend' || hint.level === 'contest') : toApproval;
    return this.frame(ev ? 'edit' : 'new', ev ? tr('עריכת הזמנה') : tr('הזמנה חדשה'), sub, html`
        <div class="lockline" data-cal-roleline><sw-icon name="shield" size="16"></sw-icon><span class="ell">${this.roleLine(cal)}</span></div>
        ${ev && this.confirmCancel ? this.cancelNote(ev, ev.state === 'pending' && !!ev.held) : nothing /* SCR-38: at the top, in view when the cancel is pressed */}
        ${ev?.held ? html`<div class="note warn" role="note" data-cal-held-note><sw-icon name="warning" size="18"></sw-icon><div><b>${tr('בקשת שינוי ממתינה')}</b>
          <span class="muted">${tr('המועד הקודם')} <span class="ltr num">${hm(ev.held.start)}–${hm(ev.held.end)}</span> ${tr('שמור עד שתתקבל החלטה.')}</span></div></div>` : nothing}
        ${series ? html`<div class="note" role="note" data-cal-series-note><sw-icon name="refresh" size="18"></sw-icon><div><b>${tr('אירוע חוזר')}</b><span class="muted">${tr('כאן משנים כותרת ומשתתפים לכל הסדרה. את השעות של מועד אחד משנים מהלוח.')}</span></div></div>` : nothing}
        ${!list.length ? html`<div class="note warn" role="note"><sw-icon name="lock" size="18"></sw-icon><div><b>${tr('אין יומן שאפשר להזמין בו')}</b><span class="muted">${tr('מנהל היומן יכול לתת הרשאה.')}</span></div></div>` : nothing}
        <div class="fld"><label for="cal">${tr('יומן')}</label>
          <div class="selrow"><span class="dot" style=${`--h:${colorVar(cal?.color)}`}></span>
            <select id="cal" class="inp" data-cal-field="calendar" .value=${this.calId} ?disabled=${series} @change=${(e: Event) => (this.calId = (e.target as HTMLSelectElement).value)}>
              ${list.map((c) => html`<option value=${c.id} ?selected=${c.id === this.calId}>${c.name}</option>`)}</select><sw-icon name="chevronDown" size="16"></sw-icon></div></div>
        <div class="fld"><label for="t">${tr('כותרת')}</label><input id="t" class="inp" maxlength="200" data-cal-field="title" .value=${this.evTitle} placeholder=${tr('למשל: ישיבת צוות')} @input=${(e: Event) => (this.evTitle = (e.target as HTMLInputElement).value)}></div>
        <div class="fld"><span class="lbl">${tr('מתי')}</span><div class="ctls">
          <input type="date" lang=${dateInputLang()} class="inp" aria-label=${tr('תאריך')} data-cal-field="date" .value=${this.date} ?disabled=${series} @change=${(e: Event) => (this.date = (e.target as HTMLInputElement).value)}>
          <input type="time" lang=${dateInputLang()} class="inp short" aria-label=${tr('שעת התחלה')} step=${stepOf(cal) * 60} data-cal-field="from" .value=${this.from} ?disabled=${series} @change=${(e: Event) => (this.from = (e.target as HTMLInputElement).value)}>
          <input type="time" lang=${dateInputLang()} class="inp short" aria-label=${tr('שעת סיום')} step=${stepOf(cal) * 60} data-cal-field="to" .value=${this.to} ?disabled=${series} @change=${(e: Event) => (this.to = (e.target as HTMLInputElement).value)}></div></div>
        ${ev ? nothing : html`<div class="fld"><label for="rep">${tr('חזרה')}</label><div class="ctls">
          <select id="rep" class="inp" data-cal-field="repeat" .value=${this.repeat} @change=${(e: Event) => (this.repeat = (e.target as HTMLSelectElement).value as Repeat)}>
            <option value="none" ?selected=${this.repeat === 'none'}>${tr('פעם אחת')}</option><option value="weekly" ?selected=${this.repeat === 'weekly'}>${tr('כל שבוע')}</option><option value="daily" ?selected=${this.repeat === 'daily'}>${tr('כל יום')}</option></select>
          ${this.repeat !== 'none' ? html`<input type="number" class="inp short num" min="2" max="104" aria-label=${tr('מספר מועדים')} data-cal-field="count" .value=${String(this.count)} @input=${(e: Event) => (this.count = parseInt((e.target as HTMLInputElement).value, 10) || 2)}>` : nothing}</div></div>`}
        ${!ev && this.repeat !== 'none' && start ? html`<div class="fld"><span></span><span class="hint num" data-cal-repeat-summary><sw-icon name="refresh" size="14"></sw-icon><span class="ell">${repeatSummary(this.repeat, this.count, start)}</span></span></div>` : nothing}
        <div class="fld top"><span class="lbl">${tr('הזמינות')}</span><div class="col">${ev ? this.editAvailability(start, end, hint) : this.availability(start, end, conflicts)}</div></div>
        ${behalfOk ? html`
          <div class="fld"><label for="bh">${tr('בשם')}</label><div class="ctls">
            <select id="bh" class="inp short" data-cal-field="behalf" .value=${this.behalf} @change=${(e: Event) => (this.behalf = (e.target as HTMLSelectElement).value as OnBehalfKind)}>
              ${(Object.keys(BEHALF_LABEL) as OnBehalfKind[]).map((k) => html`<option value=${k} ?selected=${k === this.behalf}>${BEHALF_LABEL[k]}</option>`)}</select>
            ${this.behalf !== 'self' ? html`<input class="inp" maxlength="80" aria-label=${tr('שם ה{who}', { who: BEHALF_LABEL[this.behalf] })} data-cal-field="behalf-label" .value=${this.behalfLabel} placeholder=${tr('שם ה{who}', { who: BEHALF_LABEL[this.behalf] })} @input=${(e: Event) => (this.behalfLabel = (e.target as HTMLInputElement).value)}>` : nothing}</div></div>`
          : html`<div class="lockline" data-cal-behalf-locked><sw-icon name="lock" size="16"></sw-icon><span>${tr('הזמנה בשם צוות, חוג או לקוח - למי שקיבל את ההרשאה')}</span></div>`}
        <div class="fld"><label for="hc">${tr('משתתפים')}</label><div class="ctls">
          <input id="hc" type="number" min="1" class="inp short num" inputmode="numeric" data-cal-field="headcount" .value=${this.headcount} @input=${(e: Event) => (this.headcount = (e.target as HTMLInputElement).value)}>
          ${cal?.capacity ? html`<span class=${`hint${over ? ' bad' : ''}`} data-cal-capacity-hint><span>${tr('מתוך')} ${countHtml(cal.capacity, tr('מקומות'))}${over ? ` · ${tr('יותר מהקיבולת')}` : ''}</span></span>` : nothing}</div></div>
        <div class="slot" data-cal-slot="attendees">${attendeeSlot({ surface: 'drawer', calendarId: this.calId, eventId: ev?.id, value: this.attendees, onChange: (v) => (this.attendees = v) })}</div>
        ${ev ? html`<div class="fld top"><label for="nt">${tr('הערות')}</label><textarea id="nt" class="inp" rows="2" maxlength="2000" style="padding-block:8px;resize:none" data-cal-field="notes" .value=${this.notes}
          @input=${(e: Event) => (this.notes = (e.target as HTMLTextAreaElement).value)}></textarea></div>` : nothing}
        ${this.guestsOffered() ? html`<div class="fld top"><span class="lbl">${tr('פרטי אורח')}</span><div class="col">
            <div class="ctls"><input class="inp" maxlength="80" aria-label=${tr('שם האורח')} placeholder=${tr('שם')} data-cal-field="guest-name" .value=${this.guestName} @input=${(e: Event) => (this.guestName = (e.target as HTMLInputElement).value)}>
              <input class="inp num ltr" type="tel" inputmode="tel" maxlength="20" aria-label=${tr('טלפון האורח')} placeholder="050-000-0000" data-cal-field="guest-phone" .value=${this.guestPhone} @input=${(e: Event) => (this.guestPhone = (e.target as HTMLInputElement).value)}></div>
            <span class="hint" data-cal-retention><sw-icon name="clock" size="14"></sw-icon><span>${this.retention === null ? tr('השם והטלפון יימחקו אחרי המועד האחרון, לפי הגדרות השמירה.') : this.retention === 0 ? tr('השם והטלפון יימחקו בסיום המועד האחרון.') : html`${tr('השם והטלפון יימחקו')} <span class="num">${this.retention}</span> ${tr('יום אחרי המועד האחרון.')}`}${this.behalfLabel.trim() ? ` ${tr('התווית "{label}" נשארת.', { label: this.behalfLabel.trim() })}` : ''}</span></span></div></div>` : nothing}
        ${!ev && toApproval ? html`<div class="note" role="note" data-cal-approval-note><sw-icon name="info" size="18"></sw-icon><div><b>${tr('הבקשה תישלח לאישור')}</b>
          <span class="muted">${conflicts.length ? `${tr('המועד חופף להזמנה שכבר אושרה; הבקשה תיכנס לתור והמנהל יחליט.')} ` : ''}${cal?.owner.name ? `${tr('{name}, מנהל/ת היומן, ת/יקבל התראה.', { name: cal.owner.name })} ` : ''}${tr('בקשה לא שומרת את המועד: מי שמאושר ראשון מקבל אותו.')}</span></div></div>` : nothing}
        ${this.error ? html`<div class="err" role="alert" data-cal-error>${this.error}</div>` : nothing}
        ${this.suggestions.length ? html`<div class="sugg">${this.suggestions.map((s) => html`<button type="button" class="num ltr" @click=${() => this.take(s)}>${hm(s.start)}–${hm(s.end)}</button>`)}</div>` : nothing}`,
      html`<sw-button variant="primary" icon="check" ?disabled=${this.busy || !list.length || hint?.level === 'bad'} data-cal-submit @click=${() => void (ev ? this.saveEdit() : this.submit())}>${toReq ? tr('שליחה לאישור') : tr('שמירה')}</sw-button>
        <sw-button variant="secondary" data-cal-dismiss @click=${() => this.close()}>${tr('ביטול')}</sw-button>`,
      ev ? html`<sw-button variant=${this.confirmCancel ? 'danger' : 'ghost'} icon="trash" ?disabled=${this.busy} data-cal-cancel-event
          @click=${() => void this.cancelEvent(ev.state === 'pending' && !!ev.held)}>${this.confirmCancel ? this.confirmLabel(ev, ev.state === 'pending' && !!ev.held) : ev.held ? tr('משיכת השינוי') : ev.state === 'pending' ? tr('משיכת הבקשה') : tr('ביטול ההזמנה')}</sw-button>` : nothing);
  }

  /** The edit form's availability: the day bar, and what moving it there means (from the day's entries; the server decides on save). */
  private editAvailability(start: Date | null, end: Date | null, hint: ReturnType<CalEventDrawer['editHint']>) {
    const bar = this.availability(start, end, hint?.contested ? [{ calendar_id: this.calId, start: hint.contested.start, end: hint.contested.end, title: hint.contested.title, state: 'confirmed' }] : []);
    if (!hint) return html`${bar}`;
    const cls = hint.level === 'bad' || hint.level === 'contest' ? 'bad' : hint.level === 'pend' ? 'warn' : 'ok';
    const text = hint.level === 'ok' ? (hint.warn ?? tr('פנוי')) : hint.level === 'pend' && this.event?.state === 'confirmed' ? tr('{reason}. המועד הנוכחי נשמר עד ההחלטה', { reason: hint.reason ?? '' }) : hint.reason;
    return html`${bar}<span class=${`hint ${cls}`} data-cal-edit-hint=${hint.level}><sw-icon name=${cls === 'ok' ? 'check' : cls === 'warn' ? 'info' : 'warning'} size="14"></sw-icon><span>${text}</span></span>`;
  }

  /** The day of the chosen calendar 07:00-22:00 with the asked time on it; the hint says whether every occurrence is free. */
  private availability(start: Date | null, end: Date | null, conflicts: EventPreview['conflicts']) {
    const from = 7;
    const to = 22;
    const total = (to - from) * 60;
    const day = start ? startOfDay(start) : null;
    // SCR-37: by the wall clock of the day (a 23 / 25-hour DST day draws 10:00 at 10:00); other days clamp to the bar's ends
    const wall = (d: Date) => (sameDay(d, day as Date) ? minutesOf(d) : d < (day as Date) ? 0 : 1440);
    const pct = (d: Date) => Math.min(100, Math.max(0, ((wall(d) - from * 60) / total) * 100));
    const clash = conflicts.length > 0;
    const n = this.repeat === 'none' ? 1 : Math.min(Math.max(this.count, 2), 104);
    const cal = this.cal();
    const gap = cal?.buffer_after_min ?? 0;
    const nextFree = clash && start && end ? this.nextFree(start, end) : null;
    return html`<div class="mini" aria-hidden="true" data-cal-mini>
        ${day ? (valueOf(this.day) ?? []).map((o) => html`<div class="busy" data-mark=${o.state === 'pending' ? 'pending' : ''} style=${`left:${pct(new Date(o.start))}%;width:${pct(new Date(o.end)) - pct(new Date(o.start))}%`}></div>`) : nothing}
        ${start && end && end > start ? html`<div class=${`slot${clash ? ' clash' : ''}`} style=${`left:${pct(start)}%;width:${Math.max(1, pct(end) - pct(start))}%`}></div>` : nothing}
      </div>
      <div class="scale num"><span>07:00</span><span>12:00</span><span>17:00</span><span>22:00</span></div>
      ${this.day.at === 'failed' ? loadFailed({ error: this.day.error, heading: tr('ההזמנות של היום הזה לא נטענו'), retry: () => this.loadDay() }) : nothing}
      ${this.editMode ? nothing : this.previewAt === 'checking' ? html`<span class="hint" data-cal-avail="checking" aria-hidden="true">&nbsp;</span>`
        : this.previewAt === 'failed' ? loadFailed({ heading: tr('לא נבדק אם המועד פנוי'), retry: () => this.runPreview() }) : nothing}
      ${this.previewAt !== 'ready' || this.editMode ? nothing : clash
        ? html`<span class="hint bad" data-cal-avail="clash"><sw-icon name="warning" size="14"></sw-icon><span class="ell"><b>${n > 1 ? html`${countHtml(conflicts.length, tr('מועדים מתנגשים'))}` : tr('המועד תפוס')}</b>${conflicts[0] ? html` · <span class="num ltr">${ddmm(new Date(conflicts[0].start))} ${hm(conflicts[0].start)}–${hm(conflicts[0].end)}</span>${conflicts[0].title !== undefined ? ` (${conflicts[0].title ?? tr('הזמנה אחרת')})` : ''}` : nothing}</span></span>
          ${nextFree ? html`<div class="sugg"><button type="button" class="num ltr" data-cal-suggest @click=${() => this.take(nextFree)}>${hm(nextFree.start)}–${hm(nextFree.end)}</button></div>` : nothing}`
        : html`<span class="hint ok" data-cal-avail="free"><sw-icon name="check" size="14"></sw-icon><span class="ell"><b>${n > 1 ? html`${tr('פנוי בכל')} <span class="num">${n}</span> ${tr('המועדים')}` : tr('פנוי')}</b>${gap ? html` · ${tr('כולל')} <span class="num">${gap}</span> ${tr('דק׳ הפסקה אחרי')}` : nothing}</span></span>`}`;
  }

  /** The first start on the same day (15-minute steps, until 22:00) where the same length meets no entry of the day. */
  private nextFree(start: Date, end: Date): { start: string; end: string } | null {
    if (this.day.at !== 'ready') return null; // a time is suggested only by a day that was read
    const busy = this.day.value;
    const len = end.getTime() - start.getTime();
    const limit = atMinute(start, 22 * 60); // SCR-37: 22:00 by the clock
    for (let t = start.getTime() + 15 * 60000; t + len <= limit.getTime(); t += 15 * 60000) {
      const s = new Date(t);
      const e = new Date(t + len);
      if (!busy.some((o) => o.state === 'confirmed' && new Date(o.start) < e && new Date(o.end) > s)) return { start: s.toISOString(), end: e.toISOString() };
    }
    return null;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'cal-event-drawer': CalEventDrawer;
  }
}

import { LitElement, html, nothing, css } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-icon';
import '../components/sw-drawer';
import '../components/sw-button';
import { Latest } from '../api/latest';
import { ApiError, describeError } from '../api/client';
import { calErrorText } from './conflict-hint';
import { dateInputLang } from '../api/day-format';
import type { MaintPreview, OverlapMode } from '../api/calendars';
import { CAL_EVENTS, emit, type CalCtx, type NewMaintDetail } from './ctx';
import { calCss } from './styles';
import { PageLookController } from '../design/page-look';
import { tr } from '../i18n/msg/calendars';
import { addDays, colorVar, ddmm, hm, isoDate, OVERLAP_LABEL, sameDay, STATE_LABEL } from './model';
import { errLineStyles } from '../styles/fragments';

/** What saving does in each overlap mode (contract section 8, C3; the warning itself is shown in every mode). */
const MODE_TEXT: Record<OverlapMode, string> = {
  first_holds: tr('החלון יישמר כממתין ומסומן "מתחרה". אף הזמנה לא נדחקת עד שמנהלי החדרים מחליטים.'),
  override_notify: tr('ההזמנות החופפות יעברו ל"נדחק" (לא נמחקות) והמארגנים יקבלו הודעה עם 3 זמנים חלופיים.'),
  block: tr('השמירה חסומה. הזיזו את החלון או בחרו זמן פנוי.'),
  ask: tr('בחרו מה יקרה להזמנות החופפות.'),
};

/**
 * CALENDARS-UI-2310 slice B: "חלון תחזוקה חדש" - a maintenance window over one or more rooms. The overlap with existing entries is previewed
 * before saving (POST /calendar/maintenance/preview) and always shown; what saving does follows the installation's (or the room's own)
 * overlap mode - the first confirmed holds (default, the window waits as a request), maintenance wins and the organizers are told, it cannot
 * be placed (free windows of the same length are offered), or ask each time (the planner chooses, the choice is stored with the window).
 */
@customElement('cal-maint-drawer')
export class CalMaintDrawer extends LitElement {
  protected readonly pageLook = new PageLookController(this); // the page's scheme / skin on the host (SW-TOGGLE-LTR-2640)
  static styles = [calCss, css`
    /* AUDIT30-F3 (#11, owner Q9 option A assumed): the shared modal drawer (scrim, focus trap, Escape, focus return, one header and action row) */
    :host { display: contents; }
    /* DIALOG-DRAWER-ONE-2439 (Q-DES-8B): on a phone the drawer rises to the full screen, like every drawer (was an 88 % sheet) */
    /* DIALOG-DRAWER-ONE-2439 (owner round 33, Q-DES-8B): the labels sit above the fields, as in every drawer and dialog */
    .fld { grid-template-columns: minmax(0, 1fr); gap: 4px; }
    .fld > label, .fld > .lbl { font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .content { display: flex; flex-direction: column; gap: 12px; min-inline-size: 0; }
    .ctls { display: flex; gap: 8px; min-inline-size: 0; }
    .ctls > .inp { inline-size: auto; flex: 1 1 0; padding-inline: 10px; }
    .ctls > .inp[type='date'] { flex-grow: 1.5; }
    .rooms { display: flex; flex-wrap: wrap; gap: 6px; }
    .room { font: inherit; font-size: var(--sw-fs-sm); display: inline-flex; align-items: center; gap: 6px; min-block-size: 32px; padding: 0 12px; border-radius: var(--sw-r-pill);
      border: 1px solid var(--sw-border); background: var(--sw-surface-solid); color: var(--sw-text-2); cursor: pointer; max-inline-size: 100%; }
    .room[aria-pressed='true'] { background: var(--sw-accent-soft); color: var(--sw-heading); border-color: transparent; font-weight: var(--sw-fw-semibold); }
    .room span.ell { max-inline-size: 180px; }
    .ovl { display: flex; flex-direction: column; gap: 6px; padding: 12px 14px; border-radius: var(--sw-r-lg); background: var(--sw-warning-soft); }
    .ovl.bad { background: var(--sw-danger-soft); }
    .ovl > b { display: flex; gap: 8px; align-items: center; color: var(--sw-heading); font-size: var(--sw-fs-md); }
    .orow { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-radius: var(--sw-r-md); background: var(--sw-surface-solid); min-inline-size: 0; }
    .orow .t { font-weight: var(--sw-fw-bold); color: var(--sw-heading); font-size: var(--sw-fs-md); }
    .orow .s { font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
    .modeline { font-size: var(--sw-fs-sm); color: var(--sw-text-3); display: flex; gap: 6px; align-items: center; }
    .modeline b { color: var(--sw-heading); }
    .opt { display: flex; gap: 10px; align-items: flex-start; padding: 10px 14px; border-radius: var(--sw-r-lg); background: var(--sw-surface-2); border: 1.5px solid transparent;
      cursor: pointer; text-align: start; font: inherit; color: inherit; inline-size: 100%; }
    .opt[aria-checked='true'] { border-color: var(--sw-accent); background: var(--sw-surface-solid); }
    .opt .rad { inline-size: 18px; block-size: 18px; border-radius: 50%; border: 2px solid var(--sw-border-strong); flex: none; margin-block-start: 2px; }
    .opt[aria-checked='true'] .rad { border: 5px solid var(--sw-accent); }
    .opt b { display: block; color: var(--sw-heading); font-size: var(--sw-fs-md); }
    .opt small { display: block; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .sugg { display: flex; gap: 8px; flex-wrap: wrap; }
    ${errLineStyles}
    .more { font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
    @media (max-width: 699px) {
      .content { gap: 10px; }
      .fld { grid-template-columns: minmax(0, 1fr); }
    }
  `];

  @property({ attribute: false }) ctx: CalCtx | null = null;
  @property({ attribute: false }) detail: NewMaintDetail | null = null;
  @state() private calId = '';
  @state() private evTitle = '';
  @state() private date = '';
  @state() private from = '';
  @state() private to = '';
  @state() private rooms: string[] = [];
  @state() private devices = '';
  @state() private preview: MaintPreview | null = null;
  @state() private decision: 'override_notify' | 'block' = 'override_notify';
  @state() private busy = false;
  @state() private err = '';
  private timer = 0;
  private previews = new Latest();

  connectedCallback(): void {
    super.connectedCallback();
    const now = this.ctx?.now ?? new Date();
    const d = this.detail ?? {};
    const s = d.start ? new Date(d.start) : new Date(Math.ceil(now.getTime() / 1_800_000) * 1_800_000 + 3_600_000);
    const e = d.end ? new Date(d.end) : new Date(s.getTime() + 150 * 60000);
    this.date = isoDate(s);
    this.from = hm(s);
    this.to = hm(e);
    this.calId = this.maintCals()[0]?.id ?? '';
    const rooms = this.roomCals();
    this.rooms = d.rooms?.length ? d.rooms.filter((r) => rooms.some((c) => c.id === r)) : rooms.slice(0, 1).map((c) => c.id);
    this.schedule();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this.timer);
  }

  /** The shared drawer closed itself (Escape, the scrim, its close button): its composed event stops here, the page gets the module's own. */
  private onDrawerClose = (e: Event): void => {
    e.stopPropagation();
    this.close();
  };

  private maintCals() {
    return (this.ctx?.cals ?? []).filter((c) => c.type === 'maintenance' && c.my_role && c.my_role !== 'view');
  }

  private roomCals() {
    return (this.ctx?.cals ?? []).filter((c) => c.type === 'room');
  }

  private span(): { start: string; end: string } | null {
    if (!this.date || !this.from || !this.to) return null;
    const s = new Date(`${this.date}T${this.from}:00`);
    let e = new Date(`${this.date}T${this.to}:00`);
    if (e <= s) e = addDays(e, 1);
    return Number.isNaN(s.getTime()) ? null : { start: s.toISOString(), end: e.toISOString() };
  }

  /** CALENDAR-LOAD-FAILED-2830: what was read for the hours before goes at once, and an answer still on the way is dropped. */
  private schedule(): void {
    clearTimeout(this.timer);
    this.previews.cancel();
    this.preview = null;
    this.timer = window.setTimeout(() => void this.runPreview(), 250);
  }

  private async runPreview(): Promise<void> {
    const current = this.previews.begin();
    const sp = this.span();
    if (!this.ctx || !sp || !this.rooms.length || !this.calId) {
      this.preview = null;
      return;
    }
    try {
      const r = await this.ctx.api.maintPreview({ calendar_id: this.calId, rooms: this.rooms, ...sp });
      if (!current()) return;
      this.preview = r;
      this.err = '';
    } catch (e) {
      if (!current()) return;
      this.preview = null;
      this.err = describeError(e);
    }
  }

  private close(): void {
    this.dispatchEvent(new CustomEvent('close'));
  }

  private async save(): Promise<void> {
    const sp = this.span();
    if (!this.ctx || !sp) return;
    if (!this.evTitle.trim()) {
      this.err = tr('צריך כותרת לחלון.');
      return;
    }
    const mode = this.preview?.mode;
    const overlaps = this.preview?.overlaps.length ?? 0;
    this.busy = true;
    this.err = '';
    try {
      const out = await this.ctx.api.maintPlace({ calendar_id: this.calId, title: this.evTitle.trim(), rooms: this.rooms, ...sp, notes: this.devices.trim() || undefined,
        overlap_decision: mode === 'ask' && overlaps ? this.decision : undefined });
      const n = out.displaced.length;
      emit(this, CAL_EVENTS.toast, out.event.state === 'pending' ? tr('החלון נשמר כממתין להחלטת מנהלי החדרים') : n ? tr('החלון הוצב; {n} הזמנות נדחקו והמארגנים קיבלו הודעה', { n }) : tr('חלון התחזוקה הוצב'));
      emit(this, CAL_EVENTS.changed);
      this.close();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'maintenance_overlap') this.err = tr('אי אפשר להציב את החלון מעל הזמנה. בחרו אחד מהזמנים הפנויים.');
      else if (e instanceof ApiError && e.code === 'overlap_decision_required') this.err = tr('יש חפיפה עם הזמנות קיימות. יש לבחור מה לעשות.');
      else this.err = calErrorText(e);
      void this.runPreview();
    } finally {
      this.busy = false;
    }
  }

  private useAlt(a: { start: string; end: string }): void {
    const s = new Date(a.start);
    this.date = isoDate(s);
    this.from = hm(s);
    this.to = hm(a.end);
    this.schedule();
  }

  render() {
    const cals = this.maintCals();
    const rooms = this.roomCals();
    const pv = this.preview;
    const overlaps = pv?.overlaps ?? [];
    const mode = pv?.mode ?? 'first_holds';
    const blocked = !!overlaps.length && (mode === 'block' || (mode === 'ask' && this.decision === 'block'));
    const now = this.ctx?.now ?? new Date();
    const sp = this.span();
    const dayText = sp ? (sameDay(new Date(sp.start), now) ? tr('היום') : ddmm(new Date(sp.start))) : '';
    const label = blocked ? tr('אי אפשר לשמור') : overlaps.length && mode === 'first_holds' ? tr('שמירה כממתין להחלטה') : tr('הצבת החלון');
    const shown = overlaps.slice(0, this.ctx?.device === 'phone' ? 2 : 3);
    const roomName = (id: string) => this.ctx?.cals.find((c) => c.id === id)?.name ?? '';
    return html`<sw-drawer modal open heading=${tr('חלון תחזוקה חדש')} subheading=${`${this.rooms.length === 1 ? tr('{n} חדר', { n: this.rooms.length }) : tr('{n} חדרים', { n: this.rooms.length })}${dayText ? ` · ${dayText}` : ''}`}
        data-maint-drawer data-mode=${mode} @close=${this.onDrawerClose}>
        <div class="content">
          ${!cals.length ? html`<div class="note warn" data-no-maint-cal><div><b>${tr('אין יומן אחזקה שאפשר להציב בו')}</b><span class="muted">${tr('מנהל המערכת יוצר יומן מסוג אחזקה במסך ניהול יומנים.')}</span></div></div>` : nothing}
          <div class="fld"><label for="mc">${tr('יומן')}</label><select id="mc" class="inp" .value=${this.calId} @change=${(e: Event) => { this.calId = (e.target as HTMLSelectElement).value; this.schedule(); }}>
            ${cals.map((c) => html`<option value=${c.id} ?selected=${c.id === this.calId}>${c.name}</option>`)}</select></div>
          <div class="fld"><label for="mt">${tr('כותרת')}</label><input id="mt" class="inp" maxlength="120" placeholder=${tr('למשל: החלפת גוף תאורה ובדיקת גלאים')} .value=${this.evTitle}
            @input=${(e: Event) => (this.evTitle = (e.target as HTMLInputElement).value)} data-maint-title></div>
          <div class="fld"><span class="lbl">${tr('מתי')}</span><div class="ctls">
            <input class="inp num" type="date" lang=${dateInputLang()} aria-label=${tr('תאריך')} .value=${this.date} @change=${(e: Event) => { this.date = (e.target as HTMLInputElement).value; this.schedule(); }}>
            <input class="inp num" type="time" lang=${dateInputLang()} step="900" aria-label=${tr('משעה')} .value=${this.from} @change=${(e: Event) => { this.from = (e.target as HTMLInputElement).value; this.schedule(); }} data-maint-from>
            <input class="inp num" type="time" lang=${dateInputLang()} step="900" aria-label=${tr('עד שעה')} .value=${this.to} @change=${(e: Event) => { this.to = (e.target as HTMLInputElement).value; this.schedule(); }} data-maint-to></div></div>
          <div class="fld"><span class="lbl">${tr('חדרים')}</span><div class="rooms" role="group" aria-label=${tr('חדרים')}>${rooms.slice(0, this.ctx?.device === 'phone' ? 6 : 10).map((c) => {
            const on = this.rooms.includes(c.id);
            return html`<button type="button" class="room" aria-pressed=${String(on)} data-room=${c.id} title=${c.name}
              @click=${() => { this.rooms = on ? this.rooms.filter((x) => x !== c.id) : [...this.rooms, c.id]; this.schedule(); }}><span class="dot" style=${`--h:${colorVar(c.color)}`}></span><span class="ell">${c.name}</span></button>`;
          })}</div></div>
          <div class="fld"><label for="md">${tr('מכשירים')}</label><input id="md" class="inp" maxlength="200" placeholder=${tr('למשל: תאורה ו-2 גלאי עשן · "צפויה חריגה"')} .value=${this.devices}
            @input=${(e: Event) => (this.devices = (e.target as HTMLInputElement).value)}></div>
          ${overlaps.length ? html`<div class=${`ovl ${mode === 'block' ? 'bad' : ''}`} data-overlaps>
            <b><sw-icon name="warning" size="16"></sw-icon>${tr('החלון חופף ל-')}<span class="num">${overlaps.length}</span> ${overlaps.length === 1 ? tr('הזמנה') : tr('הזמנות')}</b>
            ${shown.map((o) => html`<div class="orow" data-overlap=${o.event_id}><div class="grow"><div class="t ell" title=${o.title ?? tr('תפוס')}>${o.title ?? tr('תפוס')}</div>
              <div class="s ell">${roomName(o.calendar_id)}${o.organizer?.name ? ` · ${o.organizer.name}` : ''}</div></div>
              <b class="num ltr">${hm(o.start)}–${hm(o.end)}</b><span class=${`chip ${o.state === 'confirmed' ? 'ok' : 'dash'}`}>${o.state === 'confirmed' ? tr('מאושר') : STATE_LABEL[o.state]}</span></div>`)}
            ${overlaps.length > shown.length ? html`<span class="more num">${tr('ועוד {n}', { n: overlaps.length - shown.length })}</span>` : nothing}</div>
            <div class="modeline"><sw-icon name="info" size="14"></sw-icon>${tr('לפי ההגדרה:')} <b>${OVERLAP_LABEL[mode]}</b></div>
            ${mode === 'ask' ? html`<div role="radiogroup" aria-label=${tr('מה יקרה להזמנות')} style="display:flex;flex-direction:column;gap:6px">
                <button type="button" class="opt" role="radio" aria-checked=${String(this.decision === 'override_notify')} data-decision="override_notify" @click=${() => (this.decision = 'override_notify')}><span class="rad"></span><span><b>${tr('התחזוקה גוברת')}</b><small>${tr('ההזמנות נדחקות והמארגנים מקבלים הודעה')}</small></span></button>
                <button type="button" class="opt" role="radio" aria-checked=${String(this.decision === 'block')} data-decision="block" @click=${() => (this.decision = 'block')}><span class="rad"></span><span><b>${tr('לא להציב')}</b><small>${tr('לחזור ולבחור זמן אחר')}</small></span></button></div>`
              : html`<div class="muted" data-mode-text>${MODE_TEXT[mode]}</div>`}
            ${blocked && pv?.alternatives.length ? html`<div class="sugg" data-alternatives>${pv.alternatives.slice(0, 3).map((a) => html`<button type="button" class="btn sm" @click=${() => this.useAlt(a)}>
              ${sameDay(new Date(a.start), now) ? '' : `${ddmm(new Date(a.start))} `}<span class="num ltr">${hm(a.start)}–${hm(a.end)}</span></button>`)}</div>` : nothing}`
          : pv ? html`<div class="note" data-no-overlap><sw-icon name="check" size="16"></sw-icon><div><b>${tr('אין חפיפה עם הזמנות')}</b><span class="muted">${tr('החלון יוצב מיד.')}</span></div></div>` : nothing}
          ${this.err ? html`<div class="err" role="alert" data-maint-error>${this.err}</div>` : nothing}
        </div>
        <sw-button slot="footer" variant="primary" icon="wrench" ?disabled=${blocked || this.busy || !cals.length || !this.rooms.length} data-maint-save @click=${() => void this.save()}>${label}</sw-button>
        <sw-button slot="footer" variant="secondary" data-maint-cancel @click=${() => this.close()}>${tr('ביטול')}</sw-button>
      </sw-drawer>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'cal-maint-drawer': CalMaintDrawer;
  }
}

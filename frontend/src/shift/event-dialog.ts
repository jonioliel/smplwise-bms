import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import '../components/sw-avatar';
import '../components/sw-button';
import '../components/sw-dialog';
import '../components/sw-edit-conflict';
import '../components/sw-field';
import '../components/sw-icon';
import '../components/sw-segmented';
import '../components/sw-toggle';
import { toggled } from '../components/sw-toggle';
import type { SegmentedChange } from '../components/sw-segmented';
import { SharedEdit, type EditFields } from '../components/shared-edit';
import type { ConflictChoice } from '../components/sw-edit-conflict';
import { ticketsApi, type MetaDepartment } from '../api/tickets';
import { dateInputLang } from '../api/day-format';
import { ApiError } from '../api/client';
import { shiftArea, type EventState, type ShiftEvent, type ShiftNow, type ShiftPlace } from '../api/shift-area';
import { ticketsModuleOn } from '../shell/nav';
import { tr } from '../i18n/msg/shift-area';
import { areaPartsCss } from './area-css';
import { addDays, clockIn, dm, failText, instantOf, isConflict, runningOf, todayIn } from './area-text';

const PHOTO_MAX = 8 * 1024 * 1024;
const requestId = (): string => (typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `shift-${Date.now()}-${Math.random().toString(36).slice(2)}`);

interface Form { what: string; place: string; time: string; who: string; status: EventState }
const FIELDS: EditFields<Form, keyof Form> = { what: { of: ['what'] }, place: { of: ['place'] }, time: { of: ['time'] }, who: { of: ['who'] }, status: { of: ['status'] } };
const LABELS: Readonly<Record<keyof Form, string>> = { what: tr('מה קרה'), place: tr('איפה'), time: tr('שעה'), who: tr('מי מטפל'), status: tr('מצב') };

/**
 * SHIFT-SCREENS-2820: an event of the shift, new or written before: what, where, when, who handles it, a photo, open or handled, and with
 * the requests module a request to a department (opened as the person, by that module's own rules). The parts are saved one after the
 * other: when the event was written and its photo or request failed, the dialog stays and the next press sends only what is left. Of an event
 * that stands only what was changed here is sent, so a save never takes back what somebody else saved, nor opens what they closed;
 * what both changed waits for a choice between the two (LOST-EDITS-2820).
 */
@customElement('shift-event-dialog')
export class ShiftEventDialog extends LitElement {
  @property({ type: Boolean }) open = false;
  /** The event to change; null = a new one. */
  @property({ attribute: false }) event: ShiftEvent | null = null;
  @property({ attribute: false }) now: ShiftNow | null = null;
  @property({ type: Boolean, reflect: true }) phone = false;
  @state() private what = '';
  @state() private place = '';
  @state() private time = '';
  @state() private who = '';
  @state() private team = '';
  @state() private status: EventState = 'open';
  @state() private photo: File | null = null;
  /** The photo that is seen: of the event, or the one that was just chosen. */
  @state() private seen = '';
  @state() private large = false;
  @state() private ticket = false;
  @state() private dept = '';
  @state() private depts: readonly MetaDepartment[] = [];
  @state() private places: readonly ShiftPlace[] = [];
  @state() private error = '';
  @state() private busy = false;
  @query('input[type="file"]') private file!: HTMLInputElement | null;
  private saved: ShiftEvent | null = null;
  /** What was changed in an event that stands, against what is saved; null for a new event that was not written yet. */
  private edit: SharedEdit<Form, keyof Form> | null = null;
  /** The key of the new event: when the answer is lost and the press is repeated, the server returns the event it already has, as it was sent
   * the first time (`tried`), and what was changed since then follows. */
  private request = '';
  private tried: Form | null = null;

  static styles = [areaPartsCss, css`
    .form { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-3) var(--sw-s-4); }
    .form > .all { grid-column: 1 / -1; }
    .form .pick { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    :host([phone]) .pick button { min-block-size: 2.75rem; padding-inline: var(--sw-s-2); }
    .pic { display: flex; align-items: center; gap: var(--sw-s-3); min-block-size: 3rem; padding: var(--sw-s-1) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); font-size: var(--sw-fs-sm); }
    .pic button { all: unset; flex: none; display: grid; cursor: pointer; border-radius: var(--sw-r-md); }
    .pic button:focus-visible { outline: var(--sw-focus-w) solid var(--sw-accent); outline-offset: 0.125rem; }
    .pic img { inline-size: 4rem; block-size: 3rem; object-fit: cover; border-radius: var(--sw-r-md); }
    .big { margin: 0; display: grid; place-items: center; }
    .big img { max-inline-size: 100%; max-block-size: 55dvh; border-radius: var(--sw-r-md); }
    .pic span { flex: 1; min-inline-size: 0; }
  `];

  disconnectedCallback() {
    this.show('');
    super.disconnectedCallback();
  }
  private show(url: string) {
    if (this.seen) URL.revokeObjectURL(this.seen);
    this.seen = url;
  }
  private async readPhoto(id: string) {
    const url = await shiftArea.photo(id).catch(() => ''); // without it the line says that there is a photo
    if (this.open && this.event?.id === id && !this.photo) this.show(url);
    else if (url) URL.revokeObjectURL(url);
  }

  protected willUpdate(changed: Map<string, unknown>) {
    if (!changed.has('open')) {
      this.edit?.set(this.form);
      return;
    }
    this.show('');
    this.large = false;
    if (!this.open || !this.now) return;
    if (this.event?.photo) void this.readPhoto(this.event.id);
    const e = this.event;
    this.saved = e;
    this.edit = e ? new SharedEdit(FIELDS, this.formOf(e)) : null;
    this.request = requestId();
    this.tried = null;
    const may = this.mayIn();
    this.team = e?.team_id ?? may.find((t) => t.team.id === this.now?.mine?.team_id)?.team.id ?? may[0]?.team.id ?? '';
    Object.assign(this, this.edit?.base ?? { what: '', place: '', time: clockIn(this.now.zone, Date.now()), who: this.mates().find((m) => m.me)?.user_id ?? '', status: 'open' }, { photo: null, ticket: false, dept: '', error: '' });
    shiftArea.places().then((r) => { this.places = r.places; }, () => undefined);
    if (ticketsModuleOn() && !e?.ticket_id) ticketsApi().meta().then((m) => { this.depts = m.departments.filter((d) => d.can_create); }, () => { this.depts = []; });
    else this.depts = [];
  }
  private formOf(e: ShiftEvent): Form {
    return { what: e.title, place: e.place ? `${e.place.type}:${e.place.id}` : '', time: clockIn(this.now?.zone ?? 'UTC', e.at), who: e.handler?.user_id ?? '', status: e.state };
  }
  private get form(): Form {
    return { what: this.what, place: this.place, time: this.time, who: this.who, status: this.status };
  }
  /** The teams in which the reader may write an event. */
  private mayIn() {
    return (this.now?.teams ?? []).filter((t) => t.can_record ?? true);
  }
  /** Everybody of the event's team who is on now, once; the handler of an old event stays in the list. */
  private mates() {
    const all = (this.now?.teams ?? []).filter((t) => t.team.id === this.team).flatMap((t) => runningOf(t).map(({ person: p }) => ({ user_id: p.user_id, name: p.name, me: p.me, team: t.team.name })));
    for (const h of [this.event?.handler, this.saved?.handler]) if (h && !all.some((p) => p.user_id === h.user_id)) all.push({ user_id: h.user_id, name: h.name, me: h.me, team: '' });
    return all.filter((p, i) => all.findIndex((x) => x.user_id === p.user_id) === i);
  }
  private done(text = '') {
    this.dispatchEvent(new CustomEvent<string>('done', { detail: text }));
  }
  private take(e: Event) {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0] ?? null;
    input.value = '';
    if (f && f.size > PHOTO_MAX) this.error = tr('התמונה גדולה מדי. אפשר עד 8 מגה.');
    else if (f) { this.photo = f; this.error = ''; this.show(URL.createObjectURL(f)); }
  }
  private instant(): string {
    const zone = this.now?.zone ?? 'UTC';
    const was = this.saved?.at;
    if (was && clockIn(zone, was) === this.time) return was; // the time was not touched: its seconds stay
    const now = Date.now();
    const day = todayIn(zone, was ? Date.parse(was) : now);
    const on = (n: number) => instantOf(zone, addDays(day, n), this.time).getTime();
    const far = (t: number) => Math.abs(t - Date.parse(was ?? ''));
    const over = was && far(on(0)) > 12 * 3_600_000 ? [-1, 1].map(on).find((t) => t <= now && far(t) < 6 * 3_600_000) : undefined; // 23:50 that is corrected to 00:10 is the day after
    let at = over ?? on(0);
    if (at > now) at = this.time === clockIn(zone, now) ? now : on(-1); // a later hour than now was yesterday
    return new Date(at).toISOString().replace(/\.\d{3}Z$/, 'Z');
  }
  private placeOf() {
    const [type, ...id] = this.place.split(':');
    return this.place ? { type: type ?? '', id: id.join(':') } : null;
  }
  /** What was changed here since the event was read. */
  private changes() {
    this.edit?.set(this.form);
    const changed = this.edit?.changed ?? [];
    const is = (k: keyof Form) => changed.includes(k);
    return { ...(is('what') ? { title: this.what.trim() } : {}), ...(is('place') ? { place: this.placeOf() } : {}), ...(is('time') ? { at: this.instant() } : {}), ...(is('who') ? { handler_user_id: this.who || null } : {}), ...(is('status') ? { state: this.status } : {}) };
  }
  /** Somebody else saved meanwhile: the event is read again, what was typed here stands on it, and what both changed waits for a choice. */
  private async again(id: string) {
    const e = await shiftArea.event(id);
    this.saved = e;
    this.edit?.set(this.form);
    this.edit?.moved(this.formOf(e));
    Object.assign(this, this.edit?.draft);
  }
  private choose(c: ConflictChoice) {
    this.edit?.choose(c.key as keyof Form, c.whose);
    Object.assign(this, this.edit?.draft);
    this.requestUpdate();
  }
  /** A value of the form in words. */
  private say(k: keyof Form, f: Form): string {
    if (k === 'place') return this.places.find((p) => `${p.type}:${p.id}` === f.place)?.name ?? (f.place ? this.saved?.place?.name ?? '' : '');
    if (k === 'who') return this.mates().find((m) => m.user_id === f.who)?.name ?? '';
    return k === 'status' ? (f.status === 'open' ? tr('עדיין פתוח') : tr('טופל')) : f[k];
  }
  private async save() {
    if (this.busy) return;
    this.busy = true;
    this.error = '';
    try {
      const title = this.what.trim();
      if (!this.saved) {
        this.tried ??= this.form;
        this.saved = await shiftArea.addEvent({ title, place: this.placeOf(), at: this.instant(), handler_user_id: this.who || null, state: this.status, team_id: this.team, client_request_id: this.request });
        this.edit = new SharedEdit(FIELDS, this.tried);
      }
      for (let body = this.changes(); Object.keys(body).length; body = this.changes()) { // again with what was typed while it was on its way
        const sent = this.form;
        this.saved = await shiftArea.saveEvent(this.saved.id, { ...body, revision: this.saved.revision });
        this.edit?.saved(sent, this.formOf(this.saved));
        Object.assign(this, this.edit?.draft);
      }
      if (this.photo) {
        this.saved = await shiftArea.addPhoto(this.saved.id, this.photo, this.saved.revision);
        this.photo = null;
      }
      if (this.ticket && this.dept) {
        const place = this.places.find((p) => `${p.type}:${p.id}` === this.place)?.name;
        const t = await ticketsApi().create({ department_id: this.dept, title, client_request_id: this.request, ...(place ? { place_text: place } : {}) });
        this.saved = await shiftArea.saveEvent(this.saved.id, { revision: this.saved.revision, ticket_id: t.id });
      }
      this.done(this.event ? tr('האירוע עודכן.') : tr('האירוע נרשם.'));
    } catch (e) {
      this.error = failText(e);
      if (e instanceof ApiError && e.status < 500) this.tried = null; // the server answered: nothing was written
      const closed = e instanceof ApiError && e.body.code === 'shift_event_closed';
      if (this.saved && (closed || isConflict(e))) await this.again(this.saved.id).catch((x) => { this.error = failText(x); });
    } finally {
      this.busy = false;
    }
  }

  render() {
    const now = this.now;
    if (!this.open || !now) return nothing;
    const e = this.event ? this.saved ?? this.event : null;
    const mates = this.mates();
    const may = this.mayIn();
    const locked = !!e && !e.can_edit;
    const today = todayIn(now.zone);
    const day = this.time ? todayIn(now.zone, Date.parse(this.instant())) : today;
    const slot = now.teams.find((t) => t.team.id === this.team)?.slot;
    const edit = this.edit;
    const ready = !edit?.both.length && !!this.what.trim() && !!this.time && (!this.ticket || !!this.dept) && (!locked || this.status !== e?.state); // an event that is closed changes only when it is opened again
    if (this.large && this.seen) return html`<sw-dialog wide open heading=${this.what || tr('אירוע')} data-photo-large @close=${() => { this.large = false; }}><figure class="big"><img src=${this.seen} alt=${tr('תמונה של האירוע: {n}', { n: this.what })}></figure>
      <sw-button slot="footer" data-photo-back @click=${() => { this.large = false; }}>${tr('חזרה לאירוע')}</sw-button></sw-dialog>`;
    return html`<sw-dialog wide open heading=${e ? tr('אירוע') : tr('אירוע חדש')} subheading=${!e && slot && !this.phone ? tr('נרשם במשמרת {s}', { s: slot.part_name }) : ''} data-shift-event-dialog @close=${() => this.done()}><div class="form">
      ${edit && (edit.theirs.length || edit.both.length) ? html`<sw-edit-conflict class="all" ?disabled=${this.busy} .theirs=${edit.theirs.map((k) => ({ label: LABELS[k], now: this.say(k, edit.base) }))} .both=${edit.both.map((k) => ({ key: k, label: LABELS[k], mine: this.say(k, edit.mine), now: this.say(k, edit.base) }))} @choose=${(x: CustomEvent<ConflictChoice>) => this.choose(x.detail)}></sw-edit-conflict>` : nothing}
      <sw-field class="all" label=${tr('מה קרה')}><input maxlength="200" dir="auto" .value=${this.what} ?disabled=${locked} data-what @input=${(x: Event) => { this.what = (x.target as HTMLInputElement).value; }}></sw-field>
      <sw-field label=${tr('איפה')}><select data-where ?disabled=${locked} @change=${(x: Event) => { this.place = (x.target as HTMLSelectElement).value; }}><option value="" ?selected=${!this.place}>${tr('לא נבחר')}</option>${this.places.filter((p) => p.type !== 'installation').map((p) => html`<option value=${`${p.type}:${p.id}`} ?selected=${`${p.type}:${p.id}` === this.place}>${p.name}</option>`)}</select></sw-field>
      <sw-field label=${day === today ? tr('שעה') : `${tr('שעה')} (${dm(day)})`}><input type="time" lang=${dateInputLang()} .value=${this.time} ?disabled=${locked} data-when @change=${(x: Event) => { this.time = (x.target as HTMLInputElement).value; }}></sw-field>
      ${!e && may.length > 1 ? html`<sw-field class="all" label=${tr('צוות')}><select data-team @change=${(x: Event) => { this.team = (x.target as HTMLSelectElement).value; if (!this.mates().some((m) => m.user_id === this.who)) this.who = ''; }}>${may.map((t) => html`<option value=${t.team.id} ?selected=${t.team.id === this.team}>${t.team.name}</option>`)}</select></sw-field>` : nothing}
      ${mates.length > 9 ? html`<sw-field class="all" label=${tr('מי מטפל')}><select data-handler ?disabled=${locked} @change=${(x: Event) => { this.who = (x.target as HTMLSelectElement).value; }}><option value="">${tr('לא נבחר')}</option>${mates.map((m) => html`<option value=${m.user_id} ?selected=${m.user_id === this.who}>${m.name}</option>`)}</select></sw-field>`
        : mates.length ? html`<div class="group all"><span class="lbl">${tr('מי מטפל')}</span><div class="pick" role="group" aria-label=${tr('מי מטפל')}>${mates.map((m) => html`<button type="button" aria-pressed=${String(this.who === m.user_id)} ?disabled=${locked} data-user=${m.user_id} @click=${() => { this.who = this.who === m.user_id ? '' : m.user_id; }}>${this.phone ? nothing : html`<sw-avatar name=${m.name} size="28" decorative></sw-avatar>`}<span class="tx"><span class="cut" dir="auto">${m.me ? tr('אני') : m.name}</span>${this.phone ? nothing : html`<small class="cut">${m.team}</small>`}</span></button>`)}</div></div>` : nothing}
      <input type="file" accept="image/*" hidden @change=${(x: Event) => this.take(x)}>
      ${this.photo || e?.photo ? html`<div class="all pic">${this.seen ? html`<button type="button" aria-label=${tr('הגדלת התמונה')} data-photo @click=${() => { this.large = true; }}><img src=${this.seen} alt=""></button>` : html`<sw-icon name="image" size="20"></sw-icon>`}<span class="cut">${this.photo ? this.photo.name : tr('יש תמונה')}</span>${locked ? nothing
          : this.photo ? html`<sw-button size="sm" variant="ghost" @click=${() => { this.photo = null; this.show(''); if (e?.photo) void this.readPhoto(e.id); }}>${tr('הסרה')}</sw-button>` : html`<sw-button size="sm" variant="ghost" @click=${() => this.file?.click()}>${tr('החלפה')}</sw-button>`}</div>`
        : locked ? nothing : html`<div class="all"><sw-button icon="camera" data-photo @click=${() => this.file?.click()}>${tr('צירוף תמונה')}</sw-button></div>`}
      <div class="group all"><span class="lbl">${tr('מצב')}</span><sw-segmented ?block=${this.phone} label=${tr('מצב')} value=${this.status} ?disabled=${!!e && !e.can_close} .options=${[{ value: 'open', label: tr('עדיין פתוח') }, { value: 'done', label: tr('טופל') }]} @change=${(x: CustomEvent<SegmentedChange>) => { this.status = x.detail.value as EventState; }}></sw-segmented>
        ${this.status === 'open' ? html`<p class="note">${tr('אירוע פתוח עובר לבד למשמרת הבאה.')}</p>` : locked && e?.can_close ? html`<p class="note">${tr('אירוע שטופל לא משתנה. כדי לשנות אותו, פותחים אותו מחדש.')}</p>` : nothing}
        ${e?.updated_by && e.updated_at ? html`<p class="note" data-updated>${tr('עדכון אחרון: {n}, {t}', { n: e.updated_by.name, t: `${dm(todayIn(now.zone, Date.parse(e.updated_at)))} ${clockIn(now.zone, e.updated_at)}` })}</p>` : nothing}</div>
      ${this.depts.length && !locked ? html`<sw-toggle class=${this.ticket ? '' : 'all'} label=${tr('לפתוח גם פנייה')} .checked=${this.ticket} data-ticket @change=${(x: Event) => { this.ticket = toggled(x); if (this.depts.length === 1) this.dept = this.depts[0]?.id ?? ''; }}></sw-toggle>
        ${this.ticket ? html`<sw-field label=${tr('לאיזו מחלקה')}><select data-dept @change=${(x: Event) => { this.dept = (x.target as HTMLSelectElement).value; }}><option value="">${tr('לבחור')}</option>${this.depts.map((d) => html`<option value=${d.id} ?selected=${d.id === this.dept}>${d.name}</option>`)}</select></sw-field>` : nothing}` : nothing}
      ${this.error ? html`<p class="err all" role="alert">${this.error}</p>` : nothing}</div>
      <sw-button slot="footer" @click=${() => this.done()}>${locked ? tr('סגירה') : tr('ביטול')}</sw-button>
      ${locked && !e?.can_close ? nothing : html`<sw-button slot="footer" variant="primary" ?disabled=${!ready || this.busy} data-save @click=${() => void this.save()}>${tr('שמירה')}</sw-button>`}</sw-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'shift-event-dialog': ShiftEventDialog;
  }
}

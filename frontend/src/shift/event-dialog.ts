import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import '../components/sw-avatar';
import '../components/sw-button';
import '../components/sw-dialog';
import '../components/sw-field';
import '../components/sw-icon';
import '../components/sw-segmented';
import '../components/sw-toggle';
import { toggled } from '../components/sw-toggle';
import type { SegmentedChange } from '../components/sw-segmented';
import { ticketsApi, type MetaDepartment } from '../api/tickets';
import { dateInputLang } from '../api/day-format';
import { shiftArea, type EventState, type ShiftEvent, type ShiftNow, type ShiftPlace } from '../api/shift-area';
import { ticketsModuleOn } from '../shell/nav';
import { tr } from '../i18n/msg/shift-area';
import { areaPartsCss } from './area-css';
import { addDays, clockIn, dm, failText, instantOf, isConflict, runningOf, todayIn } from './area-text';

const PHOTO_MAX = 8 * 1024 * 1024;
const requestId = (): string => (typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `shift-${Date.now()}-${Math.random().toString(36).slice(2)}`);

/**
 * SHIFT-SCREENS-2820: an event of the shift, new or written before: what, where, when, who handles it, a photo, open or handled, and with
 * the requests module a request to a department (opened as the person, by that module's own rules). The parts are saved one after the
 * other: when the event was written and its photo or request failed, the dialog stays and the next press sends only what is left.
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
  @state() private day = '';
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
  private request = '';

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
    if (!changed.has('open')) return;
    this.show('');
    this.large = false;
    if (!this.open || !this.now) return;
    if (this.event?.photo) void this.readPhoto(this.event.id);
    const e = this.event;
    const zone = this.now.zone;
    const at = e ? Date.parse(e.at) : Date.now();
    this.saved = e;
    this.request = requestId();
    Object.assign(this, { what: e?.title ?? '', place: e?.place ? `${e.place.type}:${e.place.id}` : '', day: todayIn(zone, at), time: clockIn(zone, at), who: e?.handler?.user_id ?? this.mates().find((m) => m.me)?.user_id ?? '',
      team: e?.team_id ?? this.now.mine?.team_id ?? this.now.teams[0]?.team.id ?? '', status: e?.state ?? 'open', photo: null, ticket: false, dept: '', error: '' });
    shiftArea.places().then((r) => { this.places = r.places; }, () => undefined);
    if (ticketsModuleOn() && !e?.ticket_id) ticketsApi().meta().then((m) => { this.depts = m.departments.filter((d) => d.can_create); }, () => { this.depts = []; });
    else this.depts = [];
  }
  /** Everybody who is on now, once; the handler of an old event stays in the list. */
  private mates() {
    const all = (this.now?.teams ?? []).flatMap((t) => runningOf(t).map(({ person: p }) => ({ user_id: p.user_id, name: p.name, me: p.me, team: t.team.name })));
    const h = this.event?.handler;
    if (h && !all.some((p) => p.user_id === h.user_id)) all.push({ user_id: h.user_id, name: h.name, me: h.me, team: '' });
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
    if (this.event && clockIn(zone, this.event.at) === this.time) return this.event.at; // the time was not touched: its seconds stay
    let at = instantOf(zone, this.day, this.time);
    if (at.getTime() > Date.now()) at = this.time === clockIn(zone, Date.now()) ? new Date() : instantOf(zone, addDays(this.day, -1), this.time); // a later hour than now was yesterday
    return at.toISOString().replace(/\.\d{3}Z$/, 'Z');
  }
  private async save() {
    if (this.busy) return;
    this.busy = true;
    this.error = '';
    try {
      const [type, ...id] = this.place.split(':');
      const body = { title: this.what.trim(), place: this.place ? { type: type ?? '', id: id.join(':') } : null, at: this.instant(), handler_user_id: this.who || null, state: this.status };
      this.saved = this.saved ? await shiftArea.saveEvent(this.saved.id, { ...body, revision: this.saved.revision }) : await shiftArea.addEvent({ ...body, team_id: this.team });
      if (this.photo) {
        this.saved = await shiftArea.addPhoto(this.saved.id, this.photo);
        this.photo = null;
      }
      if (this.ticket && this.dept) {
        const place = this.places.find((p) => `${p.type}:${p.id}` === this.place)?.name;
        const t = await ticketsApi().create({ department_id: this.dept, title: body.title, client_request_id: this.request, ...(place ? { place_text: place } : {}) });
        this.saved = await shiftArea.saveEvent(this.saved.id, { revision: this.saved.revision, ticket_id: t.id });
      }
      this.done(this.event ? tr('האירוע עודכן.') : tr('האירוע נרשם.'));
    } catch (e) {
      this.error = failText(e);
      if (isConflict(e) && this.saved) {
        const id = this.saved.id;
        this.saved = (await shiftArea.events().catch(() => null))?.items.find((x) => x.id === id) ?? this.saved;
      }
    } finally {
      this.busy = false;
    }
  }

  render() {
    const now = this.now;
    if (!this.open || !now) return nothing;
    const e = this.event;
    const mates = this.mates();
    const locked = !!e && !e.can_edit;
    const slot = now.teams.find((t) => t.team.id === this.team)?.slot;
    const ready = !!this.what.trim() && !!this.time && (!this.ticket || !!this.dept);
    if (this.large && this.seen) return html`<sw-dialog wide open heading=${this.what || tr('אירוע')} data-photo-large @close=${() => { this.large = false; }}><figure class="big"><img src=${this.seen} alt=${tr('תמונה של האירוע: {n}', { n: this.what })}></figure>
      <sw-button slot="footer" data-photo-back @click=${() => { this.large = false; }}>${tr('חזרה לאירוע')}</sw-button></sw-dialog>`;
    return html`<sw-dialog wide open heading=${e ? tr('אירוע') : tr('אירוע חדש')} subheading=${!e && slot && !this.phone ? tr('נרשם במשמרת {s}', { s: slot.part_name }) : ''} data-shift-event-dialog @close=${() => this.done()}><div class="form">
      <sw-field class="all" label=${tr('מה קרה')}><input maxlength="200" dir="auto" .value=${this.what} ?disabled=${locked} data-what @input=${(x: Event) => { this.what = (x.target as HTMLInputElement).value; }}></sw-field>
      <sw-field label=${tr('איפה')}><select data-where ?disabled=${locked} @change=${(x: Event) => { this.place = (x.target as HTMLSelectElement).value; }}><option value="" ?selected=${!this.place}>${tr('לא נבחר')}</option>${this.places.filter((p) => p.type !== 'installation').map((p) => html`<option value=${`${p.type}:${p.id}`} ?selected=${`${p.type}:${p.id}` === this.place}>${p.name}</option>`)}</select></sw-field>
      <sw-field label=${tr('שעה')}><input type="time" lang=${dateInputLang()} .value=${this.time} ?disabled=${locked} data-when @change=${(x: Event) => { this.time = (x.target as HTMLInputElement).value; }}></sw-field>
      ${!e && !now.mine && now.teams.length > 1 ? html`<sw-field class="all" label=${tr('צוות')}><select data-team @change=${(x: Event) => { this.team = (x.target as HTMLSelectElement).value; }}>${now.teams.map((t) => html`<option value=${t.team.id} ?selected=${t.team.id === this.team}>${t.team.name}</option>`)}</select></sw-field>` : nothing}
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
      ${locked && !e?.can_close ? nothing : html`<sw-button slot="footer" variant="primary" ?disabled=${!ready || this.busy} data-save @click=${() => void (locked && e ? this.onlyState(e) : this.save())}>${tr('שמירה')}</sw-button>`}</sw-dialog>`;
  }
  /** Who may close an event and not change it sends its state alone. */
  private async onlyState(e: ShiftEvent) {
    this.busy = true;
    try {
      await shiftArea.saveEvent(e.id, { revision: e.revision, state: this.status });
      this.done(tr('האירוע עודכן.'));
    } catch (x) {
      this.error = failText(x);
    } finally {
      this.busy = false;
    }
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'shift-event-dialog': ShiftEventDialog;
  }
}

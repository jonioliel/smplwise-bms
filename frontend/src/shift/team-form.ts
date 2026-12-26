import { LitElement, css, html, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-avatar';
import '../components/sw-button';
import '../components/sw-chip-choice';
import '../components/sw-field';
import '../components/sw-icon';
import '../components/sw-pager';
import '../components/sw-segmented';
import './need-stepper';
import './user-pick';
import type { ChipChoiceChange } from '../components/sw-chip-choice';
import type { SegmentedChange } from '../components/sw-segmented';
import { ApiError } from '../api/client';
import { can, canNav } from '../api/session';
import { dateInputLang } from '../api/day-format';
import { shiftArea, type AlertImpact, type AlertKind, type ImpactPerson, type PartHours, type ShiftPlace, type ShiftPlan, type ShiftUser, type Slot } from '../api/shift-area';
import { tr } from '../i18n/msg/shift-area';
import { areaPartsCss } from './area-css';
import { KINDS, SHORT_DAYS, addDays, dm, failText, hoursText, kindNames, reachText, shortNames, weekday } from './area-text';
import { markHref } from './ring-mark';
import { DAY_PARTS, emptyDraft, moved, partName, patternOf, peopleOf, type TeamDraft } from './team-draft';

export type FormPart = 'about' | 'people' | 'hours' | 'preview' | 'alerts';
const ASK_MS = 350;

/**
 * SHIFT-SCREENS-2820: one team, in parts - its name and what it receives, its people, its hours and their rotation, the next two weeks as
 * they will be, and by name who stops and who starts being woken. The dialog of a new team and the page of an existing one draw the same
 * parts. Controlled: `draft` carries the next draft. The two weeks and the names come from the server for what is written right now.
 */
@customElement('shift-team-form')
export class ShiftTeamForm extends LitElement {
  @property({ attribute: false }) parts: readonly FormPart[] = [];
  @property({ attribute: false }) draft: TeamDraft = emptyDraft('');
  @property() teamId = '';
  @property() today = '';
  /** Who may change the place, the alerts and the manager. */
  @property({ type: Boolean }) administer = true;
  /** People who are in the team already: they are not offered again. */
  @property({ attribute: false }) without: readonly string[] = [];
  @property({ type: Boolean, reflect: true }) phone = false;
  @state() private found: { total: number; users: readonly ShiftUser[] } | null = null;
  @state() private all: readonly ShiftUser[] = [];
  @state() private places: readonly (ShiftPlace & { team: boolean })[] = [];
  @state() private plan: ShiftPlan | null = null;
  @state() private impact: AlertImpact | null = null;
  @state() private unknown = false;
  @state() private error = '';
  /** A phone has room for one list of names: the one that was chosen. */
  @state() private list = 'start';
  /** The page of each list of names. */
  @state() private at: Record<string, number> = {};
  @state() private page = 1;
  @state() private shown = -1;
  private q = '';
  private drag = -1;
  private asked: Record<string, string> = {};
  /** The answer that is drawn is for what was written before; the one for what is written now is on its way. */
  @state() private asking: Readonly<Record<string, boolean>> = {};
  private timers: Record<string, number> = {};

  static styles = [areaPartsCss, css`
    :host { display: grid; gap: var(--sw-s-3) var(--sw-s-6); grid-template-columns: minmax(0, 24rem) minmax(0, 1fr); align-items: start; min-inline-size: 0; }
    :host([phone]), :host([data-one]) { grid-template-columns: minmax(0, 1fr); }
    .part { display: grid; gap: var(--sw-s-3); min-inline-size: 0; align-content: start; }
    :host([phone]) .part { gap: var(--sw-s-2); }
    @media (max-height: 54em) { .part { gap: var(--sw-s-2); } }
    .lbl { display: flex; align-items: baseline; gap: var(--sw-s-2); font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-medium); color: var(--sw-text-2); }
    .lbl b { color: var(--sw-text); font-weight: var(--sw-fw-semibold); }
    .two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-3); }
    .pick sw-icon { color: var(--sw-text-3); }
    .pick [aria-pressed='true'] sw-icon { color: var(--sw-accent-text); }
    .fresh { display: flex; align-items: center; gap: var(--sw-s-3); font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .hour { display: grid; grid-template-columns: 3.25rem repeat(2, minmax(0, 1fr)) auto; gap: var(--sw-s-2); align-items: center; font-size: var(--sw-fs-sm); }
    .hour b { font-weight: var(--sw-fw-semibold); }
    .hour .lbl { grid-column: 4; justify-self: center; }
    /* a phone with a clock of twelve hours writes AM and PM in these fields */
    :host([phone]) .hour { gap: var(--sw-s-1); }
    :host([phone]) .hour need-stepper { gap: 0; --need-w: 1.25rem; }
    :host([phone]) .hour input { padding-inline: 0.125rem; text-align: center; }
    :host([phone]) .hour input::-webkit-calendar-picker-indicator { display: none; }

    [data-part='preview'] { container-type: inline-size; }
    .prev { display: grid; gap: var(--sw-s-4); }
    .week { display: grid; grid-template-columns: 3.25rem repeat(7, minmax(0, 1fr)); gap: var(--sw-s-1); font-size: var(--sw-fs-sm); }
    .week .d { color: var(--sw-text-2); font-size: var(--sw-fs-xs); text-align: center; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .week .s { color: var(--sw-text-2); font-size: var(--sw-fs-xs); align-self: center; }
    :host([phone]) .week { grid-template-columns: 3.75rem repeat(var(--parts), minmax(0, 1fr)); row-gap: 0.125rem; }
    :host([phone]) .week .d { text-align: start; align-self: center; }
    .slot { display: grid; align-content: center; min-block-size: 1.625rem; padding: 0.125rem var(--sw-s-1); border-radius: var(--sw-r-sm); background: var(--sw-surface-2); text-align: center; font-size: var(--sw-fs-xs); line-height: 1.35; box-sizing: border-box; min-inline-size: 0; }
    :host([phone]) .slot { min-block-size: 1.375rem; padding-block: 0; }
    .slot [data-me] { color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); }
    .slot[data-me] { background: var(--sw-accent-soft); }
    .slot [data-close] { color: var(--sw-warning-text); font-weight: var(--sw-fw-semibold); }
    .slot[data-short] { background: var(--sw-surface); box-shadow: inset 0 0 0 0.0625rem var(--sw-danger); }
    .slot .miss { color: var(--sw-danger-text); font-weight: var(--sw-fw-semibold); }
    .slot[data-off] { background: none; }
    .n1 { display: none; }
    @container (max-width: 40rem) { .n1 { display: inline; } .n2 { display: none; } }
    .order { display: flex; flex-wrap: wrap; gap: var(--sw-s-2); }
    .order button { display: inline-flex; align-items: center; gap: var(--sw-s-2); min-block-size: 2.25rem; padding-inline: var(--sw-s-3); border-radius: var(--sw-r-pill); border: thin solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text); font: inherit; font-size: var(--sw-fs-sm); cursor: grab; }
    .order button:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    .order button[aria-pressed='true'] { border-color: var(--sw-accent); background: var(--sw-accent-soft); color: var(--sw-accent-text); }
    .order small { font-size: var(--sw-fs-xs); color: var(--sw-text-2); font-variant-numeric: tabular-nums; }
    .order b { font-variant-numeric: tabular-nums; }
    .move { display: flex; align-items: center; gap: var(--sw-s-2); min-block-size: 2.25rem; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .move span { flex: 1; min-inline-size: 0; }
    .check { display: flex; align-items: center; gap: var(--sw-s-2); margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-success-text); }
    .check[data-bad] { color: var(--sw-danger-text); }
    .check[data-warn] { color: var(--sw-warning-text); }
    .check span { color: var(--sw-text); }
    .part[data-old] .prev, .part[data-old] .who { opacity: 0.45; }
    .take { max-inline-size: 20rem; }
    .who { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(17rem, 100%), 1fr)); gap: var(--sw-s-4); }
    .who section { display: grid; gap: var(--sw-s-2); align-content: start; padding: var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
    .who header { display: flex; align-items: center; gap: var(--sw-s-2); min-inline-size: 0; }
    .who h3 { flex: 1; min-inline-size: 0; margin: 0; font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    .who ul { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--sw-s-2); }
    :host([phone]) .who { gap: var(--sw-s-2); }
    :host([phone]) .who section { padding-block: var(--sw-s-2); }
    .who li { display: flex; align-items: center; gap: var(--sw-s-2); min-inline-size: 0; font-size: var(--sw-fs-sm); }
  `];

  connectedCallback() {
    super.connectedCallback();
    void this.search('');
    shiftArea.places().then((r) => { this.places = r.places; }, () => undefined); // without them the place stays the whole installation
  }
  disconnectedCallback() {
    for (const t of Object.values(this.timers)) window.clearTimeout(t);
    super.disconnectedCallback();
  }
  protected willUpdate(changed: PropertyValues<this>) {
    this.toggleAttribute('data-one', this.parts.length === 1);
    if (!changed.has('draft') && !changed.has('parts')) return;
    const people = peopleOf(this.draft);
    if (this.parts.includes('preview')) this.ask('plan', { team_id: this.teamId || null, pattern: patternOf(this.draft), days: 14 }, async (b) => { const plan = await shiftArea.plan(b); return () => { this.plan = plan; }; });
    if (this.parts.includes('alerts')) this.ask('impact', { team_id: this.teamId || null, place: this.draft.place, kinds: this.draft.kinds, people }, async (b) => {
      try {
        const impact = await shiftArea.impact(b);
        return () => { this.impact = impact; this.unknown = false; };
      } catch (e) {
        if (!(e instanceof ApiError && e.status === 404)) throw e;
        return () => { this.unknown = true; }; // a server without the alerts of a shift: the team can be saved all the same
      }
    });
  }
  /** One question to the server for what is written now: not twice for the same words, and only the last answer counts. */
  private ask<B>(id: string, body: B, run: (body: B) => Promise<() => void>) {
    const key = JSON.stringify(body);
    if (this.asked[id] === key) return;
    const first = this.asked[id] === undefined;
    this.asked[id] = key;
    this.asking = { ...this.asking, [id]: true };
    window.clearTimeout(this.timers[id]);
    this.timers[id] = window.setTimeout(() => {
      const answered = (then: () => void) => { if (this.asked[id] === key) { this.asking = { ...this.asking, [id]: false }; then(); } };
      run(body).then((draw) => answered(() => { this.error = ''; draw(); }), (e) => answered(() => { this.error = failText(e); this.asked[id] = ''; }));
    }, first ? 0 : ASK_MS);
  }
  private async search(q: string) {
    this.q = q;
    try {
      const r = await shiftArea.users(q);
      if (this.q !== q) return;
      this.found = r;
      this.page = 1;
      if (!q) this.all = r.users;
    } catch (e) {
      this.error = failText(e);
    }
  }
  private set(next: Partial<TeamDraft>) {
    this.dispatchEvent(new CustomEvent<TeamDraft>('draft', { detail: { ...this.draft, ...next } }));
  }
  private nameOf(id: string | null): string {
    return id ? this.draft.names[id]?.name ?? this.all.find((u) => u.user_id === id)?.name ?? id : tr('מקום פנוי');
  }
  /** A person of the system for a role. */
  private rolePick(id: 'manager' | 'backup', label: string, none: string, disabled = false, hint = '') {
    const value = this.draft[id];
    return html`<shift-user-pick pick=${id} label=${label} none=${none} hint=${hint} ?disabled=${disabled} .value=${value} .name=${value ? this.nameOf(value) : ''} @pick=${(e: CustomEvent<ShiftUser | null>) => {
      const u = e.detail;
      this.set({ [id]: u?.user_id ?? '', ...(u ? { names: { ...this.draft.names, [u.user_id]: { name: u.name, reach: u.reach } } } : {}) });
    }}></shift-user-pick>`;
  }

  private about() {
    const d = this.draft;
    const places = this.places.filter((p) => p.team || (p.type === d.place.type && p.id === d.place.id));
    const lock = !this.administer;
    return html`<div class="part" data-part="about">
      <sw-field label=${tr('שם הצוות')}><input maxlength="40" dir="auto" .value=${d.name} data-name @input=${(e: Event) => this.set({ name: (e.target as HTMLInputElement).value })}></sw-field>
      <div class="group"><span class="lbl">${tr('אילו התראות הצוות מקבל')}</span>
        <sw-chip-choice multi ?disabled=${lock} label=${tr('אילו התראות הצוות מקבל')} .values=${d.kinds} .options=${KINDS.map((k) => ({ value: k.id, label: k.name, icon: html`<sw-icon name=${k.icon} size="16"></sw-icon>`, attrs: { 'data-kind': k.id } }))}
          @change=${(e: CustomEvent<ChipChoiceChange<AlertKind>>) => this.set({ kinds: e.detail.pressed ? [...d.kinds, e.detail.value] : d.kinds.filter((x) => x !== e.detail.value) })}></sw-chip-choice>
        <p class="note">${tr('מה שאף צוות לא מקבל הולך למנהלי ההתראות, כמו היום.')}</p></div>
      <div class=${this.phone && places.length > 1 ? 'two' : 'part'}>${places.length > 1 ? html`<sw-field label=${tr('איפה')}><select ?disabled=${lock} data-place @change=${(e: Event) => { const p = places[Number((e.target as HTMLSelectElement).value)]; if (p) this.set({ place: { type: p.type, id: p.id } }); }}>${places.map((p, i) => html`<option value=${i} ?selected=${p.type === d.place.type && p.id === d.place.id}>${p.name ?? tr('כל האתר')}</option>`)}</select></sw-field>` : nothing}
      ${this.rolePick('manager', tr('מי מנהל'), tr('לבחור'), lock, tr('משבץ, מחליף, ורושם וסוגר אירועים.'))}</div>
    </div>`;
  }

  private people() {
    const d = this.draft;
    const list = (this.found?.users ?? []).filter((u) => u.active && !this.without.includes(u.user_id));
    const per = this.phone ? 6 : 12;
    const pages = Math.max(1, Math.ceil(list.length / per));
    const at = Math.min(this.page, pages);
    const n = peopleOf(d).length;
    const flip = (u: ShiftUser, on: boolean) => this.set({ order: on ? d.order.filter((x) => x !== u.user_id) : [...d.order, u.user_id], names: { ...d.names, [u.user_id]: { name: u.name, reach: u.reach } } });
    return html`<div class="part" data-part="people">
      <div class="group"><span class="lbl">${tr('מי בצוות')}<b data-chosen>${n === 1 ? tr('נבחר אחד') : tr('נבחרו {n}', { n })}</b></span>
        <sw-field type="search" placeholder=${tr('חיפוש בין {n} המשתמשים', { n: Math.max(this.found?.total ?? 0, this.all.length) })} .value=${this.q} data-search @input=${(e: Event) => void this.search((e.target as HTMLInputElement).value.trim())} @search-clear=${() => void this.search('')}></sw-field></div>
      <div class="pick" role="group" aria-label=${tr('מי בצוות')}>${list.slice((at - 1) * per, at * per).map((u) => {
        const on = d.order.includes(u.user_id);
        const reach = reachText(u.reach);
        return html`<button type="button" aria-pressed=${String(on)} data-user=${u.user_id} @click=${() => flip(u, on)}><sw-avatar name=${u.name} size="32" decorative></sw-avatar>
          <span class="tx"><span class="cut" dir="auto">${u.name}</span><small class="cut" data-tone=${reach.tone}>${reach.text}</small></span><sw-icon name=${on ? 'check' : 'plus'} size="18"></sw-icon></button>`;
      })}</div>
      ${this.found && !list.length ? html`<p class="note">${tr('לא נמצא משתמש בשם הזה.')}</p>` : nothing}
      ${pages > 1 ? html`<div class="turn"><sw-pager .page=${at} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => { this.page = e.detail.page; }}></sw-pager></div>` : nothing}
      ${canNav('rbac.assign', true) ? html`<div class="fresh"><span>${tr('לא ברשימה? קודם מוסיפים משתמש למערכת.')}</span><sw-button size="sm" variant="ghost" icon="plus" @click=${() => { window.location.hash = '#/system/access'; }}>${tr('משתמש חדש')}</sw-button></div>` : nothing}</div>`;
  }

  private hours() {
    const d = this.draft;
    const part = (i: number, next: Partial<PartHours>) => this.set({ parts: d.parts.map((p, k) => (k === i ? { ...p, ...next } : p)) });
    const time = (p: PartHours, i: number, k: 'start' | 'end', label: string) => html`<sw-field><input type="time" lang=${dateInputLang()} aria-label=${label} .value=${p[k]} data-time=${`${p.key}-${k}`} @change=${(e: Event) => { const v = (e.target as HTMLInputElement).value; if (v) part(i, { [k]: v }); else this.requestUpdate(); }}></sw-field>`;
    return html`<div class="part" data-part="hours">
      <div class="group"><span class="lbl">${tr('משמרות ביום')}</span><sw-segmented block size=${this.phone && this.teamId ? 'sm' : 'md'} label=${tr('משמרות ביום')} value=${String(d.parts.length)} .options=${[{ value: '1', label: tr('אחת') }, { value: '2', label: tr('שתיים') }, { value: '3', label: tr('שלוש') }]}
        @change=${(e: CustomEvent<SegmentedChange>) => { const n = Number(e.detail.value) as 1 | 2 | 3; if (n !== d.parts.length) this.set({ parts: DAY_PARTS[n].map((p) => ({ ...p, need: d.parts.find((x) => x.key === p.key)?.need ?? p.need })) }); }}></sw-segmented>
        <div class="hour"><span class="lbl">${tr('כמה עובדים')}</span></div>
        ${d.parts.map((p, i) => html`<div class="hour"><b class="cut">${partName(p)}</b>${time(p, i, 'start', tr('{s}, התחלה', { s: partName(p) }))}${time(p, i, 'end', tr('{s}, סוף', { s: partName(p) }))}
          <need-stepper .value=${p.need} label=${tr('עובדים במשמרת {s}', { s: partName(p) })} data-need=${p.key} @value=${(e: CustomEvent<number>) => part(i, { need: e.detail })}></need-stepper></div>`)}</div>
      <div class="group"><span class="lbl">${tr('ימים')}</span><sw-chip-choice multi label=${tr('ימים')} .values=${d.days.map(String)} .options=${SHORT_DAYS.map((label, i) => ({ value: String(i), label: this.phone ? label.slice(0, 1) : label }))}
        @change=${(e: CustomEvent<ChipChoiceChange>) => { const n = Number(e.detail.value); const days = e.detail.pressed ? [...d.days, n] : d.days.filter((x) => x !== n); if (days.length) this.set({ days }); }}></sw-chip-choice></div>
      <div class="group"><span class="lbl">${tr('מתחלפים כל')}</span><sw-segmented block size=${this.phone && this.teamId ? 'sm' : 'md'} label=${tr('מתחלפים כל')} value=${String(d.every)} .options=${[{ value: '1', label: tr('יום') }, { value: '2', label: tr('יומיים') }, { value: '7', label: tr('שבוע') }]}
        @change=${(e: CustomEvent<SegmentedChange>) => this.set({ every: Number(e.detail.value) as TeamDraft['every'] })}></sw-segmented></div>
      <div class="two">${this.rolePick('backup', tr('גיבוי קבוע'), tr('בלי גיבוי'))}
        <sw-field label=${tr('מתחיל ב')}><input type="date" lang=${dateInputLang()} min=${this.today} .value=${d.start} data-start @change=${(e: Event) => { const v = (e.target as HTMLInputElement).value; if (v >= this.today) this.set({ start: v }); else this.requestUpdate(); }}></sw-field></div>
      ${this.teamId ? html`<p class="note">${tr('שינויים חד־פעמיים וחילופים שממתינים, מיום ההתחלה והלאה, יתבטלו.')}</p>` : nothing}
    </div>`;
  }

  /** One shift of one day before saving: its people, and in red how many are missing. A phone has room for the number only. */
  private slotCell(s: Slot | undefined, shorten: (n: string) => string) {
    if (!s) return html`<span class="slot" data-off></span>`;
    const short = s.missing > 0;
    const me = this.draft.order[this.shown] ?? '';
    const mine = !!me && s.people.some((p) => p.user_id === me);
    const miss = html`<span class="miss">${tr('{a} מתוך {b}', { a: s.have, b: s.need })}</span>`;
    if (this.phone) return html`<span class="slot" ?data-short=${short} ?data-me=${mine}>${short ? miss : html`<span ?data-me=${mine}>${s.have}</span>`}</span>`;
    const most = short ? 2 : 3; // a slot is never higher than three lines
    const seen = s.people.slice(0, s.people.length > most ? most - (short ? 0 : 1) : most);
    return html`<span class="slot" ?data-short=${short}>${seen.map((p) => html`<span class="cut" title=${p.name} ?data-me=${p.user_id === me} ?data-close=${p.rest_short}><span class="n2">${p.name}</span><span class="n1">${shorten(p.name)}</span></span>`)}${short ? miss : s.people.length > seen.length ? html`<span>${tr('ועוד {n}', { n: s.people.length - seen.length })}</span>` : nothing}</span>`;
  }
  private move(to: number) {
    const from = this.shown;
    if (from < 0 || to < 0 || to >= this.draft.order.length || to === from) return;
    this.shown = to;
    this.set({ order: moved(this.draft.order, from, to) });
  }
  private preview() {
    const d = this.draft;
    const plan = this.plan;
    const days = Array.from({ length: 14 }, (_x, i) => addDays(d.start, i));
    const label = (day: string) => `${SHORT_DAYS[weekday(day)] ?? ''} ${dm(day)}`;
    const names = d.order.filter((x): x is string => !!x).map((x) => this.nameOf(x));
    const shorten = shortNames(names);
    const at = (day: string, p: PartHours) => plan?.slots.find((s) => s.day === day && s.part === p.key);
    const rest = plan?.warnings.filter((w) => w.code === 'rest').length ?? 0;
    const count = (id: string | null) => plan?.counts.find((c) => c.user_id === id)?.shifts ?? 0;
    const mute = plan?.warnings.filter((w) => w.code === 'not_reached').map((w) => w.name ?? '') ?? [];
    const chosen = d.order[this.shown];
    return html`<div class="part" data-part="preview" ?data-old=${!!plan && !!this.asking.plan} aria-busy=${String(!plan || !!this.asking.plan)}>
      <span class="lbl"><b>${tr('השבועיים הקרובים')}</b>${dm(days[0] ?? '')} – ${dm(days[13] ?? '')}${plan && this.asking.plan ? html` · <span role="status">${tr('בודקים')}</span>` : nothing}</span>
      ${plan ? html`<div class="prev">${this.phone
        ? html`<div class="week" style=${`--parts:${d.parts.length}`}><span></span>${d.parts.map((p) => html`<span class="s">${partName(p)}</span>`)}${days.map((day) => html`<span class="d">${label(day)}</span>${d.parts.map((p) => this.slotCell(at(day, p), shorten))}`)}</div>`
        : [days.slice(0, 7), days.slice(7)].map((week) => html`<div class="week"><span></span>${week.map((day) => html`<span class="d">${label(day)}</span>`)}
          ${d.parts.map((p) => html`<span class="s cut">${partName(p)}</span>${week.map((day) => this.slotCell(at(day, p), shorten))}`)}</div>`)}</div>` : html`<div class="sk" role="status" aria-label=${tr('השבועיים הקרובים')}></div>`}
      <div class="group"><span class="lbl"><b>${tr('סדר הסבב')}</b>${tr('ליד כל שם, כמה משמרות בשבועיים')}</span>
        <div class="order" role="group" aria-label=${tr('סדר הסבב')}>${d.order.map((id, i) => html`<button type="button" draggable="true" aria-pressed=${String(this.shown === i)} data-place-of=${id ?? ''}
          @click=${() => { this.shown = this.shown === i ? -1 : i; }} @dragstart=${(e: DragEvent) => { this.drag = i; e.dataTransfer?.setData('text/plain', String(i)); }} @dragover=${(e: DragEvent) => { if (this.drag >= 0) e.preventDefault(); }}
          @drop=${(e: DragEvent) => { e.preventDefault(); this.shown = this.drag; this.drag = -1; this.move(i); }} @dragend=${() => { this.drag = -1; }}><small>${i + 1}</small><span class="n2">${this.nameOf(id)}</span><span class="n1">${id ? shorten(this.nameOf(id)) : tr('פנוי')}</span><b>${id ? count(id) : ''}</b></button>`)}</div>
        ${chosen === undefined ? this.phone ? nothing : html`<div class="move"><span>${tr('גוררים, או בוחרים שם ומזיזים אותו.')}</span></div>`
          : html`<div class="move"><span class="cut">${this.nameOf(chosen)}</span><sw-button size="sm" ?disabled=${this.shown === 0} data-earlier @click=${() => this.move(this.shown - 1)}>${tr('מוקדם יותר')}</sw-button><sw-button size="sm" ?disabled=${this.shown === d.order.length - 1} data-later @click=${() => this.move(this.shown + 1)}>${tr('מאוחר יותר')}</sw-button></div>`}</div>
      ${plan ? html`<div class="group" data-checks>
        <p class="check" ?data-bad=${plan.full < plan.total}><sw-icon name=${plan.full < plan.total ? 'warning' : 'check'} size="18"></sw-icon><span>${plan.full < plan.total ? (plan.total - plan.full === 1 ? tr('במשמרת אחת אין מספיק עובדים. כדאי להוסיף עובד לסבב.') : tr('ב־{n} משמרות אין מספיק עובדים. כדאי להוסיף עובד לסבב.', { n: plan.total - plan.full })) : tr('{n} משמרות מלאות', { n: plan.total })}</span></p>
        ${rest ? html`<p class="check" data-warn><sw-icon name="warning" size="18"></sw-icon><span>${(rest === 1 ? tr('בשיבוץ אחד אין מספיק מנוחה. אפשר לשמור בכל זאת.') : tr('ב־{n} שיבוצים אין מספיק מנוחה. אפשר לשמור בכל זאת.', { n: rest }))}</span></p>`
          : plan.min_rest_hours === null ? nothing : html`<p class="check"><sw-icon name="check" size="18"></sw-icon><span>${tr('לפחות {h} שעות מנוחה בין משמרת למשמרת', { h: hoursText(plan.min_rest_hours) })}</span></p>`}
        ${mute.length ? html`<p class="check" data-warn><sw-icon name="warning" size="18"></sw-icon><span>${tr('ההתראות לא מגיעות אל {n}.', { n: mute.join(', ') })}</span></p>` : nothing}</div>` : nothing}
      ${this.error ? html`<p class="err" role="alert">${this.error}</p>` : nothing}</div>`;
  }

  /** The team's own time until an alert goes on to the backup; empty = the time of the whole site. */
  private takeField() {
    const set = (e: Event) => {
      const el = e.target as HTMLInputElement;
      const n = Math.round(Number(el.value));
      const take = !el.value.trim() || !Number.isFinite(n) ? null : Math.min(60, Math.max(1, n));
      el.value = take === null ? '' : String(take);
      if (take !== this.draft.take) this.set({ take });
    };
    return html`<sw-field class="take" label=${tr('דקות עד שההתראה עוברת לגיבוי')} hint=${this.administer ? (this.phone ? '' : tr('ריק: לפי ההגדרה של כל האתר')) : tr('ריק: לפי ההגדרה של כל האתר. אפשר לקצר. להאריך את מה שקבע מנהל המערכת יכול רק הוא.')}><input type="number" inputmode="numeric" min="1" max="60" placeholder=${tr('לפי האתר')} .value=${this.draft.take === null ? '' : String(this.draft.take)} data-take @change=${set}></sw-field>`;
  }

  /** The alerts of these kinds that go on waking everybody, and the way to each of them for whoever may change that. */
  private marked(i: AlertImpact) {
    const edits = can('system.configure');
    const show = this.phone ? 2 : 4;
    const n = i.marked.length;
    return html`<p class="note" data-marked>${!n ? tr('אין התראות שמסומנות לצלצל לכולם.') : n === 1 ? tr('התראה אחת ממשיכה לצלצל לכולם:') : tr('{n} התראות ממשיכות לצלצל לכולם:', { n })}
      ${i.marked.slice(0, show).map((m, k) => html`${k ? ', ' : ''}${edits ? html`<a href=${markHref(m)}>${m.name}</a>` : html`<bdi>${m.name}</bdi>`}`)}${n > show ? ` ${tr('ועוד {n}', { n: n - show })}` : ''}
      ${edits && !n ? html`<a href="#/system/notifications">${tr('סימון התראות')}</a>` : nothing}</p>`;
  }

  /** By name, before anything is saved: who stops being woken by these alerts, who starts, and who may not see them. The names are by the right to
   * see such alerts at all, not by one camera or device, and the last note says so. */
  private alerts() {
    const i = this.impact;
    const phone = this.phone;
    const show = phone ? (window.matchMedia('(max-height: 44em)').matches ? 1 : 2) : window.matchMedia('(max-height: 54em)').matches ? 4 : 7;
    const list = (id: string, title: string, people: readonly ImpactPerson[], none: string) => {
      const pages = Math.max(1, Math.ceil(people.length / show));
      const at = Math.min(this.at[id] ?? 1, pages);
      return html`<section data-impact=${id}><header><h3>${title}${people.length ? ` (${people.length})` : ''}</h3>${pages > 1 ? html`<sw-pager .page=${at} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => { this.at = { ...this.at, [id]: e.detail.page }; }}></sw-pager>` : nothing}</header>
      ${people.length ? html`<ul>${people.slice((at - 1) * show, at * show).map((p) => html`<li><sw-avatar name=${p.name} size="28" decorative></sw-avatar><span class="tx"><span class="cut" dir="auto">${p.name}</span><small class="cut" title=${kindNames(p.kinds)}>${kindNames(p.kinds)}</small></span></li>`)}</ul>` : html`<p class="note">${none}</p>`}</section>`;
    };
    const chosen = (x: AlertImpact) => (this.list === 'unseen' && !x.unseen.length ? 'start' : this.list);
    const on = (x: AlertImpact, id: string) => !phone || chosen(x) === id;
    const which = (x: AlertImpact) => (x.severities === 'critical' ? tr('רק התראות קריטיות הולכות למי שבמשמרת. השאר מגיעות כמו היום.') : tr('ההתראות החשובות והקריטיות הולכות למי שבמשמרת. השאר מגיעות כמו היום.'));
    if (!this.draft.kinds.length) return html`<div class="part" data-part="alerts"><p class="note">${tr('הצוות לא מקבל התראות, ולכן שום דבר לא משתנה למי שמקבל אותן היום.')}</p></div>`;
    if (this.unknown) return html`<div class="part" data-part="alerts"><p class="note">${tr('השרת הזה עוד לא מעביר התראות למי שבמשמרת. ההתראות מגיעות כמו היום.')}</p></div>`;
    const d = this.draft;
    const alone = !d.covers && !peopleOf(d).some((id) => d.names[id]?.reach); // whoever is picked now has an account here
    return html`<div class="part" data-part="alerts" ?data-old=${!!i && !!this.asking.impact} aria-busy=${String(!i || !!this.asking.impact)}>${alone ? html`<p class="err" data-uncovered>${tr('אין בצוות אף אחד עם חשבון פעיל. לכן ההתראות מגיעות למי שמקבל אותן בלי הצוות.')}</p>` : nothing}${this.takeField()}${i ? html`
      ${phone ? nothing : html`<p class="note">${which(i)}</p>`}
      ${this.asking.impact ? html`<p class="note" role="status">${tr('בודקים')}</p>` : nothing}<div class="who">${phone ? html`<sw-segmented block size="sm" label=${tr('מי מקבל התראות')} value=${chosen(i)} data-lists .options=${[{ value: 'stop', label: tr('יפסיקו ({n})', { n: i.stop.length }) }, { value: 'start', label: tr('יתחילו ({n})', { n: i.start.length }) }, ...(i.unseen.length ? [{ value: 'unseen', label: tr('לא יקבלו ({n})', { n: i.unseen.length }) }] : [])]}
          @change=${(e: CustomEvent<SegmentedChange>) => { this.list = e.detail.value; }}></sw-segmented>` : nothing}
        ${on(i, 'stop') ? list('stop', tr('יפסיקו לקבל צלצול'), i.stop, tr('אף אחד. מי שמקבל היום ימשיך לקבל.')) : nothing}${on(i, 'start') ? list('start', tr('יתחילו לקבל צלצול, במשמרת שלהם'), i.start, tr('אף אחד. כל אנשי הצוות כבר מקבלים.')) : nothing}
        ${i.unseen.length && on(i, 'unseen') ? list('unseen', tr('לא יקבלו, כי אין להם הרשאה'), i.unseen, '') : nothing}</div>
      <p class="note" data-partial>${phone ? `${which(i)} ` : ''}${i.stop.length && on(i, 'stop') ? `${tr('מי שהפסיק לקבל צלצול עדיין רואה את ההתראה ברשימה שלו, בלי צלצול.')} ` : ''}${tr('מי שרואה רק חלק מהמצלמות או מההתקנים יקבל רק את ההתראות עליהם.')}</p>${this.marked(i)}`
      : this.error ? nothing : html`<div class="sk" role="status" aria-label=${tr('מי מקבל התראות')}></div>`}
      ${this.error ? html`<p class="err" role="alert">${this.error}</p>` : nothing}</div>`;
  }

  render() {
    const draw = { about: () => this.about(), people: () => this.people(), hours: () => this.hours(), preview: () => this.preview(), alerts: () => this.alerts() };
    return this.parts.map((p) => draw[p]());
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'shift-team-form': ShiftTeamForm;
  }
}

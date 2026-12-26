import { LitElement, css, html, nothing, type TemplateResult } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-button';
import '../components/sw-dialog';
import '../components/sw-field';
import '../components/sw-icon';
import '../components/sw-segmented';
import '../components/sw-state-panel';
import '../components/sw-toggle';
import { toggled } from '../components/sw-toggle';
import type { SegmentedChange } from '../components/sw-segmented';
import { ApiError } from '../api/client';
import { shiftArea, type AlertStep, type AlertSteps, type AlertTo, type ShiftUser } from '../api/shift-area';
import { tr } from '../i18n/msg/shift-area';
import { onTabsConfig } from '../shell/nav';
import { areaPartsCss } from './area-css';
import { shiftAccess } from './area-store';
import { clockIn, failText, isConflict } from './area-text';
import './need-stepper';
import './user-pick';

/** The box of a phone holds one short word. */
const SHORT: Partial<Record<AlertTo, string>> = { managers: tr('מנהלים'), users: tr('אנשים') };
const TO: readonly { id: AlertTo; name: string }[] = [{ id: 'shift', name: tr('המשמרת') }, { id: 'backup', name: tr('הגיבוי') }, { id: 'managers', name: tr('מנהלי ההתראות') }, { id: 'users', name: tr('משתמשים נבחרים') }];
type Row = { after: number; to: AlertTo; users: { user_id: string; name: string }[] };

/**
 * SHIFT-SCREENS-2820: הגדרות › התראות › הסלמה, with teams: three steps, each with its minutes and its people, which alerts go this way, the
 * two rules that do not change, and beside them how an alert of this moment would go out, by name and for each team. What is changed is
 * saved at once, as in the other parts of that page. An alert that belongs to no team goes as before: the card of today is the slot, one
 * press away - and the only one without teams or on a server without the steps. Who may not read the steps is told that the teams have their own.
 */
@customElement('shift-escalation')
export class ShiftEscalation extends LitElement {
  @state() private data: AlertSteps | null = null;
  @state() private rows: readonly Row[] = [];
  @state() private view: 'teams' | 'rest' = 'teams';
  private readonly small = window.matchMedia('(max-width: 47.9375em)');
  @state() private team = '';
  /** On a phone one of the two columns is shown. */
  @state() private shown: 'steps' | 'now' = 'steps';
  /** The step whose users are being chosen, and who is chosen so far. */
  @state() private choosing: { step: number; users: Row['users'] } | null = null;
  @state() private error = '';
  @state() private message = '';
  /** a server that does not have the steps */
  @state() private none = false;
  /** this person may not read the steps of the teams */
  @state() private barred = false;
  private queue: Promise<void> = Promise.resolve();
  private waiting = 0;
  /** the last change of the steps, and how many saves were refused: a save that waited behind either is not sent */
  private lastSteps = 0;
  private refused = 0;
  private timer = 0;
  private asked = false;
  private off?: () => void;

  static styles = [areaPartsCss, css`
    :host { display: block; }
    .card { background: var(--sw-surface); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg); box-shadow: var(--sw-shadow-1); padding: var(--sw-s-3) var(--sw-s-5) var(--sw-s-4); }
    header { display: flex; align-items: center; gap: var(--sw-s-2); min-block-size: 3rem; }
    h2 { flex: 1; margin: 0; font-size: var(--sw-fs-xl); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    .which { margin-block-end: var(--sw-s-3); max-inline-size: 30rem; }
    .two { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: var(--sw-s-5); align-items: start; }
    .row { display: flex; align-items: center; gap: var(--sw-s-3); min-block-size: 3.25rem; padding-block: var(--sw-s-1); border-block-start: thin solid var(--sw-border); }
    .row:first-child { border-block-start: 0; }
    .row .tx strong { font-size: var(--sw-fs-base); }
    .row sw-field { inline-size: 11rem; flex: none; }
    .row select { padding-inline: var(--sw-s-2); } /* "Notification managers" and, on a phone, "The backup" are whole */
    .now { padding: var(--sw-s-3) var(--sw-s-4); border-radius: var(--sw-r-lg); border: thin solid var(--sw-border); background: var(--sw-surface-2); display: grid; gap: var(--sw-s-2); min-inline-size: 0; }
    .now > .head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--sw-s-2); }
    .now sw-field { inline-size: 12rem; }
    ol { list-style: none; margin: 0; padding: 0; display: grid; }
    ol li { display: grid; grid-template-columns: 3.25rem 0.75rem minmax(0, 1fr); gap: var(--sw-s-2); min-block-size: 2.75rem; }
    ol time, ol .t { font-size: var(--sw-fs-sm); color: var(--sw-text-2); font-variant-numeric: tabular-nums; }
    .dot { inline-size: 0.625rem; block-size: 0.625rem; margin-block-start: var(--sw-s-1); border-radius: 50%; background: var(--sw-danger); }
    li:first-child .dot { background: var(--sw-text-2); }
    li[data-stop] .dot { background: var(--sw-success); }
    li[data-skipped] .dot { background: none; box-shadow: inset 0 0 0 0.125rem var(--sw-border-strong); }
    li[data-skipped] strong { color: var(--sw-text-2); }
    .now a { display: inline-flex; align-items: center; gap: var(--sw-s-2); min-block-size: 2.75rem; color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); text-decoration: none; justify-self: start; }
    .parts { display: none; }
    .chosen { display: flex; flex-wrap: wrap; gap: var(--sw-s-2); }
    @media (max-width: 60em) { .two { grid-template-columns: minmax(0, 1fr); gap: var(--sw-s-3); } }
    @media (max-width: 47.9375em) {
      .card { padding: var(--sw-s-2) var(--sw-s-3) var(--sw-s-3); }
      .parts { display: block; margin-block-end: var(--sw-s-2); }
      .two[data-shown='steps'] > .now, .two[data-shown='now'] > .steps { display: none; }
      .row { min-block-size: 0; gap: var(--sw-s-2); }
      .row[data-step] { flex-wrap: wrap; }
      .row .tx small { display: none; }
      .row sw-field { inline-size: 9rem; }
      ol li { min-block-size: 2.25rem; }
    }
  `];

  connectedCallback() {
    super.connectedCallback();
    this.off = onTabsConfig(() => this.start()); // the shell may learn after this page who has the area
    this.start();
    this.timer = window.setInterval(() => void this.refresh(), 60_000);
    document.addEventListener('visibilitychange', this.seen);
  }
  disconnectedCallback() {
    this.off?.();
    window.clearInterval(this.timer);
    document.removeEventListener('visibilitychange', this.seen);
    super.disconnectedCallback();
  }
  private start() {
    const a = shiftAccess();
    if (!a?.enabled || this.asked) { this.requestUpdate(); return; }
    this.asked = true;
    void this.load();
  }
  private take(d: AlertSteps) {
    this.data = d;
    this.rows = d.steps.map((s) => ({ after: s.after, to: s.to, users: s.users }));
    this.error = '';
  }
  private async load() {
    try {
      this.take(await shiftArea.steps());
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) this.none = true;
      else if (e instanceof ApiError && e.status === 403) this.barred = true;
      else this.error = failText(e);
    }
  }
  /** Who is called changes with the shift: read again every minute and on return to the page, unless something is being changed. */
  private seen = () => void this.refresh();
  private refresh = async () => {
    if (document.visibilityState !== 'visible' || !this.data || this.waiting || this.choosing) return;
    try {
      const d = await shiftArea.steps();
      if (!this.waiting && !this.choosing) this.take(d);
    } catch { /* what is shown carries its time; the next minute tries again */ }
  };
  /** Saved in order, one after the other: each save stands on the revision of the one before it. */
  private save(patch: { escalate?: boolean; severities?: AlertSteps['severities']; steps?: true }) {
    this.message = '';
    this.waiting += 1;
    const turn = patch.steps ? ++this.lastSteps : 0;
    const refused = this.refused;
    this.queue = this.queue.then(async () => {
      const d = this.data;
      try {
        if (!d || refused !== this.refused || (patch.steps && turn !== this.lastSteps)) return; // refused with the one before it, or carried by a newer change
        const { steps, ...rest } = patch;
        const next = await shiftArea.saveSteps({ revision: d.revision, ...rest, ...(steps ? { steps: this.rows.map((r) => ({ after: r.after, to: r.to, users: r.users.map((u) => u.user_id) })) } : {}) });
        if (this.waiting === 1) this.take(next);
        else this.data = next;
        this.message = tr('נשמר');
      } catch (e) {
        const text = isConflict(e) ? tr('מישהו שינה את זה בינתיים. ההגדרות נטענו מחדש, והשינוי שלך לא נשמר.') : failText(e);
        this.refused += 1;
        if (d) this.take(d); // nothing that was not saved stays drawn, also when the server cannot be reached
        await this.load();
        this.message = text;
      } finally {
        this.waiting -= 1;
      }
    });
  }
  private set(i: number, patch: Partial<Row>) {
    this.rows = this.rows.map((r, k) => (k === i ? { ...r, ...patch } : r));
    this.save({ steps: true });
  }
  /** A role stands in one step only: the step that had it takes what this one leaves. */
  private toWhom(i: number, to: AlertTo) {
    const mine = this.rows[i];
    if (!mine || mine.to === to) return;
    if (to === 'users') { this.choosing = { step: i, users: [] }; return; }
    this.rows = this.rows.map((r, k) => (k === i ? { ...r, to, users: [] } : r.to === to ? { ...r, to: mine.to, users: mine.users } : r));
    this.save({ steps: true });
  }

  private stepRow(d: AlertSteps, r: Row, i: number) {
    const [low, high] = i === 1 ? d.ranges.second : d.ranges.third;
    const min = Math.max(low, (this.rows[i - 1]?.after ?? 0) + 1);
    const max = Math.min(high, (this.rows[i + 1]?.after ?? high + 1) - 1);
    const label = tr('שלב {n}', { n: i + 1 });
    const off = i > 0 && !d.escalate;
    return html`<div class="row" data-step=${i}><div class="tx"><strong>${label}</strong>${r.to === 'users' ? html`<span class="note cut" title=${r.users.map((u) => u.name).join(', ')}>${r.users.map((u) => u.name).join(', ')}</span>` : html`<small>${r.to === 'managers' ? tr('מי שנבחר בחלק "שאר ההתראות"') : i ? tr('מההתראה, אם איש לא לקח אחריות') : tr('ברגע שההתראה מגיעה')}</small>`}</div>
      ${i ? html`<need-stepper .value=${r.after} .min=${min} .max=${max} label=${tr('דקות עד שלב {n}', { n: i + 1 })} ?disabled=${off} @value=${(e: CustomEvent<number>) => this.set(i, { after: e.detail })}></need-stepper><span class="note">${tr('דק׳')}</span>` : html`<span class="tag">${tr('מיד')}</span>`}
      ${r.to === 'users' ? html`<sw-button iconOnly size="sm" icon="users" label=${tr('בחירת המשתמשים')} ?disabled=${off} data-users @click=${() => { this.choosing = { step: i, users: r.users }; }}></sw-button>` : nothing}
      <sw-field><select aria-label=${tr('{s}, אל מי', { s: label })} data-to .value=${r.to} ?disabled=${off} @change=${(e: Event) => { const box = e.target as HTMLSelectElement; const to = box.value as AlertTo; box.value = r.to; this.toWhom(i, to); }}>${TO.map((t) => html`<option value=${t.id} ?selected=${t.id === r.to}>${(this.small.matches && SHORT[t.id]) || t.name}</option>`)}</select></sw-field></div>`;
  }
  private names(s: AlertStep): string {
    const names = s.people.map((p) => p.name);
    return names.length > 3 ? tr('{n} ועוד {m}', { n: names.slice(0, 2).join(', '), m: names.length - 2 }) : names.join(', ');
  }
  /** An alert of this moment, for one team. */
  private goesOut(d: AlertSteps) {
    const t = d.now.find((x) => x.team.id === this.team) ?? d.now[0];
    if (!t) return html`<p class="note">${tr('עוד אין צוותים.')}</p>`;
    const none: Record<AlertTo, string> = { shift: tr('אין במשמרת מי שאפשר להגיע אליו'), backup: tr('אין גיבוי שאפשר להגיע אליו'), managers: tr('אין מנהל התראות שאפשר להגיע אליו'), users: tr('אי אפשר להגיע למשתמשים שנבחרו') };
    const role: Record<AlertTo, string> = { shift: tr('במשמרת עכשיו'), backup: tr('גיבוי'), managers: tr('מנהלי ההתראות'), users: tr('משתמשים נבחרים') };
    const choose = d.now.length > 4
      ? html`<sw-field><select aria-label=${tr('צוות')} data-team @change=${(e: Event) => { this.team = (e.target as HTMLSelectElement).value; }}>${d.now.map((x) => html`<option value=${x.team.id} ?selected=${x === t}>${x.team.name}</option>`)}</select></sw-field>`
      : d.now.length > 1 ? html`<sw-segmented size="sm" label=${tr('צוות')} value=${t.team.id} data-team .options=${d.now.map((x) => ({ value: x.team.id, label: x.team.name }))} @change=${(e: CustomEvent<SegmentedChange>) => { this.team = e.detail.value; }}></sw-segmented>` : html`<span class="note">${t.team.name}</span>`;
    const lines: TemplateResult[] = !t.covers || t.everyone
      ? [html`<li data-line><time>${clockIn(d.zone, d.at)}</time><i class="dot"></i><span class="tx"><strong>${tr('כל מי שמקבל אותה היום')}</strong><small>${t.covers ? tr('אין במשמרת ובגיבוי מי שאפשר להגיע אליו') : tr('הצוות הזה לא מקבל התראות כרגע')}</small></span></li>`]
      : t.steps.filter((s) => !s.off).map((s) => (s.skipped
        ? html`<li data-line data-skipped><span class="t">—</span><i class="dot"></i><span class="tx"><strong>${none[s.to]}</strong><small>${tr('עוברים מיד לשלב הבא')}</small></span></li>`
        : html`<li data-line><time>${clockIn(d.zone, s.at)}</time><i class="dot"></i><span class="tx"><strong class="cut" dir="auto" title=${s.people.map((p) => p.name).join(', ')}>${this.names(s)}</strong><small>${role[s.to]}</small></span></li>`));
    return html`<div class="head"><strong class="lbl">${tr('כך זה יוצא עכשיו')}</strong>${choose}</div>
      <ol>${lines}<li data-line data-stop><span class="t">—</span><i class="dot"></i><span class="tx"><strong>${tr('לקיחת אחריות')}</strong><small>${tr('עוצרת את ההסלמה')}</small></span></li></ol>`;
  }
  private teamsCard(d: AlertSteps) {
    return html`<section class="card" data-shift-steps><header><sw-icon name="bell" size="22"></sw-icon><h2>${tr('הסלמה')}</h2><span class="note" role="status">${this.message}</span>
        <sw-toggle controlled .checked=${d.escalate} label=${tr('הסלמה')} labelHidden data-escalate @change=${(e: Event) => this.save({ escalate: toggled(e) })}></sw-toggle></header>
      <sw-segmented class="parts" block label=${tr('הסלמה')} value=${this.shown} data-part .options=${[{ value: 'steps', label: tr('השלבים') }, { value: 'now', label: tr('כך זה יוצא עכשיו') }]} @change=${(e: CustomEvent<SegmentedChange>) => { this.shown = e.detail.value as 'steps' | 'now'; }}></sw-segmented>
      <div class="two" data-shown=${this.shown}><div class="steps">
        <div class="row"><div class="tx"><strong>${tr('אילו התראות')}</strong></div><sw-segmented size="sm" label=${tr('אילו התראות')} value=${d.severities} data-severities .options=${[{ value: 'critical', label: tr('רק קריטיות') }, { value: 'alert', label: tr('גם חשובות') }]}
          @change=${(e: CustomEvent<SegmentedChange>) => this.save({ severities: e.detail.value as AlertSteps['severities'] })}></sw-segmented></div>
        ${this.rows.map((r, i) => this.stepRow(d, r, i))}
        <div class="row" data-locked><div class="tx"><strong>${tr('אין למי לשלוח')}</strong><small>${tr('אין אף אחד בשלב, או שאין לו ערוץ שעובד')}</small></div><span class="tag" data-tone="ok"><sw-icon name="lock" size="14"></sw-icon>${tr('ישר לשלב הבא')}</span></div>
        <div class="row" data-locked><div class="tx"><strong>${tr('נעצרת כשלוקחים אחריות')}</strong></div><span class="tag" data-tone="ok"><sw-icon name="lock" size="14"></sw-icon>${tr('תמיד')}</span></div></div>
      <div class="now" data-now>${this.goesOut(d)}${shiftAccess()?.tabs.includes('board') ? html`<a href="#/shift/board"><sw-icon name="calendar" size="18"></sw-icon>${tr('לוח המשמרות')}</a>` : nothing}</div></div></section>`;
  }
  private users() {
    const c = this.choosing;
    if (!c) return nothing;
    const close = () => { this.choosing = null; };
    return html`<sw-dialog open heading=${tr('משתמשים נבחרים')} subheading=${tr('שלב {n}', { n: c.step + 1 })} @close=${close}><div class="form">
        <shift-user-pick pick="step-user" label=${tr('הוספת משתמש')} none=${tr('לבחור')} .without=${c.users.map((u) => u.user_id)} @pick=${(e: CustomEvent<ShiftUser | null>) => { const u = e.detail; if (u) this.choosing = { ...c, users: [...c.users, { user_id: u.user_id, name: u.name }] }; }}></shift-user-pick>
        <div class="chosen">${c.users.map((u) => html`<sw-button size="sm" icon="close" label=${tr('הסרה של {n}', { n: u.name })} @click=${() => { this.choosing = { ...c, users: c.users.filter((x) => x !== u) }; }}>${u.name}</sw-button>`)}</div>
        ${c.users.length ? nothing : html`<p class="note">${tr('צריך לבחור לפחות משתמש אחד.')}</p>`}</div>
      <sw-button slot="footer" @click=${close}>${tr('ביטול')}</sw-button>
      <sw-button slot="footer" variant="primary" ?disabled=${!c.users.length} data-users-save @click=${() => { close(); this.set(c.step, { to: 'users', users: c.users }); }}>${tr('שמירה')}</sw-button></sw-dialog>`;
  }

  render() {
    const a = shiftAccess();
    const d = this.data;
    if (this.none || !a?.enabled || (d && !d.now.length)) return html`<slot></slot>`;
    if (this.barred) return html`<p class="which note" data-barred>${tr('התראה של צוות עוברת בשלבים משלה, ולא לפי הכרטיס הזה. רואה ומשנה אותם מי שמנהל את ההתראות בכל האתר.')}</p><slot></slot>`;
    const which = html`<div class="which"><sw-segmented block label=${tr('אילו התראות')} value=${this.view} data-which .options=${[{ value: 'teams', label: tr('התראות של צוות') }, { value: 'rest', label: tr('שאר ההתראות') }]}
      @change=${(e: CustomEvent<SegmentedChange>) => { this.view = e.detail.value as 'teams' | 'rest'; }}></sw-segmented></div>`;
    return html`${which}${this.view === 'rest' ? html`<slot></slot>` : d ? this.teamsCard(d)
      : this.error ? html`<sw-state-panel state="error" heading=${tr('ההגדרות לא נטענו')} hint=${this.error} actionLabel=${tr('ניסיון נוסף')} @action=${() => { this.error = ''; void this.load(); }}></sw-state-panel>` : html`<div class="sk" role="status" aria-busy="true" aria-label=${tr('הסלמה')}></div>`}${this.users()}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'shift-escalation': ShiftEscalation;
  }
}

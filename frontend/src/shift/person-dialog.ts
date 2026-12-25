import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-button';
import '../components/sw-checkbox';
import { checkedOf } from '../components/sw-checkbox-logic';
import '../components/sw-dialog';
import '../components/sw-field';
import '../components/sw-pager';
import { dateInputLang } from '../api/day-format';
import { shiftArea, type AbsenceReason, type Changes, type Replacement, type ShiftUser, type SlotToFill, type TeamPerson } from '../api/shift-area';
import { tr } from '../i18n/msg/shift-area';
import { areaPartsCss } from './area-css';
import './user-pick';
import { candidateText, clockIn, dm, failText, isConflict, slotText, toldText } from './area-text';

export type PersonAction = 'absence' | 'leave' | 'whatsapp' | '';
type Mode = 'share' | 'replace' | 'empty';
const keyOf = (s: SlotToFill): string => `${s.team_id} ${s.day} ${s.part}`;

/**
 * SHIFT-SCREENS-2820: the three things a team's manager does with a person: days off, leaving the team, and the request to connect
 * WhatsApp. The first two show before the save which shifts change and who is proposed for each; every proposal can be changed.
 * The person himself confirms WhatsApp in the app: here only the number is written. Fires `done` with a sentence ('' = nothing changed).
 */
@customElement('shift-person-dialog')
export class ShiftPersonDialog extends LitElement {
  @property() action: PersonAction = '';
  @property({ attribute: false }) person: TeamPerson | null = null;
  /** The team the person leaves. */
  @property() teamId = '';
  @property() teamName = '';
  @property() today = '';
  @property() zone = '';
  @property({ type: Boolean, reflect: true }) phone = false;
  @state() private from = '';
  @state() private to = '';
  @state() private reason: AbsenceReason = 'vacation';
  @state() private mode: Mode = 'share';
  @state() private successor = '';
  /** Off the shift that runs now as well; without the mark it is kept until its end. */
  @state() private fromRunning = false;
  @state() private inTeam: readonly string[] = [];
  @state() private changes: Changes | null = null;
  @state() private chosen: Readonly<Record<string, string | null>> = {};
  @state() private number = '';
  @state() private page = 1;
  @state() private error = '';
  @state() private busy = false;
  private revision = 0;
  private read = 0;

  static styles = [areaPartsCss, css`
    .three { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--sw-s-3); }
    :host([phone]) .three { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .moves { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(19rem, 100%), 1fr)); gap: var(--sw-s-2) var(--sw-s-5); margin: 0; padding: 0; list-style: none; }
    .moves li { display: grid; grid-template-columns: 8.5rem minmax(0, 1fr); align-items: center; gap: var(--sw-s-1) var(--sw-s-2); font-size: var(--sw-fs-sm); }
    .moves b { font-weight: var(--sw-fw-semibold); font-variant-numeric: tabular-nums; }
    .moves small { grid-column: 2; font-size: var(--sw-fs-xs); color: var(--sw-text-2); }
    .moves small[data-tone='warn'] { color: var(--sw-warning-text); }
    .moves small[data-tone='bad'] { color: var(--sw-danger-text); }
  `];

  protected willUpdate(changed: Map<string, unknown>) {
    if (!changed.has('action') && !changed.has('person')) return;
    Object.assign(this, { from: this.today, to: this.today, reason: 'vacation', mode: 'share', successor: '', fromRunning: false, changes: null, chosen: {}, number: '', page: 1, error: '' });
    if (this.person && this.action === 'absence') void this.preview();
    if (this.person && this.action === 'leave') void this.openLeave();
  }
  private done(text = '') {
    this.dispatchEvent(new CustomEvent<string>('done', { detail: text }));
  }
  private async openLeave() {
    try {
      const team = await shiftArea.team(this.teamId);
      this.revision = team.revision;
      this.inTeam = team.members.map((m) => m.user_id);
      await this.preview();
    } catch (e) {
      this.error = failText(e);
    }
  }
  private send(dry: boolean): Promise<Changes> {
    const who = this.person?.user_id ?? '';
    const replacements: Replacement[] | null = dry ? null : (this.changes?.slots ?? []).map((s) => ({ team_id: s.team_id, day: s.day, part: s.part, version: s.version, user_id: this.pickOf(s) }));
    const running = this.stays?.length ? { from_running: this.fromRunning } : {};
    if (this.action === 'absence') return shiftArea.absence({ user_id: who, from_day: this.from, to_day: this.to, reason: this.reason, ...running, dry_run: dry, replacements });
    return shiftArea.leave(this.teamId, who, { revision: this.revision, from_day: this.today, mode: this.mode, replace_with: this.mode === 'replace' ? this.successor || null : null, replacements: this.mode === 'share' ? replacements : null, ...running, dry_run: dry });
  }
  /** The shifts that run now and are kept to their end unless marked; days off that begin later leave them alone. */
  private get stays() {
    return this.action === 'absence' && this.from !== this.today ? [] : this.changes?.running;
  }
  /** Which shifts change, as the server proposes it; asked again after every change of the form. */
  private async preview() {
    if (this.action === 'absence' && (!this.from || !this.to || this.to < this.from)) {
      this.changes = null;
      this.error = tr('היום האחרון לפני הראשון.');
      return;
    }
    if (this.action === 'leave' && this.mode === 'replace' && !this.successor) { this.changes = null; return; }
    const n = ++this.read;
    try {
      const c = await this.send(true);
      if (n !== this.read) return;
      this.changes = c;
      this.page = 1;
      this.error = '';
    } catch (e) {
      if (n === this.read) { this.changes = null; this.error = failText(e); }
    }
  }
  private pickOf(s: SlotToFill): string | null {
    const own = this.chosen[keyOf(s)];
    return own !== undefined && (own === null || s.options.some((o) => o.user_id === own)) ? own : s.suggested_user_id;
  }
  private async save(text: string) {
    if (this.busy) return;
    this.busy = true;
    this.error = '';
    try {
      const r = await this.send(false);
      const kept = this.action === 'absence' && this.from !== this.today ? '' : this.until(r);
      const said = toldText(text, r.told);
      this.done(kept ? `${said} ${tr('השיבוץ במשמרת הנוכחית נשאר עד {t}.', { t: kept })}` : said);
    } catch (e) {
      const message = failText(e);
      if (isConflict(e)) await (this.action === 'leave' ? this.openLeave() : this.preview());
      this.error = message;
    } finally {
      this.busy = false;
    }
  }
  private async ask(p: TeamPerson, phone: string | null) {
    if (this.busy) return;
    this.busy = true;
    this.error = '';
    try {
      await shiftArea.whatsapp(p.user_id, phone);
      this.done(tr('בקשת האישור נשלחה.'));
    } catch (e) {
      this.error = failText(e);
    } finally {
      this.busy = false;
    }
  }

  private moves() {
    const all = this.changes?.slots ?? [];
    const per = this.phone ? 4 : 8;
    const pages = Math.max(1, Math.ceil(all.length / per));
    const at = Math.min(this.page, pages);
    return html`<ul class="moves" data-moves>${all.slice((at - 1) * per, at * per).map((s) => {
      const id = this.pickOf(s);
      const c = s.options.find((o) => o.user_id === id);
      const t = c ? candidateText(c) : null;
      return html`<li><b>${slotText(s)}</b><sw-field><select aria-label=${tr('מי במשמרת {s}', { s: slotText(s) })} @change=${(e: Event) => { this.chosen = { ...this.chosen, [keyOf(s)]: (e.target as HTMLSelectElement).value || null }; }}>
        <option value="" ?selected=${!id}>${tr('חסר, נשאר באדום')}</option>${s.options.filter((o) => o.state === 'free' || o.state === 'no_rest').map((o) => html`<option value=${o.user_id} ?selected=${o.user_id === id}>${o.name}</option>`)}</select></sw-field>
        <small data-tone=${t ? (t.short ? 'warn' : nothing) : 'bad'}>${t ? t.text : tr('אין מחליף')}</small></li>`;
    })}</ul>${pages > 1 ? html`<div class="turn"><sw-pager .page=${at} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => { this.page = e.detail.page; }}></sw-pager></div>` : nothing}`;
  }
  private frame(o: { heading: string; sub: string; body: unknown; go: string; ready: boolean; run: () => void; danger?: boolean }) {
    return html`<sw-dialog ?wide=${this.action !== 'whatsapp'} open heading=${o.heading} subheading=${o.sub} data-person-dialog=${this.action} @close=${() => this.done()}><div class="form">${o.body}${this.error ? html`<p class="err" role="alert">${this.error}</p>` : nothing}</div>
      <sw-button slot="footer" @click=${() => this.done()}>${tr('ביטול')}</sw-button>
      <sw-button slot="footer" variant=${o.danger ? 'danger' : 'primary'} ?disabled=${!o.ready || this.busy} data-save @click=${o.run}>${o.go}</sw-button></sw-dialog>`;
  }
  private absence(p: TeamPerson) {
    const n = this.changes?.slots.length ?? 0;
    const date = (label: string, value: string, set: (v: string) => void) => html`<sw-field label=${label}><input type="date" lang=${dateInputLang()} min=${this.today} .value=${value} @change=${(e: Event) => { set((e.target as HTMLInputElement).value); void this.preview(); }}></sw-field>`;
    const reasons: readonly [AbsenceReason, string][] = [['vacation', tr('חופשה')], ['sick', tr('מחלה')], ['reserve', tr('מילואים')], ['other', tr('אחר')]];
    const list = n ? html`<div class="group"><span class="lbl">${n === 1 ? tr('משמרת אחת צריכה מחליף') : tr('{n} משמרות צריכות מחליף', { n })}</span>${this.moves()}</div><p class="note">${tr('ההצעה לפי מנוחה ומספר משמרות. אפשר לבחור אחרת.')}</p>` : html`<p class="note">${tr('אין משמרות בימים האלה.')}</p>`;
    return this.frame({ heading: tr('היעדרות'), sub: p.name, go: this.changes?.tells ? tr('שמירה ושליחת הודעות') : tr('שמירה'), ready: !!this.changes, run: () => void this.save(tr('ההיעדרות נשמרה.')),
      body: html`<div class="three">${date(tr('מיום'), this.from, (v) => { this.from = v; if (this.to < v) this.to = v; })}${date(tr('עד יום'), this.to, (v) => { this.to = v; })}
        <sw-field label=${tr('סיבה')}><select @change=${(e: Event) => { this.reason = (e.target as HTMLSelectElement).value as AbsenceReason; }}>${reasons.map(([id, name]) => html`<option value=${id} ?selected=${id === this.reason}>${name}</option>`)}</select></sw-field></div>${this.changes ? list : nothing}${this.onNow(p)}` });
  }
  /** When the last of the shifts that run now with this person ends, or nothing. */
  private until(c: Changes | null): string {
    const to = (c?.running ?? []).map((r) => r.to).sort((a, b) => Date.parse(a) - Date.parse(b)).at(-1);
    return to && this.zone ? clockIn(this.zone, to) : '';
  }
  /** The person is on a shift that runs now: until when it is kept, and whether nobody else is on it. */
  private onNow(p: TeamPerson) {
    const t = this.stays?.length ? this.until(this.changes) : '';
    if (!t) return nothing;
    return html`<div class="group" data-running><p class="note">${this.fromRunning ? tr('{n} במשמרת עכשיו. השיבוץ בה נגמר עם השמירה.', { n: p.name }) : tr('{n} במשמרת עכשיו. השיבוץ בה נשאר עד {t}, כשהיא נגמרת.', { n: p.name, t })}</p>
      ${this.changes?.running?.some((r) => r.alone) ? html`<p class="err" data-alone>${tr('אין במשמרת הזו אף אחד נוסף. מי שיורד ממנה משאיר אותה ריקה.')}</p>` : nothing}
      <sw-checkbox label=${tr('להוריד גם מהמשמרת הנוכחית')} .checked=${this.fromRunning} data-from-running @change=${(e: Event) => { this.fromRunning = checkedOf(e); }}></sw-checkbox></div>`;
  }
  private leaving(p: TeamPerson) {
    const options: readonly { id: Mode; name: string; hint: string }[] = [
      { id: 'share', name: tr('לחלק בין שאר הצוות'), hint: tr('לפי מנוחה ומספר משמרות') }, { id: 'replace', name: tr('עובד אחר במקום'), hint: tr('נכנס לאותו מקום בסבב') }, { id: 'empty', name: tr('להשאיר ריק'), hint: tr('המשמרות יופיעו באדום בלוח') },
    ];
    return this.frame({ heading: tr('הוצאה מהצוות'), sub: `${p.name}, ${this.teamName}`, go: this.changes?.tells ? tr('הוצאה ושליחת הודעות') : tr('הוצאה מהצוות'), danger: true, ready: !!this.changes, run: () => void this.save(tr('{n} כבר לא בצוות.', { n: p.name })),
      body: html`<div class="group"><span class="lbl">${tr('מה עושים עם המשמרות, החל מ־{d}', { d: dm(this.today) })}</span><div class="pick" role="group" aria-label=${tr('הוצאה מהצוות')}>${options.map((o) => html`<button type="button" aria-pressed=${String(this.mode === o.id)} data-mode=${o.id} @click=${() => { this.mode = o.id; void this.preview(); }}><span class="tx"><span class="cut">${o.name}</span><small class="cut">${o.hint}</small></span></button>`)}</div></div>
        ${this.mode === 'replace' ? html`<shift-user-pick pick="successor" label=${tr('מי נכנס במקום')} none=${tr('לבחור')} .value=${this.successor} .without=${this.inTeam} @pick=${(e: CustomEvent<ShiftUser | null>) => { this.successor = e.detail?.user_id ?? ''; void this.preview(); }}></shift-user-pick>` : nothing}
        ${this.mode === 'share' && this.changes?.slots.length ? this.moves() : nothing}
        ${this.onNow(p)}
        <p class="note">${tr('המשתמש נשאר במערכת, וההיסטוריה נשמרת. רק השיבוץ בצוות הזה נגמר.')}</p>` });
  }

  render() {
    const p = this.person;
    if (!p || !this.action) return nothing;
    if (this.action === 'absence') return this.absence(p);
    if (this.action === 'leave') return this.leaving(p);
    const known = p.whatsapp === 'waiting';
    return this.frame({ heading: tr('חיבור וואטסאפ'), sub: p.name, go: tr('שליחת בקשת אישור'), ready: known || this.number.replace(/\D/g, '').length >= 9, run: () => void this.ask(p, known ? null : this.number.trim()),
      body: html`${known ? html`<p class="note">${tr('כבר רשום מספר. הבקשה תישלח שוב.')}</p>` : html`<sw-field label=${tr('טלפון נייד')}><input type="tel" dir="ltr" autocomplete="off" .value=${this.number} data-phone @input=${(e: Event) => { this.number = (e.target as HTMLInputElement).value; }}></sw-field>`}
        <p class="note">${tr('האישור נעשה באפליקציה של {who}. רק אחריו נשלחות התראות למספר הזה.', { who: p.name })}</p>` });
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'shift-person-dialog': ShiftPersonDialog;
  }
}

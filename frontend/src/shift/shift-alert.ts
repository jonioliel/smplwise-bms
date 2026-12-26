import { LitElement, css, html, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-avatar';
import '../components/sw-button';
import '../components/sw-icon';
import { shiftArea, type AlertPerson, type ShiftAlert } from '../api/shift-area';
import { tr } from '../i18n/msg/shift-area';
import { areaPartsCss } from './area-css';
import { clockIn, failText } from './area-text';

/**
 * SHIFT-SCREENS-2820: one alert that went to a whole shift. Everybody on the shift has it at once; the first who takes it handles it and
 * the others see who. Nobody in time: the backup is told as well, and the shift may still take it. The server decides who was first, so a
 * press that came second shows the name of the first, and may be answered with a call. Fires `call` (a user id), `changed` (the alert as the server has it now, null = read again) and `say`.
 */
@customElement('shift-alert')
export class ShiftAlertCard extends LitElement {
  @property({ attribute: false }) alert: ShiftAlert | null = null;
  @property() zone = 'UTC';
  @property({ type: Boolean, reflect: true }) phone = false;
  @state() private busy = false;
  @state() private passing = false;
  /** Another alert was just put in the place of the one that was read: a press that was already on its way is not for it. */
  @state() private settling = false;
  private timer = 0;

  static styles = [areaPartsCss, css`
    :host { display: block; flex: none; }
    section { display: grid; gap: var(--sw-s-3); padding: var(--sw-s-3) var(--sw-s-4); border-radius: var(--sw-r-lg); border: thin solid color-mix(in srgb, var(--sw-danger) 45%, transparent); background: color-mix(in srgb, var(--sw-danger) 6%, var(--sw-surface)); box-shadow: var(--sw-shadow-1); }
    section[data-state='taken'] { border-color: var(--sw-border); background: var(--sw-surface); }
    .top { display: flex; align-items: center; gap: var(--sw-s-3); min-inline-size: 0; }
    .top > sw-icon { flex: none; color: var(--sw-danger-text); }
    [data-state='taken'] .top > sw-icon { color: var(--sw-success-text); }
    .top strong { font-size: var(--sw-fs-lg); }
    .top .tx span { font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .acts { display: flex; gap: var(--sw-s-2); flex: none; }
    :host([phone]) .acts > sw-button { flex: 1; }
    ul { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: var(--sw-s-2) var(--sw-s-5); }
    li { display: flex; align-items: center; gap: var(--sw-s-2); min-inline-size: 0; font-size: var(--sw-fs-sm); color: var(--sw-text); }
    li small { font-size: var(--sw-fs-sm); color: var(--sw-text-2); font-variant-numeric: tabular-nums; }
    li b { font-weight: var(--sw-fw-semibold); }
    li[data-tone='ok'] small { color: var(--sw-success-text); font-weight: var(--sw-fw-semibold); }
    li[data-tone='bad'] small { color: var(--sw-danger-text); font-weight: var(--sw-fw-semibold); }
    p { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text); }
  `];

  disconnectedCallback() {
    window.clearTimeout(this.timer);
    super.disconnectedCallback();
  }
  protected willUpdate(changed: PropertyValues<this>) {
    if (!changed.has('alert')) return;
    const was = changed.get('alert') as ShiftAlert | null | undefined;
    const other = !!was && was.notification_id !== this.alert?.notification_id;
    if (other || !this.alert?.can_pass || !this.alert.pass_to.length) this.passing = false;
    if (!other) return;
    this.settling = true;
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => { this.settling = false; }, 700);
  }
  private say(text: string) {
    this.dispatchEvent(new CustomEvent<string>('say', { detail: text }));
  }
  private async act(run: () => Promise<{ alert: ShiftAlert; say: string }>) {
    if (this.busy) return;
    this.busy = true;
    let next: ShiftAlert | null = null;
    try {
      const r = await run();
      next = r.alert;
      this.passing = false;
      this.say(r.say);
    } catch (e) {
      this.say(failText(e));
    } finally {
      this.busy = false;
      this.dispatchEvent(new CustomEvent<ShiftAlert | null>('changed', { detail: next }));
    }
  }
  private take(a: ShiftAlert) {
    return this.act(async () => {
      const r = await shiftArea.take(a.notification_id);
      return { alert: r.alert, say: r.outcome === 'taken_by_other' ? tr('{n} כבר לקח אחריות.', { n: r.alert.taken_by?.name ?? '' }) : r.outcome === 'closed' ? tr('ההתראה כבר נסגרה.') : tr('האחריות עליך. שאר המשמרת קיבלה עדכון.') };
    });
  }
  private line(a: ShiftAlert, p: AlertPerson) {
    const t = p.at ? clockIn(this.zone, p.at) : '';
    const owner = a.taken_by?.user_id === p.user_id;
    const text = owner ? tr('באחריות, {t}', { t: a.taken_at ? clockIn(this.zone, a.taken_at) : t }) : p.status === 'not_reached' ? tr('לא מקבל התראות') : p.status === 'read' ? tr('נקראה {t}', { t }) : p.step === 'shift' ? tr('נשלחה') : tr('נשלחה {t}', { t });
    return html`<li data-tone=${owner ? 'ok' : p.status === 'not_reached' ? 'bad' : nothing}><sw-avatar name=${p.name} size="28" decorative></sw-avatar><b class="cut" dir="auto">${p.me ? tr('אני') : p.name}</b><small>${text}</small></li>`;
  }

  render() {
    const a = this.alert;
    if (!a || a.state === 'done' || a.state === 'ended') return nothing;
    const taken = a.state === 'taken';
    const head = taken ? (a.taken_by?.me ? tr('באחריותי') : tr('באחריות {n}', { n: a.taken_by?.name ?? '' })) : a.title;
    const under = [taken ? a.title : '', a.place_name ?? '', taken ? '' : clockIn(this.zone, a.first_at)].filter(Boolean).join(' · ');
    const show = 6; // a shift of thirty is a number, not thirty faces
    const first = (p: AlertPerson) => Number(p.user_id === a.taken_by?.user_id) * 2 + Number(p.me);
    const order = [...a.people].sort((x, y) => first(y) - first(x));
    const holder = taken && !a.taken_by?.me ? a.taken_by : null;
    const acts = html`<div class="acts">
      ${holder ? html`<sw-button ?block=${this.phone} icon="phone" data-call @click=${() => this.dispatchEvent(new CustomEvent<string>('call', { detail: holder.user_id }))}>${tr('חיוג')}</sw-button>` : nothing}
      ${a.can_pass && a.pass_to.length ? html`<sw-button ?block=${this.phone} aria-expanded=${String(this.passing)} data-pass @click=${() => { this.passing = !this.passing; }}>${tr('העברה לאחר')}</sw-button>` : nothing}
      ${a.can_done ? html`<sw-button ?block=${this.phone} variant="primary" icon="check" ?disabled=${this.busy || this.settling} data-done @click=${() => void this.act(async () => ({ alert: await shiftArea.done(a.notification_id), say: tr('ההתראה טופלה.') }))}>${tr('טופל')}</sw-button>` : nothing}
      ${a.can_take ? html`<sw-button ?block=${this.phone} variant="primary" icon="hand" ?disabled=${this.busy || this.settling} data-take @click=${() => void this.take(a)}>${tr('לקיחת אחריות')}</sw-button>` : nothing}</div>`;
    const next = a.next_step;
    const text = taken ? (!a.open_by ? '' : a.taken_by?.me ? tr('האחריות הועברה אליך. אם ההתראה לא תיפתח עד {t}, היא תחזור למשמרת.', { t: clockIn(this.zone, a.open_by) })
      : tr('האחריות הועברה אל {n}. אם ההתראה לא תיפתח עד {t}, היא תחזור למשמרת.', { n: a.taken_by?.name ?? '', t: clockIn(this.zone, a.open_by) })) : a.backup_told_at ? tr('איש לא לקח אחריות עד {t}, ולכן ההתראה עברה גם לשלב הבא.', { t: clockIn(this.zone, a.backup_told_at) })
      : next ? tr('הראשון שלוקח אחריות מטפל. ב־{t} ההתראה עוברת גם אל {n}.', { t: clockIn(this.zone, next.at), n: next.names.join(', ') || tr('מנהלי ההתראות') }) : '';
    return html`<section data-state=${a.state} role=${taken ? 'status' : 'alert'} data-shift-alert=${a.notification_id}>
      <div class="top"><sw-icon name=${taken ? 'check' : 'bell'} size="24"></sw-icon><span class="tx"><strong>${head}</strong><span>${under}</span></span>${this.phone ? nothing : acts}</div>
      ${this.passing ? html`<div class="pick" role="group" aria-label=${tr('העברה לאחר')}>${a.pass_to.map((p) => html`<button type="button" ?disabled=${this.busy} data-user=${p.user_id} @click=${() => void this.act(async () => ({ alert: await shiftArea.pass(a.notification_id, p.user_id), say: tr('האחריות עברה אל {n}.', { n: p.name }) }))}><sw-avatar name=${p.name} size="28" decorative></sw-avatar><span class="cut" dir="auto">${p.name}</span></button>`)}</div>`
        : html`<ul>${order.slice(0, show).map((p) => this.line(a, p))}${order.length > show ? html`<li><small>${tr('ועוד {n}', { n: order.length - show })}</small></li>` : nothing}</ul>`}
      ${text ? html`<p>${text}</p>` : nothing}${this.phone ? acts : nothing}</section>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'shift-alert': ShiftAlertCard;
  }
}

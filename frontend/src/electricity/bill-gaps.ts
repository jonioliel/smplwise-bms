/**
 * BILL-DRAFT-CLEANUP-2800: the days of an account that are on no bill, for the electricity and the water account. Whoever keeps the bills
 * makes a draft of exactly these days, or writes why there will be no bill for them. `settled` is the quiet list of those decisions, each
 * with its reason and a way back. BILL-DAYS-NOT-BILLED-2820: `why` of a gap says that no bill will be made of it by itself; several periods from before the
 * group was made are one message, three on a page.
 */
import { css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type * as Wire from '../api/generated/wire-consumption';
import { describeError } from '../api/client';
import '../components/sw-button';
import '../components/sw-pager';
import { ElecBase, alertBox, n } from './elec-ui';
import { addDays } from './elec-format';
import { fmtDate } from './format';
import { tr } from '../i18n/msg/electricity';

export type Days = { from: string; to: string };
export interface GapActions {
  /** makes the draft and goes to it */
  draft(days: Days): Promise<void>;
  giveUp(days: Days, reason: string): Promise<Wire.EnergyMissingDays>;
  takeBack(days: Days): Promise<Wire.EnergyMissingDays>;
}

const PER_PAGE = 3;
const daysText = (d: Days) => html`${n(fmtDate(d.from))} - ${n(fmtDate(d.to))}`;

@customElement('bill-gaps')
export class BillGaps extends ElecBase {
  static styles = [
    ...ElecBase.styles,
    css`
      :host {
        display: contents; /* its alerts and its card stand in the column of the page */
      }
    `,
  ];
  @property({ attribute: false }) gaps: Wire.EnergyBillingGap[] = [];
  @property({ attribute: false }) givenUp: Wire.EnergyDaysGivenUp[] = [];
  /** null: a reader who may not see bills. The days are named, without the actions. */
  @property({ attribute: false }) actions: GapActions | null = null;
  /** Whether the server lets this reader say that days stay without a bill, and take that back. A draft may be made without it. */
  @property({ type: Boolean }) settles = false;
  @property({ type: Boolean }) settled = false;
  @state() private asked: Days | null = null;
  @state() private reason = '';
  @state() private touched = false;
  @state() private busy = false;
  @state() private page = 1;
  @state() private error = '';

  private async run(job: () => Promise<Wire.EnergyMissingDays | void>) {
    if (this.busy) return;
    this.busy = true;
    this.error = '';
    try {
      const said = await job();
      this.asked = null;
      if (said) this.dispatchEvent(new CustomEvent('changed', { detail: said }));
    } catch (e) {
      this.error = describeError(e);
    } finally {
      this.busy = false;
    }
  }
  private ask(days: Days) {
    [this.asked, this.reason, this.touched, this.error] = [days, '', false, ''];
  }

  render() {
    const error = this.error ? alertBox('err', this.error) : nothing;
    return this.settled ? html`${this.renderSettled()}${error}` : html`${this.renderGaps()}${this.asked ? nothing : error}${this.renderDialog(error)}`;
  }

  private renderGaps() {
    const before = this.gaps.filter((g) => g.why === 'before');
    if (before.length < 2) return this.gaps.map((g) => this.renderGap(g));
    return html`${this.renderBefore(before)}${this.gaps.filter((g) => g.why !== 'before').map((g) => this.renderGap(g))}`;
  }

  private renderBefore(all: Wire.EnergyBillingGap[]) {
    const pages = Math.ceil(all.length / PER_PAGE);
    const page = Math.min(this.page, pages);
    const together = all.every((g, i) => !i || addDays(all[i - 1].to, 1) === g.from);
    return html`<div data-gaps-before>${alertBox('warn', html`<div>${all.length === 1 ? tr('תקופה אחת בלי חשבון. היא הסתיימה לפני שקבוצת המונים נוצרה, והמערכת לא תכין לה חשבון.') : tr('{n} תקופות בלי חשבון. הן הסתיימו לפני שקבוצת המונים נוצרה, והמערכת לא תכין להן חשבון.', { n: all.length })}</div>
      ${all.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((g) => html`<div class="row" style="margin-block-start:0.7em"><span class="grow" data-billing-gap=${g.from}>${daysText(g)}</span>${this.keys(g)}</div>`)}
      ${pages > 1 || (together && this.actions && this.settles) ? html`<div class="row" style="margin-block-start:0.7em">
        ${together && this.actions && this.settles ? html`<sw-button size="sm" variant="ghost" data-gap-all ?disabled=${this.busy} @click=${() => this.ask({ from: all[0].from, to: all[all.length - 1].to })}>${tr('אין צורך בחשבון לכולן')}</sw-button>` : nothing}
        <span class="grow"></span><sw-pager .page=${page} .pages=${pages} label=${tr('תקופות בלי חשבון')} @page-change=${(e: CustomEvent<{ page: number }>) => (this.page = e.detail.page)}></sw-pager></div>` : nothing}`)}</div>`;
  }

  private words(g: Wire.EnergyBillingGap): string {
    const words = { from: fmtDate(g.from), to: fmtDate(g.to) };
    if (g.cancelled) return tr('הימים {from} - {to} בלי חשבון. בוטל חשבון שכלל ימים מהם.', words);
    switch (g.why) {
      case 'part': return tr('הימים {from} - {to} בלי חשבון. הוכן חשבון רק לחלק מהתקופה, והמערכת לא תכין חשבון לשאר הימים.', words);
      case 'ahead': return tr('הימים {from} - {to} לא ייכנסו לחשבון אוטומטי, כי כבר הוכן חשבון לחלק מהתקופה. כשהתקופה תסתיים אפשר יהיה להכין להם טיוטה כאן.', words);
      case 'before': return tr('הימים {from} - {to} בלי חשבון. התקופה הסתיימה לפני שקבוצת המונים נוצרה, והמערכת לא תכין לה חשבון.', words);
      case 'deleted': return tr('הימים {from} - {to} בלי חשבון. הטיוטה שלהם נמחקה, והמערכת לא תכין טיוטה חדשה.', words);
      default: return tr('פער בחשבונות: הימים {from} - {to} נמצאים בין חשבונות שהונפקו ואינם כלולים באף חשבון.', words);
    }
  }

  private keys(g: Wire.EnergyBillingGap) {
    if (!this.actions) return nothing;
    const days = { from: g.from, to: g.to };
    return html`<sw-button size="sm" data-gap-draft ?disabled=${this.busy} @click=${() => void this.run(() => this.actions!.draft(days))}>${tr('הכנת טיוטה לימים האלה')}</sw-button>
      ${this.settles ? html`<sw-button size="sm" variant="ghost" data-gap-give-up ?disabled=${this.busy} @click=${() => this.ask(days)}>${tr('אין צורך בחשבון')}</sw-button>` : nothing}`;
  }

  private renderGap(g: Wire.EnergyBillingGap) {
    // of days that are not over nothing can be billed yet, and the server does not take a decision about them
    return alertBox('warn', html`<span data-billing-gap=${g.from} ?data-cancelled=${g.cancelled}>${this.words(g)}</span>
      ${this.actions && g.why !== 'ahead' ? html`<div class="row" style="margin-block-start:0.7em">${this.keys(g)}</div>` : nothing}`);
  }

  private renderDialog(error: unknown) {
    const empty = !this.reason.trim();
    const days = this.asked;
    return html`<elec-dialog heading=${tr('ימים בלי חשבון')} ?open=${days !== null} data-dialog="give-up" @close=${() => (this.asked = null)}>
      ${days
        ? html`<div>${tr('הימים')} ${daysText(days)} ${tr('יישארו בלי חשבון, והאזהרה תיסגר. אפשר להחזיר אותה בכל זמן.')}</div>
            <div class="fld"><label for="gr">${tr('למה אין צורך בחשבון')}</label>
              <textarea id="gr" data-reason maxlength="300" class=${empty && this.touched ? 'err' : ''} aria-required="true" placeholder=${tr('חובה')} .value=${this.reason}
                @input=${(e: Event) => { this.reason = (e.target as HTMLTextAreaElement).value; this.touched = true; }} @blur=${() => (this.touched = true)}></textarea>
              ${empty && this.touched ? html`<div class="msg" role="alert" data-reason-error>${tr('צריך לכתוב סיבה')}</div>` : nothing}</div>
            ${error}`
        : nothing}
      <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy || empty || !days} @click=${() => days && void this.run(() => this.actions!.giveUp(days, this.reason.trim()))}>${tr('סגירת האזהרה')}</sw-button>
      <sw-button slot="actions" ?disabled=${this.busy} @click=${() => (this.asked = null)}>${tr('חזרה')}</sw-button>
    </elec-dialog>`;
  }

  private renderSettled() {
    if (!this.givenUp.length) return nothing;
    return html`<div class="card" data-card="given-up"><div class="hd"><b class="h3">${tr('ימים בלי חשבון')}</b></div>
      <div class="list">${this.givenUp.map((g) => html`<div class="li" data-given-up=${g.from}><div class="grow"><div class="t1">${daysText(g)}</div>
          <div class="t2">${g.reason}</div><div class="t2">${g.by ? html`${g.by} · ` : nothing}${n(fmtDate(g.at))}</div></div>
        ${this.actions && this.settles ? html`<sw-button size="sm" variant="ghost" data-take-back ?disabled=${this.busy} @click=${() => void this.run(() => this.actions!.takeBack({ from: g.from, to: g.to }))}>${tr('החזרת האזהרה')}</sw-button>` : nothing}</div>`)}</div></div>`;
  }
}
declare global {
  interface HTMLElementTagNameMap {
    'bill-gaps': BillGaps;
  }
}

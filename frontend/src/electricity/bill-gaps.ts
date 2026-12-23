/**
 * BILL-DRAFT-CLEANUP-2800: the days of an account that are on no bill, for the electricity and the water account. Whoever keeps the bills
 * makes a draft of exactly these days, or writes why there will be no bill for them. `settled` is the quiet list of those decisions, each
 * with its reason and a way back.
 */
import { css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type * as Wire from '../api/generated/wire-consumption';
import { describeError } from '../api/client';
import '../components/sw-button';
import { ElecBase, alertBox, n } from './elec-ui';
import { fmtDate } from './format';
import { tr } from '../i18n/msg/electricity';

export type Days = { from: string; to: string };
export interface GapActions {
  /** makes the draft and goes to it */
  draft(days: Days): Promise<void>;
  giveUp(days: Days, reason: string): Promise<Wire.EnergyMissingDays>;
  takeBack(days: Days): Promise<Wire.EnergyMissingDays>;
}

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
    return this.settled ? html`${this.renderSettled()}${error}` : html`${this.gaps.map((g) => this.renderGap(g))}${this.asked ? nothing : error}${this.renderDialog(error)}`;
  }

  private renderGap(g: Wire.EnergyBillingGap) {
    const words = { from: fmtDate(g.from), to: fmtDate(g.to) };
    return alertBox('warn', html`<span data-billing-gap=${g.from} ?data-cancelled=${g.cancelled}>${g.cancelled
        ? tr('פער בחיובים: הימים {from} - {to} אינם כלולים באף חיוב, כי החיוב שלהם בוטל.', words)
        : tr('פער בחיובים: הימים {from} - {to} נמצאים בין חיובים שהונפקו ואינם כלולים באף חיוב.', words)}</span>
      ${this.actions
        ? html`<div class="row" style="margin-block-start:0.7em">
            <sw-button size="sm" data-gap-draft ?disabled=${this.busy} @click=${() => void this.run(() => this.actions!.draft({ from: g.from, to: g.to }))}>${tr('הכנת טיוטה לימים האלה')}</sw-button>
            ${this.settles ? html`<sw-button size="sm" variant="ghost" data-gap-give-up ?disabled=${this.busy} @click=${() => this.ask({ from: g.from, to: g.to })}>${tr('אין צורך בחיוב')}</sw-button>` : nothing}
          </div>`
        : nothing}`);
  }

  private renderDialog(error: unknown) {
    const empty = !this.reason.trim();
    const days = this.asked;
    return html`<elec-dialog heading=${tr('ימים בלי חיוב')} ?open=${days !== null} data-dialog="give-up" @close=${() => (this.asked = null)}>
      ${days
        ? html`<div>${tr('הימים')} ${daysText(days)} ${tr('יישארו בלי חיוב, והאזהרה תיסגר. אפשר להחזיר אותה בכל זמן.')}</div>
            <div class="fld"><label for="gr">${tr('למה אין צורך בחיוב')}</label>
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
    return html`<div class="card" data-card="given-up"><div class="hd"><b class="h3">${tr('ימים בלי חיוב')}</b></div>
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

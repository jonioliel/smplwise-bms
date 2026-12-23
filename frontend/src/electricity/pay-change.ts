import { LitElement, css, html, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { confirmDialog } from '../components/confirm-dialog';
import type { PayMove } from '../api/electricity-billing';
import { tr } from '../i18n/msg/electricity';

const names = (): Record<PayMove['field'], string> => ({ payee: tr('שם המוטב'), bank: tr('בנק'), branch: tr('סניף'), account: tr('מספר חשבון בנק'), link: tr('קישור לתשלום'), text: tr('הסבר חופשי') });
/** Read from left to right whatever stands around them. */
const LTR: readonly string[] = ['branch', 'account', 'link'];

/** PAY-DETAILS-CONFIRM-2800: what changes in the details the customers pay by, each as it is now and as it will be. */
@customElement('pay-change')
export class PayChange extends LitElement {
  @property({ attribute: false }) changes: readonly PayMove[] = [];
  /** The main administrator is told of the change. */
  @property({ type: Boolean }) told = false;
  /** BILL-PAPER-HOW-TO-PAY-2800: how to pay is printed on the bills, so the ones that went out keep what they say. */
  @property({ type: Boolean }) printed = false;

  static styles = css`
    :host { display: block; color: var(--sw-text); font-size: var(--sw-fs-md); line-height: 1.45; }
    ul { list-style: none; margin: 0; padding: 0; }
    li { display: grid; grid-template-columns: 1fr 1fr; gap: 0 var(--sw-s-4); padding-block: var(--sw-s-2); border-block-end: thin solid var(--sw-border); }
    li:first-child { padding-block-start: 0; }
    b { grid-column: 1 / -1; font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    div { min-inline-size: 0; overflow-wrap: anywhere; }
    small { display: block; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .will { font-weight: var(--sw-fw-semibold); }
    .none { font-weight: var(--sw-fw-regular, normal); color: var(--sw-text-2); }
    bdi { font-variant-numeric: tabular-nums; white-space: pre-line; }
    p { margin: var(--sw-s-3) 0 0; }
  `;

  private value(m: PayMove, v: string, none: string) {
    return v ? html`<bdi dir=${LTR.includes(m.field) ? 'ltr' : 'auto'}>${v}</bdi>` : html`<span class="none">${none}</span>`;
  }

  render() {
    const name = names();
    return html`<ul>${this.changes.map((m) => html`<li data-change=${m.field}><b>${name[m.field]}</b>
      <div><small>${tr('עכשיו')}</small> ${this.value(m, m.from, tr('לא רשום'))}</div>
      <div class="will"><small>${tr('אחרי השינוי')}</small> ${this.value(m, m.to, tr('יימחק'))}</div></li>`)}</ul>
      <p>${tr('מרגע האישור הלקוחות ישלמו לפי הפרטים החדשים.')}${this.printed ? html` ${tr('בחשבונות שכבר הופקו נשארים הפרטים שהודפסו בהם.')}` : nothing}${this.told ? html` ${tr('הודעה על השינוי תישלח למנהל הראשי.')}` : nothing}</p>`;
  }
}

/** The question itself. It opens on "cancel": a key that was pressed by mistake changes nothing. */
export const askPayChange = (changes: readonly PayMove[], told: boolean, printed: boolean): Promise<boolean> =>
  confirmDialog({ heading: tr('לשנות את פרטי התשלום?'), body: html`<pay-change .changes=${changes} ?told=${told} ?printed=${printed}></pay-change>`, confirmLabel: tr('אישור השינוי'), focusCancel: true });

declare global {
  interface HTMLElementTagNameMap {
    'pay-change': PayChange;
  }
}

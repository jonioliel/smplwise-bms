import { LitElement, css, html, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { confirmDialog } from '../components/confirm-dialog';
import type { PayMove } from '../api/electricity-billing';
import { tr } from '../i18n/msg/electricity';
import { afterPayChange, payNames, payQuestion } from './pay-change-words';

/** Read from left to right whatever stands around them. */
const LTR: readonly string[] = ['branch', 'account', 'link'];

/** PAY-DETAILS-CONFIRM-2800, BILL-NOTE-OK-2810: what changes in the details the customers pay by and in the fixed note of the bills, each as it is now and as it will be. */
@customElement('pay-change')
export class PayChange extends LitElement {
  @property({ attribute: false }) changes: readonly PayMove[] = [];
  /** What the change does (pay-change-words.ts `afterPayChange`). */
  @property({ attribute: false }) effects: readonly string[] = [];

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
    const name = payNames();
    return html`<ul>${this.changes.map((m) => html`<li data-change=${m.field}><b>${name[m.field]}</b>
      <div><small>${tr('עכשיו')}</small> ${this.value(m, m.from, tr('לא רשום'))}</div>
      <div class="will"><small>${tr('אחרי השינוי')}</small> ${this.value(m, m.to, tr('יימחק'))}</div></li>`)}</ul>
      ${this.effects.length ? html`<p>${this.effects.join(' ')}</p>` : nothing}`;
  }
}

/** The question itself. It opens on "cancel": a key that was pressed by mistake changes nothing. */
export const askPayChange = (changes: readonly PayMove[], how: Parameters<typeof afterPayChange>[0]): Promise<boolean> =>
  confirmDialog({ heading: payQuestion(changes), body: html`<pay-change .changes=${changes} .effects=${afterPayChange(how, changes)}></pay-change>`, confirmLabel: tr('אישור השינוי'), focusCancel: true });

declare global {
  interface HTMLElementTagNameMap {
    'pay-change': PayChange;
  }
}

import { LitElement, html, css } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { tr } from '../i18n/msg/customer-card';
import type { MonthUse } from './model';
import { monthLetter, monthText, whole } from './words';

/**
 * CUSTOMER-CARD-2780 `<customer-use-bars>`: consumption by month, one bar a month (one measure, one colour): the last month in full
 * colour, the earlier ones quiet. A month without a reading draws no bar and says so. Only the last month and the highest one carry their
 * number; every other value is in the tooltip, which the keyboard reaches too (one stop, the arrows go from month to month), and in the
 * bar's name for a screen reader. The bars follow the reading direction (the oldest at the start), like the consumption chart of the electricity bill.
 */
@customElement('customer-use-bars')
export class CustomerUseBars extends LitElement {
  @property({ attribute: false }) months: readonly MonthUse[] = [];
  @property() unit = '';
  /** The bar the keyboard is on, counted from the last month. */
  @state() private at = 0;

  static styles = css`
    :host { display: flex; min-block-size: 0; min-inline-size: 0; }
    .bars { flex: 1; min-inline-size: 0; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: var(--bars-gap, 0.25rem); }
    .m { position: relative; display: flex; flex-direction: column; align-items: center; gap: 0.25rem; min-inline-size: 0; border-radius: var(--sw-r-sm); outline-offset: 0; }
    .m:focus-visible { outline: 0.125rem solid var(--sw-focus); }
    .col { flex: 1; min-block-size: 0; inline-size: 100%; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; border-block-end: thin solid var(--sw-border-strong); }
    .bar { inline-size: 100%; max-inline-size: 1.5rem; block-size: var(--h); min-block-size: 0.125rem; border-radius: 0.25rem 0.25rem 0 0; background: color-mix(in srgb, var(--sw-accent) 34%, var(--sw-surface)); }
    .m.now .bar { background: var(--sw-accent); }
    .m.now .col { align-items: flex-end; }
    .m.now .bar { max-inline-size: none; }
    .val { font-size: 0.6875rem; font-weight: 600; color: var(--sw-text); font-variant-numeric: tabular-nums; white-space: nowrap; padding-block-end: 0.125rem; }
    .lbl { font-size: 0.6875rem; color: var(--sw-text-3); font-variant-numeric: tabular-nums; line-height: 1.2; }
    .m.now .lbl { color: var(--sw-text); font-weight: 600; }
    .gap { font-size: 0.6875rem; color: var(--sw-text-3); }
    .tip {
      position: absolute; inset-block-start: 0; inset-inline-start: 50%; z-index: 1; padding: 0.25rem 0.5rem; border-radius: var(--sw-r-sm); background: var(--sw-text); color: var(--sw-surface);
      font-size: 0.75rem; white-space: nowrap; pointer-events: none; visibility: hidden; transform: translateX(50%);
    }
    :host-context([dir='ltr']) .tip { transform: translateX(-50%); }
    .m:first-child .tip { inset-inline-start: 0; transform: none; }
    .m:last-child .tip, .m:nth-last-child(2) .tip { inset-inline: auto 0; transform: none; }
    .m:focus-visible .tip { visibility: visible; }
    @media (hover: hover) and (pointer: fine) { .m:hover .tip { visibility: visible; } }
  `;

  private async onKey(e: KeyboardEvent) {
    const last = this.months.length - 1;
    const later = getComputedStyle(this).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
    const to = e.key === 'Home' ? last : e.key === 'End' ? 0 : e.key === later ? this.at - 1 : e.key === 'ArrowLeft' || e.key === 'ArrowRight' ? this.at + 1 : -1;
    if (to < 0 || to > last) return;
    e.preventDefault();
    this.at = to;
    await this.updateComplete;
    this.renderRoot.querySelector<HTMLElement>('.m[tabindex="0"]')?.focus();
  }

  render() {
    const top = Math.max(1, ...this.months.map((m) => m.value ?? 0));
    const last = this.months.length - 1;
    const high = this.months.findIndex((m) => m.value === top);
    return html`<div class="bars" role="list" aria-label=${tr('צריכה לפי חודש')} @keydown=${(e: KeyboardEvent) => void this.onKey(e)}>${this.months.map((m, i) => {
      const said = m.value === null ? tr('{month}: אין קריאה', { month: monthText(m.month) }) : tr('{month}: {n} {unit}', { month: monthText(m.month), n: whole(m.value), unit: this.unit });
      return html`<div class="m ${i === last ? 'now' : ''}" role="listitem" tabindex=${last - i === Math.min(this.at, last) ? 0 : -1} aria-label=${said}>
        <div class="col" aria-hidden="true">
          ${m.value === null ? html`<span class="gap">·</span>` : html`${i === last || (i === high && last - i > 1) ? html`<span class="val">${whole(m.value)}</span>` : ''}<span class="bar" style="--h:${Math.round((m.value / top) * 82)}%"></span>`}
        </div>
        <span class="lbl" aria-hidden="true">${monthLetter(m.month)}</span><span class="tip" aria-hidden="true">${said}</span></div>`;
    })}</div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'customer-use-bars': CustomerUseBars;
  }
}

import { LitElement, css, html } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import '../components/sw-button';
import { tr } from '../i18n/msg/shift-area';

/** SHIFT-SCREENS-2820: a small number with one button on each side - how many workers a shift needs, how many hours of rest. Fires `value` with the next number. */
@customElement('need-stepper')
export class NeedStepper extends LitElement {
  @property({ type: Number }) value = 1;
  @property({ type: Number }) min = 1;
  @property({ type: Number }) max = 99;
  /** What is counted, for a screen reader. */
  @property() label = '';
  @property({ type: Boolean }) disabled = false;

  static styles = css`
    :host { display: inline-flex; align-items: center; gap: var(--sw-s-1); }
    output { min-inline-size: var(--need-w, 1.75rem); text-align: center; font-weight: var(--sw-fw-semibold); font-variant-numeric: tabular-nums; color: var(--sw-heading); }
    :host([disabled]) output { color: var(--sw-text-3); }
  `;

  private go(n: number) {
    this.dispatchEvent(new CustomEvent<number>('value', { detail: Math.min(this.max, Math.max(this.min, this.value + n)) }));
  }
  render() {
    return html`<sw-button iconOnly size="sm" icon="minus" label=${tr('פחות: {t}', { t: this.label })} ?disabled=${this.disabled || this.value <= this.min} @click=${() => this.go(-1)}></sw-button>
      <output aria-label=${this.label}>${this.value}</output>
      <sw-button iconOnly size="sm" icon="plus" label=${tr('יותר: {t}', { t: this.label })} ?disabled=${this.disabled || this.value >= this.max} @click=${() => this.go(1)}></sw-button>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'need-stepper': NeedStepper;
  }
}

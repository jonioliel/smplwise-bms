/** CR-023 electricity screens: the shared base element, state boxes and small templates. */
import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import '../components/sw-icon';
import '../components/sw-button';
import '../components/sw-sheet';
import type { IconName } from '../components/sw-icon';
import { seen } from '../components/seen';
import { SkinController } from '../design/skin';
import { BILL_STATE_LABEL, type BillState } from '../api/electricity-billing';
import { elecCss } from './styles';
import { toneOf } from './table-tones';
import { tr } from '../i18n/msg/electricity';

/** Base of every screen element of this half: the shared sheet, the skin mirrored on the host (data-skin). */
export class ElecBase extends LitElement {
  protected skin = new SkinController(this);
  static styles = [elecCss];
  private mq = window.matchMedia('(max-width: 767px)');
  private onMq = () => this.requestUpdate();
  /** a phone-width viewport: lists instead of wide tables */
  protected get phone(): boolean {
    return this.mq.matches;
  }
  connectedCallback() {
    super.connectedCallback();
    this.mq.addEventListener('change', this.onMq);
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    this.mq.removeEventListener('change', this.onMq);
  }
}

export type LoadState = 'loading' | 'ready' | 'error' | 'forbidden' | 'empty';

const BILL_CLASS: Record<BillState, string> = { draft: 'c-mut', issued: 'c-acc', sent: 'c-warn', paid: 'c-ok', void: 'c-err' };
export const billChip = (s: BillState): TemplateResult => html`<span class="chip ${BILL_CLASS[s]}" data-bill-state=${s}>${BILL_STATE_LABEL[s]}</span>`;
/** CR-CMP2-TABLES-CONSUMPTION-2450: the same chip in a `sw-table` cell (the shared status tones). */
export const billCellChip = (s: BillState): TemplateResult => html`<span class="chip" data-tone=${toneOf(BILL_CLASS[s])} data-bill-state=${s}>${BILL_STATE_LABEL[s]}</span>`;

/** The empty / error / forbidden panel of a screen. */
export function stateBox(kind: 'empty' | 'error' | 'forbidden', icon: IconName, title: string, action?: { label: string; run: () => void; primary?: boolean }): TemplateResult {
  return html`<div class="card" data-elec-state=${kind}>
    <div class="empty ${kind === 'error' ? 'err' : ''}" role=${kind === 'error' ? 'alert' : 'status'}>
      <div class="ic"><sw-icon .name=${icon} size="28"></sw-icon></div>
      <h3>${title}</h3>
      ${action ? html`<sw-button variant=${action.primary ? 'primary' : 'secondary'} @click=${action.run}>${action.label}</sw-button>` : nothing}
    </div>
  </div>`;
}

/** Loading skeleton rows. */
export function skeleton(rows = 6): TemplateResult {
  return html`<div class="card" data-elec-state="loading" aria-busy="true" aria-label=${tr('טוען')}>
    ${Array.from({ length: rows }, () => html`<div class="row" style="padding:10px 0"><div class="skl" style="inline-size:30%"></div><span class="sp"></span><div class="skl" style="inline-size:14%"></div><div class="skl" style="inline-size:10%"></div></div>`)}
  </div>`;
}

export const alertBox = (kind: 'err' | 'warn' | 'ok' | 'info', body: TemplateResult | string, mark = kind === 'ok' ? '✓' : kind === 'info' ? 'i' : '!'): TemplateResult =>
  html`<div class="alert ${kind}" role=${kind === 'err' ? 'alert' : 'status'}><span class="x" aria-hidden="true">${mark}</span><div>${body}</div></div>`;

/** FORM-ERROR-SEEN-2820: why it was not saved, at the end of a form: brought into view, because the form scrolls under its buttons. */
export const refused = (text: string): TemplateResult => html`<div class="alert err" role="alert" ${seen(text)}><span class="x" aria-hidden="true">!</span><div>${text}</div></div>`;

let flashText = '';
/** A one-shot message for the next screen (the account page shows "the draft was not created: ..." after the wizard saved). */
export const setFlash = (t: string): void => {
  flashText = t;
};
export const takeFlash = (): string => {
  const t = flashText;
  flashText = '';
  return t;
};

/** `<span class="num">x</span>`: an LTR numeral inside RTL text. */
export const n = (s: string | number): TemplateResult => html`<span class="num">${s}</span>`;

/** Reads `FormData`-free form values from inputs by `name` inside a root. */
export function val(root: ParentNode | null | undefined, name: string): string {
  const el = root?.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(`[name="${name}"]`);
  return el ? el.value : '';
}

/** A modal dialog: the system sheet (`sw-sheet`, the Bubble foundation's one pop-up: a centred dialog on a desktop, a bottom sheet on a phone). The
 * default slot is the body, `slot="actions"` the footer buttons. Closes on Escape or a click on the backdrop unless `locked`.
 * PHONE-SHEET-2480: `solid` - a form, so it is opaque in every skin (the owner's one opaque dialog, Q-DES-8A / Q-DES-23 b): the page's figures
 * and, on a phone, the bottom bar under the action row no longer read through it. */
@customElement('elec-dialog')
export class ElecDialog extends LitElement {
  @property({ type: Boolean, reflect: true }) open = false;
  @property() heading = '';
  @property({ type: Boolean, reflect: true }) wide = false;
  @property({ type: Boolean }) locked = false;
  /** Two short buttons stay beside each other on a phone too (a dialog that has much to say needs the height). */
  @property({ type: Boolean, reflect: true }) row = false;
  /** With `row`: its parts stand closer on a tablet and a phone, and it may be taller, so the longest list it can hold does not scroll (ISSUE-DIALOG-EN-2850). */
  @property({ type: Boolean, reflect: true }) tight = false;

  static styles = css`
    :host {
      display: contents;
    }
    .act {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .body {
      display: flex;
      flex-direction: column;
      gap: 14px;
      min-inline-size: 0;
    }
    @media (max-width: 1100px) {
      :host([row]) .body {
        gap: 10px;
      }
      :host([row][tight]) .body {
        gap: var(--sw-s-1h);
      }
    }
    @media (max-width: 767px) {
      .act {
        flex-direction: column;
      }
      :host([row]) .act {
        flex-direction: row;
      }
    }
  `;
  render() {
    return html`<sw-sheet solid ?tall=${this.tight} ?open=${this.open} .heading=${this.heading} ?narrow=${!this.wide} ?wide=${this.wide} ?locked=${this.locked} @close=${() => (this.open = false)}>
      <div class="body"><slot></slot></div>
      <div class="act" slot="footer"><slot name="actions"></slot></div>
    </sw-sheet>`;
  }
}
declare global {
  interface HTMLElementTagNameMap {
    'elec-dialog': ElecDialog;
  }
}

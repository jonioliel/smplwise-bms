import { LitElement, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-button';
import '../components/sw-dialog';
import '../components/sw-field';
import { ApiError, describeError } from '../api/client';
import { SkinController } from '../design/skin';
import { bubbleChrome } from '../styles/bubble-chrome';
import { tr } from '../i18n/msg/electricity';
import { elecCss } from './styles';
import { LIMIT_MOST, limitOf, transformerLimit, type LimitMedium } from './meter-limit';

/**
 * METER-LIMIT-FIELD-2800: the most one meter can measure, electricity and water. A reading above it waits for the next one. A meter behind a transformer
 * is offered what the transformer can carry. `saved` when it was stored, `close` when it was left.
 */
@customElement('elec-limit-dialog')
export class ElecLimitDialog extends LitElement {
  readonly bubbleSkin = new SkinController(this);
  @property() medium: LimitMedium = 'electricity';
  @property({ type: Number }) value = 0;
  /** The transformer ratio of the meter (1 = none). */
  @property({ type: Number }) ratio = 1;
  /** Stores the number. `again`: somebody changed another thing of the meter meanwhile, so it is read before. */
  @property({ attribute: false }) save: (value: number, again: boolean) => Promise<unknown> = () => Promise.resolve();
  @state() private typed = '';
  @state() private busy = false;
  @state() private error = '';

  static styles = [elecCss, bubbleChrome];

  connectedCallback() {
    super.connectedCallback();
    this.typed = String(this.value);
  }

  private async store(): Promise<void> {
    const n = limitOf(this.typed, this.medium);
    if (n === null || this.busy) return;
    this.busy = true;
    this.error = '';
    try {
      await this.save(n, false).catch((err: unknown) => {
        if (!(err instanceof ApiError && err.code === 'revision_conflict')) throw err;
        return this.save(n, true);
      });
      this.dispatchEvent(new CustomEvent('saved'));
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  render() {
    const water = this.medium === 'water';
    const n = limitOf(this.typed, this.medium);
    const bad = !!this.typed.trim() && n === null;
    const offer = water ? null : transformerLimit(this.ratio);
    return html`<sw-dialog open heading=${water ? tr('מגבלת ספיקה') : tr('מגבלת הספק')} data-limit-dialog @close=${() => this.dispatchEvent(new CustomEvent('close'))}>
      <sw-field class="fld" label=${water ? tr('הספיקה הגבוהה ביותר של המונה') : tr('ההספק הגבוה ביותר של המונה')} unit=${water ? tr('ליטר לשעה') : tr('קילוואט')} hint=${tr('קריאה מעל המגבלה מחכה לקריאה הבאה.')}>
        <input data-limit-value inputmode="decimal" autocomplete="off" class=${bad ? 'err' : ''} aria-invalid=${bad ? 'true' : 'false'} .value=${this.typed}
          @input=${(e: Event) => (this.typed = (e.target as HTMLInputElement).value)} @keydown=${(e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); void this.store(); } }} /></sw-field>
      ${bad ? html`<div class="fld"><div class="msg" role="alert" data-limit-bad>${tr('מספר גדול מ־0, עד {n}', { n: LIMIT_MOST[this.medium].toLocaleString('en-US') })}</div></div>` : nothing}
      ${offer && n !== offer.kw
        ? html`<div class="row"><span class="mut">${tr('שנאי של {a} אמפר: עד {n} קילוואט', { a: offer.amps.toLocaleString('en-US'), n: offer.kw.toLocaleString('en-US') })}</span>
            <sw-button size="sm" data-limit-offer @click=${() => (this.typed = String(offer.kw))}>${tr('שימוש בערך')}</sw-button></div>`
        : nothing}
      ${this.error ? html`<div class="alert err" role="alert" data-limit-error>${this.error}</div>` : nothing}
      <sw-button slot="footer" variant="primary" data-limit-save ?disabled=${this.busy || n === null || n === this.value} @click=${() => void this.store()}>${tr('שמירה')}</sw-button>
      <sw-button slot="footer" @click=${() => this.dispatchEvent(new CustomEvent('close'))}>${tr('ביטול')}</sw-button>
    </sw-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'elec-limit-dialog': ElecLimitDialog;
  }
}

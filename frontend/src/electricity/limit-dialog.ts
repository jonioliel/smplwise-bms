import { LitElement, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-button';
import '../components/sw-dialog';
import '../components/sw-field';
import { describeError } from '../api/client';
import { SkinController } from '../design/skin';
import { bubbleChrome } from '../styles/bubble-chrome';
import { tr } from '../i18n/msg/electricity';
import { elecCss } from './styles';
import { farFrom, LIMIT_MOST, limitOf, transformerLimit, type LimitMedium } from './meter-limit';

const text = (n: number): string => n.toLocaleString('en-US', { maximumFractionDigits: 6 });

/**
 * METER-LIMIT-FIELD-2800: the most one meter can measure, electricity and water. A reading above it waits for the next one. A meter behind a transformer
 * is offered what the transformer can carry. A number ten times larger or smaller than the one that is stored is asked about before it is stored.
 * `saved` when it was stored, `close` when it was left.
 */
@customElement('elec-limit-dialog')
export class ElecLimitDialog extends LitElement {
  readonly bubbleSkin = new SkinController(this);
  @property() medium: LimitMedium = 'electricity';
  @property({ type: Number }) value = 0;
  /** The transformer ratio of the meter (1 = none). */
  @property({ type: Number }) ratio = 1;
  /** Stores the number (meter-limit.storeLimit). A number that comes back is the limit that somebody else stored meanwhile, and nothing was stored. */
  @property({ attribute: false }) save: (value: number) => Promise<number | null | void> = () => Promise.resolve();
  @state() private typed = '';
  /** The far number that was asked about; the next press stores it. */
  @state() private asked: number | null = null;
  @state() private changed: number | null = null;
  @state() private busy = false;
  @state() private error = '';

  static styles = [elecCss, bubbleChrome];

  connectedCallback() {
    super.connectedCallback();
    this.typed = String(this.value);
  }

  private async store(): Promise<void> {
    const n = limitOf(this.typed, this.medium);
    if (n === null || n === this.value || this.busy) return;
    if (farFrom(this.value, n) && this.asked !== n) {
      this.asked = n;
      return;
    }
    this.busy = true;
    this.error = '';
    this.changed = null;
    try {
      const other = await this.save(n);
      if (typeof other === 'number' && other !== n) {
        this.value = this.changed = other;
        this.asked = null;
      } else this.dispatchEvent(new CustomEvent('saved'));
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private type(typed: string): void {
    this.typed = typed;
    this.asked = null;
  }

  render() {
    const water = this.medium === 'water';
    const unit = water ? tr('ליטר לשעה') : tr('קילוואט');
    const n = limitOf(this.typed, this.medium);
    const far = farFrom(this.value, n);
    const asks = !!far && this.asked === n;
    const bad = !!this.typed.trim() && n === null;
    const offer = water ? null : transformerLimit(this.ratio);
    return html`<sw-dialog open heading=${water ? tr('מגבלת ספיקה') : tr('מגבלת הספק')} data-limit-dialog @close=${() => this.dispatchEvent(new CustomEvent('close'))}>
      <sw-field class="fld" label=${water ? tr('הספיקה הגבוהה ביותר של המונה') : tr('ההספק הגבוה ביותר של המונה')} unit=${unit} hint=${`${tr('קריאה מעל המגבלה מחכה לקריאה הבאה.')} ${tr('שינוי חל מהקריאה הבאה, וימים וחשבונות שעברו לא משתנים.')}`}>
        <input data-limit-value inputmode="decimal" autocomplete="off" class=${bad ? 'err' : ''} aria-invalid=${bad ? 'true' : 'false'} .value=${this.typed}
          @input=${(e: Event) => this.type((e.target as HTMLInputElement).value)} @keydown=${(e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); if (!e.repeat) void this.store(); } }} /></sw-field>
      ${bad ? html`<div class="fld"><div class="msg" role="alert" data-limit-bad>${tr('מספר גדול מ־0, עד {n}', { n: LIMIT_MOST[this.medium].toLocaleString('en-US') })}</div></div>` : nothing}
      ${offer && n !== offer.kw
        ? html`<div class="row"><span class="mut">${tr('שנאי של {a} אמפר: עד {n} קילוואט', { a: offer.amps.toLocaleString('en-US'), n: offer.kw.toLocaleString('en-US') })}</span>
            <sw-button size="sm" data-limit-offer @click=${() => this.type(String(offer.kw))}>${tr('שימוש בערך')}</sw-button></div>`
        : nothing}
      ${far
        ? html`<div class="alert warn" role=${asks ? 'alert' : 'status'} data-limit-far><div>${far.more ? tr('גדול פי {x} מהמגבלה עכשיו, {n} {unit}.', { x: text(far.times), n: text(this.value), unit }) : tr('קטן פי {x} מהמגבלה עכשיו, {n} {unit}.', { x: text(far.times), n: text(this.value), unit })}
            ${asks ? html`<b data-limit-ask>${tr('לשמור {n} {unit}?', { n: text(n!), unit })}</b>` : nothing}</div></div>`
        : nothing}
      ${this.changed !== null ? html`<div class="alert warn" role="alert" data-limit-changed>${tr('המגבלה השתנתה בינתיים ל־{n} {unit}. שמירה תחליף אותה.', { n: text(this.changed), unit })}</div>` : nothing}
      ${this.error ? html`<div class="alert err" role="alert" data-limit-error>${this.error}</div>` : nothing}
      <sw-button slot="footer" variant="primary" data-limit-save ?disabled=${this.busy || n === null || n === this.value} @click=${() => void this.store()}>${asks ? tr('כן, לשמור') : tr('שמירה')}</sw-button>
      <sw-button slot="footer" @click=${() => this.dispatchEvent(new CustomEvent('close'))}>${tr('ביטול')}</sw-button>
    </sw-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'elec-limit-dialog': ElecLimitDialog;
  }
}

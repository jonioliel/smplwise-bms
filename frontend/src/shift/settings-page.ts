import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import { sh } from '../i18n/shift-handover';
import './settings-form';
import './delivery-card';
import './area-settings';
import type { ShiftDeliveryCard } from './delivery-card';

/**
 * SHIFT-AUTO-2670: the two cards of the summary - the part itself (shift/settings-form.ts) and the summary that sends
 * itself (shift/delivery-card.ts). Side by side from 1200 px; below that one at a time with a two-key control, like the shift screen
 * itself, so the page does not scroll on a tablet or a phone.
 * SHIFT-SCREENS-2820: before them the settings of the teams (shift/area-settings.ts), whose last card opens the summary. They stay in the
 * page while the summary is open, so what was changed there and not saved is still there on the way back.
 */
@customElement('shift-settings-page')
export class ShiftSettingsPage extends LitElement {
  /** The reader may configure the teams. */
  @property({ type: Boolean }) area = false;
  /** The summary and the handover are open. */
  @property({ type: Boolean }) summary = true;
  @state() private pane: 'general' | 'auto' = 'general';
  @query('shift-delivery-card') private card!: ShiftDeliveryCard | null;

  static styles = css`
    :host { display: block; }
    [hidden] { display: none !important; }
    .panes { display: none; margin-block-end: var(--sw-s-3); max-inline-size: 48rem; }
    .cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-4); align-items: start; }
    @media (max-width: 74.9375em) {
      .panes { display: block; }
      .cards { grid-template-columns: minmax(0, 1fr); }
      .cards[data-pane='general'] shift-delivery-card, .cards[data-pane='auto'] shift-settings-form { display: none; }
    }
  `;

  render() {
    return html`${this.area ? html`<shift-area-settings ?hidden=${this.summary}></shift-area-settings>` : nothing}
      <div class="panes" ?hidden=${!this.summary}>
        <sw-segmented block label=${sh('panesLabel')} value=${this.pane} data-shift-settings-panes
          .options=${[{ value: 'general', label: sh('paneGeneral'), attrs: { 'data-pane': 'general' } }, { value: 'auto', label: sh('paneAuto'), attrs: { 'data-pane': 'auto' } }]}
          @change=${(e: CustomEvent<SegmentedChange>) => { this.pane = e.detail.value as 'general' | 'auto'; }}></sw-segmented>
      </div>
      <div class="cards" ?hidden=${!this.summary} data-pane=${this.pane} @shift-settings-saved=${() => void this.card?.load()}>
        <shift-settings-form data-shift-settings-page></shift-settings-form>
        <shift-delivery-card></shift-delivery-card>
      </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'shift-settings-page': ShiftSettingsPage;
  }
}

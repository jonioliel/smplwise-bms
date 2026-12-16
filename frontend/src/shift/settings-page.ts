import { LitElement, html, css } from 'lit';
import { customElement, query, state } from 'lit/decorators.js';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import { sh } from '../i18n/shift-handover';
import './settings-form';
import './delivery-card';
import type { ShiftDeliveryCard } from './delivery-card';

/**
 * SHIFT-AUTO-2670: the two cards of הגדרות › אבטחה › סיכום ומסירת משמרת - the part itself (shift/settings-form.ts) and the summary that sends
 * itself (shift/delivery-card.ts). Side by side from 1200 px; below that one at a time with a two-key control, like the shift screen
 * itself, so the page does not scroll on a tablet or a phone.
 */
@customElement('shift-settings-page')
export class ShiftSettingsPage extends LitElement {
  @state() private pane: 'general' | 'auto' = 'general';
  @query('shift-delivery-card') private card!: ShiftDeliveryCard | null;

  static styles = css`
    :host { display: block; }
    .panes { display: none; margin-block-end: var(--sw-s-3); max-inline-size: 48rem; }
    .cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-4); align-items: start; }
    @media (max-width: 74.9375em) {
      .panes { display: block; }
      .cards { grid-template-columns: minmax(0, 1fr); }
      .cards[data-pane='general'] shift-delivery-card, .cards[data-pane='auto'] shift-settings-form { display: none; }
    }
  `;

  render() {
    return html`<div class="panes">
        <sw-segmented block label=${sh('panesLabel')} value=${this.pane} data-shift-settings-panes
          .options=${[{ value: 'general', label: sh('paneGeneral'), attrs: { 'data-pane': 'general' } }, { value: 'auto', label: sh('paneAuto'), attrs: { 'data-pane': 'auto' } }]}
          @change=${(e: CustomEvent<SegmentedChange>) => { this.pane = e.detail.value as 'general' | 'auto'; }}></sw-segmented>
      </div>
      <div class="cards" data-pane=${this.pane} @shift-settings-saved=${() => void this.card?.load()}>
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

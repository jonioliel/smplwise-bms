import { LitElement, html, css } from 'lit';
import { customElement, query, state } from 'lit/decorators.js';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import { sh } from '../i18n/shift-handover';
import './settings-form';
import './delivery-card';
import './area-settings';
import { shiftAccess } from './area-store';
import { tr } from '../i18n/msg/shift-area';
import type { ShiftDeliveryCard } from './delivery-card';

/**
 * SHIFT-AUTO-2670: the two cards of הגדרות › אבטחה › משמרת - the part itself (shift/settings-form.ts) and the summary that sends
 * itself (shift/delivery-card.ts). Side by side from 1200 px; below that one at a time with a two-key control, like the shift screen
 * itself, so the page does not scroll on a tablet or a phone.
 */
@customElement('shift-settings-page')
export class ShiftSettingsPage extends LitElement {
  @state() private pane: 'general' | 'auto' | 'area' = 'general';
  connectedCallback() {
    super.connectedCallback();
    if (new URLSearchParams(window.location.hash.split('?')[1]).get('pane') === 'area') this.pane = 'area';
  }
  @query('shift-delivery-card') private card!: ShiftDeliveryCard | null;

  static styles = css`
    :host { display: block; }
    .panes { display: none; margin-block-end: var(--sw-s-3); max-inline-size: 48rem; }
    .panes-wide { margin-block-end: var(--sw-s-3); }
    .cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-4); align-items: start; }
    .cards[hidden] { display: none; }
    @media (max-width: 74.9375em) {
      .panes { display: block; }
      .panes-wide { display: none; }
      .cards { grid-template-columns: minmax(0, 1fr); }
      .cards[data-pane='general'] shift-delivery-card, .cards[data-pane='auto'] shift-settings-form { display: none; }
    }
  `;

  render() {
    const area = !!shiftAccess()?.can_configure; // SHIFT-SCREENS-2820: the teams' own settings are one more pane, beside the two cards on a wide screen too
    return html`${area ? html`<div class="panes-wide">
        <sw-segmented label=${sh('panesLabel')} value=${this.pane === 'area' ? 'area' : 'summary'} data-shift-settings-area
          .options=${[{ value: 'summary', label: tr('סיכום ומסירה') }, { value: 'area', label: tr('צוותים, אירועים והתראות') }]}
          @change=${(e: CustomEvent<SegmentedChange>) => { this.pane = e.detail.value === 'area' ? 'area' : 'general'; }}></sw-segmented></div>` : ''}
      <div class="panes">
        <sw-segmented block label=${sh('panesLabel')} value=${this.pane} data-shift-settings-panes
          .options=${[{ value: 'general', label: sh('paneGeneral'), attrs: { 'data-pane': 'general' } }, { value: 'auto', label: sh('paneAuto'), attrs: { 'data-pane': 'auto' } },
            ...(area ? [{ value: 'area', label: tr('צוותים'), attrs: { 'data-pane': 'area' } }] : [])]}
          @change=${(e: CustomEvent<SegmentedChange>) => { this.pane = e.detail.value as 'general' | 'auto' | 'area'; }}></sw-segmented>
      </div>
      ${this.pane === 'area' && area ? html`<shift-area-settings></shift-area-settings>` : ''}
      <div class="cards" ?hidden=${this.pane === 'area' && area} data-pane=${this.pane} @shift-settings-saved=${() => void this.card?.load()}>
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

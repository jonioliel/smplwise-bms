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
 * SHIFT-AUTO-2670: the two cards of הגדרות › משמרת - the part itself (shift/settings-form.ts) and the summary that sends
 * itself (shift/delivery-card.ts). Side by side from 1200 px; below that one at a time with a two-key control, like the shift screen
 * itself, so the page does not scroll on a tablet or a phone.
 */
const asked = () => (new URLSearchParams(window.location.hash.split('?')[1]).get('pane') === 'summary' ? 'general' as const : '' as const);

@customElement('shift-settings-page')
export class ShiftSettingsPage extends LitElement {
  /** What was chosen here, or by the address (`?pane=summary`); until then the area's own settings come first. */
  @state() private picked: 'general' | 'auto' | 'area' | '' = asked();
  /** The address changed while the page is open: the row of the page leads to its first pane, `?pane=summary` to the summary. */
  private readonly follow = () => { this.picked = asked(); };
  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('hashchange', this.follow);
  }
  disconnectedCallback() {
    window.removeEventListener('hashchange', this.follow);
    super.disconnectedCallback();
  }
  @query('shift-delivery-card') private card!: ShiftDeliveryCard | null;

  static styles = css`
    :host { display: block; }
    .panes { display: none; margin-block-end: var(--sw-s-3); max-inline-size: 48rem; }
    .area { margin-block-end: var(--sw-s-3); }
    .cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-4); align-items: start; }
    .cards[hidden] { display: none; }
    @media (max-width: 74.9375em) {
      .panes { display: block; }
      .cards { grid-template-columns: minmax(0, 1fr); }
      .cards[data-pane='general'] shift-delivery-card, .cards[data-pane='auto'] shift-settings-form { display: none; }
    }
  `;

  render() {
    const area = !!shiftAccess()?.can_configure; // SHIFT-SCREENS-2820: the teams' own settings are a part of their own, the first one; the two cards are the other
    const pane = this.picked || (area ? 'area' : 'general');
    return html`${area ? html`<div class="area">
        <sw-segmented label=${sh('panesLabel')} value=${pane === 'area' ? 'area' : 'summary'} data-shift-settings-area
          .options=${[{ value: 'area', label: tr('צוותים, אירועים והתראות') }, { value: 'summary', label: tr('סיכום ומסירה') }]}
          @change=${(e: CustomEvent<SegmentedChange>) => { this.picked = e.detail.value === 'area' ? 'area' : 'general'; }}></sw-segmented></div>` : ''}
      ${pane === 'area' && area ? '' : html`<div class="panes">
        <sw-segmented block label=${sh('panesLabel')} value=${pane} data-shift-settings-panes
          .options=${[{ value: 'general', label: sh('paneGeneral'), attrs: { 'data-pane': 'general' } }, { value: 'auto', label: sh('paneAuto'), attrs: { 'data-pane': 'auto' } }]}
          @change=${(e: CustomEvent<SegmentedChange>) => { this.picked = e.detail.value as 'general' | 'auto'; }}></sw-segmented>
      </div>`}
      ${pane === 'area' && area ? html`<shift-area-settings></shift-area-settings>` : ''}
      <div class="cards" ?hidden=${pane === 'area' && area} data-pane=${pane} @shift-settings-saved=${() => void this.card?.load()}>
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

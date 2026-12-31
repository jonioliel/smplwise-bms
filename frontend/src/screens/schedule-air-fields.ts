import { LitElement, html, css, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import { climateWord } from '../api/devices';
import type { ClimateWish, TargetNow } from '../api/schedule-targets';
import { choicesOf, takesTemperature, typedTemperature, wishNotes, withMode } from './schedule-target-climate';
import { tr } from '../i18n/msg/schedule-targets';
import '../components/sw-field';

/**
 * SCHEDULE-AREA-CLIMATE: the air conditioners of an hour that turns a place on: the mode, the temperature and the fan speed. Controlled: it fires `wish-change` ({ value }).
 *
 *   required   nothing else in the place can be turned on, so a mode has to be chosen
 */
@customElement('schedule-air-fields')
export class ScheduleAirFields extends LitElement {
  @property({ attribute: false }) value: ClimateWish | null = null;
  @property({ attribute: false }) now: TargetNow | null = null;
  @property({ type: Boolean }) required = false;
  @property({ type: Boolean }) readonly = false;

  static styles = css`
    :host {
      display: block;
    }
    /* the look of the fields above them in the hour's panel (schedule-slot-panel) */
    .row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(150px, 100%), 1fr));
      gap: var(--sw-s-3);
      align-items: end;
      max-inline-size: 720px;
    }
    sw-field::part(label) {
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
    }
    select,
    input {
      min-block-size: var(--sw-touch);
    }
    @media (max-width: 1100px), (pointer: coarse) {
      select,
      input {
        min-block-size: var(--sw-touch-desktop);
      }
    }
    .note {
      margin-block-start: var(--sw-s-2);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      line-height: 1.45;
    }
  `;

  private set(value: ClimateWish | null) {
    this.dispatchEvent(new CustomEvent('wish-change', { detail: { value }, bubbles: true, composed: true }));
  }

  private select(id: string, label: string, chosen: string, none: string, list: { value: string; label: string }[], pick: (v: string) => void) {
    return html`<sw-field label=${label}>
      <select data-air=${id} ?disabled=${this.readonly} @change=${(e: Event) => pick((e.target as HTMLSelectElement).value)}>
        <option value="" .selected=${live(!chosen)}>${none}</option>
        ${list.map((x) => html`<option value=${x.value} .selected=${live(x.value === chosen)}>${x.label}</option>`)}
      </select></sw-field>`;
  }

  render() {
    const c = this.value, o = this.now?.climate ?? null, all = o?.count ?? 0;
    const fans = choicesOf(o?.fan_modes ?? [], all, c?.fan_mode ?? null, (v) => climateWord('fan', v));
    return html`<div class="row">
        ${this.select('mode', tr('מצב המזגנים'), c?.hvac_mode ?? '', this.required ? tr('בוחרים מצב') : tr('ללא שינוי'), choicesOf(o?.modes ?? [], all, c?.hvac_mode ?? null, (v) => climateWord('hvac', v)), (v) => this.set(withMode(c, v)))}
        ${c && takesTemperature(c.hvac_mode) && (!o || o.temperature_count || c.temperature !== null)
          ? html`<sw-field label=${tr('טמפרטורה')} unit="°"><input data-air="temperature" type="number" inputmode="decimal" min=${o?.min_temp ?? 5} max=${o?.max_temp ?? 35} step=${o?.step ?? 1}
              placeholder=${tr('ללא שינוי')} ?disabled=${this.readonly} .value=${live(c.temperature === null ? '' : String(c.temperature))} @change=${(e: Event) => {
                const temperature = typedTemperature((e.target as HTMLInputElement).value, o);
                this.set({ ...c, temperature });
                this.requestUpdate(); // a value outside the range goes back to its edge also when the edge was there before
              }} /></sw-field>`
          : nothing}
        ${c && fans.length ? this.select('fan', tr('מהירות מאוורר'), c.fan_mode ?? '', tr('ללא שינוי'), fans, (v) => this.set({ ...c, fan_mode: v || null })) : nothing}
      </div>
      <div role="status">${wishNotes(this.now, c).map((x) => html`<div class="note" data-air-note>${x}</div>`)}</div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'schedule-air-fields': ScheduleAirFields;
  }
}

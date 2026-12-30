import { LitElement, html, css, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import { climateWord } from '../api/devices';
import type { ClimateWish, TargetNow } from '../api/schedule-targets';
import { choicesOf, takesTemperature, typedTemperature, wishNotes, withMode } from './schedule-target-climate';
import { tr } from '../i18n/msg/schedule-targets';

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
      gap: 12px;
      align-items: end;
      max-inline-size: 720px;
    }
    .f {
      display: flex;
      flex-direction: column;
      gap: 5px;
      min-inline-size: 0;
    }
    label,
    .note {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    label {
      font-weight: var(--sw-fw-semibold);
    }
    .num {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    select,
    input {
      inline-size: 100%;
      min-inline-size: 0;
      box-sizing: border-box;
      min-block-size: 36px;
      padding: 4px 10px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-sm);
    }
    input {
      direction: ltr;
      text-align: start;
      font-variant-numeric: tabular-nums;
    }
    select:focus,
    input:focus {
      outline: none;
      border-color: var(--sw-accent);
      box-shadow: 0 0 0 3px var(--sw-accent-soft);
    }
    select[disabled],
    input[disabled] {
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
    }
    @media (max-width: 1100px), (pointer: coarse) {
      select,
      input {
        min-block-size: 44px;
      }
    }
    .note {
      margin-block-start: 8px;
      line-height: 1.45;
    }
  `;

  private set(value: ClimateWish | null) {
    this.dispatchEvent(new CustomEvent('wish-change', { detail: { value }, bubbles: true, composed: true }));
  }

  private select(id: string, label: string, chosen: string, none: string, list: { value: string; label: string }[], pick: (v: string) => void) {
    return html`<div class="f"><label for=${id}>${label}</label>
      <select id=${id} data-air=${id} ?disabled=${this.readonly} @change=${(e: Event) => pick((e.target as HTMLSelectElement).value)}>
        <option value="" ?selected=${!chosen}>${none}</option>
        ${list.map((x) => html`<option value=${x.value} ?selected=${x.value === chosen}>${x.label}</option>`)}
      </select></div>`;
  }

  render() {
    const c = this.value, o = this.now?.climate ?? null, all = o?.count ?? 0;
    const fans = choicesOf(o?.fan_modes ?? [], all, c?.fan_mode ?? null, (v) => climateWord('fan', v));
    return html`<div class="row">
        ${this.select('mode', tr('מצב המזגנים'), c?.hvac_mode ?? '', this.required ? tr('בוחרים מצב') : tr('ללא שינוי'), choicesOf(o?.modes ?? [], all, c?.hvac_mode ?? null, (v) => climateWord('hvac', v)), (v) => this.set(withMode(c, v)))}
        ${c && takesTemperature(c.hvac_mode) && (!o || o.temperature_count || c.temperature !== null)
          ? html`<div class="f"><label for="temperature">${tr('טמפרטורה')}</label><div class="num"><input id="temperature" data-air="temperature" type="number" inputmode="decimal" min=${o?.min_temp ?? 5} max=${o?.max_temp ?? 35} step=${o?.step ?? 1}
              placeholder=${tr('ללא שינוי')} ?disabled=${this.readonly} .value=${live(c.temperature === null ? '' : String(c.temperature))} @change=${(e: Event) => {
                const temperature = typedTemperature((e.target as HTMLInputElement).value, o);
                this.set({ ...c, temperature });
                this.requestUpdate(); // a value outside the range goes back to its edge also when the edge was there before
              }} /><span aria-hidden="true">°</span></div></div>`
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

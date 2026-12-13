import { LitElement, html, css } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import '../components/sw-button';
import '../components/sw-state-panel';
import '../components/sw-segmented';
import '../components/sw-toggle';
import { switchPress } from '../components/sw-toggle';
import type { SegmentedChange } from '../components/sw-segmented';
import { describeError } from '../api/client';
import { canNav } from '../api/session';
import { saveShiftSettings, shiftSettings, type ShiftHandoverSettings, type ShiftSettingsChange } from '../api/shift-handover';
import { sh } from '../i18n/shift-handover';
import { startShift, refreshShift } from './store';

type Values = ShiftHandoverSettings['values'];

/**
 * SHIFT-HANDOVER-2640: הגדרות › אבטחה › סיכום ומסירת משמרת - the part's switch (CR-SHIFT114 `reports.shift.enabled`), the default shift
 * length (the end-of-shift form's start when there is no previous handover) and how many days the handover history is kept. Editable by
 * system.configure at the installation (the server checks it again); the page is only offered to those holders.
 */
@customElement('shift-settings-form')
export class ShiftSettingsForm extends LitElement {
  @state() private data: ShiftHandoverSettings | null = null;
  @state() private draft: ShiftSettingsChange = {};
  @state() private error = '';
  @state() private note = '';
  @state() private saving = false;
  @state() private keepRaw = '';

  static styles = css`
    :host { display: block; }
    .card {
      background: var(--sw-surface-solid, var(--sw-surface)); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg);
      padding: var(--sw-s-3) var(--sw-s-5) var(--sw-s-3); box-shadow: var(--sw-shadow-1); max-inline-size: 48rem;
    }
    .srow { display: flex; align-items: center; gap: var(--sw-s-3); padding-block: var(--sw-s-2); border-block-start: thin solid var(--sw-border); min-inline-size: 0; }
    .srow:first-child { border-block-start: 0; }
    .tx { flex: 1; min-inline-size: 0; }
    .tx b { display: block; font-size: var(--sw-fs-base); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
    .tx span { font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
    input[type='number'] {
      font: inherit; font-size: var(--sw-fs-sm); background: var(--sw-surface); color: var(--sw-text); border: thin solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm); padding: var(--sw-s-1) var(--sw-s-2); min-block-size: var(--sw-s-8); inline-size: 5.5rem; font-variant-numeric: tabular-nums;
    }
    input[type='number']:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    input[aria-invalid='true'] { border-color: var(--sw-danger); }
    .unit { color: var(--sw-text-3); font-size: var(--sw-fs-xs); white-space: nowrap; }
    .foot { display: flex; gap: var(--sw-s-2); justify-content: flex-end; align-items: center; padding-block-start: var(--sw-s-2); border-block-start: thin solid var(--sw-border); }
    .foot .msg { flex: 1; font-size: var(--sw-fs-sm); color: var(--sw-text-3); }
    .foot .err { color: var(--sw-danger-text); }
    @media (max-width: 47.9375em) {
      .srow { flex-wrap: wrap; }
      .tx { flex-basis: 100%; }
    }
    @media (max-width: 47.9375em) and (pointer: coarse) {
      input[type='number'] { min-block-size: var(--sw-s-10); }
    }
  `;

  connectedCallback() {
    super.connectedCallback();
    void this.load();
  }

  private async load() {
    try {
      this.data = await shiftSettings();
      this.draft = {};
      this.keepRaw = String(this.data.values.keep_days);
      this.error = '';
    } catch (err) {
      this.error = describeError(err) || sh('sLoadError');
    }
  }

  private v<K extends keyof Values>(k: K): Values[K] {
    return (k in this.draft ? this.draft[k as keyof ShiftSettingsChange] : this.data?.values[k]) as Values[K];
  }

  private keepValid(): boolean {
    const r = this.data?.ranges.keep_days;
    const n = Number(this.keepRaw);
    return !!r && this.keepRaw.trim() !== '' && Number.isInteger(n) && n >= r.min && n <= r.max;
  }

  private setKeep(raw: string) {
    this.keepRaw = raw;
    this.note = '';
    if (this.keepValid()) this.draft = { ...this.draft, keep_days: Number(raw) };
  }

  private async save() {
    if (!this.data || !this.keepValid() || !Object.keys(this.draft).length) return;
    this.saving = true;
    try {
      this.data = await saveShiftSettings(this.draft);
      this.draft = {};
      this.keepRaw = String(this.data.values.keep_days);
      this.error = '';
      this.note = sh('sSaved');
      startShift(this.data.values.enabled, canNav('reports.shift')); // review L9: the dot's poll only for a holder of the right
      void refreshShift();
    } catch (err) {
      this.error = describeError(err) || sh('sSaveError');
    } finally {
      this.saving = false;
    }
  }

  render() {
    if (!this.data && this.error) return html`<sw-state-panel state="error" heading=${sh('sLoadError')} hint=${this.error} actionLabel=${sh('retry')} @action=${() => void this.load()}></sw-state-panel>`;
    if (!this.data) return html`<sw-state-panel state="loading"></sw-state-panel>`;
    const editable = canNav('system.configure', true);
    const on = !!this.v('enabled');
    const hours = String(this.v('default_hours'));
    const r = this.data.ranges.keep_days;
    const dirty = Object.keys(this.draft).length > 0;
    return html`<div class="card" data-shift-settings>
      <div class="srow">
        <div class="tx"><b>${sh('sEnabled')}</b><span>${sh('sEnabledHint')}</span></div>
        <sw-toggle .checked=${live(on)} label=${sh('sEnabled')} labelHidden data-setting="enabled" ?disabled=${!editable}
          @change=${switchPress(on, () => { this.draft = { ...this.draft, enabled: !on }; this.note = ''; })}></sw-toggle>
      </div>
      <div class="srow">
        <div class="tx"><b>${sh('sHours')}</b><span>${sh('sHoursHint')}</span></div>
        <sw-segmented size="sm" label=${sh('sHours')} value=${hours} data-setting="default_hours" ?disabled=${!editable}
          .options=${this.data.ranges.hours.map((h) => ({ value: String(h), label: sh('esHours', { n: h }), attrs: { 'data-hours': String(h) } }))}
          @change=${(e: CustomEvent<SegmentedChange>) => { this.draft = { ...this.draft, default_hours: Number(e.detail.value) as 8 | 12 | 24 }; this.note = ''; }}></sw-segmented>
      </div>
      <div class="srow">
        <div class="tx"><b>${sh('sKeep')}</b><span>${sh('sKeepHint', { min: r.min, max: r.max })}</span></div>
        <input type="number" inputmode="numeric" min=${r.min} max=${r.max} step="1" .value=${this.keepRaw} aria-label=${sh('sKeep')} data-setting="keep_days"
          aria-invalid=${this.keepValid() ? 'false' : 'true'} ?disabled=${!editable} @input=${(e: Event) => this.setKeep((e.target as HTMLInputElement).value)} />
        <span class="unit">${sh('sDays')}</span>
      </div>
      <div class="foot">
        <span class="msg ${this.error ? 'err' : ''}" role="status">${this.error || this.note || (editable ? '' : sh('sReadOnly'))}</span>
        ${editable ? html`<sw-button variant="primary" data-settings-save ?disabled=${!dirty || !this.keepValid() || this.saving} @click=${() => void this.save()}>${sh('sSave')}</sw-button>` : ''}
      </div>
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'shift-settings-form': ShiftSettingsForm;
  }
}

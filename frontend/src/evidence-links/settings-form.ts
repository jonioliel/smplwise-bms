import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import '../components/sw-button';
import '../components/sw-state-panel';
import '../components/sw-segmented';
import '../components/sw-toggle';
import { switchPress } from '../components/sw-toggle';
import type { SegmentedChange } from '../components/sw-segmented';
import { confirmDialog } from '../components/confirm-dialog';
import { describeError } from '../api/client';
import { canNav, isApi } from '../api/session';
import { evidenceLinkSettings, saveEvidenceLinkSettings, type EvidenceLinkSettings, type EvidenceSettingsChange } from '../api/evidence-links';
import { el } from '../i18n/evidence-links';
import { missingWords } from './logic';

type Values = EvidenceLinkSettings['values'];
type Hours = 24 | 72 | 168;

/**
 * EVIDENCE-LINK-2680 stage 3: הגדרות › אבטחה › מסירת תיק בקישור - the switch (off by default), the default validity of a new link, the
 * downloads per file and the largest package, with what keeps a link from opening outside and how many links are open now. Editable by
 * system.configure at the installation (the server checks it again); the page is only offered to those holders. Turning the switch off
 * closes every open link at once, so it asks first.
 */
@customElement('evidence-links-settings')
export class EvidenceLinksSettings extends LitElement {
  @state() private data: EvidenceLinkSettings | null = null;
  @state() private draft: EvidenceSettingsChange = {};
  @state() private error = '';
  @state() private note = '';
  @state() private saving = false;
  @state() private downloadsRaw = '';
  @state() private maxRaw = '';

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
    .tx .warn { color: var(--sw-warning-text); }
    input[type='number'] {
      font: inherit; font-size: var(--sw-fs-sm); background: var(--sw-surface); color: var(--sw-text); border: thin solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm); padding: var(--sw-s-1) var(--sw-s-2); min-block-size: var(--sw-s-8); inline-size: 5.5rem; font-variant-numeric: tabular-nums;
    }
    input[type='number']:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    input[aria-invalid='true'] { border-color: var(--sw-danger); }
    .unit { color: var(--sw-text-3); font-size: var(--sw-fs-xs); white-space: nowrap; }
    .state { font-size: var(--sw-fs-sm); font-variant-numeric: tabular-nums; }
    .state.ok { color: var(--sw-success-text); }
    .state.bad { color: var(--sw-warning-text); }
    ul { margin: var(--sw-s-1) 0 0; padding-inline-start: var(--sw-s-5); font-size: var(--sw-fs-xs); color: var(--sw-warning-text); }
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
    if (!isApi()) return;
    try {
      this.take(await evidenceLinkSettings());
      this.error = '';
    } catch (err) {
      this.error = describeError(err) || el('sLoadError');
    }
  }

  private take(d: EvidenceLinkSettings) {
    this.data = d;
    this.draft = {};
    this.downloadsRaw = String(d.values.downloads);
    this.maxRaw = String(d.values.max_mb);
  }

  private v<K extends keyof Values>(k: K): Values[K] {
    return (k in this.draft ? this.draft[k as keyof EvidenceSettingsChange] : this.data?.values[k]) as Values[K];
  }

  private valid(raw: string, r: { min: number; max: number } | undefined): boolean {
    const n = Number(raw);
    return !!r && raw.trim() !== '' && Number.isInteger(n) && n >= r.min && n <= r.max;
  }

  private setNum(key: 'downloads' | 'max_mb', raw: string) {
    if (key === 'downloads') this.downloadsRaw = raw;
    else this.maxRaw = raw;
    this.note = '';
    const r = this.data?.ranges[key];
    const next = { ...this.draft };
    if (this.valid(raw, r)) next[key] = Number(raw);
    else delete next[key];
    this.draft = next;
  }

  private allValid(): boolean {
    return this.valid(this.downloadsRaw, this.data?.ranges.downloads) && this.valid(this.maxRaw, this.data?.ranges.max_mb);
  }

  private async save() {
    const d = this.data;
    if (!d || !this.allValid() || !Object.keys(this.draft).length) return;
    if (this.draft.enabled === false && d.values.enabled && d.open > 0
      && !(await confirmDialog({ heading: el('sOffTitle'), body: el('sOffWarn', { n: d.open }), confirmLabel: el('sOffOk'), danger: true, focusCancel: true }))) return;
    this.saving = true;
    try {
      this.take(await saveEvidenceLinkSettings(this.draft));
      this.error = '';
      this.note = el('sSaved');
    } catch (err) {
      this.error = describeError(err) || el('sSaveError');
    } finally {
      this.saving = false;
    }
  }

  render() {
    if (!isApi()) return html`<sw-state-panel icon="link" state="empty" heading=${el('sDemo')}></sw-state-panel>`;
    if (!this.data && this.error) return html`<sw-state-panel state="error" heading=${el('sLoadError')} hint=${this.error} actionLabel=${el('retry')} @action=${() => void this.load()}></sw-state-panel>`;
    if (!this.data) return html`<sw-state-panel state="loading"></sw-state-panel>`;
    const d = this.data;
    const editable = canNav('system.configure', true);
    const on = !!this.v('enabled');
    const hours = String(this.v('hours'));
    const rd = d.ranges.downloads;
    const rm = d.ranges.max_mb;
    const dirty = Object.keys(this.draft).length > 0;
    const okD = this.valid(this.downloadsRaw, rd);
    const okM = this.valid(this.maxRaw, rm);
    const gaps = missingWords(d.missing);
    const offWarn = d.values.enabled && !on && d.open > 0;
    return html`<div class="card" data-evidence-settings>
      <div class="srow">
        <div class="tx"><b>${el('sEnabled')}</b><span>${el('sEnabledHint')}</span>${offWarn ? html`<span class="warn" role="note" data-evidence-off-warn><br />${el('sOffWarn', { n: d.open })}</span>` : nothing}</div>
        <sw-toggle .checked=${live(on)} label=${el('sEnabled')} labelHidden data-setting="enabled" ?disabled=${!editable}
          @change=${switchPress(on, () => { this.draft = { ...this.draft, enabled: !on }; this.note = ''; })}></sw-toggle>
      </div>
      <div class="srow">
        <div class="tx"><b>${el('sHours')}</b><span>${el('sHoursHint')}</span></div>
        <sw-segmented size="sm" label=${el('sHours')} value=${hours} data-setting="hours" ?disabled=${!editable}
          .options=${d.ranges.hours.map((h) => ({ value: String(h), label: el(h === 24 ? 'h24' : h === 72 ? 'h72' : 'h168'), attrs: { 'data-hours': String(h) } }))}
          @change=${(e: CustomEvent<SegmentedChange>) => { this.draft = { ...this.draft, hours: Number(e.detail.value) as Hours }; this.note = ''; }}></sw-segmented>
      </div>
      <div class="srow">
        <div class="tx"><b>${el('sDownloads')}</b><span>${el('sDownloadsHint', { min: rd.min, max: rd.max })}</span></div>
        <input type="number" inputmode="numeric" min=${rd.min} max=${rd.max} step="1" .value=${this.downloadsRaw} aria-label=${el('sDownloads')} data-setting="downloads"
          aria-invalid=${okD ? 'false' : 'true'} ?disabled=${!editable} @input=${(e: Event) => this.setNum('downloads', (e.target as HTMLInputElement).value)} />
      </div>
      <div class="srow">
        <div class="tx"><b>${el('sMaxMb')}</b><span>${el('sMaxMbHint', { min: rm.min, max: rm.max })}</span></div>
        <input type="number" inputmode="numeric" min=${rm.min} max=${rm.max} step="50" .value=${this.maxRaw} aria-label=${el('sMaxMb')} data-setting="max_mb"
          aria-invalid=${okM ? 'false' : 'true'} ?disabled=${!editable} @input=${(e: Event) => this.setNum('max_mb', (e.target as HTMLInputElement).value)} />
        <span class="unit">MB</span>
      </div>
      <div class="srow">
        <div class="tx"><b>${el('sReach')}</b>${gaps.length ? html`<ul data-evidence-missing>${gaps.map((g) => html`<li>${g}</li>`)}</ul>` : nothing}</div>
        <span class="state ${gaps.length ? 'bad' : 'ok'}" data-evidence-ready=${String(!gaps.length)}>${gaps.length ? '' : el('sReady')}</span>
      </div>
      <div class="srow">
        <div class="tx"><b>${el('sOpen')}</b></div>
        <span class="state" data-evidence-open>${d.open}</span>
      </div>
      <div class="foot">
        <span class="msg ${this.error ? 'err' : ''}" role="status">${this.error || this.note || (editable ? '' : el('sReadOnly'))}</span>
        ${editable ? html`<sw-button variant="primary" data-settings-save ?disabled=${!dirty || !this.allValid() || this.saving} @click=${() => void this.save()}>${el('sSave')}</sw-button>` : nothing}
      </div>
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'evidence-links-settings': EvidenceLinksSettings;
  }
}

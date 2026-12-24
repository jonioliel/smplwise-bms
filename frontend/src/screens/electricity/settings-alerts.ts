import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../../components/sw-button';
import '../../components/sw-field';
import '../../components/sw-icon';
import '../../components/sw-state-panel';
import '../../components/sw-toggle';
import { describeError } from '../../api/client';
import { listMeters, type Meter } from '../../api/electricity-meters';
import { LIMIT_KEYS, controlApi, notReady, type AlertMessages, type LimitKey, type LimitSettings } from '../../api/electricity-control';
import { SkinController } from '../../design/skin';
import { energyAccess, onEnergyAccess, type EnergyAccess } from '../../electricity/access';
import '../../electricity/silent-dialog';
import { silentText } from '../../electricity/silent-time';
import { elecCss } from '../../electricity/styles';
import { mt, type MeterControlKey } from '../../i18n/meter-control';
import { ALERT_KINDS, type AlertKind } from '../../meter-control/model';
import { ALERT_ICON, alertName } from '../../meter-control/parts';
import { bubbleChrome } from '../../styles/bubble-chrome';
import { tr } from '../../i18n/msg/screens';

/** The limits of a kind. Never counted has none: it is a fact. */
const FIELDS: Record<AlertKind, readonly LimitKey[]> = {
  silent: ['stale_after_minutes'], voltage: ['alert_voltage_nominal', 'alert_voltage_pct'], spread: ['alert_spread_pct', 'alert_spread_min_a'], pf: ['alert_pf_min_pct', 'alert_pf_min_kva'], gap: ['alert_gap_pct', 'alert_gap_min_kw'], never: [],
};
const COMMON: readonly LimitKey[] = ['alert_start_minutes', 'alert_end_minutes', 'alert_keep_months'];
const UNIT: Record<LimitKey, string> = {
  get stale_after_minutes() { return mt('minutes'); },
  alert_voltage_nominal: 'V', alert_voltage_pct: '%', alert_spread_pct: '%', alert_spread_min_a: 'A', alert_pf_min_pct: '', alert_pf_min_kva: 'kVA', alert_gap_pct: '%', alert_gap_min_kw: 'kW',
  get alert_start_minutes() { return mt('minutes'); }, get alert_end_minutes() { return mt('minutes'); }, get alert_keep_months() { return mt('months'); },
};
/** The power factor is read and written as a number under 1; the setting holds hundredths. */
const HUNDREDTHS: ReadonlySet<LimitKey> = new Set(['alert_pf_min_pct']);
const WHOLE: ReadonlySet<LimitKey> = new Set([...COMMON, 'stale_after_minutes']);
/** How many meters with a time of their own are named before "more". */
const FEW = 6;
const shown = (k: LimitKey, v: number): string => String(HUNDREDTHS.has(k) ? v / 100 : v);
const stored = (k: LimitKey, text: string): number => (text.trim() === '' ? NaN : HUNDREDTHS.has(k) ? Math.round(Number(text) * 100) : Number(text));

/**
 * Settings, electricity, "meter alerts" (METER-CONTROL-2780): when the meter control page shows an alert, by kind, and of which kinds a message is sent too.
 * The messages are the notification policies of the product, all off until somebody turns one on; whoever does not manage notifications sees the
 * limits alone.
 * METER-SETTINGS-2790: the time after which a meter is not reporting is set here for all the meters, and the meters with a time of their own are named under it.
 */
@customElement('elec-settings-meter-alerts')
export class ElecSettingsMeterAlerts extends LitElement {
  readonly bubbleSkin = new SkinController(this);
  @state() private data: LimitSettings | null = null;
  @state() private messages: AlertMessages | null = null;
  @state() private phase: 'loading' | 'ready' | 'off' | 'error' = 'loading';
  @state() private error = '';
  @state() private values: Partial<Record<LimitKey, string>> = {};
  @state() private sends: Partial<Record<AlertKind, boolean>> = {};
  @state() private saving = false;
  @state() private saveError = '';
  @state() private saved = false;
  @state() private access: EnergyAccess = energyAccess();
  /** Null: the list of the meters did not come; the time of all of them is still set here. */
  @state() private meters: Meter[] | null = null;
  /** The meters the open dialog is about; null = closed. */
  @state() private asked: Meter[] | null = null;
  @state() private all = false;
  private stop?: () => void;

  static styles = [
    elecCss,
    css`
      :host {
        display: block;
        max-inline-size: 60rem;
      }
      .r {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr) auto auto;
        align-items: center;
        gap: var(--sw-s-2) var(--sw-s-4);
        padding: var(--sw-s-3) 0;
        border-block-start: 1px solid var(--sw-border);
      }
      .r:first-of-type {
        border-block-start: 0;
      }
      .r > sw-icon {
        color: var(--sw-text-3);
      }
      .who {
        display: grid;
        min-inline-size: 0;
      }
      .who small {
        color: var(--sw-text-3);
        font-size: var(--sw-fs-xs);
      }
      .fields {
        display: flex;
        flex-wrap: wrap;
        gap: var(--sw-s-2) var(--sw-s-3);
      }
      .fields sw-field {
        inline-size: 9.5rem;
      }
      .send {
        display: inline-flex;
        justify-content: flex-end;
        min-inline-size: 6.5rem;
      }
      .own {
        grid-column: 2 / -1;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--sw-s-2);
      }
      .foot {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--sw-s-3);
        margin-block-start: var(--sw-s-3);
      }
      .ok {
        color: var(--sw-success-text, var(--sw-live-text));
        font-size: var(--sw-fs-sm);
      }
      @media (max-width: 767px) {
        .r {
          grid-template-columns: auto minmax(0, 1fr) auto;
        }
        .fields {
          grid-column: 2 / -1;
          grid-row: 2;
        }
        .fields:empty {
          display: none;
        }
        .send {
          grid-column: 3;
          grid-row: 1;
          min-inline-size: 0;
        }
        .foot {
          position: sticky;
          inset-block-end: var(--sw-s-2);
          z-index: 3;
          padding: var(--sw-s-2);
          border: 1px solid var(--sw-border-strong);
          border-radius: var(--sw-r-lg);
          background: var(--sw-surface-solid);
          box-shadow: var(--sw-shadow-3);
        }
      }
    `,
    bubbleChrome,
  ];

  connectedCallback() {
    super.connectedCallback();
    this.stop = onEnergyAccess((a) => (this.access = a));
    void this.load();
  }
  disconnectedCallback() {
    this.stop?.();
    super.disconnectedCallback();
  }

  private take(d: LimitSettings): void {
    this.data = d;
    this.values = Object.fromEntries(LIMIT_KEYS.map((k) => [k, shown(k, d.values[k])]));
  }
  private async load(): Promise<void> {
    this.phase = 'loading';
    try {
      const [limits, messages] = await Promise.all([controlApi().limits(), controlApi().messages()]);
      this.take(limits);
      this.messages = messages;
      this.sends = {};
      this.phase = 'ready';
      await this.loadMeters();
    } catch (err) {
      this.phase = notReady(err) ? 'off' : 'error';
      this.error = describeError(err);
    }
  }

  private async loadMeters(): Promise<void> {
    this.meters = await listMeters().catch(() => null);
  }

  private problem(k: LimitKey): string {
    const n = stored(k, this.values[k] ?? '');
    const [min, max] = this.data?.ranges[k] ?? [NaN, NaN];
    return Number.isNaN(n) || n < min || n > max || (WHOLE.has(k) && !Number.isInteger(n)) ? mt('allowed', { min: shown(k, min), max: shown(k, max) }) : '';
  }
  private changed(): Partial<Record<LimitKey, number>> {
    const out: Partial<Record<LimitKey, number>> = {};
    for (const k of LIMIT_KEYS) if (!this.problem(k) && stored(k, this.values[k] ?? '') !== this.data?.values[k]) out[k] = stored(k, this.values[k] ?? '');
    return out;
  }
  /** The kinds whose message was turned on or off here. */
  private turned(): AlertKind[] {
    return ALERT_KINDS.filter((k) => this.sends[k] !== undefined && this.messages?.[k] && this.sends[k] !== this.messages[k]?.enabled);
  }

  private async save(): Promise<void> {
    const limits = this.changed();
    if (this.saving) return;
    this.saving = true;
    this.saveError = '';
    this.saved = false;
    try {
      if (Object.keys(limits).length) this.take(await controlApi().saveLimits(limits));
      for (const k of this.turned()) {
        const next = await controlApi().saveMessage(k, !!this.sends[k], this.messages?.[k]?.revision ?? 0);
        this.messages = { ...(this.messages ?? {}), [k]: next };
      }
      this.sends = {};
      this.saved = true;
    } catch (err) {
      // what was already saved stays saved; what is left is still on the screen
      this.saveError = describeError(err);
    } finally {
      this.saving = false;
    }
  }

  private field(k: LimitKey): TemplateResult {
    const err = this.problem(k);
    const name = mt(`f_${k.replace('alert_', '')}` as MeterControlKey);
    return html`<sw-field label=${name} unit=${UNIT[k] || nothing}><input class="ltr ${err ? 'err' : ''}" inputmode="decimal" data-limit=${k} aria-label=${name} aria-invalid=${err ? 'true' : 'false'} ?disabled=${!this.data?.editable} .value=${this.values[k] ?? ''}
      @input=${(e: Event) => { this.saved = false; this.values = { ...this.values, [k]: (e.target as HTMLInputElement).value }; }} />${err ? html`<div class="msg" role="alert" slot="message" data-limit-error=${k}>${err}</div>` : nothing}</sw-field>`;
  }
  /** What the two numbers of the voltage come to, as the page draws it. */
  private volts(): string {
    const [mid, pct] = [stored('alert_voltage_nominal', this.values.alert_voltage_nominal ?? ''), stored('alert_voltage_pct', this.values.alert_voltage_pct ?? '')];
    return Number.isNaN(mid) || Number.isNaN(pct) ? '' : `${Math.round(mid - (mid * pct) / 100)}\u2013${Math.round(mid + (mid * pct) / 100)} V`;
  }
  /** The meters with a time of their own, each opens its time; and the button that gives one to another meter. */
  private own(): TemplateResult | typeof nothing {
    if (!this.meters?.length) return nothing;
    const own = this.meters.filter((m) => m.silent_after);
    const shownNow = this.all ? own : own.slice(0, FEW);
    return html`<div class="own" data-own-times>${shownNow.map((m) => html`<button class="btn sm" data-own-time=${m.id} @click=${() => (this.asked = [m])}>${m.name}<span class="mut">${silentText(m.silent_after ?? 0)}</span></button>`)}
      ${own.length > shownNow.length ? html`<button class="btn sm ghost" data-own-more @click=${() => (this.all = true)}>${tr('עוד {n} מונים', { n: own.length - shownNow.length })}</button>` : nothing}
      <button class="btn sm ghost" data-own-add @click=${() => (this.asked = this.meters)}><sw-icon name="plus" size="16"></sw-icon>${tr('זמן אחר למונה')}</button></div>`;
  }
  private kind(k: AlertKind): TemplateResult {
    const message = this.messages?.[k];
    const small = k === 'voltage' ? this.volts() : mt(`set_${k}` as MeterControlKey);
    return html`<div class="r" role="group" aria-label=${alertName(k)} data-alert-kind=${k}><sw-icon name=${ALERT_ICON[k]} size="20"></sw-icon><div class="who"><b>${alertName(k)}</b><small>${small}</small></div>
      <div class="fields">${FIELDS[k].map((f) => this.field(f))}</div>
      <span class="send">${message ? html`<sw-toggle label=${mt('sendMessage')} .checked=${this.sends[k] ?? message.enabled} ?disabled=${this.saving} data-alert-message=${k} @change=${(e: CustomEvent<{ checked: boolean }>) => { this.saved = false; this.sends = { ...this.sends, [k]: e.detail.checked }; }}></sw-toggle>` : nothing}</span>${k === 'silent' ? this.own() : nothing}</div>`;
  }

  render() {
    if (!this.access.manage) return html`<sw-state-panel state="forbidden" data-elec="meter-alerts" data-state="forbidden"></sw-state-panel>`;
    if (this.phase === 'loading') return html`<sw-state-panel state="loading" data-elec="meter-alerts" data-state="loading"></sw-state-panel>`;
    if (this.phase === 'off') return html`<sw-state-panel state="empty" icon="warning" data-elec="meter-alerts" data-state="off" heading=${mt('off')} hint=${mt('offSettings')}></sw-state-panel>`;
    if (this.phase === 'error' || !this.data) return html`<sw-state-panel state="error" data-elec="meter-alerts" data-state="error" heading=${mt('failed')} hint=${this.error} @action=${() => void this.load()}></sw-state-panel>`;
    const bad = LIMIT_KEYS.some((k) => this.problem(k));
    const dirty = Object.keys(this.changed()).length > 0 || this.turned().length > 0;
    return html`<div class="card" data-elec="meter-alerts" data-state="ready"><h3>${mt('alertsTitle')}</h3>
      ${ALERT_KINDS.map((k) => this.kind(k))}
      <div class="r" role="group" aria-label=${mt('timing')} data-alert-kind="common"><sw-icon name="clock" size="20"></sw-icon><div class="who"><b>${mt('timing')}</b><small>${mt('timingHint')}</small></div><div class="fields">${COMMON.map((f) => this.field(f))}</div><span class="send"></span></div>
      ${this.saveError ? html`<div class="alert err" role="alert" data-save-error>${this.saveError}</div>` : nothing}
      <div class="foot">${this.messages ? html`<a class="btn sm ghost" href="#/system/notifications">${mt('whoGets')}</a>` : nothing}<span class="sp"></span>${this.saved ? html`<span class="ok" role="status" data-saved>${mt('saved')}</span>` : nothing}
        <sw-button variant="primary" data-alerts-save ?disabled=${!this.data.editable || bad || !dirty || this.saving} @click=${() => void this.save()}>${mt('save')}</sw-button></div>
      ${this.asked ? html`<elec-silent-dialog .meters=${this.asked} .general=${this.data.values.stale_after_minutes} @close=${() => (this.asked = null)} @saved=${() => { this.asked = null; void this.loadMeters(); }}></elec-silent-dialog>` : nothing}
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'elec-settings-meter-alerts': ElecSettingsMeterAlerts;
  }
}

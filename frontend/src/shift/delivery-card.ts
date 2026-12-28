import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import '../components/sw-button';
import '../components/sw-segmented';
import '../components/sw-state-panel';
import '../components/sw-toggle';
import { switchPress } from '../components/sw-toggle';
import type { SegmentedChange } from '../components/sw-segmented';
import { SharedEdit, part } from '../components/shared-edit';
import { conflictBox } from '../components/edit-conflict-box';
import { yesNo } from '../components/edit-words';
import { ApiError, describeError } from '../api/client';
import { dateInputLang, dayMonthTimeText } from '../api/day-format';
import { changeShiftDelivery, shiftDelivery, testShiftDelivery, type ShiftDeliveryConfig, type ShiftDeliveryEdit, type ShiftDeliveryView } from '../api/shift-handover';
import { chosenNames, deliveryWhy, missingOf, outcomeText, spanText, withEdits } from '../api/shift-delivery-logic';
import { docLang } from '../i18n/core';
import { sh } from '../i18n/shift-handover';
import { SHIFT_DELIVERY_FIELDS, shiftDeliveryForm, type ShiftDeliveryForm, type ShiftDeliveryKey } from './delivery-edit';
import { shiftFormCss } from './form-css';
import './delivery-sheets';

type Channel = 'email' | 'whatsapp';

/**
 * SHIFT-AUTO-2670: "שליחה אוטומטית של הסיכום", the second card of הגדרות › משמרת - the switch (off until it is
 * turned on), when it goes out (at a handover, or every morning at an hour), whether a shift nobody worked goes out too, who gets it
 * (a sheet), a test to the person who presses, and what became of the last shift. Edits are a draft until "שמירה"; a test is sent at once
 * and shows the setup as it is saved. Everything is checked again by the server (system.configure).
 */
@customElement('shift-delivery-card')
export class ShiftDeliveryCard extends LitElement {
  @state() private data: ShiftDeliveryView | null = null;
  /** LOST-EDITS-REST-2830: the card's draft, the switch included; it stands on `data` as it was last read */
  private form: SharedEdit<ShiftDeliveryForm, ShiftDeliveryKey> | null = null;
  /** the last save was refused because somebody else saved meanwhile */
  @state() private stale = false;
  @state() private error = '';
  @state() private note = '';
  @state() private saving = false;
  @state() private testing: Channel | '' = '';
  @state() private tested: { ok: boolean; text: string } | null = null;
  @state() private sheet: 'people' | 'result' | '' = '';

  static styles = [shiftFormCss, css`
    .tx span { overflow-wrap: anywhere; }
    .tx .bad { color: var(--sw-danger-text); }
    .meanwhile { padding-block-end: var(--sw-s-2); }
    .ctl { display: flex; align-items: center; gap: var(--sw-s-2); flex: none; }
    input[type='time'] {
      font: inherit; font-size: var(--sw-fs-sm); background: var(--sw-surface); color: var(--sw-text); border: thin solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm); padding: var(--sw-s-1) var(--sw-s-2); min-block-size: var(--sw-s-8); font-variant-numeric: tabular-nums;
    }
    input[type='time']:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    @media (max-width: 47.9375em) {
      .card { padding-inline: var(--sw-s-4); }
      .srow.wide { flex-wrap: wrap; }
      .srow.wide .tx { flex-basis: 100%; }
      /* while the card says what somebody else saved it is longer than a phone: the save row stays in view (the .foot.sticky look of styles/settings.ts) */
      .foot.sticky {
        position: sticky; inset-block-end: var(--sw-s-2); z-index: 3; padding: var(--sw-s-2); border: thin solid var(--sw-border-strong);
        border-radius: var(--sw-r-lg); background: var(--sw-surface-solid); box-shadow: var(--sw-shadow-3);
      }
    }
    @media (max-width: 47.9375em) and (pointer: coarse) {
      input[type='time'] { min-block-size: var(--sw-s-10); }
    }
  `];

  connectedCallback() {
    super.connectedCallback();
    void this.load();
  }

  /** Read the card again (also when the page's other card was saved: the switch of the part decides what is missing here). Drafts stay. */
  async load() {
    try {
      this.show(await shiftDelivery());
      this.error = '';
    } catch (err) {
      this.error = describeError(err) || sh('sLoadError');
    }
  }

  /** What is saved now, whenever it is read: with a draft on the card it comes in under it (LOST-EDITS-REST-2830). */
  private show(d: ShiftDeliveryView) {
    this.data = d;
    if (this.form && (this.form.changed.length || this.form.both.length)) this.form.moved(shiftDeliveryForm(d.config));
    else this.form = new SharedEdit(SHIFT_DELIVERY_FIELDS, shiftDeliveryForm(d.config));
  }

  private change(edit: Partial<ShiftDeliveryForm>) {
    this.form?.set(edit);
    this.stale = false;
    this.note = '';
    this.error = '';
    this.requestUpdate();
  }

  private async save() {
    const form = this.form;
    if (!this.data || !form?.ready || this.saving) return;
    const [sent, which] = [form.draft, form.changed];
    this.saving = true;
    this.stale = false;
    this.error = '';
    try {
      this.data = await changeShiftDelivery(part(SHIFT_DELIVERY_FIELDS, which, sent), part(SHIFT_DELIVERY_FIELDS, which, form.base));
      form.saved(sent, shiftDeliveryForm(this.data.config));
      this.note = sh('sSaved');
    } catch (err) {
      const now = err instanceof ApiError && err.code === 'changed_meanwhile' ? await shiftDelivery().catch(() => null) : null;
      if (now) {
        this.show(now);
        this.stale = true; // the card says what was changed and what to choose
      } else this.error = describeError(err) || sh('sSaveError');
    } finally {
      this.saving = false;
    }
  }

  private async test(channel: Channel) {
    if (this.testing) return;
    this.testing = channel;
    this.tested = null;
    try {
      const r = await testShiftDelivery(channel);
      this.tested = r.status === 'sent' ? { ok: true, text: r.to ? sh('dTestSentTo', { a: r.to }) : sh('dTestSentWa') } : { ok: false, text: sh('dTestFailed', { why: deliveryWhy(r.reason) }) };
    } catch (err) {
      this.tested = { ok: false, text: describeError(err) || sh('dTestFailed', { why: deliveryWhy('internal') }) };
    } finally {
      this.testing = '';
    }
  }

  private meanwhile(d: ShiftDeliveryView, form: SharedEdit<ShiftDeliveryForm, ShiftDeliveryKey>) {
    if (!form.theirs.length && !form.both.length && !this.stale) return nothing;
    const label: Record<ShiftDeliveryKey, string> = {
      enabled: sh('dTitle'), when: sh('dWhen'), at: sh('dAt'), unattended: sh('dUnattended'), email_users: `${sh('dWho')} · ${sh('dTestMail')}`, whatsapp_users: `${sh('dWho')} · ${sh('dTestWa')}`,
    };
    const names = new Map(d.recipients.map((p) => [p.id, p.name]));
    const value = (f: ShiftDeliveryKey, v: ShiftDeliveryForm): string => {
      const x = v[f];
      if (f === 'when') return sh(x === 'morning' ? 'dWhenMorning' : 'dWhenHandover');
      return Array.isArray(x) ? x.map((id) => names.get(id) ?? id).join(', ') : typeof x === 'boolean' ? yesNo(x) : x;
    };
    return html`<div class="meanwhile">${conflictBox(form, { label: (f) => label[f], value, disabled: this.saving, refused: this.stale, chosen: () => this.requestUpdate() })}</div>`;
  }

  /** The first row's line: what the saved setup does now, or what is still missing to turn it on. */
  private stateLine(d: ShiftDeliveryView, cfg: ShiftDeliveryConfig, on: boolean) {
    const missing = missingOf(d, cfg);
    if (missing.length && (on || this.form?.changed.includes('enabled'))) return html`<span class="bad" data-delivery-missing>${sh('dMissing', { what: missing.map((m) => sh(`dMiss_${m}`)).join(', ') })}</span>`;
    if (!d.config.enabled) return html`<span data-delivery-state="off">${missing.length ? sh('dMissing', { what: missing.map((m) => sh(`dMiss_${m}`)).join(', ') }) : sh('dOff')}</span>`;
    const next = d.next_send ? ` · ${sh('dNext', { t: dayMonthTimeText(d.next_send, { timeZone: d.zone, lang: docLang(['en']) }) })}` : '';
    return html`<span data-delivery-state="on">${d.config.when === 'morning' ? sh('dOnMorning', { t: d.config.at }) : sh('dOnHandover')}${next}</span>`;
  }

  private testLine(d: ShiftDeliveryView) {
    if (this.testing) return html`<span>${sh('dTestSending')}</span>`;
    if (this.tested) return html`<span class=${this.tested.ok ? '' : 'bad'} data-test-result=${this.tested.ok ? 'sent' : 'failed'}>${this.tested.text}</span>`;
    const t = d.last_test;
    if (!t) return html`<span>${sh('dTestHint')}</span>`;
    const at = dayMonthTimeText(t.at, { timeZone: d.zone, lang: docLang(['en']) });
    return html`<span data-test-last>${t.status === 'sent' ? sh('dTestLastOk', { t: at }) : sh('dTestLastBad', { t: at, why: deliveryWhy(t.reason) })}</span>`;
  }

  private lastLine(d: ShiftDeliveryView) {
    const last = d.last;
    if (!last) return html`<span data-last="none">${sh('dLastNone')}</span>`;
    return html`<span data-last=${last.outcome}><bdi>${spanText(last, d.zone, docLang(['en']))}</bdi> · ${outcomeText(last)}</span>`;
  }

  render() {
    const d = this.data;
    if (!d && this.error) return html`<sw-state-panel state="error" heading=${sh('sLoadError')} hint=${this.error} actionLabel=${sh('retry')} @action=${() => void this.load()}></sw-state-panel>`;
    const form = this.form;
    if (!d || !form) return html`<sw-state-panel state="loading"></sw-state-panel>`;
    const cfg = withEdits(d.config, form.draft);
    const on = cfg.enabled;
    const blocked = on && missingOf(d, cfg).length > 0;
    const morning = cfg.when === 'morning';
    const meanwhile = this.meanwhile(d, form);
    return html`<div class="card" data-shift-delivery>
      ${meanwhile}
      <div class="srow">
        <div class="tx"><b>${sh('dTitle')}</b>${this.stateLine(d, cfg, on)}</div>
        <sw-toggle .checked=${live(on)} label=${sh('dTitle')} labelHidden data-delivery="enabled" @change=${switchPress(on, () => this.change({ enabled: !on }))}></sw-toggle>
      </div>
      <div class="srow wide">
        <div class="tx"><b>${sh('dWhen')}</b></div>
        <div class="ctl">
          ${morning ? html`<input type="time" lang=${dateInputLang()} aria-label=${sh('dAt')} data-delivery="at" .value=${live(cfg.at)} required
            @change=${(e: Event) => { const v = (e.target as HTMLInputElement).value; if (v) this.change({ at: v }); else this.requestUpdate(); }} />` : nothing}
          <sw-segmented size="sm" label=${sh('dWhen')} value=${cfg.when} data-delivery="when"
            .options=${(['handover', 'morning'] as const).map((w) => ({ value: w, label: sh(w === 'morning' ? 'dWhenMorning' : 'dWhenHandover'), attrs: { 'data-when': w } }))}
            @change=${(e: CustomEvent<SegmentedChange>) => this.change({ when: e.detail.value as ShiftDeliveryConfig['when'] })}></sw-segmented>
        </div>
      </div>
      <div class="srow">
        <div class="tx"><b>${sh('dUnattended')}</b><span>${sh(morning ? 'dUnattendedMorning' : 'dUnattendedHandover')}</span></div>
        <sw-toggle .checked=${live(cfg.unattended)} label=${sh('dUnattended')} labelHidden data-delivery="unattended" @change=${switchPress(cfg.unattended, () => this.change({ unattended: !cfg.unattended }))}></sw-toggle>
      </div>
      <div class="srow">
        <div class="tx"><b>${sh('dWho')}</b><span data-chosen>${chosenNames(d.recipients, cfg)}</span></div>
        <sw-button data-delivery-choose @click=${() => { this.sheet = 'people'; }}>${sh('dChoose')}</sw-button>
      </div>
      <div class="srow">
        <div class="tx" aria-live="polite"><b>${sh('dTest')}</b>${this.testLine(d)}</div>
        <div class="ctl">
          <sw-button data-test-send="email" ?disabled=${!!this.testing || !d.email_ready || !d.me.email} @click=${() => void this.test('email')}>${sh('dTestMail')}</sw-button>
          <sw-button data-test-send="whatsapp" ?disabled=${!!this.testing || d.me.whatsapp !== 'ok'} @click=${() => void this.test('whatsapp')}>${sh('dTestWa')}</sw-button>
        </div>
      </div>
      <div class="srow">
        <div class="tx"><b>${sh('dLast')}</b>${this.lastLine(d)}</div>
        ${d.last?.rows.length ? html`<sw-button data-delivery-details @click=${() => { this.sheet = 'result'; }}>${sh('dDetails')}</sw-button>` : nothing}
      </div>
      <div class="foot ${meanwhile === nothing ? '' : 'sticky'}">
        <span class="msg ${this.error ? 'err' : ''}" role="status">${this.error || this.note}</span>
        <sw-button variant="primary" data-delivery-save ?disabled=${!form.ready || blocked || this.saving} @click=${() => void this.save()}>${sh('sSave')}</sw-button>
      </div>
    </div>
    <shift-delivery-people ?open=${this.sheet === 'people'} .data=${d} .config=${cfg} @pick=${(e: CustomEvent<ShiftDeliveryEdit>) => this.change(e.detail)} @close=${() => { this.sheet = ''; }}></shift-delivery-people>
    <shift-delivery-result ?open=${this.sheet === 'result'} .data=${d} @close=${() => { this.sheet = ''; }}></shift-delivery-result>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'shift-delivery-card': ShiftDeliveryCard;
  }
}

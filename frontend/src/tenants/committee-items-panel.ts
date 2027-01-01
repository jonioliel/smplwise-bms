import { LitElement, html, css, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import '../components/sw-state-panel';
import '../components/sw-segmented';
import '../components/sw-field';
import '../components/sw-button';
import '../components/sw-dialog';
import '../components/sw-pager';
import '../components/sw-toggle';
import '../components/sw-icon';
import '../components/sw-dropdown';
import '../components/sw-checkbox';
import { pageAfter } from '../components/fit-rows';
import { toggled } from '../components/sw-toggle';
import type { SegmentedChange } from '../components/sw-segmented';
import type { DropdownChange } from '../components/sw-dropdown';
import { ApiError, describeError } from '../api/client';
import { dateInputLang } from '../api/day-format';
import { uiLang } from '../i18n/he';
import { uiLocale } from '../i18n/locale';
import { tr } from './committee-words';
import {
  approveChange, changeItem, declineChange, exposeItem, listCandidates, listItems, previewItem, undoChange, withdrawItem,
  type TenantCommitteeCandidate, type TenantCommitteeChange, type TenantCommitteeItem, type TenantCommitteePreview,
} from './committee-items-api';
import {
  DECLINE_REASONS, STEPS, boundProblem, clock, defaultBound, fieldsOf, groupOf, hoursMinutes, inputClock, itemRowsFor, kindOf, mayDecide, mayUndo,
  needsRelayConfirm, offersMore, openCandidates, orderedWarnings, parseClock, toneOf, waitingCount,
  type DeclineReason, type ValueField, type ValueKind,
} from './committee-items-logic';
import {
  PROBLEM_WORDS, approvedText, brokenText, declineText, fieldText, reasonText, stateText, toneText, warningText,
} from './committee-items-words';

const NARROW = '(max-width: 63.9375em)';
const isNarrow = (): boolean => typeof matchMedia === 'function' && matchMedia(NARROW).matches;
const when = (iso: string | null | undefined): string => {
  const d = new Date(iso ?? '');
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(uiLocale(), { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
};
/** The relay confirmation, one label for the exposure and for a wider bound (rows RELAY-ACK-2750 and WIDEN-RELAY-ACK-2750). */
const relayLabel = (): string => tr('בדקתי מה מחובר לממסר, ואין בו מנעול, צופר או שער');
/** A value as the screen says it: a 24 h clock, or a duration in hours and minutes. */
export function valueText(kind: ValueKind, v: number): string {
  if (kind === 'time') return clock(v);
  const { h, m } = hoursMinutes(v);
  return h ? tr('{h}:{m} שעות', { h, m: String(m).padStart(2, '0') }) : tr('{m} דקות', { m });
}
const POLL_MS = 5000;
const POLLS = 24;

type ExposeStep = 'what' | 'bound' | 'check';
interface Draft { schedule: string; slot: number; field: ValueField | ''; min: number; max: number; step: number; nameHe: string; nameEn: string }
const EMPTY: Draft = { schedule: '', slot: 0, field: '', min: 0, max: 0, step: 15, nameHe: '', nameEn: '' };

/**
 * TENANTS-COMMITTEE-SCHEDULES-UI-2750: "the items the committee may change" - the schedule values a system administrator exposed to the
 * building's committee, in the third column of the "committee and permissions" tab (design docs/changes/CR-TENANTS-1B-2740.md sections
 * 5.5 and 9; routers/tenants_committee_items.py). Registered through committee-panels.ts (committee-items-register.ts); loaded only when
 * the column is drawn for a holder of `tenants.committee.expose` or `tenants.committee.approve`.
 *  - the list: each item's name, field and value, and its state - active, paused, stopped (with why) or a request waiting / in progress;
 *    paged by the window's height, nothing scrolls;
 *  - an item opens in a dialog: the last request (from, to, who, when, its state and reason) with approve / decline (a reason) for a
 *    waiting one and a manager's undo of the last applied one - a change that may lower security asks for an explicit confirmation;
 *    for an exposer the bound, the step and the names, pausing, and withdrawing (a second press);
 *  - exposing in three steps: what (a schedule the server offers, a slot, a field), the bound and the names, and the server's preview -
 *    the current value, whether every change waits for a manager, and its warnings in words (a relay may drive a lock, a siren or a gate;
 *    a protected device; a door; lowering; a schedule that is off; a device of another building). A relay asks the administrator to
 *    confirm it knowingly before exposing.
 * Every write passes the server's step-up guard: the API client shows the shell's dialog and retries once (api/client.ts).
 */
@customElement('tenants-committee-items')
export class TenantsCommitteeItems extends LitElement {
  @property({ attribute: 'building-id' }) buildingId = '';
  /** the building's committee members (the screen's own answer): a request names who asked */
  @property({ attribute: false }) members: readonly { id: string; name: string }[] = [];
  @state() private items: TenantCommitteeItem[] | null = null;
  @state() private can = { expose: false, approve: false };
  @state() private error = '';
  @state() private note = '';
  @state() private busy = false;
  /** The item a person turned to (PAGE-KEEPS-ROW-2880: not a page, so a window of another height still shows it). */
  @state() private first = 0;
  @state() private rows = itemRowsFor(900, false);
  @state() private openId = '';
  @state() private tab: 'request' | 'setting' = 'request';
  @state() private confirmLowering = false;
  @state() private reason: DeclineReason = 'not_now';
  @state() private withdrawing = false;
  @state() private bound = { min: 0, max: 0, step: 15, nameHe: '', nameEn: '' };
  @state() private exposing = false;
  @state() private exposeStep: ExposeStep = 'what';
  @state() private candidates: TenantCommitteeCandidate[] | null = null;
  @state() private draft: Draft = { ...EMPTY };
  @state() private preview: TenantCommitteePreview | null = null;
  @state() private relayChecked = false;
  /** Row WIDEN-RELAY-ACK-2750: the server asked for the relay confirmation of a wider bound of the open item, and whether it is ticked. */
  @state() private boundRelayAsk = false;
  @state() private boundRelayChecked = false;
  @state() private dialogNote = '';
  private seq = 0;
  private polls = 0;
  private pollTimer: ReturnType<typeof setTimeout> | undefined;

  static styles = css`
    :host { display: grid; gap: var(--sw-s-2); min-inline-size: 0; }
    .bar { display: flex; align-items: center; gap: var(--sw-s-2); min-inline-size: 0; }
    .bar .grow { flex: 1 1 auto; }
    .count { color: var(--sw-text-2); font-size: var(--sw-fs-sm); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-inline-size: 0; }
    .note { color: var(--sw-text-2); font-size: var(--sw-fs-sm); margin: 0; }
    .hint { color: var(--sw-text-3); font-size: var(--sw-fs-sm); margin: 0; }
    .err { color: var(--sw-danger-text, var(--sw-danger)); font-size: var(--sw-fs-sm); margin: 0; }
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--sw-s-1); }
    button.item { all: unset; box-sizing: border-box; inline-size: 100%; display: flex; align-items: center; gap: var(--sw-s-2); cursor: pointer;
      padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
    button.item:hover { background: var(--sw-surface-3); }
    button.item:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    .who { flex: 1 1 auto; min-inline-size: 0; display: grid; }
    .who b { color: var(--sw-heading); font-weight: var(--sw-fw-semibold); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .who span { color: var(--sw-text-2); font-size: var(--sw-fs-sm); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .num { font-variant-numeric: tabular-nums; }
    .tag { display: inline-flex; align-items: center; gap: var(--sw-s-1); padding: 0 var(--sw-s-2); min-block-size: var(--sw-s-5); border-radius: var(--sw-r-pill);
      font-size: var(--sw-fs-xs, 0.75rem); font-weight: var(--sw-fw-semibold); white-space: nowrap; background: var(--sw-surface-3); color: var(--sw-text-2); flex: none; }
    .tag[data-tone='active'], .tag[data-group='done'] { background: var(--sw-success-soft); color: var(--sw-success-text); }
    .tag[data-tone='waiting'], .tag[data-tone='paused'], .tag[data-group='pending'] { background: var(--sw-warning-soft); color: var(--sw-warning-text); }
    .tag[data-tone='stopped'], .tag[data-group='failed'] { background: var(--sw-danger-soft); color: var(--sw-danger-text, var(--sw-danger)); }
    .tag[data-tone='busy'], .tag[data-group='unknown'] { background: var(--sw-accent-soft); color: var(--sw-accent-text); }
    .form { display: grid; gap: var(--sw-s-3); }
    .form p { margin: 0; color: var(--sw-text); overflow-wrap: anywhere; }
    .pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-2); }
    .req { display: grid; gap: var(--sw-s-1); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); }
    .req .line { display: flex; align-items: center; gap: var(--sw-s-2); min-inline-size: 0; }
    .req .line b { flex: 1 1 auto; color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
    .req span { color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .stopped { display: flex; gap: var(--sw-s-2); align-items: flex-start; padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md);
      background: var(--sw-danger-soft); color: var(--sw-danger-text, var(--sw-danger)); font-size: var(--sw-fs-sm); }
    .warns { display: grid; gap: var(--sw-s-1); margin: 0; padding: 0; list-style: none; }
    .warn { display: flex; gap: var(--sw-s-2); align-items: flex-start; padding: var(--sw-s-1) var(--sw-s-3); border-radius: var(--sw-r-md);
      background: var(--sw-warning-soft); color: var(--sw-text); }
    .warn sw-icon { color: var(--sw-warning-text); flex: none; margin-block-start: var(--sw-s-1); }
    .warn div { display: grid; min-inline-size: 0; }
    .warn b { font-weight: var(--sw-fw-semibold); font-size: var(--sw-fs-sm); color: var(--sw-heading); }
    .warn span { font-size: var(--sw-fs-xs, 0.75rem); color: var(--sw-text-2); }
    .steps { display: flex; gap: var(--sw-s-2); color: var(--sw-text-3); font-size: var(--sw-fs-xs, 0.75rem); }
    .steps [aria-current='step'] { color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); }
    input { font: inherit; font-size: var(--sw-fs-sm); background: var(--sw-surface); color: var(--sw-text); border: thin solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm); padding: var(--sw-s-1) var(--sw-s-2); min-block-size: var(--sw-s-8); box-sizing: border-box; inline-size: 100%; min-inline-size: 0; }
    input:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    input.num { font-variant-numeric: tabular-nums; }
    .switch { display: flex; align-items: center; gap: var(--sw-s-3); }
    .switch .who span { white-space: normal; }
  `;

  private readonly onResize = () => this.fit();

  connectedCallback() {
    super.connectedCallback();
    this.fit();
    window.addEventListener('resize', this.onResize);
  }

  disconnectedCallback() {
    window.removeEventListener('resize', this.onResize);
    clearTimeout(this.pollTimer);
    super.disconnectedCallback();
  }

  updated(changed: PropertyValues<this>) {
    if (changed.has('buildingId')) {
      this.items = null;
      this.first = 0;
      this.openId = '';
      this.exposing = false;
      void this.load();
    }
  }

  private fit() {
    this.rows = itemRowsFor(window.innerHeight, isNarrow());
  }

  private async load(poll = false) {
    const b = this.buildingId;
    if (!b) return;
    const mine = ++this.seq;
    if (!poll) this.error = '';
    try {
      const r = await listItems(b);
      if (mine !== this.seq) return;
      this.items = r.items;
      this.can = { expose: !!r.can.expose, approve: !!r.can.approve };
      this.schedulePoll();
    } catch (err) {
      if (mine !== this.seq || poll) return;
      if (err instanceof ApiError && (err.status === 403 || err.status === 404)) { this.items = []; this.can = { expose: false, approve: false }; }
      else this.error = describeError(err) || tr('לא ניתן לטעון את הפריטים');
    }
  }

  /** While a request is being carried out (queued, applying, unknown) the list is read again every few seconds - for two minutes. */
  private schedulePoll() {
    clearTimeout(this.pollTimer);
    const busy = (this.items ?? []).some((i) => toneOf(i) === 'busy');
    if (!busy) { this.polls = 0; return; }
    if (this.polls >= POLLS || !this.isConnected) return;
    this.polls += 1;
    this.pollTimer = setTimeout(() => void this.load(true), POLL_MS);
  }

  /** `refused`: a refusal the dialog answers itself (true = handled, no note); `saved`: what a success resets. */
  private async run<T>(work: () => Promise<T>, done: string | ((answer: T) => string),
    opts: { close?: boolean; refused?: (err: ApiError) => boolean; saved?: () => void } = {}) {
    this.busy = true;
    this.dialogNote = '';
    try {
      const answer = await work();
      const said = typeof done === 'string' ? done : done(answer);
      opts.saved?.();
      this.note = said;
      if (opts.close) { this.openId = ''; this.exposing = false; }
      else this.dialogNote = said;
    } catch (err) {
      if (!(err instanceof ApiError && opts.refused?.(err))) {
        this.dialogNote = describeError(err);
        if (err instanceof ApiError && err.code === 'lowering_confirmation_required') this.confirmLowering = false;
      }
    } finally {
      this.busy = false;
      this.withdrawing = false;
      await this.load();
    }
  }

  private item(id: string): TenantCommitteeItem | undefined {
    return this.items?.find((i) => i.id === id);
  }

  private name(it: Pick<TenantCommitteeItem, 'name_he' | 'name_en'>): string {
    return uiLang() === 'en' && it.name_en ? it.name_en : it.name_he;
  }

  private by(ch: TenantCommitteeChange): string {
    if (ch.by_kind === 'user') return tr('מנהל');
    return this.members.find((m) => m.id === ch.member_id)?.name || tr('חבר ועד');
  }

  // ------------------------------------------------------------------ the list

  private sub(it: TenantCommitteeItem): string {
    const tone = toneOf(it);
    if (tone === 'stopped') return brokenText(it.broken_reason) || tr('צריך לחשוף מחדש');
    if ((tone === 'waiting' || tone === 'busy') && it.change) return tr('{from} ← {to}', { from: valueText(it.kind, it.change.from), to: valueText(it.kind, it.change.to) });
    return `${fieldText(it.field)} · ${valueText(it.kind, it.value)}`;
  }

  private row(it: TenantCommitteeItem) {
    const tone = toneOf(it);
    return html`<li><button class="item" type="button" data-item=${it.id} data-tone=${tone} title=${this.name(it)}
        @click=${() => this.openItem(it)}>
      <span class="who"><b>${this.name(it)}</b><span class="num">${this.sub(it)}</span></span>
      <span class="tag" data-tone=${tone}>${toneText(tone)}</span>
    </button></li>`;
  }

  private openItem(it: TenantCommitteeItem) {
    this.note = '';
    this.dialogNote = '';
    this.openId = it.id;
    this.tab = 'request';
    this.confirmLowering = false;
    this.reason = 'not_now';
    this.withdrawing = false;
    this.bound = { min: it.min, max: it.max, step: it.step, nameHe: it.name_he, nameEn: it.name_en };
    this.boundRelayAsk = false;
    this.boundRelayChecked = false;
  }

  /** Row WIDEN-RELAY-ACK-2750 (the chain review's C4): the server refused a wider bound of a relay item without the confirmation - its
   * fresh read knows the relay, the board does not. The dialog then shows the exposure's own check box, and the next save sends it. */
  private askRelay(err: ApiError): boolean {
    if (err.code !== 'tenants_committee_relay_ack') return false;
    this.boundRelayAsk = true;
    this.boundRelayChecked = false;
    return true;
  }

  /** The box shows (and `relay_ack` is sent) once the server asked, while the bound being saved is still wider than the item's. */
  private relayAsked(it: TenantCommitteeItem): boolean {
    return this.boundRelayAsk && offersMore(it, this.bound.min, this.bound.max, this.bound.step);
  }

  // ------------------------------------------------------------------ an item

  private requestBlock(it: TenantCommitteeItem) {
    const ch = it.change;
    if (!ch) return html`<p class="hint" data-no-request>${tr('עוד לא התבקש שינוי.')}</p>`;
    const why = reasonText(ch);
    return html`<div class="req" data-request=${ch.id} data-state=${ch.state}>
      <div class="line"><b class="num">${tr('{from} ← {to}', { from: valueText(it.kind, ch.from), to: valueText(it.kind, ch.to) })}</b>
        <span class="tag" data-group=${groupOf(ch.state)} data-request-state>${stateText(ch.state)}</span></div>
      <span>${ch.kind === 'undo' ? tr('ביטול של שינוי קודם') : tr('ביקש: {who}', { who: this.by(ch) })} · ${when(ch.requested_at)}</span>
      ${why ? html`<span data-request-reason>${why}</span>` : nothing}
    </div>`;
  }

  private loweringBox() {
    return html`<sw-checkbox data-confirm-lowering .checked=${live(this.confirmLowering)} label=${tr('אני מאשר שהשינוי עלול להוריד אבטחה')}
      @change=${(e: CustomEvent<{ checked: boolean }>) => (this.confirmLowering = e.detail.checked)}></sw-checkbox>`;
  }

  private requestTab(it: TenantCommitteeItem) {
    const decide = this.can.approve && mayDecide(it);
    const undo = this.can.approve && mayUndo(it);
    return html`<p class="num" data-item-value>${tr('עכשיו {value} · בין {min} ל־{max}, בקפיצות של {step} דקות', {
      value: valueText(it.kind, it.value), min: valueText(it.kind, it.min), max: valueText(it.kind, it.max), step: it.step })}</p>
      ${toneOf(it) === 'stopped' ? html`<div class="stopped" data-item-stopped><sw-icon name="warning" size="16"></sw-icon>
        <span>${brokenText(it.broken_reason) || tr('הפריט נעצר.')} ${tr('כדי לחזור: להסיר את הפריט ולחשוף אותו מחדש.')}</span></div>` : nothing}
      ${toneOf(it) === 'paused' ? html`<p class="hint" data-item-paused>${tr('השינויים בפריט מושהים: הוועד רואה אותו ולא יכול לשנות.')}</p>` : nothing}
      ${this.requestBlock(it)}
      ${(decide || undo) && it.lowering ? this.loweringBox() : nothing}
      ${decide ? html`<sw-field label=${tr('סיבת דחייה')}><sw-dropdown dd-size="sm" data-decline-reason label=${tr('סיבת דחייה')} .value=${this.reason}
          .items=${DECLINE_REASONS.map((r) => ({ id: r, label: declineText(r) }))}
          @change=${(e: CustomEvent<DropdownChange>) => (this.reason = e.detail.id as DeclineReason)}></sw-dropdown></sw-field>` : nothing}`;
  }

  private settingTab(it: TenantCommitteeItem) {
    const b = this.bound;
    const problem = boundProblem(it.field, b.min, b.max, b.step, it.value) ?? (b.nameHe.trim() ? null : 'name');
    const stopped = it.state === 'needs_exposure';
    return html`${stopped ? nothing : html`${this.boundFields(it.field, b, (next) => (this.bound = { ...this.bound, ...next }))}
      ${problem ? html`<p class="err" data-bound-problem=${problem}>${PROBLEM_WORDS[problem]()}</p>` : nothing}
      ${this.relayAsked(it) ? html`<p class="note" data-bound-relay-hint>${tr('הגבול החדש רחב יותר, והתזמון מפעיל ממסר. סמנו את האישור כדי לשמור.')}</p>
        <sw-checkbox data-bound-relay-confirm .checked=${live(this.boundRelayChecked)} label=${relayLabel()}
          @change=${(e: CustomEvent<{ checked: boolean }>) => (this.boundRelayChecked = e.detail.checked)}></sw-checkbox>` : nothing}
      <div class="switch"><span class="who"><b>${tr('להשהות שינויים')}</b><span>${tr('הוועד רואה את הפריט ולא יכול לשנות אותו.')}</span></span>
        <sw-toggle size="sm" controlled label=${tr('להשהות שינויים')} labelHidden data-pause .checked=${live(it.state === 'paused')} ?disabled=${this.busy}
          @change=${(e: Event) => void this.run(() => changeItem(it.id, { revision: it.revision, paused: toggled(e) }), toggled(e) ? tr('השינויים הושהו.') : tr('השינויים חודשו.'))}></sw-toggle></div>`}
      ${stopped ? html`<p class="hint">${tr('פריט שנעצר לא נערך. אפשר להסיר אותו ולחשוף מחדש.')}</p>` : nothing}`;
  }

  private boundFields(field: ValueField, b: { min: number; max: number; step: number; nameHe: string; nameEn: string },
    set: (next: Partial<{ min: number; max: number; step: number; nameHe: string; nameEn: string }>) => void) {
    const kind = kindOf(field);
    const edge = (which: 'min' | 'max') => kind === 'time'
      ? html`<input type="time" lang=${dateInputLang()} step="60" class="num" data-bound=${which} aria-label=${which === 'min' ? tr('מ־') : tr('עד')} .value=${live(inputClock(b[which]))}
          @change=${(e: Event) => { const v = parseClock((e.target as HTMLInputElement).value, field); if (v !== null) set(which === 'min' ? { min: v } : { max: v }); }}>`
      : html`<input type="number" inputmode="numeric" class="num" data-bound=${which} min="1" max="1440" aria-label=${which === 'min' ? tr('מ־') : tr('עד')}
          .value=${live(String(b[which]))} @change=${(e: Event) => { const v = Number((e.target as HTMLInputElement).value); if (Number.isInteger(v)) set(which === 'min' ? { min: v } : { max: v }); }}>`;
    return html`<div class="pair">
        <sw-field label=${kind === 'time' ? tr('מ־') : tr('מ־ (דקות)')}>${edge('min')}</sw-field>
        <sw-field label=${kind === 'time' ? tr('עד') : tr('עד (דקות)')}>${edge('max')}</sw-field>
      </div>
      <div class="pair">
        <sw-field label=${tr('קפיצה')}><sw-dropdown dd-size="sm" block data-bound-step label=${tr('קפיצה')} .value=${String(b.step)}
          .items=${STEPS.map((s) => ({ id: String(s), label: tr('{n} דקות', { n: s }) }))}
          @change=${(e: CustomEvent<DropdownChange>) => set({ step: Number(e.detail.id) })}></sw-dropdown></sw-field>
        <span></span>
      </div>
      <div class="pair">
        <sw-field label=${tr('שם בעברית')}><input type="text" maxlength="60" data-name-he .value=${live(b.nameHe)}
          @input=${(e: Event) => set({ nameHe: (e.target as HTMLInputElement).value })}></sw-field>
        <sw-field label=${tr('שם באנגלית')}><input type="text" maxlength="60" dir="ltr" data-name-en .value=${live(b.nameEn)}
          @input=${(e: Event) => set({ nameEn: (e.target as HTMLInputElement).value })}></sw-field>
      </div>`;
  }

  private itemDialog() {
    const it = this.item(this.openId);
    if (!it) return nothing;
    const decide = this.can.approve && mayDecide(it);
    const undo = this.can.approve && mayUndo(it);
    const setting = this.can.expose && this.tab === 'setting';
    const lowOk = !it.lowering || this.confirmLowering;
    const b = this.bound;
    const ch = it.change;
    const boundOk = !boundProblem(it.field, b.min, b.max, b.step, it.value) && !!b.nameHe.trim();
    const changed = b.min !== it.min || b.max !== it.max || b.step !== it.step || b.nameHe !== it.name_he || b.nameEn !== it.name_en;
    const relayAsk = this.relayAsked(it);
    return html`<sw-dialog open heading=${this.name(it)} subheading=${`${it.schedule_name || tr('תזמון')} · ${fieldText(it.field)}`}
        @close=${() => (this.openId = '')} data-item-dialog=${it.id}>
      <div class="form">
        ${this.can.expose ? html`<sw-segmented size="sm" block label=${tr('תצוגה')} value=${this.tab} data-item-tab
          .options=${[{ value: 'request', label: tr('בקשה'), attrs: { 'data-tab': 'request' } }, { value: 'setting', label: tr('הגדרה'), attrs: { 'data-tab': 'setting' } }]}
          @change=${(e: CustomEvent<SegmentedChange>) => { this.tab = String(e.detail.value) as 'request' | 'setting'; this.dialogNote = ''; }}></sw-segmented>` : nothing}
        ${setting ? this.settingTab(it) : this.requestTab(it)}
        ${this.dialogNote ? html`<p class="note" role="status" data-dialog-note>${this.dialogNote}</p>` : nothing}
      </div>
      ${!setting && decide && ch ? html`<sw-button slot="footer" variant="danger" data-decline ?disabled=${this.busy}
          @click=${() => void this.run(() => declineChange(ch.id, this.reason), tr('הבקשה נדחתה.'))}>${tr('לדחות')}</sw-button>
        <sw-button slot="footer" variant="primary" data-approve-change ?disabled=${this.busy || !lowOk}
          @click=${() => void this.run(() => approveChange(ch.id, this.confirmLowering), (a) => approvedText(a.change))}>${tr('לאשר')}</sw-button>` : nothing}
      ${!setting && undo && ch ? html`<sw-button slot="footer" data-undo-change ?disabled=${this.busy || !lowOk}
          @click=${() => void this.run(() => undoChange(ch.id, this.confirmLowering), tr('השינוי מוחזר.'))}>${tr('להחזיר ל־{value}', { value: valueText(it.kind, ch.from) })}</sw-button>` : nothing}
      ${setting ? html`${this.withdrawing
          ? html`<sw-button slot="footer" variant="danger" data-withdraw-run ?disabled=${this.busy}
              @click=${() => void this.run(() => withdrawItem(it.id, it.revision), tr('הפריט הוסר. הוועד כבר לא רואה אותו.'), { close: true })}>${tr('כן, להסיר')}</sw-button>`
          : html`<sw-button slot="footer" variant="danger" data-withdraw ?disabled=${this.busy} @click=${() => (this.withdrawing = true)}>${tr('להסיר את הפריט')}</sw-button>`}
        ${it.state !== 'needs_exposure' ? html`<sw-button slot="footer" variant="primary" data-save-bound
          ?disabled=${this.busy || !boundOk || !changed || (relayAsk && !this.boundRelayChecked)}
          @click=${() => void this.run(() => changeItem(it.id, { revision: it.revision, min: b.min, max: b.max, step: b.step, name_he: b.nameHe.trim(),
            name_en: b.nameEn.trim(), ...(relayAsk ? { relay_ack: true } : {}) }), tr('נשמר.'),
          { refused: (err) => this.askRelay(err), saved: () => { this.boundRelayChecked = false; } })}>${tr('לשמור')}</sw-button>` : nothing}` : nothing}
      <sw-button slot="footer" @click=${() => (this.openId = '')}>${tr('סגירה')}</sw-button>
    </sw-dialog>`;
  }

  // ------------------------------------------------------------------ exposing

  private async openExpose() {
    this.note = '';
    this.dialogNote = '';
    this.exposing = true;
    this.exposeStep = 'what';
    this.draft = { ...EMPTY };
    this.preview = null;
    this.relayChecked = false;
    this.candidates = null;
    try {
      const r = await listCandidates(this.buildingId);
      this.candidates = openCandidates(r.candidates);
      const first = this.candidates[0];
      if (first) this.pickSchedule(first.schedule_id);
    } catch (err) {
      this.candidates = [];
      this.dialogNote = describeError(err);
    }
  }

  private candidate(): TenantCommitteeCandidate | undefined {
    return this.candidates?.find((c) => c.schedule_id === this.draft.schedule);
  }

  private pickSchedule(id: string) {
    const c = this.candidates?.find((x) => x.schedule_id === id);
    const slot = c?.slots[0]?.index ?? 0;
    this.draft = { ...this.draft, schedule: id, nameHe: this.draft.nameHe || '' };
    this.pickSlot(slot, c);
  }

  private pickSlot(slot: number, c = this.candidate()) {
    const fields = fieldsOf(c, slot);
    this.draft = { ...this.draft, slot, field: fields[0] ?? '' };
    this.resetBound();
  }

  private pickField(field: ValueField) {
    this.draft = { ...this.draft, field };
    this.resetBound();
  }

  private current(): number | undefined {
    const s = this.candidate()?.slots.find((x) => x.index === this.draft.slot);
    return this.draft.field ? s?.values[this.draft.field] : undefined;
  }

  private resetBound() {
    const cur = this.current();
    if (cur === undefined || !this.draft.field) return;
    const b = defaultBound(this.draft.field, cur);
    this.draft = { ...this.draft, ...b };
    this.preview = null;
  }

  private slotText(c: TenantCommitteeCandidate, index: number): string {
    const v = c.slots.find((s) => s.index === index)?.values ?? {};
    const span = typeof v.start === 'number' ? `${clock(v.start)}${typeof v.stop === 'number' ? `–${clock(v.stop)}` : ''}` : '';
    return tr('רצועה {n}', { n: index + 1 }) + (span ? ` · ${span}` : '');
  }

  private body() {
    const d = this.draft;
    return { building_id: this.buildingId, schedule_id: d.schedule, slot_index: d.slot, field: d.field as ValueField, min: d.min, max: d.max, step: d.step };
  }

  private async check() {
    this.busy = true;
    this.dialogNote = '';
    try {
      this.preview = await previewItem(this.body());
      this.relayChecked = false;
      this.exposeStep = 'check';
    } catch (err) {
      this.dialogNote = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private async expose() {
    const p = this.preview;
    if (!p) return;
    this.busy = true;
    this.dialogNote = '';
    try {
      // TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750: the server refuses a relay schedule's exposure without the administrator's confirmation
      await exposeItem({ ...this.body(), name_he: this.draft.nameHe.trim(), name_en: this.draft.nameEn.trim(), base_revision: p.revision,
        relay_ack: needsRelayConfirm(p.warnings) && this.relayChecked });
      this.exposing = false;
      this.note = tr('הפריט נחשף לוועד.');
      this.first = 0;
    } catch (err) {
      this.dialogNote = describeError(err);
      if (err instanceof ApiError && err.code === 'schedule_changed') { this.exposeStep = 'bound'; this.preview = null; }
    } finally {
      this.busy = false;
      await this.load();
    }
  }

  private whatStep() {
    const list = this.candidates;
    if (list === null) return html`<sw-state-panel state="loading" compact></sw-state-panel>`;
    const c = this.candidate();
    const fields = fieldsOf(c, this.draft.slot);
    return html`${list.length ? html`
        <sw-field label=${tr('תזמון')}><sw-dropdown dd-size="sm" block data-pick-schedule label=${tr('תזמון')} .value=${this.draft.schedule}
          .items=${list.map((x) => ({ id: x.schedule_id, label: x.name || tr('תזמון בלי שם'), note: !x.enabled ? tr('כבוי') : x.sensitive ? tr('רגיש') : undefined }))}
          @change=${(e: CustomEvent<DropdownChange>) => this.pickSchedule(e.detail.id)}></sw-dropdown></sw-field>
        ${c && c.slots.length > 1 ? html`<sw-field label=${tr('רצועת זמן')}><sw-dropdown dd-size="sm" block data-pick-slot label=${tr('רצועת זמן')} .value=${String(this.draft.slot)}
          .items=${c.slots.map((s) => ({ id: String(s.index), label: this.slotText(c, s.index) }))}
          @change=${(e: CustomEvent<DropdownChange>) => this.pickSlot(Number(e.detail.id))}></sw-dropdown></sw-field>`
          : c ? html`<p class="hint num" data-one-slot>${this.slotText(c, this.draft.slot)}</p>` : nothing}
        ${fields.length ? html`<sw-field label=${tr('מה הוועד ישנה')}><sw-segmented size="sm" block label=${tr('מה הוועד ישנה')} value=${this.draft.field} data-pick-field
          .options=${fields.map((f) => ({ value: f, label: fieldText(f), attrs: { 'data-field': f } }))}
          @change=${(e: CustomEvent<SegmentedChange>) => this.pickField(String(e.detail.value) as ValueField)}></sw-segmented></sw-field>` : nothing}`
      : html`<sw-state-panel icon="calendar" state="empty" compact data-no-candidates heading=${tr('אין תזמון שאפשר לחשוף')}
          hint=${tr('תזמון שכבר חשוף לא מוצע שוב.')}></sw-state-panel>`}
      <p class="hint" data-never-offered>${tr('לא מוצעים כאן לעולם תזמונים של אזעקה, צופר, מנעול, סקריפט, סצנה או משתנה עזר.')}</p>`;
  }

  private boundStep() {
    const d = this.draft;
    const cur = this.current() ?? 0;
    const problem = d.field ? boundProblem(d.field, d.min, d.max, d.step, cur) : 'range';
    return html`<p class="num" data-current>${tr('{field} עכשיו: {value}', { field: fieldText(d.field || 'start'), value: valueText(kindOf(d.field || 'start'), cur) })}</p>
      ${this.boundFields(d.field || 'start', { min: d.min, max: d.max, step: d.step, nameHe: d.nameHe, nameEn: d.nameEn },
        (next) => { this.draft = { ...this.draft, ...next }; this.preview = null; })}
      ${problem ? html`<p class="err" data-bound-problem=${problem}>${PROBLEM_WORDS[problem]()}</p>` : nothing}`;
  }

  private checkStep() {
    const p = this.preview;
    if (!p) return nothing;
    const d = this.draft;
    const kind = kindOf(d.field || 'start');
    const warns = orderedWarnings(p.warnings);
    return html`<p class="num" data-preview-summary>${tr('{name}: {field}, עכשיו {value}. הוועד יוכל לבחור בין {min} ל־{max}, בקפיצות של {step} דקות.', {
        name: d.nameHe.trim() || p.name, field: fieldText(d.field || 'start'), value: valueText(kind, p.current), min: valueText(kind, d.min), max: valueText(kind, d.max), step: d.step })}</p>
      <p class=${p.sensitive ? 'note' : 'hint'} data-preview-approval=${p.sensitive ? 'always' : 'mode'}>${p.sensitive
        ? tr('כל שינוי ימתין לאישור מנהל.')
        : tr('שינוי בתוך הגבולות יבוצע בלי אישור, אלא אם הבניין מוגדר לאישור.')}</p>
      ${warns.length ? html`<ul class="warns" data-preview-warnings>${warns.map((w) => {
        const t = warningText(w);
        return html`<li class="warn" data-warning=${w}><sw-icon name=${w === 'disabled' ? 'pause' : w === 'other_building' ? 'building' : w === 'door' ? 'door' : 'warning'} size="16"></sw-icon>
          <div><b>${t.title}</b><span>${t.body}</span></div></li>`;
      })}</ul>` : html`<p class="hint" data-preview-clean>${tr('אין אזהרות לתזמון הזה.')}</p>`}
      ${needsRelayConfirm(p.warnings) ? html`<sw-checkbox data-relay-confirm .checked=${live(this.relayChecked)}
        label=${relayLabel()}
        @change=${(e: CustomEvent<{ checked: boolean }>) => (this.relayChecked = e.detail.checked)}></sw-checkbox>` : nothing}`;
  }

  private exposeDialog() {
    if (!this.exposing) return nothing;
    const st = this.exposeStep;
    const d = this.draft;
    const cur = this.current();
    const boundOk = !!d.field && cur !== undefined && !boundProblem(d.field, d.min, d.max, d.step, cur) && !!d.nameHe.trim();
    const relayOk = !needsRelayConfirm(this.preview?.warnings) || this.relayChecked;
    const names: Record<ExposeStep, string> = { what: tr('מה'), bound: tr('גבולות ושם'), check: tr('בדיקה') };
    return html`<sw-dialog open heading=${tr('חשיפת ערך לוועד')} @close=${() => (this.exposing = false)} data-expose-dialog data-step=${st}>
      <div class="form">
        <ol class="steps" aria-label=${tr('שלבים')}>${(['what', 'bound', 'check'] as const).map((s, i) => html`<li aria-current=${s === st ? 'step' : nothing}>${i + 1}. ${names[s]}</li>`)}</ol>
        ${st === 'what' ? this.whatStep() : st === 'bound' ? this.boundStep() : this.checkStep()}
        ${this.dialogNote ? html`<p class="err" role="alert" data-dialog-note>${this.dialogNote}</p>` : nothing}
      </div>
      ${st === 'what' ? html`<sw-button slot="footer" variant="primary" data-next ?disabled=${!d.schedule || !d.field}
          @click=${() => { this.dialogNote = ''; this.exposeStep = 'bound'; }}>${tr('המשך')}</sw-button>` : nothing}
      ${st === 'bound' ? html`<sw-button slot="footer" data-back @click=${() => { this.dialogNote = ''; this.exposeStep = 'what'; }}>${tr('חזרה')}</sw-button>
        <sw-button slot="footer" variant="primary" data-check ?disabled=${this.busy || !boundOk} @click=${() => void this.check()}>${tr('לבדיקה')}</sw-button>` : nothing}
      ${st === 'check' ? html`<sw-button slot="footer" data-back @click=${() => { this.dialogNote = ''; this.exposeStep = 'bound'; }}>${tr('חזרה')}</sw-button>
        <sw-button slot="footer" variant="primary" data-expose-run ?disabled=${this.busy || !relayOk} @click=${() => void this.expose()}>${tr('לחשוף לוועד')}</sw-button>` : nothing}
      ${st === 'what' ? html`<sw-button slot="footer" @click=${() => (this.exposing = false)}>${tr('ביטול')}</sw-button>` : nothing}
    </sw-dialog>`;
  }

  // ------------------------------------------------------------------

  render() {
    if (this.error && !this.items) return html`<sw-state-panel state="error" compact heading=${tr('לא ניתן לטעון את הפריטים')} hint=${this.error}
      actionLabel=${tr('נסה שוב')} @action=${() => void this.load()}></sw-state-panel>`;
    const items = this.items;
    if (!items) return html`<sw-state-panel state="loading" compact></sw-state-panel>`;
    const pages = Math.max(1, Math.ceil(items.length / this.rows));
    const page = Math.min(pageAfter(this.first, 1, this.rows) + 1, pages);
    const shown = items.slice((page - 1) * this.rows, page * this.rows);
    const waiting = waitingCount(items);
    return html`<div class="bar">
        <span class="count" data-items-count>${items.length === 1 ? tr('פריט אחד') : tr('{n} פריטים', { n: items.length })}${waiting ? ` · ${tr('{n} ממתינים לאישור', { n: waiting })}` : ''}</span>
        <span class="grow"></span>
        ${this.can.expose ? html`<sw-button size="sm" icon="plus" data-expose ?disabled=${this.busy} @click=${() => void this.openExpose()}>${tr('לחשוף ערך')}</sw-button>` : nothing}
      </div>
      ${this.note ? html`<p class="note" role="status" data-items-note>${this.note}</p>` : nothing}
      ${items.length ? html`<ul data-item-list>${shown.map((it) => this.row(it))}</ul>
        ${pages > 1 ? html`<sw-pager data-item-pager .page=${page} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => (this.first = (e.detail.page - 1) * this.rows)}></sw-pager>` : nothing}`
        : html`<sw-state-panel icon="lock" state="empty" compact data-items-state="empty" heading=${tr('אין פריטים חשופים')}
          hint=${this.can.expose ? tr('אפשר לחשוף שעה או משך של תזמון, בגבולות שתקבעו.') : tr('פריט שמנהל המערכת יחשוף יופיע כאן, עם הגבולות שלו.')}></sw-state-panel>`}
      ${this.itemDialog()}${this.exposeDialog()}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tenants-committee-items': TenantsCommitteeItems;
  }
}

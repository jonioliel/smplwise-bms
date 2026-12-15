import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { countHtml } from '../i18n/count-html';
import { live } from 'lit/directives/live.js';
import '../components/sw-dropdown';
import type { DropdownChange } from '../components/sw-dropdown';
import '../components/sw-button';
import '../components/sw-dialog';
import '../components/sw-field';
import '../components/sw-icon';
import { ApiError, describeError } from '../api/client';
import {
  actionOutcome,
  cancelIntercomCardCapture,
  confirmIntercomCardCapture,
  getIntercomCardCapture,
  getIntercomCardReaders,
  startIntercomCardCapture,
  type IntercomCapture,
  type IntercomEditorContext,
  type IntercomEditorPerson,
} from '../api/intercom';
import { t } from './wiskey-format';
import { tr } from '../i18n/msg/wiskey';

type Step = 'choose' | 'confirm' | 'session' | 'confirm_save' | 'start_unknown';
type Busy = '' | 'readers' | 'start' | 'cancel' | 'save';

/** How long the reader waits for a card: WisKey's collector request has a 30 s device deadline (client/capture.py;
 * WisKey's own copy says "up to 30 seconds"). The 120 s session lifetime is separate; the server's own remaining
 * times drive the countdowns once a status arrived. */
const COLLECT_S = 30;
const POLL_ACTIVE_MS = 1000; // WisKey's panel: every 1000 ms while preparing / waiting
const POLL_CAPTURED_MS = 3000; // a collected card waiting for approval: only its TTL runs (and the backend wants to know the dialog is still open)
const POLL_RETRY_MS = 2000;
const ACTIVE = new Set(['preparing', 'waiting', 'captured', 'applying']);
const CANCELLABLE = new Set(['preparing', 'waiting', 'captured']);

/** WisKey `clearCapture()`'s cancel, awaited, sent ONCE. CR-036 S11 (owner decision 2026-10-12): no write is retried
 * automatically - a cancel is an UNKNOWN_EFFECT command, and one whose answer was lost may well have been carried out. A
 * session nobody follows any more is cancelled by the backend itself after its idle limit (services/intercom_capture.py
 * ABANDON_S), so a cancel that did not get through still ends. Runs after the dialog is gone too. */
async function cancelSession(sessionId: string): Promise<void> {
  try {
    await cancelIntercomCardCapture(sessionId);
  } catch {
    /* not retried: the backend's idle cancel ends a session the dialog no longer follows */
  }
}

/** A WisKey error code in WisKey's own words when its i18n has them, else the backend's message. */
function wiskeyText(err: unknown): string {
  const code = err instanceof ApiError ? (err.body?.details?.wiskey_code as string | undefined) : undefined;
  const own = code ? t(code) : '';
  return code && own !== code.replaceAll('_', ' ') ? own : describeError(err);
}

/**
 * WisKey tab: reading a card from a station's reader into the person editor (CR-005 phase 2, slice A2,
 * `access.cards.capture` + `access.people.manage`). Ported from the owner's WisKey panel - `openCapture()`,
 * `readCaptureCapabilities()`, `startCapture()`, `pollCapture()`, `confirmCapture()`, `clearCapture()` and the dialog's
 * `captureBody()` / `captureFooter()` (panel.ts:1432-1630) with WisKey's Hebrew copy - over the SMPLWISE backend, which
 * owns the session for this SMPLWISE user, follows it on WisKey and serves this dialog its own copy.
 *
 * Deliberate differences, as CR-005 asks for physical actions: an explicit confirmation step before the reader is put
 * into collection mode (WisKey starts at once), a live countdown of WisKey's own limits, and honest end states WisKey's
 * panel has no text for - cancelled, expired, a start or a cancel whose outcome is unknown (the reader may still be
 * collecting until WisKey's timeout). As in WisKey, the collected card is shown masked only (the number never leaves
 * WisKey) and nothing is added to the person until the administrator approves it; the approval itself is WisKey's
 * `cards/capture_confirm`, which stores the card and asks for the stations' sync.
 */
@customElement('wiskey-card-capture')
export class WiskeyCardCapture extends LitElement {
  @property({ attribute: false }) person!: IntercomEditorPerson;
  @property({ attribute: false }) stations: IntercomEditorContext['stations'] = [];

  @state() private step: Step = 'choose';
  @state() private station = '';
  @state() private readers: number[] | null = null;
  @state() private reader = 0;
  @state() private busy: Busy = '';
  @state() private capture: IntercomCapture | null = null;
  @state() private label = '';
  @state() private error = '';
  @state() private errorCode = '';
  @state() private outcome: '' | 'not_sent' | 'refused' | 'unknown' = '';
  @state() private holdUntil = 0; // after a start with an unknown outcome: until when the reader may be collecting (ms, performance clock)
  @state() private now = performance.now();
  private receivedAt = performance.now();
  private epoch = 0;
  private pollTimer = 0;
  private tickTimer = 0;

  connectedCallback() {
    super.connectedCallback();
    const first = this.usable()[0]?.id ?? '';
    this.station = first;
    if (first) void this.readReaders(first);
    this.tickTimer = window.setInterval(() => (this.now = performance.now()), 250);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.clearInterval(this.tickTimer);
    this.clear(); // WisKey clearCapture(): leaving the dialog stops HA-side collection
  }

  /** WisKey offers the stations that are online and have a managed lock (`lock_enabled && online`). */
  private usable() {
    return this.stations.filter((s) => s.lock_enabled && s.online);
  }

  /** WisKey `clearCapture()`: forget the session and cancel it on WisKey when it is still running (fire and forget). */
  private clear() {
    this.epoch++;
    window.clearTimeout(this.pollTimer);
    const c = this.capture;
    this.capture = null;
    if (c && CANCELLABLE.has(c.state)) void cancelSession(c.session_id);
  }

  private setError(text: string, code = '', outcome: '' | 'not_sent' | 'refused' | 'unknown' = '') {
    this.error = text;
    this.errorCode = code;
    this.outcome = outcome;
  }

  // ------------------------------------------------------------------ WisKey readCaptureCapabilities()

  private async readReaders(station: string) {
    this.clear();
    this.step = 'choose';
    this.station = station;
    this.readers = null;
    this.reader = 0;
    this.setError('');
    if (!station) return;
    const epoch = this.epoch;
    this.busy = 'readers';
    try {
      const r = await getIntercomCardReaders(station);
      if (epoch !== this.epoch) return;
      if (r.readers) {
        this.readers = r.readers.readers;
        this.reader = r.readers.readers[0] ?? 0;
      } else {
        const code = r.last_error ?? r.state;
        this.setError(t(code) !== code.replaceAll('_', ' ') ? t(code) : tr('לא ניתן לקרוא את יכולות הקורא ({code}).', { code }), code);
      }
    } catch (err) {
      if (epoch === this.epoch) this.setError(describeError(err), err instanceof ApiError ? err.code : 'error');
    } finally {
      if (epoch === this.epoch) this.busy = '';
    }
  }

  // ------------------------------------------------------------------ WisKey startCapture() - behind a confirmation step

  private async start() {
    if (this.busy || !this.station || !this.readers?.length) return;
    const epoch = ++this.epoch;
    this.busy = 'start';
    this.setError('');
    try {
      const r = await startIntercomCardCapture(this.person.id, this.station, this.reader, this.person.revision ?? 0);
      if (epoch !== this.epoch) {
        if (r.capture) void cancelSession(r.capture.session_id); // the dialog was left meanwhile (WisKey does the same)
        return;
      }
      this.show(r.capture);
      this.step = 'session';
    } catch (err) {
      if (epoch !== this.epoch) return;
      const outcome = actionOutcome(err);
      if (outcome === 'unknown') {
        const wait = err instanceof ApiError ? Number(err.body?.details?.retry_after_s) : NaN;
        this.holdUntil = performance.now() + (Number.isFinite(wait) && wait > 0 ? wait : 120) * 1000;
        this.step = 'start_unknown';
        this.setError(describeError(err), err instanceof ApiError ? err.code : 'error', 'unknown');
      } else {
        this.step = 'choose';
        this.setError(wiskeyText(err), err instanceof ApiError ? err.code : 'error', outcome);
      }
    } finally {
      if (epoch === this.epoch) this.busy = '';
    }
  }

  private show(capture: IntercomCapture | null) {
    this.capture = capture;
    this.receivedAt = performance.now();
    window.clearTimeout(this.pollTimer);
    if (capture && ACTIVE.has(capture.state) && capture.state !== 'applying') {
      const epoch = this.epoch;
      this.pollTimer = window.setTimeout(() => void this.poll(epoch), capture.state === 'captured' ? POLL_CAPTURED_MS : POLL_ACTIVE_MS);
    }
  }

  // ------------------------------------------------------------------ WisKey pollCapture() (the SMPLWISE backend's copy)

  private async poll(epoch: number) {
    const id = this.capture?.session_id;
    if (!id || epoch !== this.epoch) return;
    try {
      const r = await getIntercomCardCapture(id);
      if (epoch !== this.epoch || this.busy === 'save' || this.busy === 'cancel') return;
      this.show(r.capture);
    } catch (err) {
      if (epoch !== this.epoch) return;
      if (err instanceof ApiError && err.code === 'intercom_capture_not_found') {
        this.capture = this.capture ? { ...this.capture, state: 'lost', active: false, card: null } : null;
        this.setError(t('capture_not_found'), err.code);
        return;
      }
      this.pollTimer = window.setTimeout(() => void this.poll(epoch), POLL_RETRY_MS); // a network blip: the session runs on
    }
  }

  // ------------------------------------------------------------------ cancel / again / close

  private async cancel() {
    const c = this.capture;
    if (!c || !CANCELLABLE.has(c.state) || this.busy) return;
    this.busy = 'cancel';
    window.clearTimeout(this.pollTimer);
    const epoch = this.epoch;
    try {
      const r = await cancelIntercomCardCapture(c.session_id);
      if (epoch !== this.epoch) return;
      this.setError('');
      this.show(r.capture);
    } catch (err) {
      if (epoch !== this.epoch) return;
      const view = err instanceof ApiError ? (err.body?.details?.capture as IntercomCapture | undefined) : undefined;
      const outcome = actionOutcome(err);
      this.setError(outcome === 'unknown' ? tr('לא ידוע אם הביטול התקבל: {error}', { error: describeError(err) }) : wiskeyText(err), err instanceof ApiError ? err.code : 'error', outcome);
      this.show(view ?? c);
    } finally {
      if (epoch === this.epoch) this.busy = '';
    }
  }

  /** WisKey "Collect another card": cancel what runs, read the capabilities again. */
  private again() {
    void this.readReaders(this.station);
  }

  private close() {
    if (this.busy === 'save') {
      this.requestUpdate(); // the approval is in flight and its answer must be seen: the dialog opens again
      return;
    }
    this.clear();
    this.dispatchEvent(new CustomEvent('capture-close', { bubbles: true, composed: true }));
  }

  // ------------------------------------------------------------------ WisKey confirmCapture()

  private async save() {
    const c = this.capture;
    if (!c || c.state !== 'captured' || this.busy) return;
    this.busy = 'save';
    window.clearTimeout(this.pollTimer);
    const epoch = this.epoch;
    try {
      const r = await confirmIntercomCardCapture(c.session_id, this.label);
      this.capture = r.capture;
      this.dispatchEvent(new CustomEvent('capture-saved', { detail: { person: r.person, note: r.note }, bubbles: true, composed: true }));
    } catch (err) {
      if (epoch !== this.epoch) return;
      const view = err instanceof ApiError ? (err.body?.details?.capture as IntercomCapture | undefined) : undefined;
      const outcome = actionOutcome(err);
      this.step = 'session';
      if (outcome === 'unknown') {
        this.setError(`${t('capture_state_unconfirmed')} (${describeError(err)})`, err instanceof ApiError ? err.code : 'error', 'unknown');
        this.show(view ?? { ...c, state: 'unconfirmed', active: false, card: null });
      } else {
        this.setError(wiskeyText(err), err instanceof ApiError ? err.code : 'error', outcome);
        this.show(view ?? c);
      }
    } finally {
      this.busy = '';
    }
  }

  // ------------------------------------------------------------------ render

  private remaining(value: number | null | undefined): number {
    if (value === null || value === undefined) return 0;
    return Math.max(0, Math.ceil(value - (this.now - this.receivedAt) / 1000));
  }

  private stationName(id: string) {
    return this.stations.find((s) => s.id === id)?.name ?? id;
  }

  render() {
    const c = this.capture;
    const state = this.step === 'session' || this.step === 'confirm_save' ? (c?.state ?? 'preparing') : this.step;
    return html`<sw-dialog
      .open=${live(true)}
      heading=${t('capture_card')}
      subheading=${[this.person.display_name, this.person.employee_no].filter(Boolean).join(' · ')}
      data-wiskey-capture
      data-wiskey-capture-step=${this.step}
      data-wiskey-capture-state=${state}
      @close=${() => this.close()}
    >
      ${this.step === 'choose' ? this.renderChoose() : nothing}
      ${this.step === 'confirm' ? this.renderConfirm() : nothing}
      ${this.step === 'start_unknown' ? this.renderStartUnknown() : nothing}
      ${(this.step === 'session' || this.step === 'confirm_save') && c ? this.renderSession(c) : nothing}
      ${this.error && this.step !== 'start_unknown' ? html`<p class="note ${this.outcome === 'unknown' ? 'warn' : 'err'}" role="alert" data-wiskey-capture-error=${this.errorCode} data-wiskey-capture-outcome=${this.outcome}>${this.error}</p>` : nothing}
      <p class="muted">${t('capture_limits')}</p>
      <div slot="footer" class="footer">${this.renderFooter()}</div>
    </sw-dialog>`;
  }

  private renderChoose() {
    const usable = this.usable();
    return html`<p class="muted">${t('capture_hint')}</p>
      <div class="grid2">
        <sw-field label=${t('station')}>
          <sw-dropdown block data-wiskey-capture-station label=${t('station')} placeholder=${t('select_station')} .value=${this.station}
            .items=${usable.map((s) => ({ id: s.id, label: s.name }))} ?inert=${this.busy === 'start'} aria-disabled=${(this.busy === 'start') ? 'true' : nothing} style=${(this.busy === 'start') ? 'opacity: var(--sw-disabled-opacity)' : ''}
            @change=${(e: CustomEvent<DropdownChange>) => void this.readReaders(e.detail.id)}></sw-dropdown>
        </sw-field>
        <sw-field label=${t('capture_reader')}>
          <sw-dropdown block label=${t('capture_reader')} data-wiskey-capture-reader .value=${String(this.reader)}
            .items=${(this.readers ?? []).map((id) => ({ id: String(id), label: id === 0 ? t('capture_default_reader') : String(id) }))} ?inert=${!this.readers?.length} aria-disabled=${(!this.readers?.length) ? 'true' : nothing} style=${(!this.readers?.length) ? 'opacity: var(--sw-disabled-opacity)' : ''}
            @change=${(e: CustomEvent<DropdownChange>) => (this.reader = Number(e.detail.id))}></sw-dropdown>
        </sw-field>
      </div>
      ${usable.length ? nothing : html`<p class="note err" data-wiskey-capture-no-station>${tr('אין כרגע אינטרקום מחובר עם מנעול מנוהל שאפשר לקרוא בו כרטיס.')}</p>`}
      <p role="status" data-wiskey-capture-status>${this.busy === 'readers' ? t('loading') : t('capture_state_choose')}</p>`;
  }

  private renderConfirm() {
    const name = this.stationName(this.station);
    return html`<div class="confirm" data-wiskey-capture-confirm-step>
      <p><b>${tr('להפעיל את קורא הכרטיסים בעמדה {station}?', { station: name })}</b></p>
      <p>${tr('הקורא בעמדה ייכנס עכשיו למצב קריאת כרטיס, לעד {n} שניות.', { n: COLLECT_S })} ${tr('בקשו מ־')}<b>${this.person.display_name}</b> ${tr('(או ממי שמחזיק את הכרטיס) לעמוד ליד העמדה ולהצמיד')} <b>${tr('כרטיס אחד')}</b> ${tr('לקורא כשתופיע כאן ההנחיה "הצמד כעת כרטיס".')}</p>
      <p>${tr('המספר שנקרא יוצג כאן ממוסך, ורק אחרי אישורכם הוא יתווסף למשתמש ויסונכרן לתחנות שלו.')} ${t('capture_hint').split('. ').slice(-1)[0]}</p>
      <p class="muted">${tr('הפעולה נרשמת ביומן הביקורת של Arx בשמך.')}</p>
    </div>`;
  }

  private renderStartUnknown() {
    const left = Math.max(0, Math.ceil((this.holdUntil - this.now) / 1000));
    return html`<div class="note warn" role="alert" data-wiskey-capture-error=${this.errorCode} data-wiskey-capture-outcome="unknown">
      <sw-icon name="warning" size=${16}></sw-icon>
      <span>${tr('לא ידוע אם הקורא נכנס למצב קריאה.')} ${this.error}</span>
    </div>
    <p data-wiskey-capture-countdown=${left}>${left > 0 ? tr('ייתכן שהקורא בעמדה {station} ממתין לכרטיס עוד עד {n} שניות (עד שיפוג זמן הקריאה). שום כרטיס לא יתווסף בלי אישורכם.', { station: this.stationName(this.station), n: left }) : tr('זמן הקריאה הסתיים. אפשר לנסות שוב.')}</p>`;
  }

  private renderSession(c: IntercomCapture) {
    const collecting = c.state === 'preparing' || c.state === 'waiting';
    const collectLeft = this.remaining(c.collect_remaining_s);
    const sessionLeft = this.remaining(c.session_remaining_s);
    const targets = this.person.stations.filter((s) => s.enabled).map((s) => this.stationName(s.station_id));
    return html`<div class="session">
      <p class="muted">${t('station')}: <b>${c.station_name ?? this.stationName(c.station_id)}</b> · ${t('capture_reader')}: ${c.reader_id === 0 ? t('capture_default_reader') : c.reader_id}</p>
      <p role="status" class="status ${collecting ? 'live' : ''}" data-wiskey-capture-status>
        ${collecting ? html`<span class="pulse" aria-hidden="true"></span>` : nothing}${this.stateText(c)}
      </p>
      ${collecting ? html`<p data-wiskey-capture-countdown=${collectLeft}>${tr('זמן שנותר לקריאה:')} ${countHtml(collectLeft, tr('שניות'), (v) => html`<b>${v}</b>`)}</p>` : nothing}
      ${c.state === 'error' && c.error ? html`<p class="note err" data-wiskey-capture-wiskey-error=${c.error}>${t(c.error)}</p>` : nothing}
      ${c.card && (c.state === 'captured' || c.state === 'applying')
        ? html`<div class="card" data-wiskey-capture-card>
              <bdi data-ltr>${c.card.masked_number}</bdi>${c.card.technology ? html`<span> · <bdi>${c.card.technology}</bdi></span>` : nothing}
            </div>
            <sw-field label=${t('card_label')}>
              <input maxlength="64" data-wiskey-capture-label .value=${live(this.label)} ?disabled=${this.step === 'confirm_save' || this.busy === 'save'} @input=${(e: Event) => (this.label = (e.target as HTMLInputElement).value)} />
            </sw-field>
            <p class="muted">${t('capture_targets')}: ${targets.join(', ') || t('csv_no_stations')}</p>
            ${c.state === 'captured' ? html`<p class="muted" data-wiskey-capture-session-left=${sessionLeft}>${tr('הכרטיס ממתין לאישור עוד {n} שניות; אחר כך הקריאה נמחקת.', { n: sessionLeft })}</p>` : nothing}`
        : nothing}
      ${this.step === 'confirm_save' && c.state === 'captured'
        ? html`<div class="note info" data-wiskey-capture-save-prompt>${t('capture_confirm_prompt').replace('{name}', this.person.display_name)} ${tr('הכרטיס יישמר ויפתח את הדלתות שהמשתמש משויך אליהן.')}</div>`
        : nothing}
      ${c.reader_may_be_collecting && !collecting
        ? html`<p class="note warn" data-wiskey-capture-maybe-collecting>${tr('ייתכן שהקורא בעמדה עדיין במצב קריאה עד שיפוג הזמן (עד {n} שניות; זמן ההמתנה של הקורא עצמו נקבע בקושחה). שום כרטיס לא יתווסף בלי אישורכם.', { n: sessionLeft })}</p>`
        : nothing}
    </div>`;
  }

  private stateText(c: IntercomCapture): string {
    switch (c.state) {
      case 'cancel_unknown':
        return c.reason === 'abandoned' ? `${t('capture_state_abandoned')} ${tr('לא ידוע אם הביטול התקבל.')}` : tr('לא ידוע אם הביטול התקבל.');
      case 'unconfirmed':
        return t('capture_state_unconfirmed');
      case 'cancelled':
      case 'lost':
        return c.reason === 'abandoned' ? t('capture_state_abandoned') : t(`capture_state_${c.state}`);
      default:
        return t(`capture_state_${c.state}`);
    }
  }

  private renderFooter() {
    const c = this.capture;
    const busy = this.busy;
    const closeButton = html`<sw-button variant="ghost" data-wiskey-capture-close ?disabled=${busy === 'save'} @click=${() => this.close()}>${t('close')}</sw-button>`;
    if (this.step === 'choose') {
      return html`${closeButton}<sw-button variant="primary" data-wiskey-capture-next ?disabled=${!!busy || !this.station || !this.readers?.length} @click=${() => { this.setError(''); this.step = 'confirm'; }}>${tr('המשך')}</sw-button>`;
    }
    if (this.step === 'confirm') {
      return html`<sw-button variant="ghost" data-wiskey-capture-back ?disabled=${busy === 'start'} @click=${() => (this.step = 'choose')}>${tr('חזרה')}</sw-button>
        <sw-button variant="primary" icon="wifi" data-wiskey-capture-start ?disabled=${busy === 'start'} @click=${() => void this.start()}>${busy === 'start' ? t('wait') : t('capture_start')}</sw-button>`;
    }
    if (this.step === 'start_unknown') {
      return html`${closeButton}<sw-button data-wiskey-capture-again @click=${() => this.again()}>${t('capture_again')}</sw-button>`;
    }
    if (!c) return closeButton;
    if (this.step === 'confirm_save') {
      return html`<sw-button variant="ghost" data-wiskey-capture-save-back ?disabled=${busy === 'save'} @click=${() => (this.step = 'session')}>${tr('חזרה')}</sw-button>
        <sw-button variant="primary" icon="check" data-wiskey-capture-save-confirm ?disabled=${busy === 'save' || c.state !== 'captured'} @click=${() => void this.save()}>${busy === 'save' ? t('wait') : t('capture_save')}</sw-button>`;
    }
    const cancel = CANCELLABLE.has(c.state)
      ? html`<sw-button variant="danger" data-wiskey-capture-cancel ?disabled=${!!busy} @click=${() => void this.cancel()}>${busy === 'cancel' ? t('wait') : tr('ביטול הקריאה')}</sw-button>`
      : nothing;
    const again = ['error', 'captured', 'cancelled', 'expired', 'lost', 'closed', 'revoked'].includes(c.state)
      ? html`<sw-button data-wiskey-capture-again ?disabled=${!!busy} @click=${() => this.again()}>${t('capture_again')}</sw-button>`
      : nothing;
    const save = c.state === 'captured' ? html`<sw-button variant="primary" icon="check" data-wiskey-capture-save ?disabled=${!!busy} @click=${() => { this.setError(''); this.step = 'confirm_save'; }}>${t('capture_save')}</sw-button>` : nothing;
    const reload = c.state === 'unconfirmed'
      ? html`<sw-button icon="refresh" data-wiskey-capture-reload @click=${() => { this.clear(); this.dispatchEvent(new CustomEvent('capture-reload', { bubbles: true, composed: true })); }}>${tr('טען מחדש את הרשומה')}</sw-button>`
      : nothing;
    return html`${closeButton}${cancel}${again}${reload}${save}`;
  }

  static styles = css`
    .grid2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px 10px;
    }
    @media (max-width: 480px) {
      .grid2 {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    p {
      margin: 0;
      font-size: var(--sw-fs-sm);
    }
    .muted {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .session,
    .confirm {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .status {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .pulse {
      inline-size: 10px;
      block-size: 10px;
      border-radius: 50%;
      background: var(--sw-accent, var(--sw-success));
      animation: pulse 1.2s ease-in-out infinite;
      flex: none;
    }
    @keyframes pulse {
      0%,
      100% {
        opacity: 0.3;
      }
      50% {
        opacity: 1;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .pulse {
        animation: none;
      }
    }
    /* R5-SECURITY: the read card number is the dialog's display figure - 26/800 tabular in a well */
    .card {
      font-size: var(--sw-fs-3xl);
      font-weight: 800;
      letter-spacing: 0.04em;
      font-variant-numeric: tabular-nums;
      color: var(--sw-heading, var(--sw-text));
      padding: 12px 16px;
      border: 1px solid transparent;
      border-radius: var(--sw-r-lg);
      background: var(--sw-surface-2);
    }
    .status {
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading, var(--sw-text));
    }
    [data-ltr] {
      direction: ltr;
      unicode-bidi: isolate;
    }
    .note {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      padding: 8px 12px;
      border-radius: var(--sw-r-md);
      font-size: var(--sw-fs-sm);
    }
    .note > span {
      flex: 1 1 200px;
    }
    .note.info {
      background: var(--sw-surface-2);
      color: var(--sw-text-2);
    }
    .note.warn {
      background: var(--sw-stale-soft);
      color: var(--sw-text);
    }
    .note.err {
      background: var(--sw-danger-soft);
      color: var(--sw-danger);
    }
    .footer {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 8px;
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    'wiskey-card-capture': WiskeyCardCapture;
  }
}

import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import './sw-badge';
import './sw-button';
import './sw-card';
import './sw-field';
import './sw-state-panel';
import { describeError } from '../api/client';
import { dayTimeText } from '../api/day-format';
import { checkRecorderHealth, healthThresholds, recorderHealth, saveHealthThresholds, type CameraRecordingMode, type HealthState, type HealthThresholds, type RecorderHealthCard, type ThresholdsAnswer } from '../api/recorder-health';
import type { StateKind } from './sw-badge';
import { SkinController } from '../design/skin';
import { cameraHealthText, detectorOverloaded, frigateHealthFor, hoursLeftState, hoursLeftText, type FrigateHealth } from '../api/frigate';
import { he } from '../i18n/he';
import { counted } from '../i18n/core';
import { tr } from '../i18n/msg/components';
import { eventsRow } from './nvr-push-setup-logic';
import { loadPushHelp, pushHelpFailedPanel } from './recorder-push-help-lazy';
import { ltrStyles } from '../styles/fragments';

const KIND: Record<HealthState, StateKind> = { ok: 'live', warn: 'stale', error: 'offline', unknown: 'unknown', off: 'neutral' };
// HEALTH-WARN-2620: a degraded recorder (its API does not answer, its video plays) is an orange "אזהרה", a blocking one a red "תקלה"
const STATUS_TEXT: Record<HealthState, string> = { ok: tr('תקין'), warn: tr('אזהרה'), error: tr('תקלה'), unknown: tr('לא ידוע'), off: '' };

/** The thresholds the settings card edits, in screen order: key, label, unit. */
const FIELDS: { key: Exclude<keyof HealthThresholds, 'continuous_recorders' | 'camera_recording'>; label: string; unit: string }[] = [
  { key: 'offline_after_min', label: tr('מקליט נחשב מנותק אחרי'), unit: tr('דקות') },
  { key: 'recording_gap_min', label: tr('מצלמה לא מקליטה'), unit: tr('דקות') },
  { key: 'clock_drift_s', label: tr('סטיית שעון'), unit: tr('שניות') },
  { key: 'latency_ms', label: tr('תגובה איטית'), unit: tr('מ״ש') },
  { key: 'disk_fill_days', label: tr('דיסק יתמלא בתוך'), unit: tr('ימים') },
  { key: 'cert_days', label: tr('תעודה פגה בתוך'), unit: tr('ימים') },
  { key: 'recover_s', label: tr('זמן עד סגירת התראה'), unit: tr('שניות') },
  { key: 'interval_s', label: tr('בדיקה כל'), unit: tr('שניות') },
];

const names = (list: { name: string }[] | undefined) => (list ?? []).slice(0, 2).map((x) => x.name).join(', ') + ((list?.length ?? 0) > 2 ? ` +${(list?.length ?? 0) - 2}` : '');

/**
 * CR-026: הגדרות › בריאות ועבודות - one card per recorder (connection, disks, recording, cameras, clock, certificate; a part the
 * vendor does not report is not shown) and, for system.configure, the thresholds. Short values only, no explanations.
 */
@customElement('recorder-health-panel')
export class RecorderHealthPanel extends LitElement {
  readonly skin = new SkinController(this);
  /** Show the thresholds card (the host passes whether the user may change settings). */
  @property({ type: Boolean }) manage = false;
  @state() private cards: RecorderHealthCard[] | null = null;
  /** NN5-F1B: the Frigate rows per recorder id (from the card's vendor_details and the recorder's camera names). */
  @state() private frigate: Record<string, FrigateHealth | null> = {};
  @state() private error = '';
  @state() private busy = false;
  @state() private th: ThresholdsAnswer | null = null;
  @state() private draft: Partial<HealthThresholds> = {};
  @state() private saveMsg: { tone: 'ok' | 'err'; text: string } | null = null;
  /** RECORDER-PUSH-HELP-2600: the recorder whose "איך מגדירים?" dialog is open (the dialog's code loads on the first press). */
  @state() private pushHelp: RecorderHealthCard | null = null;
  /** REVIEW-2600C M2: the recorder whose "איך מגדירים?" press could not load the dialog's code ('' = none): its card says so, with a reload. */
  @state() private pushHelpFailed = '';

  connectedCallback() {
    super.connectedCallback();
    void this.load();
  }

  private async load() {
    try {
      const r = await recorderHealth();
      this.cards = r.recorders;
      void this.loadFrigate(r.recorders);
      this.error = '';
      if (this.manage && r.can_manage && !this.th) this.th = await healthThresholds();
    } catch (err) {
      this.error = describeError(err);
    }
  }

  private async loadFrigate(cards: RecorderHealthCard[]) {
    const next: Record<string, FrigateHealth | null> = {};
    await Promise.all(cards.filter((c) => c.vendor === 'frigate' && c.vendor_details).map(async (c) => {
      const free = (c.disks?.free_pct as number | null | undefined) ?? null;
      next[c.id] = await frigateHealthFor(c.id, c.vendor_details, free).catch(() => null);
    }));
    this.frigate = next;
  }

  private async check() {
    this.busy = true;
    try {
      this.cards = (await checkRecorderHealth()).recorders;
      void this.loadFrigate(this.cards);
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private async save() {
    if (!Object.keys(this.draft).length) return;
    this.busy = true;
    this.saveMsg = null;
    try {
      this.th = await saveHealthThresholds(this.draft);
      this.draft = {};
      this.saveMsg = { tone: 'ok', text: tr('נשמר') };
    } catch (err) {
      this.saveMsg = { tone: 'err', text: describeError(err) };
    } finally {
      this.busy = false;
    }
  }

  static styles = css`
    :host {
      display: block;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr));
      gap: 10px;
    }
    /* one recorder per card: the status badge in the head, a tone bar at the start edge and a faint wash when something needs attention */
    .card {
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      padding: 10px 12px;
      background: var(--sw-glass-sheen), var(--sw-surface);
      -webkit-backdrop-filter: var(--sw-glass-blur);
      backdrop-filter: var(--sw-glass-blur);
      box-shadow: var(--sw-shadow-1), inset 0 1px 0 var(--sw-highlight);
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-inline-size: 0;
      position: relative;
      overflow: hidden;
      transition: border-color var(--sw-t-state) var(--sw-ease), background var(--sw-t-state) var(--sw-ease);
    }
    .card::before {
      content: '';
      position: absolute;
      inset-block: 0;
      inset-inline-start: 0;
      inline-size: 4px;
      background: var(--sw-live);
    }
    .card[data-status='unknown']::before,
    .card[data-status='off']::before {
      background: var(--sw-unknown);
    }
    .card[data-status='error'] {
      border-color: color-mix(in srgb, var(--sw-danger) 55%, var(--sw-border));
      background: var(--sw-glass-sheen), color-mix(in srgb, var(--sw-danger) 5%, var(--sw-surface));
    }
    .card[data-status='error']::before {
      background: var(--sw-danger);
    }
    .card[data-status='warn'] {
      border-color: color-mix(in srgb, var(--sw-stale) 55%, var(--sw-border));
      background: var(--sw-glass-sheen), color-mix(in srgb, var(--sw-stale) 5%, var(--sw-surface));
    }
    .card[data-status='warn']::before {
      background: var(--sw-stale);
    }
    .hh {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-weight: var(--sw-fw-semibold);
      font-size: var(--sw-fs-sm);
      min-inline-size: 0;
    }
    .hh .nm {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .r {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 5px 0;
      border-block-start: 1px solid var(--sw-border);
      font-size: var(--sw-fs-xs);
      min-inline-size: 0;
    }
    .r .k {
      color: var(--sw-text-2);
      flex-shrink: 0;
    }
    .r .v span {
      font-variant-numeric: tabular-nums;
    }
    .r:has(.dot[data-s='error']) .v span {
      color: var(--sw-danger-text);
      font-weight: var(--sw-fw-medium);
    }
    .r:has(.dot[data-s='warn']) .v span {
      color: var(--sw-warning-text);
      font-weight: var(--sw-fw-medium);
    }
    .r .k.nm2 {
      flex-shrink: 1;
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .r.wrap .k {
      flex-shrink: 1;
    }
    .fcams > summary {
      cursor: pointer;
      padding-block: 6px 2px;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      min-block-size: 24px;
    }
    .r .v {
      display: flex;
      align-items: center;
      gap: 6px;
      min-inline-size: 0;
      text-align: end;
    }
    .r .v span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .dot {
      inline-size: 8px;
      block-size: 8px;
      border-radius: 50%;
      flex-shrink: 0;
      background: var(--sw-text-3);
    }
    .dot[data-s='ok'] {
      background: var(--sw-live);
    }
    .dot[data-s='warn'] {
      background: var(--sw-stale);
    }
    .dot[data-s='error'] {
      background: var(--sw-danger);
    }
    .dot[data-s='unknown'] {
      background: transparent;
      border: 1px dashed var(--sw-unknown);
      box-sizing: border-box;
    }
    .chk:focus-visible,
    .fcams > summary:focus-visible,
    .percam summary:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    .bar {
      display: flex;
      justify-content: flex-end;
      margin-block-end: 8px;
    }
    .err {
      color: var(--sw-danger);
      font-size: var(--sw-fs-xs);
    }
    .linkbtn {
      align-self: flex-start;
      background: none;
      border: 0;
      padding: var(--sw-s-1) 0;
      min-block-size: var(--sw-s-8);
      color: var(--sw-accent-text, var(--sw-accent));
      font: inherit;
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
      cursor: pointer;
    }
    /* REVIEW-2600C L6: a 44 px target for a finger (the phone, a touch tablet); the mouse keeps the compact 32 px link */
    @media (pointer: coarse) {
      .linkbtn {
        min-block-size: var(--sw-check-touch);
      }
    }
    .fix {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      line-height: 1.45;
      margin: 2px 0 4px;
    }
    .ok {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
    }
    .ths {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr));
      gap: 10px;
    }
    .ths input,
    .ths select {
      inline-size: 100%;
      box-sizing: border-box;
    }
    :host([data-skin='bubble']) .ths input,
    :host([data-skin='bubble']) .ths select,
    :host([data-skin='bubble']) .chk {
      min-block-size: 44px; /* the bubble skin's touch target */
    }
    .cont {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px 16px;
      margin-block-end: 12px;
      font-size: var(--sw-fs-sm);
    }
    .cont-h {
      color: var(--sw-text-2);
      inline-size: 100%;
    }
    .chk {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-block-size: 32px;
      max-inline-size: 100%;
      padding: 0 10px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      cursor: pointer;
    }
    .chk[aria-pressed='true'] {
      border-color: var(--sw-accent);
    }
    .chk span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .chk .box {
      inline-size: 16px;
      block-size: 16px;
      border-radius: var(--sw-r-2xs);
      border: 1px solid var(--sw-border-strong, var(--sw-border));
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: var(--sw-fs-sm);
      font-style: normal;
      flex-shrink: 0;
    }
    .chk[aria-pressed='true'] .box {
      background: var(--sw-accent);
      border-color: var(--sw-accent);
      color: var(--sw-text-inverse);
    }
    :host([data-skin='bubble']) .chk {
      min-inline-size: 44px;
    }
    :host([data-skin='bubble']) .card {
      border-color: transparent;
      background: var(--sw-surface-2, var(--sw-surface));
    }
    :host([data-skin='bubble']) .r {
      border-block-start-color: transparent;
    }
    .percam {
      margin-block-end: 12px;
      font-size: var(--sw-fs-sm);
    }
    .percam summary {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-block-size: 32px;
      cursor: pointer;
      color: var(--sw-text-2);
    }
    .percam .n {
      color: var(--sw-accent);
    }
    .pc-h {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      margin-block: 8px 4px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .pc-list {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr));
      gap: 6px 16px;
    }
    .pc-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      min-inline-size: 0;
    }
    .pc-row span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      min-inline-size: 0;
    }
    .pc-row select {
      flex: 0 0 auto;
      inline-size: 190px;
      max-inline-size: 60%;
      min-block-size: 32px;
      padding: 0 8px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-xs);
    }
    :host([data-skin='bubble']) .pc-row select,
    :host([data-skin='bubble']) .percam summary {
      min-block-size: 44px;
    }
    .actions {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-block-start: 10px;
      flex-wrap: wrap;
    }
    ${ltrStyles}
  `;

  private row(key: string, label: string, s: { state: HealthState } | null | undefined, value: string) {
    if (!s || s.state === 'off') return nothing;
    return html`<div class="r" data-rh-row=${key}><span class="k">${label}</span><span class="v"><span>${value}</span><i class="dot" data-s=${s.state}></i></span></div>`;
  }

  private card(c: RecorderHealthCard) {
    const a = c.api;
    // RECORDER-DOWN-2641: the row says it in two words, the line under it says what is known and what to do (a degraded recorder used to
    // show "— ms" and nothing else)
    const verdict = a.degraded || a.down ? String(a.text ?? '') : '';
    const api = a.state === 'unknown' ? tr('טרם נבדק') : a.down ? tr('מנותק') : a.degraded ? tr('לא עונה') : a.state === 'error' ? String(a.text ?? tr('אין תשובה')) : tr('{n} מ״ש', { n: a.latency_ms ?? '—' });
    const d = c.disks;
    const bad = d?.items?.find((i) => !['ok', 'formatting', 'unknown'].includes(i.state));
    const disk = !d || d.state === 'unknown' ? tr('לא ידוע') : bad ? (bad.state === 'missing' ? tr('אין דיסק') : tr('דיסק {ref}: {text}', { ref: bad.ref, text: bad.text })) : d.alarms?.length ? tr('תקלת דיסק') : d.fill_days != null && d.state === 'warn' ? tr('יתמלא בעוד {n} ימים', { n: d.fill_days }) : d.full ? tr('מלא') : d.free_pct != null ? tr('{n}% פנוי', { n: d.free_pct }) : tr('תקין');
    const r = c.recording;
    const rec = !r || r.state === 'unknown' ? tr('לא ידוע') : r.exception?.length ? tr('תקלה: {names}', { names: names(r.exception) }) : r.stopped?.length ? tr('לא מקליטות: {names}', { names: names(r.stopped) }) : `${r.recording ?? 0}/${r.watched ?? 0}`;
    const ch = c.channels;
    const cams = !ch || ch.state === 'unknown' ? tr('לא ידוע') : ch.disconnected?.length ? tr('מנותקות: {names}', { names: names(ch.disconnected) }) : `${ch.connected ?? 0}/${ch.total ?? 0}`;
    const k = c.clock;
    const drift = k?.drift_s == null ? null : Math.round(k.drift_s);
    const clock = drift == null ? tr('לא ידוע') : drift === 0 ? tr('מדויק') : (drift > 0 ? tr('מקדים {n} שנ׳', { n: Math.abs(drift) }) : tr('מאחר {n} שנ׳', { n: Math.abs(drift) }));
    const t = c.certificate;
    const cert = !t || t.days_left == null ? '' : t.days_left <= 0 ? tr('פגה') : tr('עוד {n} ימים', { n: t.days_left });
    const ev = eventsRow(c); // SEC-2590-FIXES: a silent push path is a fault row, not "by push only"
    return html`<div class="card" data-rh-card=${c.id} data-status=${c.status}>
      <div class="hh"><span class="nm">${c.name}</span><sw-badge kind=${KIND[c.status]} label=${STATUS_TEXT[c.status]}></sw-badge></div>
      ${this.row('api', tr('חיבור'), a, api)}
      ${verdict ? html`<div class="fix" data-rh-verdict role="note">${verdict}${a.since ? html` · ${tr('מאז {time}', { time: dayTimeText(new Date(a.since)) })}` : nothing}</div>` : nothing}
      ${a.state === 'error' && a.action ? html`<div class="fix" data-rh-fix role="note">${a.action}</div>` : nothing}
      ${this.row('disks', tr('דיסקים'), d, disk)}
      ${this.row('recording', tr('הקלטה'), r, rec)}
      ${this.row('channels', tr('מצלמות'), ch, cams)}
      ${this.row('clock', tr('שעון'), k, clock)}
      ${t ? this.row('certificate', tr('תעודה'), t, cert) : nothing}
      ${this.frigate[c.id] ? this.frigateRows(this.frigate[c.id]!) : nothing}
      ${ev ? html`${this.row('events', tr('קבלת התראות'), { state: ev.state }, ev.text ?? tr('בדחיפה בלבד'))}
        ${ev.pushOnly ? html`<div class="fix" data-rh-push-only role="note">${tr('ה־NVR הזה לא עונה לבקשות מצב התראות; ההתראות מגיעות רק כשהמכשיר דוחף אותן. הגדירו בו את יעד הדחיפה שמוצג במסך החיבור.')}</div>` : nothing}
        ${ev.pushOnly || c.events?.error === 'push_silent' ? html`<button type="button" class="linkbtn" data-rh-push-help=${c.id} aria-haspopup="dialog" @click=${() => this.openPushHelp(c)}>${tr('איך מגדירים?')}</button>${this.pushHelpFailed === c.id ? pushHelpFailedPanel() : nothing}` : nothing}` : nothing}
    </div>`;
  }

  /** RECORDER-PUSH-HELP-2600: the setup steps of a push-only recorder (components/recorder-push-help.ts, loaded on the first press). */
  private openPushHelp(c: RecorderHealthCard) {
    // REVIEW-2600C M2: the load settles - the dialog opens, or this card shows the failed line with "רענן את הדף" (no unhandled rejection)
    void loadPushHelp().then((ok) => {
      this.pushHelpFailed = ok ? '' : c.id;
      if (ok) this.pushHelp = c;
    });
  }

  /** NN5-F1B: the rows only a Frigate recorder reports. Partial coverage is a notice, never "no recording" (AGENTS). */
  private frigateRows(f: FrigateHealth) {
    const h = he.frigate.health;
    const det = f.detectors.length
      ? f.detectors.map((d) => `${d.name}${d.inference_ms != null ? ` · ${Math.round(d.inference_ms)} ${h.inference}` : ''}${detectorOverloaded(d) ? ` · ${h.overloaded}` : ''}`).join(', ')
      : he.frigate.summary.noDetectors;
    const detState: HealthState = f.detectors.some(detectorOverloaded) ? 'warn' : f.detectors.length ? 'ok' : 'unknown';
    const left = hoursLeftText(f.storage);
    return html`${this.row('frigate-detectors', h.detectors, { state: detState }, det)}
      ${left ? this.row('frigate-hours-left', h.storageLeft, { state: hoursLeftState(f.storage) }, left) : nothing}
      ${f.partial_coverage ? html`<div class="r wrap" data-rh-row="frigate-partial"><span class="k">${h.partial}</span><span class="v"><i class="dot" data-s="warn"></i></span></div>` : nothing}
      ${f.cameras.length ? html`<details class="fcams" data-rh-frigate-cameras open>
        <summary>${h.cameras} (${f.cameras.filter((c) => c.state === 'ok').length}/${f.cameras.length})</summary>
        ${f.cameras.map((c) => html`<div class="r" data-rh-frigate-camera=${c.id} data-camera-state=${c.state}><span class="k nm2">${c.name}</span><span class="v"><span>${cameraHealthText(c)}${c.state === 'ok' && (c.reconnects_last_hour ?? 0) > 0 ? ` · ${counted(c.reconnects_last_hour ?? 0, h.reconnects)}` : ''}</span><i class="dot" data-s=${c.state === 'ok' ? ((c.stalls_last_hour ?? 0) > 0 ? 'warn' : 'ok') : c.state === 'off' ? 'unknown' : 'error'}></i></span></div>`)}
      </details>` : nothing}`;
  }

  private thresholds() {
    if (!this.manage || !this.th) return nothing;
    const v = { ...this.th.values, ...this.draft };
    const cont = v.continuous_recorders ?? [];
    // only recorders that report recording state can be expected to record continuously
    const detailed = (this.cards ?? []).filter((c) => c.detail_supported);
    const set = (key: keyof HealthThresholds, value: unknown) => {
      this.draft = { ...this.draft, [key]: value };
      this.saveMsg = null;
    };
    return html`<sw-card heading=${tr('ספי התראה למקליטים')} data-rh-settings>
      ${detailed.length ? html`<div class="cont" data-rh-continuous>
        <span class="cont-h">${tr('הקלטה רציפה')}</span>
        ${detailed.map((c) => {
          const on = cont.includes(c.id);
          return html`<button type="button" class="chk" data-rh-continuous-id=${c.id} aria-pressed=${on ? 'true' : 'false'}
            @click=${() => set('continuous_recorders', on ? cont.filter((x) => x !== c.id) : [...cont, c.id])}><i class="box" aria-hidden="true">${on ? '✓' : ''}</i><span>${c.name}</span></button>`;
        })}
      </div>` : nothing}
      ${this.perCamera(detailed, v, set)}
      <div class="ths">
        ${FIELDS.filter((f) => v[f.key] !== undefined).map((f) => {
          const rg = this.th!.ranges[f.key];
          return html`<sw-field label=${`${f.label} (${f.unit})`}><input class="ltr" data-rh-field=${f.key} type="number" inputmode="numeric" min=${rg?.min ?? 0} max=${rg?.max ?? 99999} .value=${String(v[f.key])}
            @input=${(e: Event) => { const n = Number((e.target as HTMLInputElement).value); if (Number.isInteger(n)) set(f.key, n); }} /></sw-field>`;
        })}
      </div>
      <div class="actions">
        <sw-button size="sm" variant="primary" data-rh-save ?disabled=${this.busy || !Object.keys(this.draft).length} @click=${() => this.save()}>${tr('שמירה')}</sw-button>
        ${this.saveMsg ? html`<span class=${this.saveMsg.tone} data-rh-save-msg role="status">${this.saveMsg.text}</span>` : nothing}
      </div>
    </sw-card>`;
  }

  /** NN6B: the per-camera choice over the recorder's (follows the recorder / continuous / events only), for the recorders that
   * report recording state. Collapsed by default: an installation can have many cameras. */
  private perCamera(detailed: RecorderHealthCard[], v: HealthThresholds, set: (key: keyof HealthThresholds, value: unknown) => void) {
    const ids = new Set(detailed.map((c) => c.id));
    const cams = (this.th?.cameras ?? []).filter((c) => ids.has(c.recorder_id));
    if (!cams.length) return nothing;
    const map = v.camera_recording ?? {};
    const cont = v.continuous_recorders ?? [];
    const changed = cams.filter((c) => map[c.id]).length;
    const choose = (id: string, mode: string) => {
      const next = { ...map };
      if (mode === 'continuous' || mode === 'events') next[id] = mode as CameraRecordingMode;
      else delete next[id];
      set('camera_recording', next);
    };
    return html`<details class="percam" data-rh-cameras>
      <summary>${tr('לפי מצלמה')}${changed ? html` <span class="n" data-rh-cameras-changed>(${changed})</span>` : nothing}</summary>
      ${detailed.map((r) => {
        const list = cams.filter((c) => c.recorder_id === r.id);
        if (!list.length) return nothing;
        const inherit = cont.includes(r.id) ? tr('כמו המקליט (רציפה)') : tr('כמו המקליט (לא רציפה)');
        return html`<div class="pc-h">${r.name}</div>
          <div class="pc-list">${list.map((c) => html`<label class="pc-row"><span>${c.name}</span>
            <select data-rh-camera-id=${c.id} aria-label=${c.name} .value=${map[c.id] ?? ''} @change=${(e: Event) => choose(c.id, (e.target as HTMLSelectElement).value)}>
              <option value="" ?selected=${!map[c.id]}>${inherit}</option>
              <option value="continuous" ?selected=${map[c.id] === 'continuous'}>${tr('רציפה')}</option>
              <option value="events" ?selected=${map[c.id] === 'events'}>${tr('לא רציפה')}</option>
            </select></label>`)}</div>`;
      })}
    </details>`;
  }

  render() {
    if (this.error && !this.cards) return html`<sw-card heading=${tr('מקליטים')}><sw-state-panel compact state="error" heading=${tr('המקליטים לא נבדקו')} hint=${this.error} actionLabel=${tr('נסה שוב')} data-rh-error @action=${() => this.load()}></sw-state-panel></sw-card>`;
    if (!this.cards) return html`<sw-card heading=${tr('מקליטים')}><sw-state-panel compact state="loading" heading=${tr('קורא…')} data-rh-loading></sw-state-panel></sw-card>`;
    if (!this.cards.length) return nothing;
    return html`<sw-card heading=${tr('מקליטים')} data-rh-panel data-state="ready">
        ${this.manage ? html`<div class="bar"><sw-button size="sm" icon="refresh" data-rh-check ?disabled=${this.busy} @click=${() => this.check()}>${tr('בדוק עכשיו')}</sw-button></div>` : nothing}
        <div class="grid">${this.cards.map((c) => this.card(c))}</div>
        ${this.error ? html`<div class="err" role="alert">${this.error}</div>` : nothing}
      </sw-card>
      ${this.thresholds()}
      ${this.pushHelp ? html`<recorder-push-help open recorder-id=${this.pushHelp.id} name=${this.pushHelp.name} @close=${() => (this.pushHelp = null)}></recorder-push-help>` : nothing}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'recorder-health-panel': RecorderHealthPanel;
  }
}

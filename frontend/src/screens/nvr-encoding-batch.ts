import { html, css, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-dialog';
import '../components/sw-button';
import '../components/sw-field';
import '../components/sw-dropdown';
import '../components/sw-tabs';
import './nvr-confirm';
import { nvrBatch, type Batch, type EncodingPreview, type PlanItem, type RefusalPolicy } from '../api/nvr-batch';
import { REFUSAL_HINT, REFUSAL_ITEMS, REFUSAL_LABEL, normalizeRefusal } from './nvr-verify-logic';
import type { CameraDetail } from '../api/nvr-settings';
import type { DropdownItem } from '../components/sw-dropdown';
import type { ConfirmModel } from './nvr-cameras-edit';
import { FIELD_HE, REASON_HE, valueLabel } from './nvr-cameras-edit';
import {
  LAYOUT_ITEMS,
  PRESET_FLOW,
  PRESET_INTRO,
  PRESET_TITLE,
  ROLE_ITEMS,
  SCOPE_ITEMS,
  presetBlocked,
  presetButtonLabel,
  presetEmptyLine,
  presetKeys,
  presetOf,
  presetRequest,
  presetStreams,
  type PresetLayout,
  type PresetRole,
  type PresetScope,
} from './nvr-h264-preset';
import { ROLE_HE } from './nvr-cameras-logic';
import { CHECK, NvrBatchShell, errorShape, nvrBatchShellCss, takeActiveAfterLostAnswer } from './nvr-batch-shell';
import {
  EMPTY_DRAFT,
  LEAVE,
  NO_ENC_FILTERS,
  WEBRTC_NOTE,
  choicesFor,
  chosenStreams,
  deltas,
  encErrorLine,
  encFiltersActive,
  encodingConfirmModel,
  filterStreams,
  hasSettings,
  keptNotes,
  onBitrateMode,
  onCodec,
  previewSummary,
  rangeLabel,
  selectAllStreams,
  settingsOf,
  startRequest,
  streamName,
  toggleStream,
  warnNotes,
  type EncDraft,
  type EncFilters,
  type EncStream,
  type PreviewTab,
} from './nvr-encoding-logic';
import { tr } from '../i18n/msg/media';
import { changeArrow } from '../i18n/bidi';

type Phase = 'closed' | 'select' | 'settings' | 'preview' | 'confirm';

const SEL_ROW = 44;
const PREV_ROW = 60;

/**
 * CR-020 phase D: "שינוי קידוד לכמה מצלמות" - one encoding change on many (or all) streams of the NVR, e.g. every camera to H.264
 * (owner 2026-10-04). Three steps in one dialog: the streams (a searchable checklist with filters by codec, main / sub, SVC and WebRTC, "select
 * all that match"), the target settings (every field "ללא שינוי" by default), and the server's preview (per stream "before → after", values the
 * device needed adjusted, streams that cannot be changed and why, the number of changes). Then the ONE confirmation (the S2C rules: no typed
 * word) and the start; the progress, "עצור", the result and the undo-all are the multi-camera dialog's (nvr-camera-batch), which follows the
 * new batch (`encoding-started`).
 *
 * The server plans every stream against its own device and starts exactly what was previewed (a camera changed meanwhile: the preview is
 * read again). Nothing here retries a write: a lost answer is checked by reading the active batch. Device strings are rendered as text only.
 * Events: `encoding-started` ({batch}), `verify-reports` (CAM-H264-VERIFY-2361: open the list of earlier verification reports).
 *
 * CAM-H264-VERIFY-2361: the preview asks what to do when the NVR refuses one camera ("לדלג ולהמשיך" - the default - or "לעצור את כל
 * שינוי הקידוד"), preselected from the installation setting the preview answers; the choice goes with the start (an older server that does not
 * name the setting gets nothing extra and keeps its stop rule).
 *
 * CR-DUP-NVR-BATCH-2440: the checklist's look, the windowed list and the lost-answer rule are screens/nvr-batch-shell.ts (shared with the
 * multi-camera dialog); the styles below are only what this dialog adds to the shell.
 */
@customElement('nvr-encoding-batch')
export class NvrEncodingBatch extends NvrBatchShell {
  /** Every stream of the NVR with whether it can be chosen (the screen's `encodingStreams`). */
  @property({ attribute: false }) rows: EncStream[] = [];
  /** The cameras' details (their options feed the form's lists). */
  @property({ attribute: false }) details = new Map<string, CameraDetail | 'error'>();

  @state() private phase: Phase = 'closed';
  @state() private selected = new Set<string>();
  @state() private filters: EncFilters = { ...NO_ENC_FILTERS };
  @state() private draft: EncDraft = { ...EMPTY_DRAFT };
  @state() private plan: EncodingPreview | null = null;
  @state() private tab: PreviewTab = 'change';
  @state() private busy = false;
  @state() private line = '';
  @state() private confirmModel: ConfirmModel | null = null;
  /** NVR-H264-BULK-2341 / H265-FIRST-2640: the one-click encoding layout - which of the three (none until the installer picks one: no
   * layout is pushed), its scope and stream role, and whether the open preview came from it. */
  @state() private presetLayout: PresetLayout | '' = '';
  @state() private presetScope: PresetScope = 'all';
  @state() private presetRole: PresetRole = 'both';
  @state() private presetMode = false;
  /** CAM-H264-VERIFY-2361: what a refused camera does in this change; `refusalKnown`: the server named its default (it takes the field). */
  @state() private onRefusal: RefusalPolicy = 'skip';
  @state() private refusalKnown = false;

  static styles = [
    nvrBatchShellCss,
    css`
      .tools sw-field.q {
        flex: 1 1 180px;
        min-inline-size: 0;
      }
      .vl {
        block-size: clamp(180px, 42dvh, 420px);
      }
      .sel[aria-disabled='true'] {
        color: var(--sw-text-3);
      }
      .sel[aria-disabled='true'] .box {
        opacity: 0.4;
      }
      .meta {
        overflow: hidden;
        text-overflow: ellipsis;
        max-inline-size: 50%;
      }
      .form {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr));
        gap: 10px 12px;
      }
      .form sw-dropdown {
        inline-size: 100%;
      }
      .form input {
        direction: ltr;
        text-align: start;
      }
      /* the Hebrew "ללא שינוי" placeholder reads right-to-left; a typed number stays left-to-right */
      .form input:placeholder-shown {
        direction: rtl;
      }
      .note {
        margin: 0;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .sum {
        margin: 0;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text);
        font-weight: var(--sw-fw-medium);
      }
      .row {
        box-sizing: border-box;
        display: grid;
        align-content: center;
        gap: 2px;
        block-size: 60px;
        padding-inline: 12px;
        border-block-end: 1px solid var(--sw-border);
        font-size: var(--sw-fs-sm);
        min-inline-size: 0;
      }
      .row .nm {
        flex: none;
      }
      .row .ln {
        color: var(--sw-text-2);
        font-size: var(--sw-fs-xs);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .row .ln.muted {
        color: var(--sw-text-3);
      }
      .adj {
        color: var(--sw-warning-text, var(--sw-text));
        font-weight: var(--sw-fw-semibold);
      }
      .arrow,
      .muted {
        color: var(--sw-text-3);
      }
      /* touch targets (layout guard): the preview's tabs grow their hit area to 44 px (the shared knob), and the text fields are 44 px
         high in touch layouts, as the multi-camera checklist's search */
      sw-tabs {
        --sw-tab-min-h: 44px;
        /* a flex item of the dialog's scrolling body: never squeezed below its own height (it scrolls sideways, so its automatic minimum is 0) */
        flex: none;
      }
      @media (max-width: 1100px) {
        sw-field input {
          min-block-size: 44px;
        }
        /* touch layouts: 44 px whatever the desktop touch dial (the bubble skin sizes tab buttons by it; the shell does the same, bubble.ts) */
        sw-tabs {
          --sw-touch-desktop: 44px;
        }
      }
      /* R5-LIVE-297: the well's corners, the chosen stream's name in the heading ink, the plan rows and the summary */
      .vl {
        border-radius: var(--sw-r-lg);
      }
      .sel[aria-checked='true'] .nm {
        color: var(--sw-heading);
      }
      .row {
        font-size: var(--sw-fs-md);
      }
      .row .nm {
        font-weight: var(--sw-fw-semibold);
        color: var(--sw-heading);
      }
      .sum {
        font-size: var(--sw-fs-md);
        font-weight: var(--sw-fw-semibold);
        color: var(--sw-heading);
      }
      /* R5-LIVE-297 Fable pass: no lines between the plan rows; the count is a 20 px / 800 display line; the plan rows are bold in the heading ink */
      .row {
        border-block-end: 0;
      }
      .count {
        font-size: var(--sw-fs-2xl);
        font-weight: 800;
        letter-spacing: -0.02em;
        font-variant-numeric: tabular-nums;
      }
      .row {
        padding-inline: 14px;
      }
      .row .nm {
        font-weight: var(--sw-fw-bold);
      }
      .adj {
        font-weight: var(--sw-fw-bold);
      }
      .sum {
        font-size: var(--sw-fs-lg);
        font-weight: var(--sw-fw-bold);
      }
      /* NVR-H264-BULK-2341: the H.264 preset - a quiet well above the checklist (no border; the checklist below keeps its own look) */
      .preset {
        display: grid;
        gap: 8px;
        padding: 12px 14px;
        border-radius: var(--sw-r-lg);
        background: var(--sw-surface-2);
        min-inline-size: 0;
      }
      .preset-head {
        display: grid;
        gap: 2px;
      }
      .preset-title {
        font-size: var(--sw-fs-md);
        font-weight: var(--sw-fw-bold);
        color: var(--sw-heading);
      }
    `,
  ];

  // ---------------------------------------------------------------------------------------------- the screen's calls

  /** The toolbar's "שינוי קידוד לכמה מצלמות" (or the multi-camera dialog's link): the checklist, nothing chosen yet. */
  open() {
    this.selected = new Set();
    this.filters = { ...NO_ENC_FILTERS };
    this.draft = { ...EMPTY_DRAFT };
    this.plan = null;
    this.line = '';
    this.listTop = 0;
    this.presetMode = false;
    this.presetLayout = ''; // H265-FIRST-2640: every opening starts with no layout chosen (none is pushed)
    this.phase = 'select';
  }

  // ---------------------------------------------------------------------------------------------- lists

  protected willUpdate(changed: PropertyValues) {
    if (changed.has('rows') && this.selected.size) {
      const ok = new Set(this.rows.filter((r) => r.selectable).map((r) => r.key));
      const kept = [...this.selected].filter((k) => ok.has(k));
      if (kept.length !== this.selected.size) this.selected = new Set(kept);
    }
  }

  protected updated() {
    this.measureList();
  }

  private vlist(n: number, rowH: number, kind: string, row: (i: number) => TemplateResult, label: string) {
    return html`<div class="vl" role="list" aria-label=${label} tabindex="0" data-nvr-enc-list=${kind} data-rows=${n} @scroll=${this.onListScroll}>
      ${this.windowRows(n, rowH, row)}
    </div>`;
  }

  private dd(label: string, attr: string, value: string, items: DropdownItem[], on: (id: string) => void) {
    return html`<sw-dropdown data-nvr-enc-dd=${attr} .label=${label} .placeholder=${label} .value=${value} .items=${items} @change=${(e: CustomEvent<{ id: string }>) => on(e.detail.id)}></sw-dropdown>`;
  }

  // ---------------------------------------------------------------------------------------------- step 1: the streams

  private selectRow(r: EncStream) {
    const on = this.selected.has(r.key);
    const meta = r.selectable ? `${r.codec ?? ''}${r.resolution ? ` · ${r.resolution.replace(/x/i, '×')}` : ''}` : r.reason;
    return html`<button type="button" class="sel" role="checkbox" aria-checked=${on ? 'true' : 'false'} aria-disabled=${r.selectable ? 'false' : 'true'} data-nvr-enc-stream=${r.key}
      title=${r.selectable ? '' : r.reason} @click=${() => (this.selected = toggleStream(this.selected, r))}>
      <span class="box" aria-hidden="true">${on ? CHECK : nothing}</span>
      <span class="nm">${r.cameraName} · ${ROLE_HE[r.role]}</span>
      <span class="meta">${r.selectable ? html`<bdi class="ltr">${meta}</bdi>` : meta}</span>
    </button>`;
  }

  private patchFilters(p: Partial<EncFilters>) {
    this.filters = { ...this.filters, ...p };
    this.resetScroll();
  }

  private renderSelect() {
    const f = this.filters;
    const matching = filterStreams(this.rows, f);
    const picked = chosenStreams(this.rows, this.selected).length;
    const selectable = this.rows.filter((r) => r.selectable).length;
    const fl = encFiltersActive(f);
    return html`${this.renderPreset()}<div class="tools" data-nvr-enc-filters>
        <sw-field class="q"><input type="search" placeholder=${tr('חיפוש מצלמה')} aria-label=${tr('חיפוש מצלמה')} data-nvr-enc-search .value=${f.q} @input=${(e: Event) => this.patchFilters({ q: (e.target as HTMLInputElement).value })} /></sw-field>
        ${this.dd(tr('זרם'), 'role', f.role, [{ id: '', label: tr('כל הזרמים') }, { id: 'main', label: tr('ראשי') }, { id: 'sub', label: tr('משני') }], (id) => this.patchFilters({ role: id as EncFilters['role'] }))}
        ${this.dd(tr('קידוד'), 'codec', f.codec, [{ id: '', label: tr('כל הקידודים') }, { id: 'h264', label: 'H.264' }, { id: 'h265', label: 'H.265' }, { id: 'other', label: tr('אחר') }], (id) => this.patchFilters({ codec: id as EncFilters['codec'] }))}
        ${this.dd('SVC', 'svc', f.svc, [{ id: '', label: tr('כל ה־SVC') }, { id: 'on', label: tr('SVC פעיל') }, { id: 'off', label: tr('SVC כבוי') }, { id: 'none', label: tr('ללא SVC') }], (id) => this.patchFilters({ svc: id as EncFilters['svc'] }))}
        ${this.dd('WebRTC', 'webrtc', f.webrtc, [{ id: '', label: tr('כל ה־WebRTC') }, { id: 'ok', label: tr('מתנגן') }, { id: 'no', label: tr('לא מתנגן') }, { id: 'unknown', label: tr('לא ידוע') }], (id) => this.patchFilters({ webrtc: id as EncFilters['webrtc'] }))}
      </div>
      <div class="tools">
        <sw-button size="sm" data-nvr-enc-all ?disabled=${!matching.some((r) => r.selectable)} @click=${() => (this.selected = selectAllStreams(this.selected, matching))}>${fl ? tr('בחר הכל ({length})', { length: matching.filter((r) => r.selectable).length }) : tr('בחר הכל')}</sw-button>
        <sw-button size="sm" variant="ghost" data-nvr-enc-clear @click=${() => (this.selected = new Set())}>${tr('נקה')}</sw-button>
        ${fl ? html`<sw-button size="sm" variant="ghost" data-nvr-enc-unfilter @click=${() => this.patchFilters({ ...NO_ENC_FILTERS })}>${tr('נקה סינון')}</sw-button>` : nothing}
      </div>
      <div class="count" data-nvr-enc-count role="status">${tr('נבחרו {picked} מתוך {selectable}', { picked, selectable })}${fl ? tr(' · {length} תוצאות', { length: matching.length }) : ''}</div>
      ${matching.length ? this.vlist(matching.length, SEL_ROW, 'select', (i) => this.selectRow(matching[i]), tr('זרמים')) : html`<p class="msg" data-nvr-enc-none role="status">${tr('אין זרמים שמתאימים לסינון.')}</p>`}
      ${this.line ? html`<p class="msg" data-nvr-enc-line role="alert">${this.line}</p>` : nothing}
      <sw-button slot="footer" variant="ghost" data-nvr-enc-cancel @click=${() => (this.phase = 'closed')}>${tr('ביטול')}</sw-button>
      <sw-button slot="footer" variant="primary" data-nvr-enc-next ?disabled=${picked < 1} @click=${() => this.toSettings()}>${tr('המשך')}</sw-button>`;
  }

  private toSettings() {
    this.line = '';
    this.presetMode = false;
    this.phase = 'settings';
  }

  // ---------------------------------------------------------------------------------------------- NVR-H264-BULK-2341 / H265-FIRST-2640: layouts

  /** The one-click encoding layout ("ראשי H.265 · משני H.264" / "הכול H.265" / "הכול H.264", none chosen at first): scope (all cameras / the
   * ticked ones) and role (main / sub / both), the chosen layout's note, and one button that ticks those streams and opens the server's
   * preview of its target - the same preview, confirmation, start and undo-all as any bulk change (no other write path). The `data-nvr-h264-*`
   * names are kept from the H.264-only preset (the specs address them). */
  private renderPreset() {
    const streams = presetStreams(this.rows, this.selected, this.presetScope, this.presetRole);
    const blocked = presetBlocked(this.rows, this.selected, this.presetScope, this.presetRole, REASON_HE.writes_disabled);
    const empty = streams.length === 0;
    const layout = presetOf(this.presetLayout);
    return html`<section class="preset" data-nvr-h264-preset data-layout=${this.presetLayout} aria-label=${PRESET_TITLE}>
      <div class="preset-head">
        <span class="preset-title">${PRESET_TITLE}</span>
        <p class="note" data-nvr-h264-why>${layout ? layout.note : PRESET_INTRO}</p>
      </div>
      <div class="tools">
        ${this.dd(tr('פריסה'), 'layout', this.presetLayout, LAYOUT_ITEMS, (id) => ((this.presetLayout = id as PresetLayout), (this.line = '')))}
        ${this.dd(tr('מצלמות'), 'h264-scope', this.presetScope, SCOPE_ITEMS, (id) => ((this.presetScope = id as PresetScope), (this.line = '')))}
        ${this.dd(tr('זרמים'), 'h264-role', this.presetRole, ROLE_ITEMS, (id) => ((this.presetRole = id as PresetRole), (this.line = '')))}
        <sw-button size="sm" variant="primary" data-nvr-h264-run ?disabled=${empty || !layout || this.busy} @click=${() => this.runPreset()}>${this.busy && this.presetMode ? tr('בודק…') : presetButtonLabel(layout ? streams.length : 0)}</sw-button>
        <sw-button size="sm" variant="ghost" data-nvr-verify-reports @click=${() => this.emit('verify-reports')}>${tr('דוחות בדיקה קודמים')}</sw-button>
      </div>
      ${empty || blocked.writesOff ? html`<p class="msg" data-nvr-h264-empty role="status">${empty ? presetEmptyLine(this.presetScope, blocked, this.selected.size) : tr('{writesOff} זרמים לא ישתנו: שינויי הגדרות ב־NVR כבויים (הגדרות החיבור).', { writesOff: blocked.writesOff })}</p>` : nothing}
    </section>`;
  }

  private runPreset() {
    const streams = presetStreams(this.rows, this.selected, this.presetScope, this.presetRole);
    const layout = presetOf(this.presetLayout);
    if (!streams.length || !layout) return;
    this.selected = presetKeys(streams);
    this.draft = { ...EMPTY_DRAFT, codec: (layout.settings.codec ?? '') as EncDraft['codec'] };
    this.presetMode = true;
    void this.runPreview();
  }

  // ---------------------------------------------------------------------------------------------- step 2: the target settings

  private renderSettings() {
    const d = this.draft;
    const picked = chosenStreams(this.rows, this.selected);
    const ch = choicesFor(picked, this.details, d.codec);
    const { settings, invalid } = settingsOf(d, ch);
    const leave: DropdownItem = { id: '', label: LEAVE };
    const onOff: DropdownItem[] = [leave, { id: 'on', label: tr('פעיל') }, { id: 'off', label: tr('כבוי') }];
    const set = (p: Partial<EncDraft>) => (this.draft = { ...this.draft, ...p });
    const num = (f: 'bitrate_kbps' | 'gop', range: { min: number; max: number } | null) => html`<sw-field label=${FIELD_HE[f] + (f === 'bitrate_kbps' ? ' (kbps)' : '')} hint=${invalid.includes(f) ? tr('טווח {range}', { range: rangeLabel(range) }) : ''}>
        <input inputmode="numeric" placeholder=${LEAVE} aria-label=${FIELD_HE[f]} data-nvr-enc-input=${f} aria-invalid=${invalid.includes(f) ? 'true' : 'false'} .value=${d[f]} @input=${(e: Event) => set({ [f]: (e.target as HTMLInputElement).value } as Partial<EncDraft>)} />
      </sw-field>`;
    return html`<p class="count" data-nvr-enc-picked>${picked.length === 1 ? tr('נבחרו זרם אחד') : tr('נבחרו {n} זרמים', { n: picked.length })}</p>
      <div class="form" data-nvr-enc-form>
        <sw-field label=${FIELD_HE.codec}>${this.dd(FIELD_HE.codec, 'codec-target', d.codec, [leave, ...ch.codec.map((c) => ({ id: c, label: c }))], (id) => (this.draft = onCodec(this.draft, id as EncDraft['codec'], choicesFor(picked, this.details, id))))}</sw-field>
        <sw-field label=${FIELD_HE.resolution}>${this.dd(FIELD_HE.resolution, 'resolution', d.resolution, [leave, ...ch.resolution.map((r) => ({ id: r, label: valueLabel('resolution', r) }))], (id) => set({ resolution: id }))}</sw-field>
        <sw-field label=${FIELD_HE.fps}>${this.dd(FIELD_HE.fps, 'fps', d.fps, [leave, ...(ch.fpsFull ? [{ id: 'full', label: tr('מלא') }] : []), ...ch.fps.map((f) => ({ id: String(f), label: String(f) }))], (id) => set({ fps: id }))}</sw-field>
        <sw-field label=${FIELD_HE.bitrate_mode}>${this.dd(FIELD_HE.bitrate_mode, 'bitrate_mode', d.bitrate_mode, [leave, ...ch.bitrateMode.map((m) => ({ id: m, label: m }))], (id) => (this.draft = onBitrateMode(this.draft, id as EncDraft['bitrate_mode'])))}</sw-field>
        ${num('bitrate_kbps', ch.bitrate)}
        <sw-field label=${FIELD_HE.quality}>${this.dd(FIELD_HE.quality, 'quality', d.quality, [leave, ...(d.bitrate_mode === 'CBR' ? [] : ch.quality.map((q) => ({ id: String(q), label: String(q) })))], (id) => set({ quality: id }))}</sw-field>
        ${num('gop', ch.gop)}
        ${ch.svc ? html`<sw-field label="SVC">${this.dd('SVC', 'svc-target', d.svc, onOff, (id) => set({ svc: id as EncDraft['svc'] }))}</sw-field>` : nothing}
        ${ch.smart ? html`<sw-field label=${FIELD_HE.smart_codec}>${this.dd(FIELD_HE.smart_codec, 'smart_codec', d.smart_codec, onOff, (id) => set({ smart_codec: id as EncDraft['smart_codec'] }))}</sw-field>` : nothing}
      </div>
      ${d.codec ? html`<p class="note" data-nvr-enc-webrtc>${WEBRTC_NOTE}</p>` : nothing}
      ${this.line ? html`<p class="msg" data-nvr-enc-line role="alert">${this.line}</p>` : nothing}
      <sw-button slot="footer" variant="ghost" data-nvr-enc-back @click=${() => ((this.phase = 'select'), (this.line = ''))}>${tr('חזרה')}</sw-button>
      <sw-button slot="footer" variant="primary" data-nvr-enc-preview ?disabled=${!hasSettings(settings) || invalid.length > 0 || this.busy} @click=${() => void this.runPreview()}>${this.busy ? tr('בודק…') : tr('תצוגה מקדימה')}</sw-button>`;
  }

  // ---------------------------------------------------------------------------------------------- step 3: the preview

  /** A read: the server plans every chosen stream against its device. Never writes. */
  private async runPreview(keepLine = false) {
    const picked = chosenStreams(this.rows, this.selected);
    // a layout sends exactly its codec (per role for "ראשי H.265 · משני H.264"; every other field "leave as is"); the form's lists play no part
    const layout = this.presetMode && this.presetLayout ? presetRequest(this.presetLayout) : null;
    const { settings, invalid } = layout ? { settings: layout.settings, invalid: [] } : settingsOf(this.draft, choicesFor(picked, this.details, this.draft.codec));
    if (!picked.length || !hasSettings(settings) || invalid.length) return;
    this.busy = true;
    if (!keepLine) this.line = '';
    const recorders = new Set(picked.map((r) => r.recorderId));
    try {
      const p = await nvrBatch().previewEncoding({ settings, ...(layout?.role_settings ? { role_settings: layout.role_settings } : {}), targets: picked.map((r) => ({ camera_id: r.cameraId, stream_ref: r.streamRef })), ...(recorders.size === 1 ? { recorder_id: picked[0].recorderId } : {}) });
      this.plan = p;
      this.refusalKnown = p.on_refusal === 'skip' || p.on_refusal === 'stop';
      this.onRefusal = normalizeRefusal(p.on_refusal);
      this.tab = p.counts.change ? 'change' : p.counts.skip ? 'skip' : 'unchanged';
      this.phase = 'preview';
      this.resetScroll();
    } catch (err) {
      this.line = encErrorLine(errorShape(err)).text;
    } finally {
      this.busy = false;
    }
  }

  private nameOf = (it: PlanItem): string => {
    const r = this.rows.find((x) => x.cameraId === it.camera_id && x.streamRef === it.stream_ref);
    return streamName(r?.cameraName ?? it.camera_id, it.role ?? r?.role);
  };

  private previewRow(it: PlanItem) {
    let line: TemplateResult;
    if (it.status === 'skip') line = html`<span class="ln" data-nvr-enc-reason title=${it.message ?? ''}>${it.message ?? ''}</span>`;
    else if (it.status === 'unchanged') line = html`<span class="ln muted">${tr('כבר מוגדר כך')}</span>`;
    else {
      const ds = deltas(it);
      const kept = keptNotes(it);
      const warn = warnNotes(it); // PROVISION-H265-PROFILES-2640: a held value outside the published range the recorder may move
      const title = [...ds.filter((x) => x.adjusted).map((x) => `${x.label}: ${x.why}`), ...kept.map((k) => `${k.label}: ${k.why}`), ...warn.map((w) => `${w.label} ${w.value}: ${w.why}`)].join('\n');
      line = html`<span class="ln" data-nvr-enc-delta title=${title}>${ds.map(
        (x, i) => html`${i ? ' · ' : ''}${x.label} <bdi class="ltr">${x.from}</bdi> <span class="arrow" aria-hidden="true">${changeArrow()}</span> <bdi class="ltr ${x.adjusted ? 'adj' : ''}" data-adjusted=${x.adjusted ? 'true' : 'false'}>${x.to}${x.adjusted ? '*' : ''}</bdi>`,
      )}${kept.length ? html` · <span class="muted" data-nvr-enc-kept>${kept.map((k) => k.label).join(', ')} ${tr('ללא שינוי')}</span>` : nothing}${
        warn.length ? html` · <span class="adj" data-nvr-enc-warn>${warn.map((w, i) => html`${i ? ', ' : ''}${w.label} <bdi class="ltr">${w.value}</bdi>`)} ${tr('מחוץ לטווח של המצלמה')}</span>` : nothing
      }</span>`;
    }
    return html`<div class="row" role="listitem" data-nvr-enc-item=${it.index} data-status=${it.status}><span class="nm">${this.nameOf(it)}</span>${line}</div>`;
  }

  private renderPreview() {
    const p = this.plan;
    if (!p) return nothing;
    const list = p.items.filter((i) => i.status === this.tab);
    const tabs = [
      { id: 'change', label: tr('ישתנו'), count: p.counts.change },
      { id: 'skip', label: tr('לא ניתן'), count: p.counts.skip },
      { id: 'unchanged', label: tr('כבר מוגדרים'), count: p.counts.unchanged },
    ].filter((t) => t.count > 0 || t.id === 'change');
    const adjusted = p.adjusted > 0;
    return html`<p class="sum" data-nvr-enc-summary role="status">${previewSummary(p)}</p>
      ${this.presetMode && presetOf(this.presetLayout)
        ? html`<p class="note" data-nvr-h264-preview-note>${tr('{layout}: {note} רזולוציה, קצב פריימים וקצב סיביות נשארים כמו שהם, אלא אם המצלמה דורשת התאמה. {flow}', { layout: presetOf(this.presetLayout)?.label ?? '', note: presetOf(this.presetLayout)?.note ?? '', flow: PRESET_FLOW })}</p>`
        : p.settings.codec
          ? html`<p class="note" data-nvr-enc-webrtc>${WEBRTC_NOTE}</p>`
          : nothing}
      ${adjusted ? html`<p class="note" data-nvr-enc-adjusted>${tr('* הותאם למה שהמצלמה מאפשרת')}</p>` : nothing}
      <sw-tabs data-nvr-enc-tabs .items=${tabs} .active=${this.tab} group-label=${tr('תצוגה מקדימה')} @change=${(e: CustomEvent<{ id: string }>) => ((this.tab = e.detail.id as PreviewTab), this.resetScroll())}></sw-tabs>
      ${list.length ? this.vlist(list.length, PREV_ROW, 'preview', (i) => this.previewRow(list[i]), tr('תצוגה מקדימה')) : html`<p class="msg" data-nvr-enc-empty role="status">${tr('אין זרמים ברשימה הזו.')}</p>`}
      ${this.refusalKnown && p.counts.change > 1
        ? html`<div class="tools" data-nvr-enc-refusal>${this.dd(REFUSAL_LABEL, 'on-refusal', this.onRefusal, [...REFUSAL_ITEMS], (id) => (this.onRefusal = normalizeRefusal(id)))}<span class="note" data-nvr-enc-refusal-hint>${REFUSAL_HINT[this.onRefusal]}</span></div>`
        : nothing}
      ${p.batch_in_progress ? html`<p class="msg" data-nvr-enc-busy role="status">${tr('מתבצע שינוי מרובה')}</p>` : nothing}
      ${this.line ? html`<p class="msg" data-nvr-enc-line role="alert">${this.line}</p>` : nothing}
      <sw-button slot="footer" variant="ghost" data-nvr-enc-back @click=${() => ((this.phase = this.presetMode ? 'select' : 'settings'), (this.line = ''))}>${tr('חזרה')}</sw-button>
      <sw-button slot="footer" variant="primary" data-nvr-enc-apply ?disabled=${!p.counts.change || p.batch_in_progress || this.busy} @click=${() => this.askConfirm()}>${p.counts.change ? (p.counts.change === 1 ? tr('החל על זרם אחד') : tr('החל על {n} זרמים', { n: p.counts.change })) : tr('החל')}</sw-button>`;
  }

  private askConfirm() {
    const p = this.plan;
    if (!p || !p.counts.change) return;
    this.line = '';
    this.confirmModel = encodingConfirmModel(p, this.nameOf, this.refusalKnown ? this.onRefusal : undefined);
    this.phase = 'confirm';
  }

  // ---------------------------------------------------------------------------------------------- the start (sent ONCE)

  private async start() {
    const p = this.plan;
    this.confirmModel = null;
    if (!p) return;
    this.busy = true;
    this.phase = 'preview';
    try {
      const b = await nvrBatch().startEncoding(startRequest(p, this.refusalKnown ? this.onRefusal : undefined));
      this.handOff(b);
    } catch (err) {
      // the answer may have been lost after the batch started: the active batch is read, the request is never repeated
      if (await takeActiveAfterLostAnswer(err, (a) => this.handOff(a))) return;
      const l = encErrorLine(errorShape(err));
      if (l.reload) {
        this.busy = false;
        await this.runPreview(true); // a read: the new plan replaces the old one; the person confirms again
      }
      this.line = l.text;
    } finally {
      this.busy = false;
    }
  }

  private handOff(b: Batch) {
    this.phase = 'closed';
    this.plan = null;
    this.emit('encoding-started', { batch: b });
  }

  // ---------------------------------------------------------------------------------------------- render

  render() {
    const open = this.phase === 'select' || this.phase === 'settings' || this.phase === 'preview';
    const heading = this.phase === 'settings' ? tr('ההגדרות החדשות') : this.phase === 'preview' ? tr('תצוגה מקדימה') : tr('שינוי קידוד לכמה מצלמות');
    return html`<sw-dialog wide ?open=${open} heading=${heading} data-nvr-enc data-phase=${this.phase} ?locked=${this.busy} @close=${(e: Event) => {
        e.stopPropagation();
        this.phase = 'closed';
      }}>
        ${this.phase === 'select' ? this.renderSelect() : this.phase === 'settings' ? this.renderSettings() : this.phase === 'preview' ? this.renderPreview() : nothing}
      </sw-dialog>
      <nvr-confirm .model=${this.phase === 'confirm' ? this.confirmModel : null}
        @confirm=${(e: Event) => {
          e.stopPropagation();
          void this.start();
        }}
        @cancel=${(e: Event) => {
          e.stopPropagation();
          this.confirmModel = null;
          this.phase = 'preview';
        }}></nvr-confirm>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'nvr-encoding-batch': NvrEncodingBatch;
  }
}

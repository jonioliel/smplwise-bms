import { html, css, svg, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-drawer';
import '../components/sw-dialog';
import '../components/sw-button';
import '../components/sw-field';
import '../components/sw-state-panel';
import './meter-readings';
import { ApiError, describeError } from '../api/client';
import { getMeter, listMeters, meterSeries, pauseMeter, removeMeter, renameMeter, replaceMeter, resumeMeter, type MeterDetail, type MeterStatus, type SeriesPoint, type SeriesStep } from '../api/electricity-meters';
import { fmtDate, fmtDateTime, fmtKwh, fmtTime } from './format';
import { checkMeterName, DUPLICATE_NAME_ERROR, meterNames, RENAME_HINT } from './meter-name';
import { elecCss } from './styles';
import { getReadingLog, type ReadingLog } from '../api/electricity-readings';
import type { OpenDialogDetail, ReadingsDialog } from './meter-readings';
import { MeterCardBase, meterCardCss, type MeterRange } from './meter-card-base';
import { tr } from '../i18n/msg/electricity';
import { chartBandX, chartLtr } from './chart-dir';

export const STATUS_LABEL: Record<MeterStatus, string> = { reporting: tr('מדווח'), stale: tr('לא מדווח'), paused: tr('מושהה') };
export const STATUS_CLASS: Record<MeterStatus, string> = { reporting: 'c-ok', stale: 'c-warn', paused: 'c-mut' };

type Range = MeterRange;
const RANGE_LABEL: Record<Range, string> = { hours: tr('24 שעות'), days: tr('30 ימים'), months: tr('12 חודשים') };
const REASON_LABEL: Record<string, string> = { install: tr('התקנה'), reset: tr('איפוס'), replace: tr('החלפת מונה'), source_change: tr('שינוי מקור') };

/** A bar chart of kWh: the oldest bar at the start side (right in RTL). Data-viz rules (MEDIA-polish): thin bars (at most 24 px), the
 * latest period in the accent and the rest in the soft tint, a value only on the latest and the highest bar (every value is in the
 * bar's own title and in the readings table). */
function barChart(data: { label: string; value: number }[], ariaLabel: string) {
  const W = 640;
  const H = 170;
  const pad = 26;
  if (!data.length) return html`<div class="mut">${tr('אין נתונים לתקופה')}</div>`;
  const max = Math.max(...data.map((d) => d.value), 1) * 1.15;
  const bw = (W - pad * 2) / data.length;
  const barW = Math.min(bw * 0.64, 24);
  const labelEvery = Math.ceil(data.length / 12);
  const hi = data.reduce((m, d, i) => (d.value > data[m].value ? i : m), 0);
  const ltr = chartLtr(); // FE5-07: the oldest bar at the start side of the page (left in the English interface)
  // the children come from the `svg` template tag: an `html` child inside an <svg> is an HTML-namespace element and never paints (the chart was blank)
  return html`<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label=${ariaLabel} data-chart>
    ${svg`<line x1=${pad} x2=${W - pad} y1=${H - 22} y2=${H - 22} class="grid" />`}
    ${data.map((d, i) => {
      const bh = Math.max(d.value > 0 ? 2 : 0, (d.value / max) * (H - 44));
      const x = chartBandX(i, bw, W, pad, ltr) + (bw - barW) / 2;
      const last = i === data.length - 1;
      return svg`<rect class=${last ? 'bar hi' : 'bar'} x=${x} y=${H - 22 - bh} width=${barW} height=${bh} rx="3"><title>${d.label}: ${fmtKwh(d.value)}</title></rect>
        ${i % labelEvery === 0 || last ? svg`<text x=${x + barW / 2} y=${H - 6} text-anchor="middle">${d.label}</text>` : nothing}
        ${last || i === hi ? svg`<text x=${x + barW / 2} y=${H - 27 - bh} text-anchor="middle" class="val">${Math.round(d.value)}</text>` : nothing}`;
    })}
  </svg>`;
}

/**
 * The meter card (mockup "כרטיס מונה"): a drawer with the status, the reading, the consumption chart, the counter lives (epochs) and the
 * actions - replace the counter, pause or resume, remove. Fires `close` and `changed` (after a change: the list reloads).
 * CR-DUP-METERS-2440: the drawer, the guarded load, the range switch and the actions row are electricity/meter-card-base.ts (shared with water).
 */
@customElement('elec-meter-card')
export class ElecMeterCard extends MeterCardBase<MeterDetail, 'remove' | 'replace' | 'rename' | Exclude<ReadingsDialog, ''>> {
  @state() private points: SeriesPoint[] = [];
  /** EL6: manual readings and calibrations of the meter, and the dialog's target */
  @state() private log: ReadingLog | null = null;
  @state() private logError = '';
  @state() private dlgDetail: OpenDialogDetail | null = null;
  @state() private newName = '';
  @state() private otherNames: string[] = [];
  @state() private nameError = '';
  @state() private finalReading = '';
  @state() private startReading = '0';
  @state() private note = '';
  @state() private replaceError = '';

  static styles = [
    elecCss,
    meterCardCss,
    css`
      dl.kv {
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 6px 14px;
        margin: 0;
        font-size: var(--sw-fs-sm);
      }
      dl.kv dt {
        color: var(--sw-text-3);
      }
      dl.kv dd {
        margin: 0;
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      h3 {
        margin: 0;
        font-size: var(--sw-fs-md);
        font-weight: var(--sw-fw-semibold);
      }
      svg.chart {
        inline-size: 100%;
        block-size: auto;
        display: block;
      }
      svg.chart .grid {
        stroke: var(--sw-border-strong);
      }
      svg.chart .bar {
        fill: color-mix(in srgb, var(--sw-accent) 38%, var(--sw-surface-3));
      }
      svg.chart .bar.hi {
        fill: var(--sw-accent);
      }
      svg.chart text {
        fill: var(--sw-text-3);
        font-size: var(--sw-fs-xs);
      }
      svg.chart text.val {
        fill: var(--sw-text-2);
      }
    `,
  ];

  constructor() {
    super('days');
  }

  protected fetchDetail() {
    return getMeter(this.meterId);
  }

  protected beforeLoad() {
    if (this.log?.meter_id !== this.meterId) this.log = null;
  }

  protected afterLoad() {
    void this.loadSeries();
    void this.loadLog();
  }

  protected async fetchSeries(range: Range, step: SeriesStep, from: string, to: string) {
    let pts = await meterSeries(this.meterId, step, from, to);
    if (range === 'months') pts = monthly(pts);
    return () => {
      this.points = pts;
    };
  }

  protected titles(d: MeterDetail) {
    return { heading: meterNames(d).primary, subheading: meterNames(d).secondary };
  }

  protected texts() {
    return { loadError: tr('לא ניתן לטעון את המונה'), retry: tr('נסה שוב') };
  }

  /** EL6: the meter's manual readings and calibrations (a failure shows in that section only). */
  private async loadLog() {
    const id = this.meterId;
    try {
      const l = await getReadingLog(id);
      if (id !== this.meterId) return;
      this.log = l;
      this.logError = '';
    } catch (err) {
      if (id === this.meterId) this.logError = describeError(err);
    }
  }

  private openReadingsDialog(e: CustomEvent<OpenDialogDetail>) {
    this.dlgDetail = e.detail;
    this.dlg = e.detail.kind;
  }

  /** After a reading or a calibration: the readings, the current value and the list all change. */
  private async onReadingsSaved(e: CustomEvent<ReadingLog>) {
    this.log = e.detail;
    this.fire('changed');
    await this.refresh();
    void this.loadSeries();
  }

  private label(p: SeriesPoint): string {
    const d = new Date(p.t);
    if (this.range === 'hours') return fmtTime(p.t).slice(0, 2);
    if (this.range === 'months') return `${d.getMonth() + 1}/${String(d.getFullYear()).slice(2)}`;
    return String(d.getDate());
  }

  private async toggleStatus() {
    const d = this.detail;
    if (!d || this.busy) return;
    this.busy = true;
    this.actionError = '';
    try {
      await (d.status === 'paused' ? resumeMeter(d) : pauseMeter(d));
      this.fire('changed');
      await this.load();
    } catch (err) {
      this.actionError = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private async confirmRemove() {
    const d = this.detail;
    if (!d || this.busy) return;
    this.busy = true;
    this.actionError = '';
    try {
      await removeMeter(d);
      this.dlg = '';
      this.fire('changed');
      this.fire('close');
    } catch (err) {
      this.actionError = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private openRename() {
    const d = this.detail;
    if (!d) return;
    this.newName = d.name;
    this.nameError = '';
    this.otherNames = [];
    this.dlg = 'rename';
    void this.updateComplete.then(() =>
      window.setTimeout(() => {
        const el = this.renderRoot.querySelector('[data-rename-input]') as HTMLInputElement | null;
        el?.focus();
        el?.select();
      }, 80),
    );
    // the duplicate check compares with the other meters (paused ones too); a failed read leaves the check to the server
    void listMeters().then((l) => (this.otherNames = l.filter((m) => m.id !== d.id).map((m) => m.name))).catch(() => undefined);
  }

  private async rename() {
    const d = this.detail;
    if (!d || this.busy) return;
    const chk = checkMeterName(this.newName, this.otherNames);
    if (chk.name && chk.name.toLocaleLowerCase() === d.name.trim().toLocaleLowerCase() && chk.name === d.name) return void (this.dlg = '');
    if (chk.error) return void (this.nameError = chk.error);
    this.busy = true;
    this.nameError = '';
    try {
      await renameMeter(d, chk.name);
      this.dlg = '';
      this.fire('changed');
      await this.refresh();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'revision_conflict') {
        this.nameError = tr('מישהו אחר שינה את המונה בינתיים. הנתונים רועננו, בדקו את השם ושמרו שוב.');
        await this.refresh();
      } else {
        this.nameError = describeError(err);
      }
    } finally {
      this.busy = false;
    }
  }

  private openReplace() {
    this.finalReading = this.detail?.reading_kwh != null ? String(this.detail.reading_kwh) : '';
    this.startReading = '0';
    this.note = '';
    this.replaceError = '';
    this.dlg = 'replace';
  }

  private async replace() {
    const d = this.detail;
    const fin = Number(this.finalReading);
    const start = Number(this.startReading);
    if (!d || this.busy) return;
    if (this.finalReading.trim() === '' || !Number.isFinite(fin) || fin < 0) return void (this.replaceError = tr('צריך להזין קריאה סופית תקינה'));
    if (this.startReading.trim() === '' || !Number.isFinite(start) || start < 0) return void (this.replaceError = tr('צריך להזין קריאת התחלה תקינה'));
    this.busy = true;
    this.replaceError = '';
    try {
      this.detail = await replaceMeter(d, { final_reading_kwh: fin, start_reading_kwh: start, note: this.note.trim() || undefined });
      this.dlg = '';
      this.fire('changed');
    } catch (err) {
      this.replaceError = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  protected renderBody(d: MeterDetail) {
    const data = this.points.map((p) => ({ label: this.label(p), value: p.kwh }));
    return html`<div class="body" data-meter-card=${d.id}>
      <div class="row"><span class="chip ${STATUS_CLASS[d.status]}" data-meter-status=${d.status}>${STATUS_LABEL[d.status]}</span></div>
      <dl class="kv">
        <dt>${tr('אזור')}</dt><dd>${d.area_name ?? '-'}${d.floor_name ? ` · ${d.floor_name}` : ''}</dd>
        <dt>${tr('קריאה נוכחית')}</dt><dd><span class="num">${fmtKwh(d.reading_kwh)}</span> <span class="mut">${tr('קוט״ש')}</span></dd>
        <dt>${tr('דיווח אחרון')}</dt><dd><span class="num">${fmtDateTime(d.last_report_at)}</span></dd>
        <dt>${tr('יחידה')}</dt><dd>${tr('קוט״ש')} · ${tr('מונה מצטבר')}</dd>
        <dt>${tr('בחשבונות')}</dt><dd>${d.accounts.length ? d.accounts.join(', ') : html`<span class="mut">-</span>`}</dd>
      </dl>
      <div class="row"><h3>${tr('צריכה')}</h3><span class="sp"></span>
        ${this.rangeSeg(tr('טווח'), (r) => RANGE_LABEL[r])}</div>
      ${this.chartError ? html`<div class="alert err" role="alert">${tr('לא ניתן לטעון את גרף הצריכה')}</div>` : barChart(data, tr('גרף צריכה, {range}', { range: RANGE_LABEL[this.range] }))}
      <h3>${tr('תקופות מונה')}</h3>
      <div class="list" data-epochs>${d.epochs.map((e) => html`<div class="li"><div class="grow"><div class="t1">${REASON_LABEL[e.reason] ?? e.reason} · <span class="num">${fmtDate(e.started_at)}</span></div>
        <div class="t2 wrap">${tr('קריאת התחלה')} <span class="num">${fmtKwh(e.start_reading_kwh)}</span>${e.ended_at ? html` · ${tr('עד')} <span class="num">${fmtDate(e.ended_at)}</span>` : ''}${e.note ? ` · ${e.note}` : ''}</div></div>${e.ended_at ? nothing : html`<span class="chip acc nodot">${tr('פעיל')}</span>`}</div>`)}</div>
      <elec-meter-readings .log=${this.log} error=${this.logError} ?canManage=${this.canManage} @open-dialog=${(e: CustomEvent<OpenDialogDetail>) => this.openReadingsDialog(e)}></elec-meter-readings>
      ${this.actionError ? html`<div class="alert err" role="alert" data-meter-action-error>${this.actionError}</div>` : nothing}
      ${this.canManage
        ? this.actionsRow({
            rename: tr('שינוי שם'),
            replace: tr('החלפת מונה'),
            pause: d.status === 'paused' ? tr('חידוש') : tr('השהיה'),
            remove: tr('הסרה'),
            pauseDisabled: this.busy,
            onRename: () => this.openRename(),
            onReplace: () => this.openReplace(),
            onPause: () => void this.toggleStatus(),
            onRemove: () => {
              this.actionError = '';
              this.dlg = 'remove';
            },
          })
        : nothing}
    </div>`;
  }

  protected renderDialogs() {
    const finalBad = !!this.replaceError && !this.finalReading;
    return html`
      <sw-dialog ?open=${this.dlg === 'remove'} heading=${tr('הסרת המונה')} data-meter-remove-dialog @close=${() => (this.dlg = '')}>
        <div>${tr('המונה יוסר מהרשימה. הנתונים שנאספו יישמרו.')}</div>
        ${this.actionError && this.dlg === 'remove' ? html`<div class="alert err" role="alert">${this.actionError}</div>` : nothing}
        <sw-button slot="footer" variant="danger" data-meter-remove-confirm ?disabled=${this.busy} @click=${() => void this.confirmRemove()}>${tr('הסרה')}</sw-button>
        <sw-button slot="footer" @click=${() => (this.dlg = '')}>${tr('ביטול')}</sw-button>
      </sw-dialog>
      <sw-dialog ?open=${this.dlg === 'rename'} heading=${tr('שינוי שם המונה')} data-meter-rename-dialog @close=${() => (this.dlg = '')}>
        ${(() => {
          const chk = checkMeterName(this.newName, this.otherNames);
          const same = chk.name === this.detail?.name; // keeping the current name is never a collision (an old duplicate may exist)
          if (same) chk.duplicate = false;
          return html`<div class="fld">
            <label for="rn">${tr('שם המונה')}</label>
            <div class="inp ${this.nameError ? 'err' : ''}"><input id="rn" data-rename-input autocomplete="off" aria-invalid=${this.nameError ? 'true' : 'false'} aria-describedby="rn-msg" .value=${this.newName}
              @input=${(e: Event) => { this.newName = (e.target as HTMLInputElement).value; this.nameError = ''; }}
              @keydown=${(e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); void this.rename(); } }} /></div>
            <div id="rn-msg">
              ${this.nameError ? html`<div class="msg" role="alert" data-rename-error>${this.nameError}</div>` : nothing}
              ${!this.nameError && chk.duplicate ? html`<div class="msg" role="alert" data-rename-dup>${DUPLICATE_NAME_ERROR}</div>` : nothing}
              <div class="mut" data-rename-hint>${RENAME_HINT}</div>
            </div>
          </div>`;
        })()}
        <sw-button slot="footer" variant="primary" data-rename-save ?disabled=${this.busy || (checkMeterName(this.newName, this.otherNames).duplicate && this.newName.trim() !== this.detail?.name)} @click=${() => void this.rename()}>${tr('שמירה')}</sw-button>
        <sw-button slot="footer" @click=${() => (this.dlg = '')}>${tr('ביטול')}</sw-button>
      </sw-dialog>
      <sw-dialog ?open=${this.dlg === 'replace'} heading=${tr('החלפת מונה')} data-meter-replace-dialog @close=${() => (this.dlg = '')}>
        <div class="form">
          <sw-field class="fld" label=${tr('קריאה סופית של המונה הישן')} unit=${tr('קוט״ש')}><input id="fr" class=${finalBad ? 'err' : ''} aria-invalid=${finalBad ? 'true' : 'false'} data-replace-final inputmode="decimal" .value=${this.finalReading} @input=${(e: Event) => (this.finalReading = (e.target as HTMLInputElement).value)} /></sw-field>
          <sw-field class="fld" label=${tr('קריאת התחלה של המונה החדש')} unit=${tr('קוט״ש')}><input id="sr" data-replace-start inputmode="decimal" .value=${this.startReading} @input=${(e: Event) => (this.startReading = (e.target as HTMLInputElement).value)} /></sw-field>
          <sw-field class="fld wide" label=${tr('הערה (לא חובה)')}><input id="nt" data-replace-note .value=${this.note} @input=${(e: Event) => (this.note = (e.target as HTMLInputElement).value)} /></sw-field>
          ${this.replaceError ? html`<div class="alert err wide" role="alert" data-replace-error>${this.replaceError}</div>` : nothing}
        </div>
        <sw-button slot="footer" variant="primary" data-replace-save ?disabled=${this.busy} @click=${() => void this.replace()}>${tr('החלפה')}</sw-button>
        <sw-button slot="footer" @click=${() => (this.dlg = '')}>${tr('ביטול')}</sw-button>
      </sw-dialog>
      ${this.dlg === 'reading' || this.dlg === 'calibrate' || this.dlg === 'undo-reading' || this.dlg === 'undo-calibration'
        ? html`<elec-reading-dialogs .meterId=${this.meterId} .log=${this.log} .kind=${this.dlg} .targetId=${this.dlgDetail?.id ?? ''} .presetFactor=${this.dlgDetail?.factor ?? ''}
            .presetAnchor=${this.dlgDetail?.anchor ?? ''} @close=${() => { this.dlg = ''; this.dlgDetail = null; }} @saved=${(e: CustomEvent<ReadingLog>) => void this.onReadingsSaved(e)}></elec-reading-dialogs>`
        : nothing}`;
  }
}

/** Daily points to calendar months (sum of kWh). */
function monthly(points: SeriesPoint[]): SeriesPoint[] {
  const by = new Map<string, number>();
  for (const p of points) {
    const d = new Date(p.t);
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01T00:00:00Z`;
    by.set(k, (by.get(k) ?? 0) + p.kwh);
  }
  return [...by.entries()].map(([t, kwh]) => ({ t, kwh: Math.round(kwh * 100) / 100 }));
}

declare global {
  interface HTMLElementTagNameMap {
    'elec-meter-card': ElecMeterCard;
  }
}

import { html, css, svg, nothing, type TemplateResult } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-drawer';
import '../components/sw-dialog';
import '../components/sw-button';
import '../components/sw-field';
import '../components/sw-checkbox';
import '../components/sw-state-panel';
import './meter-readings';
import './ratio-dialog';
import { ApiError, describeError } from '../api/client';
import { getMeter, listMeters, meterUse, pauseMeter, previewReplaceMeter, placeMeter, removeMeter, renameMeter, replaceMeter, resumeMeter, setLimit, type MeterDetail, type MeterStatus, type ReplacePreview, type SeriesPoint, type SeriesStep } from '../api/electricity-meters';
import { connectPlaces, type ConnectPlaces } from '../api/electricity-connect';
import { checkedOf } from '../components/sw-checkbox-logic';
import { seen } from '../components/seen';
import { placeIds, placeKey, ratioOf } from './connect-logic';
import { placeGroups, placeKeyText } from './connect-words';
import { SharedEdit, type EditFields } from '../components/shared-edit';
import { conflictBox } from '../components/edit-conflict-box';
import './place-gap';
import type { MeterCaughtUp } from '../api/generated/wire-consumption';
import { gapMark, gapNote } from './meter-gap-note';
import { afterRatio, fmtDate, fmtDateTime, fmtKwh, fmtReading, fmtTime } from './format';
import { checkMeterName, DUPLICATE_NAME_ERROR, meterNames, RENAME_HINT } from './meter-name';
import './silent-dialog';
import './limit-dialog';
import { storeLimit } from './meter-limit';
import { silentText } from './silent-time';
import { elecCss } from './styles';
import { spotOf } from './unit-name';
import { getReadingLog, type ReadingLog } from '../api/electricity-readings';
import type { OpenDialogDetail, ReadingsDialog } from './meter-readings';
import { MeterCardBase, meterCardCss, type MeterRange } from './meter-card-base';
import { tr } from '../i18n/msg/electricity';
import { vt } from '../i18n/virtual-meters';
import { virtualStore } from '../virtual-meters/store';
import { namesText } from '../virtual-meters/words';
import { chartBandX, chartLtr } from './chart-dir';
import { LiveTouches, meterLive } from '../meter-control/live';

export const STATUS_LABEL: Record<MeterStatus, string> = { reporting: tr('מדווח'), stale: tr('לא מדווח'), paused: tr('מושהה') };
export const STATUS_CLASS: Record<MeterStatus, string> = { reporting: 'c-ok', stale: 'c-warn', paused: 'c-mut' };

type Range = MeterRange;
const RANGE_LABEL: Record<Range, string> = { hours: tr('24 שעות'), days: tr('30 ימים'), months: tr('12 חודשים') };
/** The place dialog as a form: each of the two is one thing to a person. */
interface PlaceForm { place: string; main: boolean }
const PLACE_FIELDS: EditFields<PlaceForm, keyof PlaceForm> = { place: { of: ['place'] }, main: { of: ['main'] } };
const placeForm = (d: MeterDetail): PlaceForm => ({ place: placeKey(d.place), main: !!d.main });
const REASON_LABEL: Record<string, string> = { install: tr('התקנה'), reset: tr('איפוס'), replace: tr('החלפת מונה'), source_change: tr('שינוי מקור') };

/** A bar chart of kWh: the oldest bar at the start side (right in RTL). Data-viz rules (MEDIA-polish): thin bars (at most 24 px), the
 * latest period in the accent and the rest in the soft tint, a value only on the latest and the highest bar (every value is in the
 * bar's own title and in the readings table). */
function barChart(data: { label: string; value: number; mark?: string }[], ariaLabel: string) {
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
      return svg`<rect class=${last ? 'bar hi' : 'bar'} x=${x} y=${H - 22 - bh} width=${barW} height=${bh} rx="3"><title>${d.label}: ${fmtKwh(d.value)}${d.mark ?? ''}</title></rect>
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
export class ElecMeterCard extends MeterCardBase<MeterDetail, 'remove' | 'replace' | 'rename' | 'place' | 'silent' | 'limit' | 'ratio' | Exclude<ReadingsDialog, ''>> {
  /** METER-CONTROL-2780: drawn again when what the meters say now changes. */
  protected readonly live = new LiveTouches(this);
  @state() private points: SeriesPoint[] = [];
  @state() private gaps: MeterCaughtUp[] = [];
  /** EL6: manual readings and calibrations of the meter, and the dialog's target */
  @state() private log: ReadingLog | null = null;
  @state() private logError = '';
  @state() private dlgDetail: OpenDialogDetail | null = null;
  @state() private newName = '';
  @state() private otherNames: string[] = [];
  @state() private nameError = '';
  @state() private finalReading = '';
  @state() private startReading = '0';
  /** METERS-RATIO-2790: the ratio of the new meter; asked only where the old one had one */
  @state() private newRatio = '';
  @state() private note = '';
  @state() private replaceError = '';
  @state() private places: ConnectPlaces | null = null;
  /** LOST-EDITS-2820: the place and the mark as they are chosen, over the meter they were read from (`placeOf`) */
  @state() private place: SharedEdit<PlaceForm, keyof PlaceForm> | null = null;
  private placeOf: MeterDetail | null = null;
  private placeRefused = false;
  @state() private placeError = '';
  /** FIX-UTIL3-2571 (CU3-03): what the replacement would do (shown before it is saved), and the explicit confirmation of an outlier */
  @state() private replacePv: ReplacePreview | null = null;
  @state() private replaceOk = false;
  /** METER-REPLACE-REFUSED-READING-2810: counts the changes of the numbers, so an answer about older ones is not shown beside the new. */
  private replaceAsk = 0;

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
    const use = await meterUse(this.meterId, step, from, to);
    const pts = range === 'months' ? monthly(use.points) : use.points;
    return () => {
      this.points = pts;
      this.gaps = use.gaps;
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
    if (e.detail.meter_id === this.meterId) this.log = e.detail;
    this.fire('changed');
    await this.refresh();
    void this.loadSeries();
  }

  /** METERS-RATIO-2790: after a correction the reading, the consumption, the counter lives and the typed readings all change. */
  private async onRatioSaved(d: MeterDetail) {
    this.closeDialog(d);
    this.fire('changed');
    await this.refresh();
    void this.loadSeries();
    void this.loadLog();
  }

  private label(p: SeriesPoint): string {
    const d = new Date(p.t);
    if (this.range === 'hours') return fmtTime(p.t).slice(0, 2);
    if (this.range === 'months') return `${d.getMonth() + 1}/${String(d.getFullYear()).slice(2)}`;
    return String(d.getDate());
  }

  private async toggleStatus() {
    const d = this.detail;
    if (!d || this.busy || !this.isOn(d)) return;
    this.busy = true;
    this.actionError = '';
    try {
      await (d.status === 'paused' ? resumeMeter(d) : pauseMeter(d));
      this.fire('changed');
      if (this.isOn(d)) await this.load();
    } catch (err) {
      if (this.isOn(d)) this.actionError = describeError(err);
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
      this.closeDialog(d);
      this.fire('changed');
      if (this.isOn(d)) this.fire('close');
    } catch (err) {
      if (this.isOn(d)) this.actionError = describeError(err);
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
    void listMeters().then((l) => this.isOn(d) && (this.otherNames = l.filter((m) => m.id !== d.id).map((m) => m.name))).catch(() => undefined);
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
      this.closeDialog(d);
      this.fire('changed');
      await this.refresh();
    } catch (err) {
      if (!this.isOn(d)) return;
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

  /** METERS-EASY-CONNECT-2780: the place and the "main meter" mark, together. */
  private openPlace() {
    const d = this.detail;
    if (!d) return;
    this.place = new SharedEdit(PLACE_FIELDS, placeForm(d));
    this.placeOf = d;
    this.placeRefused = false;
    this.placeError = '';
    this.dlg = 'place';
    void connectPlaces().then((p) => (this.places = p), (err: unknown) => (this.placeError = describeError(err)));
  }

  private setPlace(part: Partial<PlaceForm>) {
    this.place?.set(part);
    this.requestUpdate();
  }

  private async savePlace() {
    const [d, e] = [this.placeOf, this.place];
    if (!d || !e || !this.isOn(d) || !this.places || this.busy || e.both.length) return;
    const { changed, draft } = e;
    if (!changed.length) return this.closeDialog(d);
    this.busy = true;
    this.placeError = '';
    try {
      const main = changed.includes('main') ? { main: draft.main } : {};
      await placeMeter(d, changed.includes('place') ? { ...placeIds(draft.place, this.places), ...main } : main);
      this.closeDialog(d);
      this.fire('changed');
      await this.refresh();
    } catch (err) {
      if (!this.isOn(d)) return;
      const refused = err instanceof ApiError && err.code === 'revision_conflict';
      if (refused) await this.refresh();
      if (this.detail && this.isOn(this.detail) && this.detail !== d) e.moved(placeForm((this.placeOf = this.detail)));
      this.placeRefused = refused; // after any other failure nobody knows that it was not saved, and pressing again does not help who may not
      if (!refused || (!e.theirs.length && !e.both.length)) this.placeError = describeError(err); // after a refusal what changed is said
    } finally {
      this.busy = false;
    }
  }

  private async setLimit(kw: number): Promise<number | null> {
    const d = this.detail;
    return d ? storeLimit(d, async () => this.show(await getMeter(d.id)), (m) => m.max_kw, (m) => setLimit(m, kw)) : null;
  }

  private get ratio(): number {
    return this.detail?.ratio || 1;
  }

  /** METERS-EASY-CONNECT-2780: with a transformer ratio a reading is typed as the face of the meter shows it; the energy it stands for is beside it. */
  private faceHint(typed: string, ratio = this.ratio): string {
    if (this.ratio === 1) return '';
    const kwh = afterRatio(typed, ratio);
    return kwh == null ? tr('כמו שכתוב על המונה') : tr('כמו שכתוב על המונה. אחרי יחס שנאי {ratio}: {kwh} קוט״ש', { ratio, kwh: fmtReading(kwh) });
  }

  private openReplace() {
    this.finalReading = this.detail?.reading_kwh != null ? String(Math.round((this.detail.reading_kwh / this.ratio) * 1000) / 1000) : ''; // as the face shows it
    this.startReading = ''; // METER-REPLACE-START-2800: nobody's number until a person reads it off the new meter
    this.newRatio = String(this.ratio);
    this.note = '';
    this.replaceError = '';
    this.replacePv = null;
    this.replaceOk = false;
    this.replaceAsk++;
    this.dlg = 'replace';
  }

  /** A changed reading drops the preview: the next press previews again. */
  private replaceInput(k: 'finalReading' | 'startReading' | 'newRatio' | 'note', v: string) {
    this[k] = v;
    if (k !== 'note') {
      this.replacePv = null;
      this.replaceOk = false;
      this.replaceAsk++;
    }
  }

  /** METER-REPLACE-START-2800: what the source shows now, once it is not a number of the old meter: one press takes it. */
  private startProposal() {
    const v = this.detail?.new_meter_kwh;
    if (v == null || this.startReading.trim()) return nothing;
    return html`<div class="wide"><sw-button size="sm" data-replace-proposal @click=${() => this.replaceInput('startReading', String(v))}>${tr('המונה מראה עכשיו {v}, להשתמש במספר הזה', { v: fmtReading(v) })}</sw-button></div>`;
  }

  private async replace() {
    const d = this.detail;
    const fin = Number(this.finalReading);
    const start = Number(this.startReading);
    if (!d || this.busy) return;
    if (this.finalReading.trim() === '' || !Number.isFinite(fin) || fin < 0) return void (this.replaceError = tr('צריך להזין קריאה סופית תקינה'));
    if (this.startReading.trim() === '' || !Number.isFinite(start) || start < 0) return void (this.replaceError = tr('צריך להזין קריאת התחלה תקינה'));
    const ratio = ratioOf(this.newRatio);
    if (ratio === null) return void (this.replaceError = tr('יחס שנאי: מספר, או כמו שכתוב על השנאי: 200/5'));
    const body = { final_reading_kwh: fin, start_reading_kwh: start, ...(ratio === this.ratio ? {} : { ratio }) };
    // FIX-UTIL3-2571 (CU3-03): the first press shows what the final reading adds; an outlier needs the explicit confirmation
    if (this.replacePv?.needs_confirm && !this.replaceOk) return void (this.replaceError = tr('צריך לאשר שבדקתם את הקריאה הסופית'));
    this.busy = true;
    this.replaceError = '';
    const ask = this.replaceAsk;
    try {
      if (!this.replacePv) {
        const pv = await previewReplaceMeter(d, body);
        if (this.isOn(d) && ask === this.replaceAsk) this.replacePv = pv;
        return;
      }
      const shown = this.replacePv;
      this.show(await replaceMeter(d, { ...body, note: this.note.trim() || undefined, confirm: shown.needs_confirm && this.replaceOk, seen: shown.warnings.map((w) => w.code) }));
      this.closeDialog(d);
      this.fire('changed');
    } catch (err) {
      if (!this.isOn(d)) return;
      const pv = err instanceof ApiError && err.code === 'replacement_needs_confirm' ? (err.body.details?.preview as ReplacePreview | undefined) : undefined;
      if (pv && ask === this.replaceAsk) {
        this.replacePv = pv;
        this.replaceOk = false;
      }
      this.replaceError = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  /** The start reading is far from what the new meter shows now, both as numbers on the face of the meter, and the energy that would be added. */
  private startJump(s: ReplacePreview['start']): string {
    const face = (kwh: number | null | undefined) => fmtReading(kwh == null ? null : kwh / (s?.ratio || 1));
    return (s?.added_kwh ?? 0) < 0
      ? tr('המונה מראה עכשיו {shown}, פחות מקריאת ההתחלה {start}. בדקו שהקלדתם את המספר שכתוב על המונה.', { shown: face(s?.shown_kwh), start: face(s?.reading_kwh) })
      : tr('המונה מראה עכשיו {shown}, וקריאת ההתחלה היא {start}. ההפרש יתווסף לצריכה: {kwh} קוט״ש.', { shown: face(s?.shown_kwh), start: face(s?.reading_kwh), kwh: fmtKwh(s?.added_kwh) });
  }

  /** METER-REPLACE-REFUSED-READING-2810: what happens with a final reading that is not counted, and what to do when it is right. */
  private finalLeftOut(f: ReplacePreview['final']): string {
    if (f?.not_counted_kwh == null) return tr('הקריאה הסופית לא תיספר. בדקו אותה.');
    const said = tr('ההפרש לא יחויב, והחשבון של התקופה יגיד את זה.');
    return f.possible_kwh == null ? said : `${said} ${tr('אם הקריאה נכונה, העלו קודם את המגבלה של המונה, ואז היא תיספר.')}`;
  }

  /** FIX-UTIL3-2571 (CU3-03): the preview - the consumption the final reading adds, the recent daily use, the warnings, the undo window. */
  private replacePreview() {
    const p = this.replacePv;
    if (!p) return nothing;
    const f = p.final;
    const main = !f
      ? tr('בלי קריאה סופית לא תתווסף צריכה למונה הישן.')
      : f.effect === 'allocation'
        ? tr('הקריאה הסופית תוסיף {kwh} קוט״ש למונה הישן, מהדיווח האחרון ({from}) ועד ההחלפה.', { kwh: fmtKwh(f.added_kwh), from: fmtDateTime(f.from) })
        : f.reason === 'below_counter'
          ? tr('הקריאה הסופית נמוכה מהקריאה האחרונה במערכת ({kwh} קוט״ש). היא תישמר להשוואה בלבד ולא תתווסף צריכה.', { kwh: fmtKwh(f.last_reading_kwh) })
          : f.not_counted_kwh == null
            ? tr('הקריאה הסופית תישמר להשוואה בלבד ולא תתווסף צריכה (אין קריאה אחרונה ברורה של המונה במערכת).')
            : f.possible_kwh == null
              ? tr('הקריאה הסופית לא תיספר, כי הקריאה האחרונה של המונה במערכת לא ברורה. היא גבוהה ממנה ב־{kwh} קוט״ש.', { kwh: fmtKwh(f.not_counted_kwh) })
              : tr('הקריאה הסופית לא תיספר: היא גבוהה ב־{kwh} קוט״ש מהקריאה האחרונה ({from}), והמונה יכול למדוד מאז עד {most} קוט״ש.', { kwh: fmtKwh(f.not_counted_kwh), from: fmtDateTime(f.from), most: fmtKwh(f.possible_kwh) });
    return html`<div class="alert ${p.needs_confirm ? 'warn' : 'info'} wide" role="status" data-replace-preview=${p.needs_confirm ? 'confirm' : 'ok'}>
      <div>
        <div data-replace-preview-main>${main}</div>
        ${p.start.old_meter_shown ? html`<div data-replace-old-shown>${tr('כרגע מתקבל עוד המספר של המונה הישן. הספירה תתחיל כשיגיע המספר של המונה החדש.')}</div>` : nothing}
        ${f?.typical_daily_kwh != null ? html`<div class="mut" data-replace-typical>${tr('יום טיפוסי בחודש האחרון: {kwh} קוט״ש. הצפוי לפער הזה: {exp} קוט״ש.', { kwh: fmtKwh(f.typical_daily_kwh), exp: fmtKwh(f.expected_kwh) })}</div>` : nothing}
        ${p.warnings.map((w) => html`<div data-replace-warning=${w.code}><b>${w.code === 'outlier'
          ? tr('הצריכה שתתווסף גבוהה בהרבה מהשימוש בימים האחרונים. בדקו את הקריאה.')
          : w.code === 'start_jump'
            ? this.startJump(p.start)
          : w.code === 'final_not_counted'
            ? this.finalLeftOut(f)
          : tr('המערכת זיהתה איפוס במונה ב-{at} - ייתכן שזו ההחלפה עצמה. קריאה סופית תוסיף את הצריכה פעם שנייה; אפשר להחליף בלי קריאה סופית.', { at: fmtDateTime(w.at) })}</b></div>`)}
        ${p.needs_confirm
          ? html`<sw-checkbox data-replace-confirm .checked=${this.replaceOk} label=${tr('בדקתי את הקריאה, להחליף בכל זאת')} @change=${(e: Event) => { this.replaceOk = checkedOf(e); this.replaceError = ''; }}></sw-checkbox>`
          : nothing}
        ${f?.effect === 'allocation' ? html`<div class="mut" data-replace-undo>${tr('אפשר לבטל את הקריאה הסופית תוך {h} שעות ברשימת הקריאות הידניות, כל עוד לא הופק חשבון.', { h: p.undo_window_hours })}</div>` : nothing}
      </div>
    </div>`;
  }

  protected renderBody(d: MeterDetail) {
    return html`<div class="body" data-meter-card=${d.id}>
      ${this.renderStatus(d)}
      ${this.renderFacts(d)}
      ${this.renderUse()}
      ${this.renderEpochs(d)}
      ${this.renderReadings()}
      ${this.renderManage(d)}
    </div>`;
  }

  // ---- the parts of the card (METER-CONTROL-2780: the meter's page puts the same parts side by side, src/meter-control/meter-page.ts)
  protected renderStatus(d: MeterDetail): TemplateResult {
    return html`<div class="row"><span class="chip ${STATUS_CLASS[d.status]}" data-meter-status=${d.status}>${STATUS_LABEL[d.status]}</span>${d.main ? html`<span class="chip c-acc nodot" data-meter-main>${tr('מונה ראשי')}</span>` : nothing}${meterLive()?.mark(d.id)}<span class="sp"></span>${meterLive()?.allValues(d.id)}</div>`;
  }

  protected renderFacts(d: MeterDetail): TemplateResult {
    return html`<dl class="kv">
        <dt>${d.place ? tr('מיקום') : tr('אזור')}</dt><dd data-meter-spot>${spotOf(d).name ?? '-'}${d.floor_name ? ` · ${d.floor_name}` : ''}</dd>
        ${d.place && d.area_name ? html`<dt>${tr('אזור')}</dt><dd data-meter-area>${d.area_name}</dd>` : nothing}
        <dt>${tr('קריאה נוכחית')}</dt><dd><span class="num">${fmtKwh(d.reading_kwh)}</span> <span class="mut">${tr('קוט״ש')}</span></dd>
        <dt>${tr('דיווח אחרון')}</dt><dd><span class="num">${fmtDateTime(d.last_report_at)}</span></dd>
        ${d.waits_until && Date.parse(d.waits_until) > Date.now() ? html`<dt>${tr('צריכה')}</dt><dd data-meter-waits>${tr('ממתינה לבירור, עד {t} לכל היותר', { t: fmtDateTime(d.waits_until) })}</dd>` : nothing}
        ${d.silent_after ? html`<dt>${tr('לא מדווח אחרי')}</dt><dd data-meter-silent-after>${silentText(d.silent_after)}</dd>` : nothing}
        <dt>${tr('יחידה')}</dt><dd>${tr('קוט״ש')} · ${tr('מונה מצטבר')}</dd>
        ${d.max_kw ? html`<dt>${tr('מגבלת הספק')}</dt><dd data-meter-limit-now><span class="num">${d.max_kw.toLocaleString('en-US')}</span> ${tr('קילוואט')}</dd>` : nothing}
        ${d.ratio != null && d.ratio !== 1 ? html`<dt>${tr('יחס שנאי')}</dt><dd><span class="num" data-meter-ratio>${d.ratio}</span></dd>` : nothing}
        <dt>${tr('בקבוצות')}</dt><dd>${d.accounts.length ? d.accounts.join(', ') : html`<span class="mut">-</span>`}</dd>
      </dl>`;
  }

  protected renderUse(): TemplateResult {
    const data = this.points.map((p) => ({ label: this.label(p), value: p.kwh, mark: gapMark(p.gap) }));
    const silent = this.detail?.status === 'stale' && this.detail.last_report_at ? fmtDateTime(this.detail.last_report_at) : null;
    return html`<div class="row"><h3>${tr('צריכה')}</h3><span class="sp"></span>
        ${this.rangeSeg(tr('טווח'), (r) => RANGE_LABEL[r])}</div>
      ${this.chartError ? html`<div class="alert err" role="alert">${tr('לא ניתן לטעון את גרף הצריכה')}</div>` : html`${barChart(data, tr('גרף צריכה, {range}', { range: RANGE_LABEL[this.range] }))}${gapNote(this.gaps, silent)}`}`;
  }

  protected renderEpochs(d: MeterDetail): TemplateResult {
    return html`<h3>${tr('תקופות מונה')}</h3>
      <div class="list" data-epochs>${d.epochs.map((e) => html`<div class="li"><div class="grow"><div class="t1">${REASON_LABEL[e.reason] ?? e.reason} · <span class="num">${fmtDate(e.started_at)}</span></div>
        <div class="t2 wrap">${tr('קריאת התחלה')} <span class="num">${fmtKwh(e.start_reading_kwh)}</span>${e.ended_at ? html` · ${tr('עד')} <span class="num">${fmtDate(e.ended_at)}</span>` : ''}${e.note ? ` · ${e.note}` : ''}</div></div>${e.ended_at ? nothing : html`<span class="chip acc nodot">${tr('פעיל')}</span>`}</div>`)}</div>`;
  }

  protected renderReadings(): TemplateResult {
    return html`<elec-meter-readings .log=${this.log} error=${this.logError} ?canManage=${this.canManage} @open-dialog=${(e: CustomEvent<OpenDialogDetail>) => this.openReadingsDialog(e)}></elec-meter-readings>`;
  }

  protected renderManage(d: MeterDetail): TemplateResult {
    return html`${this.actionError ? html`<div class="alert err" role="alert" data-meter-action-error>${this.actionError}</div>` : nothing}
      ${this.canManage
        ? this.actionsRow({
            rename: tr('שינוי שם'),
            place: tr('מיקום'),
            silent: tr('זמן דיווח'),
            limit: tr('מגבלת הספק'),
            ratio: tr('יחס שנאי'),
            replace: tr('החלפת מונה'),
            pause: d.status === 'paused' ? tr('חידוש') : tr('השהיה'),
            remove: tr('הסרה'),
            pauseDisabled: this.busy,
            onRename: () => this.openRename(),
            onPlace: () => this.openPlace(),
            onSilent: () => (this.dlg = 'silent'),
            onLimit: () => (this.dlg = 'limit'),
            onRatio: () => (this.dlg = 'ratio'),
            onReplace: () => this.openReplace(),
            onPause: () => void this.toggleStatus(),
            onRemove: () => {
              this.actionError = '';
              this.dlg = 'remove';
            },
          })
        : nothing}`;
  }

  protected renderDialogs() {
    const d = this.detail;
    const finalBad = !!this.replaceError && !this.finalReading;
    return html`
      <sw-dialog ?open=${this.dlg === 'remove'} heading=${tr('הסרת המונה')} subheading=${d ? this.titles(d).heading : ''} data-meter-remove-dialog @close=${() => (this.dlg = '')}>
        <div>${tr('המונה יוסר מהרשימה. הנתונים שנאספו יישמרו.')}</div>
        ${((held) => (held.length ? html`<p data-meter-held>${vt('heldBy', { names: namesText(held.map((v) => v.name)) })}</p>` : nothing))(virtualStore.holding(this.meterId))}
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
      <sw-dialog ?open=${this.dlg === 'place'} heading=${tr('מיקום המונה')} data-meter-place-dialog @close=${() => (this.dlg = '')}>
        <sw-field class="fld" label=${tr('יחידה או קומה')}>
          <select id="pl" data-place-select ?disabled=${this.busy || !this.places?.floors.length} @change=${(e: Event) => this.setPlace({ place: (e.target as HTMLSelectElement).value })}>
            <option value="" .selected=${!this.place?.draft.place}>${this.places ? tr('בלי מיקום') : tr('טוען…')}</option>
            ${this.places ? placeGroups(this.places).map((g) => html`<optgroup label=${g.label}>${g.options.map((o) => html`<option value=${o.key} .selected=${o.key === this.place?.draft.place}>${o.label}</option>`)}</optgroup>`) : nothing}</select></sw-field>
        <elec-place-gap .places=${this.places} back=${tr('חזרה למונה')}></elec-place-gap>
        ${this.places?.units.length ? html`<div class="mut">${tr('מונה בלי יחידה הוא משותף, למשל מעלית או תאורת מדרגות.')}</div>` : nothing}
        <sw-checkbox data-place-main label=${tr('מונה ראשי: מודד גם את המונים שאחריו ולא נספר בסך הכול')} ?checked=${!!this.place?.draft.main} ?disabled=${this.busy} @change=${(e: Event) => this.setPlace({ main: checkedOf(e) })}></sw-checkbox>
        ${this.place ? conflictBox(this.place, { label: (f) => (f === 'place' ? tr('יחידה או קומה') : tr('מונה ראשי')), value: (f, m) => (f === 'main' ? (m.main ? tr('כן') : tr('לא')) : (this.places && placeKeyText(m.place, this.places)) || tr('בלי מיקום')), disabled: this.busy, refused: this.placeRefused, chosen: () => this.requestUpdate() }) : nothing}
        ${this.placeError ? html`<div class="alert err" role="alert" data-place-error ${seen(this.placeError)}>${this.placeError}</div>` : nothing}
        <sw-button slot="footer" variant="primary" data-place-save ?disabled=${this.busy || !this.places || !!this.place?.both.length} @click=${() => void this.savePlace()}>${tr('שמירה')}</sw-button>
        <sw-button slot="footer" @click=${() => (this.dlg = '')}>${tr('ביטול')}</sw-button>
      </sw-dialog>
      ${this.dlg === 'silent' && d
        ? html`<elec-silent-dialog .meters=${[d]} @close=${() => (this.dlg = '')} @saved=${() => this.saved(d)}></elec-silent-dialog>`
        : nothing}
      ${this.dlg === 'limit' && d
        ? html`<elec-limit-dialog .value=${d.max_kw ?? 0} .ratio=${this.ratio} .save=${(kw: number) => this.setLimit(kw)} @close=${() => (this.dlg = '')} @saved=${() => this.saved(d)}></elec-limit-dialog>`
        : nothing}
      <sw-dialog ?open=${this.dlg === 'replace'} heading=${tr('החלפת מונה')} data-meter-replace-dialog @close=${() => (this.dlg = '')}>
        <div class="form">
          <sw-field class="fld" label=${tr('קריאה סופית של המונה הישן')} unit=${tr('קוט״ש')} hint=${this.faceHint(this.finalReading)}><input id="fr" class=${finalBad ? 'err' : ''} aria-invalid=${finalBad ? 'true' : 'false'} data-replace-final inputmode="decimal" .value=${this.finalReading} @input=${(e: Event) => this.replaceInput('finalReading', (e.target as HTMLInputElement).value)} /></sw-field>
          <sw-field class="fld" label=${tr('קריאת התחלה של המונה החדש')} unit=${tr('קוט״ש')} hint=${this.faceHint(this.startReading, ratioOf(this.newRatio) ?? this.ratio) || tr('כמו שכתוב על המונה')}><input id="sr" data-replace-start inputmode="decimal" .value=${this.startReading} @input=${(e: Event) => this.replaceInput('startReading', (e.target as HTMLInputElement).value)} /></sw-field>
          ${this.startProposal()}
          ${this.ratio === 1 ? nothing : html`<sw-field class="fld wide" label=${tr('יחס שנאי של המונה החדש')} hint=${tr('כמו שכתוב על השנאי, למשל 200/5')}><input id="nr" data-replace-ratio inputmode="decimal" dir="ltr" autocomplete="off" .value=${this.newRatio} @input=${(e: Event) => this.replaceInput('newRatio', (e.target as HTMLInputElement).value)} /></sw-field>`}
          <sw-field class="fld wide" label=${tr('הערה (לא חובה)')}><input id="nt" data-replace-note .value=${this.note} @input=${(e: Event) => this.replaceInput('note', (e.target as HTMLInputElement).value)} /></sw-field>
          ${this.replacePreview()}
          ${this.replaceError ? html`<div class="alert err wide" role="alert" data-replace-error ${seen(this.replaceError)}>${this.replaceError}</div>` : nothing}
        </div>
        <sw-button slot="footer" variant="primary" data-replace-save ?disabled=${this.busy || (!!this.replacePv?.needs_confirm && !this.replaceOk)} @click=${() => void this.replace()}>${this.replacePv ? tr('אישור והחלפה') : tr('בדיקה לפני החלפה')}</sw-button>
        <sw-button slot="footer" @click=${() => (this.dlg = '')}>${tr('ביטול')}</sw-button>
      </sw-dialog>
      ${this.dlg === 'ratio' && d ? html`<elec-ratio-dialog .meter=${d} @close=${() => (this.dlg = '')} @saved=${() => void this.onRatioSaved(d)}></elec-ratio-dialog>` : nothing}
      ${d && (this.dlg === 'reading' || this.dlg === 'calibrate' || this.dlg === 'undo-reading' || this.dlg === 'undo-calibration')
        ? html`<elec-reading-dialogs .meterId=${this.meterId} .ratio=${this.ratio} .log=${this.log} .kind=${this.dlg} .targetId=${this.dlgDetail?.id ?? ''} .presetFactor=${this.dlgDetail?.factor ?? ''}
            .presetAnchor=${this.dlgDetail?.anchor ?? ''} @close=${() => this.closeDialog(d)} @saved=${(e: CustomEvent<ReadingLog>) => void this.onReadingsSaved(e)}></elec-reading-dialogs>`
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

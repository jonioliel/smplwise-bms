import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-dialog';
import '../components/sw-button';
import '../components/sw-field';
import { ApiError, describeError } from '../api/client';
import { dateInputLang } from '../api/day-format';
import { isoToLocalInput } from '../api/electricity-readings';
import { correctRatio, ratioLog, type MeterDetail, type RatioLog, type RatioPreview } from '../api/electricity-meters';
import { SkinController } from '../design/skin';
import { ratioOf } from './connect-logic';
import { fmtDate, fmtDateTime, fmtKwh, fmtReading, fmtSigned, fmtTime } from './format';
import { monthName } from './elec-format';
import { elecCss } from './styles';
import { tr } from '../i18n/msg/electricity';
import { ltrStyles } from '../styles/fragments';

/** The months that get a line of their own; the older ones are one line, so the dialog does not grow with the history. */
const MONTH_LINES = 4;

/**
 * METERS-RATIO-2790: the transformer ratio of a meter that goes on counting, corrected from a date on. While the person types, the server says what
 * would change - the consumption since that date, its months, the last reading - and what it cannot do: a date inside an issued bill is answered with
 * that bill, and nothing can be saved. Fires `saved` (the meter changed) and `close`.
 */
/** METERS-RATIO-REST-2810: the day a correction begins, with the hour when that is where the bill of the customer who left ends. */
const begins = (x: { effective_date: string; starts_at: string | null }): string => (x.starts_at ? fmtDateTime(x.starts_at) : fmtDate(x.effective_date));

@customElement('elec-ratio-dialog')
export class ElecRatioDialog extends LitElement {
  readonly bubbleSkin = new SkinController(this);
  @property({ attribute: false }) meter: MeterDetail | null = null;

  @state() private log: RatioLog | null = null;
  @state() private ratio = '';
  @state() private date = '';
  @state() private note = '';
  @state() private preview: RatioPreview | null = null;
  /** Why it cannot be saved as it is; `first`: the first date it could start on. */
  @state() private stop: { text: string; code: string; first: string } | null = null;
  @state() private error = '';
  @state() private busy = false;
  private timer = 0;
  private seq = 0;

  static styles = [
    elecCss,
    ltrStyles,
    css`
      :host {
        display: contents;
      }
      .change {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto auto;
        gap: calc(var(--sw-gap) / 2) var(--sw-gap);
        padding: var(--sw-gap);
        border-radius: var(--sw-r-md);
        background: var(--sw-surface-2);
        font-size: var(--sw-fs-sm);
      }
      .change .h {
        color: var(--sw-text-3);
      }
      .change .v {
        text-align: end;
        white-space: nowrap;
      }
      .change .after,
      .change .sum {
        color: var(--sw-heading);
        font-weight: var(--sw-fw-semibold);
      }
      .change .month {
        color: var(--sw-text-2);
        padding-inline-start: var(--sw-gap);
      }
      .change .line {
        grid-column: 1 / -1;
        color: var(--sw-text-2);
      }
      .before {
        display: flex;
        flex-direction: column;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-3);
      }
    `,
  ];

  connectedCallback() {
    super.connectedCallback();
    this.ratio = String(this.meter?.ratio ?? 1);
    this.date = isoToLocalInput(new Date()).slice(0, 10);
    if (this.meter) void ratioLog(this.meter.id).then((l) => this.opened(l), (err: unknown) => (this.error = describeError(err)));
  }

  disconnectedCallback() {
    window.clearTimeout(this.timer);
    super.disconnectedCallback();
  }

  private opened(l: RatioLog) {
    this.log = l;
    if (l.included) this.ratio = '1';
    this.schedule();
  }

  private close() {
    window.clearTimeout(this.timer);
    this.dispatchEvent(new CustomEvent('close')); // not bubbling: the card's own close would shut the drawer
  }

  private get same(): boolean {
    return ratioOf(this.ratio) === (this.meter?.ratio ?? 1) && !this.log?.changes.some((c) => !c.voided_at && c.effective_date > this.date);
  }

  /** What the answer is asked about; null while it is not a number and a date yet, or the ratio is the one the meter has. */
  private body() {
    const ratio = ratioOf(this.ratio);
    return ratio === null || !this.date || this.same ? null : { ratio, effective_date: this.date, ...(this.note.trim() ? { note: this.note.trim() } : {}) };
  }

  private set(k: 'ratio' | 'date', v: string) {
    this[k] = v;
    this.schedule();
  }

  private schedule() {
    this.preview = null;
    this.stop = null;
    this.error = '';
    this.seq += 1;
    window.clearTimeout(this.timer);
    if (this.body()) this.timer = window.setTimeout(() => void this.ask(), 300);
  }

  private async ask() {
    const body = this.body();
    const m = this.meter;
    if (!body || !m) return;
    const mine = this.seq;
    try {
      const r = await correctRatio(m, body, true);
      if (mine === this.seq) this.preview = r.preview;
    } catch (err) {
      if (mine === this.seq) this.refuse(err);
    }
  }

  private refuse(err: unknown) {
    this.preview = null;
    this.stop = { text: describeError(err), code: err instanceof ApiError ? err.code : '', first: err instanceof ApiError ? String(err.body.details?.first_date ?? '') : '' };
  }

  private async save() {
    const body = this.body();
    if (!body || !this.meter || !this.preview || this.busy) return;
    this.busy = true;
    try {
      const r = await correctRatio(this.meter, body, false);
      this.dispatchEvent(new CustomEvent('saved', { detail: r.drafts }));
    } catch (err) {
      this.refuse(err);
    } finally {
      this.busy = false;
    }
  }

  private renderPreview(p: RatioPreview): TemplateResult {
    const cut = p.months.length > MONTH_LINES ? p.months.length - (MONTH_LINES - 1) : 0;
    const old = p.months.slice(0, cut);
    const sum = (k: 'before_kwh' | 'after_kwh') => old.reduce((s, m) => s + m[k], 0);
    const lines = [
      ...(cut ? [{ name: tr('עד {month}', { month: monthName(`${old[cut - 1].month}-01`) }), before: sum('before_kwh'), after: sum('after_kwh') }] : []),
      ...p.months.slice(cut).map((m) => ({ name: monthName(`${m.month}-01`), before: m.before_kwh, after: m.after_kwh })),
    ];
    const row = (cls: string, name: unknown, before: string, after: string) =>
      html`<span class=${cls}>${name}</span><span class="v ${cls}"><span class="num">${before}</span></span><span class="v after"><span class="num">${after}</span></span>`;
    return html`<div class="change wide" role="status" data-ratio-preview>
      <span class="h">${tr('קוט״ש')}</span><span class="h v">${tr('עכשיו')}</span><span class="h v">${tr('אחרי התיקון')}</span>
      ${row('sum', html`${tr('צריכה מ-')}<span class="num">${begins(p)}</span>`, fmtKwh(p.before_kwh), fmtKwh(p.after_kwh))}
      ${lines.length > 1 ? lines.map((l) => row('month', l.name, fmtKwh(l.before), fmtKwh(l.after))) : nothing}
      ${p.reading ? row('', html`${tr('הקריאה האחרונה, על המונה')} <span class="num">${fmtReading(p.reading.face_kwh)}</span>`, fmtKwh(p.reading.before_kwh), fmtKwh(p.reading.after_kwh)) : nothing}
      <span class="line" data-ratio-added>${tr('שינוי בצריכה')}: <span class="num ltr">${fmtSigned(p.added_kwh)}</span> ${tr('קוט״ש')}</span>
      ${p.starts_at ? html`<span class="line" data-ratio-starts>${tr('התיקון מתחיל בשעה {time}, בסוף החשבון האחרון שהופק.', { time: fmtTime(p.starts_at) })}</span>` : nothing}
      ${p.drafts ? html`<span class="line" data-ratio-drafts>${p.drafts === 1 ? tr('טיוטת חשבון אחת תחושב מחדש.') : tr('{n} טיוטות חשבון יחושבו מחדש.', { n: p.drafts })}</span>` : nothing}
      ${p.max_kw > p.max_kw_before ? html`<span class="line" data-ratio-limit>${tr('ההספק המרבי הסביר למונה יעלה מ-{before} ל-{after} קילוואט.', { before: fmtReading(p.max_kw_before), after: fmtReading(p.max_kw) })}</span>` : nothing}
      ${p.estimated ? html`<span class="line" data-ratio-estimated>${tr('הצריכה ברבע השעה שבה הוחלף המונה מחולקת בין שני המונים לפי הערכה, כי הקריאות שלו כבר לא נשמרות.')}</span>` : nothing}
    </div>
    ${p.calibration ? html`<div class="alert warn wide" role="note" data-ratio-calibration><div>${tr('למונה יש כיול עם מקדם {factor} מ-{date}. אם הוא הוגדר בגלל יחס השנאי השגוי, ההפרש ייספר פעמיים.', {
      factor: p.calibration.factor, date: fmtDate(p.calibration.effective_date) })}</div></div>` : nothing}`;
  }

  private renderStop(): TemplateResult | typeof nothing {
    const s = this.stop;
    if (!s) return nothing;
    return html`<div class="alert warn wide" role="alert" data-ratio-stop=${s.code}><div>${s.text}</div>
      ${s.first && s.first > this.date ? html`<sw-button size="sm" data-ratio-first @click=${() => this.set('date', s.first)}>${tr('לתקן מ-{date}', { date: fmtDate(s.first) })}</sw-button>` : nothing}</div>`;
  }

  private renderChanges(): TemplateResult | typeof nothing {
    const list = this.log?.changes.slice(0, 3) ?? [];
    if (!list.length) return nothing;
    return html`<div class="before wide" data-ratio-changes>${list.map((c) => html`<div data-ratio-change=${c.id}>${tr('מ-')}<span class="num">${begins(c)}</span>: ${
      tr('יחס שנאי {ratio} במקום {before}', { ratio: c.ratio, before: c.ratio_before })}${c.created_by_name ? html` · ${c.created_by_name}` : nothing}${c.voided_at ? html` · ${tr('הוחלף בתיקון אחר')}` : nothing}</div>`)}</div>`;
  }

  render() {
    const typed = ratioOf(this.ratio);
    const bad = this.ratio.trim() !== '' && typed === null;
    const fixed = this.log?.included && (this.meter?.ratio ?? 1) === 1;
    return html`<sw-dialog open heading=${tr('יחס שנאי')} data-ratio-dialog @close=${(e: Event) => { e.stopPropagation(); this.close(); }}>
      ${fixed
        ? html`<div data-ratio-included>${tr('הקריאות של המונה הזה כבר כוללות את יחס השנאי, ולכן אין מה לתקן.')}</div>`
        : html`<div class="form">
        <sw-field class="fld" label=${tr('יחס שנאי')} hint=${bad ? tr('מספר, או כמו שכתוב על השנאי: 200/5') : this.ratio.includes('/') && typed !== null ? tr('כלומר {ratio}', { ratio: typed }) : tr('כמו שכתוב על השנאי, למשל 200/5')}><input
          id="ra" data-ratio-value inputmode="decimal" dir="ltr" autocomplete="off" class=${bad ? 'err' : ''} aria-invalid=${bad ? 'true' : 'false'} .value=${this.ratio} @input=${(e: Event) => this.set('ratio', (e.target as HTMLInputElement).value)} /></sw-field>
        <sw-field class="fld" label=${tr('נכון מתאריך')} hint=${tr('הצריכה תחושב מחדש מהתאריך הזה.')}><input
          id="rd" type="date" lang=${dateInputLang()} data-ratio-date max=${isoToLocalInput(new Date()).slice(0, 10)} .value=${this.date} @input=${(e: Event) => this.set('date', (e.target as HTMLInputElement).value)} /></sw-field>
        <sw-field class="fld wide" label=${tr('הערה (לא חובה)')}><input id="rn" data-ratio-note maxlength="500" .value=${this.note} @input=${(e: Event) => (this.note = (e.target as HTMLInputElement).value)} /></sw-field>
        ${this.preview ? this.renderPreview(this.preview) : nothing}
        ${this.renderStop()}
        ${this.log?.stays && this.stop?.code !== 'ratio_day_gone' ? html`<div class="mut wide" data-ratio-stays>${tr('המונה הוחלף ב-{date}. הצריכה של היום הזה תישאר ביחס הקודם, כי הנתונים שלו לפי שעה כבר לא נשמרים.', { date: fmtDate(this.log.stays) })}</div>` : nothing}
        ${this.error ? html`<div class="alert err wide" role="alert" data-ratio-error>${this.error}</div>` : nothing}
        <div class="mut wide">${tr('חשבונות שכבר הופקו לא משתנים.')}</div>
        ${this.renderChanges()}
      </div>
      <sw-button slot="footer" variant="primary" data-ratio-save ?disabled=${this.busy || !this.preview} @click=${() => void this.save()}>${tr('שמירת התיקון')}</sw-button>`}
      <sw-button slot="footer" @click=${() => this.close()}>${fixed ? tr('סגירה') : tr('ביטול')}</sw-button>
    </sw-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'elec-ratio-dialog': ElecRatioDialog;
  }
}

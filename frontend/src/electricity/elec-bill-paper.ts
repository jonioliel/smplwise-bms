/**
 * CR-023 §12: the bill as an A4 page, an HTML rendering of the bill snapshot (ELECTRICITY_BILL_SNAPSHOT.md): the same sections as
 * the server's PDF (header and business, customer and period boxes, total, meters table with the formula, charge lines, VAT,
 * notes, the consumption chart of the previous periods and the same period last year, footer with the short hash). One neutral
 * print style: white paper even when the UI is dark, the business accent colour. The PDF itself is produced by the server; this
 * component never computes a number, it prints the snapshot.
 */
import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { BillSnapshot, SnapshotMeter } from '../api/electricity-billing';
import './elec-chart';
import { hasComparison } from './elec-chart-data';
import { f2, f4, fmtDate, fmtDateTime, openingSource, readingText } from './elec-format';
import { factorLabel } from './elec-formula';
import { type HowField, paperPay } from './how-to-pay';
import { asksToPay, hasDay, paidBefore, SETTLES } from './paid-before';
import { fill } from '../i18n/core';
import { hostBlockStyles } from '../styles/fragments';

const n = (s: string | number) => html`<span class="n">${s}</span>`;
/** What a person typed: without a Hebrew or an Arabic letter it keeps its own direction ("12 Example Street"), as on the PDF. */
const typed = (s: string) => (/[\u0590-\u06ff]/.test(s) ? s : html`<bdi>${s}</bdi>`);
/** The hour of a bill that begins, or ends, inside a day. */
const hour = (at?: string) => (at ? html` בשעה ${n(at)}` : nothing); // i18n-keep: the bill is printed in Hebrew, as its PDF

// i18n-keep-start: the bill document is issued in Hebrew (the names on it, as on the PDF and in pay-change-words.ts)
const PAY_HE: Record<HowField, string> = { payee: 'למי משלמים', bank: 'בנק', branch: 'סניף', account: 'חשבון בנק', link: 'קישור לתשלום', phone: 'טלפון לבירורים', text: '' };
// i18n-keep-end
/** Read from left to right whatever stands around them. */
const PAY_LTR: readonly HowField[] = ['branch', 'account', 'link', 'phone'];

@customElement('elec-bill-paper')
export class ElecBillPaper extends LitElement {
  @property({ attribute: false }) snapshot: BillSnapshot | null = null;
  /** "טיוטה" or "בוטל": a diagonal watermark */
  @property() watermark = '';
  /** the stored logo (an <img> source) or '' for none */
  @property() logo = '';
  /** the short snapshot hash printed in the footer */
  @property() hash = '';
  @state() private zoom = 1;
  private ro?: ResizeObserver;

  static styles = css`
    ${hostBlockStyles}
    /* COLOR-LITERAL-B-2480: the print-paper inks this sheet repeats, one value in both schemes (the paper is white whatever the UI) */
    :host { --bp-white: #fff; --bp-ink: #1d2433; --bp-ink-2: #5b6a85; --bp-rule: #e3e7ef; }
    .wrap {
      display: flex;
      justify-content: center;
      background: var(--sw-surface-3);
      border-radius: var(--sw-r-lg);
      padding: 20px;
      overflow: hidden;
    }
    .box {
      flex: none;
    }
    .paper {
      inline-size: 794px;
      min-block-size: 1123px;
      background: var(--bp-white);
      color: var(--bp-ink);
      box-shadow: 0 6px 30px rgba(0, 0, 0, 0.18);
      padding: 56px 52px 40px;
      font-family: 'Heebo', Arial, sans-serif;
      font-size: 13px;
      line-height: 1.5;
      position: relative;
      direction: rtl;
      display: flex;
      flex-direction: column;
      --acc: #2767ed;
      color-scheme: light;
    }
    .ph {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      border-block-end: 3px solid var(--acc);
      padding-block-end: 18px;
    }
    h1 {
      margin: 0;
      font-size: 22px;
      color: var(--bp-ink);
    }
    .sub {
      color: var(--bp-ink-2);
      font-size: 12px;
    }
    .biz {
      display: flex;
      gap: 14px;
      align-items: flex-start;
    }
    .biz .info {
      text-align: end;
    }
    .logo {
      inline-size: 64px;
      block-size: 64px;
      border-radius: 12px;
      background: linear-gradient(135deg, var(--acc), color-mix(in srgb, var(--acc) 60%, var(--bp-white)));
      color: var(--bp-white);
      display: grid;
      place-items: center;
      font-weight: 800;
      font-size: 22px;
      flex: none;
      overflow: hidden;
    }
    .logo img {
      inline-size: 100%;
      block-size: 100%;
      object-fit: contain;
      background: var(--bp-white);
    }
    .two {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
      margin-block-start: 18px;
    }
    .bx {
      border: 1px solid #d5dbe6;
      border-radius: 10px;
      padding: 12px 14px;
    }
    .big {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-block-start: 18px;
      background: color-mix(in srgb, var(--acc) 9%, var(--bp-white));
      border-radius: 10px;
      padding: 14px 18px;
    }
    .big b {
      font-size: 26px;
    }
    .settles {
      margin-block-start: 0.8em;
      font-weight: 700;
    }
    .paidb {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 1.5em;
      margin-block-start: 0.8em;
      padding: 0.65em 1.5em;
      border: thin solid var(--bp-rule);
      border-radius: 0.8em;
    }
    .paidb small {
      color: var(--bp-dim);
    }
    .paidb .res {
      white-space: nowrap;
      font-size: 1.15em;
    }
    .pay {
      display: flex;
      gap: 1.5em;
      margin-block-start: 0.8em;
      padding: 0.65em 1.5em;
      border: thin solid var(--bp-rule);
      border-radius: 0.8em;
      font-size: 0.92em;
    }
    .pay > b {
      flex: none;
    }
    .pay > div {
      flex: 1;
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    .it {
      display: inline-block; /* a number goes to the next line whole */
      max-inline-size: 100%;
      margin-inline-end: 1.3em;
      vertical-align: top;
    }
    .pt {
      white-space: pre-line;
    }
    table {
      inline-size: 100%;
      border-collapse: collapse;
      margin-block-start: 16px;
    }
    th {
      background: #f1f4f9;
      text-align: start;
      padding: 7px 9px;
      font-size: 12px;
      color: var(--bp-ink);
    }
    td {
      border-block-end: 1px solid var(--bp-rule);
      padding: 7px 9px;
    }
    .n {
      direction: ltr;
      unicode-bidi: isolate;
      font-variant-numeric: tabular-nums;
    }
    td.r,
    th.r {
      text-align: left;
    }
    td.r {
      direction: ltr;
      unicode-bidi: isolate;
      font-variant-numeric: tabular-nums;
    }
    td .face {
      direction: rtl;
      font-size: 0.85em;
      color: var(--bp-ink-2);
    }
    .tot td {
      font-weight: 800;
      font-size: 16px;
      border-block-start: 2px solid var(--bp-ink);
      border-block-end: 0;
    }
    .note {
      margin-block-start: 12px;
      color: var(--bp-ink-2);
      font-size: 11.5px;
    }
    .note b {
      color: var(--bp-ink);
    }
    .sec {
      margin-block-start: 18px;
      font-weight: 700;
      color: var(--bp-ink);
    }
    .foot {
      margin-block-start: auto;
      padding-block-start: 8px;
      border-block-start: 1px solid var(--bp-rule);
      display: flex;
      justify-content: space-between;
      color: #8a94a8;
      font-size: 10.5px;
    }
    .spacer {
      flex: 1;
      min-block-size: 24px;
    }
    .wm {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      pointer-events: none;
      font-size: 130px;
      font-weight: 800;
      color: rgba(39, 103, 237, 0.08);
      transform: rotate(-24deg);
      overflow: hidden;
    }
    .wm.void {
      color: rgba(217, 56, 56, 0.13);
    }
  `;

  connectedCallback() {
    super.connectedCallback();
    this.ro = new ResizeObserver((e) => {
      const avail = e[0].contentRect.width - (e[0].contentRect.width < 520 ? 16 : 40);
      const z = Math.max(0.3, Math.min(1, avail / 794));
      if (Math.abs(z - this.zoom) > 0.005) this.zoom = z;
    });
    this.ro.observe(this);
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    this.ro?.disconnect();
  }

  render() {
    const s = this.snapshot;
    if (!s) return nothing;
    const b = s.business;
    const total = s.totals.total;
    const due = s.bill.due_date ?? s.bill.expected_due_date;
    const multi = s.lines.length > 1;
    const pieces = new Set(s.lines.map((l) => `${l.from}|${l.to}`)).size;
    // the start of a meter that began reporting inside the period, a typed opening or none at all is explained by the server's notes
    const startNoted = (k: string) => k === 'interpolated' || k === 'carried';
    // BILL-SUBTRACTED-SILENT-2820: the customer is not told that this meter did not report, so not when it last did either
    const untold = new Set(s.notes.filter((x) => x.staff_only && x.code === 'meter_not_reporting').map((x) => x.meter_id));
    const endNoted = (m: (typeof s.meters)[number]) => m.end.kind !== 'reading' && m.end.reading_kwh !== null && !untold.has(m.meter_id);
    const readingNote = s.meters.filter((m) => startNoted(m.start.kind) || endNoted(m));
    const prev = s.history.previous.filter((p) => p.kwh !== null);
    const prevKwh = prev.length ? prev[prev.length - 1].kwh : null;
    const wm = this.watermark;
    const pay = paperPay(s.how_to_pay);
    const before = paidBefore(s.paid_before);
    // i18n-keep-start: the bill document is issued in Hebrew (a server-issued Hebrew document; the PDF is the same)
    const asks = asksToPay(s.paid_before, s.credit);
    const sumName = asks ? 'סה״כ לתשלום' : 'סה״כ החשבון';
    // METERS-RATIO-2790: a meter with a transformer ratio also says the number that is written on it (the PDF: services/bill_pdf_html.py)
    const faceLine = (side: SnapshotMeter['start']) => (side.face_kwh ? html`<div class="face" data-face>על המונה: ${n(readingText(side.face_kwh))}</div>` : nothing);
    const ratioLine = (m: SnapshotMeter) => {
      const [a, z] = [m.start.ratio, m.end.ratio];
      if (!a && !z) return nothing;
      return html`<div class="face" data-ratio>יחס שנאי ${a && z && a !== z ? html`${n(a)} בתחילת התקופה, ${n(z)} בסופה` : n(a || z || '')}</div>`;
    };
    return html`<div class="wrap" data-elec-paper>
      <div class="box" style="zoom:${this.zoom}">
        <div class="paper" style="--acc:${b.accent_color || '#2767ed'}">
          ${wm ? html`<div class="wm ${wm === 'בוטל' ? 'void' : ''}" data-watermark>${wm}</div>` : nothing}
          <div class="ph">
            <div>
              <h1>${s.doc.title_he}</h1>
              <div class="sub">${s.doc.subtitle_he}</div>
              <div style="margin-block-start:12px">
                <b>מספר:</b> ${n(s.bill.number ?? '-')}${s.bill.replaces ? html` <span class="sub">(מחליף את ${n(s.bill.replaces.number)})</span>` : nothing}<br />
                <b>תאריך הפקה:</b> ${n(fmtDate(s.bill.issue_date ?? '') || '-')}
              </div>
            </div>
            <div class="biz">
              <div class="info">
                <b>${typed(b.name)}</b><br />
                <span class="sub">${b.registration_no ? html`ח.פ. ${n(b.registration_no)}<br />` : nothing}${typed(b.address)}<br />${b.phone ? n(b.phone) : nothing}${b.phone && b.email ? ' · ' : ''}${b.email ? n(b.email) : nothing}</span>
              </div>
              <div class="logo">${this.logo ? html`<img src=${this.logo} alt="" />` : (b.name || 'A').slice(0, 2)}</div>
            </div>
          </div>
          <div class="two">
            <div class="bx"><b>לכבוד</b><br />${typed(s.customer.name)}<br />${typed(s.customer.address)}<br />מספר לקוח: ${n(s.customer.customer_number)}<br />קבוצת מונים: ${typed(s.account.name)}</div>
            <div class="bx">
              <b>תקופת החשבון</b><br />מתאריך ${n(fmtDate(s.period.from))}${hour(s.period.from_time)} עד תאריך ${n(fmtDate(s.period.to))}${hour(s.period.to_time)} (${fill('{n} ימים', { n: s.period.days })})<br />תעריף: ${s.account.tariff.name}${!hasDay(s.paid_before, s.credit) ? nothing : html`<br />לתשלום עד: ${n(fmtDate(due ?? ''))}`}
            </div>
          </div>
          <div class="big"><span>${sumName}</span><b class="n">${f2(total)}\u00a0₪</b></div>
          ${s.notes.filter((x) => x.code === SETTLES).map((x) => html`<div class="settles" data-paper-settles>${x.text_he}</div>`)}
          ${before ? html`<div class="paidb" data-paper-paid-before><span>${before.part ? 'על החשבון הקודם התקבלו' : 'החשבון הקודם סומן כשולם'}: <b class="n">${f2(before.total)}\u00a0₪</b> <small>(מספר ${n(before.number)}${before.on ? html`, ${n(fmtDate(before.on))}` : nothing})</small></span><span class="res">${before.way === 'none' ? 'אין הפרש' : html`${before.way === 'refund' ? 'להחזר' : before.part ? 'נשאר לשלם' : 'להשלמה'} <b class="n">${f2(before.sum)}\u00a0₪</b>`}</span></div>` : nothing}
          ${s.credit ? html`<div class="paidb" data-paper-credit><span>${s.credit.items.map((x) => html`<div>זכות מתשלום עודף בחשבון ${n(x.number)} <b class="n">${f2(`-${x.amount}`)}\u00a0₪</b></div>`)}</span><span class="res">לתשלום <b class="n">${f2(s.credit.to_pay)}\u00a0₪</b></span></div>` : nothing}
          ${pay ? html`<div class="pay" data-paper-pay><b>איך משלמים</b><div>
            ${pay.rows.map((row) => html`<div>${row.map(([k, v]) => html`<span class="it">${PAY_HE[k]}: <b>${PAY_LTR.includes(k) ? n(v) : typed(v)}</b></span> `)}</div>`)}
            ${pay.text ? html`<div class="pt">${typed(pay.text)}</div>` : nothing}</div></div>` : nothing}
          <table>
            <thead><tr><th>מונה</th><th class="r">קריאה בתחילת התקופה</th><th class="r">קריאה בסוף התקופה</th><th class="r">צריכה (קוט״ש)</th><th class="r">חלק</th><th class="r">לחיוב (קוט״ש)</th></tr></thead>
            <tbody>
              ${s.meters.map((m) => html`<tr data-meter=${m.meter_id}><td>${m.name}${ratioLine(m)}</td><td class="r" data-start-kind=${m.start.kind}>${readingText(m.start.reading_kwh)}${faceLine(m.start)}</td><td class="r">${readingText(m.end.reading_kwh)}${faceLine(m.end)}</td><td class="r">${f2(m.consumption_kwh)}</td><td class="r">${factorLabel(Number(m.coefficient))}</td><td class="r">${f2(m.contribution_kwh)}</td></tr>`)}
            </tbody>
          </table>
          <div class="note">נוסחת החישוב: ${s.account.formula.sentence_he}</div>
          ${readingNote.map((m) => { const endN = endNoted(m); const startN = startNoted(m.start.kind); return html`<div class="note">${m.name}: ${endN ? html`קריאת סוף התקופה ב-${n(fmtDateTime(m.end.at, s.period.timezone))}` : ''}${startN && endN ? '; ' : ''}${startN ? html`קריאת תחילת התקופה לפי ${openingSource(m.start.kind)}` : ''}.</div>`; })}
          <table>
            <thead><tr><th>פירוט</th><th class="r">כמות</th><th class="r">מחיר ליחידה</th><th class="r">סכום (₪)</th></tr></thead>
            <tbody>
              ${s.lines.map((l) => html`<tr data-line=${l.band?.id ?? 'flat'}><td>צריכת חשמל${l.band ? ` - ${l.band.name_he}${l.season ? ` (${l.season.name_he})` : ''}` : ''}${(l.band ? pieces > 1 : multi) ? html` (${n(fmtDate(l.from))} - ${n(fmtDate(l.to))})` : nothing}</td><td class="r">${f2(l.kwh)} קוט״ש</td><td class="r">${f4(l.unit_price_ex_vat)}\u00a0₪</td><td class="r">${f2(l.amount_ex_vat)}</td></tr>`)}
              <tr><td>סה״כ לפני מע״מ</td><td></td><td></td><td class="r">${f2(s.totals.amount_ex_vat)}</td></tr>
              <tr><td>מע״מ ${n(s.totals.vat_breakdown[0]?.rate_percent ?? s.lines[0]?.vat_rate_percent ?? '')}%</td><td></td><td></td><td class="r">${f2(s.totals.vat_amount)}</td></tr>
              <tr class="tot"><td>${sumName}</td><td></td><td></td><td class="r">${f2(total)}\u00a0₪</td></tr>
            </tbody>
          </table>
          <div class="note">
            ${s.totals.price_mode_note_he ? html`${s.totals.price_mode_note_he}; המחיר לפני מע״מ מוצג מעוגל ל-4 ספרות. ` : nothing}הקריאות הן קריאות מונה מצטברות שנמדדו בפועל; הצריכה של כל מונה היא קריאת הסוף פחות קריאת הפתיחה${s.meters.some((m) => m.removed?.length) ? ', ופחות מה שהורד ממנה בגלל קפיצה שגויה' : ''}.${prevKwh ? html` צריכה בתקופה הקודמת: ${n(f2(prevKwh))} קוט״ש.` : nothing}
          </div>
          ${s.notes.filter((x) => x.code !== SETTLES && !x.staff_only).map((x) => html`<div class="note" data-note=${x.code}>${x.text_he}</div>`)}
          ${b.footer_note ? html`<div class="note"><b>הערות:</b> ${typed(b.footer_note)}</div>` : nothing}
          ${hasComparison(s.history) ? html`<div class="sec">השוואת צריכה</div><elec-chart print .series=${s.history} table="visible" .height=${190}></elec-chart>` : nothing}
          <div class="spacer"></div>
          <div class="foot"><span>הופק ב-SmplWise Arx</span><span>עמוד 1 מתוך 1</span><span class="n">${this.hash}</span></div>
        </div>
      </div>
    </div>`;
    // i18n-keep-end
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'elec-bill-paper': ElecBillPaper;
  }
}

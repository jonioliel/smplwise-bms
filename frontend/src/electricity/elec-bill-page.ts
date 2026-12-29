/**
 * CR-023 §11/§12 (mockup "חשבון"): one bill - the A4 preview in every state (draft with a watermark, issued, sent, paid, cancelled with
 * a watermark and the reason, a corrected revision, a PDF failure with "create the PDF again" - from the last request or from the bill's
 * `pdf.state` failed / unavailable), the actions the server allows
 * (`bill.actions`) and their confirmation dialogs: issue, cancel with a mandatory reason, correct, mark sent, mark paid, delete a
 * draft. Any holder of the bills permission may issue and cancel (owner decision 5). The PDF itself is produced by the server; this
 * page only links to it.
 */
import { html, nothing } from 'lit';
import '../components/sw-button';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import { customElement, property, state } from 'lit/decorators.js';
import { ApiError } from '../api/client';
import { ERROR_TEXT, PDF_RETRYABLE, elec, elecErrorCode, elecErrorText, elecToday, newId, pdfName, type Bill, type BillAction, type BillEvent, type BillPdfLang, type BillSnapshot, type SentHow, type SnapshotMeter } from '../api/electricity-billing';
import { energyAccess } from './access';
import { ElecBase, alertBox, billChip, n, skeleton, stateBox, type LoadState, refused } from './elec-ui';
import './elec-bill-paper';
import { JumpWindow } from './bill-jump';
import { aboutOf, alsoOfIssued, asks, beforeIssueNotice, beforeIssueOf, lacksReason, longest, reasonField, voidNotice, waitsText, type About, type BeforeIssue, type Correction } from './before-issue';
import { baseNumber, f2, fmtDate, ilsOr, fmtDateTime, fmtRange, openingSource, readingText } from './elec-format';
import type { EnergyReadingUse } from '../api/generated/wire-consumption';
import { addManualReading, parseReading } from '../api/electricity-readings';
import { billCustomerNotes, staffNotes } from './bill-customer-note';
import { asksToPay, hasDay } from './paid-before';
import { creditMovedNotice, creditRows } from './bill-credit';
import { dayBody, dayField, dayOf, dayReady, earlyBox, isDayRefused, type Day } from './bill-day';
import { PaymentWindow, movedNotice, payLabel } from './bill-payments';
import { billSum, paidBeforeAsked, paidBeforeRows } from './paid-before-rows';
import { asksFirst, keepKey, onlyKept, opensHere, readingUse, whyNot } from './reading-use';
import { go, href, route } from './elec-routes';
import { tr } from '../i18n/msg/electricity';
import { touName } from './elec-tou';
import '../components/sw-table';
import type { TableColumn } from '../components/sw-table';

type Tou = NonNullable<BillSnapshot['tou']>;

type Dlg = '' | 'issue' | 'void' | 'correct' | 'sent' | 'delete' | 'opening' | 'also';
const HOW: Record<SentHow, string> = { email: tr('דוא״ל'), hand: tr('מסירה ידנית'), other: tr('אחר') };

@customElement('elec-bill-page')
export class ElecBillPage extends ElecBase {
  @property() billId = '';
  /** the list it was opened from is of this customer alone ('' = of everybody) */
  @property() customer = '';
  @state() private st: LoadState = 'loading';
  @state() private bill: Bill | null = null;
  @state() private events: BillEvent[] = [];
  @state() private dlg: Dlg = '';
  @state() private busy = false;
  @state() private error = '';
  /** the last PDF request of this page failed: the code and the text */
  @state() private pdfFail: { code: string; text: string; lang?: BillPdfLang } | null = null;
  @state() private reason = '';
  @state() private reasonTouched = false;
  @state() private day: Day = dayOf('');
  @state() private how: SentHow = 'email';
  @state() private text = '';
  /** BILL-start-reading: the meter whose opening reading is being typed, and the server's answer when it was kept for comparison only */
  @state() private openingMeter: SnapshotMeter | null = null;
  @state() private openingInfo = '';
  /** METER-OPENING-READING-2830: what the typed reading adds, shown and waiting for the second press */
  @state() private openingUse: EnergyReadingUse | null = null;
  /** EL5: the daily time-of-use table is open */
  @state() private daily = false;
  /** BILL-SAME-DAYS-WARN-2800: read before the issue dialog opens, so that nothing moves under the pointer */
  @state() private told: BeforeIssue | null = null;
  /** BILL-JUMP-MIDNIGHT-2810: of an issued bill, the other bills with another decision about the same jump */
  /** what is said of this bill once it is issued */
  @state() private about: About = { also: [] };
  /** BILL-JUMP-REMOVE-2800: opens over the issue dialog, which is there again when it closes */
  private jump = new JumpWindow(this, 'energy', {
    preview: (c) => elec().previewJump(this.bill as Bill, c),
    save: async (c) => {
      this.bill = await elec().changeJump(this.bill as Bill, c);
      [this.told] = await Promise.all([elec().beforeIssue(this.billId).catch(() => null), this.refreshEvents()]);
    },
    error: elecErrorText,
  });
  /** BILL-PAID-AMOUNT-2830 */
  private payments = new PaymentWindow(this, {
    pay: async (body) => this.paid(await elec().markPaid(this.billId, body)),
    takeBack: async (payment, body) => this.paid(await elec().takePaymentBack(this.billId, payment, body)),
    error: elecErrorText,
    today: elecToday,
    id: newId,
  });
  private paid(b: Bill) {
    this.bill = b;
    return this.refreshEvents();
  }
  private loaded = '';

  willUpdate(ch: Map<string, unknown>) {
    if (ch.has('billId') && this.billId && this.loaded !== this.billId) {
      this.loaded = this.billId;
      void this.load();
    }
  }

  private get listPath(): string {
    return this.customer ? `${route.bills()}?customer=${encodeURIComponent(this.customer)}` : route.bills();
  }

  /** FIX-CU5-2573 (review CU5-13): only the newest load writes the page - moving from bill A to bill B while A still loads never leaves
   *  A's bill under B's address */
  private loadSeq = 0;
  private async load() {
    const my = ++this.loadSeq;
    const id = this.billId;
    this.st = 'loading';
    this.pdfFail = null;
    try {
      const [b, e] = await Promise.all([elec().getBill(id), elec().billEvents(id).catch(() => [] as BillEvent[])]);
      const about = await this.readAbout(b);
      if (my !== this.loadSeq) return;
      this.bill = b;
      this.events = e;
      this.about = about;
      this.st = 'ready';
    } catch (e) {
      if (my !== this.loadSeq) return;
      this.error = elecErrorText(e);
      this.st = elecErrorCode(e) === 'forbidden' ? 'forbidden' : 'error';
    }
  }
  private readAbout(b: Bill): Promise<About> {
    return aboutOf(b, () => elec().beforeIssue(b.id));
  }
  /** A check that failed is tried once more: the dialog says so until it is answered. */
  private async openVoid(b: Bill) {
    this.open('void');
    if (!this.about.failed) return;
    const about = await this.readAbout(b);
    if (this.bill?.id === b.id) this.about = about;
  }
  /** The correction of this bill or of another one: the draft that is there, or a new one. */
  private openCorrection(c: Correction) {
    void this.act(async () => {
      const id = c.draft ?? (await elec().correctBill(c.id)).id;
      go(route.bill(id));
      this.billId = id;
    });
  }
  private async refreshEvents() {
    this.events = await elec().billEvents(this.billId).catch(() => this.events);
  }

  private open(d: Dlg) {
    this.dlg = d;
    this.error = '';
    this.reason = '';
    this.reasonTouched = false;
    this.text = '';
    this.day = dayOf(elecToday());
    this.how = 'email';
  }
  private close() {
    this.dlg = '';
  }

  /** runs a mutation, shows the server's refusal inside the dialog */
  private async act(run: () => Promise<Bill | void>, after?: (b: Bill | void) => void) {
    if (this.busy) return;
    this.busy = true;
    this.error = '';
    try {
      const r = await run();
      if (r) this.bill = r;
      this.close();
      await this.refreshEvents();
      after?.(r);
    } catch (e) {
      const found = beforeIssueOf(e, this.told); // something came up since the dialog opened: it is shown, and the person decides
      if (found) this.told = found;
      else if (isDayRefused(e)) this.day = { ...this.day, refused: elecErrorText(e) };
      else {
        this.error = elecErrorText(e);
        if (elecErrorCode(e) === 'draft_stale') this.bill = await elec().getBill(this.billId).catch(() => this.bill); // the draft that is there now, to look at and issue
      }
    } finally {
      this.busy = false;
    }
  }

  private async openIssue() {
    if (this.busy) return;
    this.busy = true;
    this.told = await elec().beforeIssue(this.billId).catch(() => null); // the server checks again when the bill is issued
    this.busy = false;
    this.open('issue');
  }
  /** `detail` above 1 is the second click of a double click: the list may have come between the two, unread */
  private issue(e: MouseEvent) {
    if (e.detail > 1) return;
    if (lacksReason(this.told, this.reason)) {
      this.reasonTouched = true;
      return;
    }
    const b = this.bill as Bill;
    void this.act(async () => {
      const done = await elec().issueBill(b, this.told?.revision ?? undefined, this.reason.trim() || undefined);
      this.about = await this.readAbout(done);
      return done;
    }, () => {
      if (this.about.also.length) this.open('also'); // what is left to do is said where the bill was issued
      // the first PDF is rendered when the bill is issued: a failure is shown at once, the bill stays issued
      // (CR-FE-PROMISES-2442: pdf() never rejects - a failed render is the PDF note of this page, `pdfFail`)
      void this.pdf('check');
    });
  }
  /** `lang` 'en': the English translation, which the server draws at every request and never stores, so nothing about the bill moves on. */
  private async pdf(mode: 'download' | 'view' | 'check', lang: BillPdfLang = 'he') {
    const b = this.bill as Bill;
    this.pdfFail = null;
    try {
      const blob = await elec().fetchPdf(b.id, lang);
      // the server stores the PDF of an issued bill on the first good render: the bill's pdf state moves on (failed -> stored)
      if (lang === 'he' && b.state !== 'draft' && b.pdf && b.pdf.state !== 'stored') this.bill = await elec().getBill(b.id).catch(() => this.bill);
      if (mode === 'check') return;
      const url = URL.createObjectURL(blob);
      if (mode === 'view') window.open(url, '_blank', 'noopener');
      else {
        const a = document.createElement('a');
        a.href = url;
        a.download = pdfName(b.number ?? `draft-${b.id}`, lang);
        a.click();
      }
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } catch (e) {
      this.pdfFail = { code: elecErrorCode(e), text: elecErrorText(e), lang };
    }
  }

  private btn(a: BillAction, b: Bill) {
    switch (a) {
      case 'issue': return html`<sw-button variant="primary" data-act="issue" @click=${() => void this.openIssue()}>${tr('הנפקה')}</sw-button>`;
      case 'sent': return html`<sw-button variant=${b.state === 'issued' ? 'primary' : 'secondary'} data-act="sent" @click=${() => this.open('sent')}>${tr('סימון כנשלח')}</sw-button>`;
      case 'paid': return html`<sw-button variant=${b.state === 'sent' ? 'primary' : 'secondary'} data-act="paid" @click=${() => this.payments.pay(b)}>${payLabel(b)}</sw-button>`;
      case 'recalculate': return html`<sw-button data-act="recalculate" ?disabled=${this.busy} @click=${() => void this.act(() => elec().recalcBill(b))}>${tr('חישוב מחדש')}</sw-button>`;
      case 'pdf': return b.state === 'draft'
        ? html`<sw-button data-act="pdf" @click=${() => void this.pdf('view')}>${tr('תצוגת PDF')}</sw-button>`
        : html`<sw-button data-act="pdf" @click=${() => void this.pdf('download')}>${tr('הורדת PDF')}</sw-button><sw-button data-act="pdf-en" @click=${() => void this.pdf('download', 'en')}>${tr('PDF באנגלית')}</sw-button>`;
      case 'correct': return html`<sw-button data-act="correct" @click=${() => this.open('correct')}>${tr('תיקון')}</sw-button>`;
      case 'void': return html`<sw-button variant="danger" data-act="void" @click=${() => void this.openVoid(b)}>${tr('ביטול')}</sw-button>`;
      case 'delete': return html`<sw-button variant="danger" data-act="delete" @click=${() => this.open('delete')}>${tr('מחיקת טיוטה')}</sw-button>`;
      default: return nothing;
    }
  }

  render() {
    if (!energyAccess().bills) return html`<div class="page" data-elec="bill" data-state="forbidden">${stateBox('forbidden', 'lock', tr('אין הרשאה לחשבונות'))}</div>`;
    if (this.st === 'loading') return html`<div class="page" data-elec="bill" data-state="loading">${skeleton(4)}</div>`;
    if (this.st !== 'ready' || !this.bill)
      return html`<div class="page" data-elec="bill" data-state=${this.st}><div class="row"><a class="btn ghost sm" href=${`#${this.listPath}`}>${tr('→ חשבונות')}</a></div>${stateBox(this.st === 'forbidden' ? 'forbidden' : 'error', this.st === 'forbidden' ? 'lock' : 'warning', this.error || tr('לא ניתן לטעון את החשבון'), this.st === 'error' ? { label: tr('נסה שוב'), run: () => void this.load() } : undefined)}</div>`;
    const b = this.bill;
    const s = b.snapshot;
    // i18n-keep: the bill document is issued in Hebrew (the watermark text is compared in elec-bill-paper)
    const wm = b.state === 'draft' ? 'טיוטה' : b.state === 'void' ? 'בוטל' : '';
    const actions = html`${b.actions.map((a) => this.btn(a, b))}`;
    // I18N-SYSNOTES-2631: the bill's `notes` carry `text` in the reader's language; the paper below keeps the sealed Hebrew (like the PDF)
    const notes: { code: string; text_he: string; text?: string; staff_only?: boolean }[] = b.notes ?? s.notes;
    const warnings = b.state === 'draft' ? notes.filter((x) => (x.code === 'meter_not_reporting' || x.code === 'carried_in') && !x.staff_only) : [];
    const side = html`<div class="card"><div class="hd"><b class="h3">${tr('פרטים')}</b></div><dl class="kv" data-bill-details>
        <dt>${tr('קבוצת מונים')}</dt><dd><a data-content class="lnk" href=${href.account(b.account_id)}>${b.account_name}</a></dd><dt>${tr('לקוח')}</dt><dd>${b.customer.name}</dd>
        <dt>${tr('תקופה')}</dt><dd>${n(fmtDate(b.period.from))} - ${n(fmtDate(b.period.to))}</dd>
        ${b.issue_date ? html`<dt>${tr('הונפק')}</dt><dd>${n(fmtDate(b.issue_date))}</dd>` : nothing}${b.due_date && hasDay(s.paid_before, s.credit) ? html`<dt>${tr('לתשלום עד')}</dt><dd>${n(fmtDate(b.due_date))}</dd>` : nothing}
        ${paidBeforeRows(s.paid_before)}${creditRows(s.credit)}
        ${b.sent ? html`<dt>${tr('נשלח')}</dt><dd><span class="num" data-sent-at>${fmtDate(b.sent.at, s.period.timezone)}</span> · ${HOW[b.sent.how]}</dd>` : nothing}${b.paid ? html`<dt>${tr('שולם')}</dt><dd><span class="num" data-paid-at>${fmtDate(b.paid.at, s.period.timezone)}</span>${b.paid.reference ? html` · ${n(b.paid.reference)}` : nothing}</dd>` : nothing}
        <dt>${tr('מקור')}</dt><dd>${b.origin === 'auto' ? tr('נוצר אוטומטית') : tr('נוצר ידנית')}</dd></dl></div>
      ${this.payments.card(b)}
      ${this.openingCard(b)}
      ${this.touCard(s)}
      <div class="card"><div class="hd"><b class="h3">${tr('יומן')}</b></div><div class="list" data-bill-log>${this.events.map((e) => html`<div class="row" style="align-items:flex-start;flex-wrap:nowrap"><span class="num mut" style="min-inline-size:112px">${fmtDateTime(e.at, s.period.timezone)}</span><span>${e.text}</span></div>`)}</div></div>`;
    return html`<div class="page" data-elec="bill" data-state="ready" data-bill-state=${b.state} data-bill-id=${b.id}>
      <div class="row"><a class="btn ghost sm" href=${`#${this.listPath}`} data-back>${tr('→ חשבונות')}</a></div>
      <div class="row"><b class="h2 num" data-bill-number>${b.number ?? tr('טיוטה')}</b>${billChip(b.state)}
        ${b.replaces_bill_id && s.bill.replaces ? html`<span class="mut">${tr('מחליף את')} <a class="lnk num" href=${href.bill(b.replaces_bill_id)}>${s.bill.replaces.number}</a></span>` : nothing}
        ${b.replaced_by_bill_id ? html`<span class="mut">${tr('הוחלף בחשבון')} <a class="lnk" href=${href.bill(b.replaced_by_bill_id)}>${tr('המתוקן')}</a></span>` : nothing}
        <span class="sp"></span>${this.phone ? nothing : actions}</div>
      ${this.phone ? html`<div class="row" data-actions>${actions}</div>` : nothing}
      ${this.pdfNotice(b)}
      ${b.state === 'void' && b.void ? alertBox('err', html`<b>${tr('בוטל:')}</b> ${b.void.reason}`) : nothing}
      ${b.waits_for ? html`<div data-waits>${alertBox('warn', waitsText(b, 'energy'))}</div>` : nothing}
      ${b.state === 'void' ? nothing : this.events.filter((e) => e.action === 'climb_told').map((e) => html`<div data-climb-told>${alertBox('warn', e.text)}</div>`)}
      ${b.state === 'draft' || b.state === 'void' ? nothing : html`${this.alsoOf(b)}${this.about.also.length && this.error && !this.dlg ? alertBox('err', this.error) : nothing}`}
      ${movedNotice(b)}${creditMovedNotice(b)}
      ${billCustomerNotes(b)}
      ${warnings.map((x) => alertBox('warn', x.text ?? x.text_he))}
      ${staffNotes(notes)}
      <div class="cols side-l"><div style="min-inline-size:0"><elec-bill-paper .snapshot=${s} watermark=${wm} .hash=${(b.snapshot_sha256 ?? '').slice(0, 12).replace(/(.{4})/g, '$1 ').trim()} .logo=${this.logoSrc()}></elec-bill-paper></div><div class="col">${side}</div></div>
      ${this.daily && s.tou ? this.dailyTable(s.tou) : nothing}
      ${this.dialogs(b)}
    </div>`;
  }

  /** BILL-start-reading: a draft whose meter has no opening reading at the period start (it started reporting later, or never): an
   *  administrator (energy.manage) may type what the physical meter showed then. It is saved as an audited manual reading of the meter
   *  at the period's first instant and the draft is computed again. */
  private openingCard(b: Bill) {
    const start = b.snapshot.period.start_utc;
    const open = b.snapshot.meters.filter((m) => opensHere(b, m.start.kind));
    if (!start || !open.length || !energyAccess().manage) return nothing;
    return html`<div class="card" data-card="opening"><div class="hd"><b class="h3">${tr('קריאת פתיחה')}</b></div>
      <div class="list">${open.map((m) => html`<div class="row" data-opening-meter=${m.meter_id} style="flex-wrap:nowrap"><div class="grow"><div class="b">${m.name}</div><div class="mut">${m.start.reading_kwh === null ? readingText(null) : html`${n(readingText(m.start.reading_kwh))} · ${openingSource(m.start.kind)}`}</div></div>
        <sw-button size="sm" data-opening-enter @click=${() => this.openOpening(m)}>${m.start.kind === 'manual' ? tr('שינוי') : tr('הזנה')}</sw-button></div>`)}</div></div>`;
  }
  private openOpening(m: SnapshotMeter) {
    this.open('opening');
    this.openingMeter = m;
    this.typeOpening('');
  }
  private typeOpening(text: string) {
    this.text = text;
    this.openingInfo = '';
    this.openingUse = null;
  }
  /** All of it goes into this bill: the meter counts once, and the time ends inside the period. */
  private allInBill(b: Bill, u: EnergyReadingUse): boolean {
    const end = b.snapshot.period.end_utc;
    return Number(this.openingMeter?.coefficient) === 1 && !!end && Date.parse(u.to) <= Date.parse(end);
  }
  private async saveOpening() {
    const b = this.bill as Bill;
    const m = this.openingMeter;
    const value = parseReading(this.text);
    const at = b.snapshot.period.start_utc;
    if (!m || value === null || !at || this.busy) return;
    this.busy = true;
    this.error = '';
    try {
      // FIX-CU5-2573 (review CU5-01): ask first what the reading would do - only an opening reading that really adds the consumption
      // before the first reading is saved; anything else (above all: the consumption of that time is already measured, its raw readings
      // having been pruned) is said plainly and nothing is saved, so the bill never counts the same consumption twice
      const body = { read_at: at, value, unit: 'kWh' as const, note: this.reason.trim() || undefined, ...(b.replaces_bill_id ? { corrected_bill: true } : {}) };
      const plan = await addManualReading(m.meter_id, { ...body, dry_run: true }).catch((e: unknown) => {
        const said = e instanceof ApiError ? e.body.details : null; // before the meter was added a reading that counts nothing is refused
        if (typeof said?.reason !== 'string') throw e;
        this.openingInfo = whyNot(said);
        return null;
      });
      if (!plan) return;
      if (plan.reading.effect !== 'allocation') {
        this.openingInfo = whyNot({ ...plan, reason: plan.reading.effect_reason }); // the bill does not change: say why
        return;
      }
      const use = plan.reading.use;
      if (asksFirst(use) && this.openingUse?.kwh !== use.kwh) {
        this.openingUse = use;
        return;
      }
      const r = await addManualReading(m.meter_id, body);
      if (r.reading.effect !== 'allocation') {
        this.openingInfo = onlyKept(r.reading.effect_reason, r.explain); // kept for comparison only: the bill does not change, say why
        return;
      }
      this.bill = await elec().recalcBill(b);
      this.close();
      await this.refreshEvents();
    } catch (e) {
      this.error = elecErrorText(e);
    } finally {
      this.busy = false;
      if (this.openingUse && this.dlg === 'opening') void keepKey(this, '[data-dialog="opening"] [data-confirm]');
    }
  }

  /** EL5: a time-of-use bill - kWh and amount per band over the period, and the daily table on request. */
  private touCard(s: BillSnapshot) {
    const t = s.tou;
    if (!t) return nothing;
    return html`<div class="card" data-card="tou"><div class="hd"><b class="h3">${tr('לפי שעות')}</b><span class="sp"></span>
        <button type="button" class="btn ghost sm" data-tou-daily aria-expanded=${this.daily ? 'true' : 'false'} @click=${() => (this.daily = !this.daily)}>${this.daily ? tr('הסתרת הפירוט היומי') : tr('פירוט יומי')}</button></div>
      <sw-table bare static-rows class="t" data-tou-bands .columns=${this.bandColumns(t) as unknown as TableColumn[]} .rows=${t.by_band as unknown as Record<string, unknown>[]}
        .rowAttrs=${(r: Record<string, unknown>) => ({ 'data-band': (r as unknown as Tou['by_band'][number]).band.id })}></sw-table>
      ${t.special_days.some((d) => d.kind !== 'regular') ? html`<div class="mut" style="margin-block-start:8px">${tr('ימים מיוחדים:')} ${t.special_days.filter((d) => d.kind !== 'regular').map((d) => `${fmtDate(d.date)} ${d.name_he}`).join(', ')}</div>` : nothing}</div>`;
  }
  /** CR-CMP2-TABLES-CONSUMPTION-2450 (owner N10): the per-band sums as the shared sw-table (bare in the card, read-only; row hook
   * `data-band`) - figures as LTR isolates at the reading end. */
  private bandColumns(t: Tou): TableColumn<Tou['by_band'][number]>[] {
    return [
      { key: 'band', label: tr('פס'), render: (x) => html`<b>${touName('bands', x.band, t.names_en)}</b>` },
      { key: 'hours', label: tr('שעות'), kind: 'num', render: (x) => f2(x.hours) },
      { key: 'kwh', label: tr('קוט״ש'), kind: 'num', render: (x) => f2(x.kwh) },
      { key: 'amount', label: tr('לפני מע״מ'), kind: 'num', render: (x) => `${f2(x.amount_ex_vat)}\u00a0₪` },
    ];
  }
  /** CR-CMP2-TABLES-CONSUMPTION-2450: the daily table - the date, the day type (+ the special day's name as an info chip), one column per
   * band in use and the day's total (row hook `data-day`). */
  private dailyColumns(t: Tou, used: string[]): TableColumn<Tou['daily'][number]>[] {
    return [
      { key: 'date', label: tr('תאריך'), render: (d) => html`<span class="num">${fmtDate(d.date)}</span>` },
      {
        key: 'type',
        label: tr('סוג יום'),
        render: (d) =>
          html`${t.names.day_types[d.day_type] !== undefined ? touName('day_types', { id: d.day_type, name_he: t.names.day_types[d.day_type] }, t.names_en) : d.day_type}${d.special ? html` <span class="chip" data-tone="info" data-nodot>${d.special.name_he}</span>` : nothing}`,
      },
      ...used.map(
        (b): TableColumn<Tou['daily'][number]> => ({
          key: `band-${b}`,
          label: touName('bands', { id: b, name_he: t.names.bands[b] }, t.names_en),
          kind: 'num',
          render: (d) => {
            const v = d.bands.find((x) => x.band === b);
            return v ? f2(v.kwh) : '';
          },
        }),
      ),
      { key: 'total', label: tr('סה״כ'), kind: 'num', render: (d) => html`<b>${f2(d.kwh)}</b>` },
    ];
  }
  private dailyTable(t: NonNullable<BillSnapshot['tou']>) {
    const bands = Object.keys(t.names.bands);
    const used = bands.filter((b) => t.daily.some((d) => d.bands.some((x) => x.band === b)));
    return html`<div class="card flush" data-tou-daily-table><div class="hd"><b class="h3">${tr('פירוט יומי לפי שעות (קוט״ש)')}</b><span class="sp"></span><span class="mut">${tr('לעיון; כל ערך מעוגל בנפרד')}</span></div>
      <sw-table bare static-rows class="t" .columns=${this.dailyColumns(t, used) as unknown as TableColumn[]} .rows=${t.daily as unknown as Record<string, unknown>[]}
        .rowAttrs=${(r: Record<string, unknown>) => ({ 'data-day': String(r.date) })}></sw-table></div>`;
  }

  /** One short line when the PDF cannot be had: the last request of this page failed, or the bill says failed / unavailable. Retry unless no engine. */
  private pdfNotice(b: Bill) {
    const st = b.pdf?.state;
    const code = b.pdf?.error_code || 'pdf_render_failed';
    const fail: { code: string; text: string; lang?: BillPdfLang } | null = this.pdfFail ?? (st === 'failed' ? { code, text: ERROR_TEXT[code] ?? ERROR_TEXT.pdf_render_failed } : st === 'unavailable' ? { code: 'pdf_unavailable', text: ERROR_TEXT.pdf_unavailable } : null);
    if (!fail) return nothing;
    const retry = PDF_RETRYABLE.includes(fail.code); // only a failure that can pass on its own: a bill without lines or a full-size PDF stays the same
    const shown = fail.code === 'pdf_unavailable' ? 'unavailable' : 'failed';
    return html`<div class="alert ${retry ? 'err' : 'warn'}" role="alert" data-pdf-error data-pdf-state=${shown} data-pdf-code=${fail.code}><span class="x" aria-hidden="true">!</span><div>${fail.text}</div>${retry ? html`<sw-button size="sm" data-pdf-retry @click=${() => void this.pdf(b.state === 'draft' ? 'view' : 'download', fail.lang)}>${tr('הפקת PDF מחדש')}</sw-button>` : nothing}</div>`;
  }

  private logoSrc(): string {
    const l = (this.bill as Bill).snapshot.business.logo;
    return l ? elec().logoUrl(l.sha256) : '';
  }

  private alsoOf(b: Bill) {
    return alsoOfIssued(this.about, 'energy', { id: b.id, open: (c) => this.openCorrection(c), busy: this.busy });
  }

  // ---------------------------------------------------------------- dialogs
  private dialogs(b: Bill) {
    const err = this.error ? refused(this.error) : nothing;
    const cancel = (label = tr('ביטול')) => html`<sw-button slot="actions" data-cancel @click=${() => this.close()}>${label}</sw-button>`;
    const ask = asks(this.told);
    const nextRev = `${baseNumber(b.number ?? '')}-${b.revision + 1}`;
    const reasonEmpty = !this.reason.trim();
    return html`
      <elec-dialog heading=${tr('הנפקת חשבון')} row ?tight=${longest(this.told)} ?open=${this.dlg === 'issue' && !this.jump.open} data-dialog="issue" @close=${() => this.close()}>
        <div>${tr('החשבון יקבל מספר. אחרי ההנפקה אי אפשר לערוך אותו, רק לבטל או לתקן.')}</div>
        <dl class="kv"><dt>${tr('קבוצת מונים')}</dt><dd>${b.account_name}</dd><dt>${tr('תקופה')}</dt><dd>${n(fmtRange(b.period.from, b.period.to))}</dd><dt>${asksToPay(b.snapshot.paid_before, b.snapshot.credit) ? tr('סה״כ לתשלום') : billSum}</dt>${paidBeforeAsked(n(ilsOr(b.total)), b.snapshot.paid_before, ask)}${creditRows(b.snapshot.credit)}</dl>${beforeIssueNotice(this.told, 'energy', this.jump, (c) => this.openCorrection(c))}${reasonField(this.told, this.reason, (text) => (this.reason = text), this.reasonTouched)}${err}
        <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy} @click=${(e: MouseEvent) => this.issue(e)}>${ask ? tr('הנפקה בכל זאת') : tr('הנפקה')}</sw-button>${ask ? cancel(tr('חזרה')) : cancel()}
      </elec-dialog>
      <elec-dialog heading=${tr('החשבון הונפק')} row ?open=${this.dlg === 'also'} data-dialog="also" @close=${() => this.close()}>
        ${this.alsoOf(b)}${err}
        ${cancel(tr('סגירה'))}
      </elec-dialog>
      ${this.jump.dialog({ amount: b.kwh, total: b.total })}
      ${this.payments.dialogs(b)}
      <elec-dialog heading=${tr('ביטול חשבון {no}', { no: b.number ?? '' })} ?open=${this.dlg === 'void'} data-dialog="void" @close=${() => this.close()}>
        <div>${tr('החשבון יישאר ברשימה במצב בוטל. המספר לא ישמש שוב.')}</div>${voidNotice(this.about)}
        <div class="fld"><label for="vr">${tr('סיבת הביטול')}</label>
          <textarea id="vr" data-reason class="${reasonEmpty && this.reasonTouched ? 'err' : ''}" aria-required="true" placeholder=${tr('חובה')} .value=${this.reason} @input=${(e: Event) => { this.reason = (e.target as HTMLTextAreaElement).value; this.reasonTouched = true; }} @blur=${() => (this.reasonTouched = true)}></textarea>
          ${reasonEmpty && this.reasonTouched ? html`<div class="msg" role="alert" data-reason-error>${tr('צריך לכתוב סיבה')}</div>` : nothing}</div>${err}
        <sw-button variant="danger" slot="actions" data-confirm ?disabled=${this.busy || reasonEmpty} @click=${() => void this.act(() => elec().voidBill(b.id, this.reason))}>${tr('ביטול החשבון')}</sw-button>${cancel(tr('חזרה'))}
      </elec-dialog>
      <elec-dialog heading=${tr('תיקון חשבון')} ?open=${this.dlg === 'correct'} data-dialog="correct" @close=${() => this.close()}>
        <div>${tr('תיווצר טיוטה מתוקנת')}${b.number ? html` ${tr('עם המספר')} <b class="num">${nextRev}</b>` : ''}. ${tr('כשהיא תונפק, חשבון')} ${n(b.number ?? '')} ${tr('יבוטל אוטומטית.')}</div>${err}
        <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy} @click=${() => void this.act(async () => { const d = await elec().correctBill(b.id); go(route.bill(d.id)); this.billId = d.id; })}>${tr('יצירת טיוטה מתוקנת')}</sw-button>${cancel()}
      </elec-dialog>
      <elec-dialog heading=${tr('סימון כנשלח')} ?open=${this.dlg === 'sent'} data-dialog="sent" @close=${() => this.close()}>
        <div class="form">
          ${dayField('sd', tr('תאריך משלוח'), this.day, (d) => (this.day = d))}
          <div class="fld"><span class="lbl">${tr('אופן משלוח')}</span><sw-segmented label=${tr('אופן משלוח')} value=${this.how} @change=${(e: CustomEvent<SegmentedChange>) => (this.how = e.detail.value as SentHow)}
        .options=${(['email', 'hand', 'other'] as SentHow[]).map((h) => ({ value: h, label: HOW[h], attrs: { 'data-how': h } }))}></sw-segmented></div>
        </div>${earlyBox(this.day, b.issue_date, (d) => (this.day = d))}${err}
        <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy || !dayReady(this.day, b.issue_date)} @click=${() => void this.act(() => elec().markSent(b.id, { ...dayBody(this.day, b.issue_date), how: this.how, note: '', row_version: b.row_version }))}>${tr('שמירה')}</sw-button>${cancel()}
      </elec-dialog>
      <elec-dialog heading=${tr('קריאת פתיחה - {name}', { name: this.openingMeter?.name ?? '' })} ?open=${this.dlg === 'opening'} data-dialog="opening" @close=${() => this.close()}>
        <div>${tr('מה הראה המונה ב-')}${n(fmtDate(b.period.from))} ${tr('בשעה {time}. הצריכה מאז ועד הקריאה הראשונה שנקלטה תתווסף לחשבון.', { time: b.snapshot.period.from_time ?? '00:00' })}
          ${tr('אם חלק מהזמן הזה כבר נמדד במערכת, תתווסף רק הצריכה שלפני המדידה הראשונה; אם הוא כולו נמדד, לא תתווסף צריכה והקריאה לא תישמר.')}</div>
        <div class="form">
          <div class="fld"><label for="ov">${tr('קריאה (קוט״ש)')}</label><input id="ov" class="ltr ${this.text && parseReading(this.text) === null ? 'err' : ''}" inputmode="decimal" data-opening-value ?disabled=${this.busy} .value=${this.text} @input=${(e: Event) => this.typeOpening((e.target as HTMLInputElement).value)} /></div>
          <div class="fld"><label for="on">${tr('הערה (לא חובה)')}</label><input id="on" data-opening-note placeholder=${tr('לא חובה')} .value=${this.reason} @input=${(e: Event) => (this.reason = (e.target as HTMLInputElement).value)} /></div>
        </div>${this.openingInfo ? alertBox('warn', this.openingInfo) : nothing}${this.openingUse ? alertBox('warn', html`${readingUse(this.openingUse, this.allInBill(b, this.openingUse))}`) : nothing}${err}
        <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy || parseReading(this.text) === null} @click=${() => void this.saveOpening()}>${this.openingUse ? tr('הקריאה נכונה, לשמור') : tr('שמירה וחישוב מחדש')}</sw-button>${cancel()}
      </elec-dialog>
      <elec-dialog heading=${tr('מחיקת טיוטה')} ?open=${this.dlg === 'delete'} data-dialog="delete" @close=${() => this.close()}>
        <div>${tr('הטיוטה תימחק. אפשר ליצור אחרת מעמוד קבוצת המונים.')}</div>${err}
        <sw-button variant="danger" slot="actions" data-confirm ?disabled=${this.busy} @click=${() => void this.act(async () => { await elec().deleteDraft(b); go(this.listPath); })}>${tr('מחיקה')}</sw-button>${cancel()}
      </elec-dialog>`;
  }
}
declare global {
  interface HTMLElementTagNameMap {
    'elec-bill-page': ElecBillPage;
  }
}

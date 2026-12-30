import { LitElement, html, nothing } from 'lit';
import '../../components/sw-button';
import '../../components/sw-segmented';
import type { SegmentedChange } from '../../components/sw-segmented';
import { customElement, property, state } from 'lit/decorators.js';
import '../../components/sw-icon';
import '../../components/sw-state-panel';
import { seen } from '../../components/seen';
import { alertBox } from '../../electricity/elec-ui'; // with elec-dialog (the electricity confirmation dialog)
import { JumpWindow } from '../../electricity/bill-jump';
import { billPager, BillPages, billsOfOne } from '../../electricity/bill-pages';
import { aboutOf, alsoOfIssued, asks, beforeIssueNotice, beforeIssueOf, lacksReason, longest, reasonField, voidNotice, waitsText, type About, type BeforeIssue, type Correction } from '../../electricity/before-issue';
import { ApiError, describeError } from '../../api/client';
import '../../customer-card/resident-bills-desk';
import '../../electricity/bills-not-made';
import { residentBillsOn } from '../../customer-card/switch';
import { pdfName, type BillPdfLang } from '../../api/bill-pdf';
import { requestId, waterBilling, type Bill, type BillEvent, type BillLine, type BillList, type BillState, type BillSummary } from '../../api/water-billing';
import { navigate } from '../../router';
import { onWaterAccess, waterAccess, waterToday, type WaterAccess } from '../../water/access';
import { waterCss } from '../../water/styles';
import { BILL_STATE, billHead, correctedParts, fmtIls, fmtM3, linesByComponent } from '../../water/billing-format';
import { longNumber } from '../../electricity/tile-number';
import { billCustomerNotes, staffNotes } from '../../electricity/bill-customer-note';
import { climbToldText, silentWaits } from '../../electricity/before-issue-text';
import { fmtDate, fmtDateTime } from '../../electricity/format';
import { type HowField, paperPay } from '../../electricity/how-to-pay';
import { asksToPay, hasDay, paidBefore, SETTLES } from '../../electricity/paid-before';
import { creditMovedNotice, creditRows } from '../../electricity/bill-credit';
import { PaymentWindow, movedNotice, payLabel } from '../../electricity/bill-payments';
import { paymentEventText } from '../../electricity/bill-payments-text';
import { billSum, difference, markedText, paidBeforeAsked, paidBeforeRows } from '../../electricity/paid-before-rows';
import { wt, type WtKey } from '../../water/i18n';
import { measuredFrom } from '../../water/measured-from';
import { OpeningReading } from '../../water/opening-reading';
import { SkinController } from '../../design/skin';
import { bubbleChrome } from '../../styles/bubble-chrome';
import { billChipW, billsTable } from './page-accounts';
import { canOpen } from '../../shell/can-open';

const BASE = '/infra/water/bills';
const STATES: BillState[] = ['draft', 'issued', 'sent', 'paid', 'void'];
const range = (p: { from: string; to: string }) => `${fmtDate(p.from)} - ${fmtDate(p.to)}`;
/** The days of a bill, with the hour when a turnover cut its first or its last day (TURNOVER-HOUR-AND-CARD-2800): only the document of the bill has it. */
const billed = (b: Bill) => {
  const at = (day: string, time?: string) => (time ? `${fmtDate(day)} ${time}` : fmtDate(day));
  return `${at(b.period.from, b.snapshot.period?.from_time)} - ${at(b.period.to, b.snapshot.period?.to_time)}`;
};
const today = () => waterToday(); // FIX-FE3-2571 (FE3-12): the installation's date, not the browser's
const csvCell = (s: string) => `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
const skeletonCard = (n = 6) => html`<div class="card" aria-busy="true">${Array.from({ length: n }, () => html`<div class="row skrow"><div class="skl" style="inline-size:30%"></div><span class="sp"></span><div class="skl" style="inline-size:14%"></div><div class="skl" style="inline-size:10%"></div></div>`)}</div>`;
type BillNote = { code: string; text_he: string; text?: string; staff_only?: boolean };
type Dlg = '' | 'issue' | 'void' | 'correct' | 'sent' | 'delete' | 'also';
type How = 'email' | 'hand' | 'other';
const HOW_KEY = { email: 'howEmail', hand: 'howHand', other: 'howOther' } as const;
const ACTION_KEY: Record<string, 'aRecalc' | 'aIssue' | 'aSent' | 'aCorrect' | 'aVoid' | 'aDelete'> = {
  recalculate: 'aRecalc', issue: 'aIssue', sent: 'aSent', correct: 'aCorrect', void: 'aVoid', delete: 'aDelete',
};
const EVENT_KEY: Record<string, WtKey> = { created: 'evCreated', draft: 'evCreated', recalculated: 'evRecalculated', recalculate: 'evRecalculated', issued: 'evIssued', issue: 'evIssued', auto_issue: 'evIssued', auto_draft: 'evCreated', sent: 'evSent', paid: 'evPaid', resident_reported: 'evReported', resident_report_declined: 'evDeclined', voided: 'evVoided', void: 'evVoided', issue_confirmed: 'evIssueConfirmed', auto_held: 'evAutoHeld', reading_waits: 'evReadingWaits', jump_removed: 'evJumpRemoved', jump_restored: 'evJumpRestored', readings_unchecked: 'evUnchecked', corrected: 'evCorrected', correct: 'evCorrected', deleted: 'evDeleted' };
/** BILL-JUMP-HOLD-2800: an approval says its reason, and so does a jump that was taken off; a draft that is computed again may have nothing unusual any more */
const eventWords = (e: BillEvent): string => {
  const money = paymentEventText(e);
  if (money) return money;
  const d = (e.details ?? {}) as { reason?: string; why?: string[]; meter?: string; m3?: string; jump?: string; from_bill?: string; returned?: boolean; day?: string; payments?: { number: string }[] };
  if (e.action === 'reading_waits' && !d.why?.length) return wt('evReadingClear');
  if (e.action === 'reading_waits' && silentWaits(d.why)) return silentWaits(d.why);
  if (e.action === 'climb_told') return climbToldText(d, 'water');
  if (e.action === 'void' && d.payments?.length) return wt('evVoidedPaid', { no: d.payments.map((p) => p.number).join(', ') });
  const key = !d.returned ? EVENT_KEY[e.action] : e.action === 'jump_restored' ? 'evJumpReturned' : 'evJumpReturnedPart';
  const said = key ? wt(key, { n: d.m3 ?? '', meter: d.meter ?? '', jump: d.jump ?? '' }) : e.action;
  if (d.from_bill) return wt('evFromBill', { said, no: d.from_bill });
  return e.action !== 'void' && d.reason ? wt('evReason', { said, reason: d.reason }) : said;
};

/** BILL-FAIL-SHOWN-2820: over the bills, and over none, as on the electricity bills page */
const notMade = () => html`<bills-not-made .read=${() => waterBilling.billsNotMade()} .account=${(id: string) => `#/infra/water/accounts/${encodeURIComponent(id)}`}></bills-not-made>`;

/**
 * תשתיות › מים › חיובים (CR-WATER78 section 16): the electricity bills (elec-bills-list.ts / elec-bill-page.ts) with water content - the list
 * (the state filter with counts, search, CSV of the shown rows, tiles טיוטות / ממתינים לתשלום / שולמו / באיחור), one bill with the paper
 * (a water line and a sewage line per piece, subtotal, VAT, total), the details and the log, and the lifecycle actions the server offers
 * (recalculate, issue, sent, paid, correct, void, delete draft), and the PDF, which the server draws at every request. water.bills only.
 */
@customElement('water-bills-page')
export class WaterBillsPage extends LitElement {
  readonly bubbleSkin = new SkinController(this);
  @property({ attribute: false }) segments: string[] = [];
  @property({ attribute: false }) params: URLSearchParams = new URLSearchParams();
  @state() private access: WaterAccess = waterAccess();
  @state() private bill: Bill | null = null;
  @state() private billSt: 'loading' | 'ready' | 'error' = 'loading';
  @state() private events: BillEvent[] = [];
  @state() private dlg: Dlg = '';
  @state() private reason = '';
  @state() private reasonAsked = false;
  @state() private how: How = 'email';
  @state() private busy = false;
  /** the last PDF request of this bill failed */
  @state() private pdfFail: { text: string; again: boolean; lang?: BillPdfLang } | null = null;
  @state() private error = '';
  /** BILL-SAME-DAYS-WARN-2800: read before the issue dialog opens, so that nothing moves under the pointer */
  @state() private told: BeforeIssue | null = null;
  /** BILL-JUMP-MIDNIGHT-2810: of an issued bill, the other bills with another decision about the same jump */
  /** what is said of the bill once it is issued */
  @state() private about: About = { also: [] };
  private list = new BillPages<BillSummary, BillState, BillList>(this, (o) => waterBilling.listBills(o), 380);
  /** BILL-JUMP-REMOVE-2800: opens over the issue dialog, which is there again when it closes */
  private jump = new JumpWindow(this, 'water', {
    preview: (c) => waterBilling.previewJump(this.bill as Bill, c),
    save: async (c) => {
      const b = (this.bill = await waterBilling.changeJump(this.bill as Bill, c));
      [this.told] = await Promise.all([waterBilling.beforeIssue(b.id).catch(() => null), this.loadEvents(b.id)]);
    },
    error: describeError,
  });
  /** BILL-PAID-AMOUNT-2830 */
  private payments = new PaymentWindow(this, {
    pay: async (body) => this.paid(await waterBilling.markPaid((this.bill as Bill).id, body)),
    takeBack: async (payment, body) => this.paid(await waterBilling.takePaymentBack((this.bill as Bill).id, payment, body)),
    error: describeError,
    today: waterToday,
    id: requestId,
  });
  private async paid(b: Bill) {
    this.bill = b;
    await this.loadEvents(b.id);
  }
  private opening = new OpeningReading(this, (b) => {
    if (b.id !== this.shown) return;
    this.bill = b;
    void this.loadEvents(b.id);
  });
  /** the bill (or '' for the list) on screen; null until the first route arrives (a '' start skipped the first list load) */
  private shown: string | null = null;
  private stop?: () => void;

  static styles = [waterCss, bubbleChrome];

  connectedCallback() {
    super.connectedCallback();
    this.stop = onWaterAccess((a) => (this.access = a));
  }
  disconnectedCallback() {
    this.stop?.();
    super.disconnectedCallback();
  }

  willUpdate(ch: Map<string, unknown>) {
    if (!ch.has('segments') && !ch.has('params')) return;
    const id = this.segments[0] ?? '';
    const customer = id ? this.list.filter.customer_id : (this.params.get('customer') ?? '');
    if (id === this.shown && customer === this.list.filter.customer_id) return;
    this.shown = id;
    this.dlg = '';
    this.opening.close();
    this.error = '';
    this.pdfFail = null;
    if (id) void this.loadBill(id);
    else void this.list.of(customer);
  }

  /** The list a bill was opened from: of everybody, or of one customer. */
  private get listPath(): string {
    const customer = this.list.filter.customer_id;
    return customer ? `${BASE}?customer=${encodeURIComponent(customer)}` : BASE;
  }

  private async loadBill(id: string) {
    this.billSt = 'loading';
    try {
      const b = await waterBilling.bill(id);
      const about = await this.readAbout(b);
      if (id !== this.shown) return; // another bill was opened meanwhile
      this.about = about;
      this.bill = b;
      this.billSt = 'ready';
      void this.loadEvents(id);
    } catch (e) {
      this.error = describeError(e);
      this.billSt = 'error';
    }
  }

  private readAbout(b: Bill): Promise<About> {
    return aboutOf(b, () => waterBilling.beforeIssue(b.id));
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
      navigate(`${BASE}/${c.draft ?? (await waterBilling.correct(c)).id}`);
    });
  }

  private async loadEvents(id: string) {
    try {
      this.events = (await waterBilling.billEvents(id)).items;
    } catch {
      this.events = [];
    }
  }

  private open(d: Dlg) {
    this.dlg = d;
    this.error = '';
    this.reason = '';
    this.reasonAsked = false;
    this.how = 'email';
  }

  private async openIssue(b: Bill) {
    if (this.busy) return;
    this.busy = true;
    this.told = await waterBilling.beforeIssue(b.id).catch(() => null); // the server checks again when the bill is issued
    this.busy = false;
    this.open('issue');
  }

  private async act(run: () => Promise<Bill | void>) {
    if (this.busy || !this.bill) return;
    this.busy = true;
    this.error = '';
    try {
      const b = await run();
      this.dlg = '';
      if (b) {
        if (b.id !== this.bill.id) {
          navigate(`${BASE}/${b.id}`);
          return;
        }
        this.bill = b;
        void this.loadEvents(b.id);
      }
    } catch (e) {
      const found = beforeIssueOf(e, this.told); // something came up since the dialog opened: it is shown, and the person decides
      if (found) this.told = found;
      else {
        this.error = describeError(e);
        if (e instanceof ApiError && e.code === 'draft_stale') this.bill = await waterBilling.bill(this.bill.id).catch(() => this.bill); // the draft that is there now, to look at and issue
      }
    } finally {
      this.busy = false;
    }
  }

  private issue(b: Bill) {
    if (lacksReason(this.told, this.reason)) {
      this.reasonAsked = true;
      return;
    }
    void this.act(async () => {
      const done = await waterBilling.issue(b, this.told?.revision ?? undefined, this.reason.trim() || undefined);
      this.about = await this.readAbout(done);
      return done;
    }).then(() => {
      if (this.bill?.id === b.id && this.bill.state === 'issued' && this.about.also.length) this.open('also'); // what is left to do is said where the bill was issued
    });
  }
  private alsoOf(b: Bill) {
    return alsoOfIssued(this.about, 'water', { id: b.id, open: (c) => this.openCorrection(c), busy: this.busy });
  }

  /** A draft opens beside the page, an issued bill is saved with its number; `lang` 'en': its English translation. */
  private async pdf(b: Bill, lang: BillPdfLang = 'he') {
    if (this.busy) return;
    this.busy = true;
    this.pdfFail = null;
    try {
      const url = URL.createObjectURL(await waterBilling.billPdf(b.id, lang));
      if (b.state === 'draft') window.open(url, '_blank', 'noopener');
      else {
        const a = document.createElement('a');
        a.href = url;
        a.download = pdfName(b.number ?? b.id, lang);
        a.click();
      }
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } catch (e) {
      if (this.shown === b.id) this.pdfFail = { text: describeError(e), again: e instanceof ApiError && e.body.retryable, lang };
    } finally {
      this.busy = false;
    }
  }

  private pdfNotice(b: Bill) {
    const off = b.pdf?.state === 'unavailable';
    const fail: { text: string; again: boolean; lang?: BillPdfLang } | null = this.pdfFail ?? (off ? { text: wt('pdfUnavailable'), again: false } : null);
    if (!fail) return nothing;
    return html`<div class="alert ${fail.again ? 'err' : 'warn'}" role="alert" data-pdf-error><span class="x" aria-hidden="true">!</span><div>${fail.text}</div>${fail.again ? html`<sw-button size="sm" data-pdf-retry ?disabled=${this.busy} @click=${() => void this.pdf(b, fail.lang)}>${wt('pdfAgain')}</sw-button>` : nothing}</div>`;
  }

  /** Every bill of the filter, not only those on the page. */
  private async exportCsv() {
    this.busy = true;
    this.error = '';
    let list: BillSummary[];
    try {
      list = await this.list.all();
    } catch (e) {
      this.error = describeError(e);
      return;
    } finally {
      this.busy = false;
    }
    const head = [wt('colNumber'), wt('colCustomer'), wt('colAccount'), wt('colPeriod'), wt('colM3'), wt('colTotal'), wt('colDue'), wt('colState')];
    const rows = list.map((b) => [b.number ?? '', b.customer.name ?? '', b.account_name, range(b.period), b.m3 ?? '', b.total ?? '', (b.after_payment ? null : b.due_date) ?? '', BILL_STATE[b.state].label]);
    const blob = new Blob(['﻿' + [head, ...rows].map((l) => l.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `water-bills-${today()}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  private renderList() {
    const l = this.list;
    if (l.st === 'loading') return html`<div class="page" data-water="bills" data-state="loading">${skeletonCard(7)}</div>`;
    if (l.st === 'error') return html`<div class="page" data-water="bills" data-state="error"><sw-state-panel state="error" heading=${wt('loadBillsError')} actionLabel=${wt('retry')} @action=${() => void l.load()}></sw-state-panel></div>`;
    if (!l.count() || !l.whole) {
      return html`<div class="page" data-water="bills" data-state="empty">${notMade()}<sw-state-panel icon="list" state="empty" heading=${wt('emptyBills')}>${canOpen('#/infra/water/accounts') ? html`<sw-button variant="primary" @click=${() => navigate('/infra/water/accounts')}>${wt('toAccounts')}</sw-button>` : nothing}</sw-state-panel></div>`;
    }
    const { items = [] } = l.shown ?? {};
    const { sums, late } = l.whole;
    return html`<div class="page" data-water="bills" aria-busy=${l.busy} data-state=${items.length ? 'ready' : 'filtered-empty'}>
      ${notMade()}
      ${residentBillsOn() ? html`<resident-bills-desk kind="water" @resident-bills-changed=${() => void l.load(true)}></resident-bills-desk>` : nothing}
      ${billsOfOne(l, { of: (name) => wt('billsOf', { name }), all: wt('allBills'), href: `#${BASE}` })}
      <div class="row head">
        <sw-segmented label=${wt('stateFilter')} data-bill-filter value=${l.filter.state} @change=${(e: CustomEvent<SegmentedChange>) => l.set({ state: e.detail.value as BillState | '' })}
          .options=${[{ value: '', label: wt('fAll'), count: String(l.count()), attrs: { 'data-filter': '' } }, ...STATES.map((s) => ({ value: s, label: BILL_STATE[s].label, count: String(l.count(s)), attrs: { 'data-filter': s } }))]}></sw-segmented>
        <label class="inp"><sw-icon name="search" size="16"></sw-icon><input type="search" data-bill-search placeholder=${wt('billSearch')} aria-label=${wt('billSearch')} .value=${l.typed} @input=${(e: Event) => l.type((e.target as HTMLInputElement).value)} /></label>
        <span class="sp"></span>
        <sw-button icon="download" data-csv ?disabled=${!items.length || this.busy} @click=${() => void this.exportCsv()}>${wt('csv')}</sw-button>
      </div>
      ${this.error ? alertBox('err', this.error) : nothing}
      <div class="tiles" data-tiles>
        <div class="tile"><div class="k">${wt('tBillDrafts')}</div><div class="v"><span class="num" data-bt="draft">${l.count('draft')}</span></div></div>
        <div class="tile"><div class="k">${wt('tOpenAmount')}</div><div class="v" data-money data-long=${longNumber(fmtIls(sums.open).replace('\u00a0₪', ''))}><span class="num" data-bt="open">${fmtIls(sums.open).replace('\u00a0₪', '')}</span><span class="u">₪</span></div></div>
        <div class="tile"><div class="k">${wt('tPaid')}</div><div class="v" data-money data-long=${longNumber(fmtIls(sums.paid).replace('\u00a0₪', ''))}><span class="num" data-bt="paid">${fmtIls(sums.paid).replace('\u00a0₪', '')}</span><span class="u">₪</span></div>${correctedParts(sums).length ? html`<div class="below virtual" data-bt="corrected">${correctedParts(sums).map((p, i) => html`<span>${i ? html`<i aria-hidden="true">·</i>` : nothing}${p}</span>`)}</div>` : nothing}</div>
        <div class="tile"><div class="k">${wt('tLate')}</div><div class="v ${late ? 'alarm' : ''}"><span class="num" data-bt="late">${late}</span></div></div>
      </div>
      ${items.length ? html`${billsTable(items, false)}${billPager(l)}` : html`<sw-state-panel icon="search" state="empty" compact heading=${wt('noBillsFound')}></sw-state-panel>`}
    </div>`;
  }

  /** BILL-PAPER-HOW-TO-PAY-2800: how to pay, as it was on the day the bill was issued; on paper an address is text. */
  private payOn(pay: ReturnType<typeof paperPay>) {
    const name: Partial<Record<HowField, WtKey>> = { payee: 'payPayee', bank: 'payBank', branch: 'payBranch', account: 'payAccount', link: 'payLink', phone: 'payPhone' };
    return pay ? html`<div class="pay" data-paper-pay><b>${wt('payHow')}</b><div>
      ${pay.rows.map((row) => html`<div>${row.map(([k, v]) => html`<span class="it">${wt(name[k]!)}: <bdi dir=${k === 'payee' || k === 'bank' ? 'auto' : 'ltr'}>${v}</bdi></span> `)}</div>`)}
      ${pay.text ? html`<div class="pt" dir="auto">${pay.text}</div>` : nothing}</div></div>` : nothing;
  }

  private paper(b: Bill) {
    const s = b.snapshot as Bill['snapshot'] & { doc?: { title_he?: string; subtitle_he?: string } };
    const parts = linesByComponent(s.lines ?? []);
    const head = billHead(b, s.doc);
    const before = paidBefore(s.paid_before), asks = asksToPay(s.paid_before, s.credit);
    const row = (l: BillLine, label: string) => html`<tr data-line=${l.component}><td>${label}${(s.lines ?? []).filter((x) => x.component === l.component).length > 1 ? html` <span class="mut num">${range(l)}</span>` : nothing}</td>
      <td class="n"><span class="num">${fmtM3(l.m3)}</span> ${wt('m3')}</td><td class="n"><span class="num">${fmtIls(l.unit_price_ex_vat)}</span></td><td class="n"><span class="num">${fmtIls(l.amount_ex_vat)}</span></td></tr>`;
    const vats = [...new Set((s.lines ?? []).map((l) => l.vat_rate_percent))];
    // I18N-SYSNOTES-2631: the bill's `notes` carry `text` in the reader's language (this paper's labels follow the interface too)
    const notes: BillNote[] = b.notes ?? s.notes ?? [];
    return html`<div class="paper" data-bill-paper>
      <div class="row" style="align-items:flex-start"><div><b class="h3">${s.business?.name ?? ''}</b>${s.business?.registration_no ? html`<div class="mut num">${s.business.registration_no}</div>` : nothing}${s.business?.address ? html`<div class="mut">${s.business.address}</div>` : nothing}</div>
        <span class="sp"></span><div style="text-align:end"><b>${head.title}</b>${head.note ? html`<div class="mut">${head.note}</div>` : nothing}<div><span class="num">${head.number}</span>${head.number && head.state ? ' · ' : ''}${head.state}</div></div></div>
      <dl class="kv">
        <dt>${wt('colCustomer')}</dt><dd>${s.customer?.name ?? ''} · <span class="num">${s.customer?.customer_number ?? ''}</span>${s.customer?.address ? ` · ${s.customer.address}` : ''}</dd>
        <dt>${wt('colAccount')}</dt><dd>${s.account?.name ?? b.account_name}</dd>
        <dt>${wt('pPeriod')}</dt><dd class="num" data-period>${billed(b)}</dd>
        <dt>${wt('pFormula')}</dt><dd>${s.account?.formula?.sentence_he ?? ''}</dd>
        ${b.issue_date ? html`<dt>${wt('pIssued')}</dt><dd class="num">${fmtDate(b.issue_date)}</dd>` : nothing}
        ${!hasDay(s.paid_before, s.credit) ? nothing : html`<dt>${wt('pDue')}</dt><dd class="num">${fmtDate(b.due_date ?? s.bill?.expected_due_date ?? null)}</dd>`}
      </dl>
      ${before ? html`<div class="pay" data-paper-paid-before><div>${markedText(before)}: <bdi class="num">${fmtIls(before.total)}</bdi> <small class="mut num">${before.number}${before.on ? ` · ${fmtDate(before.on)}` : ''}</small></div><b>${difference(before)}</b></div>` : nothing}
      ${s.credit ? html`<div class="pay" data-paper-credit><dl class="kv">${creditRows(s.credit)}</dl></div>` : nothing}
      ${this.payOn(paperPay(s.how_to_pay))}
      <table><thead><tr><th>${wt('pItem')}</th><th class="n">${wt('pQty')}</th><th class="n">${wt('pPrice')}</th><th class="n">${wt('pAmount')}</th></tr></thead>
        <tbody>${parts.water.map((l) => row(l, wt('pWater')))}${parts.sewage.map((l) => row(l, wt('pSewage')))}</tbody>
        <tfoot>
          <tr><td colspan="3">${wt('pSubtotal')}</td><td class="n"><span class="num" data-subtotal>${fmtIls(s.totals?.amount_ex_vat)}</span></td></tr>
          <tr><td colspan="3">${wt('pVat', { p: vats.join(' / ') })}</td><td class="n"><span class="num" data-vat>${fmtIls(s.totals?.vat_amount)}</span></td></tr>
          <tr class="tot"><td colspan="3">${asks ? wt('pTotal') : billSum}</td><td class="n"><span class="num" data-total>${fmtIls(s.totals?.total)}</span></td></tr>
        </tfoot></table>
      ${notes.filter((x) => x.code === SETTLES).map((x) => html`<b data-paper-settles>${x.text ?? x.text_he}</b>`)}
      ${notes.filter((x) => x.code !== SETTLES && !x.staff_only).map((x) => html`<div class="mut">${x.text ?? x.text_he}</div>`)}
    </div>`;
  }

  private renderBill() {
    const id = this.segments[0];
    const back = html`<a class="btn ghost sm" href=${`#${this.listPath}`} data-back><sw-icon name="chevronBack" size="13"></sw-icon>${wt('bills')}</a>`;
    if (this.billSt === 'loading' && this.bill?.id !== id) return html`<div class="page" data-water="bill" data-state="loading">${skeletonCard(5)}</div>`;
    if (this.billSt === 'error' || !this.bill) {
      return html`<div class="page" data-water="bill" data-state="error"><div class="backrow">${back}</div><sw-state-panel state="error" heading=${wt('loadBillError')} hint=${this.error} actionLabel=${wt('retry')} @action=${() => void this.loadBill(id)}></sw-state-panel></div>`;
    }
    const b = this.bill;
    const order: string[] = ['issue', 'sent', 'paid', 'recalculate', 'correct', 'void', 'delete'];
    const acts = [...b.actions].sort((x, y) => order.indexOf(x) - order.indexOf(y));
    const btn = (a: string) => {
      const dng = a === 'void' || a === 'delete';
      const pri = a === 'issue' || a === 'paid';
      const run = () => (a === 'recalculate' ? void this.act(() => waterBilling.recalculate(b)) : a === 'issue' ? void this.openIssue(b) : a === 'void' ? void this.openVoid(b) : a === 'paid' ? this.payments.pay(b) : this.open(a as Dlg));
      return html`<sw-button variant=${dng ? 'danger' : pri ? 'primary' : 'secondary'} data-act=${a} ?disabled=${this.busy} @click=${run}>${a === 'paid' ? payLabel(b) : wt(ACTION_KEY[a] ?? 'aIssue')}</sw-button>`;
    };
    const side = html`<div class="col">
      <div class="card"><div class="hd"><b>${wt('details')}</b></div><dl class="kv" data-bill-details>
        <dt>${wt('colAccount')}</dt><dd><a data-content class="lnk" href=${`#/infra/water/accounts/${b.account_id}`}>${b.account_name}</a></dd><dt>${wt('colCustomer')}</dt><dd>${b.customer.name ?? '-'}</dd>
        <dt>${wt('pPeriod')}</dt><dd class="num" data-period>${billed(b)}</dd><dt>${wt('colM3')}</dt><dd class="num">${fmtM3(b.m3)}</dd>
        ${b.sent ? html`<dt>${wt('sentOn')}</dt><dd><span class="num">${fmtDate(b.sent.at)}</span> · ${wt(HOW_KEY[b.sent.how as How] ?? 'howOther')}</dd>` : nothing}
        ${b.paid ? html`<dt>${wt('paidOn')}</dt><dd><span class="num">${fmtDate(b.paid.at)}</span>${b.paid.reference ? html` · <span class="num">${b.paid.reference}</span>` : nothing}</dd>` : nothing}
        ${paidBeforeRows(b.snapshot.paid_before)}${creditRows(b.snapshot.credit)}
        <dt>${wt('source')}</dt><dd>${b.origin === 'auto' ? wt('originAuto') : wt('originManual')}</dd></dl></div>
      ${this.payments.card(b)}
      ${this.opening.card(b, this.access.manage)}
      <div class="card"><div class="hd"><b>${wt('log')}</b></div><div class="list" data-bill-log>${this.events.map((e) => html`<div class="row" style="align-items:flex-start;flex-wrap:nowrap"><span class="num mut" style="min-inline-size:112px">${fmtDateTime(e.at)}</span><span>${eventWords(e)}${e.actor.display_name ? ` · ${e.actor.display_name}` : ''}</span></div>`)}</div></div>
    </div>`;
    return html`<div class="page" data-water="bill" data-state="ready" data-bill-state=${b.state} data-bill-id=${b.id}>
      <div class="backrow">${back}<b class="h3 num" data-bill-number>${b.number ? wt('billNo', { no: b.number }) : wt('billDraft')}</b>${billChipW(b)}
        ${b.replaces_bill_id && b.snapshot.bill?.replaces ? html`<span class="mut">${wt('replaces', { no: '' })}<a class="lnk num" href=${`#${BASE}/${b.replaces_bill_id}`}>${b.snapshot.bill.replaces.number ?? ''}</a></span>` : nothing}
        ${b.replaced_by_bill_id ? html`<a class="lnk mut" href=${`#${BASE}/${b.replaced_by_bill_id}`}>${wt('replacedBy')}</a>` : nothing}
        <span class="sp"></span>${acts.map(btn)}
        <span class="pdfs"><sw-button icon=${b.state === 'draft' ? 'eye' : 'download'} data-act="pdf" ?disabled=${this.busy || b.pdf?.state === 'unavailable'} @click=${() => void this.pdf(b)}>${wt(b.state === 'draft' ? 'pdfView' : 'pdfDownload')}</sw-button>
        ${b.state === 'draft' ? nothing : html`<sw-button icon="download" data-act="pdf-en" ?disabled=${this.busy || b.pdf?.state === 'unavailable'} @click=${() => void this.pdf(b, 'en')}>${wt('pdfEnglish')}</sw-button>`}</span></div>
      ${this.pdfNotice(b)}
      ${b.state === 'void' && b.void ? html`<div class="alert err" role="alert"><span class="x" aria-hidden="true">!</span><div><b>${BILL_STATE.void.label}:</b> ${b.void.reason}</div></div>` : nothing}
      ${b.waits_for ? html`<div data-waits>${alertBox('warn', waitsText(b, 'water'))}</div>` : nothing}
      ${b.state === 'draft' || b.state === 'void' ? nothing : this.alsoOf(b)}
      ${b.state === 'void' ? nothing : this.events.filter((e) => e.action === 'climb_told').map((e) => html`<div data-climb-told>${alertBox('warn', eventWords(e))}</div>`)}
      ${this.error && !this.dlg ? html`<div class="alert err" role="alert">${this.error}</div>` : nothing}
      ${movedNotice(b)}${creditMovedNotice(b)}
      ${billCustomerNotes(b)}
      ${measuredFrom(b)}
      ${staffNotes(b.notes ?? b.snapshot.notes ?? [])}
      <div class="cols side"><div style="min-inline-size:0">${this.paper(b)}</div>${side}</div>
      ${this.dialogs(b)}
    </div>`;
  }

  private dialogs(b: Bill) {
    const err = this.error && this.dlg ? html`<div class="alert err" role="alert" ${seen(this.error)}>${this.error}</div>` : nothing;
    const cancel = html`<sw-button slot="actions" @click=${() => (this.dlg = '')}>${wt('cancel')}</sw-button>`;
    const ask = asks(this.told);
    const empty = !this.reason.trim();
    return html`
      <elec-dialog heading=${wt('dIssueTitle')} row ?tight=${longest(this.told)} ?open=${this.dlg === 'issue' && !this.jump.open} data-dialog="issue" @close=${() => (this.dlg = '')}>
        <div>${wt('dIssueBody')}</div><dl class="kv"><dt>${wt('colAccount')}</dt><dd>${b.account_name}</dd><dt>${wt('pPeriod')}</dt><dd class="num" data-period>${billed(b)}</dd><dt>${asksToPay(b.snapshot.paid_before, b.snapshot.credit) ? wt('pTotal') : billSum}</dt>${paidBeforeAsked(html`<bdi class="num">${fmtIls(b.total)}</bdi>`, b.snapshot.paid_before, ask)}${creditRows(b.snapshot.credit)}</dl>${beforeIssueNotice(this.told, 'water', this.jump, (c) => this.openCorrection(c))}${reasonField(this.told, this.reason, (text) => (this.reason = text), this.reasonAsked)}${err}
        <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy} @click=${(e: MouseEvent) => (e.detail > 1 ? undefined : this.issue(b))}>${ask ? wt('dIssueAnyway') : wt('aIssue')}</sw-button>${ask ? html`<sw-button slot="actions" data-cancel @click=${() => (this.dlg = '')}>${wt('dIssueBack')}</sw-button>` : cancel}
      </elec-dialog>
      <elec-dialog heading=${wt('dIssued')} row ?open=${this.dlg === 'also'} data-dialog="also" @close=${() => (this.dlg = '')}>
        ${this.alsoOf(b)}${err}
        <sw-button slot="actions" data-cancel @click=${() => (this.dlg = '')}>${wt('close')}</sw-button>
      </elec-dialog>
      ${this.jump.dialog({ amount: b.m3, total: b.total })}
      ${this.payments.dialogs(b)}
      ${this.opening.dialog(b)}
      <elec-dialog heading=${wt('dVoidTitle')} ?open=${this.dlg === 'void'} data-dialog="void" @close=${() => (this.dlg = '')}>
        <div>${wt('dVoidBody')}</div>${voidNotice(this.about)}
        <div class="fld"><label for="wvr">${wt('dVoidReason')}</label><textarea id="wvr" data-reason aria-required="true" .value=${this.reason} @input=${(e: Event) => (this.reason = (e.target as HTMLTextAreaElement).value)}></textarea></div>${err}
        <sw-button variant="danger" slot="actions" data-confirm ?disabled=${this.busy || empty} @click=${() => void this.act(() => waterBilling.void(b, this.reason.trim()))}>${wt('aVoid')}</sw-button>${cancel}
      </elec-dialog>
      <elec-dialog heading=${wt('dCorrectTitle')} ?open=${this.dlg === 'correct'} data-dialog="correct" @close=${() => (this.dlg = '')}>
        <div>${wt('dCorrectBody')}</div>${err}
        <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy} @click=${() => void this.act(() => waterBilling.correct(b))}>${wt('dCorrectGo')}</sw-button>${cancel}
      </elec-dialog>
      <elec-dialog heading=${wt('dSentTitle')} ?open=${this.dlg === 'sent'} data-dialog="sent" @close=${() => (this.dlg = '')}>
        <div class="fld"><span class="lbl">${wt('dSentHow')}</span><sw-segmented label=${wt('dSentHow')} value=${this.how} @change=${(e: CustomEvent<SegmentedChange>) => (this.how = e.detail.value as How)}
        .options=${(['email', 'hand', 'other'] as How[]).map((h) => ({ value: h, label: wt(HOW_KEY[h]), attrs: { 'data-how': h } }))}></sw-segmented></div>${err}
        <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy} @click=${() => void this.act(() => waterBilling.markSent(b, this.how))}>${wt('save')}</sw-button>${cancel}
      </elec-dialog>
      <elec-dialog heading=${wt('dDeleteTitle')} ?open=${this.dlg === 'delete'} data-dialog="delete" @close=${() => (this.dlg = '')}>
        <div>${wt('dDeleteBody')}</div>${err}
        <sw-button variant="danger" slot="actions" data-confirm ?disabled=${this.busy} @click=${() => void this.act(async () => { await waterBilling.deleteDraft(b); navigate(this.listPath); })}>${wt('aDelete')}</sw-button>${cancel}
      </elec-dialog>`;
  }

  render() {
    if (!this.access.bills) return html`<sw-state-panel state="forbidden" data-water="bills" data-state="forbidden"></sw-state-panel>`;
    return this.segments[0] ? this.renderBill() : this.renderList();
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'water-bills-page': WaterBillsPage;
  }
}

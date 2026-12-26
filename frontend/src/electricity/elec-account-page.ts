/**
 * CR-023 (mockup "עמוד חשבון"): one account - the consumption status (period progress, forecast, amount so far, the meters of the
 * formula, the customer, the price, the next bill; a meter that does not report), the history (a 12 / 24 period chart with the same
 * period last year, a table with the change, the amount and the bill) and the account's bills. Money, the customer's contact fields
 * and the bills tab only with the bills permission.
 */
import { html, nothing } from 'lit';
import '../components/sw-button';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import { customElement, property, state } from 'lit/decorators.js';
import { elec, elecErrorText, type AccountHistory, type AccountStatus, type BillSummary, type HistoryRow } from '../api/electricity-billing';
import type * as Wire from '../api/generated/wire-consumption';
import { energyAccess, type EnergyAccess } from './access';
import { ElecBase, alertBox, n, skeleton, stateBox, takeFlash, type LoadState } from './elec-ui';
import './bill-gaps';
import type { GapActions } from './bill-gaps';
import './elec-bill-create';
import './elec-chart';
import { billsTable } from './elec-bills-table';
import { billCellChip } from './elec-ui';
import '../components/sw-table';
import type { TableColumn } from '../components/sw-table';
import { NO_VALUE, customerName, f0or, f2, f2or, f4, fmtDate, periodLabel, readingText } from './elec-format';
import { go, href, route } from './elec-routes';
import { longNumber } from './tile-number';
import { INFRA_ELECTRICITY_ACCOUNT_PARTS } from '../shell/nav';
import { TabRowController } from '../shell/tab-row';
import { hasComparison } from './elec-chart-data';
import { LiveTouches, meterLive } from '../meter-control/live';
import { tr } from '../i18n/msg/electricity';
import { vt } from '../i18n/virtual-meters';
import { VirtualData, virtualStore } from '../virtual-meters/store';

type Tab = 'status' | 'history' | 'bills';

@customElement('elec-account-page')
export class ElecAccountPage extends ElecBase {
  /** METER-CONTROL-2780: drawn again when what the meters say now changes. */
  protected readonly live = new LiveTouches(this);
  @property() accountId = '';
  @property() tab: Tab = 'status';
  @state() private st: LoadState = 'loading';
  @state() private err = '';
  @state() private status: AccountStatus | null = null;
  @state() private hist: AccountHistory | null = null;
  @state() private histMonths: 12 | 24 = 12;
  @state() private histSt: LoadState = 'loading';
  @state() private bills: BillSummary[] = [];
  @state() private billsSt: LoadState = 'loading';
  @state() private createOpen = false;
  private readonly tabRow = new TabRowController(this, 'area');
  @state() private flash = '';
  private loaded = '';
  /** VIRTUAL-METER-UI-2810: whoever may make virtual meters can show the sum of this account as one. */
  protected readonly virtualData = new VirtualData(this);
  @state() private showAs = false;
  @state() private made: { id: string; name: string } | null = null;

  willUpdate(ch: Map<string, unknown>) {
    if (ch.has('accountId') && this.accountId && this.loaded !== this.accountId) {
      this.loaded = this.accountId;
      void this.load();
    }
    if ((ch.has('tab') || ch.has('accountId')) && this.accountId) {
      if (this.tab === 'history') void this.loadHistory();
      if (this.tab === 'bills') void this.loadBills();
    }
  }

  private async load() {
    this.st = 'loading';
    try {
      this.flash = takeFlash();
      this.status = await elec().accountStatus(this.accountId);
      this.st = 'ready';
    } catch (e) {
      this.err = elecErrorText(e);
      this.st = 'error';
    }
  }
  private async loadHistory() {
    this.histSt = 'loading';
    try {
      this.hist = await elec().accountHistory(this.accountId, this.histMonths);
      // empty: no ended period with data (rows of "no data" only are not a history)
      this.histSt = this.hist.rows.some((r) => r.kwh !== null) || hasComparison(this.hist.comparison) ? 'ready' : 'empty';
    } catch {
      this.histSt = 'error';
    }
  }
  private async loadBills() {
    this.billsSt = 'loading';
    try {
      this.bills = (await elec().listBills({ account_id: this.accountId })).items;
      this.billsSt = this.bills.length ? 'ready' : 'empty';
    } catch {
      this.billsSt = 'error';
    }
  }

  /** The dialog is a chunk of its own, fetched when it is opened. */
  private openShow() {
    void import('../virtual-meters/dialog');
    this.made = null;
    this.showAs = true;
  }

  private head(perms: EnergyAccess) {
    const s = this.status;
    const a = s?.account;
    return html`<div class="row"><a class="btn ghost sm" href=${href.accounts()} data-back>${tr('→ קבוצות מונים')}</a></div>
      <div class="row">
        <div><b class="h2" data-account-name>${a?.name ?? ''}</b>
          <div class="mut">${a ? html`${perms.bills && a.customer ? html`<a data-content class="lnk" href=${href.customer(a.customer.id)}>${a.customer.name}</a>` : customerName(a)} · ${periodLabel(a.period_months, a.period_anchor_day, a.period_anchor_month)}` : ''}</div></div>
        <span class="sp"></span>
        ${a && virtualStore.canManage && !('m' in ((a.formula.ast ?? { m: '' }) as object)) ? html`<sw-button data-show-virtual @click=${() => this.openShow()}>${vt('showAs')}</sw-button>` : nothing}
        ${perms.bills && a ? html`<sw-button variant="primary" data-create-bill @click=${() => (this.createOpen = true)}>${tr('הפקת חשבון')}</sw-button>` : nothing}
        ${perms.keeps && a ? html`<a class="btn" data-edit-account href=${href.account(a.id, 'edit')}>${tr('עריכה')}</a>` : nothing}
      </div>
      ${this.tabRow.row({ section: 'infra.electricity.account', label: tr('חלקי קבוצת המונים'), at: this.tab,
        items: INFRA_ELECTRICITY_ACCOUNT_PARTS.filter((t) => t.id !== 'bills' || perms.bills).map((t) => ({ ...t, href: href.account(this.accountId, t.id === 'status' ? '' : (t.id as 'history' | 'bills')), attrs: { 'data-tab': t.id } })) })}`;
  }

  render() {
    const perms = energyAccess();
    if (!perms.accounts) return html`<div class="page" data-elec="account" data-state="forbidden">${stateBox('forbidden', 'lock', tr('אין הרשאה לצפות בקבוצת המונים'))}</div>`;
    if (this.tab === 'bills' && !perms.bills) return html`<div class="page" data-elec="account" data-state="forbidden">${stateBox('forbidden', 'lock', tr('אין הרשאה לחשבונות'))}</div>`;
    if (this.st === 'loading') return html`<div class="page" data-elec="account" data-state="loading">${skeleton(5)}</div>`;
    if (this.st === 'error' || !this.status)
      return html`<div class="page" data-elec="account" data-state="error"><div class="row"><a class="btn ghost sm" href=${href.accounts()}>${tr('→ קבוצות מונים')}</a></div>${stateBox('error', 'warning', this.err || tr('לא ניתן לטעון את קבוצת המונים'), { label: tr('נסה שוב'), run: () => void this.load() })}</div>`;
    return html`<div class="page" data-elec="account" data-state="ready" data-tab-now=${this.tab}>
      ${this.head(perms)}
      ${this.flash ? alertBox('warn', this.flash) : nothing}
      ${this.made ? html`<div role="status" data-virtual-made>${alertBox('ok', html`${vt('shown', { name: this.made.name })} <a data-content class="lnk" href=${href.meter(this.made.id, `account:${this.accountId}`)}>${vt('open')}</a>`)}</div>` : nothing}
      ${this.showAs ? html`<vm-dialog .from=${{ name: this.status.account.name, ast: this.status.account.formula.ast, sentence: this.status.account.formula.sentence_he }}
        @saved=${(e: CustomEvent<{ id: string; name: string }>) => { this.made = e.detail; this.showAs = false; }} @close=${() => (this.showAs = false)}></vm-dialog>` : nothing}
      ${this.tab === 'status' ? this.renderStatus(this.status, perms) : this.tab === 'history' ? this.renderHistory(perms) : this.renderBills()}
      <elec-bill-create .account=${this.status.account} ?open=${this.createOpen} @close=${() => (this.createOpen = false)}></elec-bill-create>
    </div>`;
  }

  /** CR-CMP2-TABLES-CONSUMPTION-2450 (owner N10): the meters of the formula as the shared sw-table (bare in its card, a read-only list):
   * the meter (+ a "not reporting" chip in the shared tones), the period's readings, consumption, factor and the billed part (LTR figures
   * at the reading end), the total to bill in the foot row. */
  private meterColumns(s: AccountStatus, hasReadings: boolean): TableColumn<AccountStatus['rows'][number]>[] {
    return [
      { key: 'name', label: tr('מונה'), render: (r) => html`${meterLive()?.name(r.meter_id, r.name, s.account.id) ?? html`<b>${r.name}</b>`}${r.stale ? html` <span class="chip" data-tone="warn">${tr('לא מדווח')}</span>` : nothing}`, foot: () => tr('סה״כ לחיוב') },
      ...(meterLive()?.hasPower(s.rows.map((r) => r.meter_id)) ? [{ key: 'now', label: meterLive()?.powerTitle ?? '', kind: 'num' as const, render: (r: AccountStatus['rows'][number]) => meterLive()?.power(r.meter_id) ?? nothing }] : []),
      ...(hasReadings
        ? ([
            { key: 'start', label: tr('קריאה בתחילת התקופה'), kind: 'num', render: (r) => readingText(r.start) },
            { key: 'end', label: tr('קריאה נוכחית'), kind: 'num', render: (r) => readingText(r.end) },
          ] satisfies TableColumn<AccountStatus['rows'][number]>[])
        : []),
      { key: 'kwh', label: tr('צריכה'), kind: 'num', render: (r) => f2(r.kwh) },
      { key: 'factor', label: tr('חלק'), kind: 'num', render: (r) => String(r.factor) },
      { key: 'part', label: tr('לחיוב (קוט״ש)'), kind: 'num', render: (r) => html`<b>${f2(r.part)}</b>`, foot: () => f2or(s.kwh) },
    ];
  }

  /** CR-CMP2-TABLES-CONSUMPTION-2450: the periods as the shared sw-table (bare in its card, read-only); row hooks `data-history-row` +
   * `data-status`; the bill number is a link, its state a chip in the shared tones. */
  private historyColumns(money: boolean, kwhCell: (r: HistoryRow) => unknown, change: (r: HistoryRow) => string): TableColumn<HistoryRow>[] {
    const cols: TableColumn<HistoryRow>[] = [
      { key: 'label', label: tr('תקופה'), render: (r) => n(r.label) },
      { key: 'kwh', label: tr('קוט״ש'), kind: 'num', render: (r) => html`${kwhCell(r)}` },
      { key: 'change', label: tr('שינוי'), kind: 'num', render: (r) => change(r) },
    ];
    if (money)
      cols.push(
        { key: 'amount', label: tr('סכום'), kind: 'num', render: (r) => (r.amount !== undefined ? f2(r.amount) + '\u00a0₪' : '') },
        { key: 'bill', label: tr('חשבון'), kind: 'status', render: (r) => (r.bill ? html`<a data-content class="lnk num" href=${href.bill(r.bill.id)}>${r.bill.number}</a> ${billCellChip(r.bill.state)}` : html`<span class="mut">-</span>`) },
      );
    return cols;
  }

  // ---------------------------------------------------------------- the days on no bill
  private readonly gapActions: GapActions = {
    draft: async (days) => go(route.bill((await elec().createBill(this.accountId, { kind: 'range', ...days })).id)),
    giveUp: (days, reason) => elec().giveDaysUp(this.accountId, days, reason),
    takeBack: (days) => elec().takeDaysBack(this.accountId, days),
  };
  private gaps(s: AccountStatus, perms: EnergyAccess, settled: boolean) {
    return html`<bill-gaps .gaps=${s.gaps} .givenUp=${s.given_up} .actions=${perms.bills ? this.gapActions : null} ?settles=${perms.settles} ?settled=${settled}
      @changed=${(e: CustomEvent<Wire.EnergyMissingDays>) => (this.status = { ...s, gaps: e.detail.billing_gaps, given_up: e.detail.days_given_up })}></bill-gaps>`;
  }

  // ---------------------------------------------------------------- status
  private renderStatus(s: AccountStatus, perms: EnergyAccess) {
    const hasReadings = s.rows.some((r) => r.start !== null);
    const c = s.customer;
    const rows = s.rows;
    // CR-RESPONSE-MODELS-FOLLOWUP-2450: no period yet (or one the server could not compute) - the numbers are a dash, the day tile says so
    const p = s.period;
    const dayTile = p
      ? html`<div class="tile"><div class="k">${tr('יום')} ${n(p.day)} ${tr('מתוך')} ${n(p.days)}</div><div class="prog" style="margin-block-start:14px" role="progressbar" aria-valuenow=${p.day} aria-valuemin="0" aria-valuemax=${p.days}><i style="inline-size:${Math.round((p.day / p.days) * 100)}%"></i></div></div>`
      : html`<div class="tile" data-no-period><div class="k">${tr('תקופה')}</div><div class="v mut">${tr('אין עדיין תקופה פעילה')}</div></div>`;
    const main = html`${s.error ? alertBox('warn', s.error) : nothing}${s.stale ? alertBox('warn', html`<b>${s.stale.meter}</b> ${tr('לא מדווח')}${s.stale.since ? html` ${tr('מאז')} ${n(s.stale.since)}` : ''}. ${tr('הצריכה תיספר כשהמונה יחזור לדווח.')}`) : nothing}
      ${s.notes.map((t) => alertBox('warn', t.text ?? t.text_he))}
      ${this.gaps(s, perms, false)}
      <div class="tiles" data-elec-tiles>
        <div class="tile"><div class="k">${tr('צריכה בתקופה')}</div><div class="v" data-long=${longNumber(f2or(s.kwh))}>${n(f2or(s.kwh))}<span class="u">${tr('קוט״ש')}</span></div></div>
        ${dayTile}
        <div class="tile"><div class="k">${tr('צפי לסוף התקופה')}</div><div class="v" data-long=${longNumber(f0or(s.forecast_kwh))}>${n(f0or(s.forecast_kwh))}<span class="u">${tr('קוט״ש')}</span></div></div>
        ${s.amount_so_far !== undefined
          ? html`<div class="tile" data-tile="amount"><div class="k">${tr('סכום עד כה')}</div><div class="v" data-money data-long=${longNumber(s.amount_so_far)}>${n(s.amount_so_far)}<span class="u">₪</span></div></div>`
          : html`<div class="tile"><div class="k">${tr('ממוצע ליום')}</div><div class="v" data-long=${longNumber(f2or(s.avg_per_day))}>${n(f2or(s.avg_per_day))}<span class="u">${tr('קוט״ש')}</span></div></div>`}
      </div>
      <div class="card ${this.phone ? '' : 'flush'}"><div class="hd"><b class="h3">${tr('מונים בנוסחה')}</b><span class="sp"></span><span class="mut">${s.account.formula.sentence_he}</span></div>
        ${this.phone
          ? html`<div class="list">${rows.map((r) => html`<div class="li"><div class="grow"><div class="t1">${meterLive()?.name(r.meter_id, r.name, s.account.id) ?? r.name}${r.factor ? html` <span class="mut">(${r.factor})</span>` : nothing}</div><div class="t2">${hasReadings && r.start !== null ? html`${n(f2(r.start))} ${tr('←')} ${n(readingText(r.end))}` : html`${n(f2(r.kwh))} ${tr('קוט״ש')}`}${meterLive()?.hasPower([r.meter_id]) ? html` · ${meterLive()?.power(r.meter_id)}` : nothing}</div></div><b class="num">${f2(r.part)}</b></div>`)}</div>
            <div class="row" style="margin-block-start:10px"><b>${tr('סה״כ לחיוב')}</b><span class="sp"></span><b class="num">${f2or(s.kwh)}</b></div>`
          : html`<sw-table bare static-rows class="t" data-elec-meters .columns=${this.meterColumns(s, hasReadings) as unknown as TableColumn[]} .rows=${rows as unknown as Record<string, unknown>[]}></sw-table>`}
      </div>`;
    const side = html`<div class="card"><div class="hd"><b class="h3">${tr('לקוח')}</b><span class="sp"></span>${perms.bills && c ? html`<a class="btn ghost sm" href=${href.customer(c.id)}>${tr('כרטיס לקוח')}</a>` : nothing}</div>
        <dl class="kv"><dt>${tr('שם')}</dt><dd>${customerName(s.account)}</dd><dt>${tr('מספר לקוח')}</dt><dd>${n(s.account.customer?.customer_number ?? NO_VALUE)}</dd>${perms.bills && c?.phone ? html`<dt>${tr('טלפון')}</dt><dd>${n(c.phone)}</dd>` : nothing}${perms.bills && c?.email ? html`<dt>${tr('דוא״ל')}</dt><dd>${n(c.email)}</dd>` : nothing}</dl></div>
      ${s.price && perms.bills
        ? html`<div class="card" data-card="price"><div class="hd"><b class="h3">${tr('מחיר')}</b></div><dl class="kv"><dt>${tr('תעריף')}</dt><dd>${s.price.tariff}</dd><dt>${tr('לפני מע״מ')}</dt><dd>${n(f4(s.price.ex_vat) + '\u00a0₪')}</dd><dt>${tr('כולל מע״מ')}</dt><dd>${n(f4(s.price.inc_vat) + '\u00a0₪')}</dd><dt>${tr('מע״מ')}</dt><dd>${n(s.price.vat + '%')}</dd></dl></div>`
        : s.account.tariff.kind === 'tou' && perms.bills
          ? html`<div class="card" data-card="price" data-kind="tou"><div class="hd"><b class="h3">${tr('מחיר')}</b></div><dl class="kv"><dt>${tr('תעריף')}</dt><dd>${s.account.tariff.name}</dd><dt>${tr('חישוב')}</dt><dd>${tr('לפי שעות (תעו״ז)')}</dd></dl></div>`
          : nothing}
      <div class="card" data-card="next"><div class="hd"><b class="h3">${tr('החשבון הבא')}</b></div>${s.next ? this.nextBill(s.next, s.account.auto_mode) : html`<div class="mut" data-no-next>${tr('אין עדיין תקופה הבאה')}</div>`}</div>`;
    return html`<div class="cols side-l"><div class="col">${main}${this.gaps(s, perms, true)}</div><div class="col">${side}</div></div>`;
  }
  private nextBill(x: NonNullable<AccountStatus['next']>, auto: AccountStatus['account']['auto_mode']) {
    return html`<dl class="kv"><dt>${tr('תקופה')}</dt><dd>${n(fmtDate(x.from))} - ${n(fmtDate(x.to))}</dd><dt>${tr('מספר צפוי')}</dt><dd>${n(x.number)}</dd>${auto !== 'off' ? html`<dt>${auto === 'issue' ? tr('הנפקה אוטומטית') : tr('טיוטה אוטומטית')}</dt><dd>${n(fmtDate(x.draft_on))}</dd>` : nothing}</dl>`;
  }

  // ---------------------------------------------------------------- history
  private renderHistory(perms: EnergyAccess) {
    if (this.histSt === 'loading') return skeleton(5);
    if (this.histSt === 'error') return stateBox('error', 'warning', tr('לא ניתן לטעון את ההיסטוריה'), { label: tr('נסה שוב'), run: () => void this.loadHistory() });
    const h = this.hist as AccountHistory;
    if (this.histSt === 'empty') return stateBox('empty', 'bolt', tr('אין עדיין נתוני עבר לקבוצת המונים'));
    const money = perms.bills;
    const rows = [...h.rows].reverse();
    // a period with no data says so (never a zero); a partial one carries a chip
    const kwhCell = (r: HistoryRow) => (r.kwh === null ? html`<span class="mut" data-no-data>${tr('אין נתונים')}</span>` : html`${n(f2(r.kwh))}${r.status === 'partial' ? html` <span class="chip c-warn nodot" data-tone="warn" data-nodot data-partial>${tr('חלקי')}</span>` : nothing}`);
    const change = (r: HistoryRow) => (r.change_pct !== null ? (r.change_pct > 0 ? '+' : '') + r.change_pct.toFixed(1) + '%' : '-');
    return html`<div class="card" data-elec-history><div class="hd"><b class="h3">${tr('צריכה לפי תקופה')}</b><span class="sp"></span>
        <sw-segmented label=${tr('טווח')} value=${String(this.histMonths)} @change=${(e: CustomEvent<SegmentedChange>) => this.setMonths(Number(e.detail.value) as 12 | 24)}
        .options=${[{ value: '12', label: tr('12 תקופות'), attrs: { 'data-months': '12' } }, { value: '24', label: tr('24 תקופות'), attrs: { 'data-months': '24' } }]}></sw-segmented></div>
      <elec-chart .series=${h.comparison} table="details" .height=${this.phone ? 200 : 220}></elec-chart></div>
      <div class="card ${this.phone ? '' : 'flush'}">${this.phone
        ? html`<div class="list">${rows.map((r) => html`<div class="li" data-history-row data-status=${r.status}><div class="grow"><div class="t1">${n(r.label)}</div><div class="t2">${kwhCell(r)}${r.kwh !== null ? html` ${tr('קוט״ש')}` : ''}${r.change_pct !== null ? html` · ${n(change(r))}` : nothing}</div></div>${money && r.amount !== undefined ? html`<b class="num">${f2(r.amount)}\u00a0₪</b>` : nothing}</div>`)}</div>`
        : html`<sw-table bare static-rows class="t" data-elec-history-table .columns=${this.historyColumns(money, kwhCell, change) as unknown as TableColumn[]} .rows=${rows as unknown as Record<string, unknown>[]}
            .rowAttrs=${(r: Record<string, unknown>) => ({ 'data-history-row': true, 'data-status': String(r.status) })}></sw-table>`}</div>`;
  }
  private setMonths(m: 12 | 24) {
    this.histMonths = m;
    void this.loadHistory();
  }

  // ---------------------------------------------------------------- bills
  private renderBills() {
    if (this.billsSt === 'loading') return skeleton(4);
    if (this.billsSt === 'error') return stateBox('error', 'warning', tr('לא ניתן לטעון את החשבונות'), { label: tr('נסה שוב'), run: () => void this.loadBills() });
    if (this.billsSt === 'empty') return stateBox('empty', 'bolt', tr('אין חשבונות לקבוצת המונים הזו'), { label: tr('הפקת חשבון'), primary: true, run: () => (this.createOpen = true) });
    return billsTable(this.bills, { phone: this.phone, compact: true });
  }
}
declare global {
  interface HTMLElementTagNameMap {
    'elec-account-page': ElecAccountPage;
  }
}

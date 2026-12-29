import { LitElement, html, nothing, type TemplateResult } from 'lit';
import '../../components/sw-button';
import '../../components/sw-segmented';
import type { SegmentedChange } from '../../components/sw-segmented';
import { customElement, property, state } from 'lit/decorators.js';
import '../../components/sw-icon';
import '../../components/sw-sheet';
import '../../components/sw-state-panel';
import '../../electricity/bill-gaps';
import type { GapActions } from '../../electricity/bill-gaps';
import '../../electricity/elec-ui'; // elec-dialog (the electricity confirmation dialog)
import type * as Wire from '../../api/generated/wire-consumption';
import { describeError } from '../../api/client';
import { accountChoices } from '../../api/customers';
import { water, type Meter } from '../../api/water';
import { waterBilling, type Account, type AccountStatus, type AutoMode, type BillSummary, type Customer, type HistoryPeriod, type Tariff } from '../../api/water-billing';
import { navigate } from '../../router';
import { onWaterAccess, waterAccess, waterToday, waterZone, type WaterAccess } from '../../water/access';
import { zonedInput } from '../../water/zone-time';
import { waterCss } from '../../water/styles';
import { AUTO_LABEL, BILL_STATE, accountChip, astOf, fmtIls, fmtM3, periodChange, periodLabel, sumOrNull, termsOf, type Term } from '../../water/billing-format';
import { longNumber } from '../../electricity/tile-number';
import { fmtDate } from '../../electricity/format';
import { LOADING, loadFailed, loadView, readLoad, type Load } from '../../components/load-state';
import { waitsText } from '../../electricity/before-issue';
import { wt } from '../../water/i18n';
import { INFRA_WATER_ACCOUNT_PARTS } from '../../shell/nav';
import { TabRowController } from '../../shell/tab-row';
import { SkinController } from '../../design/skin';
import { bubbleChrome } from '../../styles/bubble-chrome';
import { dateInputLang } from '../../api/day-format';
import { toneOf } from '../../electricity/table-tones';
import '../../components/sw-table';
import type { TableColumn } from '../../components/sw-table';

const BASE = '/infra/water/accounts';
/** CR-CMP2-TABLES-CONSUMPTION-2450: a chip carries the module class (cards, phone rows) and the shared `data-tone` (a `sw-table` cell). */
const chip = (c: { label: string; cls: string }) => html`<span class="chip ${c.cls}" data-tone=${toneOf(c.cls)}>${c.label}</span>`;
export const billChipW = (b: Pick<BillSummary, 'state'>) => html`<span class="chip ${BILL_STATE[b.state].cls}" data-tone=${toneOf(BILL_STATE[b.state].cls)} data-bill-state=${b.state}>${BILL_STATE[b.state].label}</span>`;
const range = (p: { from: string; to: string } | null) => (p ? `${fmtDate(p.from)} - ${fmtDate(p.to)}` : '-');
/** UTIL-FOLLOWUPS-2580 (review CU2-28 d): the running amount is an estimate until the bill (today's price and VAT, not the bill's lines) */
const estMark = (on: boolean | undefined) => (on === false ? nothing : html` <span class="chip nodot est" data-nodot data-estimate title=${wt('estimateTitle')}>${wt('estimate')}</span>`);
/** CR-CMP2-TABLES-CONSUMPTION-2450 (owner N10): the accounts list as the shared sw-table - the name is the row's link (its tab stop:
 * `no-focus-rows`; a click anywhere on the row opens it too), the formula cut with an ellipsis (steps out below 1024 px), figures as LTR
 * isolates at the reading end, the last bill and the state as chips in the shared tones. Row hook `data-account-row`. */
function accountColumns(money: boolean, st: Record<string, AccountStatus | null>, last: (r: Account) => TemplateResult): TableColumn<Account>[] {
  const cols: TableColumn<Account>[] = [
    { key: 'name', label: wt('colAccount'), render: (r) => html`<a class="t1" href=${`#${BASE}/${r.id}`} @click=${(e: Event) => e.stopPropagation()}>${r.name}</a>` },
    { key: 'customer', label: wt('colCustomer'), render: (r) => r.customer?.name ?? '-' },
    { key: 'formula', label: wt('colFormula'), kind: ['muted', 'truncate'], hideBelow: 'tablet', render: (r) => r.formula.sentence_he, cellTitle: (r) => r.formula.sentence_he },
    { key: 'period', label: wt('colPeriod'), render: (r) => periodLabel(r.period_months, r.period_anchor_day) },
    { key: 'm3', label: wt('colPeriodUsage'), kind: 'num', render: (r) => (st[r.id] === null ? html`<span class="mut" data-not-loaded>${wt('notLoaded')}</span>` : fmtM3(st[r.id]?.m3_so_far ?? null)) },
  ];
  if (money)
    cols.push(
      { key: 'amount', label: wt('colAmount'), kind: 'num', render: (r) => (st[r.id]?.amount_so_far !== undefined ? html`${fmtIls(st[r.id]?.amount_so_far)}${estMark(st[r.id]?.amount_estimate)}` : '') },
      { key: 'last', label: wt('colLastBill'), kind: 'status', render: (r) => last(r) },
    );
  cols.push({ key: 'state', label: wt('colState'), kind: 'status', render: (r) => chip(accountChip(r)) });
  return cols;
}

/** CR-CMP2-TABLES-CONSUMPTION-2450: the meters of one account (read-only; a negative coefficient reads "−"; a silent meter carries a warn
 * chip). Row hook `data-acc-meter`. */
const accMeterColumns = (): TableColumn<AccountStatus['meters'][number]>[] => [
  { key: 'name', label: wt('colMeter'), render: (m) => html`<b>${Number(m.coefficient) < 0 ? '− ' : ''}${m.name}</b>${m.reporting ? nothing : html` <span class="chip" data-tone="warn">${wt('stNotReporting')}</span>`}` },
  { key: 'start', label: wt('colStartReading'), kind: 'num', render: (m) => fmtM3(m.start_m3) },
  { key: 'current', label: wt('colCurrentReading'), kind: 'num', render: (m) => fmtM3(m.current_m3) },
  { key: 'usage', label: wt('colUsage'), kind: 'num', render: (m) => fmtM3(m.consumption_m3) },
  { key: 'contribution', label: wt('colContribution'), kind: 'num', render: (m) => fmtM3(m.contribution_m3) },
];

const skeletonCard = (n = 6) => html`<div class="card" aria-busy="true">${Array.from({ length: n }, () => html`<div class="row skrow"><div class="skl" style="inline-size:30%"></div><span class="sp"></span><div class="skl" style="inline-size:14%"></div><div class="skl" style="inline-size:10%"></div></div>`)}</div>`;

interface Form {
  name: string;
  customer_id: string;
  terms: Term[];
  /** an existing formula the editor cannot show as signed terms (a share): kept unless the terms are edited */
  keepAst: unknown | null;
  tariff_id: string;
  period_months: 1 | 2;
  period_anchor_day: number;
  first_period_start: string;
  auto_mode: AutoMode;
  status: 'active' | 'paused';
}
const today = () => waterToday(); // FIX-FE3-2571 (FE3-12): the installation's date (toISOString() gave the UTC one)
const firstOfMonth = () => `${today().slice(0, 8)}01`;
const blank = (): Form => ({ name: '', customer_id: '', terms: [{ sign: 1, meter_id: '' }], keepAst: null, tariff_id: '', period_months: 1, period_anchor_day: 1, first_period_start: firstOfMonth(), auto_mode: 'draft', status: 'active' });

/**
 * תשתיות › מים › חשבונות (CR-WATER78 section 16): the electricity accounts (elec-account-list.ts / elec-account-page.ts) with water content -
 * the list (search, tiles, table, phone rows), one account with the tabs מצב / היסטוריה / חיובים, and the account form (a customer, a signed
 * meter formula with "+ / − מונה" and the losses preset, a tariff, a period, the automatic bill mode). Money only with water.bills (the
 * server omits the keys); creating and editing need water.manage.
 */
@customElement('water-accounts-page')
export class WaterAccountsPage extends LitElement {
  readonly bubbleSkin = new SkinController(this);
  private readonly tabRow = new TabRowController(this, 'area');
  @property({ attribute: false }) segments: string[] = [];
  @property({ attribute: false }) params: URLSearchParams = new URLSearchParams();
  @state() private access: WaterAccess = waterAccess();
  @state() private st: 'loading' | 'ready' | 'error' = 'loading';
  @state() private rows: Account[] = [];
  @state() private drafts: number | null = null;
  @state() private statuses: Record<string, AccountStatus | null> = {};
  @state() private q = '';
  // one account
  @state() private acc: Account | null = null;
  /** FIX-FE3-2571 (FE3-05): the account whose stored values the edit form now shows, with the revision they were read at; null while
   * they load (or when the read failed) - Save is off then, so another account's values are never written onto this one */
  @state() private formOf: { id: string; revision: number; was: Pick<Form, 'auto_mode' | 'status'> } | null = null;
  private formSeq = 0;
  @state() private accSt: 'loading' | 'ready' | 'error' = 'loading';
  @state() private status: AccountStatus | null = null;
  @state() private history: Load<HistoryPeriod[]> | null = null;
  @state() private bills: Load<BillSummary[]> | null = null;
  @state() private error = '';
  @state() private busy = false;
  // the form
  @state() private form: Form = blank();
  @state() private errs: Record<string, string> = {};
  @state() private customers: Customer[] = [];
  @state() private tariffs: Pick<Tariff, 'id' | 'name'>[] = [];
  @state() private meters: (Pick<Meter, 'id' | 'display_name' | 'measured_from'> & { kind?: Meter['kind'] })[] = [];
  /** METER-OPENING-READING-2830: a person chose where the first period of the new group starts */
  private startPicked = false;
  @state() private confirmDel = false;
  private shown = '';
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
    if (ch.has('form') || ch.has('meters')) this.followMeters();
    if (!ch.has('segments')) return;
    const [a, b] = this.segments;
    const key = `${a ?? ''}/${b ?? ''}`;
    if (key === this.shown) return;
    const prevId = this.shown.split('/')[0];
    this.shown = key;
    this.error = '';
    this.errs = {};
    this.confirmDel = false;
    if (!a) void this.loadList();
    else if (a === 'new') void this.openForm(null);
    else {
      if (a !== prevId || !this.acc) void this.loadAccount(a);
      if (b === 'edit') void this.openForm(a);
      if (b === 'history' && (!this.history || this.history.at === 'failed')) void this.loadHistory(a);
      if (b === 'bills' && (!this.bills || this.bills.at === 'failed') && this.access.bills) void this.loadBills(a);
    }
  }

  private async loadList() {
    this.st = 'loading';
    try {
      const r = await waterBilling.listAccounts();
      this.rows = r.items;
      this.drafts = r.summary.drafts;
      this.st = 'ready';
      const out: Record<string, AccountStatus | null> = {};
      await Promise.all(r.items.slice(0, 60).map(async (x) => (out[x.id] = await waterBilling.accountStatus(x.id).catch(() => null))));
      this.statuses = out;
    } catch {
      this.st = 'error';
    }
  }

  private async loadAccount(id: string) {
    this.accSt = 'loading';
    this.history = null;
    this.bills = null;
    try {
      const [a, s] = await Promise.all([waterBilling.account(id), waterBilling.accountStatus(id).catch(() => null)]);
      this.acc = a;
      this.status = s;
      this.accSt = 'ready';
      const tab = this.segments[1];
      if (tab === 'history') void this.loadHistory(id);
      if (tab === 'bills' && this.access.bills) void this.loadBills(id);
    } catch (e) {
      this.error = describeError(e);
      this.accSt = 'error';
    }
  }

  private async loadHistory(id: string) {
    const got = await readLoad(async () => (await waterBilling.accountHistory(id)).periods);
    if (this.segments[0] === id) this.history = got; // another account was opened meanwhile
  }

  private async loadBills(id: string) {
    const got = await readLoad(async () => (await waterBilling.accountBills(id)).items);
    if (this.segments[0] === id) this.bills = got;
  }

  // ---------------------------------------------------------------- the form
  private async openForm(id: string | null) {
    const seq = ++this.formSeq;
    this.errs = {};
    this.error = '';
    this.form = blank(); // FIX-FE3-2571 (FE3-05): an edit starts blank too, never with the previously edited account's values
    this.formOf = null;
    this.startPicked = !!id; // only a new group starts where its meters do
    const { prices, view } = this.access;
    const names = prices && view ? { tariffs: [], meters: [] } : await accountChoices('water').catch(() => ({ tariffs: [], meters: [] })); // CUSTOMER-ROLE-2800
    if (seq !== this.formSeq) return;
    const [c, t, m] = await Promise.all([
      waterBilling.listCustomers().catch(() => [] as Customer[]),
      prices ? waterBilling.listTariffs().then((r) => r.items).catch(() => []) : names.tariffs,
      view ? water.listMeters().then((r) => r.filter((x) => x.status !== 'retired')).catch(() => []) : names.meters.map((x) => ({ id: x.id, display_name: x.name, measured_from: x.measured_from })),
    ]);
    this.customers = c;
    this.tariffs = t;
    this.meters = m;
    if (seq !== this.formSeq) return; // another form was opened meanwhile
    if (id) {
      const a = this.acc?.id === id ? this.acc : await waterBilling.account(id).catch(() => null);
      if (seq !== this.formSeq) return;
      if (a) {
        const terms = termsOf(a.formula.ast);
        this.form = {
          name: a.name, customer_id: a.customer?.id ?? '', terms: terms ?? [], keepAst: terms ? null : a.formula.ast, tariff_id: a.tariff.id, period_months: a.period_months,
          period_anchor_day: a.period_anchor_day, first_period_start: a.first_period_start, auto_mode: a.auto_mode, status: a.status,
        };
        this.formOf = { id, revision: a.revision, was: { auto_mode: a.auto_mode, status: a.status } };
      } else this.error = wt('accFormLoadError');
    } else if (!this.form.tariff_id && t.length === 1) this.form = { ...this.form, tariff_id: t[0].id };
  }

  /** CUSTOMER-ROLE-2800: an account that was stopped goes on with drafts, unless whoever holds the administration of the accounts lets it issue. */
  private wakes(status: Form['status']): boolean {
    return !this.access.manage && this.formOf?.was.status === 'paused' && status === 'active';
  }

  private setStatus(status: Form['status']) {
    this.form = { ...this.form, status, auto_mode: this.wakes(status) && this.form.auto_mode === 'issue' ? 'draft' : this.form.auto_mode };
  }

  private setF<K extends keyof Form>(k: K, v: Form[K]) {
    this.form = { ...this.form, [k]: v };
    if (this.errs[k]) this.errs = { ...this.errs, [k]: '' };
  }

  /** The meters of the form with the day (of the installation) each of them is measured from. */
  private measured(): { name: string; day: string }[] {
    return this.meters.filter((m) => m.measured_from && this.form.terms.some((t) => t.meter_id === m.id))
      .map((m) => ({ name: m.display_name, day: zonedInput(new Date(m.measured_from as string), waterZone()).slice(0, 10) }));
  }

  /** METER-OPENING-READING-2830: a new group does not look as if it covered days on which one of its meters was not measured yet. */
  private followMeters() {
    if (this.startPicked) return;
    const start = [firstOfMonth(), ...this.measured().map((m) => m.day)].sort().at(-1) as string;
    if (start !== this.form.first_period_start) this.form = { ...this.form, first_period_start: start };
  }

  private setTerm(i: number, t: Partial<Term>) {
    const terms = this.form.terms.map((x, j) => (j === i ? { ...x, ...t } : x));
    this.form = { ...this.form, terms, keepAst: null };
    this.errs = { ...this.errs, formula: '' };
  }

  private async lossPreset() {
    const main = this.form.terms.find((t) => t.sign > 0 && t.meter_id)?.meter_id ?? this.meters.find((m) => m.kind === 'main')?.id ?? this.meters[0]?.id;
    if (!main) return;
    try {
      const r = await waterBilling.preset('main_minus_subs', this.meters.map((m) => m.id), main);
      const terms = termsOf(r.ast);
      if (terms) this.form = { ...this.form, terms, keepAst: null, name: this.form.name || wt('accLossPreset') };
    } catch (e) {
      this.error = describeError(e);
    }
  }

  private validate(): boolean {
    const f = this.form;
    const e: Record<string, string> = {};
    if (!f.name.trim()) e.name = wt('errName');
    if (!f.customer_id) e.customer_id = wt('errCustomer');
    if (!f.keepAst && !astOf(f.terms)) e.formula = wt('errFormula');
    if (!f.tariff_id) e.tariff_id = wt('errTariff');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.first_period_start)) e.first_period_start = wt('errDate');
    this.errs = e;
    return !Object.keys(e).length;
  }

  private async save(id: string | null) {
    // FIX-FE3-2571 (FE3-05): an edit saves only the values read from THIS account, at their revision; an id never falls into "create"
    const of = this.formOf;
    if (id && of?.id !== id) return;
    if (this.busy || !this.validate()) return;
    const f = this.form;
    const body: Record<string, unknown> = {
      name: f.name.trim(), customer_id: f.customer_id, tariff_id: f.tariff_id, period_months: f.period_months, period_anchor_day: f.period_anchor_day,
      first_period_start: f.first_period_start, auto_mode: f.auto_mode, ...(f.keepAst ? {} : { formula: { ast: astOf(f.terms) } }),
    };
    this.busy = true;
    this.error = '';
    try {
      if (id && of) {
        const a = await waterBilling.updateAccount(id, { ...body, status: f.status, base_revision: of.revision });
        this.acc = a;
        navigate(`${BASE}/${a.id}`);
        void this.loadAccount(a.id);
      } else {
        const a = await waterBilling.createAccount(body);
        navigate(`${BASE}/${a.id}`);
      }
    } catch (e) {
      this.error = describeError(e);
    } finally {
      this.busy = false;
    }
  }

  private async removeRecord() {
    if (!this.acc || this.busy) return;
    this.busy = true;
    try {
      await waterBilling.deleteAccount(this.acc.id, this.acc.revision);
      this.acc = null;
      navigate(BASE);
    } catch (e) {
      this.error = describeError(e);
      this.confirmDel = false;
    } finally {
      this.busy = false;
    }
  }

  private fld(k: string, label: string, control: TemplateResult, wide = false) {
    return html`<div class="fld ${wide ? 'wide' : ''}"><label for="wa-${k}">${label}</label>${control}${this.errs[k] ? html`<div class="msg" role="alert" data-field-error=${k}>${this.errs[k]}</div>` : nothing}</div>`;
  }

  private renderForm(id: string | null) {
    const f = this.form;
    // FIX-FE3-2571 (FE3-05): an edit shows its fields only once this account's values are in
    if (id && this.formOf?.id !== id) {
      return html`<sw-sheet open wide solid .heading=${wt('accFormEdit')} data-account-form data-form-loading @close=${() => navigate(`${BASE}/${id}`)}>
        <div class="col">${this.error ? html`<div class="alert err" role="alert" data-form-error>${this.error}</div>` : skeletonCard(5)}
          <div class="formacts"><div class="row"><sw-button variant="primary" data-save disabled>${wt('save')}</sw-button><sw-button @click=${() => navigate(`${BASE}/${id}`)}>${wt('cancel')}</sw-button></div></div></div></sw-sheet>`;
    }
    const meterOpts = (sel: string) => html`<option value="" .selected=${!sel}>${wt('accPickMeter')}</option>${this.meters.map((m) => html`<option value=${m.id} .selected=${m.id === sel}>${m.display_name}</option>`)}`;
    return html`<sw-sheet open wide solid .heading=${id ? wt('accFormEdit') : wt('accFormNew')} data-account-form @close=${() => navigate(id ? `${BASE}/${id}` : BASE)}>
      <div class="col">
        <div class="formgrid">
          ${this.fld('name', wt('accName'), html`<input id="wa-name" name="name" class=${this.errs.name ? 'err' : ''} .value=${f.name} @input=${(e: Event) => this.setF('name', (e.target as HTMLInputElement).value)} />`, true)}
          ${this.fld('customer_id', wt('accCustomer'), html`<select id="wa-customer_id" name="customer_id" @change=${(e: Event) => this.setF('customer_id', (e.target as HTMLSelectElement).value)}><option value="" .selected=${!f.customer_id}>${wt('accPickCustomer')}</option>${this.customers.map((c) => html`<option value=${c.id} .selected=${c.id === f.customer_id}>${c.name} · ${c.customer_number}</option>`)}</select>`)}
          ${this.fld('tariff_id', wt('accTariff'), html`<select id="wa-tariff_id" name="tariff_id" @change=${(e: Event) => this.setF('tariff_id', (e.target as HTMLSelectElement).value)}><option value="" .selected=${!f.tariff_id}>-</option>${this.tariffs.map((t) => html`<option value=${t.id} .selected=${t.id === f.tariff_id}>${t.name}</option>`)}</select>`)}
        </div>
        <div class="fld"><span class="lbl">${wt('accFormula')}</span>
          ${f.keepAst && this.acc ? html`<div class="mut" data-formula-kept>${this.acc.formula.sentence_he}</div>` : nothing}
          <div class="list" data-formula-terms>${f.terms.map((t, i) => html`<div class="row" style="flex-wrap:nowrap" data-term=${i}>
            <sw-segmented label=${wt('accFormula')} value=${t.sign > 0 ? '+' : '-'} @change=${(e: CustomEvent<SegmentedChange>) => this.setTerm(i, { sign: e.detail.value === '+' ? 1 : -1 })}
            .options=${[{ value: '+', label: '+', attrs: { 'data-sign': '+' } }, { value: '-', label: '−', attrs: { 'data-sign': '-' } }]}></sw-segmented>
            <select aria-label=${wt('accPickMeter')} style="flex:1" @change=${(e: Event) => this.setTerm(i, { meter_id: (e.target as HTMLSelectElement).value })}>${meterOpts(t.meter_id)}</select>
            <sw-button variant="ghost" size="sm" iconOnly icon="close" label=${wt('remove')} @click=${() => (this.form = { ...this.form, terms: f.terms.filter((_, j) => j !== i), keepAst: null })}></sw-button></div>`)}</div>
          <div class="row">
            <sw-button size="sm" data-add-plus @click=${() => (this.form = { ...f, terms: [...f.terms, { sign: 1, meter_id: '' }], keepAst: null })}>${wt('accAddPlus')}</sw-button>
            <sw-button size="sm" data-add-minus @click=${() => (this.form = { ...f, terms: [...f.terms, { sign: -1, meter_id: '' }], keepAst: null })}>${wt('accAddMinus')}</sw-button>
            <span class="sp"></span>
            <sw-button size="sm" data-loss-preset ?disabled=${!this.meters.length} @click=${() => void this.lossPreset()}>${wt('accLossPreset')}</sw-button></div>
          ${this.errs.formula ? html`<div class="msg" role="alert" data-field-error="formula">${this.errs.formula}</div>` : nothing}</div>
        <div class="formgrid">
          <div class="fld"><span class="lbl">${wt('accPeriod')}</span><sw-segmented label=${wt('accPeriod')} value=${String(f.period_months)} @change=${(e: CustomEvent<SegmentedChange>) => this.setF('period_months', Number(e.detail.value) as 1 | 2)}
            .options=${[{ value: '1', label: wt('accMonthly') }, { value: '2', label: wt('accBimonthly') }]}></sw-segmented></div>
          ${this.fld('period_anchor_day', wt('accAnchorDay'), html`<input id="wa-period_anchor_day" type="number" min="1" max="31" class="ltr" .value=${String(f.period_anchor_day)} @input=${(e: Event) => this.setF('period_anchor_day', Math.min(31, Math.max(1, Number((e.target as HTMLInputElement).value) || 1)))} />`)}
          ${this.fld('first_period_start', wt('accFirstStart'), html`<input id="wa-first_period_start" type="date" lang=${dateInputLang()} class="ltr ${this.errs.first_period_start ? 'err' : ''}" .value=${f.first_period_start} @change=${(e: Event) => { this.startPicked = true; this.setF('first_period_start', (e.target as HTMLInputElement).value); }} />`)}
          ${this.fld('auto_mode', wt('accAuto'), html`<select id="wa-auto_mode" @change=${(e: Event) => this.setF('auto_mode', (e.target as HTMLSelectElement).value as AutoMode)}>${(['off', 'draft', 'issue'] as AutoMode[]).filter((m) => m !== 'issue' || this.access.manage || (this.formOf?.was.auto_mode === 'issue' && !this.wakes(f.status))).map((m) => html`<option value=${m} .selected=${m === f.auto_mode}>${AUTO_LABEL[m]}</option>`)}</select>`)}
          ${id ? html`<div class="fld"><span class="lbl">${wt('accStatus')}</span><sw-segmented label=${wt('accStatus')} value=${f.status} @change=${(e: CustomEvent<SegmentedChange>) => this.setStatus(e.detail.value as 'active' | 'paused')}
            .options=${[{ value: 'active', label: wt('accActive') }, { value: 'paused', label: wt('accPaused') }]}></sw-segmented></div>` : nothing}
        </div>
        ${id ? nothing : this.measured().filter((m) => m.day > firstOfMonth()).map((m) => html`<div class="mut" data-measured-from>${wt(m.day > f.first_period_start ? 'accStartEarly' : 'accStartMeter', { name: m.name, day: fmtDate(m.day) })}</div>`)}
        <div class="formacts">${this.error ? html`<div class="alert err" role="alert">${this.error}</div>` : nothing}<div class="row"><sw-button variant="primary" data-save ?disabled=${this.busy} @click=${() => void this.save(id)}>${wt('save')}</sw-button>
          <sw-button @click=${() => navigate(id ? `${BASE}/${id}` : BASE)}>${wt('cancel')}</sw-button><span class="sp"></span>
          ${id && this.access.manage ? html`<sw-button variant="danger" data-delete @click=${() => (this.confirmDel = true)}>${wt('accDelete')}</sw-button>` : nothing}</div></div>
      </div>
      <elec-dialog heading=${wt('accDelete')} ?open=${this.confirmDel} data-dialog="delete-account" @close=${() => (this.confirmDel = false)}>
        <div>${wt('accDeleteBody')}</div>
        <sw-button variant="danger" slot="actions" data-confirm ?disabled=${this.busy} @click=${() => void this.removeRecord()}>${wt('accDelete')}</sw-button>
        <sw-button slot="actions" @click=${() => (this.confirmDel = false)}>${wt('cancel')}</sw-button>
      </elec-dialog>
    </sw-sheet>`;
  }

  // ---------------------------------------------------------------- the list
  private renderList() {
    const money = this.access.bills;
    const q = this.q.trim();
    const rows = this.rows.filter((r) => !q || r.name.includes(q) || (r.customer?.name ?? '').includes(q));
    const head = html`<div class="row head">
      <label class="inp"><sw-icon name="search" size="16"></sw-icon><input type="search" data-acc-search placeholder=${wt('accSearch')} aria-label=${wt('accSearch')} .value=${this.q} @input=${(e: Event) => (this.q = (e.target as HTMLInputElement).value)} /></label>
      <span class="sp"></span>
      ${this.access.keeps ? html`<sw-button variant="primary" icon="plus" data-new-account @click=${() => navigate(`${BASE}/new`)}>${wt('newAccount')}</sw-button>` : nothing}
    </div>`;
    if (this.st === 'loading') return html`<div class="page" data-water="accounts" data-state="loading">${head}${skeletonCard()}</div>`;
    if (this.st === 'error') return html`<div class="page" data-water="accounts" data-state="error"><sw-state-panel state="error" heading=${wt('loadAccountsError')} actionLabel=${wt('retry')} @action=${() => void this.loadList()}></sw-state-panel></div>`;
    if (!this.rows.length) {
      return html`<div class="page" data-water="accounts" data-state="empty"><sw-state-panel icon="drop" state="empty" heading=${wt('emptyAccounts')}>${this.access.keeps ? html`<sw-button variant="primary" data-new-account @click=${() => navigate(`${BASE}/new`)}>${wt('newAccount')}</sw-button>` : nothing}</sw-state-panel></div>`;
    }
    const st = this.statuses;
    // CR-RESPONSE-MODELS-FOLLOWUP-2450: no account with a value (no period yet, the status read failed) -> a dash, not 0
    const m3sum = sumOrNull(this.rows.map((r) => st[r.id]?.m3_so_far));
    const amt = sumOrNull(this.rows.map((r) => st[r.id]?.amount_so_far));
    // FIX-UTIL3-2571 (review CU3-36): the sums read the first 60 accounts and skip a failed read - say so instead of a silently low total
    const known = this.rows.filter((r) => st[r.id] != null).length;
    const partial = known < this.rows.length ? html`<div class="mut" data-tiles-partial>${wt('tilesPartial', { n: known, m: this.rows.length })}</div>` : nothing;
    const tiles = html`<div class="tiles" data-tiles>
      <div class="tile"><div class="k">${wt('tActiveAccounts')}</div><div class="v"><span class="num">${this.rows.filter((r) => r.status === 'active').length}</span></div></div>
      <div class="tile"><div class="k">${wt('tPeriodUsage')}</div><div class="v" data-long=${longNumber(fmtM3(m3sum))}><span class="num">${fmtM3(m3sum)}</span><span class="u">${wt('m3')}</span></div>${partial}</div>
      ${money ? html`<div class="tile" data-tile="amount"><div class="k">${wt('tAmountSoFar')}${amt === null ? nothing : estMark(this.rows.some((r) => st[r.id]?.amount_estimate !== false))}</div><div class="v" data-money data-long=${longNumber(fmtIls(amt).replace('\u00a0₪', ''))}><span class="num">${amt === null ? '-' : fmtIls(amt).replace('\u00a0₪', '')}</span><span class="u">₪</span></div>${partial}</div>
        <div class="tile"><div class="k">${wt('tDrafts')}</div><div class="v"><span class="num">${this.drafts ?? 0}</span></div></div>` : nothing}
    </div>`;
    const last = (r: Account) => (r.last_bill ? html`${r.last_bill.number ? html`<span class="num">${r.last_bill.number}</span> ` : nothing}${billChipW(r.last_bill)}` : html`<span class="mut">-</span>`);
    const body = !rows.length
      ? html`<sw-state-panel icon="search" state="empty" compact heading=${wt('noAccounts')}></sw-state-panel>`
      : html`<sw-table class="t card flush desk-only" data-acc-table no-focus-rows .columns=${accountColumns(money, st, last) as unknown as TableColumn[]} .rows=${rows as unknown as Record<string, unknown>[]}
          .rowAttrs=${(r: Record<string, unknown>) => ({ 'data-account-row': String(r.id) })} @row-select=${(e: CustomEvent<{ id: string }>) => navigate(`${BASE}/${e.detail.id}`)}></sw-table>
        <div class="list phone-only" style="flex-direction:column" data-acc-rows>${rows.map((r) => html`<a class="li" href=${`#${BASE}/${r.id}`} data-account-row=${r.id}>
          <div class="grow"><div class="t1">${r.name}</div><div class="t2">${r.customer?.name ?? ''} · ${st[r.id] === null ? wt('notLoaded') : html`<span class="num">${fmtM3(st[r.id]?.m3_so_far ?? null)}</span> ${wt('m3')}`}${money && st[r.id]?.amount_so_far ? html` · <span class="num">${fmtIls(st[r.id]?.amount_so_far)}</span>${estMark(st[r.id]?.amount_estimate)}` : nothing}</div></div>${chip(accountChip(r))}</a>`)}</div>`;
    const lost = this.rows.filter((r) => st[r.id] === null).length;
    return html`<div class="page" data-water="accounts" data-state="ready">${head}${lost ? loadFailed({ retry: () => this.loadList(), heading: lost === 1 ? wt('statusLost1') : wt('statusLost', { n: lost }) }) : nothing}${tiles}${body}</div>`;
  }

  // ---------------------------------------------------------------- one account
  private readonly gapActions: GapActions = {
    draft: async (days) => navigate(`/infra/water/bills/${(await waterBilling.createBill(this.acc!.id, days)).id}`),
    giveUp: (days, reason) => waterBilling.giveDaysUp(this.acc!.id, days, reason),
    takeBack: (days) => waterBilling.takeDaysBack(this.acc!.id, days),
  };
  private renderStatus(a: Account) {
    const s = this.status;
    const money = this.access.bills;
    const tiles = html`<div class="tiles" data-tiles>
      <div class="tile"><div class="k">${wt('tPeriodUsage')}</div><div class="v" data-long=${longNumber(fmtM3(s?.m3_so_far ?? null))}><span class="num">${fmtM3(s?.m3_so_far ?? null)}</span><span class="u">${wt('m3')}</span></div></div>
      <div class="tile"><div class="k">${wt('colPeriod')}</div><div class="v"><span class="num" style="font-size:var(--sw-fs-md)">${s?.day_of_period && s.days ? wt('accDayOf', { d: s.day_of_period, n: s.days }) : '-'}</span></div></div>
      <div class="tile"><div class="k">${wt('tForecast')}</div><div class="v" data-long=${longNumber(fmtM3(s?.m3_forecast ?? null))}><span class="num">${fmtM3(s?.m3_forecast ?? null)}</span><span class="u">${wt('m3')}</span></div></div>
      ${money ? html`<div class="tile" data-tile="amount"><div class="k">${wt('tAmountSoFar')}${s?.amount_so_far ? estMark(s.amount_estimate) : nothing}</div><div class="v" data-money data-long=${longNumber(fmtIls(s?.amount_so_far).replace('\u00a0₪', ''))}><span class="num">${s?.amount_so_far ? fmtIls(s.amount_so_far).replace('\u00a0₪', '') : '-'}</span><span class="u">₪</span></div></div>` : nothing}
    </div>`;
    const meters = html`<sw-table class="t card flush" static-rows data-acc-meters .columns=${accMeterColumns() as unknown as TableColumn[]} .rows=${(s?.meters ?? []) as unknown as Record<string, unknown>[]}
      .rowAttrs=${(r: Record<string, unknown>) => ({ 'data-acc-meter': String(r.meter_id) })}></sw-table>`;
    const t = a.tariff;
    const side = html`<div class="col">
      <div class="card"><div class="hd"><b>${wt('customerCard')}</b></div><dl class="kv"><dt>${wt('cName')}</dt><dd>${a.customer?.name ?? '-'}</dd><dt>${wt('cNumber')}</dt><dd class="num">${a.customer?.customer_number ?? '-'}</dd>${a.customer?.address ? html`<dt>${wt('cAddress')}</dt><dd>${a.customer.address}</dd>` : nothing}</dl></div>
      <div class="card"><div class="hd"><b>${wt('priceCard')}</b></div><dl class="kv"><dt>${wt('accTariff')}</dt><dd>${t.name}</dd>
        ${money && t.water_price != null ? html`<dt>${wt('waterPrice')}</dt><dd class="num">${fmtIls(t.water_price)}</dd><dt>${wt('sewagePrice')}</dt><dd class="num">${fmtIls(t.sewage_price)}</dd><dt>${wt('colIncVat')}</dt><dd class="num">${t.price_inc_vat ? fmtIls(t.price_inc_vat) : '-'}</dd>` : nothing}
        <dt>${wt('autoMode')}</dt><dd>${AUTO_LABEL[a.auto_mode]}</dd></dl></div>
      <div class="card"><div class="hd"><b>${wt('tNextBill')}</b></div><dl class="kv"><dt>${wt('colPeriod')}</dt><dd class="num">${range(a.next_period)}</dd><dt>${wt('accPeriod')}</dt><dd>${periodLabel(a.period_months, a.period_anchor_day)}</dd></dl></div>
    </div>`;
    // DATA-RULES-2-2550, BILL-DRAFT-CLEANUP-2800: days on no bill - a warning on the account, never inside a bill
    const gaps = (settled: boolean) => (s ? html`<bill-gaps .gaps=${s.billing_gaps ?? []} .givenUp=${s.days_given_up ?? []} .actions=${money ? this.gapActions : null} ?settles=${this.access.settles} ?settled=${settled}
      @changed=${(e: CustomEvent<Wire.EnergyMissingDays>) => (this.status = { ...s, ...e.detail })}></bill-gaps>` : nothing);
    const lost = s ? nothing : loadFailed({ retry: () => this.loadAccount(a.id), heading: wt('loadStatusError') });
    return html`${lost}${tiles}${(s?.stale ?? []).map((x) => html`<div class="alert warn" role="status"><span class="x" aria-hidden="true">!</span><div>${wt('staleNote', { name: x.name })}</div></div>`)}${gaps(false)}<div class="cols side"><div class="col"><div class="mut">${a.formula.sentence_he}</div>${meters}${gaps(true)}</div>${side}</div>`;
  }

  private renderHistory() {
    return loadView(this.history ?? LOADING, {
      retry: () => this.loadHistory(this.acc!.id), heading: wt('loadHistoryError'), loading: () => skeletonCard(4),
      empty: () => html`<sw-state-panel icon="history" state="empty" compact heading=${wt('noHistory')}></sw-state-panel>`, ready: (h) => this.historyTable(h),
    });
  }

  private historyTable(h: HistoryPeriod[]) {
    const lbl = { measured: wt('hMeasured'), partial: wt('hPartial'), missing: wt('hMissing'), open: wt('hOpen') };
    const rows = h.map((p, i) => {
      const prev = h[i + 1]?.m3;
      return { ...p, change: periodChange(p.m3, prev) }; // FIX-FE3-2571 (FE3-10): never "+Infinity%" / "NaN%" after a period without use
    });
    const cols: TableColumn<(typeof rows)[number]>[] = [
      { key: 'period', label: wt('colPeriod'), render: (p) => html`<span class="num">${range(p)}</span>` },
      { key: 'm3', label: wt('colM3'), kind: 'num', render: (p) => fmtM3(p.m3) },
      {
        key: 'change',
        label: wt('colChange'),
        kind: 'num',
        render: (p) => html`<span part=${p.change === null || p.change === 0 ? nothing : p.change > 0 ? 'up' : 'down'}>${p.change === null ? '-' : `${p.change > 0 ? '+' : ''}${p.change}%`}</span>`,
      },
      { key: 'status', label: wt('colState'), render: (p) => lbl[p.status] },
    ];
    if (this.access.bills) cols.push({ key: 'sum', label: wt('colSum'), kind: 'num', render: (p) => (p.bill?.total ? fmtIls(p.bill.total) : '-') });
    // CR-CMP2-TABLES-CONSUMPTION-2450: the periods as the shared sw-table (read-only; a rise in the danger ink, a fall in the success ink)
    return html`<sw-table class="t card flush" static-rows data-acc-history .columns=${cols as unknown as TableColumn[]} .rows=${rows as unknown as Record<string, unknown>[]}></sw-table>`;
  }

  private renderBills() {
    if (!this.access.bills) return html`<sw-state-panel state="forbidden" compact></sw-state-panel>`;
    return loadView(this.bills ?? LOADING, {
      retry: () => this.loadBills(this.acc!.id), heading: wt('loadBillsError'), loading: () => skeletonCard(4),
      empty: () => html`<sw-state-panel icon="list" state="empty" compact heading=${wt('noBills')}></sw-state-panel>`, ready: (b) => billsTable(b, false),
    });
  }

  private async createDraft(a: Account) {
    if (this.busy) return;
    this.busy = true;
    this.error = '';
    try {
      const b = await waterBilling.createBill(a.id);
      navigate(`/infra/water/bills/${b.id}`);
    } catch (e) {
      this.error = describeError(e);
    } finally {
      this.busy = false;
    }
  }

  private renderAccount(id: string, tab: string) {
    if (this.accSt === 'loading' && this.acc?.id !== id) return html`<div class="page" data-water="account" data-state="loading">${skeletonCard(5)}</div>`;
    if (this.accSt === 'error' || !this.acc) {
      return html`<div class="page" data-water="account" data-state="error"><div class="backrow"><a class="btn ghost sm" href=${`#${BASE}`}><sw-icon name="chevronBack" size="13"></sw-icon>${wt('accounts')}</a></div>
        <sw-state-panel state="error" heading=${wt('loadAccountError')} hint=${this.error} actionLabel=${wt('retry')} @action=${() => void this.loadAccount(id)}></sw-state-panel></div>`;
    }
    const a = this.acc;
    const t = tab === 'history' || tab === 'bills' ? tab : 'status';
    return html`<div class="page" data-water="account" data-state="ready" data-account-id=${a.id}>
      <div class="backrow"><a class="btn ghost sm" href=${`#${BASE}`} data-back><sw-icon name="chevronBack" size="13"></sw-icon>${wt('accounts')}</a><b class="h3">${a.name}</b>${chip(accountChip(a))}<span class="sp"></span>
        ${this.access.bills ? html`<sw-button data-create-bill ?disabled=${this.busy} @click=${() => void this.createDraft(a)}>${wt('createBill')}</sw-button>` : nothing}
        ${this.access.keeps ? html`<sw-button icon="edit" data-edit @click=${() => navigate(`${BASE}/${a.id}/edit`)}>${wt('edit')}</sw-button>` : nothing}</div>
      ${this.tabRow.row({ section: 'infra.water.account', label: wt('accounts'), at: t,
        items: INFRA_WATER_ACCOUNT_PARTS.filter((p) => p.id !== 'bills' || this.access.bills).map((p) => ({ ...p, href: `#${BASE}/${a.id}${p.id === 'status' ? '' : `/${p.id}`}`, attrs: { 'data-tab': p.id } })) })}
      ${this.error && !this.segments.includes('edit') ? html`<div class="alert err" role="alert">${this.error}</div>` : nothing}
      ${t === 'status' ? this.renderStatus(a) : t === 'history' ? this.renderHistory() : this.renderBills()}
    </div>`;
  }

  render() {
    if (!this.access.accounts) return html`<sw-state-panel state="forbidden" data-water="accounts" data-state="forbidden"></sw-state-panel>`;
    const [a, b] = this.segments;
    if (!a) return this.renderList();
    if (a === 'new') return html`${this.renderList()}${this.access.keeps ? this.renderForm(null) : nothing}`;
    return html`${this.renderAccount(a, b ?? '')}${b === 'edit' && this.access.keeps ? this.renderForm(a) : nothing}`;
  }
}

/** CR-CMP2-TABLES-CONSUMPTION-2450 (owner N10): the bills as the shared sw-table - the number is the row's link (its tab stop:
 * `no-focus-rows`; a click anywhere on the row opens the bill too), dates and figures as LTR isolates, the state chip in the shared tones.
 * Row hook `data-bill-row`. */
const waits = (b: BillSummary) => (b.waits_for ? html`<div class="t2" data-waits style="white-space:normal">${waitsText(b, 'water')}</div>` : nothing); // BILL-SAME-DAYS-WARN-2800
const billColumns = (): TableColumn<BillSummary>[] => [
  { key: 'number', label: wt('colNumber'), render: (b) => html`<a data-content class="t1" href=${`#/infra/water/bills/${b.id}`} @click=${(e: Event) => e.stopPropagation()}><span class="num">${b.number ?? wt('billDraft')}</span></a>${waits(b)}` },
  { key: 'customer', label: wt('colCustomer'), render: (b) => b.customer.name ?? '-' },
  { key: 'account', label: wt('colAccount'), render: (b) => b.account_name },
  { key: 'period', label: wt('colPeriod'), render: (b) => html`<span class="num">${range(b.period)}</span>` },
  { key: 'm3', label: wt('colM3'), kind: 'num', render: (b) => fmtM3(b.m3) },
  { key: 'total', label: wt('colTotal'), kind: 'num', render: (b) => (b.total !== undefined ? fmtIls(b.total) : '') },
  { key: 'due', label: wt('colDue'), render: (b) => html`<span class="num">${b.due_date && !b.after_payment ? fmtDate(b.due_date) : '-'}</span>` },
  { key: 'state', label: wt('colState'), kind: 'status', render: (b) => billChipW(b) },
];

/** The bills table of the bills page, the account page and the customer card (bills permission only). */
export function billsTable(list: BillSummary[], phone: boolean): TemplateResult {
  const go = (b: BillSummary) => navigate(`/infra/water/bills/${b.id}`);
  return html`<sw-table class="t card flush ${phone ? '' : 'desk-only'}" data-bill-table no-focus-rows .columns=${billColumns() as unknown as TableColumn[]} .rows=${list as unknown as Record<string, unknown>[]}
      .rowAttrs=${(r: Record<string, unknown>) => ({ 'data-bill-row': String(r.id) })} @row-select=${(e: CustomEvent<{ row: Record<string, unknown> }>) => go(e.detail.row as unknown as BillSummary)}></sw-table>
    ${phone ? nothing : html`<div class="list phone-only" style="flex-direction:column" data-bill-rows>${list.map((b) => html`<a data-content class="li" href=${`#/infra/water/bills/${b.id}`} data-bill-row=${b.id}>
      <div class="grow"><div class="t1"><span class="num">${b.number ?? wt('billDraft')}</span> · ${b.customer.name ?? ''}</div><div class="t2">${b.account_name} · <span class="num">${range(b.period)}</span> · <span class="num">${fmtM3(b.m3)}</span> ${wt('m3')}</div>${waits(b)}</div>
      <div class="rowend">${billChipW(b)}<div class="t2 num">${b.total !== undefined ? fmtIls(b.total) : ''}</div></div></a>`)}</div>`}`;
}

declare global {
  interface HTMLElementTagNameMap {
    'water-accounts-page': WaterAccountsPage;
  }
}

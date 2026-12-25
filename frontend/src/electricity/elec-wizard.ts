/**
 * CR-023 / owner decision 1 (mockup "אשף חשבון חדש"): the six-step new-account wizard - 1 choose meters, 2 the account formula (the
 * formula editor), 3 price and VAT, 4 billing period, 5 customer card (new, or an existing customer with several accounts), 6 summary
 * with the automatic-generation option and the payment terms. Every error state of the mockup is built: a rejected sensor (kW instead
 * of kWh), a negative result, parentheses, a missing price or VAT rate, a field error on the customer card. Also the edit mode of an
 * existing account (`accountId`). No history-import step (owner round 2).
 */
import { html, nothing, type PropertyValues } from 'lit';
import '../components/sw-button';
import '../components/sw-field';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import { customElement, property, state } from 'lit/decorators.js';
import { countHtml } from '../i18n/count-html';
import { fill } from '../i18n/core';
import {
  AUTO_LABEL, elec, elecCustomerNumberError, elecErrorText, elecFieldErrors, elecChoices, elecMeters, elecToday, type Account, type AutoMode, type Customer, type ElecMeter, type PriceMode, type Tariff, type VatRates,
  type BillingSettings,
} from '../api/electricity-billing';
import { energyAccess } from './access';
import { ElecBase, alertBox, n, setFlash, skeleton, stateBox } from './elec-ui';
import './elec-formula-editor';
import './meter-picker';
import type { ElecFormulaEditor, FormulaChange } from './elec-formula-editor';
import { astToTokens, meterIdsOf, parseTokens, presetTokens, type FormulaAst, type Tok } from './elec-formula';
import { virtualApi, type VirtualOverlap } from '../api/electricity-virtual';
import { describeError } from '../api/client';
import { vt, type VirtualKey } from '../i18n/virtual-meters';
import { VirtualData, virtualStore } from '../virtual-meters/store';
import { stillTwice } from '../virtual-meters/model';
import { twiceText } from '../virtual-meters/words';
import { MONTH_NAMES, NO_VALUE, addDays, billNumber, customerName, f2, f4, fmtDate, fmtRange, isIsoDate, monthName, nextPeriods, periodContaining, r2, ratePct } from './elec-format';
import { go, href, route } from './elec-routes';
import { meterNames } from './meter-name';
import { dateInputLang } from '../api/day-format';
import { tr } from '../i18n/msg/electricity';
import { touName } from './elec-tou';
import '../components/sw-table';
import type { TableColumn } from '../components/sw-table';
import { savingCustomer } from '../customer-card/doors';

const STEPS = [tr('בחירת מונים'), tr('נוסחת החישוב'), tr('מחיר ומע״מ'), tr('תקופת החשבון'), tr('כרטיס לקוח'), tr('סיכום והפקה')];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface NewCust {
  name: string;
  customer_number: string;
  tax_id: string;
  address: string;
  phone: string;
  email: string;
  notes: string;
}
const emptyCust = (): NewCust => ({ name: '', customer_number: '', tax_id: '', address: '', phone: '', email: '', notes: '' });

@customElement('elec-account-wizard')
export class ElecAccountWizard extends ElecBase {
  /** set: edit this account instead of creating one */
  @property() accountId = '';
  /** CUSTOMER-CARD-2780: a new account for this customer (from his card): chosen in the customer step, as if picked there. */
  @property() customerId = '';
  @state() private loadSt: 'loading' | 'ready' | 'error' = 'loading';
  @state() private step = 1;
  @state() private reached = 1;
  // data
  @state() private meters: ElecMeter[] = [];
  @state() private tariffs: Tariff[] = [];
  /** CUSTOMER-ROLE-2800: whether this person has the prices; without them the form shows the names of the tariffs alone. */
  private get prices(): boolean {
    return energyAccess().prices;
  }
  @state() private vat: VatRates | null = null;
  @state() private settings: BillingSettings | null = null;
  @state() private customers: Customer[] = [];
  @state() private nextNo = '';
  // 1 (the meters picker: src/electricity/meter-picker.ts, mode 'choose')
  @state() private meterIds: string[] = [];
  // 2
  @state() private tokens: Tok[] = [];
  @state() private formulaValid = false;
  @state() private formulaChecked = false;
  // 3
  @state() private tariffId = '';
  @state() private tariffOpen = false;
  @state() private tf = { name: '', price: '', mode: 'ex_vat' as PriceMode, from: '', err: {} as Record<string, string>, busy: false, error: '' };
  // 4
  @state() private months: 1 | 2 = 1;
  @state() private anchorDay = 1;
  @state() private anchorMonth = 1;
  @state() private firstStart = '';
  // 5
  @state() private custMode: 'new' | 'existing' = 'new';
  @state() private custQ = '';
  @state() private existingId = '';
  @state() private nc: NewCust = emptyCust();
  @state() private ncErr: Record<string, string> = {};
  @state() private accName = '';
  @state() private accNameErr = '';
  // 6
  @state() private auto: AutoMode = 'draft';
  @state() private afterSave: 'draft' | 'none' = 'draft';
  @state() private saving = false;
  @state() private saveErr = '';
  @state() private sampleResult: number | null = null;
  @state() private numOpen = false;
  @state() private numVal = '';
  @state() private numPct = true;
  @state() private numErr = '';
  private account: Account | null = null;
  private createdCustomerId = '';

  connectedCallback() {
    super.connectedCallback();
    void this.init();
  }

  private get edit(): boolean {
    return !!this.accountId;
  }

  private async init() {
    this.loadSt = 'loading';
    const perms = energyAccess();
    try {
      const b = elec();
      const names = perms.view && perms.prices ? { meters: [], tariffs: [] } : await elecChoices();
      const [meters, tariffs, vat, settings, customers, nextNo] = await Promise.all([
        perms.view ? elecMeters() : names.meters, perms.prices ? b.listTariffs() : names.tariffs, perms.prices ? b.getVat() : null, perms.prices ? b.getSettings().catch(() => null) : null,
        perms.accounts ? b.listCustomers().catch(() => []) : Promise.resolve([] as Customer[]), b.nextCustomerNumber().catch(() => ''),
      ]);
      this.meters = meters;
      this.tariffs = tariffs;
      this.vat = vat;
      this.settings = settings;
      this.customers = customers;
      this.nextNo = nextNo;
      this.nc = { ...emptyCust(), customer_number: nextNo };
      this.tf = { ...this.tf, mode: settings?.default_price_mode ?? 'ex_vat', from: elecToday() };
      this.firstStart = elecToday();
      if (tariffs.length === 1) this.tariffId = tariffs[0].id;
      if (customers.some((c) => c.id === this.customerId)) {
        this.existingId = this.customerId;
        this.custMode = 'existing';
      }
      if (this.edit) {
        const a = await b.getAccount(this.accountId);
        this.account = a;
        this.meterIds = a.formula.meter_ids;
        this.tokens = astToTokens(a.formula.ast);
        this.formulaValid = true;
        this.tariffId = a.tariff.id;
        this.months = a.period_months;
        this.anchorDay = a.period_anchor_day;
        this.anchorMonth = a.period_anchor_month;
        this.firstStart = a.first_period_start;
        this.auto = a.auto_mode;
        this.accName = a.name;
        this.existingId = a.customer?.id ?? ''; // CR-RESPONSE-MODELS-FOLLOWUP-2450: null when the customer row is gone (edit never sends it)
        this.custMode = 'existing';
        this.reached = 6;
      }
      this.loadSt = 'ready';
    } catch {
      this.loadSt = 'error';
    }
  }

  // ---------------------------------------------------------------- derived
  private chosen(): ElecMeter[] {
    return this.meterIds.map((id) => this.meters.find((m) => m.id === id)).filter((m): m is ElecMeter => !!m);
  }
  private tariff(): Tariff | undefined {
    return this.tariffs.find((t) => t.id === this.tariffId);
  }
  private cust(): { name: string; number: string; count: number } {
    if (this.custMode === 'existing') {
      const c = this.customers.find((x) => x.id === this.existingId) ?? (this.account ? { name: customerName(this.account), customer_number: this.account.customer?.customer_number ?? NO_VALUE, account_count: 1 } : null);
      return c ? { name: c.name, number: c.customer_number, count: c.account_count } : { name: '', number: this.nextNo, count: 0 };
    }
    return { name: this.nc.name, number: this.nc.customer_number || this.nextNo, count: 0 };
  }
  private canNext(): boolean {
    switch (this.step) {
      case 1: return this.meterIds.length > 0;
      case 2: return this.formulaValid && this.formulaChecked;
      case 3: return !!this.tariffId && (!!this.vat?.current || !this.prices);
      case 4: return isIsoDate(this.firstStart) && this.anchorDay >= 1 && this.anchorDay <= 28;
      case 5: return true;
      default: return true;
    }
  }
  private goStep(s: number) {
    if (s < 1 || s > 6 || s > this.reached) return;
    this.leaveCopy();
    this.step = s;
  }
  private next() {
    if (this.step === 5 && !this.validateStep5()) return;
    if (!this.canNext() || this.step >= 6) return;
    if (this.step === 1) this.enterFormula();
    this.step += 1;
    this.reached = Math.max(this.reached, this.step);
    if (this.step === 2) this.formulaChecked = false;
    this.leaveCopy();
  }
  /** A copy that is still on its way does not change the formula of a step that was left. */
  private leaveCopy() {
    this.picks += 1;
    this.copied = null;
  }
  /** entering step 2 from step 1: a formula that mentions a meter that is no longer chosen starts again from the sum preset */
  private enterFormula() {
    const ok = this.tokens.every((t) => t.t !== 'm' || this.meterIds.includes(t.id)) && this.tokens.some((t) => t.t === 'm');
    if (!ok) {
      this.tokens = presetTokens('sum', this.meterIds);
      this.formulaValid = true;
      this.formulaChecked = false;
    }
  }
  private validateStep5(): boolean {
    this.ncErr = {};
    this.accNameErr = '';
    let ok = true;
    if (!this.accName.trim()) {
      this.accNameErr = tr('צריך לתת שם לקבוצת המונים');
      ok = false;
    }
    if (this.edit) return ok;
    if (this.custMode === 'new') {
      if (!this.nc.name.trim()) (this.ncErr = { ...this.ncErr, name: tr('צריך לכתוב שם ללקוח') }, (ok = false));
      if (this.nc.email && !EMAIL.test(this.nc.email)) (this.ncErr = { ...this.ncErr, email: tr('כתובת דוא״ל לא תקינה') }, (ok = false));
      if (!/^\d{1,9}$/.test(this.nc.customer_number)) (this.ncErr = { ...this.ncErr, customer_number: tr('מספר לקוח הוא ספרות בלבד') }, (ok = false));
    } else if (!this.existingId) ok = false;
    return ok;
  }

  // ---------------------------------------------------------------- save
  private async save() {
    if (this.saving) return;
    const t = this.tariff();
    const ast = parseTokens(this.tokens).ast;
    if (!t || !ast) return;
    this.saving = true;
    this.saveErr = '';
    const b = elec();
    try {
      if (this.edit && this.account) {
        await b.updateAccount(this.account.id, this.account.revision, { name: this.accName.trim(), formula: { ast }, tariff_id: this.tariffId, auto_mode: this.auto });
        go(route.account(this.account.id));
        return;
      }
      let customerId = this.existingId;
      if (this.custMode === 'new') {
        if (!this.createdCustomerId) {
          try {
            const nc = { name: this.nc.name.trim(), customer_number: this.nc.customer_number, address: this.nc.address, phone: this.nc.phone, email: this.nc.email, tax_id: this.nc.tax_id, notes: this.nc.notes };
            const c = await savingCustomer({ name: nc.name, phone: nc.phone, taxId: nc.tax_id }, (customer) => b.createCustomer(customer ? { ...nc, customer } : nc));
            if (!c) return; // the question "is it the same customer?" was closed: nothing was saved
            this.createdCustomerId = c.id;
          } catch (e) {
            const f = elecFieldErrors(e);
            this.ncErr = Object.keys(f).length ? f : { customer_number: elecErrorText(e) };
            if (!Object.keys(f).length && !elecCustomerNumberError(e)) this.ncErr = { name: elecErrorText(e) };
            this.step = 5;
            return;
          }
        }
        customerId = this.createdCustomerId;
      }
      const r = await b.createAccount(
        { name: this.accName.trim(), customer_id: customerId, formula: { ast }, tariff_id: this.tariffId, period_months: this.months, period_anchor_day: this.anchorDay, period_anchor_month: this.months === 2 ? this.anchorMonth : 1, first_period_start: this.firstStart, auto_mode: this.auto },
        this.draftPossible() ? this.afterSave : 'none',
      );
      if (r.billError) setFlash(tr('קבוצת המונים נשמרה, אבל לא נוצרה טיוטה: {error}', { error: r.billError }));
      go(route.account(r.account.id));
    } catch (e) {
      this.saveErr = elecErrorText(e);
    } finally {
      this.saving = false;
    }
  }
  /** the last ended period of the new account (a draft needs a period that already ended and started after the account's first period) */
  private lastPeriod(): { from: string; to: string } | null {
    const today = elecToday();
    const cur = periodContaining(today, this.months, this.anchorDay, this.months === 2 ? this.anchorMonth : 1);
    const to = addDays(cur.from, -1);
    if (!isIsoDate(this.firstStart) || to < this.firstStart) return null;
    return { from: this.firstStart > periodContaining(to, this.months, this.anchorDay, this.months === 2 ? this.anchorMonth : 1).from ? this.firstStart : periodContaining(to, this.months, this.anchorDay, this.months === 2 ? this.anchorMonth : 1).from, to };
  }
  private draftPossible = (): boolean => !!this.lastPeriod();

  // ---------------------------------------------------------------- step views
  /** Step 1: the shared meter picker (mode 'choose': the registered meters, with the infrastructure sensors that cannot be meters and why). */
  private renderStep1() {
    const chosen = this.chosen();
    return html`<elec-meter-picker mode="choose" multi ?sensors=${energyAccess().manage} .meters=${this.meters} .selected=${this.meterIds} data-meter-picker
        @change=${(e: CustomEvent<{ selected: string[] }>) => (this.meterIds = e.detail.selected)}></elec-meter-picker>
      <div class="row" data-chosen><span class="chip c-acc nodot">${chosen.length === 1 ? tr('נבחרו 1 מונה') : tr('נבחרו {n} מונים', { n: chosen.length })}</span><span class="mut">${chosen.map((m) => meterNames(m).primary).join(', ')}</span></div>`;
  }

  private onFormula = (e: CustomEvent<FormulaChange>) => {
    if (this.copied?.wait) this.leaveCopy(); // what a person writes meanwhile stays
    this.tokens = e.detail.tokens;
    this.formulaValid = e.detail.valid;
    this.formulaChecked = false;
  };
  private onChecked = (e: CustomEvent<{ ok: boolean; result: number | null }>) => {
    this.formulaChecked = e.detail.ok && this.formulaValid;
    this.sampleResult = e.detail.result;
  };
  // ---- VIRTUAL-METER-UI-2810: a virtual meter gives the account its formula as it is now, and nothing ties the two after that
  protected readonly virtualData = new VirtualData(this);
  @state() private copied: { text: string; bad: boolean; wait?: boolean } | null = null;
  /** The meters that the formula counts twice, as the server said: of one that was copied, and of one whose meters were chosen by hand. */
  @state() private doubled: readonly VirtualOverlap[] = [];
  private picks = 0;
  private asked = '';
  private askTimer = 0;
  updated(ch: PropertyValues) {
    super.updated(ch);
    if (this.step === 2 && (ch.has('tokens') || ch.has('step') || ch.has('loadSt'))) this.askDoubled();
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    window.clearTimeout(this.askTimer);
  }
  /** Asks which meters of the formula stand behind another one of it, at any depth. It is a warning only: without an answer nothing is said and nothing waits. */
  private askDoubled() {
    const { ast } = parseTokens(this.tokens);
    const key = ast && meterIdsOf(ast).length > 1 ? JSON.stringify(ast) : '';
    if (key === this.asked) return;
    this.asked = key;
    window.clearTimeout(this.askTimer);
    if (!key) return;
    this.askTimer = window.setTimeout(() => void virtualApi().check(null, { formula: { ast } }).then((got) => {
      if (key === this.asked) this.doubled = got.overlaps;
    }, () => undefined), 250);
  }
  private onVirtual = async (e: CustomEvent<{ id: string }>) => {
    const { id } = e.detail;
    const name = virtualStore.get(id)?.name ?? '';
    const pick = (this.picks += 1);
    this.copied = { text: vt('copying', { name }), bad: false, wait: true };
    try {
      const one = await virtualApi().one(id);
      if (pick !== this.picks) return; // another one was chosen since, the formula was changed by hand, or the step was left
      const { refused, ast, meter_ids } = one.formula;
      if (refused) {
        this.copied = { text: vt(`refused_${refused}` as VirtualKey, { name: one.name }), bad: true };
        return;
      }
      // the meters of step 1 stay in the menu of the formula, with those that came
      this.meterIds = [...new Set([...this.meterIds, ...meter_ids])];
      this.tokens = astToTokens(ast as FormulaAst);
      this.formulaValid = true;
      this.formulaChecked = false;
      this.doubled = one.overlaps;
      this.copied = { text: vt('copied', { name: one.name }), bad: false };
    } catch (err) {
      if (pick === this.picks) this.copied = { text: describeError(err), bad: true };
    }
  };
  /** What would be charged twice, for as long as the formula says so. */
  private renderDoubled() {
    const twice = twiceText(stillTwice(this.doubled, this.tokens));
    return twice.map((t) => html`<div data-virtual-doubled ?data-maybe=${!t.sure}>${alertBox('warn', `${t.text} ${vt(t.sure ? 'twiceInAccount' : 'maybeInAccount')}`)}</div>`);
  }
  private renderStep2() {
    return html`${this.renderDoubled()}${this.copied ? html`<div role="status" data-virtual-copied>${alertBox(this.copied.bad ? 'err' : 'info', this.copied.text)}</div>` : nothing}<elec-formula-editor .virtuals=${virtualStore.list} @virtual-pick=${this.onVirtual} .meters=${this.chosen()} .tokens=${this.tokens} @change=${this.onFormula} @checked=${this.onChecked} @number-request=${() => { this.numOpen = true; this.numErr = ''; }}></elec-formula-editor>`;
  }
  private confirmNumber() {
    const raw = this.numVal.trim().replace(',', '.');
    if (!/^\d+(\.\d+)?$/.test(raw) || Number(raw) <= 0) {
      this.numErr = tr('צריך להקליד מספר גדול מאפס');
      return;
    }
    if (this.numPct && Number(raw) > 1000) {
      this.numErr = tr('האחוז גדול מדי');
      return;
    }
    this.numOpen = false;
    this.numErr = '';
    this.renderRoot.querySelector<ElecFormulaEditor>('elec-formula-editor')?.addNumber(raw, this.numPct);
    this.numVal = '';
  }
  private renderNumberDialog() {
    return html`<elec-dialog heading=${tr('הוספת מספר')} ?open=${this.numOpen} data-number-dialog @close=${() => (this.numOpen = false)}>
      <div class="fld"><label for="numv">${tr('ערך')}</label>
        <input id="numv" class="ltr ${this.numErr ? 'err' : ''}" data-number-input inputmode="decimal" .value=${this.numVal} @input=${(e: Event) => { this.numVal = (e.target as HTMLInputElement).value; this.numErr = ''; }} @keydown=${(e: KeyboardEvent) => e.key === 'Enter' && this.confirmNumber()} />
        ${this.numErr ? html`<div class="msg" role="alert">${this.numErr}</div>` : nothing}</div>
      <sw-segmented label=${tr('סוג')} value=${this.numPct ? 'pct' : 'num'} @change=${(e: CustomEvent<SegmentedChange>) => (this.numPct = e.detail.value === 'pct')}
        .options=${[{ value: 'pct', label: tr('אחוז'), attrs: { 'data-number-kind': 'pct' } }, { value: 'num', label: tr('מספר'), attrs: { 'data-number-kind': 'num' } }]}></sw-segmented>
      <sw-button variant="primary" slot="actions" data-number-ok @click=${() => this.confirmNumber()}>${tr('הוספה')}</sw-button>
      <sw-button slot="actions" @click=${() => (this.numOpen = false)}>${tr('ביטול')}</sw-button>
    </elec-dialog>`;
  }

  private exOf(t: Tariff): { ex: number; inc: number; vat: number } {
    const v = t.current;
    const rate = this.vat?.current ? Number(this.vat.current.rate_percent) / 100 : 0;
    const p = v ? Number(v.price) : 0;
    return v?.price_mode === 'inc_vat' ? { ex: p / (1 + rate), inc: p, vat: rate } : { ex: p, inc: p * (1 + rate), vat: rate };
  }
  private renderStep3() {
    const t = this.tariff();
    const rate = this.vat?.current;
    const keeps = energyAccess().manage; // the tariffs themselves
    return html`${!rate && this.prices ? alertBox('err', html`${tr('לא הוגדר שיעור מע״מ.')} <a class="lnk" href=${href.settings('prices')}>${tr('הגדרת שיעור מע״מ')}</a>`) : nothing}
      ${!this.tariffs.length ? stateBox('empty', 'bolt', tr('אין תעריפים עדיין'), !keeps ? undefined : { label: tr('+ תעריף חדש'), primary: true, run: () => (this.tariffOpen = true) }) : html`<div class="list" role="radiogroup" aria-label=${tr('תעריף')} data-tariff-list>
        ${this.tariffs.map((x) => html`<label class="li ${x.id === this.tariffId ? 'sel' : ''}" data-tariff-row=${x.id}><input type="radio" name="tariff" .checked=${x.id === this.tariffId} @change=${() => (this.tariffId = x.id)} /><span class="ind"></span>
          <div class="grow"><div class="t1">${x.name}</div>${!x.current ? nothing : html`<div class="t2">${x.current.price_mode === 'inc_vat' ? tr('הוזן כולל מע״מ') : tr('הוזן לפני מע״מ')} ${tr('· בתוקף מ-')}${n(fmtDate(x.current.effective_from ?? ''))}</div>`}</div>${x.kind === 'tou' ? html`<span class="chip c-acc nodot">${tr('לפי שעות')}</span>` : !x.current ? nothing : html`<b class="num">${f4(x.current?.price ?? 0)}\u00a0₪</b>`}</label>`)}</div>
        ${keeps ? html`<div class="row"><sw-button variant="ghost" size="sm" data-new-tariff @click=${() => (this.tariffOpen = true)}>${tr('+ תעריף חדש')}</sw-button></div>` : nothing}`}
      ${t && rate ? this.priceCard(t) : nothing}`;
  }
  private priceCard(t: Tariff) {
    if (t.kind === 'tou') {
      const d = t.current?.definition;
      return html`<div class="card soft" data-price-card data-kind="tou"><dl class="kv"><dt>${tr('תעריף')}</dt><dd>${tr('לפי שעות (תעו״ז)')}${d ? html`: ${d.bands.map((b) => touName('bands', b, t.current?.names_en)).join(' / ')}, ${d.seasons.map((s) => touName('seasons', s, t.current?.names_en)).join(' / ')}` : nothing}</dd>
        <dt>${tr('מע״מ')}</dt><dd>${n(ratePct(this.vat?.current?.rate_percent ?? 0))} <span class="mut">${tr('(מההגדרות)')}</span></dd></dl>
        <div class="mut" style="margin-block-start:8px">${tr('הסכום מחושב לפי שעות הצריכה בפועל, בכל פס ועונה במחיר שלהם.')}</div></div>`;
    }
    const p = this.exOf(t);
    const kwh = this.sampleKwh();
    const total = t.current?.price_mode === 'inc_vat' ? r2(kwh * p.inc) : r2(r2(kwh * p.ex) + r2(r2(kwh * p.ex) * p.vat));
    return html`<div class="card soft" data-price-card><dl class="kv"><dt>${tr('מחיר לקוט״ש לפני מע״מ')}</dt><dd>${n(f4(p.ex) + '\u00a0₪')}</dd><dt>${tr('מע״מ')}</dt><dd>${n(ratePct(this.vat?.current?.rate_percent ?? 0))} <span class="mut">${tr('(מההגדרות)')}</span></dd><dt>${tr('מחיר לקוט״ש כולל מע״מ')}</dt><dd>${n(f4(p.inc) + '\u00a0₪')}</dd>
      ${kwh ? html`<dt>${tr('לדוגמה,')} ${monthName(addDays(periodContaining(elecToday(), 1, 1, 1).from, -1))}</dt><dd>${n(f2(kwh))} ${tr('קוט״ש =')} ${n(f2(total) + '\u00a0₪')}</dd>` : nothing}</dl></div>`;
  }
  /** the formula's result on the last full period (the editor's check); 0 when unknown */
  private sampleKwh(): number {
    return this.sampleResult !== null && this.sampleResult > 0 ? this.sampleResult : 0;
  }

  /** CR-CMP2-TABLES-CONSUMPTION-2450 (owner N10): the next periods as the shared sw-table (bare in its card, read-only). */
  private periodColumns(customerNumber: string): TableColumn<{ from: string; to: string }>[] {
    return [
      { key: 'period', label: tr('תקופה'), render: (p) => html`<span class="num">${fmtRange(p.from, p.to)}</span>` },
      { key: 'number', label: tr('מספר חשבון'), render: (p) => html`<span class="num">${billNumber(p.to, customerNumber, '')}</span>` },
    ];
  }

  private renderStep4() {
    const anch = this.months === 2 ? this.anchorMonth : 1;
    const periods = isIsoDate(this.firstStart) ? nextPeriods(this.firstStart, this.months, this.anchorDay, anch, '', 3) : [];
    const c = this.cust();
    const dayBad = this.anchorDay < 1 || this.anchorDay > 28;
    return html`<div class="form">
        <div class="fld"><span class="lbl" id="len">${tr('אורך תקופה')}</span><sw-segmented label=${tr('אורך תקופה')} ?disabled=${this.edit} value=${String(this.months)} @change=${(e: CustomEvent<SegmentedChange>) => (this.months = Number(e.detail.value) as 1 | 2)}
        .options=${[{ value: '1', label: tr('חודשית'), attrs: { 'data-months': '1' } }, { value: '2', label: tr('דו-חודשית'), attrs: { 'data-months': '2' } }]}></sw-segmented></div>
        ${this.months === 2 ? html`<sw-field class="fld" label=${tr('חודש פתיחת המחזור')}><select id="am" data-anchor-month ?disabled=${this.edit} @change=${(e: Event) => (this.anchorMonth = Number((e.target as HTMLSelectElement).value))}>${MONTH_NAMES.map((m, i) => html`<option value=${i + 1} ?selected=${this.anchorMonth === i + 1}>${m}</option>`)}</select></sw-field>` : nothing}
        <sw-field class="fld" label=${tr('יום תחילת תקופה')} unit=${tr('בחודש')}><input id="ad" class="ltr ${dayBad ? 'err' : ''}" type="number" min="1" max="28" data-anchor-day aria-invalid=${dayBad ? 'true' : 'false'} ?disabled=${this.edit} .value=${String(this.anchorDay)} @input=${(e: Event) => (this.anchorDay = Number((e.target as HTMLInputElement).value))} />
          ${dayBad ? html`<div class="msg" role="alert" slot="message">${tr('היום חייב להיות בין 1 ל-28')}</div>` : nothing}</sw-field>
        <sw-field class="fld" label=${tr('תחילת החשבון הראשון')}><input id="fs" type="date" lang=${dateInputLang()} class="ltr ${isIsoDate(this.firstStart) ? '' : 'err'}" aria-invalid=${isIsoDate(this.firstStart) ? 'false' : 'true'} data-first-start ?disabled=${this.edit} .value=${this.firstStart} @change=${(e: Event) => (this.firstStart = (e.target as HTMLInputElement).value)} />
          ${isIsoDate(this.firstStart) ? nothing : html`<div class="msg" role="alert" slot="message">${tr('צריך לבחור תאריך')}</div>`}</sw-field>
      </div>
      <div class="card flush soft"><div class="hd"><b class="h3">${tr('התקופות הבאות')}</b></div>${periods.length ? html`<sw-table bare static-rows class="t" data-periods .columns=${this.periodColumns(c.number) as unknown as TableColumn[]} .rows=${periods as unknown as Record<string, unknown>[]}></sw-table>` : html`<div class="mut" style="padding:0 16px 14px">${tr('בחרו תאריך התחלה')}</div>`}</div>`;
  }

  private renderStep5() {
    const nf = (k: keyof NewCust, label: string, o: { wide?: boolean; ltr?: boolean; ph?: string; area?: boolean } = {}) => {
      const err = this.ncErr[k];
      return html`<div class="fld ${o.wide ? 'wide' : ''}"><label for="c-${k}">${label}</label>
        ${o.area ? html`<textarea id="c-${k}" name=${k} .value=${this.nc[k]} placeholder=${o.ph ?? ''} @input=${(e: Event) => (this.nc = { ...this.nc, [k]: (e.target as HTMLTextAreaElement).value })}></textarea>`
          : html`<input id="c-${k}" name=${k} class="${o.ltr ? 'ltr' : ''} ${err ? 'err' : ''}" aria-invalid=${err ? 'true' : 'false'} placeholder=${o.ph ?? ''} .value=${this.nc[k]} @input=${(e: Event) => { this.nc = { ...this.nc, [k]: (e.target as HTMLInputElement).value }; if (this.ncErr[k]) this.ncErr = { ...this.ncErr, [k]: '' }; }} />`}
        ${err ? html`<div class="msg" role="alert" data-field-error=${k}>${err}</div>` : nothing}</div>`;
    };
    const ex = this.customers.find((c) => c.id === this.existingId);
    const q = this.custQ.trim();
    const list = this.customers.filter((c) => !q || c.name.includes(q) || c.customer_number.includes(q));
    return html`${this.edit ? alertBox('info', html`${tr('הלקוח של קבוצת מונים קיימת לא משתנה כאן.')} <b>${this.account ? customerName(this.account) : ''}</b>`) : html`<sw-segmented label=${tr('לקוח')} style="align-self:flex-start" value=${this.custMode} @change=${(e: CustomEvent<SegmentedChange>) => (this.custMode = e.detail.value as 'new' | 'existing')}
        .options=${[{ value: 'new', label: tr('לקוח חדש'), attrs: { 'data-cust-mode': 'new' } }, { value: 'existing', label: tr('לקוח קיים'), attrs: { 'data-cust-mode': 'existing' } }]}></sw-segmented>`}
      ${this.edit ? nothing : this.custMode === 'existing'
        ? html`<input type="search" data-cust-search style="max-inline-size:none" aria-label=${tr('חיפוש לקוח')} placeholder=${tr('חיפוש לקוח')} .value=${this.custQ} @input=${(e: Event) => (this.custQ = (e.target as HTMLInputElement).value)} />
            <div class="list" role="radiogroup" aria-label=${tr('לקוח קיים')} data-cust-list>${list.map((c) => html`<label class="li ${c.id === this.existingId ? 'sel' : ''}" data-cust-row=${c.id}><input type="radio" name="cust" .checked=${c.id === this.existingId} @change=${() => (this.existingId = c.id)} /><span class="ind"></span><div class="grow"><div class="t1">${c.name}</div><div class="t2">${tr('מספר לקוח')} ${n(c.customer_number)} · ${fill(`{n} ${tr('קבוצות מונים')}`, { n: c.account_count })}</div></div></label>`)}
              ${!list.length ? html`<div class="mut">${tr('לא נמצא לקוח')}</div>` : nothing}</div>
            ${ex && ex.account_count > 0 ? alertBox('warn', html`${ex.account_count === 1 ? tr('ללקוח יש כבר קבוצת מונים אחת.') : tr('ללקוח יש כבר {n} קבוצות מונים.', { n: ex.account_count })} ${tr('חשבונות של אותו לקוח שמסתיימים באותו חודש יקבלו סיומת רצה, למשל')} <b class="num">${billNumber(periodContaining(elecToday(), 1, 1, 1).to, ex.customer_number, '')}/2</b>.`, 'i') : nothing}`
        : html`<div class="form">${nf('name', tr('שם הלקוח'), { wide: true })}${nf('customer_number', tr('מספר לקוח'), { ltr: true })}${nf('tax_id', tr('ח.פ. / ע.מ. (לא חובה)'), { ltr: true, ph: tr('לא חובה') })}${nf('address', tr('כתובת למשלוח החשבון'), { wide: true })}${nf('phone', tr('טלפון'), { ltr: true })}${nf('email', tr('דוא״ל'), { ltr: true })}${nf('notes', tr('הערות'), { wide: true, ph: tr('לא חובה'), area: true })}</div>`}
      <div class="fld"><label for="an">${tr('שם קבוצת המונים')}</label><input id="an" name="account_name" data-account-name class="${this.accNameErr ? 'err' : ''}" .value=${this.accName} placeholder=${tr('למשל: סטודיו אורן - קומה 1')} @input=${(e: Event) => { this.accName = (e.target as HTMLInputElement).value; this.accNameErr = ''; }} />
        ${this.accNameErr ? html`<div class="msg" role="alert" data-field-error="account_name">${this.accNameErr}</div>` : nothing}</div>`;
  }

  private renderStep6() {
    const t = this.tariff();
    const c = this.cust();
    const kwh = this.sampleKwh();
    const p = t ? this.exOf(t) : null;
    const sentenceTxt = this.tokens.map((x) => (x.t === 'm' ? this.meters.find((m) => m.id === x.id)?.name ?? '' : x.t === 'n' ? x.v + (x.pct ? '%' : '') : x.v === '*' ? '×' : x.v === '-' ? '−' : x.v)).join(' ').replace(/\( /g, '(').replace(/ \)/g, ')');
    const pt = this.settings?.payment_terms;
    const last = this.lastPeriod();
    const total = p && t ? (t.current?.price_mode === 'inc_vat' ? r2(kwh * p.inc) : r2(r2(kwh * p.ex) + r2(r2(kwh * p.ex) * p.vat))) : 0;
    const opt = (group: string, id: string, label: string, checked: boolean, on: () => void, dis = false) => html`<label class="li ${checked ? 'sel' : ''} ${dis ? 'dis' : ''}"><input type="radio" name=${group} data-opt=${id} .checked=${checked} ?disabled=${dis} @change=${on} /><span class="ind"></span><div class="grow t1">${label}</div></label>`;
    return html`<dl class="kv" data-summary><dt>${tr('מונים')}</dt><dd>${this.chosen().map((m) => meterNames(m).primary).join(', ')}</dd><dt>${tr('נוסחה')}</dt><dd>${sentenceTxt}</dd>
        <dt>${tr('מחיר')}</dt><dd>${t ? html`${t.name}, ${t.kind === 'tou' ? tr('לפי שעות') : n(f4(t.current?.price ?? 0) + '\u00a0₪')} ${t.current?.price_mode === 'inc_vat' ? tr('כולל מע״מ') : tr('לפני מע״מ')}, ${tr('מע״מ')} ${n(this.vat?.current?.rate_percent ?? '')}%` : ''}</dd>
        <dt>${tr('תקופה')}</dt><dd>${tr('{period}, מה-{day} בחודש, החל מ-', { period: this.months === 1 ? tr('חודשית') : tr('דו-חודשית'), day: this.anchorDay })}${n(fmtDate(this.firstStart))}</dd>
        <dt>${tr('לקוח')}</dt><dd>${c.name}, ${tr('מספר')} ${n(c.number)}</dd><dt>${tr('שם קבוצת המונים')}</dt><dd>${this.accName}</dd>
        <dt>${tr('תנאי תשלום')}</dt><dd data-payment>${pt ? (pt.mode === 'net_days' ? html`${countHtml(pt.days, tr('ימים מיום ההפקה'), n)}` : html`${tr('ב-')}${n(pt.day_of_month)} ${tr('בחודש')}`) : '-'} <a class="lnk" href=${href.settings('business')}>${tr('שינוי בהגדרות')}</a></dd></dl>
      ${kwh ? html`<div class="card soft"><div class="hd"><b class="h3">${tr('לפי הנתונים של התקופה האחרונה')}</b></div><div class="row"><span style="font-size:var(--sw-fs-2xl);font-weight:700">${n(f2(kwh))}</span><span class="mut">${tr('קוט״ש')}</span><span class="sp"></span>${t?.kind === 'tou' ? html`<span class="mut">${tr('הסכום לפי שעות הצריכה')}</span>` : html`<span style="font-size:var(--sw-fs-2xl);font-weight:700">${n(f2(total) + '\u00a0₪')}</span>`}</div></div>` : nothing}
      <div class="fld"><span class="lbl">${tr('יצירה אוטומטית בסוף כל תקופה')}</span><div class="list" role="radiogroup" aria-label=${tr('יצירה אוטומטית')}>
        ${(['draft', 'issue', 'off'] as AutoMode[]).filter((a) => a !== 'issue' || energyAccess().manage || this.account?.auto_mode === 'issue').map((a) => opt('auto', a, AUTO_LABEL[a], this.auto === a, () => (this.auto = a)))}</div>
        ${this.auto === 'issue' ? alertBox('warn', tr('החשבון יונפק ויקבל מספר בלי בדיקה שלך. אפשר לבטל או לתקן אחר כך.')) : nothing}</div>
      ${this.edit ? nothing : html`<div class="fld"><span class="lbl">${tr('אחרי השמירה')}</span><div class="list" role="radiogroup" aria-label=${tr('אחרי השמירה')}>
        ${opt('after', 'draft', last ? tr('שמירה והפקת טיוטה ל{period}', { period: this.months === 1 ? monthName(last.to) : fmtRange(last.from, last.to) }) : tr('שמירה והפקת טיוטה (אין עדיין תקופה שהסתיימה)'), this.afterSave === 'draft' && !!last, () => (this.afterSave = 'draft'), !last)}
        ${opt('after', 'none', tr('שמירה בלבד'), this.afterSave === 'none' || !last, () => (this.afterSave = 'none'))}</div></div>`}
      ${this.saveErr ? alertBox('err', this.saveErr) : nothing}`;
  }

  // ---------------------------------------------------------------- tariff dialog
  private async saveTariff() {
    const f = this.tf;
    const err: Record<string, string> = {};
    if (!f.name.trim()) err.name = tr('צריך לתת שם לתעריף');
    if (!(Number(f.price) > 0)) err.price = tr('המחיר חייב להיות מספר גדול מאפס');
    if (!isIsoDate(f.from)) err.from = tr('צריך לבחור תאריך');
    if (Object.keys(err).length) {
      this.tf = { ...f, err };
      return;
    }
    this.tf = { ...f, busy: true, error: '', err: {} };
    try {
      const t = await elec().createTariff({ name: f.name.trim(), price: f.price, price_mode: f.mode, effective_from: f.from });
      this.tariffs = [...this.tariffs, t];
      this.tariffId = t.id;
      this.tariffOpen = false;
      this.tf = { ...this.tf, name: '', price: '', busy: false };
    } catch (e) {
      this.tf = { ...this.tf, busy: false, error: elecErrorText(e), err: elecFieldErrors(e) };
    }
  }
  private renderTariffDialog() {
    const f = this.tf;
    const set = (k: 'name' | 'price' | 'from', v: string) => (this.tf = { ...this.tf, [k]: v, err: { ...this.tf.err, [k]: '' } });
    return html`<elec-dialog heading=${tr('תעריף חדש')} ?open=${this.tariffOpen} data-tariff-dialog @close=${() => (this.tariffOpen = false)}>
      <div class="form">
        <sw-field class="fld wide" label=${tr('שם התעריף')}><input id="tn" class="${f.err.name ? 'err' : ''}" aria-invalid=${f.err.name ? 'true' : 'false'} data-tariff-name .value=${f.name} @input=${(e: Event) => set('name', (e.target as HTMLInputElement).value)} />${f.err.name ? html`<div class="msg" role="alert" slot="message">${f.err.name}</div>` : nothing}</sw-field>
        <sw-field class="fld" label=${tr('מחיר לקוט״ש')} unit="₪"><input id="tp" class="ltr ${f.err.price ? 'err' : ''}" aria-invalid=${f.err.price ? 'true' : 'false'} data-tariff-price inputmode="decimal" .value=${f.price} @input=${(e: Event) => set('price', (e.target as HTMLInputElement).value)} />${f.err.price ? html`<div class="msg" role="alert" slot="message">${f.err.price}</div>` : nothing}</sw-field>
        <div class="fld"><span class="lbl">${tr('המחיר שהוזן')}</span><sw-segmented label=${tr('סוג מחיר')} value=${f.mode} @change=${(e: CustomEvent<SegmentedChange>) => (this.tf = { ...f, mode: e.detail.value as 'ex_vat' | 'inc_vat' })}
        .options=${[{ value: 'ex_vat', label: tr('לפני מע״מ'), attrs: { 'data-tariff-mode': 'ex_vat' } }, { value: 'inc_vat', label: tr('כולל מע״מ'), attrs: { 'data-tariff-mode': 'inc_vat' } }]}></sw-segmented></div>
        <sw-field class="fld" label=${tr('בתוקף מתאריך')}><input id="tf" type="date" lang=${dateInputLang()} class="ltr ${f.err.from ? 'err' : ''}" aria-invalid=${f.err.from ? 'true' : 'false'} data-tariff-from .value=${f.from} @change=${(e: Event) => set('from', (e.target as HTMLInputElement).value)} />${f.err.from ? html`<div class="msg" role="alert" slot="message">${f.err.from}</div>` : nothing}</sw-field>
      </div>
      ${f.error ? alertBox('err', f.error) : nothing}
      <sw-button variant="primary" slot="actions" data-tariff-save ?disabled=${f.busy} @click=${() => void this.saveTariff()}>${tr('שמירה')}</sw-button>
      <sw-button slot="actions" @click=${() => (this.tariffOpen = false)}>${tr('ביטול')}</sw-button>
    </elec-dialog>`;
  }

  // ---------------------------------------------------------------- render
  render() {
    const perms = energyAccess();
    if (!perms.keeps) return html`<div class="page" data-elec="wizard" data-state="forbidden">${stateBox('forbidden', 'lock', tr('אין הרשאה לניהול קבוצות מונים'))}</div>`;
    if (this.loadSt === 'loading') return html`<div class="page" data-elec="wizard" data-state="loading">${skeleton(5)}</div>`;
    if (this.loadSt === 'error') return html`<div class="page" data-elec="wizard" data-state="error">${stateBox('error', 'warning', tr('לא ניתן לטעון את האשף'), { label: tr('נסה שוב'), run: () => void this.init() })}</div>`;
    const s = this.step;
    const body = [this.renderStep1, this.renderStep2, this.renderStep3, this.renderStep4, this.renderStep5, this.renderStep6][s - 1].call(this);
    const can = this.canNext();
    return html`<div class="page" data-elec="wizard" data-state="ready" data-step=${s}>
      <div class="row"><a class="btn ghost sm" href=${this.edit ? href.account(this.accountId) : href.accounts()} data-back>${this.edit ? tr('→ לקבוצת המונים') : tr('→ קבוצות מונים')}</a><b class="h2">${this.edit ? tr('עריכת קבוצת מונים') : tr('קבוצת מונים חדשה')}</b></div>
      <div class="wiz">
        <nav class="card steps" aria-label=${tr('שלבי האשף')}>${STEPS.map((l, i) => html`<button type="button" data-step-btn=${i + 1} class="${i + 1 === s ? 'on' : i + 1 < s ? 'done' : ''}" aria-current=${i + 1 === s ? 'step' : 'false'} ?disabled=${i + 1 > this.reached} @click=${() => this.goStep(i + 1)}><span class="n">${i + 1 < s ? '✓' : i + 1}</span>${l}</button>`)}</nav>
        <div class="card col" style="gap:14px">
          <div class="pstep"><b>${tr('שלב {n} מתוך 6', { n: s })}</b><span class="mut">${STEPS[s - 1]}</span><div class="bar"><i style="inline-size:${(s / 6) * 100}%"></i></div></div>
          <b class="h2 hide-phone" data-step-title>${STEPS[s - 1]}</b>
          ${body}
          <div class="wfoot">${s > 1 ? html`<sw-button data-prev @click=${() => this.goStep(s - 1)}>${tr('הקודם')}</sw-button>` : html`<span></span>`}
            ${s < 6 ? html`<sw-button variant="primary" data-next ?disabled=${!can} @click=${() => this.next()}>${tr('הבא')}</sw-button>`
              : html`<sw-button variant="primary" data-save ?disabled=${this.saving || !this.accName.trim()} @click=${() => void this.save()}>${this.edit ? tr('שמירת שינויים') : this.afterSave === 'draft' && this.draftPossible() ? tr('שמירה והפקת טיוטה') : tr('שמירה')}</sw-button>`}</div>
        </div>
      </div>
      ${this.renderTariffDialog()}${this.renderNumberDialog()}
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'elec-account-wizard': ElecAccountWizard;
  }
}

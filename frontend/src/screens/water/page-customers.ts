import { LitElement, css, html, nothing } from 'lit';
import '../../components/sw-button';
import { customElement, property, state } from 'lit/decorators.js';
import '../../components/sw-icon';
import '../../components/sw-sheet';
import '../../components/sw-state-panel';
import '../../components/sw-table';
import type { TableColumn } from '../../components/sw-table';
import '../../electricity/elec-ui'; // elec-dialog (the electricity confirmation dialog)
import { ApiError, describeError, fieldsOf } from '../../api/client';
import { waterBilling, type Customer } from '../../api/water-billing';
import { navigate } from '../../router';
import { onWaterAccess, waterAccess, type WaterAccess } from '../../water/access';
import { waterCss } from '../../water/styles';
import { balanceParts, fmtIls } from '../../water/billing-format';
import { wt, type WtKey } from '../../water/i18n';
import { SkinController } from '../../design/skin';
import { bubbleChrome } from '../../styles/bubble-chrome';
import { billsTable } from './page-accounts';
import { serverDoors, type Made } from '../../customer-card/door-source';
import { customersOn } from '../../customer-card/switch';
import { customersOverview } from '../../api/customers';
import type { CustomerRow } from '../../api/generated/wire-customer-parts';
import { notesHidden, placesText } from '../../customer-card/place-words';
import { tr } from '../../i18n/msg/customer-card';
import { blankCustomerForm as blank, customerField, customerFormOf, customerFormProblems, customerMatches, customerSaveBody, withNextNumber, type CustomerForm as Form } from '../../components/customer-form';

const BASE = '/infra/water/customers';
const skeletonCard = (n = 6) => html`<div class="card" aria-busy="true">${Array.from({ length: n }, () => html`<div class="row skrow"><div class="skl" style="inline-size:30%"></div><span class="sp"></span><div class="skl" style="inline-size:14%"></div><div class="skl" style="inline-size:10%"></div></div>`)}</div>`;

/**
 * תשתיות › מים › לקוחות (CR-WATER78 section 16, D11): the electricity customers (elec-customers.ts) - the SHARED customer card - as a table
 * (מספר, שם, כתובת / יחידה, טלפון, דוא״ל, חשבונות, יתרה פתוחה), search, a new customer, and the customer card in a sheet (the fields, the
 * customer's water accounts, the recent bills, save and delete). A customer with accounts (water or electricity) cannot be deleted - the
 * server refuses, the card says so. water.bills for the page (with the customer card on also water.manage); water.manage to create and edit.
 */
/** CR-CMP2-TABLES-CONSUMPTION-2450 (owner N10): the customers as the shared sw-table - the name is the row's link (its tab stop:
 * `no-focus-rows`; a click anywhere on the row opens the card too), the number / phone / e-mail as LTR isolates, the counts and the
 * balance at the reading end. Row hook `data-customer-row`. */
/** What is to refund or to add of a paid bill that was corrected, under the balance (BILL-CORRECTED-LIST-2820). */
const beside = (c: Customer) => balanceParts(c).map((p) => html`<div class="t2" data-difference>${p}</div>`);

const customerColumns = (): TableColumn<Customer>[] => [
  { key: 'no', label: wt('colCustNo'), render: (c) => html`<span class="num">${c.customer_number}</span>` },
  { key: 'name', label: wt('colName'), render: (c) => html`<a class="t1" href=${`#${BASE}/${c.id}`} @click=${(e: Event) => e.stopPropagation()}>${c.name}</a>` },
  { key: 'address', label: wt('colAddress'), render: (c) => c.address ?? '' },
  { key: 'phone', label: wt('colPhone'), render: (c) => html`<span class="num">${c.phone ?? ''}</span>` },
  { key: 'email', label: wt('colEmail'), render: (c) => html`<span class="num">${c.email ?? ''}</span>` },
  { key: 'accounts', label: wt('colAccounts'), kind: 'num', render: (c) => String(c.account_count) },
  { key: 'balance', label: wt('colBalance'), kind: 'num', render: (c) => (c.open_balance !== undefined ? html`${fmtIls(c.open_balance)}${beside(c)}` : '') },
];

@customElement('water-customers-page')
export class WaterCustomersPage extends LitElement {
  readonly bubbleSkin = new SkinController(this);
  @property({ attribute: false }) segments: string[] = [];
  @property({ attribute: false }) params: URLSearchParams = new URLSearchParams();
  @state() private access: WaterAccess = waterAccess();
  @state() private st: 'loading' | 'ready' | 'error' = 'loading';
  @state() private list: Customer[] = [];
  @state() private q = '';
  @state() private card: Customer | null = null;
  @state() private cardSt: 'loading' | 'ready' | 'error' = 'loading';
  @state() private form: Form = blank();
  @state() private errs: Record<string, string> = {};
  @state() private busy = false;
  @state() private error = '';
  @state() private confirmDel = false;
  /** CUSTOMER-FIXUPS-2790: whose customer card opens here: the customers this viewer may see from the bills' side; null when he may not. */
  @state() private overview: readonly CustomerRow[] | null = null;
  /** How many times the form over a customer's card saved: the card under it reads again. */
  @state() private saves = 0;
  private shown: string | null = null;
  private numSeq = 0;
  private stop?: () => void;

  static styles = [waterCss, bubbleChrome, css`
    /* the customer card takes the room down to the edge of the shell (screens/infra-water.ts data-fill) */
    .linked, .linked > customer-card-page { flex: 1 1 auto; min-block-size: 0; }
  `];

  connectedCallback() {
    super.connectedCallback();
    this.stop = onWaterAccess((a) => (this.access = a));
    if (this.opens) void this.loadList();
  }
  /** The bills; with the customer card on also whoever keeps the customers (shell/nav.ts infraPageNeeds). */
  private get opens(): boolean {
    return this.access.bills || (customersOn() && this.access.keeps);
  }
  disconnectedCallback() {
    this.stop?.();
    super.disconnectedCallback();
  }

  willUpdate(ch: Map<string, unknown>) {
    if (!ch.has('segments')) return;
    const key = this.segments[0] ?? '';
    if (key === this.shown) return;
    this.shown = key;
    this.error = '';
    this.errs = {};
    this.confirmDel = false;
    if (!key || key === 'card') this.card = null;
    else if (key === 'new') {
      this.card = null;
      this.cardSt = 'ready';
      this.form = blank();
      const my = ++this.numSeq; // FE5-05: a late answer must not overwrite a typed number or land in another customer's form
      void waterBilling.nextCustomerNumber().then((r) => (this.form = withNextNumber(this.form, r.customer_number, this.shown === 'new' && my === this.numSeq))).catch(() => undefined);
    } else void this.loadCard(key);
  }

  /** CUSTOMERS-2790: while the customer card is on, where each customer is (before the address of his bills), and whoever has no bills yet, as in
   * the list of the electricity. The key of such a one is the rest of his address. */
  private everybody(): Customer[] {
    const by = new Map((this.overview ?? []).map((r) => [r.energy_customer_id ?? '', r]));
    const here = this.list.map((c) => ({ ...c, address: [placesText(by.get(c.id)?.places ?? []), c.address].filter(Boolean).join(' · ') }));
    const rest = (this.overview ?? []).filter((r) => r.id && !r.energy_customer_id).map((r) => ({ id: `card/${r.id ?? ''}`, revision: 0, created_at: '', updated_at: '', customer_number: '', name: r.name, address: placesText(r.places), account_count: 0, energy_account_count: 0, can_edit: false }));
    return [...here, ...rest];
  }

  private async loadList(quiet = false) {
    if (!quiet) this.st = 'loading';
    try {
      const [list, overview] = await Promise.all([waterBilling.listCustomers(), customersOn() ? customersOverview().then((x) => x.items).catch(() => null) : null]);
      this.list = list.items;
      this.overview = overview;
      this.st = 'ready';
    } catch {
      this.st = 'error';
    }
  }

  private async loadCard(id: string) {
    this.cardSt = 'loading';
    try {
      const c = await waterBilling.customer(id);
      this.card = c;
      this.form = customerFormOf(c);
      this.cardSt = 'ready';
    } catch {
      this.cardSt = 'error';
    }
  }

  /** The form over the customer's card, and not in the place of it. */
  private get editing(): boolean {
    return !!this.linked && this.params.get('edit') === '1';
  }
  /** Whose customer card this address opens, by the customer's own id. */
  private get linked(): string {
    const [key, id] = this.segments;
    if (key === 'card') return customersOn() ? (id ?? '') : '';
    return (key && key !== 'new' && this.overview?.find((r) => r.energy_customer_id === key)?.id) || '';
  }
  private close() {
    navigate(this.editing && this.card ? `${BASE}/${this.card.id}` : BASE);
  }

  /** Whether the form can be saved: the server says of a customer who may change him. */
  private get changes(): boolean {
    return this.access.keeps && this.card?.can_edit !== false;
  }

  private validate(): boolean {
    const text = { name: wt('errName'), email: wt('errEmail'), customer_number: wt('errCustNo') };
    const e: Record<string, string> = {};
    // the customer number may stay empty: the server assigns the next one
    for (const k of customerFormProblems(this.form, { numberRequired: false })) e[k] = text[k];
    this.errs = e;
    return !Object.keys(e).length;
  }

  private async save() {
    if (this.busy || !this.validate()) return;
    this.busy = true;
    this.error = '';
    try {
      const f = customerSaveBody(this.form);
      if (this.card) {
        this.card = await waterBilling.updateCustomer(this.card.id, { ...customerSaveBody(this.form, this.card), base_revision: this.card.revision });
        this.saves++;
        await this.loadList(this.editing);
      } else {
        const c = await waterBilling.createCustomer({ ...f, customer_number: f.customer_number || undefined });
        await this.loadList();
        navigate(`${BASE}/${c.id}`);
      }
    } catch (e) {
      const fields = fieldsOf(e); // ADR-019: the one field reader
      if (fields.length) this.errs = Object.fromEntries(fields.map((k) => [k, describeError(e)]));
      else this.error = describeError(e);
    } finally {
      this.busy = false;
    }
  }

  private async removeRecord() {
    if (!this.card || this.busy) return;
    this.busy = true;
    try {
      await waterBilling.deleteCustomer(this.card.id, this.card.revision);
      this.confirmDel = false;
      await this.loadList();
      navigate(BASE);
    } catch (e) {
      this.confirmDel = false;
      this.error = e instanceof ApiError && e.status === 409 ? describeError(e) || wt('cDeleteRefused') : describeError(e);
    } finally {
      this.busy = false;
    }
  }

  private field(k: keyof Form, label: WtKey, o: { wide?: boolean; ltr?: boolean; area?: boolean } = {}) {
    return customerField(k, {
      idPrefix: 'wc-', label: wt(label), value: this.form[k], error: this.errs[k], readonly: !this.changes, wide: o.wide, ltr: o.ltr, area: o.area,
      onInput: (v) => {
        this.form = { ...this.form, [k]: v };
        if (this.errs[k]) this.errs = { ...this.errs, [k]: '' };
      },
    });
  }

  private renderCard() {
    const c = this.card;
    const blocked = !!c && (c.account_count > 0 || c.energy_account_count > 0);
    return html`<sw-sheet open wide solid .heading=${c ? wt('customerCard') : wt('newCustomer')} data-customer-card @close=${() => this.close()}>
      <div class="col">
        ${this.cardSt === 'loading' ? skeletonCard(4) : this.cardSt === 'error' ? html`<sw-state-panel state="error" compact heading=${wt('loadCustomerError')} actionLabel=${wt('retry')} @action=${() => void this.loadCard(this.segments[0])}></sw-state-panel>` : html`
          <div class="form">${this.field('name', 'cName', { wide: true })}${this.field('customer_number', 'cNumber', { ltr: true })}${this.field('tax_id', 'cTaxId', { ltr: true })}
            ${this.field('address', 'cAddress', { wide: true })}${this.field('phone', 'cPhone', { ltr: true })}${this.field('email', 'cEmail', { ltr: true })}${c?.notes_hidden ? notesHidden() : this.field('notes', 'cNotes', { wide: true, area: true })}</div>
          <div class="mut">${wt('cShared')}</div>
          ${c ? html`<b class="h3">${wt('accounts')}</b>
            <div class="list" data-customer-accounts>${(c.accounts ?? []).map((a) => html`<a class="li" href=${`#/infra/water/accounts/${a.id}`}><div class="grow"><div class="t1">${a.name}</div></div>${a.status === 'paused' ? html`<span class="chip c-mut">${wt('accPaused')}</span>` : nothing}</a>`)}${c.accounts?.length ? nothing : html`<div class="mut">${wt('cNoAccounts')}</div>`}</div>
            ${c.bills?.length ? html`<b class="h3">${wt('cRecentBills')}</b>${billsTable(c.bills.slice(0, 4), true)}` : nothing}` : nothing}
          ${this.changes ? html`<div class="formacts">${this.error ? html`<div class="alert err" role="alert" data-customer-error>${this.error}</div>` : nothing}<div class="row"><sw-button variant="primary" data-save ?disabled=${this.busy} @click=${() => void this.save()}>${wt('save')}</sw-button><span class="sp"></span>
            ${c && this.access.manage ? html`<sw-button variant="danger" data-delete title=${blocked ? wt('cDeleteRefused') : ''} @click=${() => { if (blocked) this.error = wt('cDeleteRefused'); else this.confirmDel = true; }}>${wt('cDelete')}</sw-button>` : nothing}</div></div>` : nothing}`}
        <elec-dialog heading=${wt('cDelete')} ?open=${this.confirmDel} data-dialog="delete-customer" @close=${() => (this.confirmDel = false)}>
          <div>${wt('cDeleteBody')}</div>
          ${customersOn() ? html`<div data-delete-places>${wt('cDeletePlaces')}</div>` : nothing}
          <sw-button variant="danger" slot="actions" data-confirm ?disabled=${this.busy} @click=${() => void this.removeRecord()}>${wt('cDelete')}</sw-button>
          <sw-button slot="actions" @click=${() => (this.confirmDel = false)}>${wt('cancel')}</sw-button>
        </elec-dialog>
      </div>
    </sw-sheet>`;
  }

  /** CUSTOMER-CARD-2780: a new customer with his place and an account on its meters, while the customer card is on. */
  private renderNew() {
    void import('../../customer-card/create-dialog');
    return html`<customer-create-dialog open door="water" .source=${serverDoors} .layout=${matchMedia('(max-width: 40em)').matches ? 'phone' : 'wide'} @close=${() => navigate(BASE)}
      @saved=${(e: CustomEvent<{ made: Made }>) => { void this.loadList().then(() => navigate(`${BASE}/${e.detail.made.id}`)); }} @turned=${(e: CustomEvent<{ id: string }>) => { void this.loadList().then(() => this.goToNext(e.detail.id)); }}></customer-create-dialog>`;
  }

  /** After a turnover from the form of a new customer: the card of whoever came in, as in the electricity. */
  private goToNext(id: string) {
    const billing = this.overview?.find((r) => r.id === id)?.energy_customer_id;
    navigate(billing ? `${BASE}/${billing}` : id ? `${BASE}/card/${id}` : BASE);
  }

  /** CUSTOMER-FIXUPS-2790: the one customer card of the electricity and of the residents, here too. The fields that are the bills' own are
   * kept in the form of the water, over it. */
  private renderLinked(customer: string, key: string) {
    void import('../../customer-card/card-page');
    return html`<div class="page linked" data-water="customers" data-state=${this.st}><customer-card-page customerId=${customer} .version=${this.saves} form=${`#${BASE}/${key}?edit=1`} back=${`#${BASE}`} backLabel=${tr('כל הלקוחות')}
        @customer-apart=${() => { navigate(`${BASE}/card/${customer}`); void this.loadList(true); }} @customers-changed=${() => void this.loadList(true)}></customer-card-page>
      ${this.editing ? this.renderCard() : nothing}</div>`;
  }

  render() {
    if (!this.opens) return html`<sw-state-panel state="forbidden" data-water="customers" data-state="forbidden"></sw-state-panel>`;
    const key = this.segments[0] ?? '';
    if (this.linked) return this.renderLinked(this.linked, key);
    const q = this.q.trim();
    const all = this.everybody();
    const list = all.filter((c) => customerMatches(c, q, [c.address]));
    const head = html`<div class="row head">
      <label class="inp"><sw-icon name="search" size="16"></sw-icon><input type="search" data-cust-search placeholder=${wt('custSearch')} aria-label=${wt('custSearch')} .value=${this.q} @input=${(e: Event) => (this.q = (e.target as HTMLInputElement).value)} /></label>
      <span class="sp"></span>
      ${this.access.keeps ? html`<sw-button variant="primary" icon="plus" data-new-customer @click=${() => navigate(`${BASE}/new`)}>${wt('newCustomer')}</sw-button>` : nothing}
    </div>`;
    let body;
    if (this.st === 'loading') body = skeletonCard(5);
    else if (this.st === 'error') body = html`<sw-state-panel state="error" heading=${wt('loadCustomersError')} actionLabel=${wt('retry')} @action=${() => void this.loadList()}></sw-state-panel>`;
    else if (!all.length) body = html`<sw-state-panel icon="users" state="empty" heading=${wt('emptyCustomers')}></sw-state-panel>`;
    else if (!list.length) body = html`<sw-state-panel icon="search" state="empty" compact heading=${wt('noCustomers')}></sw-state-panel>`;
    else
      body = html`<sw-table class="t card flush desk-only" data-cust-table no-focus-rows .columns=${customerColumns() as unknown as TableColumn[]} .rows=${list as unknown as Record<string, unknown>[]}
          .rowAttrs=${(r: Record<string, unknown>) => ({ 'data-customer-row': String(r.id) })} @row-select=${(e: CustomEvent<{ id: string }>) => navigate(`${BASE}/${e.detail.id}`)}></sw-table>
        <div class="list phone-only" style="flex-direction:column" data-cust-rows>${list.map((c) => html`<a class="li" href=${`#${BASE}/${c.id}`} data-customer-row=${c.id}>
          <div class="grow"><div class="t1">${c.name}${c.customer_number ? html` · <span class="num">${c.customer_number}</span>` : nothing}</div><div class="t2">${c.address ?? ''}${c.phone ? html`${c.address ? ' · ' : nothing}<span class="num">${c.phone}</span>` : nothing}</div></div>
          <div class="rowend"><div class="t2 num">${c.open_balance !== undefined ? fmtIls(c.open_balance) : ''}</div>${beside(c)}</div></a>`)}</div>`;
    return html`<div class="page" data-water="customers" data-state=${this.st}>${head}${body}${this.segments[0] === 'new' && this.access.keeps && customersOn() ? this.renderNew() : key && !(customersOn() && this.st === 'loading') ? this.renderCard() : nothing}</div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'water-customers-page': WaterCustomersPage;
  }
}

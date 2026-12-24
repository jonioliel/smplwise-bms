/**
 * CR-023 §13 / owner decision 2 (mockup "לקוחות"): the customers list (cards, search, a new customer) and the customer card (a drawer
 * on a desktop, the whole screen on a phone): name, customer number, registration id, billing address, phone, e-mail, notes, the
 * customer's accounts and last bills, save and delete. Contact fields and the page itself need the bills permission; creating
 * and editing a customer needs the manage permission (the fields are read-only without it).
 */
import { css, html, nothing } from 'lit';
import '../components/sw-button';
import { customElement, property, state } from 'lit/decorators.js';
import { elec, elecErrorText, elecFieldErrors, type Customer } from '../api/electricity-billing';
import { energyAccess } from './access';
import { ElecBase, alertBox, n, skeleton, stateBox, type LoadState } from './elec-ui';
import { elecCss } from './styles';
import '../components/sw-sheet';
import { billsTable } from './elec-bills-table';
import { go, href, route } from './elec-routes';
import { LiveTouches, meterLive } from '../meter-control/live';
import { customersOn } from '../customer-card/switch'; // CUSTOMER-CARD-2780: the customer card, while its switch is on
import { cardHref, matchHref } from '../customer-card/routes';
import { customersOverview } from '../api/customers';
import type { CustomerRow } from '../api/generated/wire-customer-parts';
import type { ListPlace, ListRow } from '../customer-card/list-view';
import { sidesOf } from '../customer-card/model';
import { notesHidden, placesText } from '../customer-card/place-words';
import { serverDoors, type Made } from '../customer-card/door-source';
import { tr } from '../i18n/msg/electricity';
import { blankCustomerForm as blank, customerField, customerFormOf, customerFormProblems, customerMatches, customerSaveBody, withNextNumber, type CustomerForm as Form } from '../components/customer-form';

/** The addresses under the customers page that are not a customer of the bills. */
const OWN = new Set(['card', 'match']);

@customElement('elec-customers-page')
export class ElecCustomersPage extends ElecBase {
  /** METER-CONTROL-2780: drawn again when what the meters say now changes. */
  protected readonly live = new LiveTouches(this);
  /** the route segments after /customers: [] = the list, ['new'], [id] = the card */
  @property({ attribute: false }) segments: string[] = [];
  @property({ attribute: false }) params: URLSearchParams = new URLSearchParams();
  @state() private st: LoadState = 'loading';
  @state() private list: Customer[] = [];
  @state() private q = '';
  @state() private card: Customer | null = null;
  @state() private cardSt: LoadState = 'loading';
  @state() private form: Form = blank();
  @state() private errs: Record<string, string> = {};
  @state() private busy = false;
  @state() private error = '';
  @state() private confirmDel = false;
  /** CUSTOMER-CARD-2780: every customer with his places and what he owes, by the server; null while the switch is off or it is not read yet. */
  @state() private overview: CustomerRow[] | null = null;
  /** CUSTOMER-CARD-2780: how many times the form over a customer's card saved: the card under it reads again. */
  @state() private saves = 0;
  /** CUSTOMER-CARD-2780: the list as it was left, for whoever comes back to it from a customer. */
  private readonly listPlace: ListPlace = { show: 'all', query: '', page: 1 };
  private shown = '';
  private numSeq = 0;

  static styles = [elecCss, css`
    /* the card and the list take the room down to the edge of the shell */
    .linked { flex: 1; min-block-size: 0; padding-block-end: var(--sw-s-1); }
    .linked > customer-list-view, .linked > customer-card-page, .linked > customer-match-page { flex: 1 1 0; min-block-size: 0; }
  `];

  /** The bills; with the customer card on also whoever keeps the customers (shell/nav.ts infraPageNeeds). */
  private get opens(): boolean {
    const perms = energyAccess();
    return perms.bills || (customersOn() && perms.keeps);
  }
  connectedCallback() {
    super.connectedCallback();
    if (this.opens) void this.loadList();
    if (customersOn()) void Promise.all([import('../customer-card/list-view'), import('../customer-card/card-page'), import('../customer-card/match-page'), import('../customer-card/create-dialog')]).then(() => this.requestUpdate());
  }
  willUpdate(ch: Map<string, unknown>) {
    if (!ch.has('segments')) return;
    const key = this.segments[0] ?? '';
    if (key === this.shown) return;
    this.shown = key;
    this.error = '';
    this.errs = {};
    this.confirmDel = false;
    if (!key) {
      this.card = null;
    } else if (key === 'new') {
      this.card = null;
      this.cardSt = 'ready';
      this.form = blank();
      const my = ++this.numSeq; // FE5-05: a late answer must not overwrite a typed number or land in another customer's form
      void elec().nextCustomerNumber().then((no) => (this.form = withNextNumber(this.form, no, this.shown === 'new' && my === this.numSeq))).catch(() => undefined);
    } else if (!OWN.has(key)) void this.loadCard(key);
  }

  private async loadList(quiet = false) {
    if (!quiet) this.st = 'loading';
    try {
      [this.list, this.overview] = await Promise.all([elec().listCustomers(), customersOn() ? customersOverview().then((x) => x.items) : null]);
      this.st = this.list.length ? 'ready' : 'empty';
    } catch {
      this.st = 'error';
    }
  }
  private async loadCard(id: string) {
    this.cardSt = 'loading';
    try {
      const c = await elec().getCustomer(id);
      this.card = c;
      this.form = customerFormOf(c);
      this.cardSt = 'ready';
    } catch {
      this.cardSt = 'error';
    }
  }
  private close() {
    go(this.params.get('edit') === '1' && this.card ? route.customer(this.card.id) : route.customers());
  }

  /** Whether the form can be saved: the server says of a customer who may change him. */
  private get changes(): boolean {
    return energyAccess().keeps && this.card?.can_edit !== false;
  }
  private validate(): boolean {
    const text = { name: tr('צריך לכתוב שם ללקוח'), email: tr('כתובת דוא״ל לא תקינה'), customer_number: tr('מספר לקוח הוא ספרות בלבד') };
    const e: Record<string, string> = {};
    for (const k of customerFormProblems(this.form, { numberRequired: true })) e[k] = text[k];
    this.errs = e;
    return !Object.keys(e).length;
  }
  private async save() {
    if (this.busy || !this.validate()) return;
    this.busy = true;
    this.error = '';
    try {
      if (this.card) {
        this.card = await elec().updateCustomer(this.card.id, this.card.revision, customerSaveBody(this.form, this.card));
        this.saves++;
      } else {
        const c = await elec().createCustomer(customerSaveBody(this.form));
        await this.loadList();
        go(route.customer(c.id));
        return;
      }
      await this.loadList();
    } catch (e) {
      const fe = elecFieldErrors(e);
      if (Object.keys(fe).length) this.errs = fe;
      else this.error = elecErrorText(e);
    } finally {
      this.busy = false;
    }
  }
  private async removeCustomer() {
    if (!this.card || this.busy) return;
    this.busy = true;
    try {
      await elec().deleteCustomer(this.card.id, this.card.revision);
      this.confirmDel = false;
      await this.loadList();
      go(route.customers()); // never `close()`: from a customer's card it goes back to the card, and he is gone
    } catch (e) {
      this.confirmDel = false;
      this.error = elecErrorText(e);
    } finally {
      this.busy = false;
    }
  }

  private field(k: keyof Form, label: string, o: { wide?: boolean; ltr?: boolean; ph?: string; area?: boolean; ro?: boolean } = {}) {
    return customerField(k, {
      idPrefix: 'f-', label, value: this.form[k], error: this.errs[k], readonly: o.ro || !this.changes, wide: o.wide, ltr: o.ltr, area: o.area, placeholder: o.ph ?? '',
      // the notes (a textarea) keep a field error until the next save, as before; an input clears its own
      onInput: (v) => {
        this.form = { ...this.form, [k]: v };
        if (!o.area && this.errs[k]) this.errs = { ...this.errs, [k]: '' };
      },
    });
  }

  private renderCard() {
    const perms = energyAccess();
    const c = this.card;
    return html`<sw-sheet open wide solid .heading=${c ? tr('כרטיס לקוח') : tr('לקוח חדש')} data-customer-card @close=${() => this.close()}>
        <div class="col" style="gap:14px">
        ${this.cardSt === 'loading' ? skeleton(4) : this.cardSt === 'error' ? stateBox('error', 'warning', tr('לא ניתן לטעון את הלקוח'), { label: tr('נסה שוב'), run: () => void this.loadCard(this.segments[0]) }) : html`
          <div class="form">${this.field('name', tr('שם הלקוח'), { wide: true })}${this.field('customer_number', tr('מספר לקוח'), { ltr: true })}${this.field('tax_id', tr('ח.פ. / ע.מ. (לא חובה)'), { ltr: true, ph: tr('לא חובה') })}
            ${this.field('address', tr('כתובת למשלוח החשבון'), { wide: true })}${this.field('phone', tr('טלפון'), { ltr: true })}${this.field('email', tr('דוא״ל'), { ltr: true })}${c?.notes_hidden ? notesHidden() : this.field('notes', tr('הערות'), { wide: true, ph: tr('לא חובה'), area: true })}</div>
          ${c ? html`<b class="h3">${tr('קבוצות מונים')}</b>
            <div class="list" data-customer-accounts>${(c.accounts ?? []).map((a) => html`<a data-content class="li" href=${href.account(a.id)}><div class="grow"><div class="t1">${a.name}</div></div></a>`)}${c.accounts?.length ? nothing : html`<div class="mut">${tr('אין קבוצות מונים ללקוח')}</div>`}</div>
            ${meterLive()?.customer(c.id)}
            ${c.bills?.length ? html`<b class="h3">${tr('חשבונות אחרונים')}</b>${billsTable(c.bills.slice(0, 4), { phone: true })}` : nothing}` : nothing}
          ${c && perms.keeps && customersOn() && this.overview?.some((r) => !r.id && r.energy_customer_id === c.id) ? html`<p class="mut" style="margin:0" data-to-match>${tr('הלקוח עוד לא מקושר ליחידה.')} <a href=${matchHref()}>${tr('למסך ההתאמה')}</a></p>` : nothing}
          ${this.error ? alertBox('err', this.error) : nothing}
          ${this.changes ? html`<div class="row"><sw-button variant="primary" data-save ?disabled=${this.busy} @click=${() => void this.save()}>${tr('שמירה')}</sw-button><span class="sp"></span>${c && perms.manage ? html`<sw-button variant="danger" data-delete @click=${() => (this.confirmDel = true)}>${tr('מחיקת לקוח')}</sw-button>` : nothing}</div>` : nothing}`}
        <elec-dialog heading=${tr('מחיקת לקוח')} ?open=${this.confirmDel} data-dialog="delete-customer" @close=${() => (this.confirmDel = false)}>
          <div>${tr('הלקוח יימחק. חשבונות שהונפקו שומרים עותק של פרטיו.')}</div>
          ${customersOn() ? html`<div data-delete-places>${tr('הרישום שלו ביחידות מסתיים, אלא אם רשומים אצלו דיירים: אז הוא נשאר הלקוח שלהם, בלי קבוצות מונים.')}</div>` : nothing}
          <sw-button variant="danger" slot="actions" data-confirm ?disabled=${this.busy} @click=${() => void this.removeCustomer()}>${tr('מחיקה')}</sw-button>
          <sw-button slot="actions" @click=${() => (this.confirmDel = false)}>${tr('ביטול')}</sw-button>
        </elec-dialog>
        </div>
      </sw-sheet>`;
  }

  /** CUSTOMER-CARD-2780: the customers of the bills as they always were, each with his place and what he owes, and the customers who have no account yet. */
  private rows(): ListRow[] {
    const mine = new Map(this.list.map((c) => [c.id, c]));
    return (this.overview ?? []).map((r) => {
      const c = r.energy_customer_id ? mine.get(r.energy_customer_id) : undefined;
      return { key: r.energy_customer_id ?? r.id ?? '', company: r.kind === 'company', name: r.name, number: c?.customer_number ?? '', phone: c?.phone ?? '', email: c?.email ?? '', accounts: c ? c.account_count : null,
        where: placesText(r.places), owes: r.bills ? Number(r.bills.to_pay) : null, late: !!r.bills?.late, sides: r.bills ? sidesOf(r.bills) : {}, href: cardHref(r.id ?? '', r.energy_customer_id) };
    });
  }
  /** After a turnover from the form of a new customer: the card of whoever came in. */
  private goToNext(id: string) {
    const billing = this.overview?.find((r) => r.id === id)?.energy_customer_id;
    go(billing ? route.customer(billing) : id ? `${route.customers()}/card/${id}` : route.customers());
  }
  private linked() {
    const [key, id] = this.segments;
    const phone = this.phone;
    const keeps = energyAccess().keeps;
    if (key === 'match') return html`<customer-match-page back=${href.customers()} .numbers=${new Map(this.list.map((c) => [c.id, c.customer_number]))} @customers-changed=${() => void this.loadList(true)}></customer-match-page>`;
    const own = key === 'card' ? id : this.overview?.find((r) => r.energy_customer_id === key)?.id;
    const edit = this.params.get('edit') === '1';
    if (own) return html`<customer-card-page customerId=${own} .version=${this.saves} add=${this.params.get('add') ?? ''} back=${href.customers()} backLabel=${tr('כל הלקוחות')} @customer-apart=${() => { go(`${route.customers()}/card/${own}`); void this.loadList(true); }} @customers-changed=${() => void this.loadList(true)}></customer-card-page>${edit ? this.renderCard() : nothing}`;
    const list = this.st === 'loading' ? skeleton(5) : this.st === 'error' ? stateBox('error', 'warning', tr('לא ניתן לטעון את הלקוחות'), { label: tr('נסה שוב'), run: () => void this.loadList() })
      : html`<customer-list-view .layout=${phone ? 'phone' : 'wide'} .rows=${this.rows()} .kept=${this.listPlace} match=${keeps ? matchHref() : ''} create=${keeps ? `#${route.customers()}/new` : ''}></customer-list-view>`;
    if (key === 'new' && keeps) {
      return html`${list}<customer-create-dialog open door="electricity" .source=${serverDoors} .layout=${phone ? 'phone' : 'wide'} @close=${() => go(route.customers())}
        @saved=${(e: CustomEvent<{ made: Made }>) => { void this.loadList(true).then(() => go(route.customer(e.detail.made.id))); }}
        @turned=${(e: CustomEvent<{ id: string }>) => { void this.loadList(true).then(() => this.goToNext(e.detail.id)); }}></customer-create-dialog>`;
    }
    return html`${list}${key && this.st !== 'loading' ? this.renderCard() : nothing}`; // one who was not matched yet: the form he always had
  }

  render() {
    const perms = energyAccess();
    if (this.opens && customersOn()) return html`<div class="page linked" data-elec="customers" data-state=${this.st}>${this.linked()}</div>`;
    if (!this.opens) return html`<div class="page" data-elec="customers" data-state="forbidden">${stateBox('forbidden', 'lock', tr('אין הרשאה ללקוחות'))}</div>`;
    const list = this.list.filter((c) => customerMatches(c, this.q));
    let body;
    if (this.st === 'loading') body = skeleton(5);
    else if (this.st === 'error') body = stateBox('error', 'warning', tr('לא ניתן לטעון את הלקוחות'), { label: tr('נסה שוב'), run: () => void this.loadList() });
    else if (this.st === 'empty') body = stateBox('empty', 'user', tr('אין לקוחות עדיין'), perms.keeps ? { label: tr('+ לקוח חדש'), primary: true, run: () => go(`${route.customers()}/new`) } : undefined);
    else if (!list.length) body = stateBox('empty', 'search', tr('לא נמצאו לקוחות'));
    else
      body = html`<div class="grid-cards" data-elec-list>${list.map((c) => html`<div class="card" data-customer-row=${c.id}>
        <div class="row" style="flex-wrap:nowrap"><div class="chip c-acc nodot" style="inline-size:36px;block-size:36px;justify-content:center;padding:0" aria-hidden="true">${c.name.slice(0, 2)}</div><div style="min-inline-size:0"><a class="rowlink h3" href=${href.customer(c.id)}>${c.name}</a><div class="mut">${tr('מספר לקוח')} ${n(c.customer_number)}</div></div></div>
        <dl class="kv" style="margin-block-start:10px"><dt>${tr('קבוצות מונים')}</dt><dd>${c.account_count}</dd>${c.phone ? html`<dt>${tr('טלפון')}</dt><dd>${n(c.phone)}</dd>` : nothing}${c.email ? html`<dt>${tr('דוא״ל')}</dt><dd>${n(c.email)}</dd>` : nothing}</dl></div>`)}</div>`;
    return html`<div class="page" data-elec="customers" data-state=${this.st}>
      <div class="row"><input type="search" data-search aria-label=${tr('חיפוש לקוח')} placeholder=${tr('חיפוש לקוח')} .value=${this.q} @input=${(e: Event) => (this.q = (e.target as HTMLInputElement).value)} /><span class="sp"></span>
        ${perms.keeps ? html`<a class="btn pri ${this.phone ? 'sm' : ''}" data-new-customer href=${`#${route.customers()}/new`}>${tr('+ לקוח חדש')}</a>` : nothing}</div>
      ${body}
      ${this.segments[0] ? this.renderCard() : nothing}
    </div>`;
  }
}
declare global {
  interface HTMLElementTagNameMap {
    'elec-customers-page': ElecCustomersPage;
  }
}

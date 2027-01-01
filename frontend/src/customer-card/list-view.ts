import { css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-avatar';
import '../components/sw-icon';
import '../components/sw-segmented';
import { elecCss } from '../electricity/styles';
import { residentsCss } from '../tenants/residents-styles';
import { tr } from '../i18n/msg/customer-card';
import { CustomerScreen } from './base';
import { customerCss } from './styles';
import type { Sides } from './model';
import { money, sidesText } from './words';

type Show = 'all' | 'free' | 'debt';

/** One customer of the list, ready to draw. */
export interface ListRow {
  key: string;
  company: boolean;
  name: string;
  number: string;
  phone: string;
  email: string;
  /** null: a customer without an account yet. */
  accounts: number | null;
  /** Where he is today, in words ('' : not tied to a unit). */
  where: string;
  /** null: the reader may not see what is owed. */
  owes: number | null;
  late: boolean;
  /** What is to refund or to add of paid bills that were corrected; nothing for most customers. */
  sides?: Sides;
  href: string;
}

/** What the list was showing. Kept by its page while a customer is open, never in the address: what is typed in the search is a name. */
export interface ListPlace {
  show: Show;
  query: string;
  /** The first row of the page he left. */
  first: number;
  /** The tallest rows it has drawn: with them a page holds the same customers when he comes back. */
  tallest?: Map<string, { width: number; height: number }>;
}

/**
 * CUSTOMER-CARD-2780 `<customer-list-view>`: the customers page of the electricity (electricity/elec-customers.ts: the same search, key and
 * cards) with what the link adds to it - where each customer is, what is left to pay, who is not tied to a unit yet, and the matching. The
 * cards come by pages instead of a page that scrolls.
 */
@customElement('customer-list-view')
export class CustomerListView extends CustomerScreen {
  @property({ attribute: false }) rows: readonly ListRow[] = [];
  /** Addresses of the matching and of a new customer ('' : not for this reader). */
  @property() match = '';
  @property() create = '';
  @property({ attribute: false }) kept?: ListPlace;
  @state() private show: Show = 'all';
  @state() private query = '';

  static styles = [residentsCss, elecCss, customerCss, css`
    /* wider than its cards by their shadow, which the edge would cut */
    :host { display: flex; flex-direction: column; gap: var(--sw-s-3); min-block-size: 0; inline-size: auto; margin-inline: calc(-1 * var(--sw-s-3)); padding-inline: var(--sw-s-3); }
    .row { flex: none; }
    .fit { overflow: clip; overflow-clip-margin: var(--sw-s-3); }
    :host([data-layout='wide']) .fit, :host([data-layout='mid']) .fit { display: grid; grid-template-columns: repeat(auto-fill, minmax(max(14rem, (100% - 2 * var(--sw-s-3)) / 3.1), 1fr)); gap: var(--sw-s-3); align-content: start; }
    .cust { padding-block: var(--sw-s-3); }
    /* an amount that leaves no room for the name goes under it */
    .cust .row { flex-wrap: wrap; }
    .cust .first { inline-size: 2.25rem; block-size: 2.25rem; justify-content: center; padding: 0; flex: none; }
    .cust .who { flex: 1 1 6em; min-inline-size: 0; }
    /* a name that does not fit loses its end, also a Hebrew one in an English page; the number under it is never cut */
    .cust .rowlink { display: block; min-block-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: -webkit-match-parent; text-align: match-parent; }
    .cust .mut { overflow-wrap: anywhere; }
    .cust .kv { margin-block-start: var(--sw-s-2); gap: var(--sw-s-1) var(--sw-s-3h); }
    .cust .kv dd { min-inline-size: 0; overflow-wrap: anywhere; }
    .cust .kv .ways { display: flex; flex-wrap: wrap; gap: 0 var(--sw-s-3); }
    .cust .kv .tel { white-space: nowrap; }
    .cust .kv .mail { min-inline-size: 0; }
    .cust .kv .mail:not(:first-child) { font-weight: var(--sw-fw-regular); color: var(--sw-text-2); }
    .cust .kv .chip { padding-block: 0; min-block-size: 0; line-height: inherit; }
    .cust .owes { flex: none; align-self: flex-start; margin-inline-start: auto; font-weight: var(--sw-fw-bold); color: var(--sw-heading); font-variant-numeric: tabular-nums; }
    .cust .sides { flex: 1 0 100%; display: flex; flex-wrap: wrap; justify-content: flex-end; column-gap: var(--sw-s-3); font-size: var(--sw-fs-sm); color: var(--sw-text-2); font-variant-numeric: tabular-nums; }
    .cust .owes.late { color: var(--sw-danger-text); }
    :host([data-layout='phone']) .cust { padding: var(--sw-s-2) var(--sw-s-3); }
    :host([data-layout='phone']) .cust .owes { align-self: center; }
    :host([data-layout='phone']) input { flex: 1; min-inline-size: 0; }
    /* a phone has no room for a hint over a cut name: everything of a row is whole, in as many lines as it takes */
    :host([data-layout='phone']) .cust .rowlink { white-space: normal; overflow: visible; overflow-wrap: anywhere; line-height: 1.3; }
    /* the narrowest phones: the filter and the matching stay on one line, its icon alone */
    @media (max-width: 24em) { :host([data-layout='phone']) .say { display: none; } }
    .more { display: flex; flex-wrap: wrap; gap: 0 var(--sw-s-3); margin-block-start: var(--sw-s-1); font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .more > * { min-inline-size: 0; overflow-wrap: anywhere; }
  `];

  protected willUpdate(changed: Map<string, unknown>) {
    if (!changed.has('kept') || !this.kept) return;
    this.show = this.kept.show;
    this.query = this.kept.query;
    this.tallest = this.kept.tallest ??= this.tallest;
    super.goTo('customers', this.kept.first);
  }

  protected goTo(id: string, first: number) {
    super.goTo(id, first);
    if (this.kept) Object.assign(this.kept, { show: this.show, query: this.query, first });
  }

  private shown(): ListRow[] {
    const q = this.query.trim().toLowerCase();
    return this.rows.filter((c) => (this.show === 'free' ? !c.where : this.show === 'debt' ? (c.owes ?? 0) > 0 : true) && (!q || `${c.name} ${c.number} ${c.where}`.toLowerCase().includes(q)));
  }

  private row(c: ListRow) {
    const phone = this.layout === 'phone';
    const free = html`<span class="chip c-warn nodot">${tr('לא משויך ליחידה')}</span>`;
    return html`<div class="card cust" role="listitem" data-customer-row=${c.key}>
      <div class="row">${c.company ? html`<span class="face first" aria-hidden="true"><sw-icon name="building" size="18"></sw-icon></span>` : html`<sw-avatar class="first" decorative name=${c.name} size="36"></sw-avatar>`}
        <div class="who"><a class="rowlink h3" dir="auto" title=${c.name} href=${c.href}>${c.name}</a>
          <div class="mut">${phone ? c.where || tr('לא משויך ליחידה') : c.number ? html`${tr('מספר לקוח')} <bdi>${c.number}</bdi>` : tr('בלי מספר')}</div></div>
        ${c.owes ? html`<bdi class="owes ${c.late ? 'late' : ''}" title=${c.late ? tr('לתשלום, חלק באיחור') : tr('לתשלום')}>${money(c.owes)}</bdi>` : nothing}${c.sides && sidesText(c.sides).length ? html`<div class="sides" data-difference>${sidesText(c.sides).map((x) => html`<span>${x}</span>`)}</div>` : nothing}</div>
      ${phone ? html`<div class="more"><span>${c.number ? tr('לקוח {n}', { n: c.number }) : tr('בלי מספר')}</span><span>${tr('קבוצות מונים')} <bdi>${c.accounts ?? 0}</bdi></span>${c.phone ? html`<span><bdi>${c.phone}</bdi></span>` : nothing}${c.email ? html`<span><bdi>${c.email}</bdi></span>` : nothing}</div>` : html`<dl class="kv"><dt>${tr('יחידה')}</dt><dd title=${c.where}>${c.where || free}</dd>
        <dt>${tr('קבוצות מונים')}</dt><dd>${c.accounts ?? 0}</dd>
        ${c.phone || c.email ? html`<dt>${c.phone ? tr('טלפון') : tr('דוא״ל')}</dt><dd class="ways">${c.phone ? html`<bdi class="tel">${c.phone}</bdi>` : nothing}${c.email ? html`<span class="mail"><bdi>${c.email}</bdi></span>` : nothing}</dd>` : nothing}</dl>`}</div>`;
  }

  render() {
    const free = this.rows.filter((c) => !c.where).length;
    const debts = this.rows.some((c) => c.owes !== null);
    const rows = this.shown();
    const phone = this.layout === 'phone';
    const options = [{ value: 'all', label: tr('הכול') }, ...(debts ? [{ value: 'debt', label: tr('עם חוב') }] : []), { value: 'free', label: free ? tr('בלי יחידה ({n})', { n: free }) : tr('בלי יחידה') }];
    const filter = html`<sw-segmented class="turn" size="sm" label=${tr('סינון')} .options=${options} .value=${this.show}
      @change=${(e: CustomEvent<{ value: string }>) => { this.show = e.detail.value as Show; this.goTo('customers', 0); }}></sw-segmented>`;
    const match = this.match ? html`<a class="btn ${phone ? 'sm' : ''}" data-open-match aria-label=${tr('התאמה לדיירים')} href=${this.match}><sw-icon name="link" size="16"></sw-icon><span class="say">${phone ? tr('התאמה') : tr('התאמה לדיירים')}</span></a>` : nothing;
    return html`<div class="row"><input type="search" data-search aria-label=${tr('חיפוש לקוח')} placeholder=${tr('חיפוש לקוח')} .value=${this.query} @input=${(e: Event) => { this.query = (e.target as HTMLInputElement).value; this.goTo('customers', 0); }} />
        ${phone ? nothing : html`${filter}<span class="sp"></span>${match}`}
        ${this.create ? html`<a class="btn pri ${phone ? 'sm' : ''}" data-new-customer href=${this.create}>${tr('+ לקוח חדש')}</a>` : nothing}</div>
      ${phone ? html`<div class="row">${filter}<span class="sp"></span>${match}</div>` : nothing}
      ${rows.length ? this.list('customers', rows, (c) => this.row(c)) : this.nothingHere('users', this.rows.length ? tr('אין לקוחות שמתאימים לחיפוש.') : tr('אין עדיין לקוחות. לקוח שנוצר כאן יופיע גם במסך הדיירים והעסקים.'))}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'customer-list-view': CustomerListView;
  }
}

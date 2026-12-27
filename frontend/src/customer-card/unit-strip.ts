import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-avatar';
import '../components/sw-icon';
import { describeError } from '../api/client';
import { unitCustomer } from '../api/customers';
import type { CustomerHead, UnitCustomer } from '../api/generated/wire-customer-parts';
import { residentsCss } from '../tenants/residents-styles';
import { tr } from '../i18n/msg/customer-card';
import { seesMeters } from './meters-access';
import { meterHref } from './routes';
import { turnoverDialog, turnoverIcon, turnoverKey } from './turnover';
import { day, money, monthBrief, own, whole } from './words';

/**
 * CUSTOMER-CARD-2780 `<customer-unit-strip>`: the customer of a unit, over the residents of that unit (tenants/tenants-residents.ts) - who he is,
 * what he owes, his last consumption and his meter, the way to his card, and who held the unit before. It only adds: the residents and every
 * action on them stay as they were. When the resident's card below would lose a row it gives way and shrinks to one line.
 */
@customElement('customer-unit-strip')
export class CustomerUnitStrip extends LitElement {
  @property() unitId = '';
  /** Where a customer's card opens, by his id. */
  @property({ attribute: false }) hrefOf: (id: string) => string = () => '';
  @property({ type: Boolean, reflect: true }) tight = true;
  /** The customer of the unit who is being replaced. */
  @state() private turning = '';
  @state() private data: UnitCustomer | null = null;
  @state() private error = '';
  private seq = 0;
  private ro?: ResizeObserver;
  private mo?: MutationObserver;
  private frame = 0;
  private seen: ShadowRoot | null = null;
  private number: Element | null = null;
  /** The height it takes with everything in it, once it was drawn that way for this unit and this width. */
  private full = 0;
  private wide = 0;
  private turn = 0;

  static styles = [residentsCss, css`
    :host { flex: none; inline-size: auto; }
    .who { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: var(--sw-s-2) var(--sw-s-3); padding: var(--sw-s-3) var(--sw-s-3h); border-radius: var(--sw-r-md); background: var(--sw-accent-soft); }
    .face { display: grid; place-items: center; inline-size: var(--sw-s-10); block-size: var(--sw-s-10); border-radius: 50%; background: var(--sw-surface); color: var(--sw-accent-text); }
    .nm { min-inline-size: 0; line-height: 1.3; }
    .nm small { display: block; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .nm b { display: block; font-size: var(--sw-fs-md); color: var(--sw-heading); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    /* a figure is never cut: one that needs more than its share takes it, and what has no room beside it goes to the next line */
    dl { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: var(--sw-s-2); margin: 0; }
    dl > div { flex: 1 1 calc(var(--sw-s-10) * 2.6); }
    /* a meter has a free name: a line of its own, and a second one when it is long */
    dl > .of-meter { flex-basis: 100%; display: flex; align-items: baseline; gap: var(--sw-s-2); min-inline-size: 0; }
    .of-meter dt { flex: none; }
    .of-meter dd { min-inline-size: 0; overflow: hidden; white-space: normal; overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
    .turn { grid-column: 1 / -1; display: flex; justify-content: flex-end; }
    .who sw-avatar { background: var(--sw-surface); border-radius: 50%; }
    dt { font-size: var(--sw-fs-sm); color: var(--sw-text-2); overflow-wrap: anywhere; }
    dd { margin: 0; font-weight: var(--sw-fw-semibold); color: var(--sw-heading); white-space: nowrap; }
    dd.late { color: var(--sw-danger-text); }
    a.link { color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); text-decoration: none; }
    .before { flex: none; margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    :host { gap: var(--sw-s-1h); }
    .line { background: var(--sw-accent-soft); color: inherit; text-decoration: none; padding-block: var(--sw-s-1h); }
    .line sw-icon { flex: none; color: var(--sw-accent-text); }
    .lines { display: flex; flex-wrap: wrap; gap: var(--sw-s-1h); min-inline-size: 0; }
    .one { display: flex; align-items: center; gap: var(--sw-s-1h); flex: none; min-inline-size: 0; }
    .lines .one { flex: 1 1 calc(50% - var(--sw-s-1h)); }
    .one .line { flex: 1; min-inline-size: 0; }
    .swap { flex: none; }
    .line .sum { flex: none; font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    .line .sum.late { color: var(--sw-danger-text); }
    a.line:focus-visible { outline-offset: calc(-1 * var(--sw-focus-w)); }
    @media (max-width: 56.1875em) { a.line, .who .pill, .swap { min-block-size: var(--sw-touch-desktop); box-sizing: border-box; } }
  `];

  connectedCallback() {
    super.connectedCallback();
    this.ro = new ResizeObserver(() => void this.fit()); // after the layout and before the paint
    this.mo = new MutationObserver(() => this.plan());
    if (this.parentElement) {
      this.ro.observe(this.parentElement);
      this.mo.observe(this.parentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-reading'] });
    }
  }

  disconnectedCallback() {
    this.ro?.disconnect();
    this.mo?.disconnect();
    cancelAnimationFrame(this.frame);
    super.disconnectedCallback();
  }

  protected willUpdate(changed: Map<string, unknown>) {
    if (changed.has('unitId')) void this.load();
  }

  protected updated() {
    this.plan();
  }

  private async load() {
    const mine = ++this.seq;
    this.data = null;
    this.error = '';
    this.full = 0;
    this.tight = true; // a line until its height is known
    this.turning = '';
    if (!this.unitId) return;
    try {
      const data = await unitCustomer(this.unitId);
      if (mine === this.seq) this.data = data;
    } catch (e) {
      if (mine === this.seq) this.error = describeError(e);
    }
  }

  private plan() {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => void this.fit());
  }

  /** Everything, while the resident's card below keeps all its rows; else one line. */
  private async fit() {
    const turn = ++this.turn;
    const inside = this.parentElement?.querySelector('tenants-resident-card')?.shadowRoot ?? null;
    if (inside && inside !== this.seen) this.mo?.observe(inside, { childList: true, subtree: true }); // his phones and dates come after his name
    this.seen = inside;
    const number = inside?.querySelector('new-number-bills') ?? null;
    if (number && number !== this.number) { // the row of the earlier bills is drawn after a reading of its own, and an error can stand there without it
      this.ro?.observe(number);
      if (number.shadowRoot) this.mo?.observe(number.shadowRoot, { childList: true, subtree: true });
    }
    this.number = number;
    const card = inside?.querySelector<HTMLElement>('.rcard');
    if (!this.data?.customer || !this.offsetHeight) return;
    const wide = Math.round(this.getBoundingClientRect().width);
    if (wide !== this.wide) this.full = 0; // at another width it takes other lines
    this.wide = wide;
    if (!this.tight) this.full = this.getBoundingClientRect().height;
    if (!card) { // nobody lives there: everything; the residents are still being read: a line, so nothing jumps under a pointer
      if (!this.parentElement?.querySelector('sw-state-panel[state="loading"]')) this.tight = false;
      return;
    }
    if (Number(inside?.host instanceof HTMLElement ? inside.host.dataset.fit : 0) > 0) { // LOW-SCREEN-CUTS-2810: his card is already short of room
      this.tight = true;
      return;
    }
    // UNIT-STRIP-ONE-FRAME-2820: his phones, or the row of the earlier bills, are still being read and will take room: it does not open to close again
    if (this.tight && inside?.host.hasAttribute('data-reading')) return;
    // UNIT-STRIP-RESTLESS-2810: what the card takes, with its margins and its fractions of a pixel, and one pixel to spare for the rounding of its own
    // measure. The line opens only where the card then stays whole, so one height has one answer; they used to open and close in turn in every frame.
    const px = (v: string) => Number.parseFloat(v) || 0;
    // what has no box of its own gives its place to what is inside it; a row that is not drawn takes no gap
    const rows = ([...card.children] as HTMLElement[]).flatMap((r) => (getComputedStyle(r).display === 'contents' ? [...(r.shadowRoot ?? r).children] as HTMLElement[] : [r]))
      .filter((r) => r.getClientRects().length);
    const look = getComputedStyle(card);
    const needs = rows.reduce((sum, r) => {
      const { marginTop, marginBottom } = getComputedStyle(r);
      return sum + (r.scrollHeight > r.clientHeight + 1 ? r.scrollHeight : r.getBoundingClientRect().height) + px(marginTop) + px(marginBottom);
    }, px(look.paddingTop) + px(look.paddingBottom) + px(look.rowGap) * Math.max(0, rows.length - 1));
    const room = card.getBoundingClientRect().height + this.getBoundingClientRect().height - needs;
    const spare = this.tight ? 1 : 0; // a pixel between opening and closing
    if (!this.full) {
      // drawn whole once, to know what it takes, and closed again before the paint where it has no room
      this.tight = false;
      await this.updateComplete;
      if (turn !== this.turn || !this.isConnected) return;
      this.full = this.getBoundingClientRect().height;
    }
    this.tight = room < this.full + spare;
  }

  private figures(d: UnitCustomer) {
    const meter = d.meters[0];
    const c = d.customer;
    const power = d.use.power;
    return html`<dl>
      ${d.bills ? html`<div><dt>${d.bills.late ? tr('לתשלום, חלק באיחור') : tr('לתשלום')}</dt><dd class=${d.bills.late ? 'late' : ''} data-owed><bdi>${money(d.bills.to_pay)}</bdi></dd></div>
        ${d.bills.to_refund ? html`<div data-difference><dt>${tr('להחזר')}</dt><dd><bdi>${money(d.bills.to_refund)}</bdi></dd></div>` : nothing}${d.bills.to_add ? html`<div data-difference><dt>${tr('מתוכם להשלמה')}</dt><dd><bdi>${money(d.bills.to_add)}</bdi></dd></div>` : nothing}
        ${d.bills.refund_marked ? html`<div data-difference><dt>${tr('להחזר, סומן כשולם')}</dt><dd><bdi>${money(d.bills.refund_marked)}</bdi></dd></div>` : nothing}${d.bills.paid_voided ? html`<div data-difference><dt>${tr('סומן כשולם ובוטל')}</dt><dd><bdi>${money(d.bills.paid_voided)}</bdi></dd></div>` : nothing}
        <div><dt>${tr('חשבונות פתוחים')}</dt><dd>${d.bills.open}</dd></div>` : nothing}
      ${power ? html`<div><dt>${tr('חשמל, {month}', { month: monthBrief(power.ends_on) })}</dt><dd>${whole(power.amount)} ${tr('קוט״ש')}</dd></div>` : nothing}
      ${meter ? html`<div class="of-meter"><dt>${d.meters.length > 1 ? tr('מונים, {n}', { n: d.meters.length }) : tr('מונה')}</dt><dd>${seesMeters(meter.utility) ? html`<a class="link" data-meter href=${meterHref(meter, c?.billing?.id)} title=${tr('לדף המונה "{meter}"', { meter: meter.name })}>${meter.name}</a>` : html`<span title=${meter.name}>${meter.name}</span>`}</dd></div>` : nothing}
    </dl>`;
  }

  private earlier(d: UnitCustomer) {
    const b = d.before;
    return b ? html`<p class="before" data-before title=${b.name}>${b.starts_on ? tr('לפני כן: {name}, {from} עד {to}', { name: own(b.name), from: day(b.starts_on), to: day(b.ends_on) }) : tr('לפני כן: {name}, עד {to}', { name: own(b.name), to: day(b.ends_on) })}</p>` : nothing;
  }

  render() {
    const d = this.data;
    if (this.error) return html`<div class="well" role="status"><sw-icon name="warning" size="16"></sw-icon><div class="tx"><small title=${this.error}>${tr('הלקוח של היחידה לא נטען')}</small></div>
      <button type="button" class="pill mini" @click=${() => void this.load()}>${tr('לנסות שוב')}</button></div>`;
    if (!d) return html`<div class="well" aria-busy="true"><div class="tx"><small>${tr('טוען את הלקוח של היחידה')}</small></div></div>`;
    const c = d.customer;
    if (!c) return html`<div class="well" data-no-customer><sw-icon name="user" size="16"></sw-icon><div class="tx"><small>${tr('אין לקוח ביחידה הזו')}</small></div></div>${this.earlier(d)}`;
    const { also } = d;
    return html`${this.tight ? html`<div class="lines">${this.line(c, also.length ? '' : 'sum')}${also.map((x) => this.line(x))}</div>`
      : html`<section class="who" data-customer=${c.id} aria-label=${tr('הלקוח של היחידה')}>
        ${c.kind === 'company' ? html`<span class="face" aria-hidden="true"><sw-icon name="building" size="20"></sw-icon></span>` : html`<sw-avatar decorative name=${c.name} size="40"></sw-avatar>`}
        <div class="nm"><small>${c.billing ? tr('הלקוח של היחידה · לקוח {n}', { n: c.billing.customer_number }) : tr('הלקוח של היחידה')}</small><b title=${c.name}>${c.name}</b></div>
        <a class="pill" href=${this.hrefOf(c.id)}>${tr('לכרטיס הלקוח')}</a>${this.figures(d)}
        ${d.turns.includes(c.id) ? html`<div class="turn">${turnoverKey(() => (this.turning = c.id), true)}</div>` : nothing}</section>${also.map((x) => this.line(x, 'also'))}${this.earlier(d)}`}
      ${turnoverDialog({ unitId: this.unitId, customerId: this.turning, close: (end) => {
        this.turning = '';
        if (!end) return;
        void this.load();
        this.dispatchEvent(new CustomEvent('customer-turned', { bubbles: true, composed: true }));
      } })}`;
  }

  /** A customer in one line: the way to his card, what he owes when he is the only one, and replacing him. */
  private line(c: CustomerHead, show: '' | 'sum' | 'also' = '') {
    const bills = show === 'sum' ? this.data?.bills : null;
    return html`<div class="one"><a class="well line" href=${this.hrefOf(c.id)} data-customer=${c.id} title=${tr('לכרטיס הלקוח של {name}', { name: c.name })}><sw-icon name=${c.kind === 'company' ? 'building' : 'user'} size="18"></sw-icon>
      <div class="tx"><b>${c.name}</b>${show === 'also' ? html`<small>${c.billing ? tr('גם ביחידה הזו · לקוח {n}', { n: c.billing.customer_number }) : tr('גם ביחידה הזו')}</small>` : nothing}</div>
      ${bills ? html`<span class="sum ${bills.late ? 'late' : ''}">${bills.to_refund && !Number(bills.to_pay) ? tr('להחזר {sum}', { sum: money(bills.to_refund) }) : tr('לתשלום {sum}', { sum: money(bills.to_pay) })}</span>` : nothing}<sw-icon name="chevron" size="16"></sw-icon></a>
      ${this.data?.turns.includes(c.id) ? turnoverIcon(c.name, () => (this.turning = c.id)) : nothing}</div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'customer-unit-strip': CustomerUnitStrip;
  }
}

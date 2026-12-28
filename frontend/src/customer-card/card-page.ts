import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-icon';
import '../components/sw-state-panel';
import './card-changes';
import './card-corrections';
import './card-view';
import { ApiError, describeError } from '../api/client';
import { turnovers } from '../api/customer-turnover';
import { customerCard, customerParts, openBilling, patchCustomer } from '../api/customers';
import type { Turnover } from '../api/generated/wire-customer-turnover';
import type { CustomerCard } from '../api/generated/wire-customers';
import type { CustomerParts } from '../api/generated/wire-customer-parts';
import { billsAccess, billsOpen, mayDraft } from '../electricity/access';
import { turnoverDialog } from './turnover';
import { href } from '../electricity/elec-routes';
import { onRouteChange, parseRoute, pushRoute, replaceRoute } from '../router';
import { residentsCss } from '../tenants/residents-styles';
import { waterAccess, waterZone } from '../water/access';
import { zonedDayKey } from '../water/zone-time';
import { tr } from '../i18n/msg/customer-card';
import type { Layout } from './base';
import type { CardChange } from './card-changes';
import type { CardCorrection } from './card-corrections';
import { leftOver, leftOverCss, type LeftOverAnswer } from './left-over';
import type { Customer } from './model';
import { billHref } from './routes';
import { asksResidentView, residentView, type CustomerResidentView } from './resident-view';
import { customerFrom } from './source';
import type { TurnStep } from './turned-row';

/**
 * CUSTOMER-CARD-2780 `<customer-card-page>`: one customer's card in the product, by the customer's own id - in the customers page of the
 * electricity and in the residents' screen. Reads the customer and what the other modules keep about him, draws `<customer-card-view>`, and
 * opens what is changed from it.
 */
@customElement('customer-card-page')
export class CustomerCardPage extends LitElement {
  @property() customerId = '';
  /** Where back goes, and what it is called. */
  @property() back = '';
  @property() backLabel = '';
  /** The form of the bills' own fields, when the screen around this card has one (the water's); otherwise the electricity's. */
  @property() form = '';
  /** `unit`: opens on choosing a unit (from the matching). */
  @property() add = '';
  /** Another number: his details were saved outside this page, and it reads them again. */
  @property({ type: Number }) version = 0;
  @state() private card: CustomerCard | null = null;
  @state() private parts: CustomerParts | null = null;
  @state() private customer: Customer | null = null;
  @state() private layout: Layout = 'wide';
  @state() private change: CardChange = '';
  @state() private correct: CardCorrection = '';
  /** The unit whose customer is being replaced, as it was when the dialog opened. */
  @state() private turning = '';
  /** The window opens on the question before the undo of a turnover that was made before. */
  private undoing = false;
  /** CUSTOMERS-2790: the places of his that passed on. Without the answer the card is as it was. */
  @state() private turns: readonly Turnover[] = [];
  /** CUSTOMER-CARD-RESIDENT-VIEW-2810: what the residents' app shows his people. The card does not wait for it. */
  @state() private view: CustomerResidentView | null = null;
  @state() private viewLost = false;
  @state() private error = '';
  @state() private gone = false;
  @state() private problem = '';
  @state() private deciding = false;
  private billing = false;
  /** The part that is open on a phone, or the pair on a tablet. In the address (`?part=`): Back closes it, and whoever comes back from a
   * bill is where he was. */
  @state() private shown = '';
  /** The part was opened from this card, so the card is one step back. */
  private opened = false;
  private seq = 0;
  private viewSeq = 0;
  private ro?: ResizeObserver;
  private stopRoute?: () => void;

  static styles = [residentsCss, leftOverCss, css`
    :host { flex: 1 1 0; contain: size; gap: var(--sw-s-2); }
    .back { align-self: flex-start; flex: none; }
    .err { margin: 0; color: var(--sw-danger-text); flex: none; }
    customer-card-view { flex: 1; min-block-size: 0; }
  `];

  connectedCallback() {
    super.connectedCallback();
    this.ro = new ResizeObserver(([e]) => {
      const w = e?.contentRect.width ?? 0;
      if (w) this.layout = w < 640 ? 'phone' : w < 1080 ? 'mid' : 'wide';
    });
    this.ro.observe(this);
    this.stopRoute = onRouteChange(({ params }) => {
      this.shown = params.get('part') ?? '';
      if (!this.shown) this.opened = false;
    });
  }

  disconnectedCallback() {
    this.ro?.disconnect();
    this.stopRoute?.();
    super.disconnectedCallback();
  }

  protected willUpdate(changed: Map<string, unknown>) {
    if (changed.has('customerId')) {
      this.card = this.parts = this.customer = null;
      this.turning = '';
      this.correct = '';
      this.turns = [];
      this.view = null;
      this.viewLost = false;
      void this.load();
    } else if (changed.has('version')) void this.load();
  }

  private async load(card?: CustomerCard) {
    const mine = ++this.seq;
    this.error = '';
    this.gone = false;
    if (!this.customerId) return;
    void this.readView();
    try {
      const [c, parts, turns] = await Promise.all([card ?? customerCard(this.customerId), customerParts(this.customerId), turnovers().list(this.customerId).catch(() => [])]);
      if (mine !== this.seq) return;
      const first = !this.card;
      this.card = c;
      this.parts = parts;
      this.turns = turns;
      this.customer = customerFrom(c, parts);
      if (this.add === 'unit' && first && parts.can.places) this.change = 'unit';
    } catch (e) {
      if (mine !== this.seq) return;
      if (e instanceof ApiError && e.status === 404) this.gone = true;
      else this.error = describeError(e);
    }
  }

  private async readView() {
    const mine = ++this.viewSeq;
    const id = this.customerId;
    if (!id || !asksResidentView()) return;
    try {
      const v = await residentView(id);
      if (mine === this.viewSeq) [this.view, this.viewLost] = [v, false];
    } catch (e) {
      // 403, 404: he may not see it, or residents get no bills here - the card is as it was
      if (mine !== this.viewSeq) return;
      this.viewLost = !(e instanceof ApiError && (e.status === 403 || e.status === 404));
      if (!this.viewLost) this.view = null; // else what was read of this customer stays, so that a panel does not close on somebody in the middle
    }
  }

  /** Taken apart, the number of the bills is somebody else's: the screen around the card moves to his own address (`customer-apart`). */
  private corrected(card: CustomerCard) {
    if (this.correct === 'apart') {
      this.dispatchEvent(new CustomEvent('customer-apart'));
      void this.load(card);
    } else this.wrote(card);
  }
  /** CUSTOMERS-2790: something was written from the card. The list of the customers around it reads again as well (`customers-changed`): a
   * turnover brings a customer in and moves a place, and whoever entered is found in the list by the number of his bills. */
  private wrote(card?: CustomerCard) {
    this.dispatchEvent(new CustomEvent('customers-changed'));
    void this.load(card);
  }

  private onPart(part: string) {
    if (!part && this.opened) {
      window.history.back();
      return;
    }
    const { path, params } = parseRoute();
    if (part) params.set('part', part);
    else params.delete('part');
    this.opened = !!part && this.layout === 'phone';
    if (this.opened) pushRoute(path, params);
    else replaceRoute(path, params);
  }

  /** Whoever reads the bills and changes no customer has the same form, read only: his number, notes, accounts and last bills are there alone. */
  private get reads(): boolean {
    const { billing, may } = this.card ?? {};
    const energy = billsAccess();
    return !!billing && !billing.closed && !may?.details.length && energy.bills && !energy.keeps;
  }

  /** The details of a customer of the bills are kept in the form he always had (his number, notes, accounts, removing him). */
  private edit() {
    const { billing, may } = this.card ?? {};
    if (billing && this.form && may?.water_details) window.location.hash = this.form;
    else if (billing && (may?.details.includes('name') || this.reads)) window.location.hash = `${href.customer(billing.id)}?edit=1`;
    else this.change = 'details';
  }

  private async account() {
    const c = this.card;
    if (!c) return;
    this.problem = '';
    try {
      const billing = c.billing ?? (await openBilling(c.id, c.revision)).billing;
      if (billing) window.location.hash = `${href.accountNew()}?customer=${encodeURIComponent(billing.id)}`;
    } catch (e) {
      this.problem = describeError(e);
      void this.load();
    }
  }

  /** CUSTOMER-ERASE-NUMBER-2800: a detail that may be of a resident who was erased is kept as it is, or emptied. */
  private async decide({ field, keep }: LeftOverAnswer) {
    const c = this.card;
    if (!c || this.deciding) return;
    this.deciding = true;
    this.problem = '';
    try {
      this.wrote(await patchCustomer(c.id, { revision: c.revision, [field]: keep ? (c[field] ?? '') : '' }));
    } catch (e) {
      this.problem = describeError(e);
      void this.load();
    } finally {
      this.deciding = false;
    }
  }

  /** What goes on from a place that passed on: the same window on that stay, or the draft for days that no run will bill. */
  private async turned(s: TurnStep) {
    if (s.do !== 'bill') {
      this.undoing = s.do === 'undo';
      this.turning = s.turnover.place?.holding_id ?? '';
      return;
    }
    const { account_id: id, medium, by_hand: days } = s.account;
    if (!days || this.billing) return;
    this.billing = true;
    this.problem = '';
    try {
      const bill = await turnovers().bill({ medium, id }, days);
      window.location.hash = billHref({ id: bill.id, utility: medium });
    } catch (e) {
      this.problem = describeError(e);
      void this.load();
    } finally {
      this.billing = false;
    }
  }

  render() {
    const back = this.back ? html`<a class="pill back" href=${this.back} data-back><sw-icon name="chevronBack" size="16"></sw-icon>${this.backLabel || tr('חזרה לדיירים')}</a>` : nothing;
    if (this.gone) return html`${back}<sw-state-panel state="empty" icon="user" heading=${tr('הלקוח לא נמצא')} hint=${tr('ייתכן שנמחק, או שאין לכם הרשאה לראות אותו.')}></sw-state-panel>`;
    if (this.error) return html`${back}<sw-state-panel state="error" heading=${tr('כרטיס הלקוח לא נטען')} hint=${this.error} actionLabel=${tr('לנסות שוב')} @action=${() => void this.load()}></sw-state-panel>`;
    const c = this.customer;
    if (!c || !this.card || !this.parts) return html`${back}<sw-state-panel state="loading"></sw-state-panel>`;
    const energy = billsAccess();
    const now = this.card.holdings.filter((h) => h.running);
    const unit = now.length === 1 ? (now[0]?.unit_id ?? '') : '';
    const turns = this.card.may?.turns ?? [];
    const can = {
      edit: this.parts.can.details || this.reads || (!!this.card.billing && !this.card.billing.closed && !!this.form && !!this.card.may?.water_details), places: this.parts.can.places,
      // his number is opened by whoever may change him; once he has one, an account on a meter of one's own building needs nothing more
      account: energy.keeps && (!!this.card.billing || !!this.card.may?.details.includes('name')), match: energy.keeps,
      mark: this.parts.can.places && !!this.card.may?.gives_bills,
      entry: !!this.card.may?.entry_day, apart: !!this.card.may?.separate,
      turned: { next: (holding: string) => turns.includes(holding), bill: (medium: 'energy' | 'water') => (medium === 'water' ? billsOpen('water') && mayDraft(waterAccess()) : mayDraft(energy)) },
      turnover: !now.some((h) => turns.includes(h.id)) ? ('' as const) : unit ? ('here' as const) : ('unit' as const),
    };
    return html`${back}${this.problem ? html`<p class="err" role="alert">${this.problem}</p>` : nothing}
      ${leftOver(this.card, this.deciding, (a) => void this.decide(a))}
      <customer-card-view .layout=${this.layout} .customer=${c} .can=${can} .turns=${this.turns} .billing=${this.card.billing?.id ?? ''} .view=${this.view} .viewLost=${this.viewLost} @card-view-read=${() => void this.readView()} .open=${this.shown} @card-part=${(e: CustomEvent<{ part: string }>) => this.onPart(e.detail.part)} today=${zonedDayKey(new Date(), waterZone())} @card-edit=${() => this.edit()} @card-account=${() => void this.account()}
        @card-turnover=${() => { this.undoing = false; this.turning = unit; }} @card-turned=${(e: CustomEvent<TurnStep>) => void this.turned(e.detail)} @card-entry=${() => (this.correct = 'entry')} @card-apart=${() => (this.correct = 'apart')} @card-add-unit=${() => (this.change = 'unit')} @card-add-person=${() => (this.change = 'people')}></customer-card-view>
      <customer-card-changes .card=${this.card} .open=${this.change} ?tall=${this.layout === 'phone'} @close=${() => (this.change = '')} @changed=${(e: CustomEvent<{ card: CustomerCard }>) => this.wrote(e.detail.card)}></customer-card-changes>
      <customer-card-corrections .card=${this.card} .open=${this.correct} ?tall=${this.layout === 'phone'} @close=${() => (this.correct = '')} @changed=${(e: CustomEvent<{ card: CustomerCard }>) => this.corrected(e.detail.card)}></customer-card-corrections>
      ${turnoverDialog({ unitId: this.turning, customerId: this.card.id, at: this.undoing ? 'undo' : '', close: (end) => { this.turning = ''; if (end) this.wrote(); } })}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'customer-card-page': CustomerCardPage;
  }
}

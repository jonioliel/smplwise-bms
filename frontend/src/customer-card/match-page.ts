import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-icon';
import '../components/sw-state-panel';
import './match-view';
import { describeError } from '../api/client';
import { answerSuggestions, createCustomer, customersOverview, customerSuggestions } from '../api/customers';
import type { CustomerSuggestion } from '../api/generated/wire-customers';
import { residentsCss } from '../tenants/residents-styles';
import { tr } from '../i18n/msg/customer-card';
import type { Layout } from './base';
import type { Proposal, Reason } from './model';
import { cardHref } from './routes';
import { placeText } from './words';

const REASONS: Record<string, Reason> = { phone: 'phone', name: 'name', unit: 'unit', tax: 'tax' };
const idOf = (s: CustomerSuggestion): string => `${s.energy_customer_id}/${s.unit_id}`;

/** The server's suggestions, and the customers of the bills nobody was found for, as the pairs of the screen. A unit that two customers look
 * like is for a person to decide, also when both are sure. */
export function proposalsFrom(list: readonly CustomerSuggestion[], alone: readonly { id: string; name: string; number: string }[]): Proposal[] {
  const wanted = new Map<string, Set<string>>();
  for (const s of list) wanted.set(s.unit_id, (wanted.get(s.unit_id) ?? new Set()).add(s.energy_customer_id));
  const found = new Set(list.map((s) => s.energy_customer_id));
  return [
    ...list.map((s): Proposal => ({ id: idOf(s), customer: { name: s.name, number: s.customer_number }, person: s.people.join(', '), unit: [placeText(s), s.floor_name, s.building_name].filter(Boolean).join(' · '),
      reasons: s.reasons.flatMap((r) => REASONS[r] ?? []), sure: s.sure && (wanted.get(s.unit_id)?.size ?? 0) < 2, adds: s.adds, differs: s.differs })),
    ...alone.filter((c) => !found.has(c.id)).map((c): Proposal => ({ id: c.id, customer: { name: c.name, number: c.number }, person: '', unit: '', reasons: [], sure: false })),
  ];
}

/**
 * CUSTOMER-CARD-2780 `<customer-match-page>`: the first matching in the product - the server's suggestions, each answered by a person; "yes"
 * to several at once is saved together or not at all.
 */
@customElement('customer-match-page')
export class CustomerMatchPage extends LitElement {
  @property() back = '';
  /** The customers of the bills, for the number of one nobody was found for. */
  @property({ attribute: false }) numbers: ReadonlyMap<string, string> = new Map();
  @state() private list: CustomerSuggestion[] | null = null;
  @state() private alone: { id: string; name: string }[] = [];
  @state() private error = '';
  @state() private problem = '';
  @state() private busy = false;
  @state() private layout: Layout = 'wide';
  private ro?: ResizeObserver;

  static styles = [residentsCss, css`
    :host { flex: 1 1 0; contain: size; gap: var(--sw-s-2); }
    .back { align-self: flex-start; flex: none; }
    customer-match-view { flex: 1; min-block-size: 0; }
  `];

  connectedCallback() {
    super.connectedCallback();
    this.ro = new ResizeObserver(([e]) => {
      const w = e?.contentRect.width ?? 0;
      if (w) this.layout = w < 640 ? 'phone' : w < 1080 ? 'mid' : 'wide';
    });
    this.ro.observe(this);
    void this.load();
  }

  disconnectedCallback() {
    this.ro?.disconnect();
    super.disconnectedCallback();
  }

  private async load() {
    this.error = '';
    try {
      const [s, all] = await Promise.all([customerSuggestions(), customersOverview()]);
      this.alone = all.items.flatMap((r) => (!r.id && r.energy_customer_id ? [{ id: r.energy_customer_id, name: r.name }] : []));
      this.list = s.items;
    } catch (e) {
      this.error = describeError(e);
    }
  }

  private async change(what: () => Promise<unknown>) {
    if (this.busy) return;
    this.busy = true;
    this.problem = '';
    try {
      await what();
    } catch (e) {
      this.problem = describeError(e);
    }
    await this.load();
    this.busy = false;
    this.dispatchEvent(new CustomEvent('customers-changed', { bubbles: true, composed: true }));
  }

  private answer(ids: readonly string[], same: boolean) {
    const items = (this.list ?? []).filter((s) => ids.includes(idOf(s))).map((s) => ({ energy_customer_id: s.energy_customer_id, unit_id: s.unit_id, card_ids: s.card_ids, same }));
    if (items.length) void this.change(() => answerSuggestions(items));
  }

  private card(id: string, unit: boolean) {
    const c = this.alone.find((x) => x.id === id);
    if (c) void this.change(async () => {
      await createCustomer({ name: c.name, energy_customer_id: c.id });
      if (unit) window.location.hash = `${cardHref('', c.id)}?add=unit`;
    });
  }

  render() {
    const back = this.back ? html`<a class="pill back" href=${this.back} data-back><sw-icon name="chevronBack" size="16"></sw-icon>${tr('כל הלקוחות')}</a>` : nothing;
    if (this.error) return html`${back}<sw-state-panel state="error" heading=${tr('ההתאמות לא נטענו')} hint=${this.error} actionLabel=${tr('לנסות שוב')} @action=${() => void this.load()}></sw-state-panel>`;
    if (!this.list) return html`${back}<sw-state-panel state="loading"></sw-state-panel>`;
    const proposals = proposalsFrom(this.list, this.alone.map((c) => ({ ...c, number: this.numbers.get(c.id) ?? '' })));
    return html`${back}<customer-match-view .layout=${this.layout} .proposals=${proposals} ?busy=${this.busy} problem=${this.problem}
      @match-answer=${(e: CustomEvent<{ ids: string[]; same: boolean }>) => this.answer(e.detail.ids, e.detail.same)}
      @match-card=${(e: CustomEvent<{ id: string; unit: boolean }>) => this.card(e.detail.id, e.detail.unit)}></customer-match-view>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'customer-match-page': CustomerMatchPage;
  }
}

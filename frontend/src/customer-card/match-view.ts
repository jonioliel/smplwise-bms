import { css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-checkbox';
import '../components/sw-dialog';
import { CUSTOMER_MATCH_GROUPS, configureTabs } from '../shell/nav';
import { residentsCss } from '../tenants/residents-styles';
import { tr } from '../i18n/msg/customer-card';
import { CustomerScreen } from './base';
import type { Proposal } from './model';
import { customerCss } from './styles';
import { day, own, reasonText } from './words';

type Group = 'sure' | 'look' | 'none';
const groupOf = (p: Proposal): Group => (!p.person ? 'none' : p.sure ? 'sure' : 'look');

/**
 * CUSTOMER-CARD-2780 `<customer-match-view>`: the first linking of what exists already - each customer of the bills beside the tenant he
 * probably is, with the facts that say so. Two facts that agree are "sure" and can be approved together; one fact waits for a look. Nothing
 * is linked before somebody presses, and what will happen is said before the press. Says what was pressed (`match-answer`, `match-card`);
 * whoever holds it asks the server.
 */
@customElement('customer-match-view')
export class CustomerMatchView extends CustomerScreen {
  @state() private group: Group = 'sure';
  @state() private off = new Set<string>();
  @property({ attribute: false }) proposals: readonly Proposal[] = [];
  @property({ type: Boolean }) busy = false;
  @property() problem = '';
  @property() chosen = '';
  @state() private open = false;
  /** The pairs that were answered, and where the first of them stood: the one that takes its place gets the focus. */
  private answered: { ids: readonly string[]; at: number } | null = null;

  static styles = [residentsCss, customerCss, css`
    .split { flex: 1; min-block-size: 0; display: grid; gap: var(--sw-s-3); grid-template-columns: minmax(0, 1.9fr) minmax(0, 1fr); }
    :host([data-layout='mid']) .split { grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); }
    :host([data-layout='phone']) .split { grid-template-columns: minmax(0, 1fr); }
    .pair { display: flex; align-items: center; gap: var(--sw-s-2); }
    .pair .well { flex: 1; display: grid; grid-template-columns: minmax(0, 1fr) var(--sw-s-5) minmax(0, 1fr) minmax(0, 0.9fr); gap: var(--sw-s-3); }
    :host([data-layout='mid']) .pair .well { grid-template-columns: minmax(0, 1fr) var(--sw-s-5) minmax(0, 1fr); }
    :host([data-layout='mid']) .pair .why { display: none; }
    :host([data-layout='phone']) .pair .well { grid-template-columns: minmax(0, 1fr); gap: 0; }
    :host([data-layout='phone']) .pair .well > sw-icon { display: none; }
    :host([data-layout='phone']) .pair .why { margin-block-start: var(--sw-s-1h); }
    :host([data-layout='phone']) .pair .tx + sw-icon + .tx { margin-block-start: var(--sw-s-1h); padding-block-start: var(--sw-s-1h); border-block-start: thin solid var(--sw-border); }
    :host([data-layout='phone']) .bar .primary { flex: 1 1 100%; justify-content: center; }
    .why { display: flex; flex-wrap: wrap; gap: var(--sw-s-1); max-block-size: calc(var(--sw-s-5) * 2 + var(--sw-s-1)); overflow: hidden; }
    .facts { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--sw-s-3); }
    .facts li { display: flex; gap: var(--sw-s-2); font-size: var(--sw-fs-base); line-height: 1.45; }
    .facts sw-icon { flex: none; color: var(--sw-text-3); margin-block-start: 0.15em; }
    .keys { display: flex; flex-wrap: wrap; gap: var(--sw-s-2); flex: none; }
    .keys .primary { flex: 1; justify-content: center; }
  `];

  private get followed(): boolean {
    return !!this.answered && !this.proposals.some((p) => this.answered?.ids.includes(p.id));
  }
  protected willUpdate(changed: Map<string, unknown>) {
    if (changed.has('problem') && this.problem) this.answered = null;
    if (!this.answered || !this.followed) return;
    const rows = this.rows(this.group);
    this.chosen = rows[Math.min(this.answered.at, rows.length - 1)]?.id ?? '';
  }
  protected updated() {
    super.updated();
    if (!this.followed) return;
    this.answered = null;
    const keys = [...this.renderRoot.querySelectorAll<HTMLElement>('[data-pair] > .well')];
    (keys.find((k) => k.parentElement?.dataset['pair'] === this.chosen) ?? keys[0] ?? this.renderRoot.querySelector<HTMLElement>('#pairs'))?.focus();
  }

  private rows(g: Group): Proposal[] {
    return this.proposals.filter((p) => groupOf(p) === g);
  }

  private flip(id: string) {
    const next = new Set(this.off);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.off = next;
  }

  /** `same: false`: decided the other way - the pair leaves the list and nothing is linked. */
  private answer(ids: readonly string[], same: boolean) {
    this.open = false;
    this.answered = { ids, at: this.rows(this.group).findIndex((p) => ids.includes(p.id)) };
    this.say('match-answer', { ids, same });
  }
  /** Nobody was found for him: a card of his own, with a unit chosen next or without one. */
  private card(id: string, unit: boolean) {
    this.open = false;
    this.say('match-card', { id, unit });
  }

  private row(p: Proposal, chosen: string) {
    const pick = this.group === 'sure';
    return html`<div class="pair" role="listitem" data-pair=${p.id}>
      ${pick ? html`<sw-checkbox label=${tr('לאשר את {name}', { name: p.customer.name })} .labelHidden=${true} .checked=${!this.off.has(p.id)} @change=${() => this.flip(p.id)}></sw-checkbox>` : nothing}
      <button type="button" class="well" aria-current=${p.id === chosen ? 'true' : 'false'} @click=${() => { this.chosen = p.id; this.open = this.layout === 'phone'; }}>
        <span class="tx"><b title=${p.customer.name}>${p.customer.name}</b><small>${tr('לקוח {n}', { n: p.customer.number })}</small></span>
        <sw-icon name="link" size="17"></sw-icon>
        <span class="tx">${p.person ? html`<b title=${p.person}>${p.person}</b><small>${p.unit}</small>` : html`<b>${tr('לא נמצא דייר')}</b><small>${tr('אפשר לבחור יחידה')}</small>`}</span>
        <span class="why">${p.reasons.map((r) => html`<span class="tag ${pick ? 'ok' : 'warn'}">${reasonText(r)}</span>`)}</span>
      </button></div>`;
  }

  /** What the two sides know of him: nothing is lost, and of two values it is said which one stays. */
  private details(p: Proposal) {
    const names: Record<string, string> = { name: tr('שם'), phone: tr('טלפון'), email: tr('דוא״ל'), tax_id: tr('מספר עוסק'), address: tr('כתובת') };
    return html`${p.adds?.length ? html`<li data-adds><sw-icon name="plus" size="16"></sw-icon><span>${tr('יתווסף ללקוח החשבונות: {fields}.', { fields: p.adds.map((k) => names[k] ?? k).join(', ') })}</span></li>` : nothing}
      ${(p.differs ?? []).map((d) => html`<li data-differs=${d.field}><sw-icon name="warning" size="16"></sw-icon><span>${tr('{field}: אצל לקוח החשבונות {bills}, אצל הדייר {residents}. יישאר {bills}.', { field: names[d.field] ?? d.field, bills: own(d.bills), residents: own(d.residents) })}</span></li>`)}`;
  }

  private detail(p: Proposal) {
    return html`<ul class="facts">
        ${p.person ? html`<li><sw-icon name="link" size="16"></sw-icon><span>${p.from ? tr('{customer} ו{person} יהיו לקוח אחד: {unit}, מ־{from}.', { customer: own(p.customer.name), person: own(p.person), unit: own(p.unit), from: day(p.from) }) : tr('{customer} ו{person} יהיו לקוח אחד: {unit}.', { customer: own(p.customer.name), person: own(p.person), unit: own(p.unit) })}</span></li>
          <li><sw-icon name="list" size="16"></sw-icon><span>${p.bills ? tr('{n} חשבונות יופיעו בכרטיס הלקוח. שום חשבון לא משתנה.', { n: p.bills }) : tr('כל החשבונות שלו יופיעו בכרטיס הלקוח. שום חשבון לא משתנה.')}</span></li>
          ${this.details(p)}
          ${p.before ? html`<li><sw-icon name="lock" size="16"></sw-icon><span>${tr('לפני כן היה שם לקוח אחר: {name}. החשבונות והפניות שלו נשארים בכרטיס נפרד ולא יוצגו לדייר הנוכחי.', { name: own(p.before) })}</span></li>` : nothing}
          <li><sw-icon name="phone" size="16"></sw-icon><span>${tr('הדייר לא רואה חשבונות באפליקציה עד שתפעילו זאת.')}</span></li>`
          : html`<li><sw-icon name="search" size="16"></sw-icon><span>${tr('לא נמצא דייר עם אותו שם, טלפון או יחידה. אפשר לבחור יחידה, או להשאיר את הלקוח בלי יחידה.')}</span></li>`}
      </ul><span class="sp"></span>
      <div class="keys">${p.person
        ? html`<button type="button" class="pill primary" ?disabled=${this.busy} data-same @click=${() => this.answer([p.id], true)}><sw-icon name="check" size="16"></sw-icon>${tr('אותו לקוח')}</button><button type="button" class="pill" ?disabled=${this.busy} data-other @click=${() => this.answer([p.id], false)}>${tr('לא אותו לקוח')}</button>`
        : html`<button type="button" class="pill primary" ?disabled=${this.busy} data-pick-unit @click=${() => this.card(p.id, true)}>${tr('בחירת יחידה')}</button><button type="button" class="pill" ?disabled=${this.busy} data-no-unit @click=${() => this.card(p.id, false)}>${tr('בלי יחידה')}</button>`}</div>`;
  }

  render() {
    const groups = configureTabs('customers.match', CUSTOMER_MATCH_GROUPS);
    const g = (groups.some((x) => x.id === this.group) ? this.group : groups[0]?.id ?? 'sure') as Group;
    const rows = this.rows(g);
    const marked = rows.filter((p) => !this.off.has(p.id));
    const chosen = rows.find((p) => p.id === this.chosen) ?? rows[0];
    const phone = this.layout === 'phone';
    return html`
      <div class="bar">
        ${this.partTabs('customers.match', tr('קבוצה'), groups.map((x) => ({ ...x, pill: String(this.rows(x.id as Group).length) })), g, (id) => { this.group = id as Group; this.chosen = ''; }, 'pairs')}
        ${phone ? nothing : html`<span class="muted">${g === 'sure' ? tr('שני פרטים או יותר זהים.') : g === 'look' ? tr('רק פרט אחד זהה, או שיש פרט שונה. כדאי להסתכל.') : tr('לא נמצא אף פרט זהה.')}</span>`}
        <span class="sp"></span>
        ${g === 'sure' && marked.length ? html`<button type="button" class="pill primary" data-approve-all ?disabled=${this.busy} @click=${() => this.answer(marked.map((p) => p.id), true)}><sw-icon name="check" size="16"></sw-icon>${tr('לאשר {n} מסומנות', { n: marked.length })}</button>` : nothing}
      </div>
      ${this.problem ? html`<div class="note-box" role="alert"><sw-icon name="warning" size="16"></sw-icon><span>${this.problem}</span></div>` : nothing}
      ${rows.length ? html`<div class="split" id="pairs">
          <section class="panel">${this.list('pairs', rows, (p) => this.row(p, phone ? '' : (chosen?.id ?? '')))}</section>
          ${!phone && chosen ? html`<section class="panel" data-detail=${chosen.id}><h2><span class="t">${tr('מה יקרה באישור')}</span></h2>${this.detail(chosen)}</section>` : nothing}
        </div>
        ${phone && chosen ? html`<sw-dialog .open=${this.open} heading=${tr('מה יקרה באישור')} @close=${() => (this.open = false)}>${this.detail(chosen)}</sw-dialog>` : nothing}`
        : html`<section class="panel fill" id="pairs" tabindex="-1">${this.nothingHere('check', this.proposals.length ? tr('אין מה לאשר בקבוצה הזו.') : tr('כל הלקוחות כבר מקושרים.'))}</section>`}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'customer-match-view': CustomerMatchView;
  }
}

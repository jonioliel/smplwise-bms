import { html, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-avatar';
import '../components/sw-segmented';
import '../components/sw-state-panel';
import './use-bars';
import type { IconName } from '../components/sw-icon';
import { residentsCss } from '../tenants/residents-styles';
import { tr } from '../i18n/msg/customer-card';
import { CustomerScreen } from './base';
import { TODAY, customerOf } from './fixtures';
import { billsInOrder, holdingsInOrder, isRunning, lastUse, toPay, unpaid, type AccessLine, type Bill, type Contact, type Customer, type Holding, type Inquiry } from './model';
import { customerCss } from './styles';
import { billTitle, day, inquiryIcon, kindText, money, monthText, numberText, roleText, spanText, stateText, stateTone, utilityIcon, whereText, whole } from './words';

type Part = 'units' | 'people' | 'bills' | 'use' | 'inquiries' | 'access';
type Pair = 'who' | 'money' | 'service';
const PAIRS: Record<Pair, readonly [Part, Part]> = { who: ['units', 'people'], money: ['bills', 'use'], service: ['inquiries', 'access'] };
const ALL: readonly Part[] = ['units', 'bills', 'use', 'people', 'inquiries', 'access'];

/**
 * CUSTOMER-CARD-2780 `<customer-card-view>`: everything about one customer in one place - what he holds and since when, his people, what is
 * to pay, electricity and water, inquiries and messages, access. Wide: six panels. A tablet: two at a time. A phone: a hub of six lines,
 * each opening its part. A part the caller may not see is not drawn (the server leaves it out), and nothing of a former tenant is here.
 */
@customElement('customer-card-view')
export class CustomerCardView extends CustomerScreen {
  @property() who = 'c1';
  /** A phone's open part ('' : the hub); a tablet's pair follows it. */
  @property() part: Part | '' = '';
  @state() private utility: 'power' | 'water' = 'power';

  static styles = [residentsCss, customerCss];

  private strip(c: Customer) {
    const phone = this.layout === 'phone';
    return html`<section class="panel strip" data-customer=${c.id}>
      ${c.kind === 'company' ? html`<span class="face" aria-hidden="true"><sw-icon name="building" size="24"></sw-icon></span>` : html`<sw-avatar decorative name=${c.name} size="48"></sw-avatar>`}
      <div class="id"><h2 title=${c.name}>${c.name}</h2>
        <p><span>${kindText(c)}</span><span class="num">${numberText(c)}</span>${phone ? nothing : html`<span>${tr('לקוח מ־{from}', { from: day(c.since) })}</span>`}${c.taxId && !phone ? html`<span>${tr('מספר עוסק {n}', { n: c.taxId })}</span>` : nothing}</p></div>
      ${this.layout === 'wide' ? html`<div class="reach">
        ${c.phone ? html`<span><sw-icon name="phone" size="15"></sw-icon><bdi dir="ltr">${c.phone}</bdi></span>` : nothing}
        ${c.email ? html`<span title=${c.email}><sw-icon name="mail" size="15"></sw-icon><bdi dir="ltr">${c.email}</bdi></span>` : nothing}</div>` : nothing}
      <div class="acts">
        ${phone ? nothing : html`<button type="button" class="pill"><sw-icon name="mail" size="16"></sw-icon>${tr('הודעה')}</button>`}
        <button type="button" class="pill" aria-label=${tr('עריכת הלקוח')}><sw-icon name="edit" size="16"></sw-icon>${phone ? nothing : tr('עריכה')}</button>
      </div></section>`;
  }

  private kpis(c: Customer) {
    const power = lastUse(c.power);
    const water = lastUse(c.water);
    const late = c.bills.some((b) => b.state === 'late');
    const open = c.inquiries.filter((i) => i.open).length;
    const kpi = (color: string, value: TemplateResult | string, label: string) => html`<div class="kpi" style="--c:${color}"><span class="dot"></span><div><b><bdi class="num">${value}</bdi></b><span class="l">${label}</span></div></div>`;
    return html`<div class="kpis" role="group" aria-label=${tr('הלקוח במספרים')}>
      ${kpi(late ? 'var(--sw-danger)' : toPay(c.bills) ? 'var(--sw-warning)' : 'var(--sw-success)', money(toPay(c.bills)), late ? tr('לתשלום, חלק באיחור') : tr('לתשלום'))}
      ${kpi('var(--sw-accent)', power ? html`${whole(power.value)} <small>${tr('קוט״ש')}</small>` : '-', power ? tr('חשמל, {month}', { month: monthText(power.month) }) : tr('חשמל'))}
      ${kpi('var(--sw-accent)', water ? html`${whole(water.value)} <small>${tr('מ״ק')}</small>` : '-', water ? tr('מים, {month}', { month: monthText(water.month) }) : tr('מים'))}
      ${kpi(open ? 'var(--sw-warning)' : 'var(--sw-success)', String(open), tr('פניות פתוחות'))}
    </div>`;
  }

  // ------------------------------------------------------------------------------------------------ the six parts

  private head(icon: IconName, title: string, count: string, side: TemplateResult | typeof nothing = nothing) {
    return html`<h2><sw-icon name=${icon} size="17"></sw-icon><span class="t">${title}</span>${count ? html`<small>${count}</small>` : nothing}<span class="sp"></span>${side}</h2>`;
  }
  private add(label: string) {
    return html`<button type="button" class="pill mini"><sw-icon name="plus" size="14"></sw-icon>${label}</button>`;
  }

  private units(c: Customer) {
    const rows = holdingsInOrder(c.holdings, TODAY);
    const now = rows.filter((h) => isRunning(h, TODAY)).length;
    return html`${this.head('floor', tr('יחידות'), now ? String(now) : '', this.add(tr('יחידה')))}
      ${rows.length ? this.list('units', rows, (h: Holding) => {
        const on = isRunning(h, TODAY);
        return html`<div class="well ${on ? '' : 'past'}" role="listitem"><sw-icon name=${h.whole ? 'layers' : 'door'} size="18"></sw-icon>
          <div class="tx"><b title=${h.what}>${h.what}</b><small>${h.where} · ${spanText(h)}</small></div>${on ? nothing : html`<span class="tag">${tr('הסתיים')}</span>`}</div>`;
      }) : this.nothingHere('floor', tr('הלקוח לא משויך ליחידה. שיוך יציג כאן גם את הדיירים, הפניות והגישה.'))}`;
  }

  private people(c: Customer) {
    return html`${this.head('users', tr('אנשי קשר'), c.contacts.length ? String(c.contacts.length) : '', this.add(tr('איש קשר')))}
      ${c.contacts.length ? this.list('people', c.contacts, (p: Contact) => html`<div class="well" role="listitem"><sw-avatar decorative name=${p.name} size="28"></sw-avatar>
        <div class="tx"><b title=${p.name}>${p.name}</b><small>${roleText(p.role)}${p.bills ? ` · ${tr('מקבל חשבונות')}` : ''}</small></div>
        <span class="tag ${p.app ? 'acc' : ''}">${p.app ? tr('באפליקציה') : tr('לא מחובר')}</span></div>`)
        : this.nothingHere('users', tr('אין עדיין אנשי קשר.'))}`;
  }

  private bills(c: Customer) {
    const open = unpaid(c.bills);
    return html`${this.head('list', tr('חשבונות ותשלומים'), open.length ? tr('{n} לתשלום', { n: open.length }) : '')}
      ${c.bills.length ? this.list('bills', billsInOrder(c.bills), (b: Bill) => html`<button type="button" class="well" role="listitem"><sw-icon name=${utilityIcon(b.utility)} size="18"></sw-icon>
        <div class="tx"><b>${billTitle(b)}</b><small>${b.state === 'paid' ? tr('חשבון {n}', { n: b.number }) : tr('לתשלום עד {date}', { date: day(b.due) })}</small></div>
        <bdi class="sum num">${money(b.amount)}</bdi><span class="tag ${stateTone(b.state)}">${stateText(b.state)}</span></button>`)
        : this.nothingHere('list', tr('אין חשבונות. מספר לקוח ייקבע כשייפתח החשבון הראשון.'), html`<button type="button" class="pill"><sw-icon name="bolt" size="15"></sw-icon>${tr('פתיחת חשבון חשמל')}</button>`)}`;
  }

  private use(c: Customer) {
    const list = this.utility === 'power' ? c.power : c.water;
    const from = list.findIndex((m) => m.value !== null);
    const months = from < 0 ? [] : list.slice(from);
    const last = lastUse(list);
    const unit = this.utility === 'power' ? tr('קוט״ש') : tr('מ״ק');
    const seg = html`<sw-segmented size="sm" label=${tr('חשמל או מים')} .options=${[{ value: 'power', label: tr('חשמל') }, { value: 'water', label: tr('מים') }]} .value=${this.utility}
      @change=${(e: CustomEvent<{ value: string }>) => (this.utility = e.detail.value as 'power' | 'water')}></sw-segmented>`;
    return html`${this.head('activity', tr('צריכה'), '', months.length ? seg : nothing)}
      ${last && months.length ? html`<p class="dim">${last.change === null ? tr('{month}: {n} {unit}', { month: monthText(last.month), n: whole(last.value), unit })
        : last.change <= 0 ? tr('{month}: {n} {unit}, {p}% פחות מלפני שנה', { month: monthText(last.month), n: whole(last.value), unit, p: -last.change })
        : tr('{month}: {n} {unit}, {p}% יותר מלפני שנה', { month: monthText(last.month), n: whole(last.value), unit, p: last.change })}</p>
        <customer-use-bars class="grow" .months=${months} unit=${unit}></customer-use-bars>`
        : this.nothingHere('activity', tr('אין עדיין קריאות מונה ללקוח הזה.'))}`;
  }

  private inquiries(c: Customer) {
    const open = c.inquiries.filter((i) => i.open).length;
    return html`${this.head('ticket', tr('פניות והודעות'), open ? tr('{n} פתוחות', { n: open }) : '')}
      ${c.inquiries.length ? this.list('inquiries', c.inquiries, (i: Inquiry) => html`<button type="button" class="well" role="listitem"><sw-icon name=${inquiryIcon(i)} size="18"></sw-icon>
        <div class="tx"><b title=${i.title}>${i.title}</b><small>${i.kind === 'ticket' ? tr('פנייה') : tr('הודעה')} · ${day(i.when)}</small></div>
        ${i.kind === 'ticket' ? html`<span class="tag ${i.open ? 'warn' : 'ok'}">${i.open ? tr('פתוחה') : tr('טופלה')}</span>` : nothing}</button>`)
        : this.nothingHere('ticket', tr('אין פניות והודעות.'))}`;
  }

  private access(c: Customer) {
    return html`${this.head('door', tr('גישה'), '')}
      ${c.access.length ? this.list('access', c.access, (a: AccessLine) => html`<div class="well" role="listitem"><sw-icon name=${a.kind === 'door' ? 'door' : a.kind === 'card' ? 'qr' : 'user'} size="18"></sw-icon>
        <div class="tx"><b title=${a.title}>${a.title}</b><small>${a.detail}</small></div></div>`)
        : this.nothingHere('door', tr('אין הרשאות כניסה.'))}`;
  }

  private draw(p: Part, c: Customer): TemplateResult {
    return p === 'units' ? this.units(c) : p === 'people' ? this.people(c) : p === 'bills' ? this.bills(c) : p === 'use' ? this.use(c) : p === 'inquiries' ? this.inquiries(c) : this.access(c);
  }
  private panel(p: Part, c: Customer) {
    return html`<section class="panel" data-part=${p}>${this.draw(p, c)}</section>`;
  }

  private hub(c: Customer) {
    const use = lastUse(c.power);
    const open = c.inquiries.filter((i) => i.open).length;
    const late = c.bills.some((b) => b.state === 'late');
    const now = c.holdings.filter((h) => isRunning(h, TODAY));
    const line = (p: Part, icon: IconName, title: string, text: string, side: TemplateResult | string = '', tone = '') => html`<button type="button" class="well" data-open=${p} @click=${() => (this.part = p)}>
      <span class="face sm" aria-hidden="true"><sw-icon name=${icon} size="17"></sw-icon></span><div class="tx"><b>${title}</b><small title=${text}>${text}</small></div>
      ${side ? (tone ? html`<span class="tag ${tone}">${side}</span>` : html`<bdi class="sum num">${side}</bdi>`) : nothing}<sw-icon name="chevron" size="16"></sw-icon></button>`;
    return html`<nav class="list hub grow" aria-label=${tr('חלקי הכרטיס')}>
      ${line('units', 'floor', tr('יחידות'), whereText(now))}
      ${line('bills', 'list', tr('חשבונות ותשלומים'), late ? tr('יש חשבון באיחור') : unpaid(c.bills).length ? tr('{n} לתשלום', { n: unpaid(c.bills).length }) : tr('אין מה לשלם'), money(toPay(c.bills)))}
      ${line('use', 'activity', tr('צריכה'), use ? monthText(use.month) : tr('אין קריאות'), use ? html`${whole(use.value)} ${tr('קוט״ש')}` : '')}
      ${line('people', 'users', tr('אנשי קשר'), c.contacts[0]?.name ?? tr('אין עדיין'), c.contacts.length ? String(c.contacts.length) : '')}
      ${line('inquiries', 'ticket', tr('פניות והודעות'), c.inquiries[0]?.title ?? tr('אין פניות'), open ? tr('{n} פתוחות', { n: open }) : '', 'warn')}
      ${line('access', 'door', tr('גישה'), c.access[0]?.title ?? tr('אין הרשאות כניסה'))}
    </nav>`;
  }

  render() {
    const c = customerOf(this.who, this.data);
    if (this.layout === 'phone') {
      if (!this.part) return html`${this.strip(c)}${this.hub(c)}`;
      return html`<button type="button" class="pill back" @click=${() => (this.part = '')}><sw-icon name="back10" size="16" hidden></sw-icon>${tr('חזרה לכרטיס')}</button>
        <div class="board one">${this.panel(this.part, c)}</div>`;
    }
    if (this.layout === 'wide') return html`${this.strip(c)}${this.kpis(c)}<div class="board">${ALL.map((p) => this.panel(p, c))}</div>`;
    const part = this.part;
    const pair = (Object.keys(PAIRS) as Pair[]).find((k) => part && PAIRS[k].includes(part)) ?? 'who';
    return html`${this.strip(c)}${this.kpis(c)}
      <sw-segmented block label=${tr('חלקי הכרטיס')} .options=${[{ value: 'who', label: tr('יחידות ואנשים') }, { value: 'money', label: tr('חשבונות וצריכה') }, { value: 'service', label: tr('פניות וגישה') }]} .value=${pair}
        @change=${(e: CustomEvent<{ value: string }>) => (this.part = PAIRS[e.detail.value as Pair][0])}></sw-segmented>
      <div class="board two">${PAIRS[pair].map((p) => this.panel(p, c))}</div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'customer-card-view': CustomerCardView;
  }
}

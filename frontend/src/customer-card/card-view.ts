import { html, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-avatar';
import '../components/sw-segmented';
import '../components/sw-state-panel';
import './meter-use';
import '../components/sw-drawer';
import './resident-view-panel';
import './use-bars';
import type { Turnover } from '../api/generated/wire-customer-turnover';
import type { IconName } from '../components/sw-icon';
import { CUSTOMER_CARD_PARTS, configureTabs } from '../shell/nav';
import { residentsCss } from '../tenants/residents-styles';
import { tr } from '../i18n/msg/customer-card';
import { CustomerScreen } from './base';
import { billsInOrder, holdingsInOrder, isRunning, lastDay, lastUse, owedOf, unpaid, type Bill, type CardPart, type Contact, type Customer, type Holding, type Inquiry } from './model';
import { changedWords } from './new-number-words';
import { personOf, type CustomerResidentView } from './resident-view';
import { seeing, seesLine, shortName } from './resident-view-words';
import { matchHref } from './routes';
import { customerCss } from './styles';
import { turnedRow, type TurnCan } from './turned-row';
import { lastTurns } from './turnover-logic';
import { turnoverKey } from './turnover';
import { billNote, billTitle, billsText, day, inquiryIcon, kindText, money, monthText, numberText, placeKindIcon, reachText, roleText, sidesText, spanText, stateText, stateTone, taxText, utilityIcon, whereText, whole } from './words';

type Part = CardPart;
type Pair = 'who' | 'money' | 'service';
const PAIRS: Record<Pair, readonly Part[]> = { who: ['units', 'people'], money: ['bills', 'use'], service: ['inquiries'] };
const ALL: readonly Part[] = ['units', 'bills', 'people', 'use', 'inquiries'];
/** What the reader may change; each key is there only for whoever may press it. */
interface CardCan {
  edit: boolean;
  places: boolean;
  account: boolean;
  /** He may be matched to a customer of the bills. */
  match?: boolean;
  /** Another customer may come in his place: from here with one unit of his ('here'), else from the unit itself ('unit'), and the card says so. */
  turnover?: 'here' | 'unit' | '';
  /** CUSTOMER-FIXUPS-2790: the first day of a stay, and a match with the bills that was wrong. */
  entry?: boolean;
  apart?: boolean;
  /** Who receives the bills in the residents' app is his to say. */
  mark?: boolean;
  /** What a place that passed on still lets him do. */
  turned?: TurnCan;
}
const NOTHING: CardCan = { edit: false, places: false, account: false };
const NO_TURNS: TurnCan = { next: () => false, bill: () => false };

/**
 * CUSTOMER-CARD-2780 `<customer-card-view>`: everything about one customer in one place - what he holds and since when, his people, what is
 * to pay, his consumption and his inquiries. Wide: all the parts, the consumption taking the room that is left. A tablet: two at a time. A
 * phone: a hub of one line for each part, opening it. A part the reader may not see is not drawn (the server leaves it out), and nothing of
 * a former tenant is here. Every row leads to the screen it comes from.
 */
@customElement('customer-card-view')
export class CustomerCardView extends CustomerScreen {
  @property({ attribute: false }) customer: Customer | null = null;
  @property() today = '';
  @property({ attribute: false }) can: CardCan = NOTHING;
  /** CUSTOMERS-2790: the places of his that passed on, the newest first; each stands under its unit. */
  @property({ attribute: false }) turns: readonly Turnover[] = [];
  /** CUSTOMER-CARD-RESIDENT-VIEW-2810: what the residents' app shows his people; null while it is not known, or for whoever may not see it. */
  @property({ attribute: false }) view: CustomerResidentView | null = null;
  @property({ type: Boolean }) viewLost = false;
  /** His number among the customers of the bills' own ids, for the way back from a meter. */
  @property() billing = '';
  /** Whose view of the app is open beside the card. */
  @state() private watching = '';
  /** A phone's open part ('' : the hub); a tablet's pair follows it. */
  @property() open: Part | '' = '';
  @state() private utility: 'power' | 'water' = 'power';

  static styles = [residentsCss, customerCss];

  private strip(c: Customer) {
    const phone = this.layout === 'phone';
    const left = c.elsewhere ? '' : lastDay(c.holdings, this.today);
    return html`<section class="panel strip" data-customer=${c.id}>
      ${c.kind === 'company' ? html`<span class="face" aria-hidden="true"><sw-icon name="building" size="24"></sw-icon></span>` : html`<sw-avatar decorative name=${c.name} size="48"></sw-avatar>`}
      <div class="id"><h2 title=${c.name}>${c.name}</h2>
        <p><span>${kindText(c)}</span>${c.partial && !c.number ? nothing : html`<span class="num">${numberText(c)}</span>`}${this.can.apart ? html`<button type="button" class="meter" data-apart @click=${() => this.say('card-apart')}>${tr('לא אותו לקוח?')}</button>` : nothing}${phone || !c.since ? nothing : html`<span data-since>${left ? tr('לקוח מ־{from} עד {to}', { from: day(c.since), to: day(left) }) : tr('לקוח מ־{from}', { from: day(c.since) })}</span>`}${taxText(c) && !phone ? html`<span>${taxText(c)}</span>` : nothing}${c.partial ? html`<span data-partial>${tr('חלק מהפרטים אינם פתוחים לך')}</span>` : nothing}</p></div>
      ${this.layout === 'wide' ? html`<div class="reach">
        ${c.phone ? html`<span><sw-icon name="phone" size="15"></sw-icon><bdi dir="ltr">${c.phone}</bdi></span>` : nothing}
        ${c.email ? html`<span title=${c.email}><sw-icon name="mail" size="15"></sw-icon><bdi dir="ltr">${c.email}</bdi></span>` : nothing}</div>` : nothing}
      <div class="acts">
        ${this.can.turnover === 'here' && !phone ? turnoverKey(() => this.say('card-turnover')) : nothing}
        ${this.can.edit ? html`<button type="button" class="pill" data-edit title=${tr('עריכת הלקוח')} aria-label=${phone ? tr('עריכת הלקוח') : nothing} @click=${() => this.say('card-edit')}><sw-icon name="edit" size="16"></sw-icon>${phone ? nothing : tr('עריכה')}</button>` : nothing}
      </div></section>`;
  }

  /** A part was opened or closed: whoever holds the card keeps it in the address (`card-part`). */
  private show(p: Part | '') {
    this.open = p;
    this.say('card-part', { part: p });
  }

  /** On a phone what was pressed is gone after the press: the focus goes to what took its place. */
  protected updated(changed?: Map<string, unknown>) {
    super.updated();
    const was = changed?.get('open');
    if (this.layout !== 'phone' || was === undefined) return;
    this.renderRoot.querySelector<HTMLElement>(this.open ? '[data-card-back]' : `[data-open="${String(was)}"]`)?.focus();
  }

  private has(c: Customer, p: Part): boolean {
    return !c.without?.includes(p);
  }
  /** The parts in the order, and without the ones hidden, of הגדרות › לשוניות. A wide screen shows them all at once. */
  private shownPairs(c: Customer) {
    return configureTabs('customers.card', CUSTOMER_CARD_PARTS).filter((k) => PAIRS[k.id as Pair].some((p) => this.has(c, p)));
  }

  private kpis(c: Customer) {
    const power = lastUse(c.power);
    const water = lastUse(c.water);
    const { toPay, late, ...sides } = owedOf(c);
    const house = unpaid(c.bills).some((b) => b.utility === 'house');
    const open = c.inquiries.filter((i) => i.open).length;
    const kpi = (color: string, value: TemplateResult | string, label: string, more: string[] = []) => html`<div class="kpi" style="--c:${color}"><span class="dot"></span><div><b><bdi>${value}</bdi></b><span class="l" title=${label}>${label}</span>${more.map((x) => html`<span class="more" data-difference>${x}</span>`)}</div></div>`;
    const money1 = late ? (house ? tr('חשמל ומים לתשלום, חלק באיחור') : tr('לתשלום, חלק באיחור')) : house ? tr('חשמל ומים לתשלום') : tr('לתשלום');
    const all = [
      this.has(c, 'bills') && (!c.without || c.owed) && !c.billsLost ? kpi(late ? 'var(--sw-danger)' : toPay ? 'var(--sw-warning)' : 'var(--sw-success)', money(toPay), money1, sidesText(sides)) : nothing,
      this.has(c, 'use') ? kpi('var(--sw-accent)', power ? html`${whole(power.value)} <small>${tr('קוט״ש')}</small>` : '-', power ? tr('חשמל, {month}', { month: monthText(power.month) }) : tr('חשמל')) : nothing,
      this.has(c, 'use') && (water || !c.without) ? kpi('var(--sw-accent)', water ? html`${whole(water.value)} <small>${tr('מ״ק')}</small>` : '-', water ? tr('מים, {month}', { month: monthText(water.month) }) : tr('מים')) : nothing,
      this.has(c, 'inquiries') ? kpi(open ? 'var(--sw-warning)' : 'var(--sw-success)', String(open), tr('פניות פתוחות')) : nothing,
    ].filter((x) => x !== nothing);
    return all.length ? html`<div class="kpis" style="--n:${all.length}" role="group" aria-label=${tr('הלקוח במספרים')}>${all}</div>` : nothing;
  }

  // ------------------------------------------------------------------------------------------------ the parts

  private head(icon: IconName, title: string, count: string, side: TemplateResult | typeof nothing = nothing) {
    return html`<h2><sw-icon name=${icon} size="17"></sw-icon><span class="t">${title}</span>${count ? html`<small>${count}</small>` : nothing}<span class="sp"></span>${side}</h2>`;
  }
  private add(label: string, event: string) {
    return this.can.places ? html`<button type="button" class="pill mini" data-add=${event} @click=${() => this.say(event)}><sw-icon name="plus" size="14"></sw-icon>${label}</button>` : nothing;
  }
  /** The day he came in was typed wrong. On a wide card, and on a tablet beside the hint of a turnover, the title row has no room for words: the icon alone. */
  private entryKey(c: Customer) {
    const label = tr('תיקון תאריך כניסה');
    return this.can.entry && c.holdings.length ? html`<button type="button" class="pill mini" data-entry-key title=${label} aria-label=${label} @click=${() => this.say('card-entry')}><sw-icon name="calendar" size="14"></sw-icon>${this.layout === 'wide' || (this.layout === 'mid' && this.can.turnover === 'unit') ? nothing : tr('תאריך כניסה')}</button>` : nothing;
  }
  /** A row of a list, leading to the screen it comes from when it has one. */
  private row(href: string | undefined, inside: TemplateResult, tone = '') {
    return href ? html`<div role="listitem"><a class="well ${tone}" href=${href}>${inside}</a></div>` : html`<div class="well ${tone}" role="listitem">${inside}</div>`;
  }

  private withTurns(rows: readonly Holding[]): (Holding | Turnover)[] {
    const turns = lastTurns(this.turns);
    const at = (h: Holding) => turns.filter((t) => t.place?.holding_id === h.id);
    return [...rows.flatMap((h) => [h, ...at(h)]), ...turns.filter((t) => !rows.some((h) => h.id === t.place?.holding_id))];
  }
  private units(c: Customer) {
    const rows = holdingsInOrder(c.holdings, this.today);
    const now = rows.filter((h) => isRunning(h, this.today)).length;
    const hint = tr('להחלפת לקוח באחת היחידות, פותחים את היחידה.');
    const says = this.can.turnover === 'unit';
    const tall = this.layout === 'phone';
    // on a wide card it stands in the title row, so it never takes the room of a unit
    const short = says && !tall ? html`<small class="hint" data-turnover-hint title=${hint}>${tr('להחלפת לקוח פותחים יחידה')}</small>` : nothing;
    return html`${this.head('floor', tr('יחידות'), now ? String(now) : '', html`${short}${this.entryKey(c)}${this.add(tr('יחידה'), 'card-add-unit')}`)}
      ${says && tall ? html`<p class="hintline" data-turnover-hint>${hint}</p>` : this.can.turnover === 'here' && tall ? html`<div class="turn">${turnoverKey(() => this.say('card-turnover'))}</div>` : nothing}
      ${rows.length || this.turns.length ? this.list('units', this.withTurns(rows), (x: Holding | Turnover) => {
        if ('undo' in x) return turnedRow(x, this.can.turned ?? NO_TURNS, (s) => this.say('card-turned', s));
        const h = x;
        const on = isRunning(h, this.today);
        return this.row(h.href, html`<sw-icon name=${placeKindIcon(h.type)} size="18"></sw-icon>
          <div class="tx"><span class="ttl"><b title=${h.what}>${h.what}</b>${on ? nothing : html`<span class="tag">${tr('הסתיים')}</span>`}</span><small><bdi>${h.where}</bdi> · ${spanText(h)}</small></div>`, on ? '' : 'past');
      }, tr('יחידות')) : this.nothingHere('floor', tr('הלקוח לא משויך ליחידה. שיוך יציג כאן גם את הדיירים והפניות.'))}`;
  }

  /** One of his people. Where the server says what the residents' app shows him, his row says it, and leads to it; his name leads to his own card. */
  private person(p: Contact) {
    const reach = html`<span class="tag ${p.left ? '' : p.app ? 'acc' : p.phone || p.channel === 'wa' ? 'ok' : ''}">${p.left ? tr('עזב') : reachText(p)}</span>`;
    const role = p.words ?? roleText(p.role);
    const seen = personOf(this.view, p.id);
    if (!seen) {
      return this.row(p.href, html`<sw-avatar decorative name=${p.name} size="28"></sw-avatar>
        <div class="tx"><b title=${p.name}>${p.name}</b><small>${role}${p.bills ? ` · ${billsText(p.billsUntil)}` : ''}</small></div>${reach}`, p.left ? 'past' : '');
    }
    const { text, tone } = seesLine(seen, p.billsUntil, this.view ?? undefined);
    // CUSTOMER-NUMBER-CHANGED-2810: no bill is of the days before the number, so only that it was changed, and when
    const changed = seen.new_number && changedWords(seen.new_number)?.text;
    return html`<div class="well person ${p.left ? 'past' : ''}" role="listitem" data-person=${p.id}><sw-avatar decorative name=${p.name} size="28"></sw-avatar>
      <div class="tx ttl">${p.href ? html`<a class="to" dir="auto" href=${p.href} title=${p.name}><b>${p.name}</b></a>` : html`<b dir="auto" title=${p.name}>${p.name}</b>`}${role ? html`<small>${role}</small>` : nothing}</div>${reach}${changed ? html`<small class="moved" data-number-changed>${changed}</small>` : nothing}
      <button type="button" class="meter see" data-sees=${tone} aria-haspopup="dialog" aria-label=${tr('{name}: {what}', { name: p.name, what: text })} @click=${() => (this.watching = p.id)}><sw-icon name=${this.view?.app_on && (tone === 'ok' || seen.bills.count) ? 'eye' : 'eyeOff'} size="15"></sw-icon><span>${text}</span><sw-icon class="go" name="chevron" size="13"></sw-icon></button></div>`;
  }

  /** What one of them sees, beside the card. Whatever is put right from there opens its own window, so it closes first. */
  private watched(c: Customer) {
    const p = c.contacts.find((x) => x.id === this.watching);
    const seen = p && personOf(this.view, p.id);
    if (!p || !seen) return nothing;
    const shut = () => (this.watching = '');
    return html`<sw-drawer modal open heading=${tr('מה {name} רואה', { name: shortName(p.name) })} subheading=${tr('באפליקציית הדיירים')} data-watched=${p.id} @close=${shut} @card-add-person=${shut} @card-entry=${shut}>
      <customer-resident-view .customerId=${c.id} .billing=${this.billing} .contact=${p} .person=${seen} .card=${this.view} ?stale=${this.viewLost} .can=${{ mark: this.can.mark ?? this.can.places, entry: this.can.entry ?? false }} .layout=${this.layout} today=${this.today}></customer-resident-view></sw-drawer>`;
  }

  /** What is said over the rows of his people about all of them. */
  private overPeople() {
    // read again and lost: what was read before stays, and it is said that it is not of now
    if (this.view && !this.viewLost) return this.view.app_on ? nothing : html`<div class="note-box" data-app-off><span>${tr('אפליקציית הדיירים סגורה, ולכן אף דייר לא רואה חשבונות.')}</span></div>`;
    if (this.viewLost) return html`<div class="note-box" data-view-lost><span>${tr('לא נטען מה הדיירים רואים באפליקציה.')}</span><button type="button" class="pill mini" @click=${() => this.say('card-view-read')}>${tr('לנסות שוב')}</button></div>`;
    return nothing;
  }

  private people(c: Customer) {
    return html`${this.head('users', tr('אנשי קשר'), c.contacts.length ? String(c.contacts.length) : '', this.add(tr('איש קשר'), 'card-add-person'))}
      ${this.overPeople()}
      ${c.contacts.length ? this.list('people', c.contacts, (p: Contact) => this.person(p), tr('אנשי קשר'))
        : this.nothingHere('users', tr('אין עדיין אנשי קשר.'))}`;
  }

  private bills(c: Customer) {
    const open = unpaid(c.bills);
    const lost = c.billsLost ? tr('חשבונות הלקוח לא נמצאים בגיבוי ששוחזר.') : '';
    const again = lost && this.can.match ? html`<a class="pill" href=${matchHref()} data-match-again><sw-icon name="link" size="15"></sw-icon>${tr('התאמה מחדש')}</a>` : nothing;
    return html`${this.head('list', tr('חשבונות ותשלומים'), open.length ? tr('{n} לתשלום', { n: open.length }) : '')}
      ${lost && c.bills.length ? html`<div class="note-box" data-bills-lost><span>${lost}</span>${again}</div>` : nothing}
      ${(c.moreBills ?? []).map((m) => html`<div class="note-box calm" data-more-bills=${m.utility}><span>${m.utility === 'water' ? tr('מוצגים {n} מתוך {all} חשבונות מים', { n: m.listed, all: m.all }) : tr('מוצגים {n} מתוך {all} חשבונות חשמל', { n: m.listed, all: m.all })}</span><a class="pill" href=${m.href}>${tr('לכל החשבונות')}</a></div>`)}
      ${c.bills.length ? this.list('bills', billsInOrder(c.bills), (b: Bill) => this.row(b.href, html`<sw-icon name=${utilityIcon(b.utility)} size="18"></sw-icon>
        <div class="tx"><b title=${billTitle(b)}>${billTitle(b)}</b><small>${billNote(b)}</small></div>
        <bdi class="sum num">${money(b.amount)}</bdi><span class="tag ${b.said ? '' : stateTone(b.state)}">${b.said ?? stateText(b.state)}</span>`), tr('חשבונות ותשלומים'))
        : this.nothingHere('list', lost || (c.partial && !c.owed ? tr('אין תשלומי ועד.') : c.number ? tr('אין עדיין חשבונות.') : tr('אין חשבונות. מספר לקוח ייקבע כשתיפתח קבוצת המונים הראשונה.')),
          this.can.account || again !== nothing ? html`${again}${this.can.account ? html`<button type="button" class="pill" data-open-account @click=${() => this.say('card-account')}><sw-icon name="bolt" size="15"></sw-icon>${tr('פתיחת קבוצת מוני חשמל')}</button>` : nothing}` : undefined)}`;
  }

  /** The product's card shows the chart of the meters themselves; the invented customers have months only. */
  private use(c: Customer) {
    if (c.meters?.some((m) => m.id)) return html`${this.head('activity', tr('צריכה'), '')}<customer-meter-use class="grow" ?tall=${this.layout === 'phone'} ?beside=${this.layout === 'wide'} .meters=${c.meters}></customer-meter-use>`;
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
        <customer-use-bars class="grow" .months=${months} unit=${unit}></customer-use-bars>${this.meters(c)}`
        : this.nothingHere('activity', c.useByBill ? tr('הצריכה תופיע אחרי החשבון הראשון.') : tr('אין עדיין קריאות מונה ללקוח הזה.'))}`;
  }

  /** The customer's meters, each leading to its one page; the values themselves are not drawn here again. */
  private meters(c: Customer) {
    const all = c.meters ?? [];
    if (!all.length) return nothing;
    const few = all.slice(0, this.layout === 'phone' ? 1 : 2);
    return html`<div class="meters" data-meters>${few.map((m) => html`<button type="button" class="meter" title=${tr('לדף המונה "{meter}"', { meter: m.name })} @click=${() => this.say('open-meter', { meter: m.name })}><sw-icon name=${this.utility === 'power' ? 'bolt' : 'drop'} size="14"></sw-icon><span>${m.name}</span></button>`)}
      ${all.length > few.length ? html`<button type="button" class="meter" @click=${() => this.say('open-meter', { meter: '' })}>${tr('ועוד {n} מונים', { n: all.length - few.length })}</button>` : nothing}</div>`;
  }

  private inquiries(c: Customer) {
    const open = c.inquiries.filter((i) => i.open).length;
    return html`${this.head('ticket', tr('פניות'), open ? tr('{n} פתוחות', { n: open }) : '')}
      ${c.inquiries.length ? this.list('inquiries', c.inquiries, (i: Inquiry) => this.row(i.href, html`<sw-icon name=${inquiryIcon(i)} size="18"></sw-icon>
        <div class="tx"><b title=${i.title}>${i.title}</b><small>${day(i.when)}</small></div>
        <span class="tag ${i.open ? 'warn' : 'ok'}">${i.open ? tr('פתוחה') : tr('טופלה')}</span>`), tr('פניות'))
        : this.nothingHere('ticket', tr('אין פניות.'))}`;
  }

  private draw(p: Part, c: Customer): TemplateResult {
    return p === 'units' ? this.units(c) : p === 'people' ? this.people(c) : p === 'bills' ? this.bills(c) : p === 'use' ? this.use(c) : this.inquiries(c);
  }
  private panel(p: Part, c: Customer) {
    return html`<section class="panel" data-part=${p}>${this.draw(p, c)}</section>`;
  }

  private hub(c: Customer) {
    const use = lastUse(c.power);
    const open = c.inquiries.filter((i) => i.open).length;
    const { toPay, late, ...sides } = owedOf(c);
    const now = c.holdings.filter((h) => isRunning(h, this.today));
    const line = (p: Part, icon: IconName, title: string, text: string, side: TemplateResult | string = '', tone = '') => html`<button type="button" class="well" data-open=${p} @click=${() => this.show(p)}>
      <span class="face sm" aria-hidden="true"><sw-icon name=${icon} size="17"></sw-icon></span><div class="tx"><b>${title}</b><small title=${text}>${text}</small></div>
      ${side ? (tone ? html`<span class="tag ${tone}">${side}</span>` : html`<bdi class="sum">${side}</bdi>`) : nothing}<sw-icon name="chevron" size="16"></sw-icon></button>`;
    const parts: Record<Part, () => TemplateResult> = {
      units: () => line('units', 'floor', tr('יחידות'), whereText(now)),
      bills: () => line('bills', 'list', tr('חשבונות ותשלומים'), c.billsLost ? tr('חשבונות הלקוח לא נמצאים בגיבוי ששוחזר.') : late ? tr('יש חשבון באיחור') : unpaid(c.bills).length ? tr('{n} לתשלום', { n: unpaid(c.bills).length }) : c.partial && !c.owed ? tr('אין תשלומי ועד.') : sidesText(sides)[0] ?? tr('אין מה לשלם'), c.billsLost || (c.without && !c.owed) ? '' : money(toPay)),
      use: () => line('use', 'activity', tr('צריכה'), use ? monthText(use.month) : tr('אין קריאות'), use ? html`${whole(use.value)} ${tr('קוט״ש')}` : ''),
      people: () => line('people', 'users', tr('אנשי קשר'), this.view?.people.length ? seeing(this.view) : c.contacts[0]?.name ?? tr('אין עדיין'), c.contacts.length ? String(c.contacts.length) : ''),
      inquiries: () => line('inquiries', 'ticket', tr('פניות'), c.inquiries[0]?.title ?? tr('אין פניות'), open ? tr('{n} פתוחות', { n: open }) : '', 'warn'),
    };
    const shown = this.shownPairs(c).flatMap((k) => PAIRS[k.id as Pair]).filter((p) => this.has(c, p));
    return html`<nav class="list hub grow" aria-label=${tr('חלקי הכרטיס')}>${shown.map((p) => parts[p]())}</nav>`;
  }

  render() {
    const c = this.customer;
    if (!c) return nothing;
    if (this.layout === 'phone') {
      const one = ALL.find((p) => p === this.open && this.has(c, p));
      if (!one) return html`${this.strip(c)}${this.hub(c)}`;
      return html`<button type="button" class="pill back" data-card-back @click=${() => this.show('')}>${tr('חזרה לכרטיס')}</button>
        <div class="board one">${this.panel(one, c)}</div>${this.watched(c)}`;
    }
    if (this.layout === 'wide') {
      const parts = ALL.filter((p) => this.has(c, p));
      return html`${this.strip(c)}${this.kpis(c)}<div class="board" data-parts=${parts.length}>${parts.map((p) => this.panel(p, c))}</div>${this.watched(c)}`;
    }
    const part = this.open;
    const pairs = this.shownPairs(c);
    const pair = (pairs.find((k) => part && PAIRS[k.id as Pair].includes(part)) ?? pairs[0])?.id as Pair | undefined;
    const shown = pair ? PAIRS[pair].filter((p) => this.has(c, p)) : [];
    return html`${this.strip(c)}${this.kpis(c)}
      ${pairs.length > 1 ? this.partTabs('customers.card', tr('חלקי הכרטיס'), pairs, pair ?? '', (id) => this.show(PAIRS[id as Pair].find((p) => this.has(c, p)) ?? ''), 'parts') : nothing}
      <div class="board ${shown.length > 1 ? 'two' : 'one'}" id="parts">${shown.map((p) => this.panel(p, c))}</div>${this.watched(c)}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'customer-card-view': CustomerCardView;
  }
}

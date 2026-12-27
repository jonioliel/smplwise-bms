import { css, html, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-dropdown';
import '../components/sw-segmented';
import '../components/sw-state-panel';
import './new-number';
import './use-bars';
import type { IconName } from '../components/sw-icon';
import type { ResidentBillRow, ResidentPlace, ResidentUsageKind } from '../api/generated/wire-tenants-resident';
import { describeError } from '../api/client';
import { residentsCss } from '../tenants/residents-styles';
import { tr } from '../i18n/msg/customer-card';
import { CustomerScreen } from './base';
import type { Contact } from './model';
import type { NewNumberSaid } from './new-number';
import { changedWords, numberWords } from './new-number-words';
import { residentViewOne, type CustomerResidentView, type ResidentViewOne, type ResidentViewPerson } from './resident-view';
import { askedText, billState, differenceText, hiddenText, moneyTexts, moreUnbilledText, noneText, onlyKind, periodText, settlesText, sinceText, waitingText, whyText, withoutText, withoutUseText, type Why } from './resident-view-words';
import { billHref, meterHref } from './routes';
import { customerCss } from './styles';
import { day, placeText } from './words';

/** What the reader may put right from here; each key is there only for whoever may press it. */
interface ViewCan {
  /** Who receives the bills is marked in the window of the people. */
  mark?: boolean;
  entry?: boolean;
}

const namesOf = (places: readonly ResidentPlace[]): string => places.map((p) => placeText({ unit_id: p.id, unit_name: p.name, label: null, floor_name: null })).join(', ');
const KIND_ICON: Record<ResidentBillRow['kind'], IconName> = { electricity: 'bolt', water: 'drop' };

/**
 * CUSTOMER-CARD-RESIDENT-VIEW-2810 `<customer-resident-view>`: what one of the customer's people sees in the residents' app - what stands between him
 * and the bills, each reason with the way to put it right, and then his bills and his consumption as the app answers him. The server's answer is
 * drawn as it is. Of the residents' page only its rules and words about the sum of a bill are here (resident/bills-logic.ts), so the two say the same.
 */
@customElement('customer-resident-view')
export class CustomerResidentViewPanel extends CustomerScreen {
  @property() customerId = '';
  @property() billing = '';
  @property() today = '';
  @property({ attribute: false }) contact: Contact | null = null;
  @property({ attribute: false }) person: ResidentViewPerson | null = null;
  /** The answer of the whole card: the app itself, and the bills that nobody is shown. */
  @property({ attribute: false }) card: CustomerResidentView | null = null;
  @property({ attribute: false }) can: ViewCan = {};
  /** The card was read again and the answer did not come: what stands here is of before. */
  @property({ type: Boolean }) stale = false;
  @state() private one: ResidentViewOne | null = null;
  @state() private error = '';
  /** Which consumption is drawn, when there is more than one. */
  @state() private use = '';
  private seq = 0;

  static styles = [residentsCss, customerCss, css`
    :host { gap: var(--sw-s-3); }
    .since { margin: 0; flex: none; display: flex; align-items: center; gap: var(--sw-s-2); color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .since sw-icon { flex: none; color: var(--sw-text-3); }
    .why { flex: none; display: flex; flex-direction: column; gap: var(--sw-s-1h); margin: 0; padding: 0; list-style: none; }
    .why .note-box { flex-wrap: wrap; }
    .why .note-box > span { flex: 1 1 14em; text-wrap: pretty; }
    h3 { margin: 0; flex: none; display: flex; align-items: center; gap: var(--sw-s-2); font-size: var(--sw-fs-md); font-weight: 800; color: var(--sw-heading); min-block-size: var(--sw-ctl-h-sm); }
    h3 small { font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-regular); color: var(--sw-text-2); }
    section { display: flex; flex-direction: column; gap: var(--sw-s-2); min-block-size: 0; min-inline-size: 0; }
    section.bills { flex: 1 1 0; }
    section.use { flex: 0 1 13rem; min-block-size: 9rem; }
    section.use customer-use-bars { flex: 1; }
    section.use sw-dropdown { max-inline-size: 60%; }
    .item { display: flex; }
    .well { flex: 1; min-inline-size: 0; flex-wrap: wrap; }
    .well .tx { flex: 1 1 7em; }
    .well .tx b { white-space: normal; }
    .well .sum { margin-inline-start: auto; }
    .well .settles { flex: 1 0 100%; margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .gap { margin: 0; flex: none; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
  `];

  protected willUpdate(changed: Map<string, unknown>) {
    // another person, or the card was read again after something was put right from here
    if (changed.has('person') || changed.has('customerId')) {
      const was = changed.get('person') as ResidentViewPerson | null | undefined;
      if (was?.card_id !== this.person?.card_id) this.one = null;
      void this.read();
    }
  }

  private async read() {
    const mine = ++this.seq;
    const id = this.person?.card_id;
    this.error = '';
    if (!id || !this.customerId) return;
    try {
      const one = await residentViewOne(this.customerId, id);
      if (mine === this.seq) this.one = one;
    } catch (e) {
      if (mine === this.seq) this.error = describeError(e);
    }
  }

  private get only() {
    return this.card ? onlyKind(this.card) : undefined;
  }

  // ------------------------------------------------------------------------------------------------ what stands in the way

  private fix(w: Exclude<Why, 'new_number'>): TemplateResult | typeof nothing {
    const key = (label: string, event: string) => html`<button type="button" class="pill mini" data-fix=${w} @click=${() => this.say(event)}>${label}</button>`;
    const link = (label: string, href: string) => html`<a class="pill mini" data-fix=${w} href=${href}>${label}</a>`;
    if (w === 'not_marked') return this.can.mark ? key(tr('לסימון'), 'card-add-person') : nothing;
    if (w === 'no_days') return this.can.entry ? key(tr('תאריך כניסה'), 'card-entry') : nothing;
    if (w === 'no_number' || w === 'no_app') return this.contact?.href ? link(tr('לכרטיס הדייר'), this.contact.href) : nothing;
    return w === 'no_unit' ? this.meter() : nothing;
  }

  /** To the meter that has to be given its unit. */
  private meter() {
    const h = this.card?.hidden.find((x) => x.meters.length);
    const meter = h?.meters[0];
    return h && meter ? html`<a class="pill mini" data-fix="no_unit" href=${meterHref({ id: meter.id, utility: h.kind === 'water' ? 'water' : 'power' }, this.billing)}>${tr('למונה {name}', { name: meter.name })}</a>` : nothing;
  }

  private why(p: ResidentViewPerson) {
    const off = this.card && !this.card.app_on;
    const hidden = p.starts_on || p.why.includes('no_unit') || p.why.includes('left') ? [] : (this.card?.hidden ?? []);
    // the word about a new number stands in one place whatever was said of it: after it is given it can be taken back, and the keyboard stays there
    const said = p.new_number && (numberWords(p.new_number) ?? changedWords(p.new_number)) ? p.new_number : null;
    const why = p.why.filter((w): w is Exclude<Why, 'new_number'> => w !== 'new_number');
    if (!why.length && !off && !hidden.length && !said && !p.waiting.count) return nothing;
    const row = (w: Exclude<Why, 'new_number'>) => html`<li class="note-box ${w === 'no_unit' || w === 'no_days' || w === 'no_number' ? '' : 'calm'}" data-why=${w}><span>${whyText(w, p, this.only)}</span>${this.fix(w)}</li>`;
    const number = said ? html`<li data-why="new_number"><new-number-bills box card-id=${p.card_id} .value=${said} @new-number=${(e: CustomEvent<NewNumberSaid>) => (e.detail.written ? this.say('card-view-read') : undefined)}></new-number-bills></li>`
      : p.waiting.count ? html`<li class="note-box" data-why="new_number"><span>${waitingText(p, this.only)}</span></li>` : nothing;
    return html`<ul class="why" aria-label=${tr('למה לא הכול מוצג לו')}>${off ? html`<li class="note-box" data-why="app_off"><span>${tr('אפליקציית הדיירים סגורה, ולכן אף דייר לא רואה חשבונות.')}</span></li>` : nothing}${number}${why.map(row)}${hidden.length ? html`<li class="note-box" data-why="hidden"><span>${hiddenText(hidden)}</span>${this.meter()}</li>` : nothing}</ul>`;
  }

  // ------------------------------------------------------------------------------------------------ what he sees

  private bill(b: ResidentBillRow) {
    const said = billState(b, this.today);
    const title = `${b.kind === 'water' ? tr('מים') : tr('חשמל')} · ${periodText(b.period)}`;
    const settles = settlesText(b);
    // the row is the item of the list, and the link in it stays a link for whoever hears it
    return html`<div class="item" role="listitem"><a class="well" data-bill=${b.id} href=${billHref({ id: b.id, utility: b.kind === 'water' ? 'water' : 'power' })}><sw-icon name=${KIND_ICON[b.kind]} size="18"></sw-icon>
      <div class="tx"><b title=${title}>${title}</b><small>${[namesOf(b.places), differenceText(b), b.due_on && said.tone && said.tone !== 'ok' ? tr('לתשלום עד {date}', { date: day(b.due_on) }) : ''].filter(Boolean).join(' · ')}</small></div>
      <bdi class="sum num">${askedText(b)}</bdi><span class="tag ${said.tone}">${said.text}</span>${settles ? html`<p class="settles" data-settles>${settles}</p>` : nothing}${moneyTexts(b).map((n) => html`<p class="settles" data-money=${n.key}>${n.text}</p>`)}</a></div>`;
  }

  private bills(p: ResidentViewPerson, one: ResidentViewOne) {
    const b = one.bills;
    const items = b?.items ?? [];
    const without = b?.unbilled ?? [];
    const rest = moreUnbilledText(without.length - 2);
    return html`<section class="bills" aria-label=${tr('החשבונות שלו באפליקציה')}><h3>${tr('חשבונות באפליקציה')}${items.length ? html`<small>${b?.more ? tr('{n} האחרונים', { n: items.length }) : String(items.length)}</small>` : nothing}</h3>
      ${items.length ? this.list('bills', items, (x) => this.bill(x), tr('חשבונות באפליקציה')) : this.nothingHere(p.bills.count ? 'list' : 'eyeOff', noneText(this.only))}
      ${withoutText(one) ? html`<p class="gap" data-without>${withoutText(one)}</p>` : nothing}
      ${one.other_customer ? html`<p class="gap" data-other-customer>${tr('יש לו חשבונות גם דרך לקוח אחר, והם בכרטיס של אותו לקוח.')}</p>` : nothing}
      ${without.slice(0, 2).map((u) => html`<p class="gap" data-unbilled>${tr('{kind}, {when}: עוד אין חשבון על הימים האלה.', { kind: u.kind === 'water' ? tr('מים') : tr('חשמל'), when: periodText(u.period) })}</p>`)}
      ${rest ? html`<p class="gap" data-unbilled-more>${rest}</p>` : nothing}</section>`;
  }

  private usage(one: ResidentViewOne) {
    const all = one.usage.filter((u) => u.months.length); // as the app does: a kind that nothing was read of stands there too, and says so
    const read = (u: ResidentUsageKind) => u.months.some((m) => m.quantity !== null);
    const gone = one.bills ? withoutUseText(one) : '';
    const said = gone ? html`<p class="gap" data-without-use>${gone}</p>` : nothing;
    if (!all.length) return said;
    const id = (u: ResidentUsageKind) => `${u.kind}:${u.places.map((x) => x.id).join('+')}`;
    const kinds = new Set(all.map((u) => u.kind));
    const name = (u: ResidentUsageKind) => {
      const kind = u.kind === 'water' ? tr('מים') : tr('חשמל');
      return all.length === kinds.size ? kind : [kind, namesOf(u.places)].filter(Boolean).join(' · ');
    };
    const now = all.find((u) => id(u) === this.use) ?? all.find(read) ?? (all[0] as ResidentUsageKind);
    const options = all.map((u) => ({ value: id(u), label: name(u) }));
    const label = tr('איזו צריכה מוצגת');
    const pick = all.length < 2 ? nothing
      : all.length === 2 && all.length === kinds.size ? html`<sw-segmented size="sm" label=${label} .options=${options} .value=${id(now)} @change=${(e: CustomEvent<{ value: string }>) => (this.use = e.detail.value)}></sw-segmented>`
        : html`<sw-dropdown ?tall=${this.layout === 'phone'} dd-style=${this.tabsMode.ddStyle} dd-size=${this.tabsMode.ddSize} dd-ring=${this.tabsMode.ddRing} dd-panel=${this.tabsMode.ddPanel} label=${label} .items=${options.map((o) => ({ id: o.value, label: o.label }))} .value=${id(now)} @change=${(e: CustomEvent<{ id: string }>) => (this.use = e.detail.id)}></sw-dropdown>`;
    return html`<section class="use" aria-label=${tr('הצריכה שלו באפליקציה')}><h3>${tr('צריכה באפליקציה')}<span class="sp"></span>${pick}</h3>
      ${read(now) ? html`<customer-use-bars class="grow" style="max-inline-size:${3.5 * now.months.length}rem" .months=${now.months.map((m) => ({ month: m.month, value: m.quantity === null ? null : Number(m.quantity) }))} unit=${now.unit === 'm3' ? tr('מ״ק') : tr('קוט״ש')}></customer-use-bars>`
        : html`<p class="gap" data-no-reading>${tr('{what}: באפליקציה כתוב "אין נתונים", כי אין קריאות.', { what: name(now) })}</p>`}${said}</section>`;
  }

  render() {
    const p = this.person;
    if (!p) return nothing;
    const { one } = this;
    const open = this.card?.app_on ?? true;
    return html`<p class="since" data-since><sw-icon name=${p.since && open ? 'eye' : 'eyeOff'} size="17"></sw-icon>${sinceText(p, open)}</p>
      ${this.stale ? html`<div class="note-box" data-stale role="status"><span>${tr('מה שמוצג כאן לא התעדכן.')}</span><button type="button" class="pill mini" @click=${() => this.say('card-view-read')}>${tr('לנסות שוב')}</button></div>` : nothing}${this.why(p)}
      ${one ? html`${this.bills(p, one)}${this.usage(one)}`
        : this.error ? html`<sw-state-panel state="error" compact heading=${tr('מה שמוצג לו לא נטען')} hint=${this.error} actionLabel=${tr('לנסות שוב')} @action=${() => void this.read()}></sw-state-panel>`
          : html`<sw-state-panel state="loading" compact></sw-state-panel>`}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'customer-resident-view': CustomerResidentViewPanel;
  }
}

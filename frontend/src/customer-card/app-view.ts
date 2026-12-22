import { css, html, nothing, svg, unsafeCSS, type TemplateResult } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import '../components/sw-segmented';
import tokensCss from '../resident/tokens.css?inline';
import pageCss from '../resident/styles.css?inline';
import { ICONS } from '../resident/dom';
import { tr } from '../i18n/msg/customer-card';
import './use-bars';
import { CustomerScreen } from './base';
import { BUILDING, CUSTOMERS, customerOf } from './fixtures';
import { billsSeenBy, lastUse, useSeenBy, type Bill, type Customer, type Period } from './model';
import { day, money, monthText, utilityText, whole } from './words';

type Page = 'home' | 'bill' | 'receipt';
const PAGES: readonly Page[] = ['home', 'bill', 'receipt'];
const WALLET = 'M3 7.5A1.5 1.5 0 0 1 4.5 6h13A1.5 1.5 0 0 1 19 7.5V9h1.5v6H19v1.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 3 16.5zM15 12h.01M3 9h16';
const BOLT = 'M13 3 5 13.5h6L10 21l8-10.5h-6z';
const DROP = 'M12 3.5s6 6.4 6 10.6a6 6 0 0 1-12 0c0-4.2 6-10.6 6-10.6z';
const SHARE = 'M12 15V4M8 7.5 12 3.5l4 4M5 12v8h14v-8';
/** The residents' page's own sheet inside this element: its root rules move to the phone that is drawn. */
const inPhone = (sheet: string): string => sheet.replaceAll(':root', '.device').replace(/html, body \{/, '.device {').replace(/\nhtml \{/, '\n.device {').replaceAll('100dvh', '100%').replaceAll('100vh', '100%');

/**
 * CUSTOMER-CARD-2780 `<customer-app-view>`: what a resident sees in his own app - the last bill on the home page, the bill with the
 * consumption from the day he moved in, and the receipt of a paid one. Drawn with the residents' page's real stylesheet and words of the
 * same size. The rule it shows: only the bills of his own customer, and only from the day he entered (`billsSeenBy`); the page never says
 * that somebody was there before him.
 */
@customElement('customer-app-view')
export class CustomerAppView extends CustomerScreen {
  @property() page: Page = 'home';

  static styles = [unsafeCSS(inPhone(tokensCss)), unsafeCSS(inPhone(pageCss)), css`
    :host { display: flex; flex-direction: column; gap: 0.75rem; flex: 1; block-size: 100%; min-block-size: 0; }
    .phones { flex: 1; min-block-size: 0; display: flex; justify-content: center; align-items: stretch; gap: clamp(0.75rem, 2.4vw, 3rem); }
    .device { flex: 0 1 23rem; padding: 0; gap: 0; min-inline-size: 0; max-block-size: 56rem; margin-block: auto; block-size: 100%; border-radius: 2.25rem; overflow: hidden; border: 0.375rem solid var(--sw-heading); box-shadow: var(--sw-shadow); min-block-size: 0; }
    .device .frame { inline-size: 100%; block-size: 100%; min-block-size: 0; overflow: hidden; border: 0; box-shadow: none; }
    .device .content { overflow: hidden; min-block-size: 0; padding-block-end: 0.75rem; }
    .device .top { padding-block: 0.875rem 0.625rem; }
    :host([data-layout='phone']) .device { border: 0; border-radius: var(--sw-r-lg); flex: 1; }
    .amount { font-size: 2rem; font-weight: 800; line-height: 1.1; font-variant-numeric: tabular-nums; letter-spacing: -0.01em; }
    .rowl { display: flex; align-items: baseline; justify-content: space-between; gap: 0.75rem; font-size: 0.9375rem; color: var(--sw-text-2); }
    .rowl b { color: var(--sw-text); font-weight: 650; text-align: end; overflow-wrap: anywhere; min-inline-size: 0; }
    .lines { display: flex; flex-direction: column; gap: 0.5rem; }
    :host-context([dir='rtl']) .ic.flip { transform: scaleX(-1); }
    .turn { flex: none; }
    customer-use-bars { block-size: 6.75rem; }
    .card .actions .btn { flex: 1 1 0; }
    .done { display: grid; justify-items: center; gap: 0.375rem; text-align: center; }
    .done .ok-ic { display: grid; place-items: center; inline-size: 3rem; block-size: 3rem; border-radius: 50%; background: var(--sw-success-soft); color: var(--sw-success); }
  `];

  private ic(d: string, cls = 'ic') {
    return html`<svg viewBox="0 0 24 24" aria-hidden="true" class=${cls}>${svg`<path d=${d}></path>`}</svg>`;
  }

  private tabs(on: 'home' | 'pay') {
    const tab = (d: string, label: string, here: boolean) => html`<button type="button" class="tab" aria-current=${here ? 'page' : 'false'}><span class="tab-ic">${this.ic(d)}</span><span class="tab-label">${label}</span></button>`;
    return html`<nav class="tabs" aria-label=${tr('חלקי האפליקציה')}>${tab(ICONS.home, tr('בית'), on === 'home')}${tab(ICONS.chat, tr('פניות'), false)}${tab(WALLET, tr('תשלומים'), on === 'pay')}${tab(ICONS.settings, tr('הגדרות'), false)}</nav>`;
  }

  private frame(on: 'home' | 'pay', where: string, body: TemplateResult) {
    return html`<div class="device"><div class="frame"><header class="top"><div class="who"><h1>${BUILDING}</h1><span class="units">${where}</span></div></header>
      <main class="content"><div class="section">${body}</div></main>${this.tabs(on)}</div></div>`;
  }

  private back(text: string) {
    return html`<button type="button" class="btn soft back">${this.ic(ICONS.back, 'ic flip')}${text}</button>`;
  }

  private home(c: Customer, bill: Bill | undefined, paid: Bill | undefined, stay: Period) {
    return html`<p class="hello">${tr('שלום, {name}', { name: c.contacts[0]?.name ?? c.name })}</p>
      ${bill ? html`<section class="card"><div class="card-head">${this.ic(BOLT)}<h2 class="grow">${utilityText(bill.utility)}, ${monthText(bill.to)}</h2><span class="tag warn">${tr('לתשלום')}</span></div>
        <div class="amount"><bdi>${money(bill.amount)}</bdi></div><p>${tr('לתשלום עד {date}', { date: day(bill.due) })}</p>
        <div class="actions"><button type="button" class="btn">${tr('לחשבון')}</button><button type="button" class="btn soft">${tr('שילמתי')}</button></div></section>`
        : html`<section class="card"><div class="card-head">${this.ic(WALLET)}<h2>${tr('אין חשבון לתשלום')}</h2></div><p>${tr('כשיישלח חשבון, הוא יופיע כאן.')}</p></section>`}
      ${paid ? html`<section class="card"><div class="card-head">${this.ic(DROP)}<h2 class="grow">${utilityText(paid.utility)}, ${monthText(paid.to)}</h2><span class="tag ok">${tr('שולם')}</span></div>
        <div class="rowl"><bdi>${money(paid.amount)}</bdi><button type="button" class="btn soft small">${tr('לקבלה')}</button></div></section>` : nothing}
      <p class="hint">${tr('החשבונות מוצגים מיום הכניסה, {date}.', { date: day(stay.from) })}</p>`;
  }

  private bill(c: Customer, bill: Bill | undefined, stay: Period) {
    const months = useSeenBy(c.power, stay).filter((m) => m.value !== null);
    const last = lastUse(months);
    return html`${this.back(tr('כל החשבונות'))}
      ${bill ? html`<section class="card"><div class="card-head">${this.ic(BOLT)}<h2 class="grow">${tr('חשבון {what}', { what: `${utilityText(bill.utility)}, ${monthText(bill.to)}` })}</h2></div>
        <div class="amount"><bdi>${money(bill.amount)}</bdi></div>
        <div class="lines"><div class="rowl"><span>${tr('תקופה')}</span><b><bdi>${day(bill.from)}</bdi> - <bdi>${day(bill.to)}</bdi></b></div>
          <div class="rowl"><span>${tr('צריכה')}</span><b>${last ? tr('{n} קוט״ש', { n: whole(last.value) }) : '-'}</b></div><div class="rowl"><span>${tr('לתשלום עד')}</span><b>${day(bill.due)}</b></div></div>
        <div class="actions"><button type="button" class="btn">${tr('שילמתי')}</button><button type="button" class="btn soft">${tr('קובץ החשבון')}</button></div></section>` : nothing}
      <section class="card"><div class="card-head">${this.ic(ICONS.clock)}<h2 class="grow">${tr('הצריכה שלכם')}</h2></div>
        ${months.length ? html`<customer-use-bars .months=${months} unit=${tr('קוט״ש')}></customer-use-bars>` : html`<p>${tr('הצריכה תוצג אחרי החודש המלא הראשון.')}</p>`}</section>`;
  }

  private receipt(c: Customer, paid: Bill | undefined) {
    return html`${this.back(tr('כל החשבונות'))}
      ${paid ? html`<section class="card"><div class="done"><span class="ok-ic">${this.ic(ICONS.check)}</span><h2>${tr('התשלום התקבל')}</h2><div class="amount"><bdi>${money(paid.amount)}</bdi></div></div>
        <div class="lines"><div class="rowl"><span>${tr('עבור')}</span><b>${utilityText(paid.utility)}, ${monthText(paid.to)}</b></div>
          <div class="rowl"><span>${tr('על שם')}</span><b>${c.name}</b></div><div class="rowl"><span>${tr('חשבון')}</span><b><bdi>${paid.number}</bdi></b></div>
          <div class="rowl"><span>${tr('שולם בתאריך')}</span><b>${day('2026-12-10')}</b></div><div class="rowl"><span>${tr('אמצעי תשלום')}</span><b>${tr('העברה בנקאית')}</b></div></div>
        <div class="actions"><button type="button" class="btn">${this.ic(ICONS.download)}${tr('שמירה')}</button><button type="button" class="btn soft">${this.ic(SHARE)}${tr('שיתוף')}</button></div></section>
      <p class="hint">${tr('זהו אישור תשלום. חשבונית מס נשלחת בנפרד, אם הוסכם כך.')}</p>` : html`<div class="empty"><h2>${tr('אין עדיין קבלות')}</h2></div>`}`;
  }

  private draw(p: Page) {
    const c = this.data === 'demo' ? (CUSTOMERS[1] ?? customerOf('c2', 'demo')) : customerOf('', this.data);
    const stay: Period = { from: c.holdings[0]?.from ?? c.since, until: null };
    const seen = billsSeenBy(c.bills, stay);
    const open = seen.find((b) => b.state !== 'paid' && b.utility === 'power');
    const paid = seen.find((b) => b.state === 'paid');
    const where = c.holdings.slice(0, 2).map((h) => h.what).join(', ') || c.name;
    return p === 'home' ? this.frame('home', where, this.home(c, open, paid, stay)) : p === 'bill' ? this.frame('pay', where, this.bill(c, open, stay)) : this.frame('pay', where, this.receipt(c, paid));
  }

  render() {
    if (this.layout !== 'phone') return html`<div class="phones">${(this.layout === 'mid' ? PAGES.slice(0, 2) : PAGES).map((p) => this.draw(p))}</div>`;
    return html`<sw-segmented class="turn" block label=${tr('מסך באפליקציה')} .options=${[{ value: 'home', label: tr('בית') }, { value: 'bill', label: tr('חשבון') }, { value: 'receipt', label: tr('קבלה') }]} .value=${this.page}
        @change=${(e: CustomEvent<{ value: string }>) => (this.page = e.detail.value as Page)}></sw-segmented><div class="phones">${this.draw(this.page)}</div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'customer-app-view': CustomerAppView;
  }
}

import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-button';
import '../components/sw-checkbox';
import '../components/sw-dialog';
import '../components/sw-dropdown';
import '../components/sw-field';
import { ApiError, describeError } from '../api/client';
import { changeStay, separateCustomer, type AccountRef } from '../api/customers';
import { dateInputLang } from '../api/day-format';
import type { CustomerCard, CustomerHolding } from '../api/generated/wire-customers';
import { checkedOf } from '../components/sw-checkbox-logic';
import { TabsModeController } from '../shell/tabs-mode';
import { residentsCss } from '../tenants/residents-styles';
import { tr } from '../i18n/msg/customer-card';
import { billHref, cardHref } from './routes';
import { day, placeText } from './words';

export type CardCorrection = '' | 'entry' | 'apart';
type StopBill = { medium: string; id: string | null; number: string | null; starts_on: string; ends_on: string; state: string };
type AskedAccount = AccountRef & { name: string; first_day: string };

/** What a refusal carries, when it is the one that is asked about. */
const said = <T>(e: unknown, code: string, key: string): readonly T[] => {
  const list = e instanceof ApiError && e.code === code ? (e.body.details as Record<string, unknown> | undefined)?.[key] : undefined;
  return Array.isArray(list) ? (list as T[]) : [];
};

/**
 * CUSTOMER-FIXUPS-2790 `<customer-card-corrections>`: putting right what was typed wrong, from the customer card. `entry`: the day he came
 * in, with the bill that stands in the way or the question which accounts belong to the place. `apart`: the customer of the bills is
 * somebody else after all - what stays on this card and what goes, before it is done. The rules are the server's (services/customer_corrections.py).
 */
@customElement('customer-card-corrections')
export class CustomerCardCorrections extends LitElement {
  @property({ attribute: false }) card: CustomerCard | null = null;
  @property() open: CardCorrection = '';
  @property({ type: Boolean }) tall = false;
  @state() private stay = '';
  @state() private from = '';
  @state() private name = '';
  @state() private bills: readonly StopBill[] = [];
  @state() private asked: readonly AskedAccount[] = [];
  @state() private picked: ReadonlySet<string> = new Set();
  /** The customer of the bills, after the two were taken apart. */
  @state() private other: { id: string; customer_number: string; name: string } | null = null;
  @state() private phoneOnCard = false;
  @state() private busy = false;
  @state() private error = '';
  private readonly tabsMode = new TabsModeController(this, 'area');

  static styles = [residentsCss, css`
    :host { display: contents; }
    .body { display: flex; flex-direction: column; gap: var(--sw-s-3); }
    .acts { display: flex; flex-wrap: wrap; gap: var(--sw-s-2); }
    .err, .hint { margin: 0; }
    .err { color: var(--sw-danger-text); }
    .hint { color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .sides { display: grid; grid-template-columns: repeat(auto-fit, minmax(calc(var(--sw-s-10) * 4), 1fr)); gap: var(--sw-s-3); }
    .side { display: flex; flex-direction: column; gap: var(--sw-s-1); padding: var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
    .side b, .side span { overflow-wrap: anywhere; }
    .side span { color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
  `];

  protected willUpdate(changed: Map<string, unknown>) {
    if (!changed.has('open') || !this.open) return;
    const c = this.card;
    this.error = '';
    this.busy = false;
    this.other = null;
    this.asked = this.bills = [];
    if (!c) return;
    this.pickStay((c.holdings.find((h) => h.running) ?? c.holdings[0])?.id ?? '');
    this.name = c.contacts.find((p) => !p.left)?.name ?? c.name;
  }

  private pickStay(id: string) {
    this.stay = id;
    this.from = this.card?.holdings.find((h) => h.id === id)?.starts_on ?? '';
    this.forget();
  }
  /** Another day or another place: what the server said was about the one before. */
  private forget() {
    this.error = '';
    this.asked = this.bills = [];
    this.picked = new Set();
  }

  private close() {
    this.dispatchEvent(new CustomEvent('close'));
  }

  private async send(what: () => Promise<CustomerCard>, end: boolean) {
    if (this.busy) return;
    this.busy = true;
    this.error = '';
    this.bills = [];
    try {
      const card = await what();
      this.dispatchEvent(new CustomEvent('changed', { detail: { card } }));
      if (end) this.close();
    } catch (e) {
      this.error = describeError(e);
      this.bills = said<StopBill>(e, 'customer_entry_billed', 'bills');
      const asked = said<AskedAccount>(e, 'customer_accounts_needed', 'accounts');
      if (asked.length) {
        this.asked = asked;
        this.error = '';
      }
    } finally {
      this.busy = false;
    }
  }

  private spanOf(h: CustomerHolding): string {
    return [placeText(h), h.starts_on ? tr('מ־{from}', { from: day(h.starts_on) }) : '', h.running ? '' : tr('הסתיים')].filter(Boolean).join(' · ');
  }

  private entryForm(c: CustomerCard) {
    const h = c.holdings.find((x) => x.id === this.stay);
    const accounts = this.asked.length ? this.asked.filter((a) => this.picked.has(a.id)).map(({ medium, id }) => ({ medium, id })) : undefined;
    const save = () => void this.send(() => changeStay(c.id, this.stay, { revision: c.revision, starts_on: this.from, ...(accounts ? { accounts } : {}) }), true);
    return html`<div class="body">
        ${c.holdings.length > 1 ? html`<sw-field label=${tr('באיזה מקום')}><sw-dropdown block ?tall=${this.tall} dd-style=${this.tabsMode.ddStyle} dd-size=${this.tabsMode.ddSize} dd-ring=${this.tabsMode.ddRing} dd-panel=${this.tabsMode.ddPanel}
          label=${tr('באיזה מקום')} .items=${c.holdings.map((x) => ({ id: x.id, label: this.spanOf(x) }))} .value=${this.stay} data-stay @change=${(e: CustomEvent<{ id: string }>) => this.pickStay(e.detail.id)}></sw-dropdown></sw-field>` : nothing}
        <sw-field label=${tr('היום הראשון של הלקוח')}><input type="date" lang=${dateInputLang()} data-entry .value=${this.from} max=${h?.ends_on ?? ''} @input=${(e: Event) => { this.from = (e.target as HTMLInputElement).value; this.forget(); }} /></sw-field>
        ${this.asked.length ? html`<p class="hint">${tr('ללקוח יש עוד מקומות. סמנו אילו קבוצות מונים שייכות למקום הזה, והן יתחילו מאותו יום.')}</p>
          <div class="list" role="list" data-asked>${this.asked.map((a) => html`<div class="well" role="listitem"><sw-checkbox label=${a.name} ?checked=${this.picked.has(a.id)} ?disabled=${this.busy}
            @change=${(e: Event) => { const next = new Set(this.picked); if (checkedOf(e)) next.add(a.id); else next.delete(a.id); this.picked = next; }}>${a.name} · ${a.medium === 'water' ? tr('מים') : tr('חשמל')}</sw-checkbox></div>`)}</div>`
          : html`<p class="hint">${tr('החשבונות והצריכה של הלקוח מתחילים מהיום הזה. חשבון שכבר הופק לא משתנה.')}</p>`}
        ${this.problem()}
        ${this.bills.some((b) => b.id) ? html`<div class="row" data-stop-bills>${this.bills.filter((b) => b.id).slice(0, 3).map((b) => html`<a class="pill" href=${billHref({ id: b.id ?? '', utility: b.medium })}>${b.number ? tr('לחשבון {n}', { n: b.number }) : tr('לטיוטה')}</a>`)}</div>` : nothing}</div>
      ${this.foot(tr('שמירה'), save, !this.from || this.from === (h?.starts_on ?? ''))}`;
  }

  private apartForm(c: CustomerCard) {
    const { billing } = c;
    if (this.other) {
      return html`<div class="body" data-apart-done role="status"><p class="hint">${tr('הכרטיסים הופרדו. לקוח {n}, {name}, הוא עכשיו לקוח נפרד עם החשבונות שלו.', { n: this.other.customer_number, name: this.other.name })}</p>${this.phoneOnCard ? html`<p class="hint" data-phone-on-card>${tr('מספר טלפון, אם נרשם, נשאר בכרטיס הדייר.')}</p>` : nothing}</div>
        <div class="acts" slot="footer"><a class="pill" data-to-other href=${cardHref('', this.other.id)}>${tr('ללקוח {n}', { n: this.other.customer_number })}</a><sw-button variant="primary" @click=${() => this.close()}>${tr('סיום')}</sw-button></div>`;
    }
    const places = c.holdings.filter((h) => h.running).map((h) => placeText(h));
    const people = c.contacts.filter((p) => !p.left).map((p) => p.name);
    const save = () => void this.send(async () => {
      const done = await separateCustomer(c.id, { revision: c.revision, name: this.name.trim() });
      this.other = done.billing;
      this.phoneOnCard = done.phone_on_card;
      return done.customer;
    }, false);
    return html`<div class="body">
        <div class="sides">
          <div class="side" data-stays><b>${tr('נשאר בכרטיס הזה')}</b><span>${places.join(', ') || tr('בלי יחידה')}</span><span>${people.join(', ') || tr('בלי אנשי קשר')}</span><span>${tr('הפניות')}</span></div>
          <div class="side" data-goes><b>${tr('יוצא ללקוח נפרד')}</b><span>${tr('לקוח {n}', { n: billing?.customer_number ?? '' })}, ${c.name}</span><span>${tr('החשבונות, הקריאות והמונים')}</span></div>
        </div>
        <sw-field label=${tr('שם הלקוח שנשאר ביחידה')}><input name="apart-name" dir="auto" maxlength="200" .value=${this.name} @input=${(e: Event) => (this.name = (e.target as HTMLInputElement).value)} /></sw-field>
        <p class="hint">${c.contacts.some((p) => p.sees_bills) ? tr('שום חשבון, קריאה או פנייה לא נמחקים. מי שסומן כאן כמקבל חשבונות יפסיק לקבל אותם.') : tr('שום חשבון, קריאה או פנייה לא נמחקים.')}</p>
        ${this.problem()}</div>
      ${this.foot(tr('הפרדה לשני לקוחות'), save, !this.name.trim())}`;
  }

  private problem() {
    return this.error ? html`<p class="err" role="alert">${this.error}</p>` : nothing;
  }
  private foot(label: string, save: () => void, off: boolean) {
    return html`<div class="acts" slot="footer"><sw-button @click=${() => this.close()}>${tr('ביטול')}</sw-button><sw-button variant="primary" data-save ?disabled=${off || this.busy} @click=${save}>${label}</sw-button></div>`;
  }

  render() {
    const c = this.card;
    if (!c || !this.open) return nothing;
    return html`<sw-dialog open heading=${this.open === 'entry' ? tr('תיקון תאריך כניסה') : tr('זה לא אותו לקוח')} subheading=${c.name} data-correct=${this.open} @close=${() => this.close()}>
      ${this.open === 'entry' ? this.entryForm(c) : this.apartForm(c)}</sw-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'customer-card-corrections': CustomerCardCorrections;
  }
}

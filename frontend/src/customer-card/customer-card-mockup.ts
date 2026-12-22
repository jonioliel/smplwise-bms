import { LitElement, css, html, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-page';
import '../components/sw-dropdown';
import '../components/sw-icon';
import { ToastController } from '../components/toast-controller';
import { navigate, parseRoute } from '../router';
import { tr } from '../i18n/msg/customer-card';
import { TabsModeController } from '../shell/tabs-mode';
import type { Layout } from './base';
import './accounts-view';
import './app-view';
import './card-view';
import './create-dialog';
import type { Door, Where } from './create-dialog';
import './match-view';
import './place-view';
import './same-dialog';
import { TODAY, customerOf, customersOf, metersOf, proposalsOf, type DataSet } from './fixtures';
import { sameCustomers, type Customer, type Person } from './model';

type View = 'card' | 'place' | 'accounts' | 'match' | 'app';
type Dialog = '' | Door | 'same' | 'turnover';
const VIEWS: readonly View[] = ['card', 'place', 'accounts', 'match', 'app'];
const DATA: readonly DataSet[] = ['demo', 'worst', 'empty'];
/** An invented customer as the card draws one: the names of his meters (their pages are not in the mockup), and inquiries only. */
const pictured = (id: string, data: DataSet): Customer => {
  const c = customerOf(id, data);
  return { ...c, inquiries: c.inquiries.filter((i) => i.kind === 'ticket'), meters: metersOf(c).map((name) => ({ id: '', utility: 'power', name, href: '' })) };
};
const oneOf = <T extends string>(list: readonly T[], value: string | null, other: T): T => list.find((x) => x === value) ?? other;

/**
 * CUSTOMER-CARD-2780 (MOCKUP, for the owner's approval; nothing is saved and nothing reaches a server): one customer behind the electricity
 * and water bills, the residents and businesses, and the residents' app. `#/mockup/customer-card/<card|place|accounts|match|app>`.
 * Not in the menu; fetched only when its address is opened (shell/lazy-screens.ts). Query: `who` (customer), `unit`, `part`, `dlg`
 * (bills | people | same | turnover), `where` (one | some | floor | none), `step`, `page` (home | bill | receipt), `data` (demo | worst | empty).
 */
@customElement('customer-card-mockup')
export class CustomerCardMockup extends LitElement {
  private readonly tabsMode = new TabsModeController(this, 'area');
  @state() private view: View = 'card';
  @state() private data: DataSet = 'demo';
  @state() private layout: Layout = 'wide';
  @state() private who = 'c1';
  @state() private unit = 'u412';
  @state() private section = '';
  @state() private page = 'home';
  @state() private dialog: Dialog = '';
  @state() private where: Where = 'one';
  @state() private step = 1;
  @state() private decided: ReadonlySet<string> = new Set();
  @state() private turnover = false;
  @state() private typed: Person & { place: string } = { name: tr('ענבר גלים דפוס'), phone: '+972-50-555-0142', taxId: '510000142', place: tr('חנות {n}', { n: 11 }) };
  private readonly toaster = new ToastController(this, { ms: 3000 });
  private ro?: ResizeObserver;
  private readonly onHash = () => this.readRoute();

  static styles = css`
    :host { display: flex; flex-direction: column; min-block-size: 0; block-size: 100%; overflow: hidden; }
    sw-page { flex: 1; block-size: 100%; min-block-size: 0; padding-block-end: 0; display: flex; flex-direction: column; }
    .room { flex: 1; min-block-size: 0; display: flex; padding-block-end: var(--sw-s-4); }
    .room > * { min-inline-size: 0; }
    .demo { display: inline-flex; align-items: center; gap: var(--sw-s-1h); padding: var(--sw-s-1) var(--sw-s-2); border-radius: var(--sw-r-pill); background: var(--sw-warning-soft); color: var(--sw-warning-text); font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold); white-space: nowrap; }
    .toast { position: fixed; inset-block-end: var(--sw-s-10); inset-inline: 0; margin-inline: auto; inline-size: fit-content; z-index: var(--sw-z-modal); display: flex; align-items: center; gap: var(--sw-s-2); padding: var(--sw-s-2) var(--sw-s-4); border-radius: var(--sw-r-pill); background: var(--sw-success-soft); color: var(--sw-success-text); box-shadow: var(--sw-shadow-2, var(--sw-shadow-1)); font-weight: var(--sw-fw-semibold); }
  `;

  connectedCallback() {
    super.connectedCallback();
    this.readRoute();
    window.addEventListener('hashchange', this.onHash);
    this.ro = new ResizeObserver(([e]) => {
      const w = e?.contentRect.width ?? 0;
      this.layout = w < 640 ? 'phone' : w < 1080 ? 'mid' : 'wide';
    });
    this.ro.observe(this);
  }

  disconnectedCallback() {
    window.removeEventListener('hashchange', this.onHash);
    this.ro?.disconnect();
    super.disconnectedCallback();
  }

  private readRoute() {
    const r = parseRoute();
    const q = (k: string) => r.params.get(k) ?? '';
    this.view = oneOf(VIEWS, r.segments[2] ?? '', 'card');
    this.data = oneOf(DATA, q('data'), 'demo');
    this.who = q('who') || 'c1';
    this.unit = q('unit') || 'u412';
    this.section = q('part');
    this.page = q('page') || 'home';
    this.dialog = oneOf<Dialog>(['', 'bills', 'people', 'same', 'turnover'], q('dlg'), '');
    if (this.dialog === 'turnover') void this.openTurnover(q('state'));
    this.where = oneOf<Where>(['one', 'some', 'floor', 'none'], q('where'), 'one');
    this.step = Number(q('step')) || 1;
  }

  /** CUSTOMER-TURNOVER-UI-2780: the turnover dialog, on invented answers only behind `?mockup=turnover` of the development server. */
  private async openTurnover(state: string) {
    if (import.meta.env.DEV && /[?&]mockup=turnover\b/.test(window.location.search)) {
      const [{ setTurnoverSource }, { demoTurnovers }] = await Promise.all([import('../api/customer-turnover'), import('./turnover-demo')]);
      setTurnoverSource(demoTurnovers(oneOf(['preview', 'missing', 'blocked', 'worst'] as const, state, 'preview')));
    }
    await import('./turnover-dialog');
    this.turnover = true;
  }

  private open(view: View, params: Record<string, string> = {}) {
    navigate(`/mockup/customer-card/${view}`, this.data === 'demo' ? params : { ...params, data: this.data });
  }

  private heading(): string {
    return this.view === 'card' ? tr('כרטיס לקוח') : this.view === 'place' ? tr('דיירים ועסקים') : this.view === 'accounts' ? tr('מוני חשמל') : this.view === 'match' ? tr('התאמת לקוחות לדיירים') : tr('אפליקציית הדיירים');
  }

  private room() {
    const { layout, data } = this;
    if (this.view === 'card') return html`<customer-card-view .layout=${layout} .customer=${pictured(this.who, data)} today=${TODAY} .can=${{ edit: true, places: true, account: true }} .open=${this.section as never}></customer-card-view>`;
    if (this.view === 'place') return html`<customer-place-view .layout=${layout} .data=${data} unit=${this.unit} @new-person=${(e: CustomEvent<{ unit: string }>) => { this.unit = e.detail.unit; this.dialog = 'people'; }}></customer-place-view>`;
    if (this.view === 'accounts') return html`<customer-accounts-view .layout=${layout} .data=${data}></customer-accounts-view>`;
    if (this.view === 'match') return html`<customer-match-view .layout=${layout} .proposals=${proposalsOf(data).filter((p) => !this.decided.has(p.id))}></customer-match-view>`;
    return html`<customer-app-view .layout=${layout} .data=${data} .page=${this.page as never}></customer-app-view>`;
  }

  render() {
    const items = [
      { id: 'card', label: tr('כרטיס לקוח') }, { id: 'place', label: tr('כניסה מהבניין') }, { id: 'accounts', label: tr('כניסה מהחשבונות') }, { id: 'match', label: tr('התאמה ראשונה') }, { id: 'app', label: tr('מה הדייר רואה') },
    ];
    return html`<sw-page heading=${this.heading()} actions-inline>
      <span slot="actions" class="demo" title=${tr('הדמיה בלבד, הנתונים בדויים')}><sw-icon name="info" size="13"></sw-icon>${this.layout === 'phone' ? tr('הדמיה') : tr('הדמיה בלבד, הנתונים בדויים')}</span>
      ${this.layout === 'phone' ? nothing : html`<sw-dropdown slot="actions" dd-style=${this.tabsMode.ddStyle} dd-size=${this.tabsMode.ddSize} dd-ring=${this.tabsMode.ddRing} dd-panel=${this.tabsMode.ddPanel} label=${tr('מסך')} .items=${items} .value=${this.view} @change=${(e: CustomEvent<{ id: string }>) => this.open(e.detail.id as View)}></sw-dropdown>`}
      <div class="room" @open-card=${(e: CustomEvent<{ id: string }>) => this.open('card', { who: e.detail.id })} @open-match=${() => this.open('match')} @new-customer=${() => (this.dialog = 'bills')}
        @unit-pick=${(e: CustomEvent<{ id: string }>) => (this.unit = e.detail.id)} @open-meter=${(e: CustomEvent<{ meter: string }>) => this.toaster.show(e.detail.meter ? tr('כאן נפתח דף המונה "{meter}".', { meter: e.detail.meter }) : tr('כאן נפתחת רשימת המונים של הלקוח.'))}
        @match-card=${() => (this.dialog = 'bills')}
        @match-answer=${(e: CustomEvent<{ ids: string[]; same: boolean }>) => { this.decided = new Set([...this.decided, ...e.detail.ids]); if (e.detail.same) this.toaster.show(tr('קושרו {n} לקוחות.', { n: e.detail.ids.length })); }}>${this.room()}</div>
    </sw-page>
    <customer-create-dialog .open=${this.dialog === 'bills' || this.dialog === 'people'} .door=${this.dialog === 'people' ? 'people' : 'bills'} .unit=${this.unit} .layout=${this.layout} .data=${this.data} .where=${this.where} .step=${this.step}
      @close=${() => (this.dialog = '')} @saved=${() => { this.dialog = ''; this.toaster.show(tr('נשמר. הלקוח מופיע עכשיו בכל המסכים.')); }}
      @same=${(e: CustomEvent<Person & { place: string }>) => { this.typed = e.detail; this.dialog = 'same'; }}></customer-create-dialog>
    <customer-same-dialog .open=${this.dialog === 'same'} .layout=${this.layout} .typed=${this.typed} place=${this.typed.place} .hits=${sameCustomers(this.typed, customersOf('demo'))}
      @close=${() => (this.dialog = '')} @answer=${(e: CustomEvent<{ same: boolean; id: string }>) => { this.dialog = ''; if (e.detail.same) this.open('card', { who: e.detail.id }); else this.toaster.show(tr('נוצר לקוח נפרד.')); }}></customer-same-dialog>
    ${this.turnover ? html`<customer-turnover-dialog .open=${this.dialog === 'turnover'} .customerId=${this.who} .unitId=${this.unit} @close=${() => (this.dialog = '')}></customer-turnover-dialog>` : nothing}
    ${this.toaster.visible ? html`<div class="toast" role="status"><sw-icon name="check" size="16"></sw-icon>${this.toaster.text}</div>` : nothing}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'customer-card-mockup': CustomerCardMockup;
  }
}

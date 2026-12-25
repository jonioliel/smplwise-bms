import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-button';
import { ApiError } from '../api/client';
import type { BillNotMade, BillsNotMade as Answer, DaysNotBilled } from '../api/generated/wire-consumption';
import { LOADING, loadFailed, readLoad, valueOf, type Load } from '../components/load-state';
import { tr } from '../i18n/msg/electricity';
import { nextTry, notMadeDays, notMadeHead, unbilledHead, whyNotMade, whyUnbilled } from './bills-not-made-text';

/** The first groups that are drawn; the rest open with a press, so a long list never pushes the bills away by itself. */
const FIRST = 5;

/**
 * BILL-FAIL-SHOWN-2820: over the list of the bills (electricity, water), and over an empty one: one closed line that says in how many groups of meters
 * the automatic bill was not made; open, which days, why and when the next try is. Every bill was made: nothing is drawn.
 * BILL-DAYS-NOT-BILLED-2820: and a second line of the groups with days that nothing will bill by itself; what is done about them is on the page of the group.
 */
@customElement('bills-not-made')
export class BillsNotMade extends LitElement {
  /** The read of this utility (`GET .../bills/not-made`). */
  @property({ attribute: false }) read: () => Promise<Answer> = () => Promise.resolve({ items: [], unbilled: [] });
  /** The page of a group of meters, by its id. */
  @property({ attribute: false }) account: (id: string) => string = () => '';
  @state() private got: Load<Answer> = LOADING;
  @state() private all = false;
  @state() private allDays = false;

  static styles = css`
    :host { display: contents; }
    details, .failed { background: var(--sw-surface); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg); color: var(--sw-text); font-size: var(--sw-fs-md); }
    details { padding: var(--sw-s-1) var(--sw-s-4); }
    summary { cursor: pointer; min-block-size: var(--sw-touch-desktop); display: flex; align-items: center; gap: var(--sw-s-2); font-weight: var(--sw-fw-semibold); color: var(--sw-danger-text); }
    summary::before { content: ''; flex: none; inline-size: .4em; block-size: .4em; border: solid currentColor; border-width: 0 .14em .14em 0; transform: rotate(45deg); }
    details[open] > summary::before { transform: rotate(-135deg); }
    p { margin: var(--sw-s-1) 0 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    ul { list-style: none; margin: var(--sw-s-2) 0 0; padding: 0; }
    li { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-1) var(--sw-s-4); padding-block: var(--sw-s-2); border-block-start: thin solid var(--sw-border); line-height: 1.4; }
    li > * { min-inline-size: 0; overflow-wrap: anywhere; }
    .who { flex: 1 1 14em; }
    .why { flex: 2 1 18em; }
    small { display: block; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    a { color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); text-decoration: none; padding-block: var(--sw-s-3); }
    a:hover { text-decoration: underline; }
    .more { margin-block: var(--sw-s-1) var(--sw-s-2); }
  `;

  connectedCallback() {
    super.connectedCallback();
    void this.load();
  }

  private async load() {
    this.got = await readLoad(() => this.read(), this.got);
  }

  private row(x: BillNotMade) {
    const next = nextTry(x);
    return html`<li data-not-made=${x.account_id}><span class="who"><a href=${this.account(x.account_id)}><bdi>${x.account_name}</bdi></a>
        <small>${x.customer_name ? html`<bdi>${x.customer_name}</bdi> · ` : nothing}${notMadeDays(x)}</small></span>
      <span class="why">${whyNotMade(x.reason)}${next ? html`<small>${next}</small>` : nothing}</span></li>`;
  }

  private day(x: DaysNotBilled) {
    return html`<li data-unbilled=${x.account_id}><span class="who"><a href=${this.account(x.account_id)}><bdi>${x.account_name}</bdi></a>
        <small>${x.customer_name ? html`<bdi>${x.customer_name}</bdi> · ` : nothing}${notMadeDays(x)}</small></span>
      <span class="why">${whyUnbilled(x.why)}</span></li>`;
  }

  private renderDays(items: DaysNotBilled[]) {
    if (!items.length) return nothing;
    const shown = this.allDays ? items : items.slice(0, FIRST);
    return html`<details data-days-not-billed><summary>${unbilledHead(items.length)}</summary>
      <p>${tr('המערכת לא תכין להם חשבון לבד. בדף של קבוצת המונים אפשר להכין טיוטה, או לציין שאין צורך בחשבון.')}</p>
      <ul>${shown.map((x) => this.day(x))}</ul>
      ${items.length > shown.length ? html`<sw-button class="more" size="sm" variant="ghost" data-more @click=${() => (this.allDays = true)}>${tr('עוד {n}', { n: items.length - shown.length })}</sw-button>` : nothing}</details>`;
  }

  render() {
    const l = this.got;
    // whoever may not see them, and a server that does not know the question: nothing is drawn, and nothing is an error
    if (l.at === 'failed' && l.error instanceof ApiError && (l.error.status === 403 || l.error.status === 404)) return nothing;
    if (l.at === 'failed') return html`<div class="failed">${loadFailed({ retry: () => this.load(), heading: tr('לא ידוע אם יש חשבונות שלא הופקו'), error: l.error })}</div>`;
    const { items = [], unbilled = [] } = valueOf(l) ?? {}; // an older server does not say `unbilled`
    const days = this.renderDays(unbilled);
    if (!items.length) return days;
    const shown = this.all ? items : items.slice(0, FIRST);
    return html`<details data-bills-not-made><summary>${notMadeHead(items.length)}</summary>
      <p>${tr('המערכת מנסה שוב לבד. אחרי שהסיבה תוקנה אפשר גם להפיק את החשבון בדף של קבוצת המונים.')}</p>
      <ul>${shown.map((x) => this.row(x))}</ul>
      ${items.length > shown.length ? html`<sw-button class="more" size="sm" variant="ghost" data-more @click=${() => (this.all = true)}>${tr('עוד {n}', { n: items.length - shown.length })}</sw-button>` : nothing}</details>${days}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'bills-not-made': BillsNotMade;
  }
}

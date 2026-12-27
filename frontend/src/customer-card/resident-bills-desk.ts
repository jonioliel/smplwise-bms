import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-button';
import '../components/sw-icon';
import { confirmDialog } from '../components/confirm-dialog';
import { ApiError, describeError } from '../api/client';
import { billReports, confirmReport, declineReport, hiddenBills, type BillKind, type BillReport, type BillsHidden } from '../api/resident-bills';
import { reportedPaidText } from '../electricity/mark-paid-text';
import { tr } from '../i18n/msg/customer-card';
import { meansText } from '../tenants/payments-words';
import { billHref, meterHref } from './routes';
import { day, money, own } from './words';

/** The first reports that are drawn; the rest open with a press. */
const FIRST = 5;
/** The day of an instant on this clock, as the server takes a day. */
const dayOf = (iso: string): string => {
  const d = new Date(iso);
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
};

/**
 * RESIDENT-BILLS-UI-2800: over the list of the bills (electricity, water), only when there is something to do: what residents reported as paid, each
 * confirmed or refused after a question; and, closed, the bills no resident is shown because nobody can say which of his units they are of, with
 * the meters that need their unit. Nothing waits, or the installation gives residents no bills: nothing is drawn.
 */
@customElement('resident-bills-desk')
export class ResidentBillsDesk extends LitElement {
  @property() kind: BillKind = 'electricity';
  @state() private reports: BillReport[] = [];
  @state() private hiddenOnes: BillsHidden[] = [];
  @state() private all = false;
  @state() private busy = '';
  @state() private error = '';

  static styles = css`
    :host { display: contents; }
    section, details { background: var(--sw-surface); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg); padding: var(--sw-s-3h) var(--sw-s-4); color: var(--sw-text); font-size: var(--sw-fs-md); }
    section { padding-block-end: var(--sw-s-1); }
    details { padding-block: var(--sw-s-1); }
    h3, summary { margin: 0; font-size: var(--sw-fs-md); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    h3:focus { outline: none; }
    summary { cursor: pointer; min-block-size: var(--sw-touch-desktop); display: flex; align-items: center; gap: var(--sw-s-2); }
    summary::before { content: ''; flex: none; inline-size: .4em; block-size: .4em; border: solid currentColor; border-width: 0 .14em .14em 0; transform: rotate(45deg); }
    details[open] > summary::before { transform: rotate(-135deg); }
    p { margin: var(--sw-s-1) 0 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    ul { list-style: none; margin: var(--sw-s-2) 0 0; padding: 0; }
    li { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2) var(--sw-s-4); padding-block: var(--sw-s-2); border-block-start: thin solid var(--sw-border); }
    .tx { flex: 1 1 15em; min-inline-size: 0; overflow-wrap: anywhere; line-height: 1.4; }
    .tx b { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    small, .no { display: block; }
    small { font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .sum { flex: none; font-weight: var(--sw-fw-semibold); font-variant-numeric: tabular-nums; white-space: nowrap; color: var(--sw-heading); }
    .bit { white-space: nowrap; }
    .acts { flex: none; display: flex; gap: var(--sw-s-2); }
    a { color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); text-decoration: none; }
    a:hover { text-decoration: underline; }
    .meters { flex: 1 1 12em; display: flex; flex-wrap: wrap; gap: var(--sw-s-1) var(--sw-s-3); min-inline-size: 0; overflow-wrap: anywhere; }
    .bad { color: var(--sw-danger-text); }
    .more { margin-block-start: var(--sw-s-2); }
    /* a finger's height without a taller line */
    .tx a { padding-block: var(--sw-s-3); }
    .meters a { display: inline-flex; align-items: center; min-block-size: var(--sw-touch-desktop); }
  `;

  connectedCallback() {
    super.connectedCallback();
    void this.load();
  }

  private async load() {
    const mine = <T extends { kind: BillKind }>(items: T[]) => items.filter((x) => x.kind === this.kind);
    // whoever may not see them, and an installation that gives residents no bills, is answered 403 / 404: nothing is drawn, and nothing is an error
    const none = (e: unknown) => { if (!(e instanceof ApiError && (e.status === 403 || e.status === 404))) this.error = tr('הדיווחים של הדיירים לא נטענו.'); return { items: [] }; };
    this.error = '';
    const [r, h] = await Promise.all([billReports().catch(none), hiddenBills().catch(none)]);
    this.reports = mine<BillReport>(r.items);
    this.hiddenOnes = mine<BillsHidden>(h.items);
  }

  private async answer(r: BillReport, arrived: boolean) {
    const said = { number: r.number, name: own(r.customer_name), sum: money(r.left), date: day(dayOf(r.reported_at)) };
    const sure = arrived
      ? await confirmDialog({ heading: tr('התשלום התקבל?'), body: [tr('חשבון {number} של {name}: יירשם תשלום של {sum} בתאריך {date}, והחשבון יסומן כשולם. הדייר יראה באפליקציה אישור תשלום. אם התקבל סכום אחר, רושמים אותו בעמוד החשבון.', said), reportedPaidText(r.paid_total, r.difference)].filter(Boolean).join(' '), confirmLabel: tr('סימון כשולם') })
      : await confirmDialog({ heading: tr('התשלום לא התקבל?'), body: tr('חשבון {number} של {name}, {sum}, יישאר לתשלום. הדייר יראה שהתשלום לא אושר ויוכל לדווח שוב.', said), confirmLabel: tr('לא התקבל') });
    if (!sure || this.busy) return;
    this.busy = r.bill_id;
    this.error = '';
    try {
      if (arrived) await confirmReport(r, dayOf(r.reported_at), `rb-${r.bill_id}-${r.row_version}`);
      else await declineReport(r);
      this.reports = this.reports.filter((x) => x.bill_id !== r.bill_id);
      this.dispatchEvent(new CustomEvent('resident-bills-changed'));
      await this.updateComplete;
      this.renderRoot.querySelector<HTMLElement>('#rh')?.focus(); // the pressed button went with its row: the keyboard stays at the reports
    } catch (e) {
      this.error = describeError(e);
    } finally {
      this.busy = '';
    }
  }

  private row(r: BillReport) {
    const how = [r.means ? meansText(r.means) : '', tr('דווח ב־{date}', { date: day(dayOf(r.reported_at)) })].filter(Boolean);
    const what = `${r.customer_name}, ${r.number}`;
    return html`<li data-report=${r.bill_id}><span class="tx"><b><bdi>${r.customer_name}</bdi></b>
      <span class="no"><a class="bit" href=${billHref({ id: r.bill_id, utility: r.kind })}><bdi>${r.number}</bdi></a> · <span class="bit">${day(r.period.start)} - ${day(r.period.end)}</span></span>
      <small>${how.map((x, i) => html`${i ? ' · ' : ''}<span class="bit">${x}</span>`)}</small></span>
      <span class="sum"><bdi>${money(r.left)}</bdi></span>
      <span class="acts"><sw-button size="sm" variant="primary" data-received description=${what} ?disabled=${!!this.busy} @click=${() => void this.answer(r, true)}>${tr('התקבל')}</sw-button>
        <sw-button size="sm" data-not-received description=${what} ?disabled=${!!this.busy} @click=${() => void this.answer(r, false)}>${tr('לא התקבל')}</sw-button></span></li>`;
  }

  private notShown() {
    if (!this.hiddenOnes.length) return nothing;
    const n = this.hiddenOnes.reduce((sum, h) => sum + h.bills, 0);
    return html`<details data-hidden-bills><summary>${n === 1 ? tr('חשבון אחד לא מוצג לדייר') : tr('{n} חשבונות לא מוצגים לדיירים', { n })}</summary>
      <p>${tr('חשבון מוצג באפליקציה רק כשידוע לאיזו יחידה של הדייר הוא שייך. אם המונה לא משויך, או משויך ליחידה הלא נכונה, תקנו את השיוך והחשבון ייפתח.')}</p>
      <ul>${this.hiddenOnes.map((h) => html`<li data-hidden-row><span class="tx"><b><bdi>${h.customer_name}</bdi></b> · ${tr('לקוח {n}', { n: h.customer_number })}
        <small>${h.bills === 1 ? tr('חשבון אחד') : tr('{n} חשבונות', { n: h.bills })} · ${h.reason === 'no_place' ? (h.meters.length > 1 ? tr('למונים אין יחידה') : tr('למונה אין יחידה')) : tr('המונה ביחידה שלא הייתה של הלקוח בימי החשבון')}</small></span>
        <span class="meters">${h.meters.map((m) => html`<a href=${meterHref({ id: m.id, utility: h.kind === 'water' ? 'water' : 'power' })}><bdi>${m.name}</bdi></a>`)}</span></li>`)}</ul></details>`;
  }

  render() {
    const shown = this.all ? this.reports : this.reports.slice(0, FIRST);
    return html`${this.reports.length || this.error ? html`<section data-reports aria-labelledby="rh">
        <h3 id="rh" tabindex="-1">${this.reports.length === 1 ? tr('דייר אחד דיווח ששילם') : this.reports.length ? tr('דיווחי תשלום של דיירים: {n}', { n: this.reports.length }) : tr('דיווחי תשלום של דיירים')}</h3>
        ${this.error ? html`<p class="bad" role="alert">${this.error}</p>` : nothing}
        ${shown.length ? html`<ul>${shown.map((r) => this.row(r))}</ul>` : nothing}
        ${this.reports.length > shown.length ? html`<sw-button class="more" size="sm" variant="ghost" data-more @click=${() => (this.all = true)}>${tr('עוד {n}', { n: this.reports.length - shown.length })}</sw-button>` : nothing}
        ${this.error && !this.reports.length ? html`<sw-button class="more" size="sm" @click=${() => void this.load()}>${tr('לנסות שוב')}</sw-button>` : nothing}</section>` : nothing}
      ${this.notShown()}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'resident-bills-desk': ResidentBillsDesk;
  }
}

import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { ticketsApi, type ModuleState } from '../api/tickets';
import { session } from '../api/session';
import { ownNumbers, overviewSettingsOf, showsOwnNumbers, type OwnNumbers } from './overview-model';
import { ot } from './overview-text';
import { LOADING, loadFailed, readLoad, valueOf, type Load } from '../components/load-state';

/**
 * MGRDASH phase 1 (owner decision 2026-10-17, question 4 answer b): a handler sees HIS OWN numbers - a quiet row of four tiles at the
 * top of "שלי": open with me, waiting for me, overdue, arrivals today. Counted from the "שלי" list of the server (the requests assigned to
 * the viewer; a creator's own requests do not count) - no other person's number is ever read. The setting `ui.dash_handler_numbers`
 * ("managers" = only managers) hides it from a handler; nothing is drawn while he holds no open request (not a handler). `everyone`
 * shows the same own numbers in phase 1: the team numbers for every handler need a server route that phase 1 does not add.
 */
@customElement('tickets-my-numbers')
export class TicketsMyNumbers extends LitElement {
  @property({ attribute: false }) module: ModuleState | null = null;
  @property({ type: Boolean }) manager = false;
  /** the list's own rows (a new array after each refresh / change), so the row follows the list */
  @property({ attribute: false }) source: unknown = null;
  @state() private read: Load<OwnNumbers | null> = LOADING;
  private seq = 0;

  static styles = css`
    :host { display: block; }
    /* TICKETS-POLISH-2331: one quiet strip (audit §7.5.4) - the number beside its label on a desktop row of 4; on a phone a horizontal
       strip of compact tiles (the 2 x 2 block pushed the first request below the fold) */
    .kpis:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: 2px; }
    .kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--sw-s-3); }
    .kpi { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; padding: 10px 16px; border-radius: var(--sw-r-xl); border: 1px solid var(--dv-border); background: var(--dv-surface); -webkit-backdrop-filter: var(--dv-surface-blur); backdrop-filter: var(--dv-surface-blur); box-shadow: var(--dv-shadow-1); min-inline-size: 0; }
    .kpi small { font-size: var(--sw-fs-sm); color: var(--dv-text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-inline-size: 0; }
    .kpi b { flex: none; font-size: var(--sw-fs-xl); font-weight: 700; line-height: 1.1; font-variant-numeric: tabular-nums; color: var(--dv-text); direction: ltr; unicode-bidi: isolate; text-align: start; }
    .kpi.warn b { color: var(--au-warn-text); }
    .kpi.bad b { color: var(--dv-danger); }
    @media (max-width: 767px) {
      .kpis { grid-template-columns: none; grid-auto-flow: column; grid-auto-columns: minmax(9.5rem, 42%); gap: 8px; overflow-x: auto; scrollbar-width: none; scroll-snap-type: x mandatory; margin-inline: -14px; padding-inline: 14px; scroll-padding-inline: 14px; }
      .kpis::-webkit-scrollbar { display: none; }
      .kpi { scroll-snap-align: start; flex-direction: column; align-items: flex-start; gap: 0; padding: 8px 12px; }
    }
  `;

  protected updated(changed: Map<string, unknown>): void {
    if (changed.has('module') || changed.has('source') || changed.has('manager')) void this.load();
  }

  private allowed(): boolean {
    return !!this.module?.enabled && showsOwnNumbers(overviewSettingsOf(this.module.ui as unknown as Record<string, unknown>), this.manager);
  }

  private async load(): Promise<void> {
    const uid = session.me?.user.id;
    const seq = ++this.seq;
    if (!this.allowed() || !uid) {
      this.read = { at: 'ready', value: null };
      return;
    }
    // LOAD-FAILED-REST-B-2830: its own read, so its own failure - the list beside it may have come
    const read = await readLoad(async () => ownNumbers((await ticketsApi().list({ scope: 'mine', status: 'open', limit: 200 })).items, uid, new Date()));
    if (seq === this.seq) this.read = read;
  }

  render() {
    if (this.read.at === 'failed' && this.allowed()) return loadFailed({ error: this.read.error, heading: ot('myFailed'), retry: () => this.load() });
    const n = valueOf(this.read);
    if (!n || !this.allowed() || n.open === 0) return nothing;
    return html`<div class="kpis" role="group" tabindex="0" aria-label=${ot('myGroup')} data-my-numbers>
      <div class="kpi" data-my="open"><small>${ot('myOpen')}</small><b>${n.open}</b></div>
      <div class=${`kpi${n.waiting ? ' warn' : ''}`} data-my="waiting"><small>${ot('myWaiting')}</small><b>${n.waiting}</b></div>
      <div class=${`kpi${n.overdue ? ' bad' : ''}`} data-my="overdue"><small>${ot('myOverdue')}</small><b>${n.overdue}</b></div>
      <div class="kpi" data-my="visits"><small>${ot('myVisits')}</small><b>${n.visitsToday}</b></div>
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tickets-my-numbers': TicketsMyNumbers;
  }
}

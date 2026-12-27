import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-button';
import '../components/sw-dialog';
import '../components/sw-pager';
import type { TeamHandover } from '../api/shift-area';
import { detailPages } from '../api/shift-handover-logic';
import { tr } from '../i18n/msg/shift-area';
import { areaPartsCss } from './area-css';

/** SHIFT-SCREENS-2820: what one person left for the next shift of the team, whole. A long one turns pages. Fires `close`. */
@customElement('shift-team-handover')
export class ShiftTeamHandover extends LitElement {
  @property({ attribute: false }) handover: TeamHandover | null = null;
  /** Who wrote it, in which shift and when. */
  @property() head = '';
  @property({ type: Boolean }) phone = false;
  @state() private page = 1;

  static styles = [areaPartsCss, css`
    .text { margin: 0; white-space: pre-line; overflow-wrap: anywhere; }
    h3 { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    ul { margin: 0; padding: 0; list-style: none; display: grid; gap: var(--sw-s-1); }
    li { overflow-wrap: anywhere; }
    .page { display: grid; gap: var(--sw-s-3); align-content: start; }
  `];

  protected willUpdate(changed: Map<string, unknown>) {
    if (changed.has('handover')) this.page = 1;
  }

  render() {
    const h = this.handover;
    if (!h) return nothing;
    const close = () => this.dispatchEvent(new CustomEvent('close'));
    const events = h.open_events.map((e) => (e.state === 'open' ? e.title : tr('{n} (טופל בינתיים)', { n: e.title })));
    const pages = detailPages(h.notes, events, this.phone ? { chars: 36, lines: 12 } : { chars: 64, lines: 12 });
    const at = Math.min(this.page, pages.length);
    const p = pages[at - 1];
    return html`<sw-dialog wide open heading=${tr('מסירה של הצוות')} subheading=${this.head} data-team-handover @close=${close}><div class="page">
        ${p?.notes != null ? html`<p class="text" dir=${p.notes ? 'auto' : nothing}>${p.notes || tr('בלי הערות')}</p>` : nothing}
        ${p?.items ? html`<h3>${tr('אירועים שנשארו פתוחים')}</h3><ul>${p.items.map((t) => html`<li dir="auto">${t}</li>`)}</ul>` : nothing}
        ${pages.length > 1 ? html`<sw-pager .page=${at} .pages=${pages.length} @page-change=${(e: CustomEvent<{ page: number }>) => { this.page = e.detail.page; }}></sw-pager>` : nothing}</div>
      <sw-button slot="footer" @click=${close}>${tr('סגירה')}</sw-button></sw-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'shift-team-handover': ShiftTeamHandover;
  }
}

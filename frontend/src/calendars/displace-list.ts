import { LitElement, html, nothing, css, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-icon';
import { countHtml } from '../i18n/count-html';
import { tr } from '../i18n/msg/calendars';
import type { CalCtx } from './ctx';
import { calCss } from './styles';
import { PageLookController } from '../design/page-look';
import { DAY_SHORT, ddmm, hm, pageOf, STATE_LABEL } from './model';

/** A booking that stands in the way, as the server names it (a refusal's `conflicts`, a maintenance preview's `overlaps`). `title` is null where this
 * viewer may not read it; `buffer_only`: it does not overlap the time itself, only the buffer of the calendar around it. */
export interface DisplaceRow {
  event_id: string;
  calendar_id: string;
  start: string;
  end: string;
  title?: string | null;
  buffer_only?: boolean;
  organizer?: { name?: string | null } | null;
  state?: string;
}

/** What a request sends: exactly the bookings that were on the screen, each with its own date (CALENDAR-DISPLACE-GUARD-2830). */
export function namedRows(rows: readonly DisplaceRow[]): { event_id: string; calendar_id: string; start: string }[] {
  return rows.map((r) => ({ event_id: r.event_id, calendar_id: r.calendar_id, start: r.start }));
}

/**
 * CALENDAR-DISPLACE-GUARD-2830: every booking that an approval or a maintenance window displaces, on every date. A few are simply listed; with more
 * there is the number and a list that opens in pages - it never scrolls. Emits `displace-resize` when its height changes (a card that is
 * placed beside an entry places itself again).
 */
@customElement('cal-displace-list')
export class CalDisplaceList extends LitElement {
  static styles = [calCss, css`
    :host { display: block; min-inline-size: 0; }
    .box { display: flex; flex-direction: column; gap: var(--sw-s-1h); min-inline-size: 0; }
    .hd { display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; font-weight: var(--sw-fw-bold); color: var(--sw-heading); font-size: var(--sw-fs-sm); }
    .r { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0 var(--sw-s-2); align-items: center; padding: var(--sw-s-1h) var(--sw-s-2); border-radius: var(--sw-r-md); background: var(--sw-surface-solid); min-inline-size: 0; }
    .r .t { font-weight: var(--sw-fw-bold); color: var(--sw-heading); font-size: var(--sw-fs-sm); }
    .r .s { font-size: var(--sw-fs-xs); color: var(--sw-text-3); display: flex; gap: var(--sw-s-1h); align-items: center; min-inline-size: 0; }
    .r .w { font-size: var(--sw-fs-sm); color: var(--sw-heading); text-align: end; white-space: nowrap; }
    .r .w small { display: block; font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
    .ft { display: flex; align-items: center; gap: var(--sw-s-2); }
    .ft .btn { padding: 0 var(--sw-s-2); font-size: var(--sw-fs-sm); }
    .open sw-icon { transform: rotate(180deg); }
    @media (pointer: fine) { .ft .btn { min-block-size: var(--sw-ctl-h-sm); } }
  `];

  protected readonly pageLook = new PageLookController(this); // the page's scheme / skin on the host (SW-TOGGLE-LTR-2640)
  @property({ attribute: false }) ctx: CalCtx | null = null;
  @property({ attribute: false }) rows: DisplaceRow[] = [];
  /** rows shown while closed, and per page while open */
  @property({ type: Number }) few = 3;
  /** the place that shows the list says the number itself */
  @property({ type: Boolean }) bare = false;
  @property({ type: Number }) per = 4;
  @state() private all = false;
  @state() private page = 1;

  protected willUpdate(ch: PropertyValues): void {
    if (ch.has('rows')) this.page = 1;
  }

  protected updated(): void {
    this.dispatchEvent(new CustomEvent('displace-resize'));
  }

  render() {
    const n = this.rows.length;
    if (!n) return nothing;
    const more = n > this.few;
    const open = more && this.all;
    const pg = pageOf(this.rows, this.page, open ? this.per : this.few);
    const shown = open ? pg.items : this.rows.slice(0, this.few);
    return html`<div class="box" data-displace-list>
      ${this.bare ? nothing : html`<div class="hd"><span>${n === 1 ? tr('הזמנה אחת תידחק') : countHtml(n, tr('הזמנות יידחקו'))}</span></div>`}
      ${shown.map((r) => this.row(r))}
      ${more ? html`<div class="ft"><button type="button" class=${`btn ${open ? 'open' : ''}`} aria-expanded=${String(open)} data-displace-all @click=${() => { this.all = !this.all; this.page = 1; }}>
          ${open ? tr('פחות') : tr('להציג את כולן')}<sw-icon name="chevronDown" size="14"></sw-icon></button>
        ${open ? html`<span class="sp"></span><button type="button" class="btn icon" aria-label=${tr('הקודם')} ?disabled=${pg.page <= 1} data-displace-prev @click=${() => (this.page = pg.page - 1)}><sw-icon name="chevron" size="14"></sw-icon></button>
          <span class="num">${pg.page} / ${pg.pages}</span>
          <button type="button" class="btn icon" aria-label=${tr('הבא')} ?disabled=${pg.page >= pg.pages} data-displace-next @click=${() => (this.page = pg.page + 1)}><sw-icon name="chevronBack" size="14"></sw-icon></button>` : nothing}</div>` : nothing}
    </div>`;
  }

  private row(r: DisplaceRow) {
    const title = r.title ?? tr('הזמנה אחרת');
    const where = [this.ctx?.cals.find((c) => c.id === r.calendar_id)?.name, r.organizer?.name].filter(Boolean).join(' · ');
    const s = new Date(r.start);
    return html`<div class="r" data-displace-row=${r.event_id} data-start=${r.start}><div style="min-inline-size:0"><div class="t ell" title=${title}>${title}</div>
      <div class="s"><span class="ell" title=${where}>${where}</span>${r.buffer_only ? html`<span class="chip warn">${tr('בזמן המרווח')}</span>` : nothing}${r.state && r.state !== 'confirmed' ? html`<span class="chip dash">${STATE_LABEL[r.state as keyof typeof STATE_LABEL]}</span>` : nothing}</div></div>
      <div class="w"><span class="num ltr">${hm(r.start)}–${hm(r.end)}</span><small>${DAY_SHORT[s.getDay()]} <span class="num">${ddmm(s)}</span></small></div></div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'cal-displace-list': CalDisplaceList;
  }
}

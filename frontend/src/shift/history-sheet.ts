import { LitElement, html, css, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-sheet';
import '../components/sw-button';
import '../components/sw-pager';
import '../components/sw-state-panel';
import { describeError } from '../api/client';
import { shiftHistory, type ShiftHandover, type ShiftHandoverPage } from '../api/shift-handover';
import { detailPages, type PageBudget } from '../api/shift-handover-logic';
import { sh } from '../i18n/shift-handover';
import { handoverCss, handoverPage, shiftSpan } from './handover-view';

const PAGE_SIZE = 6;
/** What one detail page holds (review M3: no scrolling inside the sheet): a phone's bottom sheet, else the wide centred box. The CSS
 * clamp on each page (`--hv-page-lines`) is the safety net when a text is wider than this estimate. */
const PHONE_BUDGET: PageBudget = { chars: 36, lines: 14 };
const WIDE_BUDGET: PageBudget = { chars: 70, lines: 14 };
const PHONE = '(max-width: 47.9375em)';

/**
 * SHIFT-HANDOVER-2640: "היסטוריית מסירות" - every handover, newest first, one page at a time (GET /shift-handovers); a row opens the
 * handover (notes, items, closed, who read it) - in pages when it does not fit: the notes first ("המשך" pages as needed), then the open
 * items (review M3) - with "הצגת הסיכום", which shows that shift's summary on the screen (the reader's own counts, while the window's
 * rows are still kept). Events: `close`, `show-summary` (detail: the handover).
 */
@customElement('shift-history-sheet')
export class ShiftHistorySheet extends LitElement {
  @property({ type: Boolean, reflect: true }) open = false;
  @state() private data: ShiftHandoverPage | null = null;
  @state() private error = '';
  @state() private page = 1;
  @state() private chosen: ShiftHandover | null = null;
  @state() private detailPart = 1;

  static styles = [handoverCss, css`
    :host { display: contents; }
    ul.list { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--sw-s-2); }
    button.row {
      all: unset; box-sizing: border-box; inline-size: 100%; display: grid; gap: var(--sw-s-1); padding: var(--sw-s-2) var(--sw-s-3);
      border-radius: var(--sw-r-md); background: var(--sw-surface-2); cursor: pointer; min-block-size: var(--sw-s-10);
      transition: background-color var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-fast) var(--sw-ease);
    }
    button.row:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    button.row:active { transform: scale(0.99); }
    @media (hover: hover) and (pointer: fine) { button.row:hover { background: var(--sw-surface-3); } }
    .top { display: flex; align-items: center; gap: var(--sw-s-2); min-inline-size: 0; }
    .span { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); font-variant-numeric: tabular-nums; }
    .who { color: var(--sw-text-2); font-size: var(--sw-fs-sm); min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .line { display: flex; gap: var(--sw-s-2); color: var(--sw-text-2); font-size: var(--sw-fs-sm); min-inline-size: 0; }
    .line .n { flex: 1; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .line .c { flex: none; }
    .detail { display: grid; gap: var(--sw-s-3); }
    .detail .span { font-size: var(--sw-fs-lg); }
    .detail .hv { --hv-page-lines: 16; }
    .foot { display: flex; align-items: center; gap: var(--sw-s-2); inline-size: 100%; }
    .foot .sp { flex: 1; }
  `];

  protected willUpdate(changed: PropertyValues<this>) {
    if (changed.has('open') && this.open) {
      this.page = 1;
      this.chosen = null;
      void this.load();
    }
  }

  private zone(): string {
    return this.data?.zone ?? '';
  }

  private async load() {
    this.error = '';
    try {
      this.data = await shiftHistory(this.page, PAGE_SIZE);
    } catch (err) {
      this.error = describeError(err) || sh('loadError');
    }
  }

  private close() {
    this.dispatchEvent(new CustomEvent('close', { bubbles: true, composed: true }));
  }

  private pages(h: ShiftHandover) {
    const phone = typeof window.matchMedia === 'function' && window.matchMedia(PHONE).matches;
    return detailPages(h.notes, h.items, phone ? PHONE_BUDGET : WIDE_BUDGET);
  }

  private openDetail(h: ShiftHandover) {
    this.chosen = h;
    this.detailPart = 1;
  }

  private itemsText(n: number): string {
    return n === 0 ? sh('hItemsZero') : n === 1 ? sh('hItemsOne') : sh('hItemsN', { n });
  }

  private body() {
    if (this.error) return html`<sw-state-panel compact state="error" heading=${sh('loadError')} hint=${this.error} actionLabel=${sh('retry')} @action=${() => void this.load()}></sw-state-panel>`;
    if (!this.data) return html`<sw-state-panel compact state="loading"></sw-state-panel>`;
    if (this.chosen) {
      const h = this.chosen;
      const pages = this.pages(h);
      const at = Math.min(this.detailPart, pages.length);
      return html`<div class="detail" data-history-detail=${h.id} data-part=${at} data-parts=${pages.length}>
        <div class="span"><bdi>${shiftSpan(h, this.zone())}</bdi></div>
        ${handoverPage(h, this.zone(), pages[at - 1], at === pages.length)}
      </div>`;
    }
    if (!this.data.handovers.length) return html`<sw-state-panel icon="history" compact state="empty" heading=${sh('emptyHandover')}></sw-state-panel>`;
    return html`<ul class="list" data-history-list>${this.data.handovers.map((h) => html`<li>
      <button class="row" type="button" data-history-row=${h.id} @click=${() => this.openDetail(h)}>
        <span class="top"><span class="span"><bdi>${shiftSpan(h, this.zone())}</bdi></span>
          <span class="who" dir=${h.author.me ? nothing : 'auto'}>${h.author.me ? sh('me') : h.author.name}</span>
          <span class="hv-state" data-state=${h.state}>${h.state === 'read' ? sh('stRead') : sh('stWaiting')}</span></span>
        <span class="line"><span class="n" dir=${h.notes ? 'auto' : nothing}>${h.notes.split('\n')[0] || sh('noNotes')}</span><span class="c">${this.itemsText(h.items.length)}</span></span>
      </button></li>`)}</ul>`;
  }

  private foot() {
    if (this.chosen) {
      const h = this.chosen;
      const parts = this.pages(h).length;
      return html`<div class="foot" slot="footer">
        <sw-button icon="list" iconOnly label=${sh('hBack')} data-history-back @click=${() => { this.chosen = null; }}></sw-button>
        ${parts > 1 ? html`<sw-pager .page=${Math.min(this.detailPart, parts)} .pages=${parts} data-history-parts @page-change=${(e: CustomEvent<{ page: number }>) => { this.detailPart = e.detail.page; }}></sw-pager>` : nothing}
        <span class="sp"></span>
        ${h.summary_available
          ? html`<sw-button variant="primary" data-history-show @click=${() => this.dispatchEvent(new CustomEvent<ShiftHandover>('show-summary', { detail: h, bubbles: true, composed: true }))}>${sh('hShow')}</sw-button>`
          : nothing}
      </div>`;
    }
    const pages = this.data?.pages ?? 1;
    return html`<div class="foot" slot="footer">
      ${pages > 1 ? html`<sw-pager .page=${this.page} .pages=${pages} data-history-pager @page-change=${(e: CustomEvent<{ page: number }>) => { this.page = e.detail.page; void this.load(); }}></sw-pager>` : nothing}
      <span class="sp"></span>
      <sw-button data-history-close @click=${() => this.close()}>${sh('hClose')}</sw-button>
    </div>`;
  }

  render() {
    if (!this.open) return nothing;
    return html`<sw-sheet open wide heading=${sh('hTitle')} @close=${() => this.close()} data-shift-history>${this.body()}${this.foot()}</sw-sheet>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'shift-history-sheet': ShiftHistorySheet;
  }
}

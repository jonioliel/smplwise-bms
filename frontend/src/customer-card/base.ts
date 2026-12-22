import { LitElement, html, nothing, type TemplateResult } from 'lit';
import { property, state } from 'lit/decorators.js';
import '../components/sw-pager';
import '../components/sw-icon';
import type { IconName } from '../components/sw-icon';
import type { DataSet } from './fixtures';

export type Layout = 'wide' | 'mid' | 'phone';

/**
 * CUSTOMER-CARD-2780: what every screen of the customer card shares - the layout of the room it is given, and lists that show exactly the
 * rows their panel holds (measured after each drawing) and turn the rest by pages: a control screen never scrolls.
 */
export abstract class CustomerScreen extends LitElement {
  @property({ reflect: true, attribute: 'data-layout' }) layout: Layout = 'wide';
  @property() data: DataSet = 'demo';
  @state() private rooms: Readonly<Record<string, number>> = {};
  @state() private pages: Readonly<Record<string, number>> = {};
  private ro?: ResizeObserver;

  connectedCallback() {
    super.connectedCallback();
    this.ro = new ResizeObserver(() => this.measure());
    this.ro.observe(this);
  }

  disconnectedCallback() {
    this.ro?.disconnect();
    super.disconnectedCallback();
  }

  protected updated() {
    this.measure();
  }

  private measure() {
    const next: Record<string, number> = { ...this.rooms };
    for (const box of this.renderRoot.querySelectorAll<HTMLElement>('[data-fit]')) {
      const row = box.firstElementChild as HTMLElement | null;
      if (!row?.offsetHeight || !box.clientHeight) continue;
      const gap = Number.parseFloat(getComputedStyle(box).rowGap) || 0;
      next[box.dataset['fit'] ?? ''] = Math.max(1, Math.floor((box.clientHeight + gap) / (row.offsetHeight + gap)));
    }
    if (Object.entries(next).some(([k, v]) => this.rooms[k] !== v)) this.rooms = next;
  }

  protected goTo(id: string, page: number) {
    this.pages = { ...this.pages, [id]: page };
  }

  /** A list that shows the rows its panel holds; the pager comes only when there are more. */
  protected list<T>(id: string, rows: readonly T[], draw: (row: T) => TemplateResult): TemplateResult {
    const per = this.rooms[id] ?? 3;
    const count = Math.max(1, Math.ceil(rows.length / per));
    const page = Math.min(this.pages[id] ?? 1, count);
    return html`<div class="fit" data-fit=${id} role="list">${rows.slice((page - 1) * per, page * per).map(draw)}</div>
      ${count > 1 ? html`<sw-pager .page=${page} .pages=${count} @page-change=${(e: CustomEvent<{ page: number }>) => this.goTo(id, e.detail.page)}></sw-pager>` : nothing}`;
  }

  protected nothingHere(icon: IconName, text: string, action?: TemplateResult): TemplateResult {
    return html`<div class="none grow"><sw-icon name=${icon} size="22"></sw-icon><span>${text}</span>${action ?? nothing}</div>`;
  }

  protected say(name: string, detail?: unknown) {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  }
}

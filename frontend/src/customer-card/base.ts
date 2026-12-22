import { LitElement, html, nothing, type TemplateResult } from 'lit';
import { property, state } from 'lit/decorators.js';
import '../components/sw-pager';
import '../components/sw-icon';
import '../components/sw-tabs';
import type { TabItem } from '../components/sw-tabs';
import { onTabsConfig, tabStyleOf } from '../shell/nav';
import { TabsModeController } from '../shell/tabs-mode';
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
  protected readonly tabsMode = new TabsModeController(this, 'area');
  /** The tallest row a list has drawn in this width: rows of different heights never leave the last one cut. */
  private readonly tallest = new Map<string, { width: number; height: number }>();
  private ro?: ResizeObserver;
  private stopTabs?: () => void;

  connectedCallback() {
    super.connectedCallback();
    this.ro = new ResizeObserver(() => this.measure());
    this.ro.observe(this);
    this.stopTabs = onTabsConfig(() => this.requestUpdate());
  }

  disconnectedCallback() {
    this.ro?.disconnect();
    this.stopTabs?.();
    super.disconnectedCallback();
  }

  protected updated() {
    this.measure();
  }

  private measure() {
    const next: Record<string, number> = { ...this.rooms };
    for (const box of this.renderRoot.querySelectorAll<HTMLElement>('[data-fit]')) {
      const id = box.dataset['fit'] ?? '';
      const drawn = Math.max(0, ...[...box.children].map((row) => (row as HTMLElement).offsetHeight));
      if (!drawn || !box.clientHeight) continue;
      const was = this.tallest.get(id);
      const height = was?.width === box.clientWidth ? Math.max(was.height, drawn) : drawn;
      this.tallest.set(id, { width: box.clientWidth, height });
      const look = getComputedStyle(box);
      const gap = Number.parseFloat(look.rowGap) || 0;
      const across = look.display === 'grid' ? look.gridTemplateColumns.split(' ').length : 1;
      next[id] = across * Math.max(1, Math.floor((box.clientHeight + gap) / (height + gap)));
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

  /** A row of parts, as every tab row of the product: its look, and tabs / hybrid / dropdown, come from the settings (`section` of `ui.tabs`; the
   * caller gives the items already ordered by them). `panel` names the element the chosen part fills. */
  protected partTabs(section: string, name: string, items: TabItem[], active: string, choose: (id: string) => void, panel = ''): TemplateResult {
    const look = this.tabsMode.props(tabStyleOf(section));
    return html`<sw-tabs class="turn" data-parts=${section} controlled .variant=${look.variant} ?adaptive=${look.adaptive} dd-style=${look.ddStyle} dd-size=${look.ddSize} dd-ring=${this.tabsMode.ddRing} dd-panel=${this.tabsMode.ddPanel}
      ?tall=${this.layout === 'phone'} group-label=${name} .items=${items} .active=${active} .panel=${panel} @change=${(e: CustomEvent<{ id: string }>) => choose(e.detail.id)}></sw-tabs>`;
  }

  protected nothingHere(icon: IconName, text: string, action?: TemplateResult): TemplateResult {
    return html`<div class="none grow"><sw-icon name=${icon} size="22"></sw-icon><span>${text}</span>${action ?? nothing}</div>`;
  }

  protected say(name: string, detail?: unknown) {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  }
}

import { LitElement, html, nothing, type TemplateResult } from 'lit';
import { property, state } from 'lit/decorators.js';
import '../components/sw-pager';
import '../components/sw-icon';
import '../components/sw-tabs';
import { pageAfter } from '../components/fit-rows';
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
  /** The row a person turned each list to. PAGE-KEEPS-ROW-2880: a row and not a page, so a screen of another size still shows it, and turning it back shows the page that was there. */
  @state() private firsts: Readonly<Record<string, number>> = {};
  protected readonly tabsMode = new TabsModeController(this, 'area');
  /** The tallest row a list has drawn in this width: rows of different heights never leave the last one cut. */
  protected tallest = new Map<string, { width: number; height: number }>();
  /** The room in which a list was already seen not to fit without a pager. */
  private readonly needsPager = new Map<string, string>();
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
      const all = Number(box.dataset['of']);
      const rows = [...box.children] as HTMLElement[];
      const drawn = Math.max(0, ...rows.map((row) => row.offsetHeight));
      const last = rows.at(-1);
      if (!drawn || !last || !box.clientHeight) continue;
      const was = this.tallest.get(id);
      const tall = was?.width === box.clientWidth ? Math.max(was.height, drawn) : drawn;
      this.tallest.set(id, { width: box.clientWidth, height: tall });
      const look = getComputedStyle(box);
      const gap = Number.parseFloat(look.rowGap) || 0;
      const across = look.display === 'grid' ? look.gridTemplateColumns.split(' ').length : 1;
      const holds = (room: number) => across * Math.max(1, Math.floor((room + gap) / (tall + gap)));
      const pager = box.nextElementSibling instanceof HTMLElement && box.nextElementSibling.localName === 'sw-pager' ? box.nextElementSibling : null;
      const pagerTakes = pager && getComputedStyle(pager).position !== 'absolute' ? pager.offsetHeight + (Number.parseFloat(getComputedStyle(box.parentElement ?? this).rowGap) || 0) : 0;
      const whole = !pager && rows.length === all && last.offsetTop + last.offsetHeight - (rows[0]?.offsetTop ?? 0) <= box.clientHeight + 1;
      const place = `${all}/${box.clientWidth}/${this.clientHeight}`;
      if (!pager && rows.length === all && !whole) this.needsPager.set(id, place); // tried without a pager and it did not fit: not again in this room
      // without a pager when everything fits: it never takes the room of the last row
      next[id] = whole || (holds(box.clientHeight + pagerTakes) >= all && this.needsPager.get(id) !== place) ? Math.max(all, 1) : holds(box.clientHeight);
    }
    if (Object.entries(next).some(([k, v]) => this.rooms[k] !== v)) this.rooms = next;
  }

  protected goTo(id: string, first: number) {
    this.firsts = { ...this.firsts, [id]: first };
  }

  /** A list that shows the rows its panel holds; the pager comes only when there are more. `name`: what it turns, for a reader of a screen with several lists. */
  protected list<T>(id: string, rows: readonly T[], draw: (row: T) => TemplateResult, name = ''): TemplateResult {
    const per = this.rooms[id] ?? 3;
    const count = Math.max(1, Math.ceil(rows.length / per));
    const page = Math.min(pageAfter(this.firsts[id] ?? 0, 1, per) + 1, count);
    return html`<div class="fit" data-fit=${id} data-of=${rows.length} role="list">${rows.slice((page - 1) * per, page * per).map(draw)}</div>
      ${count > 1 ? html`<sw-pager label=${name} .page=${page} .pages=${count} @page-change=${(e: CustomEvent<{ page: number }>) => this.goTo(id, (e.detail.page - 1) * per)}></sw-pager>` : nothing}`;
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

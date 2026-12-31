import { LitElement, html, nothing, type TemplateResult } from 'lit';
import { state } from 'lit/decorators.js';
import './sw-pager';
import './sw-tabs';
import { fitRows, pageAfter, type FitCap } from './fit-rows';
import type { TabItem } from './sw-tabs';
import { parseRoute } from '../router';
import { configureTabs, onTabsConfig, tabStyleOf } from '../shell/nav';
import { TabsModeController, type TabGroup } from '../shell/tabs-mode';

export type Layout = 'wide' | 'mid' | 'phone';

/** A tab row of a screen, drawn as the tab settings say (order, hidden entries, capsule / underline / dropdown), like every row of the shell. */
class RowController extends TabsModeController {
  private off?: () => void;
  constructor(private readonly owner: ConstructorParameters<typeof TabsModeController>[0], group: TabGroup) {
    super(owner, group);
  }
  hostConnected(): void {
    super.hostConnected();
    this.off = onTabsConfig(() => this.owner.requestUpdate());
  }
  hostDisconnected(): void {
    super.hostDisconnected();
    this.off?.();
  }
}

/**
 * SHIFT-SCREENS-2820: what the new control screens share - the layout of the room they are given, and lists that show exactly the rows their box
 * holds (measured after each drawing) and turn the rest by pages: a control screen never scrolls.
 */
export abstract class ControlScreen extends LitElement {
  @state() protected layout: Layout = 'wide';
  /** The height the screen was given, in px: what a drawing of its own (the board) plans its lines by. */
  @state() protected height = 0;
  @state() protected params = parseRoute().params;
  @state() private rooms: Readonly<Record<string, number>> = {};
  private caps: Record<string, FitCap | undefined> = {};
  /** The row a person turned each list to. SCREEN-FIXES-2880: kept as a row and not as a page, so a screen that is turned, or is another height, still
   * shows it, and turning it back shows the page that was there. */
  @state() private firsts: Readonly<Record<string, number>> = {};
  protected abstract readonly tabGroup: TabGroup;
  private rowMode?: RowController;
  private ro?: ResizeObserver;
  private readonly onHash = () => { this.params = parseRoute().params; };

  connectedCallback() {
    super.connectedCallback();
    this.rowMode ??= new RowController(this, this.tabGroup);
    window.addEventListener('hashchange', this.onHash);
    this.ro = new ResizeObserver(([e]) => {
      const w = e?.contentRect.width ?? 0;
      this.height = e?.contentRect.height ?? 0;
      this.caps = {};
      this.layout = w < 640 ? 'phone' : w < 1080 ? 'mid' : 'wide';
      this.measure();
    });
    this.ro.observe(this);
  }

  disconnectedCallback() {
    window.removeEventListener('hashchange', this.onHash);
    this.ro?.disconnect();
    super.disconnectedCallback();
  }

  protected updated() {
    this.dataset['layout'] = this.layout;
    this.measure();
    requestAnimationFrame(() => this.measure()); // the pager draws itself a moment later and takes room from the rows
  }

  private measure() {
    const next: Record<string, number> = { ...this.rooms };
    for (const box of this.renderRoot.querySelectorAll<HTMLElement>('[data-fit]')) {
      const row = box.firstElementChild as HTMLElement | null;
      if (!row?.offsetHeight || !box.clientHeight) continue;
      const gap = Number.parseFloat(getComputedStyle(box).rowGap) || 0;
      const id = box.dataset['fit'] ?? '';
      const end = box.getBoundingClientRect().bottom + 1;
      const whole = [...box.children].filter((x) => x.getBoundingClientRect().bottom <= end).length;
      const fit = fitRows({ height: box.clientHeight, gap, first: row.offsetHeight, drawn: box.childElementCount, whole }, this.caps[id]);
      this.caps[id] = fit.cap;
      next[id] = fit.per;
    }
    if (Object.entries(next).some(([k, v]) => this.rooms[k] !== v)) this.rooms = next;
  }

  protected fitList<T>(id: string, rows: readonly T[], draw: (row: T) => TemplateResult): TemplateResult {
    const per = this.rooms[id] ?? 3;
    const count = Math.max(1, Math.ceil(rows.length / per));
    const page = Math.min(pageAfter(this.firsts[id] ?? 0, 1, per) + 1, count);
    return html`<div class="fit" data-fit=${id} role="list">${rows.slice((page - 1) * per, page * per).map(draw)}</div>
      ${count > 1 ? html`<sw-pager .page=${page} .pages=${count} @page-change=${(e: CustomEvent<{ page: number }>) => { this.firsts = { ...this.firsts, [id]: (e.detail.page - 1) * per }; }}></sw-pager>` : nothing}`;
  }

  /** The configured entries of a row; the one on the screen stays in it even when it is hidden. */
  protected tabRow(section: string, all: readonly TabItem[], active: string, label: string, pick: (id: string) => void): TemplateResult | typeof nothing {
    const items = configureTabs(section, [...all]);
    const here = all.find((t) => t.id === active);
    const list = here && !items.includes(here) ? [...items, here] : items;
    const row = this.rowMode;
    if (list.length < 2 || !row) return nothing;
    const { variant, adaptive } = row.props(tabStyleOf(section));
    const phone = this.layout === 'phone';
    return html`<sw-tabs controlled data-row=${section} .items=${list} .active=${active} .variant=${variant} ?adaptive=${adaptive} group-label=${label} fill=${phone ? 'always' : nothing} ?block=${phone}
      dd-style=${row.ddStyle} dd-size=${row.ddSize} dd-ring=${row.ddRing} dd-panel=${row.ddPanel} @change=${(e: CustomEvent<{ id: string }>) => pick(e.detail.id)}></sw-tabs>`;
  }
}

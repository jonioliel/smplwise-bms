import { LitElement, html, css, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-checkbox';
import '../components/sw-icon';
import '../components/sw-pager';
import '../components/sw-button';
import '../components/sw-field';
import { pt } from '../i18n/page-access';
import { flow, pagesOf, search, tick, type Cell, type PageArea, type PageGroup } from './model';

/** How a page row is drawn: ticked (open to the user), locked, and a short tag beside it. */
export interface RowState {
  on: boolean;
  locked: boolean;
  tag?: 'need' | 'grant' | 'new' | 'off' | 'shut';
}

export interface PagesToggle {
  hrefs: string[];
  open: boolean;
}

const TAG_WORD = { need: 'tagNeed', grant: 'tagGrant', new: 'tagNew', off: 'tagOff', shut: 'tagShut' } as const;

/**
 * PAGE-ACCESS-2770: the page tree of the "page access" card - the areas at the start side, the pages of the chosen area beside
 * them, flowing down columns. A control screen never scrolls: the columns that fit the room are one sheet, the rest are the next sheets
 * (`sw-pager`). On a narrow host (a phone) the areas are a grid of their own and a press opens the area's pages in their place.
 * The search box heads the areas. The host owns every state; this element reports `pages-toggle` ({hrefs, open}), `area-change` ({id})
 * and `query-change` ({q}).
 */
@customElement('page-access-tree')
export class PageAccessTree extends LitElement {
  @property({ attribute: false }) areas: readonly PageArea[] = [];
  @property({ attribute: false }) rowOf: (href: string) => RowState = () => ({ on: false, locked: true });
  @property() area = '';
  @property() query = '';
  /** The host draws the search box itself (a low room: in the head of the card). */
  @property({ type: Boolean }) noSearch = false;
  @state() private narrow = false;
  @state() private rows = 0;
  @state() private cols = 1;
  @state() private sheet = 1;
  private ro?: ResizeObserver;

  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      min-block-size: 0;
      --row: var(--sw-ctl-h-lg);
      --tree-gap: var(--sw-s-4);
    }
    @media (pointer: coarse) {
      :host {
        --row: var(--sw-touch-desktop);
      }
    }
    .two {
      flex: 1 1 0;
      min-block-size: 0;
      display: grid;
      grid-template-columns: minmax(calc(var(--sw-s-10) * 5), calc(var(--sw-s-10) * 6.25)) minmax(0, 1fr);
      gap: var(--tree-gap);
    }
    .side {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-2);
      min-block-size: 0;
    }
    .side .areas {
      flex: 1 1 0;
    }
    .find {
      flex: none;
    }
    :host([data-narrow]) {
      gap: var(--sw-s-2);
    }
    :host([data-narrow]) > .pages,
    :host([data-narrow]) > .agrid {
      flex: 1 1 0;
      min-block-size: 0;
    }
    /* the areas: a quiet well, the chosen one lifted */
    .areas {
      display: flex;
      flex-direction: column;
      gap: min(0.25vh, calc(var(--sw-s-1) / 2));
      padding: var(--sw-s-1);
      border-radius: var(--sw-r-md);
      background: var(--sw-well, var(--sw-surface-2));
      min-block-size: 0;
      overflow: hidden auto; /* no scroll at the sizes we lay out for; in a lower window every area can still be reached */
    }
    @media (max-height: 740px) {
      .areas {
        gap: 0; /* the shift made one area more: a low window gives it the gaps, never a row under 24 px */
        padding-block: var(--pa-line);
        margin-block: calc(var(--sw-s-1) / -2); /* the last four pixels come from the room around it */
      }
    }
    .arow {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      flex: 0 1 var(--row);
      min-block-size: var(--sw-s-6);
      padding-inline: var(--sw-s-2);
      border-radius: var(--sw-r-sm);
      transition: background var(--sw-t-hover) var(--sw-ease-color);
    }
    .arow[aria-current='true'] {
      background: var(--sw-surface-solid);
      box-shadow: var(--sw-shadow-1);
    }
    .arow button {
      flex: 1;
      min-inline-size: 0;
      align-self: stretch;
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      border: 0;
      background: none;
      padding: 0;
      font: inherit;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text);
      cursor: pointer;
      text-align: start;
      -webkit-tap-highlight-color: transparent;
    }
    .arow[aria-current='true'] button {
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading, var(--sw-text));
    }
    .arow button:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: calc(var(--sw-s-1) / 2);
      border-radius: var(--sw-r-2xs);
    }
    @media (hover: hover) and (pointer: fine) {
      .arow:not([aria-current='true']):hover {
        background: var(--sw-hover-wash);
      }
    }
    .arow sw-icon {
      color: var(--sw-text-3);
      flex: none;
    }
    .arow .nm {
      flex: 1;
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .n {
      flex: none;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      font-variant-numeric: tabular-nums;
      direction: ltr;
    }
    /* the phone: the areas are a grid of tiles (name and count); a press opens the area, its box is in the area's header */
    .agrid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      grid-auto-rows: minmax(var(--sw-ctl-h-lg), calc(var(--sw-s-6) * 2)); /* a low phone: lower tiles, all of them in the room */
      gap: var(--sw-s-2);
      min-block-size: 0;
      overflow: hidden;
      align-content: start;
    }
    .atile {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      justify-content: center;
      gap: var(--pa-line);
      min-inline-size: 0;
      padding-inline: var(--sw-s-2);
      border: var(--pa-line) solid var(--sw-border);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-solid);
      font: inherit;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text);
      text-align: start;
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
    }
    .atile .nm {
      max-inline-size: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-weight: var(--sw-fw-semibold);
    }
    .atile:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: calc(var(--sw-s-1) / 2);
    }
    /* the pages */
    .pages {
      display: flex;
      flex-direction: column;
      min-block-size: 0;
      min-inline-size: 0;
    }
    .phead {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      min-block-size: var(--sw-touch-desktop);
      flex: none;
    }
    .phead b {
      flex: 1;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
    }
    .grid {
      flex: 1 1 0;
      min-block-size: 0;
      overflow: hidden;
      display: grid;
      grid-auto-flow: column;
      grid-auto-columns: minmax(0, 1fr);
      gap: var(--tree-gap);
      align-items: start;
    }
    .col {
      display: flex;
      flex-direction: column;
      min-inline-size: 0;
    }
    .cell {
      box-sizing: border-box;
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      block-size: var(--row);
      min-inline-size: 0;
      border-block-end: var(--pa-line) solid var(--sw-border);
    }
    .cell.head {
      border-block-end-color: var(--sw-border-strong);
    }
    .gname {
      flex: 1;
      min-inline-size: 0;
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-bold, 700);
      color: var(--sw-text-3);
      letter-spacing: 0.02em;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .cell sw-checkbox {
      flex: 1;
      min-inline-size: 0;
      --sw-check-fs: var(--sw-fs-sm);
    }
    .cell sw-checkbox::part(label) {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .cell.head sw-checkbox {
      flex: none;
    }
    .tag {
      flex: none;
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-1);
      padding: var(--pa-line) var(--sw-s-2);
      border-radius: var(--sw-r-pill);
      font-size: var(--sw-fs-xs);
      line-height: 1.5;
      white-space: nowrap;
    }
    /* "a permission is missing" is a small mark on the row: the notice above the tree says it in words */
    .tag.icon {
      padding: calc(var(--sw-s-1) / 2) var(--sw-s-1h);
    }
    .tag.need {
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
    }
    .tag.new {
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
    }
    .tag.shut {
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
    }
    .tag.grant,
    .tag.off {
      background: var(--sw-surface-3);
      color: var(--sw-text-3);
    }
    .empty {
      padding: var(--sw-s-6) var(--sw-s-2);
      color: var(--sw-text-3);
      font-size: var(--sw-fs-sm);
    }
    .foot {
      flex: none;
      display: flex;
      align-items: center;
      justify-content: flex-end;
      min-block-size: var(--sw-s-8);
      padding-block-start: var(--sw-s-2);
    }
  `;

  connectedCallback(): void {
    super.connectedCallback();
    // measured only when a box changes size (never inside an update): the room decides the rows, the rows never decide the room
    this.ro = new ResizeObserver(() => this.measure());
    this.ro.observe(this);
  }

  disconnectedCallback(): void {
    this.ro?.disconnect();
    super.disconnectedCallback();
  }

  protected willUpdate(changed: PropertyValues): void {
    if (changed.has('area') || changed.has('query')) this.sheet = 1;
  }

  private observed: Element | null = null;
  protected updated(): void {
    this.toggleAttribute('data-narrow', this.narrow);
    const grid = this.renderRoot.querySelector('.grid');
    if (grid !== this.observed) {
      if (this.observed) this.ro?.unobserve(this.observed);
      if (grid) this.ro?.observe(grid);
      this.observed = grid;
    }
  }

  /** The rows and columns the page region holds (measured; never a scroll). */
  private measure(): void {
    const narrow = this.getBoundingClientRect().width < 520;
    if (narrow !== this.narrow) {
      this.narrow = narrow;
      return;
    }
    const grid = this.renderRoot.querySelector<HTMLElement>('.grid');
    if (!grid) return;
    const row = parseFloat(getComputedStyle(this).getPropertyValue('--row')) || 36;
    const rows = Math.min(30, Math.max(2, Math.floor(grid.clientHeight / row)));
    const cols = Math.max(1, Math.floor((grid.clientWidth + 16) / (narrow ? 240 : 196)));
    if (rows !== this.rows || cols !== this.cols) {
      this.rows = rows;
      this.cols = cols;
    }
  }

  private fire(hrefs: string[], open: boolean): void {
    this.dispatchEvent(new CustomEvent<PagesToggle>('pages-toggle', { detail: { hrefs, open }, bubbles: true, composed: true }));
  }

  private pick(id: string): void {
    this.dispatchEvent(new CustomEvent('area-change', { detail: { id }, bubbles: true, composed: true }));
  }

  /** A box for a set of pages (an area, a group): it moves the pages that are not locked. */
  private setBox(hrefs: string[], label: string, hidden = true): TemplateResult {
    const free = hrefs.filter((h) => !this.rowOf(h).locked);
    const t = tick(free.length ? free : hrefs, (h) => this.rowOf(h).on);
    return html`<sw-checkbox ?labelHidden=${hidden} label=${label} ?checked=${t === 'all'} ?indeterminate=${t === 'some'} ?disabled=${!free.length}
      @change=${(e: CustomEvent<{ checked: boolean }>) => this.fire(free, e.detail.checked)}></sw-checkbox>`;
  }

  private areaRow(a: PageArea): TemplateResult {
    const hrefs = pagesOf(a).map((p) => p.href);
    const open = hrefs.filter((h) => this.rowOf(h).on).length;
    const current = a.id === this.area && !this.query;
    if (this.narrow)
      return html`<button type="button" class="atile" role="listitem" data-area=${a.id} @click=${() => this.pick(a.id)}>
        <span class="nm">${a.label}</span><span class="n">${open}/${hrefs.length}</span>
      </button>`;
    return html`<div class="arow" aria-current=${current ? 'true' : 'false'} data-area=${a.id}>
      ${this.setBox(hrefs, `${pt('allOf')}: ${a.label}`)}
      <button type="button" @click=${() => this.pick(a.id)}>
        ${this.narrow ? nothing : html`<sw-icon .name=${a.icon} size=${16}></sw-icon>`}
        <span class="nm">${a.label}</span>
        ${this.narrow ? html`<span class="n">${open}/${hrefs.length}</span>` : nothing}
      </button>
      ${this.narrow ? nothing : html`<span class="n">${open}/${hrefs.length}</span>`}
    </div>`;
  }

  private cell(c: Cell): TemplateResult {
    if (c.kind === 'head') return html`<div class="cell head" data-group=${c.group.id}>${this.setBox(c.group.pages.map((p) => p.href), c.group.label)}<span class="gname">${c.group.label}</span>${this.groupTag(c.group)}</div>`;
    const r = this.rowOf(c.page.href);
    return html`<div class="cell" data-page=${c.page.href} title=${c.page.label}>
      <sw-checkbox label=${c.page.label} ?checked=${r.on} ?disabled=${r.locked} @change=${(e: CustomEvent<{ checked: boolean }>) => this.fire([c.page.href], e.detail.checked)}></sw-checkbox>
      ${r.tag === 'need' || r.tag === 'grant'
        ? html`<span class="tag ${r.tag} icon" role="img" aria-label=${pt(TAG_WORD[r.tag])} title=${pt(TAG_WORD[r.tag])}><sw-icon name=${r.tag === 'need' ? 'warning' : 'lock'} size=${13}></sw-icon></span>`
        : r.tag && !this.groupOff(c.page.href)
        ? html`<span class="tag ${r.tag}">${pt(TAG_WORD[r.tag])}</span>`
        : nothing}
    </div>`;
  }

  /** A whole group whose module is off says so once, on its heading. */
  private groupOff(href: string): boolean {
    const g = this.shownGroups().find((x) => x.pages.some((p) => p.href === href));
    return !!g?.label && g.pages.every((p) => this.rowOf(p.href).tag === 'off');
  }

  private groupTag(g: PageGroup): TemplateResult | typeof nothing {
    return g.pages.every((p) => this.rowOf(p.href).tag === 'off') ? html`<span class="tag off">${pt('tagOff')}</span>` : nothing;
  }

  private shownGroups(): readonly PageGroup[] {
    if (this.query.trim()) return search(this.areas, this.query);
    return this.areas.find((a) => a.id === this.area)?.groups ?? [];
  }

  private renderPages(): TemplateResult {
    const groups = this.shownGroups();
    const named = groups.length > 1 || !!this.query.trim();
    const shown = named ? groups.map((g) => (g.label ? g : { ...g, label: this.areas.find((a) => a.id === this.area)?.label ?? '' })) : groups.map((g) => ({ ...g, label: '' }));
    const sheets = this.rows ? flow(shown, this.rows, this.cols) : [[]];
    const at = Math.min(this.sheet, sheets.length);
    const sheet = sheets[at - 1] ?? [];
    const area = this.areas.find((a) => a.id === this.area);
    return html`<section class="pages" aria-label=${area?.label ?? pt('search')}>
      ${this.narrow && area && !this.query.trim()
        ? html`<div class="phead">
            <sw-button variant="ghost" size="sm" iconOnly icon="chevronBack" label=${pt('back')} @click=${() => this.pick('')}></sw-button>
            <b>${area.label}</b>${this.setBox(pagesOf(area).map((p) => p.href), `${pt('allOf')}: ${area.label}`)}
          </div>`
        : nothing}
      ${!groups.length && this.query.trim()
        ? html`<div class="empty">${pt('noHit')}</div>`
        : html`<div class="grid" style=${`grid-template-columns: repeat(${Math.max(1, this.cols)}, minmax(0, 1fr))`}>
            ${sheet.map((col) => html`<div class="col">${col.map((c) => this.cell(c))}</div>`)}
          </div>`}
      ${sheets.length > 1 ? html`<div class="foot"><sw-pager .page=${at} .pages=${sheets.length} @page-change=${(e: CustomEvent<{ page: number }>) => (this.sheet = e.detail.page)}></sw-pager></div>` : nothing}
    </section>`;
  }

  private renderSearch(): TemplateResult {
    return html`<sw-field class="find" type="search" placeholder=${pt('search')} .value=${this.query} data-search
      @input=${(e: Event) => this.dispatchEvent(new CustomEvent('query-change', { detail: { q: (e.target as HTMLInputElement).value }, bubbles: true, composed: true }))}
      @search-clear=${() => this.dispatchEvent(new CustomEvent('query-change', { detail: { q: '' }, bubbles: true, composed: true }))}></sw-field>`;
  }

  render() {
    const searching = !!this.query.trim();
    if (this.narrow) {
      return html`${this.renderSearch()}${searching || this.area ? this.renderPages() : html`<div class="agrid" role="list" aria-label=${pt('areas')}>${this.areas.map((a) => this.areaRow(a))}</div>`}`;
    }
    return html`<div class="two">
      <div class="side">${this.noSearch ? nothing : this.renderSearch()}<nav class="areas" aria-label=${pt('areas')}>${this.areas.map((a) => this.areaRow(a))}</nav></div>
      ${this.renderPages()}
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'page-access-tree': PageAccessTree;
  }
}

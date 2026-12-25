import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { floorsPage, pageOfFloor, type FloorFitRead, type FloorPages, type PicFloor, type PicUnit } from './structure-logic';
import type { TenantUnitType } from '../api/generated/wire-tenants-unit-types';
import { wordsOfKind } from './unit-types-logic';
import { customersOn } from '../customer-card/switch';
import { tw, unitsW, type SiteKind } from '../i18n/tenants-structure';
import { unitName } from '../i18n/unit-name';
import { unitPeople } from './people-count';

/** The building's picture sets the height of the screen: its panel is on screen, and nothing is left under its last line (panels side by
 * side are as tall as the tallest of them). */
export function pictureFills(panel: HTMLElement | null): boolean {
  const end = panel?.lastElementChild;
  if (!panel || !end || !panel.getClientRects().length) return false;
  const cs = getComputedStyle(panel);
  return panel.getBoundingClientRect().bottom - end.getBoundingClientRect().bottom - parseFloat(cs.paddingBlockEnd) - parseFloat(cs.borderBlockEndWidth) < 1;
}

/** A floor name the narrow column would break inside a word, or put on three lines and more: a word of six letters, or 14 characters. */
const LONG_NAME = /\S{6}|.{14}/u;

/**
 * TENANTS-STRUCT-2690: the structure editor's building picture - the stored structure, or a dry run / an import as it will leave the
 * building. Floors from the roof down, one cell per unit; a cell's kind is told by its fill AND its label (title, aria-label), a planned
 * change by a mark (new: filled accent; renamed / changed: a dot; kept because it holds cards: a warning outline), never by colour alone.
 * Every floor fills the same width, so a floor with fewer units has wider cells; units wrap inside their floor (no sideways scrolling)
 * and a tall building pages its floors (no scrolling at all). Pressing a floor's name fires `floor-pick` ({ key }), a cell `unit-pick`
 * ({ key, floor }). `current` / `active`: the chosen floor and unit keys.
 * TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760: `pages` divides the floors by the height the screen measured (tenants-structure.ts draws
 * every floor on one page, reads `measure()`, and sets the pages in the same frame); every page keeps the tallest one's height, so
 * nothing moves when the page turns. The file import does the same (SCREEN-FIXES-2780, tenants-import.ts). Without `pages` ten floors a
 * page. New pages show the floor the user was at: the
 * chosen one if its page was shown, else the first floor of the page shown. A floor higher than a page can be shows its first lines of
 * cells and a "+N" cell that opens the floor (the floor's own list pages all of them); the chosen unit is always among those shown.
 */
@customElement('tenants-structure-picture')
export class TenantsStructurePicture extends LitElement {
  @property({ attribute: false }) rows: readonly PicFloor[] = [];
  @property() kind: SiteKind = 'residential';
  /** UNIT-TYPES-2780: the unit types, for the legend's words (a cell says its own type in its title: the unit's name) */
  @property({ attribute: false }) types: readonly TenantUnitType[] = [];
  @property() current = '';
  @property() active = '';
  @property() label = '';
  @property({ type: Boolean }) interactive = true;
  @property({ attribute: false }) pages: FloorPages | undefined;
  @state() private page = 0;
  private followed = '';
  /** The floor that stays on the page shown when the floors divide anew. */
  private at = '';
  /** Every floor as measured when all of them were drawn whole, px: its height, what of it is not its cells (the roof, the ground), its
   * name's height, a cell's height; and how many lines its cells take, and how many cells a line holds. */
  private measured: readonly { height: number; rest: number; name: number; cell: number; lines: number; per: number }[] = [];

  static styles = css`
    /* the floor names' column; a building with long names has one twice as wide: three lines of whole words, not eight of broken ones */
    :host { display: block; min-inline-size: 0; --fno: var(--sw-s-10); }
    .b[data-long-names] { --fno: calc(var(--sw-s-10) * 2); }
    .b, .floors { display: grid; gap: var(--sw-s-1); min-inline-size: 0; }
    .floors { align-content: start; }
    .roof { block-size: var(--sw-s-1h); margin-inline-start: var(--fno); border-radius: var(--sw-r-sm) var(--sw-r-sm) 0 0; background: var(--sw-border-strong); }
    .fl { display: grid; grid-template-columns: var(--fno) minmax(0, 1fr); align-items: start; gap: var(--sw-s-1); border-radius: var(--sw-r-md); }
    .fl[data-cur] { background: var(--sw-accent-soft); box-shadow: 0 0 0 var(--sw-s-1) var(--sw-accent-soft); }
    button { font: inherit; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
    .fno {
      min-block-size: var(--sw-ctl-h-sm); padding: 0 var(--sw-s-1); border: 0; border-radius: var(--sw-r-sm); background: transparent; cursor: pointer;
      color: var(--sw-text-2); font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold); line-height: var(--sw-lh-tight); overflow-wrap: anywhere; text-align: center;
    }
    .fl[data-cur] .fno { color: var(--sw-accent-text); }
    .fl[data-fresh] .fno { color: var(--sw-accent-text); text-decoration: underline dotted; }
    .units { display: flex; flex-wrap: wrap; gap: var(--sw-s-1); min-inline-size: 0; }
    .none { flex: 1; min-block-size: var(--sw-ctl-h-sm); display: grid; place-items: center; border-radius: var(--sw-r-sm); outline: thin dashed var(--sw-border-strong);
      outline-offset: calc(-1 * var(--sw-focus-w)); color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
    .u {
      position: relative; flex: 1 1 var(--sw-s-10); max-inline-size: calc(var(--sw-s-10) * 3); min-block-size: var(--sw-ctl-h-sm); padding: 0 var(--sw-s-1);
      border-radius: var(--sw-r-sm); border: thin solid transparent; background: var(--sw-surface-3); color: var(--sw-text); cursor: pointer;
      font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold); font-variant-numeric: tabular-nums; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      transition: transform var(--sw-t-press, 90ms) var(--sw-ease-out, ease-out);
    }
    .u[disabled] { cursor: default; }
    .u[data-k='shop'] { background: var(--sw-warning-soft); color: var(--sw-warning-text); }
    .u[data-k='office'] { background: var(--sw-success-soft); color: var(--sw-success-text); }
    .u[data-k='storage'] { background: repeating-linear-gradient(135deg, var(--sw-surface-3) 0 var(--sw-s-1), var(--sw-surface) var(--sw-s-1) var(--sw-s-2)); }
    /* TENANTS-UNIT-KIND-PARKING-2740: a parking space - upright stripes like the lines of a parking row (the storeroom's are slanted) */
    .u[data-k='parking'] { background: repeating-linear-gradient(90deg, var(--sw-surface-3) 0 var(--sw-s-1), var(--sw-surface) var(--sw-s-1) var(--sw-s-2)); }
    .u[data-k='vacant'] { background: transparent; border: thin dashed var(--sw-text-3); color: var(--sw-text-3); }
    .u[data-cards]::before { content: ''; position: absolute; inset-block-end: var(--sw-s-1); inset-inline-start: 50%; inline-size: var(--sw-s-3); block-size: var(--sw-focus-w);
      border-radius: var(--sw-r-pill); background: currentColor; opacity: 0.55; transform: translateX(-50%); }
    .u[data-m='new'] { background: var(--sw-accent); color: var(--sw-text-inverse); }
    .u[data-m='renamed']::after, .u[data-m='changed']::after { content: ''; position: absolute; inset-block-start: var(--sw-s-1); inset-inline-end: var(--sw-s-1);
      inline-size: var(--sw-s-1h); block-size: var(--sw-s-1h); border-radius: 50%; background: var(--sw-accent); }
    .u[data-m='blocked'] { border: var(--sw-focus-w) solid var(--sw-warning); }
    .u.more { background: transparent; border-color: var(--sw-border-strong); color: var(--sw-text-2); }
    .u[aria-current='true'] { box-shadow: 0 0 0 var(--sw-focus-w) var(--sw-surface), 0 0 0 calc(var(--sw-focus-w) * 2) var(--sw-heading); z-index: 1; }
    .u:not([disabled]):active { transform: scale(var(--sw-press-scale, 0.96)); }
    .u:focus-visible, .fno:focus-visible, .pg button:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    .ground { block-size: var(--sw-s-4); margin-inline-start: var(--fno); border-radius: 0 0 var(--sw-r-sm) var(--sw-r-sm); background: var(--sw-surface-3); color: var(--sw-text-3);
      font-size: var(--sw-fs-2xs); display: grid; place-items: center; }
    /* the row of page keys is as high on every page: a longer count ("37-40 of 40") puts a key's words on two lines within its height */
    .pg { display: flex; align-items: center; justify-content: space-between; gap: var(--sw-s-2); font-size: var(--sw-fs-xs); line-height: var(--sw-lh-tight); color: var(--sw-text-3); }
    .pg span { flex: none; white-space: nowrap; }
    .pg button { display: inline-flex; align-items: center; min-block-size: var(--sw-ctl-h-sm); padding: 0 var(--sw-s-2); border-radius: var(--sw-r-pill);
      border: thin solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text); cursor: pointer; }
    .pg button[disabled] { opacity: var(--sw-disabled-opacity, 0.4); cursor: default; }
    .legend { display: flex; flex-wrap: wrap; gap: var(--sw-s-1) var(--sw-s-3); font-size: var(--sw-fs-xs); color: var(--sw-text-2); }
    .legend i { display: inline-block; inline-size: var(--sw-s-3); block-size: var(--sw-s-3); border-radius: var(--sw-r-xs); margin-inline-end: var(--sw-s-1); vertical-align: middle; background: var(--sw-surface-3); }
    .legend i[data-k='new'] { background: var(--sw-accent); }
    .legend i[data-k='shop'] { background: var(--sw-warning-soft); }
    .legend i[data-k='office'] { background: var(--sw-success-soft); }
    /* the legend's swatch of each striped kind is striped the same way (the storeroom's was a plain swatch, now told apart from parking) */
    .legend i[data-k='storage'] { background: repeating-linear-gradient(135deg, var(--sw-surface-3) 0 var(--sw-s-1), var(--sw-surface) var(--sw-s-1) var(--sw-s-2)); }
    .legend i[data-k='parking'] { background: repeating-linear-gradient(90deg, var(--sw-surface-3) 0 var(--sw-s-1), var(--sw-surface) var(--sw-s-1) var(--sw-s-2)); }
    .legend i[data-k='vacant'] { background: transparent; border: thin dashed var(--sw-text-3); }
    .legend i[data-k='blocked'] { background: transparent; border: var(--sw-focus-w) solid var(--sw-warning); }
    @media (hover: hover) and (pointer: fine) { .u:not([disabled]):hover, .fno:hover { box-shadow: 0 0 0 var(--sw-focus-w) var(--sw-border-strong); } }
    @media (pointer: coarse) { .u, .fno, .pg button { min-block-size: var(--sw-touch); } }
  `;

  protected willUpdate(changed: Map<string, unknown>) {
    // the page follows the chosen floor (a floor picked in the editor, a floor the wizard added)
    if ((changed.has('current') || changed.has('rows')) && this.current && this.current !== this.followed) {
      this.followed = this.current;
      this.at = this.current;
    }
    if (this.at) this.page = pageOfFloor(this.rows, this.at, this.pages?.starts);
  }

  /**
   * What the screen measures for the pages, px: every floor's height (the roof with the top floor, the ground with the lowest; read while all
   * of them are drawn whole, kept until they are drawn so again), the gap between two floors or two lines of cells, the height the floors
   * are drawn in now, and the floors' heights with fewer lines of cells.
   */
  measure(): NonNullable<FloorFitRead['picture']> {
    const box = this.renderRoot.querySelector<HTMLElement>('.floors');
    const floors = [...(box?.querySelectorAll('.fl') ?? [])];
    const gap = box ? parseFloat(getComputedStyle(box).rowGap) || 0 : 0;
    const px = (e: Element | null | undefined) => e?.getBoundingClientRect().height ?? 0;
    const end = (e: Element | null | undefined) => (e ? px(e) + gap : 0);
    if (floors.length === this.rows.length && !this.pages?.lines) {
      this.measured = floors.map((e, i) => {
        const cells = [...e.querySelectorAll<HTMLElement>('.u')];
        const per = cells.filter((c) => c.offsetTop === cells[0].offsetTop).length || 1;
        const rest = (i ? 0 : end(box?.querySelector('.roof'))) + (i < floors.length - 1 ? 0 : end(box?.querySelector('.ground')));
        return { height: px(e) + rest, rest, name: px(e.querySelector('.fno')), cell: px(cells[0]), lines: Math.ceil(cells.length / per), per };
      });
    }
    return {
      heights: this.measured.map((f) => f.height), gap, drawn: px(box), lines: Math.max(1, ...this.measured.map((f) => f.lines)),
      folded: (most) => this.measured.map((f) => (f.lines > most ? f.rest + Math.max(f.name, most * (f.cell + gap) - gap) : f.height)),
    };
  }

  /** The focus on a floor of the page shown (its name's key): the chosen one, or the first; in a dry run, on the page key that is on. */
  focusFloor() {
    const key = ['.fl[data-cur] .fno', '.fno', '.pg button'].map((q) => this.renderRoot.querySelector<HTMLElement>(`${q}:not([disabled])`)).find((e) => e);
    key?.focus({ preventScroll: true });
  }

  /** The focus back on a page key that was drawn anew (`was`: the one that held it), else as `focusFloor`. */
  focusPageKey(was: Element) {
    const same = ['data-floors-up', 'data-floors-down'].filter((n) => was.hasAttribute(n)).map((n) => this.renderRoot.querySelector<HTMLElement>(`[${n}]:not([disabled])`))[0];
    if (same) same.focus({ preventScroll: true });
    else this.focusFloor();
  }

  /** Turn the page. When the key that was pressed turns off (the first or the last page) the focus moves to a floor of the page shown
   * instead of falling to the document (as the floor editor's list does). */
  private async turn(to: number, e: Event) {
    const key = e.currentTarget as HTMLButtonElement;
    const had = this.shadowRoot?.activeElement === key;
    this.page = to;
    const { rows } = floorsPage(this.rows, to, this.pages?.starts);
    this.at = (rows.find((f) => f.key === this.current) ?? rows[0])?.key ?? '';
    await this.updateComplete;
    if (had && key.disabled) this.focusFloor();
  }

  private cell(f: PicFloor, u: PicUnit) {
    const name = unitName(u);
    const what = u.kind === 'vacant' ? ` · ${tw('k.vacant', this.kind)}` : '';
    const cards = u.cards ? ` · ${unitPeople(u.cards, u, this.kind)}` : '';
    const mark = u.mark === 'new' ? ` · ${tw('lg.new', this.kind)}` : '';
    return html`<button type="button" class="u" data-unit=${u.key} data-label=${u.label} data-k=${u.kind} data-m=${u.mark || nothing} ?data-cards=${u.cards > 0}
      ?disabled=${!this.interactive} aria-current=${this.active === u.key ? 'true' : 'false'}
      title=${`${name}${what}${cards}${mark}`} aria-label=${`${name}, ${f.name}${what}${cards}${mark}`}
      @click=${() => this.dispatchEvent(new CustomEvent('unit-pick', { detail: { key: u.key, floor: f.key }, bubbles: true, composed: true }))}>${u.label}</button>`;
  }

  /** A floor's cells: all of them, or its first lines with a "+N" cell last (the chosen unit takes the place of the last one shown). */
  private cells(f: PicFloor, i: number) {
    const most = (this.pages?.lines ?? Infinity) * (this.measured[i]?.per ?? Infinity);
    if (f.units.length <= most) return f.units.map((u) => this.cell(f, u));
    const shown = f.units.slice(0, Math.max(0, most - 1));
    const chosen = f.units.find((u) => u.key === this.active);
    if (chosen && shown.length && !shown.includes(chosen)) shown[shown.length - 1] = chosen;
    const more = tw('foldedUnits', this.kind, { floor: f.name, n: f.units.length - shown.length });
    return html`${shown.map((u) => this.cell(f, u))}<button type="button" class="u more" dir="ltr" ?disabled=${!this.interactive} data-more-units=${f.key}
      title=${more} aria-label=${more} @click=${() => this.pickFloor(f)}>+${f.units.length - shown.length}</button>`;
  }

  private pickFloor(f: PicFloor) {
    this.dispatchEvent(new CustomEvent('floor-pick', { detail: { key: f.key }, bubbles: true, composed: true }));
  }

  render() {
    const { rows, page, pages, from } = floorsPage(this.rows, this.page, this.pages?.starts);
    const total = this.rows.length;
    const all = this.rows.flatMap((f) => f.units);
    const units = tw('noUnits', this.kind, { units: unitsW(all, this.kind) });
    const types = new Set(all.map((u) => u.type));
    const kinds = new Set(all.map((u) => u.kind));
    const marks = new Set(all.map((u) => u.mark));
    return html`<div class="b" role="group" aria-label=${this.label} ?data-long-names=${this.rows.some((f) => LONG_NAME.test(f.name))} data-structure-picture>
      ${pages > 1 ? html`<div class="pg" data-floors-pager>
        <button type="button" data-floors-up ?disabled=${page === 0} @click=${(e: Event) => void this.turn(page - 1, e)}>${tw('floorsUp', this.kind)}</button>
        <span role="status">${tw(rows.length > 1 ? 'floorsPage' : 'floorPage', this.kind, { from: from + 1, to: from + rows.length, n: total })}</span>
        <button type="button" data-floors-down ?disabled=${page >= pages - 1} @click=${(e: Event) => void this.turn(page + 1, e)}>${tw('floorsDown', this.kind)}</button>
      </div>` : nothing}
      <div class="floors" data-floors style=${pages > 1 && this.pages ? `min-block-size:${this.pages.tall}px` : nothing}>
      ${page === 0 ? html`<div class="roof" aria-hidden="true"></div>` : nothing}
      ${repeat(rows, (f) => f.key, (f, i) => html`<div class="fl" ?data-cur=${f.key === this.current} ?data-fresh=${f.fresh} data-floor=${f.key} data-level=${f.level}>
        <button type="button" class="fno" data-floor-name=${f.key} ?disabled=${!this.interactive} title=${f.fresh ? `${f.name} · ${tw('newFloor', this.kind)}` : f.name}
          aria-pressed=${f.key === this.current ? 'true' : 'false'} aria-label=${f.fresh ? `${f.name}, ${tw('newFloor', this.kind)}` : f.name}
          @click=${() => this.pickFloor(f)}>${f.name}</button>
        <div class="units">${f.units.length ? this.cells(f, from + i) : html`<span class="none">${units}</span>`}</div>
      </div>`)}
      ${page >= pages - 1 ? html`<div class="ground" aria-hidden="true">${tw('lobby', this.kind)}</div>` : nothing}
      </div>
      <div class="legend" aria-hidden="true">
        ${marks.has('new') ? html`<span><i data-k="new"></i>${tw('lg.new', this.kind)}</span>` : nothing}
        ${marks.has('blocked') ? html`<span><i data-k="blocked"></i>${tw(customersOn() ? 'lg.cardsCustomer' : 'lg.cards', this.kind)}</span>` : nothing}
        ${(['shop', 'office', 'storage', 'parking'] as const).filter((k) => kinds.has(k)).map((k) => html`<span><i data-k=${k}></i>${wordsOfKind(k, 'one', this.types, types).text}</span>`)}
        ${kinds.has('vacant') ? html`<span><i data-k="vacant"></i>${tw('lg.vacant', this.kind)}</span>` : nothing}
      </div>
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tenants-structure-picture': TenantsStructurePicture;
  }
}

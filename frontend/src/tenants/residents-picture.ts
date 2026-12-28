import { LitElement, html, css, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { TenantsStructure } from '../api/generated/wire-tenants';
import type { TenantsResidentsUnit } from '../api/generated/wire-tenants-residents';
import { floorsTopDown, type Reach } from './residents-logic';
import { floorCells } from './floor-cells';
import { measure } from '../components/fit-text';
import { tr } from '../i18n/msg/tenants-residents';
import { unitName } from '../i18n/unit-name';

/** A line of cells lower than this has no room for a number, px. */
const LOWEST_CELL = 14;

/**
 * TENANTS-RESIDENTS-2690 `<tenants-residents-picture>`: the building as a picture, read by contact channel - floors stacked from the roof
 * down, one cell per unit, filled by how its current residents are reached (the mockup's "reach" reading of the building picture):
 * a paired phone, WhatsApp only, no channel (dashed frame), no current resident. A state is never told by colour alone: the cell's
 * name says it, and "no channel" carries the dashed frame. Every floor fills the same width, so a floor with fewer units draws wider
 * cells; the floors share the panel's height (a tall building draws lower floors; the picture never scrolls). Pressing a floor number
 * opens that floor, pressing a cell picks the unit: `floor-pick` {id} and `unit-pick` {id} (bubbling, composed). A list of floors, not
 * map geometry: it follows the reading direction like any list. The core's shared building-picture component (TENANTS-CORE-2690) can
 * replace this element at the train merge; the events and the reading stay.
 * FLOOR-MAP-UNIT-NUMBERS-2850: a floor whose numbers have no room beside each other shows them short, or in lines (floor-cells.ts); the cell's name and
 * title always say the whole one. In a picture that is too low for lines the numbers that have no room are not drawn, rather than cut.
 */
@customElement('tenants-residents-picture')
export class TenantsResidentsPicture extends LitElement {
  @property({ attribute: false }) structure: Pick<TenantsStructure, 'floors'> | null = null;
  @property({ attribute: false }) reach: ReadonlyMap<string, Pick<TenantsResidentsUnit, 'reach' | 'cards'>> = new Map();
  @property() name = '';
  @property() selected = '';
  @property() floor = '';
  /** The width of the cells of a floor, px (0 = not measured yet). */
  @state() private room = 0;
  /** The picture is too low for floors of several lines. */
  @state() private low = false;
  private gap = 0;
  private font = '';
  private size = '';
  private ro: ResizeObserver | null = null;

  static styles = css`
    :host { display: flex; flex-direction: column; min-block-size: 0; min-inline-size: 0; flex: 1; }
    .b { display: flex; flex-direction: column; gap: var(--sw-s-1); flex: 1; min-block-size: 0; }
    .cap { display: flex; align-items: baseline; gap: var(--sw-s-1h); font-size: var(--sw-fs-sm); color: var(--sw-text-2); flex: none; min-inline-size: 0; }
    .cap b { color: var(--sw-heading); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-inline-size: 0; }
    .cap small { white-space: nowrap; }
    .roof { block-size: var(--sw-s-1h); margin-inline-start: calc(var(--sw-s-8) + var(--sw-s-1)); border-radius: var(--sw-r-xs) var(--sw-r-xs) 0 0; background: var(--sw-border-strong); flex: none; }
    .fls { display: flex; flex-direction: column; gap: var(--sw-s-1); flex: 1; min-block-size: 0; justify-content: flex-end; }
    .fl { display: flex; align-items: stretch; gap: var(--sw-s-1); flex: var(--lines, 1) 1 0; min-block-size: 0; max-block-size: calc(var(--sw-s-10) * var(--lines, 1)); }
    .us { flex: 1 1 0; min-inline-size: 0; min-block-size: 0; display: grid; grid-template-columns: repeat(var(--per, 1), minmax(0, 1fr)); grid-auto-rows: minmax(0, 1fr); gap: var(--sw-s-1); }
    button { font: inherit; border: 0; padding: 0; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; -webkit-user-select: none; user-select: none; min-block-size: 0; }
    .fno { flex: none; inline-size: var(--sw-s-8); border-radius: var(--sw-r-sm); background: transparent; color: var(--sw-text-2); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); font-variant-numeric: tabular-nums; overflow: hidden; }
    .fno[aria-pressed='true'] { color: var(--sw-accent-text); background: var(--sw-accent-soft); }
    .u {
      position: relative; min-inline-size: 0; min-block-size: 0; border-radius: var(--sw-r-sm); background: var(--sw-surface-3); color: var(--sw-text-2);
      font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold); font-variant-numeric: tabular-nums; display: grid; place-items: center; overflow: hidden;
      white-space: nowrap; text-overflow: clip;
      transition: background-color var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-press) var(--sw-ease-out);
    }
    .u span { overflow: hidden; text-overflow: ellipsis; max-inline-size: 100%; }
    .u:active, .fno:active { transform: scale(0.94); }
    .u:focus-visible, .fno:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    .u[data-s='app'] { background: color-mix(in srgb, var(--sw-accent) 24%, var(--sw-surface)); color: var(--sw-accent-text); }
    .u[data-s='wa'] { background: color-mix(in srgb, var(--sw-success) 28%, var(--sw-surface)); color: var(--sw-success-text); }
    .u[data-s='none'] { background: transparent; outline: var(--sw-focus-w) dashed var(--sw-text-3); color: var(--sw-text-3); } /* around the cell: inside it the dashes stood on the number */
    .u[data-s='empty'] { background: var(--sw-surface-3); color: var(--sw-text-3); }
    /* a vacant unit is a paler box, not a paler number (SMALL-FINDINGS-2810) */
    .u[data-kind='vacant'] { background: color-mix(in srgb, var(--sw-surface-3) 55%, var(--sw-surface)); }
    .u[aria-current='true'] { box-shadow: 0 0 0 var(--sw-focus-w) var(--sw-surface), 0 0 0 calc(var(--sw-focus-w) * 2) var(--sw-heading); z-index: 1; }
    .ground { flex: none; display: grid; place-items: center; block-size: var(--sw-s-4); margin-inline-start: calc(var(--sw-s-8) + var(--sw-s-1)); border-radius: 0 0 var(--sw-r-xs) var(--sw-r-xs); background: var(--sw-surface-3); color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
    .none { margin: auto; color: var(--sw-text-2); font-size: var(--sw-fs-sm); text-align: center; }
    @media (hover: hover) and (pointer: fine) {
      .u:hover { box-shadow: 0 0 0 var(--sw-focus-w) var(--sw-border-strong); }
      .fno:hover { background: var(--sw-hover-wash); }
    }
  `;

  connectedCallback() {
    super.connectedCallback();
    if (typeof ResizeObserver === 'function') {
      this.ro = new ResizeObserver(() => this.fit());
      this.ro.observe(this);
    }
    void document.fonts?.ready.then(() => { this.font = ''; this.fit(); });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.ro?.disconnect();
    this.ro = null;
  }

  /** What the floors have: the width of their cells and the font of the numbers. */
  private fit() {
    const cells = this.renderRoot.querySelector<HTMLElement>('.us');
    const cell = cells?.querySelector('.u');
    if (!cells || !cell || !cells.clientWidth) return;
    const size = `${this.clientWidth}x${this.clientHeight}`;
    if (size !== this.size) this.low = false;
    this.size = size;
    const cs = getComputedStyle(cell);
    const font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    this.gap = parseFloat(getComputedStyle(cells).columnGap) || 0;
    this.room = cells.getBoundingClientRect().width;
    if (font !== this.font) { this.font = font; this.requestUpdate(); }
  }

  protected willUpdate(changed: PropertyValues) {
    if (changed.has('structure')) this.low = false;
  }

  protected updated() {
    if (!this.room) return this.fit();
    if (!this.low && [...this.renderRoot.querySelectorAll<HTMLElement>('.fl[data-lines] .us')].some((e) => (e.firstElementChild as HTMLElement).offsetHeight < LOWEST_CELL)) this.low = true;
  }

  private fire(name: string, id: string) {
    this.dispatchEvent(new CustomEvent(name, { detail: { id }, bubbles: true, composed: true }));
  }

  private reachText(r: Reach): string {
    return r === 'app' ? tr('טלפון מצומד') : r === 'wa' ? tr('וואטסאפ בלבד') : r === 'none' ? tr('ללא ערוץ קשר') : tr('אין דיירים');
  }

  render() {
    const floors = floorsTopDown(this.structure);
    const units = floors.reduce((n, f) => n + f.units.length, 0);
    if (!floors.length) return html`<p class="none">${tr('לבניין הזה עוד אין קומות בעץ המבנה של האתר.')}</p>`;
    return html`<div class="b" role="group" aria-label=${tr('תמונת הבניין לפי ערוץ קשר')}>
      <div class="cap" title=${this.name}><b>${this.name}</b><small>${tr('{f} קומות · {u} יחידות', { f: floors.length, u: units })}</small></div>
      <div class="roof" aria-hidden="true"></div>
      <div class="fls">
        ${floors.map((f) => {
          const cells = floorCells(f.units.map((u) => u.label), this.room, this.gap, (t) => measure(t, this.font), this.low ? 1 : undefined);
          return html`<div class="fl" data-floor=${f.id} data-lines=${cells.lines > 1 ? cells.lines : nothing} style=${`--lines:${cells.lines};--per:${Math.max(1, Math.ceil(f.units.length / cells.lines))}`}>
          <button type="button" class="fno" aria-pressed=${f.id === this.floor ? 'true' : 'false'} aria-label=${tr('קומה {name}', { name: f.name })} title=${f.name}
            @click=${() => this.fire('floor-pick', f.id)}>${f.level}</button>
          <div class="us">${f.units.length
            ? f.units.map((u, i) => {
                const r = this.reach.get(u.id)?.reach ?? 'empty';
                return html`<button type="button" class="u" data-unit=${u.id} data-s=${r} data-kind=${u.kind} aria-current=${u.id === this.selected ? 'true' : 'false'}
                  aria-label=${tr('{unit}, {floor}, {reach}', { unit: unitName(u), floor: f.name, reach: this.reachText(r) })} title=${`${unitName(u)} · ${this.reachText(r)}`}
                  @click=${() => this.fire('unit-pick', u.id)}><span>${cells.fits ? cells.texts[i] : ''}</span></button>`;
              })
            : html`<span class="u" data-s="empty" aria-hidden="true"></span>`}</div>
        </div>`;
        })}
      </div>
      <div class="ground" aria-hidden="true">${tr('כניסה')}</div>
    </div>${nothing}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tenants-residents-picture': TenantsResidentsPicture;
  }
}

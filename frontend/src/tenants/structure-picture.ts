import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { FLOORS_PER_PAGE, floorsPage, pageOfFloor, type PicFloor, type PicUnit } from './structure-logic';
import { kindWord, sw, tw, type SiteKind } from '../i18n/tenants-structure';

/**
 * TENANTS-STRUCT-2690: the structure editor's building picture - the stored structure, or a dry run / an import as it will leave the
 * building. Floors from the roof down, one cell per unit; a cell's kind is told by its fill AND its label (title, aria-label), a planned
 * change by a mark (new: filled accent; renamed / changed: a dot; kept because it holds cards: a warning outline), never by colour alone.
 * Every floor fills the same width, so a floor with fewer units has wider cells; units wrap inside their floor (no sideways scrolling)
 * and a tall building pages its floors (no scrolling at all). Pressing a floor's name fires `floor-pick` ({ key }), a cell `unit-pick`
 * ({ key, floor }). `current` / `active`: the chosen floor and unit keys.
 */
@customElement('tenants-structure-picture')
export class TenantsStructurePicture extends LitElement {
  @property({ attribute: false }) rows: readonly PicFloor[] = [];
  @property() kind: SiteKind = 'residential';
  @property() current = '';
  @property() active = '';
  @property() label = '';
  @property({ type: Boolean }) interactive = true;
  @state() private page = 0;
  private followed = '';

  static styles = css`
    :host { display: block; min-inline-size: 0; }
    .b { display: grid; gap: var(--sw-s-1); min-inline-size: 0; }
    .roof { block-size: var(--sw-s-1h); margin-inline-start: var(--sw-s-10); border-radius: var(--sw-r-sm) var(--sw-r-sm) 0 0; background: var(--sw-border-strong); }
    .fl { display: grid; grid-template-columns: var(--sw-s-10) minmax(0, 1fr); align-items: start; gap: var(--sw-s-1); border-radius: var(--sw-r-md); }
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
    .u[aria-current='true'] { box-shadow: 0 0 0 var(--sw-focus-w) var(--sw-surface), 0 0 0 calc(var(--sw-focus-w) * 2) var(--sw-heading); z-index: 1; }
    .u:not([disabled]):active { transform: scale(var(--sw-press-scale, 0.96)); }
    .u:focus-visible, .fno:focus-visible, .pg button:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    .ground { block-size: var(--sw-s-4); margin-inline-start: var(--sw-s-10); border-radius: 0 0 var(--sw-r-sm) var(--sw-r-sm); background: var(--sw-surface-3); color: var(--sw-text-3);
      font-size: var(--sw-fs-2xs); display: grid; place-items: center; }
    .pg { display: flex; align-items: center; justify-content: space-between; gap: var(--sw-s-2); font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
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
      this.page = pageOfFloor(this.rows, this.current);
    }
  }

  private cell(f: PicFloor, u: PicUnit) {
    const what = kindWord(u.kind, this.kind);
    const unitWord = sw('unit', this.kind);
    const cards = u.cards ? ` · ${tw('cardsN', this.kind, { n: u.cards })}` : '';
    const mark = u.mark === 'new' ? ` · ${tw('lg.new', this.kind)}` : '';
    return html`<button type="button" class="u" data-unit=${u.key} data-label=${u.label} data-k=${u.kind} data-m=${u.mark || nothing} ?data-cards=${u.cards > 0}
      ?disabled=${!this.interactive} aria-current=${this.active === u.key ? 'true' : 'false'}
      title=${`${unitWord} ${u.label} · ${what}${cards}${mark}`} aria-label=${`${unitWord} ${u.label}, ${f.name}, ${what}${cards}${mark}`}
      @click=${() => this.dispatchEvent(new CustomEvent('unit-pick', { detail: { key: u.key, floor: f.key }, bubbles: true, composed: true }))}>${u.label}</button>`;
  }

  render() {
    const { rows, page, pages } = floorsPage(this.rows, this.page);
    const total = this.rows.length;
    const from = page * FLOORS_PER_PAGE + 1;
    const units = tw('noUnits', this.kind);
    const kinds = new Set(this.rows.flatMap((f) => f.units.map((u) => u.kind)));
    const marks = new Set(this.rows.flatMap((f) => f.units.map((u) => u.mark)));
    return html`<div class="b" role="group" aria-label=${this.label} data-structure-picture>
      ${pages > 1 ? html`<div class="pg" data-floors-pager>
        <button type="button" ?disabled=${page === 0} @click=${() => (this.page = page - 1)}>${tw('floorsUp', this.kind)}</button>
        <span role="status">${tw('floorsPage', this.kind, { from, to: Math.min(total, from + FLOORS_PER_PAGE - 1), n: total })}</span>
        <button type="button" ?disabled=${page >= pages - 1} @click=${() => (this.page = page + 1)}>${tw('floorsDown', this.kind)}</button>
      </div>` : nothing}
      ${page === 0 ? html`<div class="roof" aria-hidden="true"></div>` : nothing}
      ${rows.map((f) => html`<div class="fl" ?data-cur=${f.key === this.current} ?data-fresh=${f.fresh} data-floor=${f.key} data-level=${f.level}>
        <button type="button" class="fno" ?disabled=${!this.interactive} title=${f.fresh ? `${f.name} · ${tw('newFloor', this.kind)}` : f.name}
          aria-pressed=${f.key === this.current ? 'true' : 'false'} aria-label=${f.fresh ? `${f.name}, ${tw('newFloor', this.kind)}` : f.name}
          @click=${() => this.dispatchEvent(new CustomEvent('floor-pick', { detail: { key: f.key }, bubbles: true, composed: true }))}>${f.name}</button>
        <div class="units">${f.units.length ? f.units.map((u) => this.cell(f, u)) : html`<span class="none">${units}</span>`}</div>
      </div>`)}
      ${page >= pages - 1 ? html`<div class="ground" aria-hidden="true">${tw('lobby', this.kind)}</div>` : nothing}
      <div class="legend" aria-hidden="true">
        ${marks.has('new') ? html`<span><i data-k="new"></i>${tw('lg.new', this.kind)}</span>` : nothing}
        ${marks.has('blocked') ? html`<span><i data-k="blocked"></i>${tw('lg.cards', this.kind)}</span>` : nothing}
        ${(['shop', 'office', 'storage', 'parking', 'vacant'] as const).filter((k) => kinds.has(k)).map((k) => html`<span><i data-k=${k}></i>${tw(`lg.${k}`, this.kind)}</span>`)}
      </div>
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tenants-structure-picture': TenantsStructurePicture;
  }
}

import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { TenantFloor, TenantUnit } from '../api/tenants';
import { FLOORS_PER_PAGE, floorsPage } from './logic';
import { tenantsWord, type TenantsKind } from '../i18n/tenants';
import { ts } from '../i18n/tenants-screens';

/**
 * TENANTS-CORE-2690: the building picture - the module's signature (CR-TENANTS-2690 section 12), shared by the residents' tab and the
 * structure screen. Floors from the building tree, stacked from the roof down; one cell per unit with its label. A cell's state is told
 * by fill AND a mark, never by colour alone: units with cards are filled, units without cards are outlined, a vacant unit is dashed.
 * Pressing a cell fires `unit-pick` ({ id }). Units wrap inside their floor (no sideways scrolling); a tall building pages its floors.
 * Read-only: editing the structure is row STRUCT's screen.
 */
@customElement('tenants-building')
export class TenantsBuilding extends LitElement {
  @property({ attribute: false }) floors: readonly TenantFloor[] = [];
  @property() name = '';
  @property() kind: TenantsKind = 'residential';
  @property() active = '';
  @state() private page = 0;

  static styles = css`
    :host { display: block; min-inline-size: 0; }
    .b { display: grid; gap: var(--sw-s-1); min-inline-size: 0; }
    .roof { block-size: var(--sw-s-1h); margin-inline-start: var(--sw-s-10); border-radius: var(--sw-r-sm) var(--sw-r-sm) 0 0; background: var(--sw-border-strong); }
    .fl { display: grid; grid-template-columns: var(--sw-s-10) minmax(0, 1fr); align-items: start; gap: var(--sw-s-1); }
    .fno {
      min-block-size: var(--sw-ctl-h-sm); display: grid; place-items: center; color: var(--sw-text-2); font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold); text-align: center; line-height: var(--sw-lh-tight); overflow-wrap: anywhere;
    }
    .units { display: flex; flex-wrap: wrap; gap: var(--sw-s-1); min-inline-size: 0; }
    .none { min-block-size: var(--sw-ctl-h-sm); display: flex; align-items: center; color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
    button.u {
      font: inherit; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent;
      flex: 1 1 var(--sw-s-10); max-inline-size: calc(var(--sw-s-10) * 3); min-block-size: var(--sw-ctl-h-sm); padding: 0 var(--sw-s-1);
      border-radius: var(--sw-r-sm); border: thin solid var(--sw-border-strong); background: var(--sw-surface); color: var(--sw-text-2);
      font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold); font-variant-numeric: tabular-nums; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      transition: background-color var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-press) var(--sw-ease-out);
    }
    button.u[data-state='occupied'] { background: var(--sw-accent-soft); color: var(--sw-accent-text); border-color: transparent; }
    button.u[data-state='vacant'] { background: transparent; border-style: dashed; color: var(--sw-text-3); }
    button.u[aria-pressed='true'] { background: var(--sw-accent); color: var(--sw-text-inverse); border-color: transparent; }
    button.u:active { transform: scale(var(--sw-press-scale)); }
    button.u:focus-visible, .pg button:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    .ground { block-size: var(--sw-s-4); margin-inline-start: var(--sw-s-10); border-radius: 0 0 var(--sw-r-sm) var(--sw-r-sm); background: var(--sw-surface-3); color: var(--sw-text-3);
      font-size: var(--sw-fs-2xs); display: grid; place-items: center; }
    .pg { display: flex; align-items: center; justify-content: space-between; gap: var(--sw-s-2); font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
    .pg button { font: inherit; display: inline-flex; align-items: center; gap: var(--sw-s-1); min-block-size: var(--sw-ctl-h-sm); padding: 0 var(--sw-s-2); border-radius: var(--sw-r-pill);
      border: thin solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text); cursor: pointer; }
    .pg button[disabled] { opacity: var(--sw-disabled-opacity); cursor: default; }
    .legend { display: flex; flex-wrap: wrap; gap: var(--sw-s-1) var(--sw-s-3); font-size: var(--sw-fs-xs); color: var(--sw-text-2); }
    .legend i { display: inline-block; inline-size: var(--sw-s-3); block-size: var(--sw-s-3); border-radius: var(--sw-r-xs); border: thin solid var(--sw-border-strong); margin-inline-end: var(--sw-s-1); vertical-align: middle; }
    .legend i[data-state='occupied'] { background: var(--sw-accent-soft); border-color: transparent; }
    .legend i[data-state='vacant'] { border-style: dashed; }
    @media (hover: hover) and (pointer: fine) { button.u:hover { box-shadow: 0 0 0 var(--sw-focus-w) var(--sw-border-strong); } }
    @media (pointer: coarse) { button.u, .pg button { min-block-size: var(--sw-touch); } }
  `;

  protected willUpdate(changed: Map<string, unknown>) {
    if (changed.has('floors') && changed.get('floors') !== undefined) this.page = 0;
  }

  private pick(u: TenantUnit) {
    this.dispatchEvent(new CustomEvent('unit-pick', { detail: { id: u.id }, bubbles: true, composed: true }));
  }

  render() {
    const { rows, page, pages } = floorsPage(this.floors, this.page);
    const unitWord = tenantsWord('unit', this.kind);
    const total = this.floors.length;
    const from = page * FLOORS_PER_PAGE + 1;
    return html`<div class="b" role="group" aria-label=${this.name} data-building-picture>
      ${pages > 1 ? html`<div class="pg" data-floors-pager>
        <button type="button" ?disabled=${page === 0} @click=${() => (this.page = page - 1)} aria-label=${ts('floorsUp')}>${ts('floorsUp')}</button>
        <span role="status">${ts('floorsPage', { from, to: Math.min(total, from + FLOORS_PER_PAGE - 1), n: total })}</span>
        <button type="button" ?disabled=${page >= pages - 1} @click=${() => (this.page = page + 1)} aria-label=${ts('floorsDown')}>${ts('floorsDown')}</button>
      </div>` : nothing}
      ${page === 0 ? html`<div class="roof" aria-hidden="true"></div>` : nothing}
      ${rows.map((f) => html`<div class="fl" data-floor=${f.id}>
        <div class="fno" title=${f.name}>${f.name}</div>
        <div class="units">${f.units.length ? f.units.map((u) => html`<button type="button" class="u" data-unit=${u.id} data-state=${u.state}
            aria-pressed=${this.active === u.id ? 'true' : 'false'} title=${`${unitWord} ${u.label} · ${ts(`st.${u.state}`)}`}
            aria-label=${`${unitWord} ${u.label}, ${f.name}, ${ts(`st.${u.state}`)}`} @click=${() => this.pick(u)}>${u.label}</button>`)
          : html`<span class="none">—</span>`}</div>
      </div>`)}
      ${page >= pages - 1 ? html`<div class="ground" aria-hidden="true">${ts('lobby')}</div>` : nothing}
      <div class="legend" aria-hidden="true">${(['occupied', 'empty', 'vacant'] as const).map((s) => html`<span><i data-state=${s}></i>${ts(`st.${s}`)}</span>`)}</div>
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tenants-building': TenantsBuilding;
  }
}

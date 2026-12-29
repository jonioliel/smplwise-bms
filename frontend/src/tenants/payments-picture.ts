import { LitElement, html, css, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import type { TenantChargeFloor } from '../api/generated/wire-tenants-payments';
import { FloorFit, floorStyle, floorsCss } from './floor-fit';
import type { CellState } from './payments-logic';
import { stateText } from './payments-words';
import { tr } from '../i18n/msg/tenants-payments';
import { unitName } from '../i18n/unit-name';

/**
 * TENANTS-PAY-2690 `<tenants-payments-picture>`: the building picture read by payment state - floors from the roof down (the server's
 * order), one cell per unit, filled by the state of its row in the chosen period: paid, reported ("I paid", waiting for the
 * treasurer), unpaid, late (unpaid after the due date) and exempt; a unit outside the demand's audience is drawn faint and cannot be
 * picked. A state is never told by colour alone: every cell's name says it, late carries a corner mark and exempt a dashed frame.
 * Pressing a cell fires `unit-pick` {id: unit id} (bubbling, composed). Every floor fills the same width and the floors share the
 * panel's height, so the picture never scrolls - the same reading as the residents picture (TENANTS-RESIDENTS-2690),
 * and its floors are fitted by the same rule (floor-fit.ts), so no number is cut.
 */
@customElement('tenants-payments-picture')
export class TenantsPaymentsPicture extends LitElement {
  @property({ attribute: false }) floors: readonly TenantChargeFloor[] = [];
  @property() name = '';
  @property() selected = '';
  @property() caption = '';

  private fit = new FloorFit(this);

  static styles = [floorsCss, css`
    :host { display: flex; flex-direction: column; min-block-size: 0; min-inline-size: 0; flex: 1; }
    .b { display: flex; flex-direction: column; gap: var(--sw-s-1); flex: 1; min-block-size: 0; }
    .cap { display: flex; align-items: baseline; gap: var(--sw-s-1h); font-size: var(--sw-fs-sm); color: var(--sw-text-2); flex: none; min-inline-size: 0; }
    .cap b { color: var(--sw-heading); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-inline-size: 0; }
    .cap small { white-space: nowrap; }
    .roof { block-size: var(--sw-s-1h); margin-inline-start: calc(var(--sw-s-8) + var(--sw-s-1)); border-radius: var(--sw-r-xs) var(--sw-r-xs) 0 0; background: var(--sw-border-strong); flex: none; }
    .fls { display: flex; flex-direction: column; gap: var(--sw-s-1); flex: 1; min-block-size: 0; justify-content: flex-end; }
    .fno { flex: none; inline-size: var(--sw-s-8); display: grid; place-items: center; color: var(--sw-text-2); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); font-variant-numeric: tabular-nums; overflow: hidden; }
    button { font: inherit; border: 0; padding: 0; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; -webkit-user-select: none; user-select: none; min-block-size: 0; }
    .u {
      position: relative; border-radius: var(--sw-r-sm); background: var(--sw-surface-3); color: var(--sw-text-2);
      font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold); font-variant-numeric: tabular-nums; display: grid; place-items: center; overflow: hidden; white-space: nowrap;
      transition: background-color var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-press) var(--sw-ease-out);
    }
    .u:active { transform: scale(0.94); }
    .u:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    .u[data-s='paid'] { background: color-mix(in srgb, var(--sw-success) 30%, var(--sw-surface)); color: var(--sw-success-text); }
    .u[data-s='reported'] { background: color-mix(in srgb, var(--sw-accent) 26%, var(--sw-surface)); color: var(--sw-accent-text); }
    .u[data-s='unpaid'] { background: var(--sw-surface-3); color: var(--sw-text); }
    .u[data-s='late'] { background: color-mix(in srgb, var(--sw-danger) 22%, var(--sw-surface)); color: var(--sw-danger-text); }
    .u[data-s='late']::after { content: ''; position: absolute; inset-block-start: 0; inset-inline-end: 0; block-size: min(var(--sw-s-2), calc(50% - var(--sw-s-1))); aspect-ratio: 1; background: var(--sw-danger); clip-path: polygon(0 0, 100% 0, 100% 100%); } /* over the number, never on it */
    .u[data-s='exempt'] { background: transparent; outline: var(--sw-focus-w) dashed var(--sw-text-3); color: var(--sw-text-3); }
    .u[data-s='none'] { background: var(--sw-surface-2); color: var(--sw-text-3); opacity: 0.5; cursor: default; }
    .u[aria-current='true'] { box-shadow: 0 0 0 var(--sw-focus-w) var(--sw-surface), 0 0 0 calc(var(--sw-focus-w) * 2) var(--sw-heading); z-index: 1; }
    .ground { flex: none; display: grid; place-items: center; block-size: var(--sw-s-4); margin-inline-start: calc(var(--sw-s-8) + var(--sw-s-1)); border-radius: 0 0 var(--sw-r-xs) var(--sw-r-xs); background: var(--sw-surface-3); color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
    .none { margin: auto; color: var(--sw-text-2); font-size: var(--sw-fs-sm); text-align: center; }
    @media (hover: hover) and (pointer: fine) {
      .u:not([data-s='none']):hover { box-shadow: 0 0 0 var(--sw-focus-w) var(--sw-border-strong); }
    }
  `];

  private pick(id: string) {
    this.dispatchEvent(new CustomEvent('unit-pick', { detail: { id }, bubbles: true, composed: true }));
  }

  render() {
    const floors = this.floors ?? [];
    if (!floors.length) return html`<p class="none">${tr('לבניין הזה עוד אין קומות בעץ המבנה של האתר.')}</p>`;
    const units = floors.reduce((n, f) => n + f.units.length, 0);
    return html`<div class="b" role="group" aria-label=${tr('תמונת הבניין לפי מצב התשלום')}>
      <div class="cap" title=${this.name}><b>${this.name}</b><small>${this.caption || tr('{f} קומות · {u} יחידות', { f: floors.length, u: units })}</small></div>
      <div class="roof" aria-hidden="true"></div>
      <div class="fls">
        ${this.fit.plan(this.floors, floors).map((cells, n) => {
          const f = floors[n]!;
          return html`<div class="fl" data-floor=${f.id} data-lines=${cells.lines > 1 ? cells.lines : nothing} style=${floorStyle(cells)}>
          <span class="fno" title=${f.name}>${f.level}</span>
          <div class="us">${f.units.length
            ? f.units.map((u, i) => {
              const s = u.state as CellState;
              const label = tr('{label}: {state}', { label: unitName(u), state: stateText(s) });
              return html`<button type="button" class="u" data-unit=${u.id} data-s=${s} aria-current=${u.id === this.selected ? 'true' : 'false'} aria-label=${label} title=${label}
                ?disabled=${s === 'none'} @click=${() => s !== 'none' && this.pick(u.id)}><span>${cells.fits ? cells.texts[i] : ''}</span></button>`;
            })
            : html`<span class="u" data-s="none" aria-hidden="true"></span>`}</div>
        </div>`;
        })}
      </div>
      <div class="ground" aria-hidden="true">${tr('קרקע')}</div>
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tenants-payments-picture': TenantsPaymentsPicture;
  }
}

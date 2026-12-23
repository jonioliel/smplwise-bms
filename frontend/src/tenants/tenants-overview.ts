import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-state-panel';
import '../components/sw-segmented';
import '../components/sw-field';
import './tenants-building';
import type { SegmentedChange } from '../components/sw-segmented';
import { describeError } from '../api/client';
import { tenantsStructure, tenantsSummary, tenantsUnitCards, type TenantCard, type TenantUnit, type TenantsStructure, type TenantsSummary } from '../api/tenants';
import { tenantsKindOf } from '../i18n/tenants';
import { ts, tsAny } from '../i18n/tenants-screens';
import { unitName, unitsWord } from '../i18n/unit-name';

/** Up to this many buildings the chooser is a segmented control; more go in a list field (no row of chips that overflows). */
const SEGMENTED_MAX = 4;

/**
 * TENANTS-CORE-2690: the residents' tab until row RESIDENTS brings its screen (it replaces this tab's line in tenants/shell.ts) - the
 * buildings this user may read, the chosen building's picture and the chosen unit's cards, read-only and with masked numbers (the
 * server decides what each card shows: the committee settings included). A building without units says so (the structure is defined
 * by row STRUCT's screen). Two columns on a wide screen, one on a phone; nothing scrolls inside it (the picture pages its floors).
 */
@customElement('tenants-overview')
export class TenantsOverview extends LitElement {
  @state() private summary: TenantsSummary | null = null;
  @state() private building = '';
  @state() private structure: TenantsStructure | null = null;
  @state() private unit: TenantUnit | null = null;
  @state() private cards: TenantCard[] | null = null;
  @state() private error = '';
  private seq = 0;

  static styles = css`
    :host { display: block; min-inline-size: 0; }
    .top { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2) var(--sw-s-3); margin-block-end: var(--sw-s-3); }
    .counts { color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .cols { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: var(--sw-gap-lg); align-items: start; }
    .panel { background: var(--sw-surface-solid, var(--sw-surface)); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg); padding: var(--sw-s-3) var(--sw-s-4); min-inline-size: 0; }
    h2 { margin: 0 0 var(--sw-s-2); font-size: var(--sw-fs-lg); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--sw-s-2); }
    li { display: grid; gap: var(--sw-s-1); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
    li b { color: var(--sw-heading); font-weight: var(--sw-fw-semibold); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .meta { display: flex; flex-wrap: wrap; gap: var(--sw-s-1) var(--sw-s-3); color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .phone { font-variant-numeric: tabular-nums; unicode-bidi: plaintext; }
    .hint { color: var(--sw-text-3); font-size: var(--sw-fs-sm); margin: 0; }
    @media (max-width: 63.9375em) { .cols { grid-template-columns: minmax(0, 1fr); } }
  `;

  connectedCallback() {
    super.connectedCallback();
    void this.load();
  }

  private async load() {
    this.error = '';
    try {
      this.summary = await tenantsSummary();
      const first = this.summary.buildings[0]?.id ?? '';
      if (!this.summary.buildings.some((b) => b.id === this.building)) this.building = first;
      if (this.building) await this.openBuilding(this.building);
    } catch (err) {
      this.error = describeError(err) || ts('loadError');
    }
  }

  private async openBuilding(id: string) {
    const mine = ++this.seq;
    this.building = id;
    this.structure = null;
    this.unit = null;
    this.cards = null;
    try {
      const s = await tenantsStructure(id);
      if (mine === this.seq) this.structure = s;
    } catch (err) {
      if (mine === this.seq) this.error = describeError(err) || ts('loadError');
    }
  }

  private async openUnit(id: string) {
    const mine = ++this.seq;
    this.cards = null;
    try {
      const r = await tenantsUnitCards(id);
      if (mine !== this.seq) return;
      this.unit = r.unit;
      this.cards = r.cards;
    } catch (err) {
      if (mine === this.seq) this.error = describeError(err) || ts('loadError');
    }
  }

  private chooser() {
    const list = this.summary?.buildings ?? [];
    if (list.length < 2) return nothing;
    if (list.length <= SEGMENTED_MAX) {
      return html`<sw-segmented size="sm" label=${ts('building')} value=${this.building} data-building-chooser
        .options=${list.map((b) => ({ value: b.id, label: b.name, attrs: { 'data-building': b.id } }))}
        @change=${(e: CustomEvent<SegmentedChange>) => void this.openBuilding(String(e.detail.value))}></sw-segmented>`;
    }
    return html`<sw-field label=${ts('building')}><select data-building-chooser .value=${this.building} @change=${(e: Event) => void this.openBuilding((e.target as HTMLSelectElement).value)}>
      ${list.map((b) => html`<option value=${b.id} ?selected=${b.id === this.building}>${b.name}</option>`)}</select></sw-field>`;
  }

  private cardRow(c: TenantCard) {
    const app = c.app.state === 'paired' ? ts('app.paired', { n: c.app.devices }) : ts(`app.${c.app.state}`);
    return html`<li data-card=${c.id}><b title=${c.name}>${c.name}</b><div class="meta">
      <span>${tsAny(`role.${c.role}`)}</span>
      <span class="phone">${c.phone_masked ?? ts('phoneHidden')}</span>
      <span>${app}</span>${c.wa_consent ? html`<span>${ts(`wa.${c.wa_consent}`)}</span>` : nothing}</div></li>`;
  }

  render() {
    if (this.error && !this.summary) return html`<sw-state-panel state="error" heading=${ts('loadError')} hint=${this.error} actionLabel=${ts('retry')} @action=${() => void this.load()}></sw-state-panel>`;
    if (!this.summary) return html`<sw-state-panel state="loading"></sw-state-panel>`;
    if (!this.summary.buildings.length) return html`<sw-state-panel icon="building" state="empty" heading=${ts('noBuildings')} hint=${ts('noBuildingsHint')} data-tenants-state="no-buildings"></sw-state-panel>`;
    const b = this.summary.buildings.find((x) => x.id === this.building) ?? this.summary.buildings[0];
    const kind = tenantsKindOf(b.kind);
    const units = unitsWord(this.structure?.floors.flatMap((f) => f.units) ?? [], kind);
    const top = html`<div class="top">${this.chooser()}<span class="counts" data-building-counts>${ts('counts', { floors: b.floors, n: b.units, units, cards: b.cards })}</span></div>`;
    if (this.error) return html`${top}<sw-state-panel state="error" heading=${ts('loadError')} hint=${this.error} actionLabel=${ts('retry')} @action=${() => void this.load()}></sw-state-panel>`;
    if (!this.structure) return html`${top}<sw-state-panel state="loading"></sw-state-panel>`;
    if (!b.units) return html`${top}<sw-state-panel icon="building" state="empty" heading=${ts('noUnits', { units })} hint=${ts('noUnitsHint')} data-tenants-state="no-units"></sw-state-panel>`;
    return html`${top}<div class="cols">
      <section class="panel"><tenants-building .floors=${this.structure.floors} name=${b.name} kind=${kind} active=${this.unit?.id ?? ''}
        @unit-pick=${(e: CustomEvent<{ id: string }>) => void this.openUnit(e.detail.id)}></tenants-building></section>
      <section class="panel" data-unit-cards>
        ${this.unit ? html`<h2>${unitName(this.unit)}</h2>` : nothing}
        ${!this.unit ? html`<p class="hint">${ts('pickUnit')}</p>`
          : !this.cards ? html`<sw-state-panel state="loading" compact></sw-state-panel>`
            : this.cards.length ? html`<ul>${this.cards.map((c) => this.cardRow(c))}</ul>` : html`<p class="hint" data-tenants-state="no-cards">${ts('noCards')}</p>`}
      </section>
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tenants-overview': TenantsOverview;
  }
}

import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import '../components/sw-segmented';
import '../components/sw-field';
import '../components/sw-button';
import '../components/sw-pager';
import type { SegmentedChange } from '../components/sw-segmented';
import { ApiError, describeError } from '../api/client';
import { structureEditor, type TenantsStructureEditor } from '../api/tenants-structure';
import { setTypeDefaults, typeUnits, type TenantUnitTypes } from '../api/tenants-unit-types';
import { FitRows } from './fit-rows';
import { typeWord } from './unit-types-logic';
import { TENANTS_SETTINGS_HREF, TYPES_SETTINGS_HREF } from './shell';
import { tw, unitsW, type SiteKind, type TsKey } from '../i18n/tenants-structure';
import { inLang, unitName } from '../i18n/unit-name';
import { canOpen } from '../shell/can-open';
import { PHONE_MQ } from '../design/mobile-polish-css';

/** The most rows of each list; fewer where the window is lower (FitRows). */
const ROWS = 8;
const ROWS_MIN = 2;
/** Units a row: two on a phone, three on a computer (the change's panel is the wider of the two). */
const COLS = 3;
const COLS_PHONE = 2;
type Step = 'defaults' | 'many';
type State = 'same' | 'vacant' | 'used';

/**
 * UNIT-TYPES-2780 (docs/changes/UNIT-TYPES-2780.md): the "סוגים" mode of the structure editor. Two panels: the type a new unit gets - for
 * the building, and for any floor that differs - and the change of many units at once: units are chosen floor by floor (or a whole floor,
 * or the whole building; the choice stays while the floors turn) and get a type, become vacant, or both, in one write. Side by side on a
 * wide screen, one at a time below it; lists page and never scroll. Fires `structure` ({ structure }) after every write.
 */
@customElement('tenants-structure-types')
export class TenantsStructureTypes extends LitElement {
  @property({ attribute: false }) view: TenantsStructureEditor | null = null;
  @property({ attribute: false }) types: TenantUnitTypes | null = null;
  @property() kind: SiteKind = 'residential';
  @state() private step: Step = 'many';
  @state() private floorsAt = 0;
  @state() private at = 0;
  /** The floor whose units are listed; '' = the whole building. */
  @state() private floor = '';
  @state() private chosen: ReadonlySet<string> = new Set();
  @state() private to = '';
  @state() private becomes: State = 'same';
  @state() private busy = false;
  @state() private note: { text: string; bad: boolean; at: Step } | null = null;
  @state() private phone = matchMedia(PHONE_MQ).matches;
  private phoneMq: MediaQueryList | null = null;
  private onPhone = (e: MediaQueryListEvent) => { this.phone = e.matches; };
  private fit = new FitRows(this, {
    cap: () => ROWS, min: ROWS_MIN, key: () => `${this.step}|${this.view?.building_id}|${this.phone}|${!!this.note}`,
    row: () => {
      const el = this.renderRoot.querySelector<HTMLElement>('.panel[data-on] [data-fit-row]');
      const gap = el?.parentElement ? parseFloat(getComputedStyle(el.parentElement).rowGap) || 0 : 0;
      return el ? el.getBoundingClientRect().height + gap : 0;
    },
  });

  static styles = css`
    :host { display: block; min-inline-size: 0; }
    .cols { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.6fr); gap: var(--sw-gap-lg); align-items: stretch; }
    .panel { display: flex; flex-direction: column; gap: var(--sw-s-2); background: var(--sw-surface-solid, var(--sw-surface)); border: thin solid var(--sw-border);
      border-radius: var(--sw-r-lg); padding: var(--sw-s-3); min-inline-size: 0; }
    h3 { display: flex; align-items: baseline; gap: var(--sw-s-2); margin: 0; font-size: var(--sw-fs-md); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
    h3 small { color: var(--sw-text-2); font-weight: var(--sw-fw-regular); font-size: var(--sw-fs-xs); font-variant-numeric: tabular-nums; }
    .hint { margin: 0; font-size: var(--sw-fs-xs); color: var(--sw-text-2); line-height: var(--sw-lh-tight); }
    .list { display: grid; gap: var(--sw-s-1); }
    .line { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr); align-items: center; gap: var(--sw-s-2); min-block-size: var(--sw-ctl-h-md); }
    .line > span { font-size: var(--sw-fs-sm); color: var(--sw-text-2); font-weight: var(--sw-fw-semibold); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .line sw-field::part(label) { display: none; }
    .line[data-type-building] { border-block-end: thin solid var(--sw-border); padding-block-end: var(--sw-s-2); }
    .grow, .sp { flex: 1; }
    .bar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2); }
    .bar sw-field { flex: 1 1 calc(var(--sw-s-10) * 3); min-inline-size: 0; }
    .units { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--sw-s-1); }
    .unit { font: inherit; display: flex; align-items: center; gap: var(--sw-s-1); min-block-size: var(--sw-ctl-h-md); padding: 0 var(--sw-s-2); border-radius: var(--sw-r-md);
      border: thin solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text); cursor: pointer; min-inline-size: 0; text-align: start; font-size: var(--sw-fs-sm); }
    .unit b { flex: 1; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    .unit small { flex: none; color: var(--sw-text-2); font-size: var(--sw-fs-xs); }
    .unit[aria-pressed='true'] { background: var(--sw-accent-soft); border-color: var(--sw-accent); }
    .unit[aria-pressed='true'] b, .unit[aria-pressed='true'] small { color: var(--sw-accent-text); }
    .unit:focus-visible, a:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    .to { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--sw-s-2) var(--sw-s-3); align-items: end; padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); }
    .stack { display: grid; gap: var(--sw-s-1); font-size: var(--sw-fs-xs); color: var(--sw-text-2); }
    .note { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text); }
    .note[data-bad] { color: var(--sw-danger-text); }
    .pg { display: flex; align-items: center; justify-content: space-between; gap: var(--sw-s-2); min-block-size: var(--sw-ctl-h-md); }
    a { font-size: var(--sw-fs-sm); color: var(--sw-accent-text); }
    .steps { display: none; margin-block-end: var(--sw-s-2); }
    @media (max-width: 63.9375em) {
      .steps { display: block; }
      .cols { grid-template-columns: minmax(0, 1fr); }
      .panel:not([data-on]) { display: none; }
    }
    @media (max-width: 47.9375em) {
      .units { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .to { grid-template-columns: minmax(0, 1fr); }
      .bar sw-field::part(label) { display: none; } /* the list names itself ("the whole building", a floor) and keeps the label for a reader */
    }
    @media (pointer: coarse) { .unit, .line { min-block-size: var(--sw-touch); } }
  `;

  connectedCallback() {
    super.connectedCallback();
    this.phoneMq = matchMedia(PHONE_MQ);
    this.phone = this.phoneMq.matches;
    this.phoneMq.addEventListener('change', this.onPhone);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.phoneMq?.removeEventListener('change', this.onPhone);
    this.phoneMq = null;
  }

  protected willUpdate(changed: Map<PropertyKey, unknown>) {
    if (!changed.has('view') || !this.view) return;
    // units that are gone leave the choice; another building starts anew
    const live = new Set(this.view.floors.flatMap((f) => f.units.map((u) => u.id)));
    this.chosen = new Set([...this.chosen].filter((id) => live.has(id)));
    if (!this.view.floors.some((f) => f.id === this.floor)) this.floor = '';
  }

  private t(key: TsKey, vars?: Record<string, string | number>) {
    return tw(key, this.kind, { units: unitsW(this.view?.floors.flatMap((f) => f.units) ?? [], this.kind), ...vars });
  }

  private emit(structure: TenantsStructureEditor) {
    this.dispatchEvent(new CustomEvent('structure', { detail: { structure }, bubbles: true, composed: true }));
  }

  /** A write; a structure that moved meanwhile is read again and shown, and the user is told. */
  private async write(at: Step, fn: () => Promise<{ structure: TenantsStructureEditor; text: string }>) {
    if (this.busy || !this.view) return;
    this.busy = true;
    try {
      const { structure, text } = await fn();
      this.note = { text, bad: false, at };
      this.emit(structure);
    } catch (err) {
      const moved = err instanceof ApiError && err.code === 'tenants_structure_moved';
      this.note = { text: moved ? this.t('moved') : describeError(err), bad: !moved, at };
      const now = moved ? await structureEditor(this.view.building_id).catch(() => null) : null;
      if (now) this.emit(now);
    } finally {
      this.busy = false;
    }
  }

  private setDefault(floor: string | null, value: string) {
    const id = this.view!.building_id;
    return this.write('defaults', async () => ({
      structure: await setTypeDefaults(id, floor ? { floors: { [floor]: value || null } } : { building: value || null }), text: this.t('ty.saved'),
    }));
  }

  private apply() {
    const change = { ...(this.to ? { type: this.to } : {}), ...(this.becomes === 'same' ? {} : { vacant: this.becomes === 'vacant' }) };
    return this.write('many', async () => {
      const r = await typeUnits([...this.chosen], change, this.view!.revision);
      this.chosen = new Set();
      this.to = '';
      this.becomes = 'same';
      return { structure: r.structure, text: r.changed ? this.t('ty.done', { n: r.changed }) : this.t('ty.doneNone') };
    });
  }

  /** What the last write of this panel came to. */
  private said(at: Step) {
    const n = this.note;
    return n?.at === at ? html`<p class="note" role=${n.bad ? 'alert' : 'status'} ?data-bad=${n.bad} data-type-note>${n.text}</p>` : nothing;
  }

  private options(none: string, now: string) {
    return html`<option value="" ?selected=${!now}>${none}</option>${(this.types?.types ?? []).map((x) => html`<option value=${x.key} ?selected=${x.key === now}>${inLang(x.one)}</option>`)}`;
  }

  private defaultsPanel() {
    const v = this.view!;
    const types = this.types?.types ?? [];
    const per = this.fit.rows;
    // the roof first, as in the picture
    const floors = [...v.floors].sort((a, b) => b.level - a.level);
    const pages = Math.max(1, Math.ceil(floors.length / per));
    const page = Math.min(this.floorsAt, pages - 1);
    const pick = (id: string | null, name: string, none: string, now: string) => html`<sw-field label=${name}><select aria-label=${name} data-type-of=${id ?? 'building'} ?disabled=${this.busy} .value=${live(now)}
        @change=${(e: Event) => void this.setDefault(id, (e.target as HTMLSelectElement).value)}>${this.options(none, now)}</select></sw-field>`;
    return html`<section class="panel" ?data-on=${this.step === 'defaults'} data-type-defaults>
      <h3>${this.t('ty.defaults')}</h3>
      <div class="line" data-type-building><span>${this.t('ty.building')}</span>${pick(null, this.t('ty.building'), this.t('ty.building.auto', { type: typeWord(types, v.fallback_type) }), v.default_type ?? '')}</div>
      <div class="list">${floors.slice(page * per, page * per + per).map((f) => html`<div class="line" data-fit-row data-type-floor=${f.level}><span title=${f.name}>${f.name}</span>${
        pick(f.id, f.name, this.t('ty.floor.auto'), f.default_type ?? '')}</div>`)}</div>
      ${pages > 1 ? html`<div class="pg"><sw-pager .page=${page + 1} .pages=${pages} data-floors-pager @page-change=${(e: CustomEvent<{ page: number }>) => (this.floorsAt = e.detail.page - 1)}></sw-pager></div>` : nothing}
      <div class="grow"></div>
      ${this.said('defaults')}<p class="hint">${this.t('ty.defaultsHint')}</p>
      ${this.types?.can_manage && canOpen(TENANTS_SETTINGS_HREF) ? html`<a href=${TYPES_SETTINGS_HREF} data-types-manage>${this.t('ty.manage')}</a>` : nothing}
    </section>`;
  }

  private manyPanel() {
    const v = this.view!;
    const floors = [...v.floors].sort((a, b) => b.level - a.level).filter((f) => f.units.length);
    const listed = floors.filter((f) => !this.floor || f.id === this.floor).flatMap((f) => f.units);
    const per = this.fit.rows * (this.phone ? COLS_PHONE : COLS);
    const pages = Math.max(1, Math.ceil(listed.length / per));
    const page = Math.min(this.at, pages - 1);
    const n = this.chosen.size;
    const all = listed.length > 0 && listed.every((u) => this.chosen.has(u.id));
    const toggle = (id: string) => { const s = new Set(this.chosen); if (!s.delete(id)) s.add(id); this.chosen = s; this.note = null; };
    return html`<section class="panel" ?data-on=${this.step === 'many'} data-type-many>
      <h3>${this.t('ty.many')}${n ? html`<small role="status" data-type-chosen>${this.t('ty.chosen', { n })}</small>` : nothing}</h3>
      <div class="bar">
        <sw-field inline label=${this.t('ty.floor')}><select data-type-floor-pick .value=${live(this.floor)} @change=${(e: Event) => { this.floor = (e.target as HTMLSelectElement).value; this.at = 0; }}>
          <option value="" ?selected=${!this.floor}>${this.t('ty.allBuilding')}</option>
          ${floors.map((f) => html`<option value=${f.id} ?selected=${f.id === this.floor}>${f.name}</option>`)}</select></sw-field>
        <sw-button size="sm" ?disabled=${this.busy || !listed.length || all} data-type-all @click=${() => { this.chosen = new Set([...this.chosen, ...listed.map((u) => u.id)]); this.note = null; }}>${this.t(this.floor ? 'ty.allFloor' : 'ty.allBuilding')}</sw-button>
        <sw-button size="sm" variant="ghost" ?disabled=${this.busy || !n} data-type-clear @click=${() => (this.chosen = new Set())}>${this.t('ty.clear')}</sw-button></div>
      ${listed.length ? html`<div class="units" role="group" aria-label=${this.t('ty.many')} data-type-units>${listed.slice(page * per, page * per + per).map((u) => html`<button type="button" class="unit" data-fit-row
          data-unit=${u.label} aria-pressed=${this.chosen.has(u.id) ? 'true' : 'false'} ?disabled=${this.busy} @click=${() => toggle(u.id)}><b title=${unitName(u)}>${unitName(u)}</b>${
          u.kind === 'vacant' ? html`<small>${this.t('k.vacant')}</small>` : nothing}</button>`)}</div>` : html`<p class="hint">${this.t('ty.none')}</p>`}
      ${pages > 1 ? html`<div class="pg"><sw-pager .page=${page + 1} .pages=${pages} data-units-pager @page-change=${(e: CustomEvent<{ page: number }>) => (this.at = e.detail.page - 1)}></sw-pager></div>` : nothing}
      <div class="grow"></div>
      ${this.said('many')}
      <div class="to">
        <sw-field label=${this.t('ty.to')}><select data-type-to ?disabled=${this.busy} .value=${live(this.to)} @change=${(e: Event) => (this.to = (e.target as HTMLSelectElement).value)}>${this.options(this.t('ty.same'), this.to)}</select></sw-field>
        <div class="stack"><span>${this.t('ty.state')}</span><sw-segmented size="sm" label=${this.t('ty.state')} data-type-state .value=${this.becomes} ?disabled=${this.busy}
          .options=${(['same', 'vacant', 'used'] as const).map((s) => ({ value: s, label: this.t(s === 'same' ? 'ty.same' : `ty.state.${s}`), attrs: { 'data-state': s } }))}
          @change=${(e: CustomEvent<SegmentedChange>) => (this.becomes = e.detail.value as State)}></sw-segmented></div></div>
      <sw-button variant="primary" ?disabled=${this.busy || !n || (!this.to && this.becomes === 'same')} data-type-apply @click=${() => void this.apply()}>${n ? this.t('ty.apply', { n }) : this.t('ty.apply.none')}</sw-button>
    </section>`;
  }

  render() {
    if (!this.view) return nothing;
    return html`<sw-segmented class="steps" size="sm" block label=${this.t('steps')} data-type-steps .value=${this.step}
        .options=${(['many', 'defaults'] as const).map((s) => ({ value: s, label: this.t(`ty.step.${s}`), attrs: { 'data-step-key': s } }))}
        @change=${(e: CustomEvent<SegmentedChange>) => (this.step = e.detail.value as Step)}></sw-segmented>
      <div class="cols" data-structure-types>${this.defaultsPanel()}${this.manyPanel()}</div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tenants-structure-types': TenantsStructureTypes;
  }
}

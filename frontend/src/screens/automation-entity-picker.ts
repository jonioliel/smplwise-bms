import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { groupPicker, pickerEntities, type CatalogEntity, type PickerFilter } from '../api/automations';
import { icon } from './automation-builder-icons';
import { editorShared } from './automation-editor-css';
import { entityIcon, sensitiveLabel, type EditorEnv } from './automation-editor-logic';
import { tr } from '../i18n/msg/automation';
import { countHtml } from '../i18n/count-html';
import { pressWhole, showsFloor, wholeMark, type WholeMark } from './pick-whole';

/** PICK-WHOLE-ROOM-2850: a press on a heading marks its devices. `fits`: the ones this request can hold together with what is chosen already; `note`: that rule in words. */
export interface WholeRule {
  fits: (e: CatalogEntity, selected: readonly string[]) => boolean;
  note?: (selected: readonly string[]) => string;
  /** A device that fits, and that a press on a whole place still leaves for a press of its own. */
  alone?: (e: CatalogEntity, selected: readonly string[]) => boolean;
}

/**
 * CR-017 S4: "בחירת מכשירים" - the picker of the builder (floor -> area -> device, search), scoped to what the caller may use. The list is the
 * server's catalogue filtered again by the client helpers (`pickerEntities`, `groupPicker`: the same scope rule as CR-014's picker); the server
 * re-checks every target on save.
 *
 *   .env .filter .where .selected .multi
 *   picker-change {ids}   every toggle (the editor applies it at once)
 *   picker-done           "סיום"
 *
 * A popover under the sentence on a desktop, a bottom sheet on a phone (the editor positions the host; this element is the panel).
 */
@customElement('automation-entity-picker')
export class AutomationEntityPicker extends LitElement {
  @property({ attribute: false }) env: EditorEnv | null = null;
  @property({ attribute: false }) filter: PickerFilter = {};
  /** An extra predicate on the entities (numeric triggers: only entities with a numeric state). */
  @property({ attribute: false }) where: ((e: CatalogEntity) => boolean) | null = null;
  @property({ attribute: false }) selected: string[] = [];
  @property({ type: Boolean }) multi = true;
  /** The headings mark a whole room or floor; null = plain headings (a trigger, a condition). */
  @property({ attribute: false }) whole: WholeRule | null = null;
  /** Why the choice does not fit (the editor counts); shown beside "done". */
  @property() over = '';
  @state() private wholeUsed = false;
  @state() private q = '';

  static styles = [
    editorShared,
    css`
      :host {
        display: flex;
        flex-direction: column;
        min-block-size: 0;
        max-block-size: inherit;
        /* the entity picker is a menu surface (a popover on a desktop, a bottom sheet on a phone): opaque, never see-through (owner 2026-10-13) */
        background: var(--sw-menu-surface);
        -webkit-backdrop-filter: none;
        backdrop-filter: none;
        border: 1px solid var(--sw-menu-border);
        border-radius: var(--sw-r-2xl);
        box-shadow: var(--dv-shadow-3);
        overflow: hidden;
      }
      .ph {
        display: flex;
        gap: 8px;
        align-items: center;
        padding: 12px 12px 8px;
        flex: none;
      }
      .search {
        position: relative;
        flex: 1;
        min-inline-size: 0;
      }
      .search input {
        inline-size: 100%;
        block-size: 42px;
        padding-inline: 38px 12px;
        border-radius: 999px;
        border: 1px solid var(--dv-border);
        background: var(--dv-surface-solid);
        color: var(--dv-text);
        font: inherit;
        font-size: var(--sw-fs-base);
      }
      .search .ic {
        position: absolute;
        inset-inline-start: 13px;
        inset-block-start: 13px;
        color: var(--dv-text-3);
        font-size: var(--sw-fs-lg);
      }
      .pb {
        flex: 1;
        overflow: auto;
        padding: 4px 10px 12px;
        display: flex;
        flex-direction: column;
        gap: 10px;
        min-block-size: 0;
        scrollbar-width: thin;
      }
      h5 {
        margin: 6px 6px 2px;
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-bold);
        color: var(--dv-text-2);
        display: flex;
        gap: 6px;
        align-items: center;
      }
      h5.floor {
        color: var(--dv-text);
        font-size: var(--sw-fs-base);
      }
      .prow {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 0 10px;
        min-block-size: 46px;
        border-radius: var(--sw-r-md);
        inline-size: 100%;
        border: 0;
        background: transparent;
        text-align: start;
        color: var(--dv-text);
        font-size: var(--sw-fs-base);
      }
      .prow:hover {
        background: var(--dv-surface-3);
      }
      /* the heading as a row of the menu: its box stands in the column of the devices' own */
      .prow.whole {
        min-block-size: var(--sw-check-touch);
        font: inherit;
        color: inherit;
      }
      .prow.whole .n {
        color: var(--dv-text-2);
        font-weight: var(--sw-fw-regular);
      }
      .prow.whole[aria-checked='mixed'] .ck {
        background: var(--dv-accent);
        border-color: var(--dv-accent);
      }
      h5:has(.whole) {
        margin: 0;
      }
      .left,
      .note {
        margin: 0;
        padding-inline: calc(var(--sw-s-1) + var(--sw-s-1h));
        font-size: var(--sw-fs-xs);
        color: var(--dv-text-2);
      }
      .pf small {
        display: block;
        font-size: var(--sw-fs-xs);
      }
      .pf .over {
        display: block;
        color: var(--sw-danger);
        font-size: var(--sw-fs-sm);
      }
      .prow .rg {
        display: grid;
        place-items: center;
        inline-size: 30px;
        block-size: 30px;
        border-radius: 50%;
        background: var(--dv-icon-ring-bg);
        font-size: var(--sw-fs-lg);
        flex: none;
      }
      .nm {
        flex: 1;
        min-inline-size: 0;
      }
      .nm small {
        display: block;
        font-size: var(--sw-fs-xs);
        color: var(--dv-text-2);
      }
      .ck {
        inline-size: 22px;
        block-size: 22px;
        border-radius: var(--sw-r-xs);
        border: 1.5px solid var(--dv-border-strong);
        display: grid;
        place-items: center;
        color: var(--sw-text-inverse);
        flex: none;
        font-size: var(--sw-fs-base);
      }
      .prow[aria-checked='true'] .ck {
        background: var(--dv-accent);
        border-color: var(--dv-accent);
      }
      .pf {
        flex: none;
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 10px 12px 12px;
        border-top: 1px solid var(--dv-border);
      }
      .pf .cnt {
        flex: 1;
        font-size: var(--sw-fs-base);
        color: var(--dv-text-2);
      }
      .pf .cnt em {
        font-style: normal;
        font-weight: var(--sw-fw-bold);
        color: var(--dv-text);
      }
      .none {
        padding: 30px 10px;
        text-align: center;
        color: var(--dv-text-2);
        font-weight: var(--sw-fw-semibold);
      }
    `,
  ];

  private pick(e: CatalogEntity) {
    const has = this.selected.includes(e.entity_id);
    const ids = this.multi ? (has ? this.selected.filter((x) => x !== e.entity_id) : [...this.selected, e.entity_id]) : [e.entity_id];
    this.selected = ids;
    this.dispatchEvent(new CustomEvent('picker-change', { detail: { ids }, bubbles: true, composed: true }));
    if (!this.multi) this.done();
  }

  private setAll(ids: string[]) {
    this.selected = ids;
    this.dispatchEvent(new CustomEvent('picker-change', { detail: { ids }, bubbles: true, composed: true }));
  }

  private markOf(rule: WholeRule, list: CatalogEntity[]): WholeMark {
    return wholeMark(list, new Set(this.selected), (e) => rule.fits(e, this.selected), (e) => e.class !== null || e.one_by_one || !!rule.alone?.(e, this.selected));
  }

  private press(m: WholeMark) {
    if (m.on < m.ids.length) this.wholeUsed = true;
    this.setAll(pressWhole(this.selected, m));
  }

  /** The heading of a room or a floor. With `whole` it is a row of the menu that marks its devices; without devices to mark, or without a place, it is a plain one. */
  private heading(id: string | null, name: unknown, label: string, list: CatalogEntity[], floor = false) {
    const cls = floor ? 'floor' : '';
    const pre = floor ? icon('layers') : nothing;
    const rule = this.multi && id !== null ? this.whole : null;
    const m = rule ? this.markOf(rule, list) : null;
    const lines = m && !floor ? this.leftLine(m) : nothing;
    if (!m?.ids.length) return html`<h5 class=${cls}>${pre}${name}</h5>${lines}`;
    const all = m.on === m.ids.length;
    return html`<h5 class=${cls}><button class="prow whole" type="button" role="menuitemcheckbox" aria-label=${label} aria-checked=${all ? 'true' : m.on ? 'mixed' : 'false'} data-whole=${id ?? ''} @click=${() => this.press(m)}>
        ${pre}<span class="nm">${name}</span><span class="n">${tr('{n} מתוך {count}', { n: m.on, count: m.ids.length })}</span><span class="ck">${all ? icon('check') : m.on ? icon('minus') : nothing}</span>
      </button></h5>
      ${lines}`;
  }

  /** What a press on the place leaves for a press of their own. */
  private leftLine(m: WholeMark) {
    return m.left ? html`<p class="left" data-whole-left>${m.left === 1 ? tr('התקן אחד לא נכלל. מסמנים אותו בנפרד.') : tr('{n} התקנים לא נכללו. מסמנים אותם אחד אחד.', { n: m.left })}</p>` : nothing;
  }

  private done() {
    this.dispatchEvent(new CustomEvent('picker-done', { bubbles: true, composed: true }));
  }

  protected firstUpdated() {
    requestAnimationFrame(() => this.shadowRoot?.querySelector<HTMLInputElement>('input')?.focus({ preventScroll: true }));
  }

  private row(e: CatalogEntity) {
    const on = this.selected.includes(e.entity_id);
    return html`<button class="prow" type="button" role="menuitemcheckbox" aria-checked=${on} data-picker-item=${e.entity_id} @click=${() => this.pick(e)}>
      <span class="rg">${icon(entityIcon(e.entity_id))}</span>
      <span class="nm">${e.name}${e.state ? html`<small>${e.state}</small>` : nothing}</span>
      ${e.class ? html`<span class="tag sens">${icon('alarm')}${sensitiveLabel(e.class)}</span>` : nothing}
      ${e.missing ? html`<span class="tag bad">${icon('warning')}${tr('חסר')}</span>` : nothing}
      <span class="ck">${on ? icon('check') : nothing}</span>
    </button>`;
  }

  render() {
    const env = this.env;
    if (!env) return nothing;
    let list = pickerEntities(env.catalog.entities, env.scope, { purpose: 'target', ...this.filter, q: this.q });
    if (this.where) list = list.filter(this.where);
    const groups = groupPicker(list);
    const named = groups.filter((g) => g.floor).length;
    const wide = (rooms: number) => (this.whole ? showsFloor(named, rooms) : named > 1);
    return html`<div class="ph">
        <label class="search">${icon('search')}<input type="search" data-picker-search placeholder=${tr('חיפוש מכשיר')} aria-label=${tr('חיפוש מכשיר')} .value=${this.q} @input=${(e: Event) => (this.q = (e.target as HTMLInputElement).value)} /></label>
        ${env.scoped ? html`<span class="tag acc">${icon('layers')}${env.catalog.floors[0]?.name ?? ''}</span>` : nothing}
      </div>
      <div class="pb" role="menu" aria-label=${tr('בחירת מכשירים')}>
        ${this.whole?.note && this.markOf(this.whole, list).ids.length ? html`<p class="note" data-kind>${this.whole.note(this.selected)}</p>` : nothing}
        ${groups.map((g) => html`${g.floor && wide(g.areas.length) ? this.heading(g.floor.id, g.floor.name, tr('כל ההתקנים: {name}', { name: g.floor.name }), g.areas.flatMap((a) => a.entities), true) : nothing}
          ${g.areas.map((a) => html`<div>${a.area ? this.heading(a.area.id, a.area.name, tr('כל ההתקנים: {name}', { name: a.area.name }), a.entities) : this.heading(null, html`${icon('home')}${tr('כל הבית')}`, '', a.entities)}${!a.area && g.floor && this.whole && this.multi && wide(g.areas.length) ? this.leftLine(this.markOf(this.whole, a.entities)) : nothing}${a.entities.map((e) => this.row(e))}</div>`)}`)}
        ${list.length ? nothing : html`<div class="none">${tr('לא נמצאו מכשירים')}</div>`}
      </div>
      <div class="pf"><span class="cnt">${countHtml(this.selected.length, tr('נבחרו'), (v) => html`<em>${v}</em>`)}${this.over ? html`<span class="over" role="alert" data-over>${this.over}</span>` : this.wholeUsed ? html`<small data-fixed-list>${tr('נבחרו ההתקנים שיש שם עכשיו. התקן חדש לא יצטרף לבד.')}</small>` : nothing}</span><button class="btn primary sm" type="button" data-picker-done @click=${this.done}>${icon('check')}${tr('סיום')}</button></div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'automation-entity-picker': AutomationEntityPicker;
  }
}

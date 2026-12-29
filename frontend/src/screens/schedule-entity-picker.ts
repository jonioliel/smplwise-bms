import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import '../components/sw-drawer';
import '../components/sw-button';
import '../components/sw-checkbox';
import '../components/sw-icon';
import type { IconName } from '../components/sw-icon';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import { CLASS_LABEL, getScheduleCatalog, type CatalogEntity, type ScheduleClass } from '../api/schedules';
import { tr } from '../i18n/msg/automation';
import { notIncludedText } from './schedule-edit-logic';
import { groupByPlace, pressWhole, showsFloor, wholeMark, type WholeMark } from './pick-whole';

/**
 * CR-014 S4: "בחירת התקנים" (mockup 08): the devices a schedule may act on, by room or by type, with multi-select. The list is
 * the server's catalogue (`GET /schedules/catalog`: what the caller may schedule, one source of classes, allow-list, switches
 * (any, whatever their group-action protection) and the door / alarm rules); a device that cannot be scheduled is listed with the reason.
 *
 *   confirm {ids, entities}   the chosen set (the editor adds / removes the difference)
 *   close
 *
 * PICK-WHOLE-ROOM-2850: by room, the heading of a floor and of a room is a box that marks its devices at once (./pick-whole.ts). `problem` says why a choice does
 * not fit in the schedule; it is shown before the confirmation, which waits. `acts` says whether the schedule would do anything with a device: one that it would
 * not is not counted and not listed as chosen, and a line says so. It can still be marked by itself, for an action that is set by hand in a slot.
 */

const CLASS_ICON: Record<ScheduleClass, IconName> = {
  light: 'light', switch: 'power', cover: 'coverOpen', climate: 'activity', fan: 'aperture', alarm: 'shield', lock: 'lock', door: 'door',
  script: 'route', scene: 'sparkle', helper: 'power', humidifier: 'thermometer', vacuum: 'move',
  siren: 'bell', media: 'volume', number: 'ruler', select: 'list',
};

/** How many of the chosen devices are named above the list; a whole floor would push the list away. */
const CHIPS = 8;

@customElement('schedule-entity-picker')
export class ScheduleEntityPicker extends LitElement {
  @property({ type: Boolean, reflect: true }) open = false;
  /** Entity ids already on the schedule. */
  @property({ attribute: false }) selected: string[] = [];
  @property({ attribute: false }) problem: (ids: string[], entities: CatalogEntity[]) => string = () => '';
  @property({ attribute: false }) acts: (e: CatalogEntity) => boolean = () => true;
  /** Whether a press on a whole place may bring a device; it can always be marked by itself. */
  @property({ attribute: false }) joins: (e: CatalogEntity) => boolean = () => true;
  @state() private entities: CatalogEntity[] = [];
  @state() private loading = false;
  @state() private error = '';
  @state() private picked = new Set<string>();
  @state() private q = '';
  @state() private by: 'area' | 'class' = 'area';
  @state() private cut = false;
  /** A whole room or floor was marked since the picker opened: the note about a fixed list is shown. */
  @state() private wholeUsed = false;
  private wasOpen = false;
  /** The answers of `acts` and `joins`: asked once for each device while the picker is open. */
  private known = new Map<string, { acts: boolean; joins: boolean }>();

  static styles = css`
    :host {
      display: contents;
    }
    .tools {
      display: flex;
      gap: 8px;
      align-items: center;
      margin-block-end: 10px;
    }
    .search {
      flex: 1;
      position: relative;
    }
    .search input {
      inline-size: 100%;
      box-sizing: border-box;
      min-block-size: 34px;
      padding: 4px 34px 4px 12px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      font: inherit;
      font-size: var(--sw-fs-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
    }
    .search input:focus {
      outline: none;
      border-color: var(--sw-accent);
      box-shadow: 0 0 0 3px var(--sw-accent-soft);
    }
    .search sw-icon {
      position: absolute;
      inset-inline-start: 10px;
      inset-block-start: 9px;
      color: var(--sw-text-3);
    }
    /* CR-CMP2-SEGMENTED-C-2450: the grouping switch is sw-segmented - its small 2 px track and plain-weight keys through the knobs */
    sw-segmented {
      --sw-seg-pad: 2px;
      --sw-seg-gap: 0px;
      --sw-seg-key-pad: 12px;
      --sw-seg-radius: var(--sw-r-sm);
      --sw-seg-btn-radius: var(--sw-r-xs);
      --sw-seg-fw: var(--sw-fw-regular);
      --sw-seg-on-fw: var(--sw-fw-regular);
      /* CR-SEG-MODULE-LOOK-2470: the sw-segmented default is the module look now; this key keeps the old default values it used */
      --sw-seg-on-bg: var(--sw-seg-key, var(--sw-surface));
      --sw-seg-on-fg: var(--sw-seg-key-ink, var(--sw-accent-text));
    }
    .chosen {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-block-end: 12px;
    }
    .chosen .none {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-sm);
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 2px 4px 2px 10px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
      font-size: var(--sw-fs-sm);
    }
    .chip button {
      display: grid;
      place-items: center;
      inline-size: 20px;
      block-size: 20px;
      border: 0;
      border-radius: 50%;
      background: transparent;
      color: inherit;
      cursor: pointer;
    }
    h4 {
      display: flex;
      justify-content: space-between;
      margin: 16px 0 6px;
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
    }
    h4 span {
      color: var(--sw-text-3);
      font-weight: var(--sw-fw-regular);
    }
    /* the box stands in the column of the devices' own boxes; the whole heading is the target */
    label.whole {
      flex: 1;
      display: grid;
      grid-template-columns: calc(var(--sw-s-4) + var(--sw-s-1h)) 1fr auto;
      align-items: center;
      gap: var(--sw-s-2);
      min-inline-size: 0;
      min-block-size: calc(var(--sw-s-8) + var(--sw-s-1));
      padding-inline: var(--sw-s-1);
      border-radius: var(--sw-r-sm);
      cursor: pointer;
    }
    label.whole b {
      font-weight: inherit;
      overflow-wrap: anywhere;
    }
    h4:has(label.whole) {
      margin-block: calc(var(--sw-s-1) + var(--sw-s-1h)) 0;
    }
    h4.floor {
      margin-block-start: var(--sw-s-4h);
      font-size: var(--sw-fs-base);
      font-weight: var(--sw-fw-bold);
    }
    .left {
      margin: 0 0 var(--sw-s-1);
      padding-inline-start: calc(var(--sw-s-4) + var(--sw-s-4h));
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .note {
      margin: 0 0 var(--sw-s-2);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    /* what has to be known before the confirmation stands beside it, so the list does not move under the finger */
    .foot {
      flex: 1;
      min-inline-size: 0;
      align-self: center;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    .foot.over {
      color: var(--sw-danger);
    }
    @media (hover: hover) and (pointer: fine) {
      label.whole:hover {
        background: var(--sw-surface-2);
      }
    }
    @media (max-width: 48em), (pointer: coarse) {
      label.whole {
        min-block-size: var(--sw-check-touch);
      }
      .foot {
        flex-basis: 100%;
      }
    }
    label.item {
      display: grid;
      grid-template-columns: 22px 1fr auto;
      align-items: center;
      gap: 8px;
      padding: 8px 4px;
      border-block-end: 1px solid var(--sw-border);
      cursor: pointer;
      font-size: var(--sw-fs-sm);
    }
    label.item.no {
      cursor: not-allowed;
      color: var(--sw-text-3);
    }
    label.item input {
      inline-size: 18px;
      block-size: 18px;
      accent-color: var(--sw-accent);
      margin: 0;
    }
    .nm {
      display: flex;
      align-items: center;
      gap: 6px;
      min-inline-size: 0;
    }
    .nm small {
      color: var(--sw-text-3);
    }
    .why {
      grid-column: 2 / -1;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      display: flex;
      gap: 4px;
      align-items: center;
    }
    .sens {
      color: var(--sw-purple);
    }
    .state {
      padding: 24px 0;
      text-align: center;
      color: var(--sw-text-3);
    }
    .state.err {
      color: var(--sw-danger);
    }
  `;

  willUpdate(changed: Map<string, unknown>) {
    if (changed.has('open') || changed.has('acts') || changed.has('joins') || changed.has('entities')) this.known = new Map();
    if (changed.has('open') && this.open && !this.wasOpen) {
      this.picked = new Set(this.selected);
      this.q = '';
      this.wholeUsed = false;
      void this.load();
    }
    if (changed.has('open')) this.wasOpen = this.open;
  }

  private async load() {
    this.loading = true;
    this.error = '';
    try {
      const r = await getScheduleCatalog();
      this.entities = r.entities;
      this.cut = r.truncated;
    } catch (e) {
      this.error = e instanceof Error ? e.message : tr('לא הצלחנו לטעון את ההתקנים.');
    }
    this.loading = false;
  }

  private toggle(id: string) {
    const next = new Set(this.picked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.picked = next;
  }

  private mark(list: CatalogEntity[]): WholeMark {
    return wholeMark(list, this.picked, (e) => e.selectable, (e) => e.sensitive || (this.ask(e).acts && (e.one_by_one || !this.ask(e).joins)), (e) => this.ask(e).acts);
  }

  private ask(e: CatalogEntity): { acts: boolean; joins: boolean } {
    let v = this.known.get(e.entity_id);
    if (!v) this.known.set(e.entity_id, (v = { acts: this.acts(e), joins: this.joins(e) }));
    return v;
  }

  /** The line of the devices that the schedule does nothing with. */
  private notIncluded(ids: readonly string[]): string {
    return notIncludedText(this.entities.filter((e) => ids.includes(e.entity_id)));
  }

  private press(m: WholeMark) {
    if (m.on < m.ids.length) this.wholeUsed = true;
    this.picked = new Set(pressWhole([...this.picked], m));
  }

  /** The heading of a room or a floor: the box of its devices, the name, and how many of them are marked. Without devices to mark it is a plain heading. */
  private heading(id: string, name: string, label: string, list: CatalogEntity[], floor = false) {
    const m = this.mark(list);
    const cls = floor ? 'floor' : '';
    const lines = floor ? nothing : this.leftLines(m);
    if (!m.ids.length) return html`<h4 class=${cls}>${name}<span>${list.length}</span></h4>${lines}`;
    const all = m.on === m.ids.length && !m.out.length; // a room with a device that the schedule leaves out is never full
    return html`<h4 class=${cls}><label class="whole" data-whole=${id}>
        <sw-checkbox in-label labelHidden label=${label} .checked=${live(all)} .indeterminate=${live(!all && m.on > 0)} @change=${() => this.press(m)}></sw-checkbox>
        <b>${name}</b><span>${tr('{n} מתוך {count}', { n: m.on, count: m.ids.length })}</span>
      </label></h4>
      ${lines}`;
  }

  /** What a press on the place does not bring: marked one at a time, or not operated by the schedule at all. */
  private leftLines(m: WholeMark) {
    return html`${m.left ? html`<p class="left" data-whole-left>${m.left === 1 ? tr('התקן אחד לא נכלל. מסמנים אותו בנפרד.') : tr('{n} התקנים לא נכללו. מסמנים אותם אחד אחד.', { n: m.left })}</p>` : nothing}
      ${m.out.length ? html`<p class="left" data-whole-out>${this.notIncluded(m.out)}</p>` : nothing}`;
  }

  private byPlace(shown: CatalogEntity[]) {
    const floors = groupByPlace(shown, (e) => ({
      floor: e.floor_id ? { id: e.floor_id, name: e.floor_name ?? e.floor_id } : null,
      room: e.area_id ? { id: e.area_id, name: e.area_name ?? e.area_id } : null,
    }));
    const named = floors.filter((f) => f.floor).length;
    return floors.map((f) => html`${f.floor && showsFloor(named, f.rooms.length)
      ? this.heading(f.floor.id, f.floor.name, tr('כל ההתקנים: {name}', { name: f.floor.name }), f.rooms.flatMap((r) => r.items), true) : nothing}
      ${f.rooms.map((r) => html`${r.room ? this.heading(r.room.id, r.room.name, tr('כל ההתקנים: {name}', { name: r.room.name }), r.items)
        : html`<h4>${tr('ללא אזור')}<span>${r.items.length}</span></h4>${f.floor && showsFloor(named, f.rooms.length) ? this.leftLines(this.mark(r.items)) : nothing}`}${r.items.map((e) => this.item(e))}`)}`);
  }

  private byClass(shown: CatalogEntity[]) {
    const groups = new Map<string, CatalogEntity[]>();
    for (const e of shown) groups.set(CLASS_LABEL[e.class], [...(groups.get(CLASS_LABEL[e.class]) ?? []), e]);
    return [...groups.entries()].map(([name, list]) => html`<h4>${name}<span>${list.length}</span></h4>${list.map((e) => this.item(e))}`);
  }

  private close() {
    this.dispatchEvent(new CustomEvent('close', { bubbles: true, composed: true }));
  }

  private confirm() {
    const ids = [...this.picked];
    this.dispatchEvent(new CustomEvent('confirm', { detail: { ids, entities: this.entities.filter((e) => this.picked.has(e.entity_id)) }, bubbles: true, composed: true }));
  }

  private nameOf(id: string) {
    return this.entities.find((e) => e.entity_id === id)?.name ?? id;
  }

  private item(e: CatalogEntity) {
    const ok = e.selectable || this.picked.has(e.entity_id);
    return html`<label class="item ${ok ? '' : 'no'}" data-picker-item=${e.entity_id}>
      <input type="checkbox" ?disabled=${!ok} .checked=${this.picked.has(e.entity_id)} @change=${() => this.toggle(e.entity_id)} />
      <span class="nm"><sw-icon name=${CLASS_ICON[e.class]} size="16"></sw-icon>${e.name}${this.by === 'class' && e.area_name ? html`<small>${e.area_name}</small>` : nothing}</span>
      <small class="${e.sensitive ? 'sens' : ''}">${e.sensitive ? html`<sw-icon name="shield" size="12"></sw-icon> ` : nothing}${this.by === 'area' ? CLASS_LABEL[e.class] : ''}</small>
      ${!e.selectable && e.reason ? html`<span class="why"><sw-icon name="lock" size="12"></sw-icon>${e.reason.message}</span>` : nothing}
    </label>`;
  }

  render() {
    const q = this.q.trim().toLowerCase();
    const shown = this.entities.filter((e) => !q || e.name.toLowerCase().includes(q) || (e.area_name ?? '').toLowerCase().includes(q) || e.entity_id.toLowerCase().includes(q));
    const idle = this.entities.filter((e) => this.picked.has(e.entity_id) && !this.ask(e).acts).map((e) => e.entity_id);
    const counted = [...this.picked].filter((id) => !idle.includes(id));
    const over = this.loading ? '' : this.problem([...this.picked], this.entities.filter((e) => this.picked.has(e.entity_id)));
    return html`<sw-drawer modal ?open=${this.open} heading=${tr('בחירת התקנים')} subheading=${tr('התקנים ברשותכם בלבד. התקנים שאינם ניתנים לתזמון מסומנים עם הסיבה.')} data-entity-picker @close=${this.close}>
      <div class="tools">
        <div class="search"><input type="search" data-picker-search placeholder=${tr('חיפוש התקן או אזור')} aria-label=${tr('חיפוש התקן')} .value=${this.q} @input=${(e: Event) => (this.q = (e.target as HTMLInputElement).value)} /><sw-icon name="search" size="15"></sw-icon></div>
        <sw-segmented size="sm" label=${tr('קיבוץ')} value=${this.by} @change=${(e: CustomEvent<SegmentedChange>) => (this.by = e.detail.value === 'class' ? 'class' : 'area')}
          .options=${[{ value: 'area', label: tr('אזור') }, { value: 'class', label: tr('סוג'), attrs: { 'data-picker-by-class': '' } }]}></sw-segmented>
      </div>
      <div class="chosen" data-picker-chosen>
        ${counted.length
          ? html`${counted.slice(0, CHIPS).map((id) => html`<span class="chip">${this.nameOf(id)}<button type="button" aria-label=${tr('הסרת {name}', { name: this.nameOf(id) })} @click=${() => this.toggle(id)}><sw-icon name="close" size="12"></sw-icon></button></span>`)}${counted.length > CHIPS ? html`<span class="none" data-more>${tr('ועוד {n}', { n: counted.length - CHIPS })}</span>` : nothing}`
          : html`<span class="none">${tr('לא נבחר דבר')}</span>`}
      </div>
      ${this.cut ? html`<p class="note" data-cut>${tr('מוצגים {n} ההתקנים הראשונים. סימון של חדר או קומה כולל רק אותם.', { n: this.entities.length })}</p>` : nothing}
      ${this.loading
        ? html`<div class="state">${tr('טוען…')}</div>`
        : this.error
          ? html`<div class="state err">${this.error}</div>`
          : !shown.length
            ? html`<div class="state">${tr('לא נמצאו התקנים')}</div>`
            : this.by === 'area' ? this.byPlace(shown) : this.byClass(shown)}
      <div slot="footer" style="display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;inline-size:100%">
        ${over ? html`<span class="foot over" role="alert" data-over>${over}</span>`
          : idle.length ? html`<span class="foot" role="status" data-not-included>${this.notIncluded(idle)}</span>`
          : this.wholeUsed ? html`<span class="foot" role="status" data-fixed-list>${tr('נבחרו ההתקנים שיש שם עכשיו. התקן חדש לא יצטרף לבד.')}</span>` : nothing}
        <sw-button data-picker-cancel @click=${this.close}>${tr('ביטול')}</sw-button>
        <sw-button variant="primary" data-picker-ok ?disabled=${!!over} @click=${this.confirm}>${tr('אישור ({n})', { n: counted.length })}</sw-button>
      </div>
    </sw-drawer>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'schedule-entity-picker': ScheduleEntityPicker;
  }
}

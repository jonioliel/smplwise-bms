import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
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
import { ApiError, describeError } from '../api/client';
import { getTargetPlaces, previewTarget, type PlaceRef, type TargetChoice, type TargetKind, type TargetNow, type TargetPlaces, type Turn } from '../api/schedule-targets';
import { tr } from '../i18n/msg/automation';
import { tr as tt } from '../i18n/msg/schedule-targets';
import { notIncludedText } from './schedule-edit-logic';
import './schedule-target-panel';
import { askedOf, closedKinds, countNow, membersIn, missingPlaces, onNow, playersText, stateText, type KnownPlace } from './schedule-target-logic';
import { groupByPlace, pressWhole, showsFloor, wholeMark, type WholeMark } from './pick-whole';

/**
 * CR-014 S4: "בחירת התקנים" (mockup 08): the devices a schedule may act on, by room or by type, with multi-select. The list is
 * the server's catalogue (`GET /schedules/catalog`: what the caller may schedule, one source of classes, allow-list, switches
 * (any, whatever their group-action protection) and the door / alarm rules); a device that cannot be scheduled is listed with the reason.
 *
 *   confirm {ids, entities}   the chosen set (the editor adds / removes the difference)
 *   close
 *
 *   confirm-area {choice, places, kinds}   SCHEDULE-AREA-SCREEN-2850: a place was chosen instead of devices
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

/** What the drawer shows between its heading and its buttons, and the buttons. */
interface Shown {
  body: TemplateResult;
  foot: TemplateResult;
}

/** A new choice starts with the lights, as in the approved picture. */
const NOT_CONNECTED = ['ha_unavailable', 'component_missing', 'bridge_missing', 'bridge_unpaired'];
const NO_CHOICE: TargetChoice = { places: [], kinds: ['lighting'], excluded: [] };

@customElement('schedule-entity-picker')
export class ScheduleEntityPicker extends LitElement {
  @property({ type: Boolean, reflect: true }) open = false;
  /** Entity ids already on the schedule. */
  @property({ attribute: false }) selected: string[] = [];
  @property({ attribute: false }) problem: (ids: string[], entities: CatalogEntity[]) => string = () => '';
  @property({ attribute: false }) acts: (e: CatalogEntity) => boolean = () => true;
  /** Whether a press on a whole place may bring a device; it can always be marked by itself. */
  @property({ attribute: false }) joins: (e: CatalogEntity) => boolean = () => true;
  /** SCHEDULE-AREA-SCREEN-2850: the switch "devices / a whole area" is offered (the schedule editor), and the bridge can do it. */
  @property({ type: Boolean }) areaOffered = false;
  @property({ type: Boolean }) areaAble = false;
  /** Why nothing can be saved now, as the server names it: a component that is not connected is not an old one. */
  @property() areaBlock = '';
  /** The place that the schedule is on now; null for a schedule on devices. */
  @property({ attribute: false }) target: TargetChoice | null = null;
  @property({ attribute: false }) placeNames: readonly KnownPlace[] = [];
  @property({ attribute: false }) kindNames: readonly TargetKind[] = [];
  /** What the slots of the schedule do, for the count. */
  @property({ attribute: false }) turns: Turn[] = [];
  @property() scheduleId = '';
  /** Open on the list of who is in. */
  @property({ type: Boolean }) startMembers = false;
  @state() private mode: 'devices' | 'area' = 'devices';
  @state() private who = false;
  @state() private places: TargetPlaces | null = null;
  @state() private placesError = '';
  @state() private choice: TargetChoice = NO_CHOICE;
  @state() private now: TargetNow | null = null;
  @state() private nowError = '';
  /** The server refused this choice: it cannot be confirmed. Another failure only hides the count; the save is checked again. */
  @state() private refused = false;
  @state() private asking = false;
  private nowToken = 0;
  private nowTimer = 0;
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
    .how {
      margin-block-end: var(--sw-s-4);
    }
    .how .note {
      margin: var(--sw-s-2) 0 0;
    }
    .areafoot {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-2);
      inline-size: 100%;
    }
    .areafoot .sum {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-2);
      min-block-size: var(--sw-s-8);
      font-size: var(--sw-fs-sm);
    }
    .areafoot .loud {
      display: flex;
      gap: var(--sw-s-1);
      margin: 0;
      color: var(--sw-warning-text);
      font-size: var(--sw-fs-xs);
      line-height: 1.5;
    }
    .areafoot .bad {
      color: var(--sw-danger);
    }
    .areafoot .btns {
      display: flex;
      justify-content: flex-end;
      gap: var(--sw-s-2);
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
      this.places = null;
      this.now = null;
      this.choice = this.target ?? NO_CHOICE;
      this.mode = this.target ? 'area' : 'devices';
      this.who = this.startMembers && !!this.target;
      if (this.target) this.openArea();
      else void this.load();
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

  private renderDevices(): Shown {
    const q = this.q.trim().toLowerCase();
    const shown = this.entities.filter((e) => !q || e.name.toLowerCase().includes(q) || (e.area_name ?? '').toLowerCase().includes(q) || e.entity_id.toLowerCase().includes(q));
    const idle = this.entities.filter((e) => this.picked.has(e.entity_id) && !this.ask(e).acts).map((e) => e.entity_id);
    const counted = [...this.picked].filter((id) => !idle.includes(id));
    const over = this.loading ? '' : this.problem([...this.picked], this.entities.filter((e) => this.picked.has(e.entity_id)));
    return { body: html`<div class="tools">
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
            : this.by === 'area' ? this.byPlace(shown) : this.byClass(shown)}`, foot: html`<div slot="footer" style="display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;inline-size:100%">
        ${over ? html`<span class="foot over" role="alert" data-over>${over}</span>`
          : idle.length ? html`<span class="foot" role="status" data-not-included>${this.notIncluded(idle)}</span>`
          : this.wholeUsed ? html`<span class="foot" role="status" data-fixed-list>${tr('נבחרו ההתקנים שיש שם עכשיו. התקן חדש לא יצטרף לבד.')}</span>` : nothing}
        <sw-button data-picker-cancel @click=${this.close}>${tr('ביטול')}</sw-button>
        <sw-button variant="primary" data-picker-ok ?disabled=${!!over || (!!this.target && !counted.length)} @click=${this.confirm}>${tr('אישור ({n})', { n: counted.length })}</sw-button>
      </div>` };
  }

  // ------------------------------------------------------------------------------------------------ a whole area (SCHEDULE-AREA-SCREEN-2850)

  /** The switch between devices and a place; without a bridge that can do it the second key waits and the reason is written. */
  private renderTabs() {
    if (!this.areaOffered) return nothing;
    const off = !this.areaAble && this.mode === 'devices';
    return html`<div class="how"><sw-segmented label=${tt('איך בוחרים')} value=${this.mode} data-pick-mode @change=${(e: CustomEvent<SegmentedChange>) => this.setMode(e.detail.value === 'area' ? 'area' : 'devices')}
        .options=${[{ value: 'devices', label: tt('התקנים'), attrs: { 'data-mode': 'devices' } }, { value: 'area', label: tt('אזור שלם'), disabled: off, attrs: { 'data-mode': 'area' } }]}></sw-segmented>
      ${off ? html`<p class="note" data-area-why>${NOT_CONNECTED.includes(this.areaBlock) ? tt('רכיב החיבור לא מחובר, ולכן אי אפשר עכשיו לתזמן אזור שלם.') : tt('נדרש עדכון של רכיב החיבור כדי לתזמן אזור שלם. עד אז בוחרים התקנים.')}</p>` : nothing}</div>`;
  }

  private setMode(mode: 'devices' | 'area') {
    this.mode = mode;
    if (mode === 'area') this.openArea();
    else if (!this.entities.length && !this.loading) void this.load();
  }

  private openArea() {
    if (this.places) this.askNow(0);
    else void this.loadPlaces();
  }

  private async loadPlaces() {
    this.placesError = '';
    try {
      this.places = await getTargetPlaces();
      this.askNow(0);
    } catch (e) {
      this.placesError = e instanceof ApiError ? describeError(e) : tt('לא הצלחנו לטעון את המקומות.');
    }
  }

  private setChoice(value: TargetChoice) {
    this.choice = value;
    this.askNow();
  }

  /** Who is in the choice now. A press changes it at once; the answer for an older choice is dropped. */
  private askNow(wait = 250) {
    window.clearTimeout(this.nowTimer);
    const token = ++this.nowToken;
    this.nowError = '';
    this.refused = false;
    const { places, kinds } = this.choice;
    if (!places.length || !kinds.length || this.lost.length || this.closed.length) {
      this.now = null;
      this.asking = false;
      return;
    }
    this.asking = true;
    this.nowTimer = window.setTimeout(() => void this.readNow(token), wait);
  }

  private async readNow(token: number) {
    try {
      const now = await previewTarget(askedOf({ ...this.choice, slots: this.turns }, this.places?.kinds ?? []), this.scheduleId || null);
      if (token === this.nowToken) this.now = now;
    } catch (e) {
      if (token === this.nowToken) {
        this.now = null;
        this.refused = e instanceof ApiError && e.status >= 400 && e.status < 500;
        this.nowError = this.refused ? describeError(e) : tt('לא הצלחנו לבדוק מי נכלל עכשיו.');
      }
    }
    if (token === this.nowToken) this.asking = false;
  }

  private get lost(): PlaceRef[] {
    return this.places ? missingPlaces(this.places.places, this.choice.places, this.placeNames) : [];
  }

  private get closed(): string[] {
    return this.places ? closedKinds(this.choice.kinds, this.places.kinds) : [];
  }

  private showWho(on: boolean) {
    this.who = on;
    void this.updateComplete.then(() => {
      const panel = this.renderRoot.querySelector('schedule-target-panel');
      if (on) void panel?.updateComplete.then(() => panel.focusBack());
      else this.renderRoot.querySelector<HTMLElement>('[data-area-members]')?.focus();
    });
  }

  private areaLine() {
    if (!this.choice.places.length) return tt('עוד לא נבחר מקום');
    if (!this.choice.kinds.length) return tt('בוחרים לפחות סוג אחד.');
    if (this.lost.length) return html`<span class="bad" data-area-lost>${tt('מסירים קודם את המקום שלא נמצא.')}</span>`;
    if (this.closed.length) return html`<span class="bad" data-area-closed>${tt('מסירים קודם את הסוג שנסגר.')}</span>`;
    if (this.nowError) return html`<span class="bad" role="alert" data-area-error>${this.nowError}</span>`;
    if (!this.now || this.asking) return tt('בודקים מי נכלל…');
    const list = membersIn(this.now);
    const on = list.filter((m) => m.on).length, silent = list.filter((m) => m.on === null).length;
    return stateText(this.now) || html`<b>${countNow(list.length)}</b> · ${onNow(on, list.length, silent)}`;
  }

  private confirmArea() {
    const same = (p: PlaceRef) => (x: PlaceRef) => x.kind === p.kind && x.id === p.id;
    const names = this.choice.places.map((p): KnownPlace => {
      const name = this.places?.places.find(same(p))?.name;
      return name === undefined ? this.placeNames.find(same(p)) ?? { ...p, name: p.id } : { ...p, name };
    });
    this.dispatchEvent(new CustomEvent('confirm-area', { detail: { choice: this.choice, places: names, kinds: this.places?.kinds ?? [] }, bubbles: true, composed: true }));
  }

  private renderArea(): Shown {
    const c = this.choice;
    const ready = c.places.length > 0 && c.kinds.length > 0;
    return { body: html`${this.placesError
        ? html`<div class="state err"><p>${this.placesError}</p><sw-button size="sm" @click=${() => void this.loadPlaces()}>${tt('ניסיון נוסף')}</sw-button></div>`
        : !this.places
          ? html`<div class="state">${tr('טוען…')}</div>`
          : html`<schedule-target-panel .places=${this.places} .value=${c} .now=${this.now} .names=${this.placeNames} .kindNames=${this.kindNames} ?members=${this.who} aria-busy=${this.asking ? 'true' : 'false'}
              @target-change=${(e: CustomEvent<{ value: TargetChoice }>) => this.setChoice(e.detail.value)} @members-close=${() => this.showWho(false)}></schedule-target-panel>`}`, foot: html`<div slot="footer" class="areafoot">
        ${ready && this.now && !this.who && playersText(this.now) ? html`<p class="loud" data-area-players><sw-icon name="warning" size="14"></sw-icon>${playersText(this.now)}</p>` : nothing}
        <div class="sum"><span role="status" data-area-line>${this.areaLine()}</span>
          ${ready && this.now && !this.who && (this.now.members.length || this.now.left_out.length) ? html`<sw-button size="sm" data-area-members @click=${() => this.showWho(true)}>${tt('מי נכלל')}</sw-button>` : nothing}
          ${ready && this.nowError && !this.refused ? html`<sw-button size="sm" data-area-retry @click=${() => this.askNow(0)}>${tt('ניסיון נוסף')}</sw-button>` : nothing}</div>
        <div class="btns"><sw-button data-picker-cancel @click=${this.close}>${tr('ביטול')}</sw-button>
          <sw-button variant="primary" data-picker-ok ?disabled=${!ready || this.refused || !this.places || this.lost.length > 0 || this.closed.length > 0} @click=${() => this.confirmArea()}>${tt('אישור')}</sw-button></div>
      </div>` };
  }

  render() {
    const area = this.mode === 'area';
    const { body, foot } = area ? this.renderArea() : this.renderDevices();
    return html`<sw-drawer modal ?open=${this.open} heading=${area && this.who ? tt('מי נכלל בתזמון') : tr('בחירת התקנים')}
      subheading=${area ? tt('התזמון יפעל רק על התקנים שמותר לך להפעיל.') : tr('התקנים ברשותכם בלבד. התקנים שאינם ניתנים לתזמון מסומנים עם הסיבה.')} data-entity-picker @close=${this.close}>
      ${area && this.who ? nothing : this.renderTabs()}
      ${body}${foot}
    </sw-drawer>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'schedule-entity-picker': ScheduleEntityPicker;
  }
}

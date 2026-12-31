import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import '../components/sw-button';
import '../components/sw-field';
import '../components/sw-icon';
import { actionLabel, type Problem, type SunTimes } from '../api/schedules';
import {
  defaultDataFor,
  groupActions,
  serviceWord,
  setGroupAction,
  type EditSlot,
  type MetaMap,
} from './schedule-edit-logic';
import { turnOf, turnWord } from './schedule-target-logic';
import { choicesOf, takesTemperature, typedTemperature, withMode } from './schedule-target-climate';
import { climateWord } from '../api/devices';
import type { ClimateWish, TargetNow } from '../api/schedule-targets';
import { applyTableEdit, tableRows, timeInputText, type TableField } from './schedule-grid-logic';
import { SkinController } from '../design/skin';
import { bubbleChrome } from '../styles/bubble-chrome';
import { tr } from '../i18n/msg/automation';
import { activateKeydown } from '../components/a11y-keys'; // CR-A11Y-ROWS-2443 (D14): Enter / Space on a clickable row or card

/**
 * CR-014 S4: the table view of the same scheme (mockup 07 / 23): one row per slot, "from" and "to" typed inline (07:30,
 * 18, "שקיעה+30", "24:00"), the action and its value in place. The table shows and edits exactly the slots of the graph:
 * a typed time goes through the same rules as a drag (`applyTableEdit`), so the two views can never disagree.
 * On a phone every row becomes a card.
 *
 *   slots-change {slots, uid}    a time was applied
 *   slot-change {slot}           the action or its value changed
 *   slot-select {uid}   slot-delete {uid}   slot-duplicate {uid}   slot-add
 */

const HVAC_WORDS: Record<string, string> = { cool: tr('קירור'), heat: tr('חימום'), heat_cool: tr('אוטומטי'), auto: tr('אוטומטי'), dry: tr('ייבוש'), fan_only: tr('מאוורר') };
const ADVANCED = new Set(['cover.stop_cover', 'cover.set_cover_tilt_position', 'climate.set_fan_mode', 'climate.set_preset_mode', 'fan.set_percentage']);

@customElement('schedule-table-view')
export class ScheduleTableView extends LitElement {
  /** 0.1.157: the bubble skin's chrome keys on the host's data-skin (styles/bubble-chrome.ts). */
  readonly bubbleSkin = new SkinController(this);
  @property({ attribute: false }) slots: EditSlot[] = [];
  @property({ attribute: false }) meta: MetaMap = new Map();
  @property({ attribute: false }) sun: SunTimes | null = null;
  @property({ type: Number }) snap = 15;
  @property({ type: Boolean }) allowNegativeSun = false;
  @property({ type: Boolean }) readOnly = false;
  @property() selected = '';
  /** uid → why the slot's content is read-only. */
  @property({ attribute: false }) lockedUids: Record<string, Problem[]> = {};
  @property({ attribute: false }) errorsByUid: Record<string, Problem[]> = {};
  /** uid → the text of its next run ("היום 18:00 · בתנאי"). */
  @property({ attribute: false }) nextByUid: Record<string, string> = {};
  /** The slot index this slot's "כיבוי בסיום" companion has, or null. */
  /** SCHEDULE-AREA-SCREEN-2850: the names of the places of a schedule on a place ('' for one on devices), and whether nothing there may be turned on. */
  @property() onPlace = '';
  @property({ type: Boolean }) offOnly = false;
  /** The air conditioners of the place, when they are among its kinds: what they take, and whether an hour that turns on needs their mode. */
  @property({ attribute: false }) air: { now: TargetNow | null; required: boolean } | null = null;
  @property({ attribute: false }) pairOf: (index: number) => number | null = () => null;
  @state() private cellError: { uid: string; field: TableField; message: string } | null = null;

  static styles = [css`
    :host {
      display: block;
    }
    /* SCHED-POLISH-2331: a narrow editor column scrolls the table sideways inside the card, never the page */
    .wrap {
      overflow-x: auto;
      overscroll-behavior-x: contain;
    }
    table {
      inline-size: 100%;
      border-collapse: separate;
      border-spacing: 0;
      font-size: var(--sw-fs-sm);
    }
    th {
      text-align: start;
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      padding: 8px;
      border-block-end: 1px solid var(--sw-border-strong);
      white-space: nowrap;
    }
    td {
      padding: 8px;
      border-block-end: 1px solid var(--sw-border);
      vertical-align: middle;
      transition: background var(--sw-t-hover) var(--sw-ease-color);
    }
    tbody tr[data-row] {
      cursor: pointer;
    }
    @media (hover: hover) and (pointer: fine) {
      tbody tr[data-row]:not(.sel):hover td {
        background: var(--sw-hover-wash);
      }
    }
    tr.sel td {
      background: var(--sw-accent-soft);
    }
    tr.bad td.n {
      color: var(--sw-danger-text);
    }
    td.n {
      color: var(--sw-text-3);
      inline-size: 32px;
      font-variant-numeric: tabular-nums;
      font-weight: var(--sw-fw-semibold);
    }
    input,
    select {
      box-sizing: border-box;
      min-block-size: 34px;
      padding: 3px 8px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-sm);
      max-inline-size: 100%;
    }
    input:focus,
    select:focus {
      outline: none;
      border-color: var(--sw-accent);
      box-shadow: 0 0 0 3px var(--sw-accent-soft);
    }
    input.t {
      inline-size: 116px;
      direction: rtl;
      text-align: start;
      font-variant-numeric: tabular-nums;
    }
    input.t.err {
      border-color: var(--sw-danger);
    }
    input.num {
      inline-size: 68px;
      direction: ltr;
    }
    input[disabled],
    select[disabled] {
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
    }
    .val {
      display: flex;
      gap: var(--sw-s-1h);
      align-items: center;
      flex-wrap: wrap;
    }
    .unit {
      color: var(--sw-text-3);
    }
    .ents {
      color: var(--sw-text-2);
    }
    td.next {
      color: var(--sw-text-2);
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }
    .msg {
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-medium);
      margin-block-start: var(--sw-s-1);
    }
    .chip {
      display: inline-flex;
      gap: var(--sw-s-1);
      align-items: center;
      padding: 0 var(--sw-s-2);
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      white-space: nowrap;
    }
    .chip.lock {
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
    }
    /* SCHED-POLISH-2331: the flex box is a div inside the cell - a td with display: flex leaves the table model, and its bottom rule
       stepped out of line with the rest of the row */
    .acts .btns {
      display: flex;
      gap: 2px;
      justify-content: flex-end;
    }
    td.acts {
      inline-size: 1%;
      white-space: nowrap;
    }
    .foot {
      display: flex;
      align-items: center;
      gap: 10px;
      padding-block-start: var(--sw-s-3);
    }
    td.empty {
      padding: 28px 16px;
      text-align: center;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-base);
      cursor: default;
    }
    @media (pointer: coarse) {
      input,
      select {
        min-block-size: 44px;
      }
    }
    @media (max-width: 720px) {
      table,
      tbody {
        display: block;
      }
      thead {
        display: none;
      }
      tr {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 10px 12px;
        padding: 12px 14px;
        margin-block-end: 10px;
        border: 1px solid var(--sw-border);
        border-radius: var(--sw-r-lg);
        background: var(--sw-surface);
      }
      tr td,
      tbody tr[data-row]:hover td {
        background: transparent;
      }
      tr.sel {
        border-color: var(--sw-accent);
        background: var(--sw-accent-soft);
      }
      td {
        display: block;
        border: 0;
        padding: 0;
      }
      td.n,
      td.who,
      td.val-cell,
      td.next,
      td.act-cell,
      td.acts {
        grid-column: 1 / -1;
      }
      td.acts {
        inline-size: auto;
        border-block-start: 1px solid var(--sw-border);
        padding-block-start: 6px;
      }
      td.n {
        display: none;
      }
      td[data-label]::before {
        content: attr(data-label);
        display: block;
        color: var(--sw-text-2);
        font-size: var(--sw-fs-xs);
        font-weight: var(--sw-fw-semibold);
        margin-block-end: 4px;
      }
      td.next {
        white-space: normal;
      }
      input.t {
        inline-size: 100%;
      }
    }
  `, bubbleChrome];

  private fire(name: string, detail?: unknown) {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  }

  private commit(slot: EditSlot, field: TableField, text: string) {
    const index = this.slots.findIndex((s) => s.uid === slot.uid);
    const cur = field === 'from' ? timeInputText(slot.start) : timeInputText(slot.stop, true);
    if (text.trim() === cur) {
      this.cellError = null;
      return;
    }
    const r = applyTableEdit(this.slots, index, field, text, { step: this.snap, sun: this.sun, allowNegativeSun: this.allowNegativeSun });
    if ('error' in r) {
      this.cellError = { uid: slot.uid, field, message: r.error };
      return;
    }
    this.cellError = null;
    this.fire('slots-change', { slots: r.slots, uid: slot.uid });
  }

  private setService(slot: EditSlot, service: string) {
    const g = groupActions(slot.actions)[0];
    if (!g) return;
    const first = g.entities.find((e): e is string => !!e);
    const meta = first ? this.meta.get(first) : undefined;
    const specs = meta?.actions.find((a) => a.service === service)?.args ?? [];
    this.fire('slot-change', { slot: { ...slot, actions: setGroupAction(slot.actions, g, service, defaultDataFor(specs, meta)) } });
  }

  private renderTurn(slot: EditSlot, ro: boolean, display: number) {
    const now = turnOf(slot);
    return html`<sw-field><select ?disabled=${ro} data-cell="turn" aria-label=${tr('פעולה, משבצת {n}', { n: display })} @click=${(e: Event) => e.stopPropagation()}
      @change=${(e: Event) => this.fire('slot-change', { slot: { ...slot, turn: (e.target as HTMLSelectElement).value === 'on' ? 'on' : 'off' } })}>
      ${(['on', 'off'] as const).map((t) => html`<option value=${t} .selected=${live(t === now)} ?disabled=${t === 'on' && this.offOnly}>${turnWord(t)}</option>`)}
    </select></sw-field>`;
  }

  /** On a place: the mode and the temperature of its air conditioners; the fan speed is chosen in the slot's own panel. */
  private renderAir(slot: EditSlot, ro: boolean, a: NonNullable<ScheduleTableView['air']>) {
    const c = slot.climate ?? null, o = a.now?.climate ?? null;
    const set = (climate: ClimateWish | null) => this.fire('slot-change', { slot: { ...slot, turn: 'on', climate } });
    return html`<div class="val"><sw-field><select ?disabled=${ro} data-cell="air-mode" aria-label=${tr('מצב פעולה')} @change=${(e: Event) => set(withMode(c, (e.target as HTMLSelectElement).value))}>
        <option value="" .selected=${live(!c)}>${a.required ? tr('בחרו פעולה') : tr('ללא שינוי')}</option>
        ${choicesOf(o?.modes ?? [], o?.count ?? 0, c?.hvac_mode ?? null, (v) => climateWord('hvac', v)).map((x) => html`<option value=${x.value} .selected=${live(x.value === c?.hvac_mode)}>${x.label}</option>`)}
      </select></sw-field>${c && takesTemperature(c.hvac_mode)
        ? html`<input class="num" type="number" step=${o?.step ?? 1} min=${o?.min_temp ?? 5} max=${o?.max_temp ?? 35} ?disabled=${ro} data-cell="air-temperature" aria-label=${tr('טמפרטורה')} .value=${c.temperature === null ? '' : String(c.temperature)}
            @change=${(e: Event) => { const el = e.target as HTMLInputElement, temperature = typedTemperature(el.value, o); el.value = temperature === null ? '' : String(temperature); set({ ...c, temperature }); }} /><span class="unit">°</span>`
        : nothing}</div>`;
  }

  private setArg(slot: EditSlot, name: string, value: unknown) {
    const g = groupActions(slot.actions)[0];
    if (!g) return;
    const data = { ...g.data };
    if (value === undefined || value === '' || (typeof value === 'number' && Number.isNaN(value))) delete data[name];
    else data[name] = value;
    this.fire('slot-change', { slot: { ...slot, actions: setGroupAction(slot.actions, g, g.service, data) } });
  }

  private renderValue(slot: EditSlot, ro: boolean) {
    const g = groupActions(slot.actions)[0];
    if (!g) return html`<span class="unit">—</span>`;
    const d = g.data;
    const first = g.entities.find((e): e is string => !!e);
    const specs = (first ? this.meta.get(first) : undefined)?.actions.find((a) => a.service === g.service)?.args ?? [];
    const parts = [] as unknown[];
    for (const sp of specs) {
      const v = d[sp.name];
      if (sp.name === 'hvac_mode' && sp.choices?.length) {
        parts.push(html`<select ?disabled=${ro} aria-label=${tr('מצב פעולה')} @change=${(e: Event) => this.setArg(slot, 'hvac_mode', (e.target as HTMLSelectElement).value)}>
          ${sp.required ? nothing : html`<option value="" ?selected=${v === undefined}>${tr('ללא שינוי')}</option>`}
          ${sp.choices.map((c) => html`<option value=${c} ?selected=${v === c}>${HVAC_WORDS[c] ?? c}</option>`)}
        </select>`);
      } else if (sp.name === 'temperature') {
        parts.push(html`<input class="num" type="number" step="0.5" min=${sp.min ?? nothing} max=${sp.max ?? nothing} ?disabled=${ro} aria-label=${tr('טמפרטורה')} .value=${v === undefined ? '' : String(v)} @change=${(e: Event) => this.setArg(slot, 'temperature', (e.target as HTMLInputElement).value === '' ? undefined : Number((e.target as HTMLInputElement).value))} /><span class="unit">°</span>`);
      } else if (sp.name === 'brightness' || sp.name === 'brightness_pct') {
        if (sp.name === 'brightness_pct' && d.brightness_pct === undefined) continue; // the server lists both; the card writes "brightness"
        if (sp.name === 'brightness' && d.brightness_pct !== undefined) continue;
        const raw = sp.name === 'brightness';
        const pct = typeof v === 'number' ? (raw ? Math.round((v / 255) * 100) : v) : '';
        parts.push(html`<input class="num" type="number" min="1" max="100" placeholder=${tr('בהירות')} ?disabled=${ro} aria-label=${tr('בהירות באחוזים')} .value=${String(pct)} @change=${(e: Event) => {
          const t = (e.target as HTMLInputElement).value;
          this.setArg(slot, sp.name, t === '' ? undefined : raw ? Math.round((Math.min(100, Math.max(1, Number(t))) / 100) * 255) : Math.min(100, Math.max(1, Number(t))));
        }} /><span class="unit">%</span>`);
      } else if ((sp.name === 'position' || sp.name === 'tilt_position' || sp.name === 'percentage') && sp.type === 'int') {
        parts.push(html`<input class="num" type="number" min=${sp.min ?? 0} max=${sp.max ?? 100} ?disabled=${ro} aria-label=${sp.name === 'position' ? tr('מיקום') : sp.name === 'percentage' ? tr('עוצמה') : tr('הטיה')} .value=${v === undefined ? '' : String(v)} @change=${(e: Event) => this.setArg(slot, sp.name, (e.target as HTMLInputElement).value === '' ? undefined : Number((e.target as HTMLInputElement).value))} /><span class="unit">%</span>`);
      }
    }
    return parts.length ? html`<div class="val">${parts}</div>` : html`<span class="unit">—</span>`;
  }

  private renderRow(r: ReturnType<typeof tableRows>[number], display: number) {
    const slot = this.slots[r.index];
    const locked = this.lockedUids[slot.uid];
    const ro = this.readOnly || !!locked;
    const errs = this.errorsByUid[slot.uid] ?? [];
    const groups = groupActions(slot.actions);
    const g = groups[0];
    const first = g?.entities.find((e): e is string => !!e);
    const catalog = (first ? this.meta.get(first) : undefined)?.actions ?? [];
    const names = [...new Set(slot.actions.map((a) => (a.entity_id ? this.meta.get(a.entity_id)?.name ?? a.entity_id : tr('ללא התקן'))))];
    const pair = this.pairOf(r.index);
    const ce = this.cellError?.uid === slot.uid ? this.cellError : null;
    return html`<tr class="${slot.uid === this.selected ? 'sel' : ''} ${errs.length ? 'bad' : ''}" data-row=${slot.uid} tabindex="0" @click=${() => this.fire('slot-select', { uid: slot.uid })} @keydown=${activateKeydown(() => this.fire('slot-select', { uid: slot.uid }))}>
      <td class="n" title=${errs.map((e) => e.message).join(' · ')}>${errs.length ? html`<sw-icon name="warning" size="14" role="img" aria-label=${`${tr('משבצת {n}', { n: display })}: ${errs.map((e) => e.message).join(' · ')}`}></sw-icon>` : display}</td>
      <td data-label=${tr('משעה')}>
        <input class="t ${ce?.field === 'from' ? 'err' : ''}" data-cell="from" ?disabled=${ro} .value=${r.from} aria-label=${tr('משעה, משבצת {n}', { n: display })} @change=${(e: Event) => this.commit(slot, 'from', (e.target as HTMLInputElement).value)} @keydown=${(e: KeyboardEvent) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} @click=${(e: Event) => e.stopPropagation()} />
        ${ce?.field === 'from' ? html`<div class="msg" role="alert">${ce.message}</div>` : nothing}
      </td>
      <td data-label=${tr('עד שעה (סוף חלון)')}>
        <input class="t ${ce?.field === 'to' ? 'err' : ''}" data-cell="to" ?disabled=${ro} placeholder=${tr('ללא')} .value=${r.to} aria-label=${tr('עד שעה, משבצת {n}', { n: display })} @change=${(e: Event) => this.commit(slot, 'to', (e.target as HTMLInputElement).value)} @keydown=${(e: KeyboardEvent) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} @click=${(e: Event) => e.stopPropagation()} />
        ${ce?.field === 'to' ? html`<div class="msg" role="alert">${ce.message}</div>` : nothing}
      </td>
      <td class="act-cell" data-label=${tr('פעולה')}>
        ${locked
          ? html`<span class="chip lock"><sw-icon name="lock" size="12"></sw-icon>${g ? actionLabel({ service: g.service, data: g.data }) : tr('לא נתמך')}</span>`
          : this.onPlace ? this.renderTurn(slot, ro, display)
          : !g
            ? html`<span class="unit">${tr('בחרו פעולה')}</span>`
            : groups.length > 1
              ? html`<span class="chip">${tr('{n} פעולות', { n: groups.length })}</span>`
              : html`<select ?disabled=${ro || !catalog.length} data-cell="service" aria-label=${tr('פעולה, משבצת {n}', { n: display })} @click=${(e: Event) => e.stopPropagation()} @change=${(e: Event) => this.setService(slot, (e.target as HTMLSelectElement).value)}>
                  ${catalog.length ? nothing : html`<option selected>${actionLabel({ service: g.service, data: g.data })}</option>`}
                  ${catalog.filter((a) => !ADVANCED.has(a.service)).map((a) => html`<option value=${a.service} ?selected=${a.service === g.service}>${serviceWord(a.service, a.label)}</option>`)}
                  ${catalog.some((a) => ADVANCED.has(a.service)) ? html`<optgroup label=${tr('מתקדם')}>${catalog.filter((a) => ADVANCED.has(a.service)).map((a) => html`<option value=${a.service} ?selected=${a.service === g.service}>${serviceWord(a.service, a.label)}</option>`)}</optgroup>` : nothing}
                </select>`}
        ${pair !== null ? html`<span class="chip" title=${tr('משבצת כיבוי בסיום')}>${tr('כיבוי בסיום')}</span>` : nothing}
      </td>
      <td class="val-cell" data-label=${tr('ערך')} @click=${(e: Event) => e.stopPropagation()}>${this.onPlace && this.air && !locked && turnOf(slot) === 'on' ? this.renderAir(slot, ro, this.air) : groups.length === 1 && !locked ? this.renderValue(slot, ro) : html`<span class="unit">—</span>`}</td>
      <td class="who ents" data-label=${tr('התקנים')}>${this.onPlace || names.join(', ') || '—'}</td>
      <td class="next" data-label=${tr('הרצה הבאה')}>${this.nextByUid[slot.uid] ?? '—'}</td>
      <td class="acts">
        ${this.readOnly
          ? nothing
          : html`<div class="btns"><sw-button size="sm" variant="ghost" iconOnly icon="layers" label=${tr('שכפול משבצת {n}', { n: display })} @click=${(e: Event) => (e.stopPropagation(), this.fire('slot-duplicate', { uid: slot.uid }))}></sw-button>
              <sw-button size="sm" variant="ghost" iconOnly icon="trash" label=${tr('מחיקת משבצת {n}', { n: display })} @click=${(e: Event) => (e.stopPropagation(), this.fire('slot-delete', { uid: slot.uid }))}></sw-button></div>`}
      </td>
    </tr>`;
  }

  render() {
    const rows = tableRows(this.slots, this.sun, this.pairOf);
    return html`<div class="wrap"><table data-schedule-table>
        <thead>
          <tr>
            <th>#</th>
            <th>${tr('משעה')}</th>
            <th>${tr('עד שעה (סוף חלון)')}</th>
            <th>${tr('פעולה')}</th>
            <th>${tr('ערך')}</th>
            <th>${tr('התקנים')}</th>
            <th>${tr('הרצה הבאה')}</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          ${rows.length ? rows.map((r, i) => this.renderRow(r, i + 1)) : html`<tr><td colspan="8" class="empty" data-table-empty>${tr('אין משבצות עדיין.')}${this.readOnly ? '' : ` ${tr('"משבצת חדשה" מוסיפה את הראשונה.')}`}</td></tr>`}
        </tbody>
      </table></div>
      ${this.readOnly ? nothing : html`<div class="foot"><sw-button size="sm" icon="plus" data-table-add @click=${() => this.fire('slot-add')}>${tr('משבצת חדשה')}</sw-button></div>`}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'schedule-table-view': ScheduleTableView;
  }
}

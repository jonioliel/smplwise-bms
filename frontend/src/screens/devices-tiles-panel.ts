import { LitElement, html, css, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { repeat } from 'lit/directives/repeat.js';
import '../components/sw-drawer';
import '../components/sw-dialog';
import '../components/sw-button';
import '../components/sw-icon';
import '../components/sw-state-panel';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import './devices-bulk';
import type { IconName } from '../components/sw-icon';
import type { DevicesBulkDialog } from './devices-bulk';
import { canAnywhere, isApi } from '../api/session';
import { ApiError, describeError } from '../api/client';
import { subscribeHa, type HaEntity } from '../api/ha';
import { ALARM_HE, getDeviceItems, isDimmable, type DeviceItem, type DeviceItems, type DeviceRow, type ItemsScope, type TileKind } from '../api/devices';
import type { BulkKind } from '../api/device-bulk';
import { bidi, ltrNum } from '../i18n/bidi';
import { activityTag, ActivityPress } from '../components/device-activity-press';
import { ifDefined } from 'lit/directives/if-defined.js';
import { DeviceControls, deviceControlStyles, rowLabel } from './devices-controls';
import { activeOf } from '../api/device-commands';
import { lockAllQuestion, skippedText, splitLockAll } from './door-path-logic';
import { runCommand, type CommandPhase } from '../api/device-commands';
import { timeText, dayMonthText, dayTimeText } from '../api/day-format';
import { tr } from '../i18n/msg/devices';
import { counted } from '../i18n/core';

/** Which rows a segment shows: `active` = the tile's counted state (lit, on, open, running, playing, locked, armed). */
export type ItemsFilter = 'all' | 'active' | 'inactive' | 'unavailable';
export const ITEMS_FILTERS: ItemsFilter[] = ['all', 'active', 'inactive', 'unavailable'];

interface KindMeta {
  noun: string;
  /** one of it, where the noun names two kinds */
  one?: string;
  icon: IconName;
  /** "X פעילים" in the header, and the segment of the counted state. */
  active: string;
  inactive: string;
  unavailable: string;
  /** The "attention" segment comes first after "הכול": the counted state, or (locks) its opposite. */
  order: ItemsFilter[];
  /** Owner 2026-09-29: the master control - one smart on/off button (switches, lights, screens) or open / close
   * (covers); the words live in its aria-label and tooltip only. Climate has none; locks have lock-all (below). */
  master?: { on: BulkKind; off: BulkKind; onLabel: string; offLabel: string } | { open: BulkKind; close: BulkKind; openLabel: string; closeLabel: string };
  emptyHint: string;
}

/** Owner 2026-09-29: the tiles' panel wording per kind (the segmented filter: הכול / פעילים|פתוחים|לא נעולים / כבויים|סגורים|נעולים / לא זמינים). */
const KIND_META: Record<TileKind, KindMeta> = {
  lights: { noun: tr('גופי תאורה'), icon: 'light', active: tr('דולקים'), inactive: tr('כבויים'), unavailable: tr('לא זמינים'), order: ['all', 'active', 'inactive', 'unavailable'], master: { on: 'lights_on', off: 'lights_off', onLabel: tr('הדלק את כל התאורה'), offLabel: tr('כבה את כל התאורה') }, emptyHint: tr('גופי תאורה המשויכים לאזורים יופיעו כאן.') },
  switches: { noun: tr('מתגים'), icon: 'bolt', active: tr('פעילים'), inactive: tr('כבויים'), unavailable: tr('לא זמינים'), order: ['all', 'active', 'inactive', 'unavailable'], master: { on: 'switches_on', off: 'switches_off', onLabel: tr('הדלק את כל המתגים'), offLabel: tr('כבה את כל המתגים') }, emptyHint: tr('מתגים ודגלים המשויכים לאזורים יופיעו כאן.') },
  covers: { noun: tr('תריסים'), icon: 'layers', active: tr('פתוחים'), inactive: tr('סגורים'), unavailable: tr('לא זמינים'), order: ['all', 'active', 'inactive', 'unavailable'], master: { open: 'covers_open', close: 'covers_close', openLabel: tr('פתח את כל התריסים'), closeLabel: tr('סגור את כל התריסים') }, emptyHint: tr('תריסים, וילונות ושערים המשויכים לאזורים יופיעו כאן.') },
  climate: { noun: tr('התקני מיזוג'), icon: 'activity', active: tr('פעילים'), inactive: tr('כבויים'), unavailable: tr('לא זמינים'), order: ['all', 'active', 'inactive', 'unavailable'], emptyHint: tr('מזגנים, תרמוסטטים, מאווררים ומייבשים יופיעו כאן.') },
  heating: { noun: tr('התקני חימום'), icon: 'activity', active: tr('פעילים'), inactive: tr('כבויים'), unavailable: tr('לא זמינים'), order: ['all', 'active', 'inactive', 'unavailable'], emptyHint: tr('תרמוסטטים, משאבות חום וחימום תת־רצפתי יופיעו כאן.') },
  media: { noun: tr('מסכים ונגנים'), one: tr('מסך או נגן אחד'), icon: 'play', active: tr('דולקים'), inactive: tr('כבויים'), unavailable: tr('לא זמינים'), order: ['all', 'active', 'inactive', 'unavailable'], master: { on: 'screens_on', off: 'screens_off', onLabel: tr('הדלק את כל המסכים'), offLabel: tr('כבה את כל המסכים') }, emptyHint: tr('טלוויזיות, מקרנים ורמקולים יופיעו כאן.') },
  locks: { noun: tr('מנעולים'), icon: 'lock', active: tr('נעולים'), inactive: tr('לא נעולים'), unavailable: tr('לא זמינים'), order: ['all', 'inactive', 'active', 'unavailable'], emptyHint: tr('מנעולים המשויכים לאזורים יופיעו כאן.') },
  alarm: { noun: tr('לוחות אזעקה'), icon: 'shield', active: tr('דרוכים'), inactive: tr('מנוטרלים'), unavailable: tr('לא זמינים'), order: ['all', 'active', 'inactive', 'unavailable'], emptyHint: tr('לוח אזעקה המשויך לאזור יופיע כאן.') },
};

const SCOPE_WORD: Record<ItemsScope, string> = { building: tr('במבנה'), floor: tr('בקומה'), area: tr('באזור') };
/** "בקומה {name}" / "באזור {name}" as one text: the English word order needs the name inside the phrase. */
const scopeWhere = (scope: ItemsScope, name: string): string =>
  scope === 'floor' ? tr('בקומה {name}', { name }) : scope === 'area' ? tr('באזור {name}', { name }) : `${SCOPE_WORD[scope]} ${name}`;

function rowState(r: DeviceRow): Exclude<ItemsFilter, 'all'> {
  if (!r.available || r.state === 'unavailable' || r.state === null) return 'unavailable';
  if (r.kind === 'alarm') return r.armed ? 'active' : 'inactive';
  return r.active ? 'active' : 'inactive';
}

/** Why a row the user can see has no control (shown on hover and on tap). '' = it has controls. */
function readOnlyReason(r: DeviceItem, kind: TileKind, demo: boolean): string {
  if (kind === 'alarm') return tr('דריכה וניטרול נעשים במסך האזעקה');
  if (r.alarm_managed) return r.managed_label ?? tr('נשלט ממסך האזעקה');
  if (demo) return tr('נתוני הדגמה - אין שליטה בהתקנים');
  if (rowState(r) === 'unavailable') return tr('ההתקן לא זמין כרגע');
  if (r.door_class) return tr('דלת / שער - תנועה של מעבר, לקריאה בלבד כאן');
  if (!r.can_control) return kind === 'locks' ? tr('שליטה במנעולים דורשת הרשאת שליטה בישויות') : tr('אין לך הרשאת שליטה בהתקן הזה');
  if (r.domain === 'humidifier' && !(r.available_modes?.length || (r.target_humidity !== null && r.target_humidity !== undefined))) return tr('המייבש אינו מדווח על מצבים או יעד לחות');
  return '';
}

function demoRow(entity_id: string, name: string, area: [string, string, string, string], state: string, extra: Partial<DeviceItem> = {}): DeviceItem {
  const domain = entity_id.split('.')[0];
  const active = ['on', 'open', 'cool', 'playing', 'locked'].includes(state);
  return { entity_id, name, domain, device_class: null, state, available: true, fresh: true, active, icon: null, last_changed: '2026-09-14T07:05:00Z', can_control: false, area_id: area[0], area_name: area[1], floor_id: area[2], floor_name: area[3], ...extra };
}

const LOBBY: [string, string, string, string] = ['lobby', tr('לובי'), 'ground', tr('קרקע')];
const KITCHEN: [string, string, string, string] = ['kitchen', tr('מטבח'), 'ground', tr('קרקע')];
const OFFICE: [string, string, string, string] = ['office', tr('משרד'), 'first', tr('קומה 1')];

// i18n-keep-start: demo data: invented names, as the api demo stores
/** Demo mode (no server): the same numbers as the building screen's own demo tree. */
const DEMO_ROWS: Record<TileKind, DeviceItem[]> = {
  lights: [
    demoRow('light.lobby_1', 'תאורת לובי', LOBBY, 'on', { brightness_pct: 80 }),
    demoRow('light.lobby_2', 'ספוט כניסה', LOBBY, 'on', { brightness_pct: 40 }),
    demoRow('light.lobby_3', 'תאורת קבלה', LOBBY, 'on'),
    demoRow('light.lobby_4', 'תאורת מסדרון לובי ארוך במיוחד', LOBBY, 'off'),
    demoRow('light.kitchen_1', 'תאורת מטבח', KITCHEN, 'off'),
    demoRow('light.kitchen_2', 'פס לד מטבח', KITCHEN, 'off'),
    demoRow('light.office_1', 'תאורת משרד', OFFICE, 'off'),
    demoRow('light.office_2', 'מנורת שולחן', OFFICE, 'off'),
    demoRow('light.office_3', 'תאורת חלון', OFFICE, 'unavailable', { available: false }),
  ],
  switches: [
    demoRow('switch.lobby_sign', 'שלט מואר', LOBBY, 'on'),
    demoRow('switch.kitchen_boiler', 'דוד מים', KITCHEN, 'off'),
    demoRow('switch.loose', 'מתג ללא אזור', ['unassigned', 'ללא שיוך', 'unassigned', 'ללא שיוך'], 'off'),
  ],
  covers: [
    demoRow('cover.lobby', 'תריס לובי', LOBBY, 'open', { position: 70 }),
    demoRow('cover.kitchen', 'תריס מטבח', KITCHEN, 'closed', { position: 0 }),
    demoRow('cover.office_1', 'תריס משרד', OFFICE, 'open', { position: 100 }),
    demoRow('cover.office_2', 'וילון משרד', OFFICE, 'open', { position: 40 }),
  ],
  climate: [demoRow('climate.lobby', 'מזגן לובי', LOBBY, 'cool', { hvac_mode: 'cool', current_temperature: 24.5, target_temperature: 22 })],
  heating: [],
  media: [demoRow('media_player.kitchen_tv', 'מסך מטבח', KITCHEN, 'off')],
  locks: [demoRow('lock.lobby_door', 'דלת ראשית', LOBBY, 'locked', { kind: 'lock', locked: true })],
  alarm: [demoRow('alarm_control_panel.house', 'אזעקת הבניין', LOBBY, 'armed_home', { kind: 'alarm', armed: true })],
};
// i18n-keep-end

function demoItems(kind: TileKind, scope: ItemsScope, id: string, name: string, switches: 'typed' | 'all' = 'typed'): DeviceItems {
  // SWITCH-LIGHT-DIMMER-2331: "כל המפסקים" lists the switch.* rows with the lights (on/off only - no brightness control)
  const base = kind === 'lights' && switches === 'all' ? [...DEMO_ROWS.lights, ...DEMO_ROWS.switches.filter((r) => r.domain === 'switch')] : DEMO_ROWS[kind];
  const rows = base.filter((r) => scope === 'building' || (scope === 'floor' ? r.floor_id === id : r.area_id === id));
  const floors: DeviceItems['floors'] = [];
  for (const r of rows) {
    let f = floors.find((x) => x.floor_id === r.floor_id);
    if (!f) floors.push((f = { floor_id: r.floor_id ?? '', name: r.floor_name ?? '', level: null, areas: [] }));
    let a = f.areas.find((x) => x.area_id === r.area_id);
    if (!a) f.areas.push((a = { area_id: r.area_id, name: r.area_name, items: [] }));
    a.items.push(r);
  }
  const count = (s: Exclude<ItemsFilter, 'all'>) => rows.filter((r) => rowState(r) === s).length;
  return { kind, scope, id, name, floor_name: null, counts: { total: rows.length, active: count('active'), inactive: count('inactive'), unavailable: count('unavailable') }, floors, truncated: false, scoped: false, can_bulk: false };
}

/** When a row last changed: the time today, else a short date and time (the full instant in the title). */
export function changedAt(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const time = timeText(d);
  return d.toDateString() === now.toDateString() ? tr('השתנה ב־{time}', { time }) : tr('השתנה ב־{date} {time}', { date: dayMonthText(d), time });
}

/** How long the panel waits before refetching (review M4: pushes about listed rows patch them in place; a refetch is
 * only for an entity it does not list, a structure change or a reconnect). */
const REFRESH_MS = 1000;

function num(v: unknown): number | null {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
}

// The domain's own "on" lives in api/device-commands.ts since LAT1 (a power command confirms from the pushed state with it)
export { activeOf };

/** A listed row brought up to a pushed entity (review M4): the reported state and the attributes the panel shows. */
function patchRow(r: DeviceItem, e: HaEntity): DeviceItem {
  const s = e.state;
  const a = e.attributes ?? {};
  const out: DeviceItem = { ...r, state: s, available: e.available, last_changed: e.last_changed ?? r.last_changed, active: activeOf(r.domain, s) };
  if (r.domain === 'light') {
    const b = num(a.brightness);
    out.brightness_pct = s === 'on' && b !== null ? Math.max(0, Math.min(100, Math.round((b * 100) / 255))) : null;
  } else if (r.domain === 'cover') {
    out.position = num(a.current_position);
    out.tilt = num(a.current_tilt_position);
    out.moving = s === 'opening' || s === 'closing';
  } else if (r.domain === 'climate') {
    out.hvac_mode = s && s !== 'unavailable' && s !== 'unknown' ? s : null;
    out.hvac_action = typeof a.hvac_action === 'string' ? a.hvac_action : null;
    out.current_temperature = num(a.current_temperature);
    out.target_temperature = num(a.temperature);
  } else if (r.domain === 'media_player') {
    const v = num(a.volume_level);
    out.volume_pct = v === null ? null : Math.round(v * 100);
    out.muted = typeof a.is_volume_muted === 'boolean' ? a.is_volume_muted : null;
  } else if (r.domain === 'lock') {
    out.locked = s === 'locked';
  } else if (r.domain === 'alarm_control_panel') {
    out.armed = !['disarmed', 'unavailable', 'unknown', null].includes(s);
  }
  return out;
}

/**
 * The overview tiles' panel (owner 2026-09-29): a tile ("0/33 מתגים פעילים") opens every entity of its kind in the
 * scope - the building, or the floor / area whose chip was pressed - as a side drawer on a desktop and a bottom sheet
 * on a phone (sw-drawer `modal`: focus trapped, Escape closes, focus returns to the tile). A header with the counts, a
 * segmented filter, a search, the rows grouped floor › area with the reported state, the last change and the control
 * the row supports - the SAME controls as the area screen (devices-controls.ts: the existing action route, its
 * confirmation and rollback; cover movement arm-then-confirm; unlock only after this panel's own confirmation and only
 * with door.unlock). A bulk action at the top opens the existing confirmation dialog (devices-bulk-dialog), rendered
 * inside the drawer. A row the user may see but not control says why (hover and tap). Live: a state push about a row
 * (or a structure change) refetches, throttled - no polling. The alarm panels are listed with their state only;
 * arming and disarming live on the alarm screen (`#/security/alarm`).
 */
@customElement('devices-tiles-panel')
export class DevicesTilesPanel extends LitElement {
  @property({ type: Boolean, reflect: true }) open = false;
  @property() kind: TileKind = 'lights';
  @property() scope: ItemsScope = 'building';
  @property() scopeId = '';
  @property() scopeName = tr('המבנה');
  @property() filter: ItemsFilter = 'all';
  /** SWITCH-LIGHT-DIMMER-2331 (the synoptic floor lights popup): only these home-system areas of the scope (one of our floors stands for a
   * set of areas, services/xs-model matchFloors) - the rows, the counts and every bulk action (`only`) keep to them. null = the whole scope. */
  @property({ attribute: false }) areaFilter: string[] | null = null;
  /** "מפסקים בעמודת התאורה" (ui.xs syn_switches): `all` lists every switch.* with the lights and the lights actions reach them too. */
  @property() switches: 'typed' | 'all' = 'typed';
  /** Two labelled actions "הדלק הכל" / "כבה הכל" instead of the one smart master button (the floor lights popup). */
  @property({ type: Boolean }) pairedMaster = false;
  /** FLOOR-SUBAREAS-2850: the name of the sub-area that `areaFilter` stands for. No action on all of its devices is offered: the group actions reach a room, a
   * floor or the building, and an action on a sub-area is a row of its own. Each device is still operated by itself. */
  @property() subName = '';
  /** A heading of the opener's own (the floor lights popup: "תאורה · <floor>"); '' = the kind and the scope. */
  @property() headingText = '';
  /** BUILDING-SCOPE-CONTROL-2351: one building of a multi-building site - the list, its counts and every bulk action are cut to it by the
   * server (`building` on GET /devices/items and the bulk routes). '' = no building: every request exactly as before. */
  @property({ attribute: false }) building = '';
  /** BUILDING-SCOPE-CONTROL-2351: the site level of a multi-building site - the list shows the whole site, but a group action over every
   * building is not offered here (the reason, in the disabled control's tooltip); '' = the master control as before. */
  @property({ attribute: false }) bulkHold = '';
  @state() private data: DeviceItems | null = null;
  @state() private error = '';
  @state() private notFound = false;
  @state() private q = '';
  @state() private why: string | null = null; // the read-only row whose reason is shown (tap)
  @state() private unlocking: DeviceItem | null = null;
  /** Lock-all (owner 2026-09-29): the locks to lock, the dialog's step and each lock's outcome. Never unlock-all. */
  @state() private lockAll: { rows: DeviceItem[]; skipped: DeviceItem[]; step: 'confirm' | 'running' | 'done'; out: Record<string, CommandPhase> } | null = null;
  private ctl = new DeviceControls(this, () => this.changed());
  readonly press = new ActivityPress(this);
  private stop: (() => void) | null = null;
  private timer = 0;
  private loading = false;
  private again = false;
  private ids = new Set<string>();

  static styles = [
    deviceControlStyles,
    css`
      :host {
        display: contents;
      }
      .top {
        display: flex;
        flex-direction: column;
        gap: 10px;
        position: sticky;
        inset-block-start: -14px;
        z-index: 2;
        margin-block: -14px 0;
        padding-block: 14px 8px;
        background: var(--dv-surface-solid, var(--sw-surface));
      }
      /* R5-DEVICES-297: the filter segment reads at the base size, 40 px high; a press sinks the key.
         CR-CMP2-SEGMENTED-C-2450: it is sw-segmented and keeps its own form through the knobs - a bordered row of equal keys split by
         lines (no sunken track), the chosen key filled in the accent */
      sw-segmented.filter {
        --sw-seg-border: var(--sw-border-strong);
        --sw-seg-track: var(--sw-surface);
        --sw-seg-radius: var(--sw-r-md);
        --sw-seg-btn-radius: 0;
        --sw-seg-pad: 0;
        --sw-seg-gap: 0;
        --sw-seg-divider: 1px solid var(--sw-border-strong);
        --sw-seg-h: 40px;
        --sw-seg-key-pad: 6px;
        --sw-seg-fs: var(--sw-fs-base);
        --sw-seg-fw: var(--sw-fw-semibold);
        --sw-seg-fg: var(--sw-text);
        --sw-seg-on-bg: var(--sw-accent);
        --sw-seg-on-fg: var(--sw-text-inverse);
        --sw-seg-on-fw: var(--sw-fw-bold);
        --sw-seg-on-shadow: none;
      }
      sw-segmented.filter::part(track) {
        overflow: hidden;
      }
      sw-segmented.filter::part(key) {
        white-space: normal;
        font-variant-numeric: tabular-nums;
      }
      .search input:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: -2px;
      }
      .search {
        display: flex;
        align-items: center;
        gap: 6px;
        padding-inline: 10px;
        border: 1px solid var(--sw-border);
        border-radius: var(--sw-r-md);
        background: var(--sw-surface-2);
        color: var(--sw-text-3);
      }
      .search input {
        flex: 1;
        min-inline-size: 0;
        min-block-size: 36px;
        border: 0;
        background: transparent;
        color: var(--sw-text);
        font: inherit;
        font-size: var(--sw-fs-sm);
        outline: none;
      }
      .ctlbar {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .ctlbar sw-segmented.filter {
        flex: 1;
        min-inline-size: 0;
      }
      .master-group {
        display: flex;
        gap: 6px;
      }
      /* the master control: an icon-only 44 px button; filled = something is on (a press turns all off) */
      button.master {
        position: relative;
        flex: none;
        display: grid;
        place-items: center;
        inline-size: 44px;
        block-size: 44px;
        padding: 0;
        border: 2px solid var(--sw-accent);
        border-radius: 50%;
        background: transparent;
        color: var(--sw-accent);
        cursor: pointer;
        box-shadow: var(--sw-shadow-1);
        transition: transform var(--sw-t-fast) var(--sw-ease);
      }
      button.master:active:not(:disabled) {
        transform: scale(var(--sw-press-scale, 1));
      }
      button.master[data-state='on'],
      button.master[data-state='mixed'] {
        background: var(--sw-accent);
        color: var(--sw-text-inverse);
        box-shadow: var(--sw-shadow-primary, var(--sw-shadow-1));
      }
      button.master:disabled {
        opacity: 0.4;
        cursor: default;
      }
      button.master:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: 2px;
      }
      button.master .badge {
        position: absolute;
        inset-block-start: -4px;
        inset-inline-end: -4px;
        min-inline-size: 18px;
        block-size: 18px;
        padding-inline: 4px;
        box-sizing: border-box;
        border-radius: 999px;
        background: var(--sw-warning);
        color: var(--sw-text);
        font-size: var(--sw-fs-xs);
        font-weight: var(--sw-fw-bold);
        line-height: 18px;
        text-align: center;
        font-variant-numeric: tabular-nums;
      }
      .la-list {
        margin: 4px 0 0;
        padding-inline-start: 18px;
        max-block-size: 180px;
        overflow: auto;
        font-size: var(--sw-fs-sm);
      }
      .note {
        font-size: var(--sw-fs-xs);
        color: var(--sw-text-3);
      }
      a.alarm-link {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        min-block-size: 36px;
        color: var(--sw-accent-text, var(--sw-accent));
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-medium);
        text-decoration: none;
      }
      a.alarm-link:hover {
        text-decoration: underline;
      }
      .floor {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      /* R5-DEVICES-297: the floor is a heading, the area a sub-heading; rows are wells (no outline), a lit row a full lit field */
      .floor > h4 {
        margin: 10px 0 0;
        font-size: var(--sw-fs-lg);
        font-weight: var(--sw-fw-bold);
        color: var(--sw-heading, var(--sw-text));
        letter-spacing: -0.01em;
      }
      .area {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .area > h5 {
        margin: 4px 0 0;
        font-size: var(--sw-fs-base);
        font-weight: var(--sw-fw-semibold);
        color: var(--sw-text-2);
        display: flex;
        align-items: center;
        gap: 5px;
      }
      .row {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr) auto;
        align-items: center;
        gap: 4px 10px;
        min-block-size: 50px;
        padding: 8px 12px;
        border: 1px solid transparent;
        border-radius: var(--sw-r-md);
        background: var(--sw-surface-2);
      }
      .row.on {
        background: var(--sw-lit-soft, var(--sw-warning-soft));
      }
      .row.on .nm {
        font-weight: var(--sw-fw-bold);
        color: var(--sw-heading, var(--sw-text));
      }
      /* HOME polish (2026-10-10): a row's state change fades in; still under reduced motion */
      @media (prefers-reduced-motion: no-preference) {
        .row,
        .row > sw-icon,
        button.master {
          transition: background-color var(--sw-t-state) var(--sw-ease), border-color var(--sw-t-state) var(--sw-ease), color var(--sw-t-state) var(--sw-ease), opacity var(--sw-t-state) var(--sw-ease);
        }
      }
      .row.unavailable {
        opacity: 0.65;
      }
      .row > sw-icon {
        color: var(--sw-text-3);
      }
      .row.on > sw-icon {
        color: var(--sw-warning);
      }
      .row .txt {
        min-inline-size: 0;
      }
      .row .nm {
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        line-clamp: 2;
        overflow: hidden;
        overflow-wrap: anywhere;
        font-weight: var(--sw-fw-semibold);
        font-size: var(--sw-fs-md);
        line-height: 1.3;
      }
      .row .st {
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
        font-variant-numeric: tabular-nums;
      }
      .row .lc {
        color: var(--sw-text-3);
      }
      .row .end {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      button.ro {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        min-block-size: 32px;
        padding: 2px 8px;
        border: 1px dashed var(--sw-border-strong);
        border-radius: 999px;
        background: transparent;
        color: var(--sw-text-3);
        font: inherit;
        font-size: var(--sw-fs-xs);
        cursor: help;
        white-space: nowrap;
      }
      .why {
        grid-column: 1 / -1;
        font-size: var(--sw-fs-xs);
        color: var(--sw-text-2);
        background: var(--sw-surface-2);
        border-radius: var(--sw-r-sm);
        padding: 4px 8px;
      }
      .unlock-what {
        font-size: var(--sw-fs-sm);
      }
      .unlock-actions {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        padding-block-start: 8px;
      }
      /* touch: every control a 44 px target */
      @media (max-width: 767px), (pointer: coarse) {
        .search input {
          min-block-size: 44px;
        }
        sw-segmented.filter {
          --sw-seg-h: 44px;
        }
        .row sw-button {
          min-block-size: 44px;
        }
        .row sw-toggle {
          min-block-size: 44px;
          min-inline-size: 52px;
          justify-content: center;
        }
        .row input[type='range'].ctl-range {
          block-size: 44px;
        }
        .row .ctl-select {
          min-block-size: 44px;
        }
        button.ro,
        a.alarm-link {
          min-block-size: 44px;
        }
      }
    `,
  ];

  protected willUpdate(changed: PropertyValues<this>) {
    // BUILDING-SCOPE-CONTROL-2351: every row's control names the panel's building too (the server refuses a device of another building)
    if (changed.has('building')) this.ctl.building = this.building;
    if ((changed.has('open') || changed.has('kind') || changed.has('scope') || changed.has('scopeId') || changed.has('switches') || changed.has('building')) && this.open) {
      if (changed.has('kind') || changed.has('scope') || changed.has('scopeId') || changed.has('switches') || changed.has('building') || !this.data) {
        this.data = null;
        this.q = '';
        this.why = null;
      }
      this.error = '';
      this.notFound = false;
      void this.load();
    }
    if (changed.has('open')) {
      if (this.open) this.listen();
      else this.unlisten();
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.unlisten();
  }

  private listen() {
    if (this.stop || !isApi()) return;
    this.stop = subscribeHa(
      (m) => {
        if (m.type === 'entity_state_changed') {
          const id = m.entity.entity_id;
          // a row of this list: patched in place (review M4); a new entity of this kind may have entered the scope
          if (this.ids.has(id)) this.patch(m.entity);
          else if (this.domains().includes(id.split('.')[0])) this.schedule();
        } else if (m.type === 'structure_changed' || m.type === 'ha_sync_state') this.schedule();
      },
      (connected) => {
        if (connected) this.schedule(); // pushes sent while the socket was down are gone: catch up
      },
    );
  }

  private unlisten() {
    this.stop?.();
    this.stop = null;
    window.clearTimeout(this.timer);
    this.timer = 0;
  }

  /** A listed row follows a push without a refetch; the counts follow the rows. */
  private patch(e: HaEntity) {
    const d = this.data;
    if (!d) return;
    const floors = d.floors.map((f) => ({ ...f, areas: f.areas.map((a) => ({ ...a, items: a.items.map((r) => (r.entity_id === e.entity_id ? patchRow(r, e) : r)) })) }));
    const rows = floors.flatMap((f) => f.areas.flatMap((a) => a.items));
    const count = (s: Exclude<ItemsFilter, 'all'>) => rows.filter((r) => rowState(r) === s).length;
    this.data = d.truncated ? { ...d, floors } : { ...d, floors, counts: { total: rows.length, active: count('active'), inactive: count('inactive'), unavailable: count('unavailable') } };
  }

  /** A command of this panel ended: refetch (a caller without entity.state.read gets no push) and tell the screen
   * behind, whose counters may have changed too. */
  private changed() {
    this.schedule();
    this.dispatchEvent(new CustomEvent('panel-changed', { bubbles: true, composed: true }));
  }

  private domains(): string[] {
    return { lights: this.switches === 'all' ? ['light', 'switch'] : ['light'], switches: ['switch', 'input_boolean'], covers: ['cover'], climate: ['climate', 'fan', 'humidifier'], heating: ['climate'], media: ['media_player'], locks: ['lock'], alarm: ['alarm_control_panel'] }[this.kind];
  }

  /** Throttled like the building screen: one refetch per window while pushes keep coming, one more after. */
  private schedule() {
    if (this.timer) return;
    this.timer = window.setTimeout(() => {
      this.timer = 0;
      void this.load();
    }, REFRESH_MS);
  }

  private async load() {
    if (!isApi()) {
      this.data = demoItems(this.kind, this.scope, this.scopeId, this.scopeName, this.switches);
      return;
    }
    if (this.loading) {
      this.again = true;
      return;
    }
    this.loading = true;
    const want = `${this.kind}|${this.scope}|${this.scopeId}|${this.switches}|${this.building}`;
    try {
      const d = await getDeviceItems(this.kind, this.scope, this.scopeId, this.switches, this.building);
      if (want !== `${this.kind}|${this.scope}|${this.scopeId}|${this.switches}|${this.building}`) return;
      this.data = d;
      this.ids = new Set(d.floors.flatMap((f) => f.areas.flatMap((a) => a.items.map((r) => r.entity_id))));
      this.error = '';
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) this.notFound = true;
      else this.error = err instanceof ApiError && err.status === 403 ? tr('אין לך הרשאת צפייה בחשמל והתקנים.') : describeError(err);
    } finally {
      this.loading = false;
      if (this.again) {
        this.again = false;
        void this.load();
      }
    }
  }

  /** Review B1: a nested confirmation (unlock, lock-all, the bulk dialog) raises its own composed `close` - only the
   * drawer's own close event (target = the drawer) closes the panel. */
  private onDrawerClose = (e: Event) => {
    if (e.target !== e.currentTarget) return;
    this.close();
  };

  private close() {
    this.open = false;
    this.unlocking = null;
    this.dispatchEvent(new CustomEvent('panel-close', { bubbles: true, composed: true }));
  }

  private setFilter(f: ItemsFilter) {
    this.filter = f;
    this.dispatchEvent(new CustomEvent('panel-filter', { detail: f, bubbles: true, composed: true }));
  }

  private get bulkDialog(): DevicesBulkDialog | null {
    return this.renderRoot.querySelector('devices-bulk-dialog');
  }

  /** The data as the panel shows it: with an area filter, only those areas, and the counts of what is left. */
  private view(): DeviceItems | null {
    const d = this.data;
    if (!d || !this.areaFilter) return d;
    const keep = new Set(this.areaFilter);
    const floors = d.floors.map((f) => ({ ...f, areas: f.areas.filter((a) => keep.has(a.area_id)) })).filter((f) => f.areas.length);
    const rows = floors.flatMap((f) => f.areas.flatMap((a) => a.items));
    const count = (st: Exclude<ItemsFilter, 'all'>) => rows.filter((x) => rowState(x) === st).length;
    return { ...d, floors, counts: { total: rows.length, active: count('active'), inactive: count('inactive'), unavailable: count('unavailable') } };
  }

  /** "במבנה", or inside one building of a multi-building site "ב<building>" (the server's own name once the list loaded). */
  private buildingWord(): string {
    return this.building && this.data?.name ? tr('ב{name}', { name: this.data.name }) : tr('במבנה');
  }

  private heading(): string {
    if (this.headingText) return this.headingText;
    const m = KIND_META[this.kind];
    const where = this.scope === 'building' ? this.buildingWord() : scopeWhere(this.scope, this.data?.name ?? this.scopeName);
    return `${m.noun} ${where}${this.subName ? ` · ${this.subName}` : ''}`;
  }

  private subheading(): string {
    const d = this.view();
    if (!d) return '';
    const m = KIND_META[this.kind];
    const c = d.counts;
    return `${c.total === 1 && m.one ? m.one : counted(ltrNum(c.total), m.noun)} · ${counted(ltrNum(c.active), m.active)}${c.unavailable ? ` · ${counted(ltrNum(c.unavailable), m.unavailable)}` : ''}`;
  }

  render() {
    return html`<sw-drawer modal ?open=${this.open} heading=${this.heading()} subheading=${this.subheading()} data-tiles-panel=${this.kind} data-scope=${this.scope} @close=${this.onDrawerClose}>
      ${this.open ? this.renderBody() : nothing}
    </sw-drawer>`;
  }

  private renderBody() {
    const m = KIND_META[this.kind];
    if (this.notFound) return html`<sw-state-panel icon="grid" data-panel-state="not_found" state="empty" heading=${tr('הקומה או האזור לא נמצאו')} hint=${tr('ייתכן שהמבנה השתנה, או שאין בהם התקנים שבהרשאתך.')}></sw-state-panel>`;
    if (!this.data) {
      return this.error
        ? html`<sw-state-panel data-panel-state="error" state="error" heading=${tr('לא ניתן לטעון את הרשימה')} hint=${this.error} actionLabel=${tr('נסה שוב')} @action=${() => void this.load()}></sw-state-panel>`
        : html`<sw-state-panel state="loading"></sw-state-panel>`;
    }
    const d = this.view()!;
    const c = d.counts;
    const n: Record<ItemsFilter, number> = { all: c.total, active: c.active, inactive: c.inactive, unavailable: c.unavailable };
    const label: Record<ItemsFilter, string> = { all: tr('הכול'), active: m.active, inactive: m.inactive, unavailable: m.unavailable };
    const q = this.q.trim().toLowerCase();
    const match = (r: DeviceItem) => (this.filter === 'all' || rowState(r) === this.filter) && (!q || `${r.name} ${r.area_name} ${r.floor_name ?? ''} ${r.entity_id}`.toLowerCase().includes(q));
    const floors = d.floors
      .map((f) => ({ ...f, areas: f.areas.map((a) => ({ ...a, items: a.items.filter(match) })).filter((a) => a.items.length) }))
      .filter((f) => f.areas.length);
    const bulkOk = isApi() && !this.subName && !!m.master && d.can_bulk === true && canAnywhere('devices.control_bulk');
    const shown = floors.flatMap((f) => f.areas.flatMap((a) => a.items));
    const narrowed = this.filter !== 'all' || !!q || !!this.areaFilter;
    return html`<div class="top">
        ${this.kind === 'alarm' ? html`<a class="alarm-link" href="#/security/alarm" data-alarm-link @click=${(e: Event) => this.navigateAway(e, '/security/alarm')}><sw-icon name="shield" size=${15}></sw-icon>${tr('פתח במסך האזעקה')} ‹</a>` : nothing}
        <div class="ctlbar">
          <sw-segmented class="filter" block label=${tr('סינון')} value=${this.filter} @change=${(e: CustomEvent<SegmentedChange>) => this.setFilter(e.detail.value as ItemsFilter)}
            .options=${m.order.map((f) => ({ value: f, label: `${label[f]} (${ltrNum(n[f])})`, attrs: { 'data-filter': f } }))}></sw-segmented>
          ${bulkOk && this.bulkHold ? this.renderHeld() : bulkOk ? this.renderMaster(shown, narrowed, this.headingText ? this.scopeName : d.name) : this.pairedMaster && !this.subName && m.master && 'on' in m.master ? this.renderPairedOff() : nothing}
          ${this.kind === 'locks' && !this.subName ? this.renderLockAllButton(shown) : nothing}
        </div>
        <label class="search"><sw-icon name="search" size=${14}></sw-icon><input type="search" data-panel-search placeholder=${tr('חיפוש ב{noun}…', { noun: m.noun })} aria-label=${tr('חיפוש ב{noun}', { noun: m.noun })} .value=${this.q} @input=${(e: Event) => (this.q = (e.target as HTMLInputElement).value)} /></label>
      </div>
      ${!c.total
        ? html`<sw-state-panel icon="grid" data-panel-state="empty" state="empty" heading=${tr('אין {noun} {where}', { noun: m.noun, where: this.scope === 'building' ? this.buildingWord() : scopeWhere(this.scope, d.name) })} hint=${d.scoped ? tr('רק התקנים שהוצבו במפה של הקומות שבהרשאתך מופיעים כאן.') : m.emptyHint}></sw-state-panel>`
        : !floors.length
          ? html`<sw-state-panel icon="filter" data-panel-state="no_match" state="empty" heading=${tr('אין פריטים שמתאימים לסינון')} hint=${q ? tr('נסו חיפוש אחר, או בחרו "הכול".') : tr('בחרו "הכול" כדי לראות את כל הפריטים.')}></sw-state-panel>`
          : repeat(
              floors,
              (f) => f.floor_id,
              (f) => html`<section class="floor" data-panel-floor=${f.floor_id}>
                ${d.scope !== 'area' ? html`<h4>${bidi(f.name)}</h4>` : nothing}
                ${repeat(
                  f.areas,
                  (a) => a.area_id,
                  (a) => html`<div class="area" data-panel-area=${a.area_id}>
                    ${d.scope !== 'area' ? html`<h5><sw-icon name="home" size=${12}></sw-icon>${bidi(a.name)}</h5>` : nothing}
                    ${repeat(a.items, (r) => r.entity_id, (r) => this.renderRow(r))}
                  </div>`,
                )}
              </section>`,
            )}
      ${d.truncated ? html`<div class="note" data-panel-truncated>${tr('מוצגים 500 פריטים מתוך {total}; צמצמו בעזרת הסינון, החיפוש או קומה אחת.', { total: ltrNum(c.total) })}</div>` : nothing}
      ${bulkOk ? html`<devices-bulk-dialog .building=${this.building} @bulk-done=${() => this.changed()}></devices-bulk-dialog>` : nothing}
      ${this.kind === 'locks' ? html`${this.renderUnlockDialog()}${this.renderLockAllDialog()}` : nothing}`;
  }

  /** The master control (owner 2026-09-29): acts on the rows the panel shows (its scope, filter and search) through
   * the existing bulk flow - its confirmation dialog, its rules (only what the caller may control in bulk; a switch
   * unless an administrator protected it), batches, per-item result and audit. On / off: filled while any shown device is on
   * (a press turns them all off), outline when all are off (a press turns them all on), with a count badge when only
   * some are on. Covers: open all and close all. */
  private renderMaster(shown: DeviceItem[], narrowed: boolean, name: string) {
    const master = KIND_META[this.kind].master!;
    const only = narrowed ? shown.map((r) => r.entity_id) : undefined;
    // re-review M1: only the rows a bulk action would reach count (controllable, not excluded - for a switch: not protected
    // from group actions by an administrator); with none, the button is disabled and says why
    const avail = shown.filter((r) => rowState(r) !== 'unavailable' && r.can_control && !r.bulk_excluded);
    const on = avail.filter((r) => rowState(r) === 'active').length;
    // owner 2026-09-30: nothing about eligibility on the screen - the reason lives in the disabled button's tooltip only
    const none = this.kind === 'switches' ? tr('כל המתגים כאן מוגנים מפעולה קבוצתית - הגדרות ‹ חשמל והתקנים') : tr('אין כאן התקנים שאושרו לפעולה קבוצתית - הגדרות ‹ חשמל');
    const ask = (kind: BulkKind) => void this.bulkDialog?.show({ scope: this.scope, id: this.scope === 'building' ? '*' : this.scopeId, name, kind, only, ...(this.kind === 'lights' && this.switches === 'all' ? { switches: 'all' as const } : {}) });
    if ('open' in master) {
      return html`<div class="master-group" data-panel-master="covers">
        <button type="button" class="master" data-master=${master.open} aria-label=${avail.length ? master.openLabel : none} title=${avail.length ? master.openLabel : none} ?disabled=${!avail.length} @click=${() => ask(master.open)}><sw-icon name="coverOpen" size=${20}></sw-icon></button>
        <button type="button" class="master" data-master=${master.close} aria-label=${avail.length ? master.closeLabel : none} title=${avail.length ? master.closeLabel : none} ?disabled=${!avail.length} @click=${() => ask(master.close)}><sw-icon name="coverClose" size=${20}></sw-icon></button>
      </div>`;
    }
    if (this.pairedMaster) {
      // SWITCH-LIGHT-DIMMER-2331: the floor lights popup - two labelled actions; each opens the same confirmation (the count, then the result per device)
      const off = avail.length - on;
      return html`<div class="master-group paired" data-panel-master=${this.kind} data-paired>
        <sw-button size="sm" icon="power" data-master=${master.on} ?disabled=${!avail.length || !off} title=${avail.length ? master.onLabel : none} @click=${() => ask(master.on)}>${tr('הדלק הכל')}</sw-button>
        <sw-button size="sm" icon="power" variant="ghost" data-master=${master.off} ?disabled=${!avail.length || !on} title=${avail.length ? master.offLabel : none} @click=${() => ask(master.off)}>${tr('כבה הכל')}</sw-button>
      </div>`;
    }
    const state = on === 0 ? 'off' : on === avail.length ? 'on' : 'mixed';
    const words = !avail.length ? none : on ? master.offLabel : master.onLabel;
    return html`<button type="button" class="master" data-panel-master=${this.kind} data-master=${on ? master.off : master.on} data-state=${state} aria-pressed=${String(on > 0)}
      aria-label=${state === 'mixed' ? `${words} (${tr('{on} מתוך {total} פעילים', { on, total: avail.length })})` : words} title=${words} ?disabled=${!avail.length} @click=${() => ask(on ? master.off : master.on)}>
      <sw-icon name="power" size=${20}></sw-icon>${state === 'mixed' ? html`<span class="badge" data-master-badge aria-hidden="true">${ltrNum(on)}</span>` : nothing}
    </button>`;
  }

  /** BUILDING-SCOPE-CONTROL-2351: the site level of a multi-building site - the master control shown disabled, the reason in its tooltip
   * (the owner's rule: nothing about eligibility on the screen itself). The group actions live inside a building, and "כבה הכל" of the
   * site goes through its own dialog with the buildings checked. */
  private renderHeld() {
    return html`<button type="button" class="master" data-panel-master=${this.kind} data-panel-held aria-label=${this.bulkHold} title=${this.bulkHold} disabled><sw-icon name="power" size=${20}></sw-icon></button>`;
  }

  /** SWITCH-LIGHT-DIMMER-2331: the two labelled actions without bulk control here (the demo, or no devices.control_bulk in this scope):
   * shown disabled, the reason in the tooltip - the popup looks the same for everyone, nothing is offered that the server would refuse. */
  private renderPairedOff() {
    const why = !isApi() ? tr('נתוני הדגמה - אין שליטה בהתקנים') : tr('אין לך הרשאה לפעולות מרוכזות בהיקף הזה');
    return html`<div class="master-group paired" data-panel-master=${this.kind} data-paired data-paired-off>
      <sw-button size="sm" icon="power" disabled title=${why} data-master="lights_on">${tr('הדלק הכל')}</sw-button>
      <sw-button size="sm" icon="power" variant="ghost" disabled title=${why} data-master="lights_off">${tr('כבה הכל')}</sw-button>
    </div>`;
  }

  /** Re-review M3: leave the panel for another screen - the building screen replaces the panel's own history entry
   * (no Back queued behind the navigation that could land on the panel again). */
  private navigateAway(e: Event, path: string, params?: URLSearchParams) {
    e.preventDefault();
    this.open = false;
    this.dispatchEvent(new CustomEvent('panel-navigate', { detail: { path, params }, bubbles: true, composed: true }));
  }

  /** Lock-all (owner 2026-09-29; never unlock-all). A lock is not a bulk kind - CR-007 keeps locks out of the bulk
   * path entirely - so this is one confirmation for the shown unlocked locks the caller may control, then the
   * ordinary single-entity lock.lock action for each, ONE AT A TIME, each with its own result. */
  private renderLockAllButton(shown: DeviceItem[]) {
    const mine = shown.filter((r) => r.can_control && rowState(r) !== 'unavailable');
    if (!isApi() || !mine.length) return nothing;
    const { sendable: open, skipped } = splitLockAll(mine); // CR-033 D6: a WisKey door is never sent lock.lock
    const words = tr('נעל את כל המנעולים');
    return html`<button type="button" class="master" data-panel-master="locks" data-master="lock_all" aria-label=${open.length ? `${words} (${tr('{n} לא נעולים', { n: open.length })})` : `${words} - ${tr('כולם נעולים')}`} title=${words} ?disabled=${!open.length && !skipped.length}
      @click=${() => (this.lockAll = { rows: open, skipped, step: 'confirm', out: {} })}>
      <sw-icon name="lock" size=${20}></sw-icon>${open.length ? html`<span class="badge" aria-hidden="true">${ltrNum(open.length)}</span>` : nothing}
    </button>`;
  }

  private async runLockAll() {
    const la = this.lockAll;
    if (!la || la.step !== 'confirm') return;
    this.lockAll = { ...la, step: 'running' };
    for (const r of la.rows) {
      if (r.wiskey_door) continue; // defence in depth: the server refuses it too
      const key = `${r.entity_id}:lock`;
      await runCommand(key, 'lock', r.entity_id, 'lock.lock', {}, 'locked', (s) => {
        this.ctl.setCmd(key, s);
        if (this.lockAll) this.lockAll = { ...this.lockAll, out: { ...this.lockAll.out, [r.entity_id]: s.phase } };
      }, { label: tr('נעילה'), building: this.building });
    }
    if (this.lockAll) this.lockAll = { ...this.lockAll, step: 'done' };
    this.changed();
  }

  private renderLockAllDialog() {
    const la = this.lockAll;
    if (!la) return html`<sw-dialog data-lock-all-dialog="closed"></sw-dialog>`;
    const word: Record<CommandPhase, string> = { pending: tr('ממתין לאישור'), confirmed: tr('ננעל'), sent: tr('נשלח'), rolled_back: tr('לא ננעל') };
    const done = Object.values(la.out).filter((x) => x === 'confirmed').length;
    return html`<sw-dialog open ?locked=${la.step === 'running'} data-lock-all-dialog=${la.step} heading=${tr('נעילת מנעולים')} subheading=${tr('כל מנעול ננעל בפעולה נפרדת, אחד אחרי השני')} @close=${() => la.step !== 'running' && (this.lockAll = null)}>
      <div class="unlock-what" data-lock-all-question>${la.step === 'confirm' ? lockAllQuestion(la.rows.length, la.skipped.length) : tr('ננעלו {done} מתוך {total}', { done, total: la.rows.length })}</div>
      ${la.skipped.length ? html`<div class="unlock-what" data-lock-all-skipped role="note">${skippedText(la.skipped.length)}<ul class="la-list">${la.skipped.map((r) => html`<li data-lock-all-item=${r.entity_id} data-outcome="not_relevant">${bidi(r.name)} <span class="note">· ${bidi(r.area_name)} · ${tr('לא רלוונטי')}</span></li>`)}</ul></div>` : nothing}
      <details ?open=${la.step !== 'confirm'}><summary>${tr('רשימת המנעולים')}</summary>
        <ul class="la-list">${la.rows.map((r) => html`<li data-lock-all-item=${r.entity_id} data-outcome=${la.out[r.entity_id] ?? ''}>${bidi(r.name)} <span class="note">· ${bidi(r.area_name)}${la.out[r.entity_id] ? ` · ${word[la.out[r.entity_id]]}` : ''}</span></li>`)}</ul>
      </details>
      <div class="unlock-actions">
        ${la.step === 'confirm'
          ? html`<sw-button data-lock-all-cancel autofocus @click=${() => (this.lockAll = null)}>${tr('ביטול')}</sw-button>
              ${la.rows.length ? html`<sw-button data-lock-all-confirm variant="primary" icon="lock" @click=${() => void this.runLockAll()}>${tr('נעל ({n})', { n: ltrNum(la.rows.length) })}</sw-button>` : nothing}`
          : html`<sw-button data-lock-all-close ?disabled=${la.step === 'running'} @click=${() => (this.lockAll = null)}>${tr('סגור')}</sw-button>`}
      </div>
    </sw-dialog>`;
  }

  private renderRow(reported: DeviceItem) {
    // LAT1: a light / switch row follows the tap at once (the power target while pending or just confirmed); a rollback restores the report
    const r = this.kind === 'lights' || this.kind === 'switches' ? this.ctl.shownRow(reported) : reported;
    const st = rowState(r);
    const reason = readOnlyReason(r, this.kind, !isApi());
    const controllable = !reason;
    const on = st === 'active' && this.kind !== 'locks' && this.kind !== 'alarm';
    const m = KIND_META[this.kind];
    const icon: IconName = this.kind === 'locks' ? (r.locked ? 'lock' : 'unlock') : m.icon;
    const stateText = this.kind === 'alarm' ? (st === 'unavailable' ? tr('לא זמין') : (ALARM_HE[r.state ?? ''] ?? r.state ?? tr('לא ידוע'))) : this.kind === 'locks' ? (st === 'unavailable' ? tr('לא זמין') : r.locked ? tr('נעול') : r.state === 'unlocked' ? tr('לא נעול') : (r.state ?? tr('לא ידוע'))) : (this.kind === 'climate' || this.kind === 'heating') && r.domain === 'climate' && st !== 'unavailable' ? `${rowLabel(r)}${r.current_temperature !== null && r.current_temperature !== undefined ? ` · ${ltrNum(r.current_temperature)}°` : ''}${r.target_temperature !== null && r.target_temperature !== undefined ? ` · ${tr('יעד {temp}°', { temp: ltrNum(r.target_temperature) })}` : ''}` : rowLabel(r);
    const toggleKinds = this.kind === 'lights' || this.kind === 'switches';
    const dimmable = this.kind === 'lights' && isDimmable(r) && (on || this.ctl.live<boolean>(r.entity_id, 'power') === true);
    return html`<div class=${classMap({ row: true, on, unavailable: st === 'unavailable', pending: controllable && this.ctl.rowPendingVisible(r.entity_id) })}
      data-entity=${r.entity_id} data-activity=${ifDefined(activityTag(r, stateText))} data-state=${st} ?data-can-control=${controllable}>
      <sw-icon .name=${icon} size=${16}></sw-icon>
      <div class="txt">
        <div class="nm" title=${r.name}>${bidi(r.name)}</div>
        <div class="st"><span data-row-state>${stateText}</span>${r.last_changed ? html` · <span class="lc" data-last-changed title=${dayTimeText(new Date(r.last_changed), { seconds: true })}>${changedAt(r.last_changed)}</span>` : nothing}</div>
      </div>
      <div class="end">
        ${controllable && toggleKinds ? this.ctl.renderPowerToggle(r) : nothing}
        ${controllable && this.kind === 'locks' ? this.ctl.renderLockControls(r, (row) => (this.unlocking = row as DeviceItem)) : nothing}
        ${!controllable
          ? html`<button type="button" class="ro" data-readonly title=${reason} aria-expanded=${String(this.why === r.entity_id)} aria-label=${tr('לקריאה בלבד: {reason}', { reason })} @click=${() => (this.why = this.why === r.entity_id ? null : r.entity_id)}><sw-icon name="info" size=${12}></sw-icon>${tr('לקריאה בלבד')}</button>`
          : nothing}
      </div>
      ${!controllable && this.why === r.entity_id ? html`<div class="why" data-readonly-why role="note">${reason}</div>` : nothing}
      ${controllable && dimmable ? this.ctl.renderBrightnessSlider(r) : nothing}
      ${controllable && this.kind === 'covers' ? this.ctl.renderCoverControls(r) : nothing}
      ${controllable && (this.kind === 'climate' || this.kind === 'heating') ? this.ctl.renderClimateControls(r) : nothing}
      ${controllable && this.kind === 'media' ? this.ctl.renderMediaControls(r) : nothing}
      ${controllable ? this.ctl.renderCmdStatus(r.entity_id) : nothing}
    </div>`;
  }

  /** Unlock is never one tap: this dialog names the lock and its place, focus starts on "ביטול", and only its confirm
   * button sends lock.unlock (with the confirmation grant; the server still requires door.unlock). */
  private renderUnlockDialog() {
    const r = this.unlocking;
    if (!r) return html`<sw-dialog data-unlock-dialog="closed"></sw-dialog>`;
    return html`<sw-dialog open data-unlock-dialog="open" heading=${tr('פתיחת מנעול')} subheading=${`${r.name} · ${r.area_name}`} @close=${() => (this.unlocking = null)}>
      <div class="unlock-what">${tr('לפתוח את')} <b>${bidi(r.name)}</b> (${bidi(r.area_name)})? ${tr('הדלת תישאר לא נעולה עד שתינעל שוב.')}</div>
      <div class="unlock-actions">
        <sw-button data-unlock-cancel autofocus @click=${() => (this.unlocking = null)}>${tr('ביטול')}</sw-button>
        <sw-button data-unlock-confirm variant="danger" icon="unlock" @click=${() => {
          const row = this.unlocking;
          this.unlocking = null;
          if (row) this.ctl.runUnlock(row);
        }}>${tr('פתח את המנעול')}</sw-button>
      </div>
    </sw-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'devices-tiles-panel': DevicesTilesPanel;
  }
}

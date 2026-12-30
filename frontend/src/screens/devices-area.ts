import { LitElement, html, css, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { repeat } from 'lit/directives/repeat.js';
import '../components/sw-page';
import './devices-area-nav';
import '../components/sw-card';
import '../components/sw-badge';
import '../components/sw-chip';
import '../components/sw-icon';
import '../components/sw-state-panel';
import '../components/sw-toggle';
import '../components/sw-button';
import '../components/sw-dialog';
import '../components/sw-pager';
import './devices-media-card';
import type { StateKind } from '../components/sw-badge';
import type { IconName } from '../components/sw-icon';
import { can, canAnywhere, isApi } from '../api/session';
import { ApiError, describeError } from '../api/client';
import { fmtTime, subscribeHa, type HaSyncState } from '../api/ha';
import { productSettings } from '../api/prefs';
import { ALARM_HE, assignEntityArea, CARD_EMPTY, CARD_IDS, climateWord, HVAC_ACTION_HE, getDevicesArea, getDevicesTree, getEntityRows, type CardId, type DeviceArea, type DeviceAreaDetail, type DeviceCard, type DeviceRow, type DeviceTree, type EntityRow, isDimmable } from '../api/devices';
import { AREA_DESIGN_KEY, AREA_DESIGN_LABEL, AREA_DESIGNS, mainSlotOf, mainStrip, PERSONALIZE_PERMISSION, resolveAreaDesign, SECTION_BULK, sectionBulkActions, type AreaDesign, type BulkLook } from './devices-area-design';
import type { BulkKind } from '../api/device-bulk';
// CR-G1-HOME-AREA-2440 (06:DUP-10): the shared pieces come from devices-shared.ts (this screen no longer pulls in the home module for them)
import { alarmTone, areaEntityIds, FIT_MIN_WIDTH, fitStep, Memo2, presenceWho, REFRESH_WINDOW_MS, ReloadThrottle, routeDevicePush, rowIndexOf, scrollParentOf, sensorValueText, SKELETON_CSS, STRUCTURE_FLASH_MS, withConnected, type RowIndex } from './devices-shared';
import './devices-bulk';
import { whenScreen } from '../shell/lazy-screens';
import type { PlaceRename } from './place-rename'; // RENAME-PLACES-2860: its own chunk, fetched when it is asked for
import './devices-camera-card';
import type { BulkRequest, DevicesBulkDialog } from './devices-bulk';
import { bidi, ltrNum } from '../i18n/bidi';
import { entityLabel } from '../i18n/entity-label';
import { applyDevicesPrefs, DEVICES_PREFS_DEFAULT, devicesStyleTokens, loadDevicesPrefs, type DevicesPrefs } from './devices-style';
import { isCameraSource } from '../api/camera-card';
import { DevicesLayoutController, shownEntities, TILE_COLS, titleOf, type MeasuredGrid, type TileEntry } from './devices-layout';
import { CARD_TYPES, isCardType, type AreaEntity } from './devices-layout-cards';
import { activityTag, ActivityPress } from '../components/device-activity-press';
import { ifDefined } from 'lit/directives/if-defined.js';
import { deg, DeviceControls, deviceControlStyles, EQUIPMENT_DOMAINS, rowLabel } from './devices-controls';
import { SkinController, hueOf } from '../design/skin';
import { bubbleAreaStyles, renderBubblePill, renderBubbleSensorTile, renderBubbleSep, renderBubbleSheetBody, sectionIcon } from './devices-area-bubble';
import { mapHrefForArea } from '../api/plan-links';
import './explore-floor-map';
import './area-quick-sheet'; // AREAPOPUP-297: a neighbouring area pressed on the plan card opens its quick-control pop-up
import { pressTarget, type QuickMode } from './area-quick-logic';
import { loadHomeScreen, type DesktopArea } from '../api/home-screen';
import { getAreaPresence, type AreaPresence } from '../api/building-presence'; // AREA-PRESENCE-LINE-2351: the area's presence line
import { areaLineView, POLL_MS as PRESENCE_POLL_MS } from '../api/building-presence-logic';
import { BP } from '../i18n/building-presence';
import { LongListsController } from '../api/long-lists';
import { CamTrim, bandRange, camMode, firstRowPx, pageOf, pagedCameras, phoneSlotPage, slotsPerPage, spanRows, swipeArms, type CamMode, type PathNode } from './area-cam-pages';
import { stepPage, swipeStep } from './wall-paging';
import { tr } from '../i18n/msg/devices';
import { FrameCoalescer } from '../components/frame-coalescer';
import { canOpen } from '../shell/can-open';

export { rowLabel };

/** CR-007 slice 4: a cover of these device classes is a passage, not a shutter - read-only wherever the covers card
 * renders it (device-class-aware wording/icon, `can_control` already false server-side). */
const DOOR_COVER_LABELS: Record<string, string> = { door: tr('דלת'), garage: tr('דלת מוסך'), gate: tr('שער') };
const COVER_CLASS_LABEL: Record<string, string> = { shutter: tr('תריס גלילה'), blind: tr('תריס'), curtain: tr('וילון'), awning: tr('סוכך'), window: tr('חלון') };
const COVER_CLASS_ICON: Record<string, IconName> = { door: 'lock', garage: 'lock', gate: 'lock' };
/** CR-007 slice 4: the sensors card grouped by device class, compact (services/devices.py SENSOR_GROUP_CLASSES). */
const SENSOR_GROUP_LABELS: Record<string, string> = { temperature: tr('טמפרטורה'), humidity: tr('לחות'), power: tr('חשמל / אנרגיה'), illuminance: tr('תאורה סביבתית'), co2: 'CO2', battery: tr('סוללה'), other: tr('אחר') };
const SENSOR_GROUP_ORDER = ['temperature', 'humidity', 'power', 'illuminance', 'co2', 'battery'];

/** NOSCROLL-1366-2437: from this size (outside the layout editor) the area's cards region never scrolls; it pages (measureBands). */
const BANDS_MQ = '(min-width: 1024px) and (min-height: 560px)';

/** The cards whose devices are two-up tiles (the others are full-width rows). */
const TILE_CARDS = new Set<CardId>(['lighting', 'switches', 'sensors']);

const CARD_ICON: Record<CardId, IconName> = { lighting: 'light', switches: 'bolt', climate: 'activity', heating: 'activity', covers: 'layers', security: 'shield', media: 'play', sensors: 'sensor' };

/** Owner decisions 2026-09-30 (area redesign; mockup docs/design/mockups/home/index.html): the two directions of the automatic
 * layout - "tiles" (section cards in columns, dense tiles) and "sections" (one section after the other, title at the side, the
 * sensors beside them) - the security strip, the main sensors strip and the sections' bulk button. A stored layout (the grid)
 * still wins: every rule here is for `.grid:not(.lay-grid)` or for the elements themselves. Declared after the glass rules. */
const AREA_DESIGN = css`
  /* a tighter page: the header, the room tabs, the security strip and the sections sit closer */
  sw-page {
    gap: 8px;
  }
  /* AREA-PRESENCE-LINE-2351: the presence line - one quiet line, fixed height, never wraps (a long list ends in an ellipsis; the full
     list is the tooltip). Green only while someone is there. */
  .pres-line {
    display: flex;
    align-items: center;
    gap: 6px;
    min-inline-size: 0;
    block-size: 28px;
    padding-inline: 4px;
    color: var(--sw-text-2);
    font-size: var(--sw-fs-sm);
    white-space: nowrap;
    overflow: hidden;
  }
  .pres-line sw-icon {
    flex: none;
    color: var(--sw-text-3);
  }
  .pres-line[data-tone='ok'] sw-icon,
  .pres-line[data-tone='ok'] b {
    color: var(--sw-success-text);
  }
  .pres-lbl {
    flex: none;
    color: var(--sw-text-2);
  }
  .pres-sep {
    flex: none;
    color: var(--sw-text-3);
  }
  .pres-line b {
    flex: none;
    color: var(--sw-text);
    font-weight: var(--sw-fw-semibold);
  }
  .pres-who {
    min-inline-size: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--sw-text);
  }
  /* HOMEFABLE-297: the security strip is the one dark-ink line of the screen - a label in the heading ink, chips as filled wells */
  .sec-strip {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 8px;
    padding: 10px 14px;
    border: 1px solid var(--sw-border);
    border-radius: var(--sw-r-lg);
    background: var(--sw-surface);
    box-shadow: var(--sw-shadow-1);
  }
  .sec-lbl {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-inline-end: 6px;
    color: var(--sw-heading);
    font-size: var(--sw-fs-md);
    font-weight: var(--sw-fw-bold);
    letter-spacing: -0.01em;
  }
  .sec-lbl sw-icon {
    color: var(--sw-accent);
  }
  .sec-chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-block-size: 28px;
    padding: 3px 11px;
    border: 1px solid transparent;
    border-radius: var(--sw-r-pill);
    background: var(--sw-surface-2);
    color: var(--sw-text-2);
    font-size: var(--sw-fs-sm);
    text-decoration: none;
    white-space: nowrap;
  }
  .sec-chip b {
    color: var(--sw-text);
    font-weight: var(--sw-fw-medium);
    /* WIDGETBREAK-297: a long or unbreakable device name ends in an ellipsis inside the chip (the full name is the tooltip) */
    min-inline-size: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .sec-chip {
    max-inline-size: 100%;
    box-sizing: border-box;
  }
  .sec-chip span {
    flex: none;
  }
  .sec-chip.ok span {
    color: var(--sw-success-text);
    font-weight: var(--sw-fw-medium);
  }
  .sec-chip.warn span {
    color: var(--sw-warning-text);
    font-weight: var(--sw-fw-medium);
  }
  .sec-chip.bad span {
    color: var(--sw-danger-text);
    font-weight: var(--sw-fw-semibold);
  }
  .sec-chip.off {
    opacity: 0.6;
  }
  a.sec-chip:hover {
    background: var(--sw-surface-3);
  }
  a.sec-chip:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: 1px;
  }
  /* the main sensors strip and its fold */
  .main-sensors {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }
  .msens {
    display: flex;
    align-items: center;
    gap: 10px;
    min-inline-size: 0;
    padding: 8px 12px;
    border: 1px solid transparent;
    border-radius: var(--sw-r-md);
    background: var(--sw-surface-2);
  }
  .msens sw-icon {
    flex: none;
    color: var(--sw-accent);
  }
  .msens.hot {
    background: var(--sw-warning-soft);
    border-color: transparent;
  }
  .msens.unavailable {
    opacity: 0.6;
  }
  .msens .mv {
    display: flex;
    flex-direction: column;
    min-inline-size: 0;
    line-height: 1.2;
  }
  .msens .mv b {
    font-size: var(--sw-fs-xl);
    font-weight: 800;
    letter-spacing: -0.02em;
    color: var(--sw-heading);
    font-variant-numeric: tabular-nums;
  }
  .msens .mv span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--sw-text-3);
    font-size: var(--sw-fs-xs);
  }
  .more-sens {
    inline-size: 100%;
    margin-block-start: 6px;
    padding: 5px 10px;
    border: 1px dashed var(--sw-border-strong);
    border-radius: var(--sw-r-sm);
    background: transparent;
    color: var(--sw-accent-text);
    font: inherit;
    font-size: var(--sw-fs-xs);
    cursor: pointer;
  }
  .more-sens:hover {
    background: var(--sw-hover-wash);
    border-color: var(--sw-accent);
  }
  .more-sens:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: 1px;
  }
  .more-sens + .sensor-groups {
    margin-block-start: 8px;
  }
  .sec-bulk {
    display: inline-flex;
    gap: 6px;
  }
  .design-personal label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: var(--sw-fs-xs);
    color: var(--sw-text-2);
  }
  .design-personal select {
    font: inherit;
    font-size: var(--sw-fs-xs);
    padding: 3px 6px;
    border: 1px solid var(--sw-border-strong);
    border-radius: var(--sw-r-xs);
    background: var(--sw-surface);
    color: var(--sw-text);
  }
  /* dense tiles: icon, name and state on the start side, the switch at the end - one short row; a slider or a status line
     takes the whole row under it */
  .tile {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    grid-template-areas: 'ic nm tg' 'ic st tg';
    column-gap: 10px;
    row-gap: 0;
    align-items: center;
    min-block-size: 50px;
    padding: 7px 11px;
  }
  .tile .t {
    display: contents;
  }
  .tile .t > sw-icon {
    grid-area: ic;
  }
  /* HOME polish (2026-10-10): a device's name may take two lines before the ellipsis (the dense tile cut "תאורה אולם ספור…") */
  .tile .t > span {
    grid-area: nm;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
    overflow-wrap: anywhere;
    white-space: normal;
    line-height: 1.25;
    font-weight: var(--sw-fw-semibold);
    font-size: var(--sw-fs-base);
    color: var(--sw-heading);
  }
  .tile .t > sw-toggle {
    grid-area: tg;
    margin-inline-start: 0;
  }
  .tile .s {
    grid-area: st;
  }
  .tile > :not(.t):not(.s) {
    grid-column: 1 / -1;
  }
  .rows {
    gap: 4px;
  }
  .row {
    padding: 6px 9px;
    row-gap: 2px;
  }
  .row .v.big {
    font-size: var(--sw-fs-lg);
  }
  .tiles {
    gap: 6px;
  }
  /* compact controls: the buttons and the slider share one line; a brightness slider is a thin line under its tile */
  .ctl-row {
    gap: 4px;
  }
  .ctl-row input[type='range'].ctl-range {
    flex: 1 1 90px;
    inline-size: auto;
    min-inline-size: 90px;
    margin: 0;
  }
  .tile input[type='range'].ctl-range {
    margin: 0;
    block-size: 14px;
  }
  .row .d {
    gap: 4px 8px;
  }
  /* the section's header has "פתח" / "סגור" now (with the confirmation): the group control keeps only what it adds -
     stop all and the position for all - on one short line */
  :host([data-area-design]) .grid:not(.lay-grid) .cover-group {
    padding: 4px 8px;
    margin-block-end: 4px;
  }
  :host([data-area-design]) .grid:not(.lay-grid) .cover-group .lbl,
  :host([data-area-design]) .grid:not(.lay-grid) .cover-group [data-cover-group-kind='covers_open'],
  :host([data-area-design]) .grid:not(.lay-grid) .cover-group [data-cover-group-kind='covers_close'] {
    display: none;
  }
  /* tiles: section cards flow in columns (top to bottom, then the next column) */
  :host([data-area-design='tiles']) .grid:not(.lay-grid) {
    display: block;
    column-width: 360px;
    column-gap: 12px;
  }
  /* the dense direction: a position bar repeats what the slider under it already shows */
  :host([data-area-design]) .grid:not(.lay-grid) .row .bar {
    display: none;
  }
  :host([data-area-design='tiles']) .grid:not(.lay-grid) > sw-card {
    display: block;
    break-inside: avoid;
    margin-block-end: 12px;
    padding: 12px 14px 14px;
  }
  :host([data-area-design='tiles']) .grid:not(.lay-grid) > sw-card > header {
    margin-block-end: 10px;
  }
  /* PRE-GATE-2350: the tiles design's own card padding (2026-10-28) outweighed the compact density's sw-card rule, so
     devices.density = compact no longer tightened the area cards of the default design; compact wins again here */
  :host([data-area-design='tiles'][data-devices-density='compact']) .grid:not(.lay-grid) > sw-card {
    padding: 10px;
  }
  /* sections: one section after the other, its title at the side; the sensors card stands beside them */
  :host([data-area-design='sections']) .grid:not(.lay-grid) {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 264px;
    grid-auto-flow: row dense;
    gap: 8px 12px;
    align-items: start;
  }
  :host([data-area-design='sections']) .grid:not(.lay-grid) > sw-card {
    grid-column: 1;
    padding: 10px 14px;
  }
  :host([data-area-design='sections']) .grid:not(.lay-grid) > sw-card[data-card='sensors'],
  :host([data-area-design='sections']) .grid:not(.lay-grid) > sw-card[data-card='media'] {
    grid-column: 2;
    grid-row: span 2;
    display: block;
  }
  :host([data-area-design='sections']) .grid:not(.lay-grid) > sw-card:not([data-card='sensors']) .tiles {
    grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  }
  :host([data-area-design='sections']) .grid:not(.lay-grid) > sw-card:not([data-card='sensors']):not([data-card='media']) .rows {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(330px, 1fr));
    gap: 6px;
  }
  :host([data-area-design='sections']) .grid:not(.lay-grid) > sw-card .cover-group {
    grid-column: 1 / -1;
  }
  /* FIXTURE-SPECS-2405: in the sections direction the title column is 110-140 px (sw-card [row]); since "הדלק הכל" joined "כבה הכל"
     (ALLON, 2026-10-10) the two keys side by side (about 176 px) ran into the section's first tiles. They wrap inside the column. */
  :host([data-area-design='sections']) .grid:not(.lay-grid) > sw-card .sec-bulk {
    flex-wrap: wrap;
    max-inline-size: 100%;
  }
  /* NOSCROLL-1366-2437: the cards region (measureBands). Below BANDS_MQ, and in the layout editor, it is transparent and the page scrolls
     as before. From there the page takes the screen's height and the region the room left under the header; it clips (a card's
     shadow keeps 12 px of room), the grid moves up to the page's first card, and the cards of the other pages are hidden. */
  .fitbox {
    display: contents;
  }
  @media (min-width: 1024px) and (min-height: 560px) {
    :host([data-pages]) sw-page {
      block-size: 100%;
    }
    :host([data-pages]) .fitbox {
      display: block;
      flex: 1 1 auto;
      min-block-size: 0;
      overflow: clip;
      overflow-clip-margin: 12px;
    }
    /* PAGING-SETTING-2439: the long lists scroll (הגדרות › כללי) - every card is drawn and the region scrolls inside itself */
    :host([data-pages][data-long-lists='scroll']) .fitbox {
      overflow-x: hidden;
      overflow-y: auto;
      overscroll-behavior: contain;
    }
    :host([data-pages]) .fitbox > .grid {
      transform: translateY(calc(-1 * var(--band-y, 0px)));
    }
    :host([data-pages]) .fitbox > .grid > [data-band-off] {
      visibility: hidden;
    }
  }
  /* FIXTURE-SPECS-2405: the fit steps (measureFit) - only while the automatic layout would make the page scroll on a desktop-width
     screen; the look is the same, the air between and inside the cards is what gives. Step 1: */
  :host([data-fit='1']) sw-page,
  :host([data-fit='2']) sw-page {
    gap: 6px;
  }
  :host([data-fit='1']) .sec-strip {
    padding: 6px 12px;
  }
  :host([data-fit='1']) .sec-chip {
    min-block-size: 26px;
  }
  :host([data-fit='1']) .msens {
    padding-block: 6px;
  }
  :host([data-fit='1']) .tile {
    min-block-size: 46px;
    padding: 5px 10px;
  }
  :host([data-fit='1']) .tiles {
    gap: 5px;
  }
  :host([data-fit='1']) .row {
    padding-block: 4px;
  }
  :host([data-area-design='tiles'][data-fit='1']) .grid:not(.lay-grid) > sw-card {
    margin-block-end: 8px;
    padding: 8px 12px 10px;
  }
  :host([data-area-design='tiles'][data-fit='1']) .grid:not(.lay-grid) > sw-card > header,
  :host([data-area-design='tiles'][data-fit='2']) .grid:not(.lay-grid) > sw-card > header {
    margin-block-end: 6px;
  }
  :host([data-area-design='sections'][data-fit='1']) .grid:not(.lay-grid),
  :host([data-area-design='sections'][data-fit='2']) .grid:not(.lay-grid) {
    gap: 6px 12px;
  }
  :host([data-area-design='sections'][data-fit='1']) .grid:not(.lay-grid) > sw-card {
    padding: 7px 12px;
  }
  /* step 2: the tightest */
  :host([data-fit='2']) .sec-strip {
    padding: 4px 10px;
  }
  :host([data-fit='2']) .sec-chip {
    min-block-size: 24px;
  }
  :host([data-fit='2']) .msens {
    padding: 4px 10px;
  }
  :host([data-fit='2']) .tile {
    min-block-size: 42px;
    padding: 4px 8px;
  }
  :host([data-fit='2']) .tiles {
    gap: 4px;
  }
  :host([data-fit='2']) .row {
    padding-block: 3px;
  }
  :host([data-area-design='tiles'][data-fit='2']) .grid:not(.lay-grid) > sw-card {
    margin-block-end: 6px;
    padding: 6px 10px 8px;
  }
  :host([data-area-design='sections'][data-fit='2']) .grid:not(.lay-grid) > sw-card {
    padding: 5px 10px;
  }
  /* a phone: one column of folding sections */
  @media (max-width: 599px) {
    :host([data-area-design]) .grid:not(.lay-grid) {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    :host([data-area-design]) .grid:not(.lay-grid) > sw-card {
      display: block;
      grid-column: auto;
      grid-row: auto;
      margin: 0;
      padding: 10px 12px;
      /* GATE-FIX-2270: the R5 card title (larger, bold) and the semibold "turn all on / off" keys no longer fit one 320 px line;
         the keys drop under the title instead of widening the section past the screen (sw-card: --sw-card-head-wrap) */
      --sw-card-head-wrap: wrap;
    }
    :host([data-area-design]) .grid:not(.lay-grid) > sw-card .tiles {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    :host([data-area-design]) .grid:not(.lay-grid) > sw-card .rows {
      display: flex;
    }
  }
`;

/** CR-007 6a: the area screen's own element rules for the "glass" style (tokens: devices-style.ts) and the compact
 * density - the approved mockup's board 6: glass cards, icon-forward tiles, a blue glow for a lit light and a green
 * one for a running switch, iOS-green toggles. Logical properties only; smplwise + comfortable match none of them. */
const AREA_GLASS = css`
  :host([data-devices-style='glass']) sw-card {
    backdrop-filter: var(--sw-glass-blur);
    -webkit-backdrop-filter: var(--sw-glass-blur);
    padding-block: var(--dv-card-pad-block);
    padding-inline: var(--dv-card-pad-inline);
  }
  :host([data-devices-style='glass']) sw-card[data-empty] {
    background: var(--sw-surface-2);
  }
  :host([data-devices-style='glass']) sw-card > sw-icon[slot='actions'] {
    box-sizing: border-box;
    inline-size: var(--dv-card-badge-size);
    block-size: var(--dv-card-badge-size);
    padding: var(--dv-icon-ring-pad);
    border-radius: 50%;
    background: var(--dv-accent-soft);
    color: var(--dv-accent);
  }
  :host([data-devices-style='glass']) .grid {
    grid-template-columns: repeat(auto-fill, minmax(min(var(--dv-area-card-min), 100%), 1fr));
    gap: var(--dv-gap);
  }
  :host([data-devices-style='glass']) .tiles {
    /* icon + name + switch need room: one column in a narrow card or on a phone, two in a wide one */
    grid-template-columns: repeat(auto-fill, minmax(min(var(--dv-entity-tile-min), 100%), 1fr));
    gap: var(--dv-gap-sm);
  }
  :host([data-devices-style='glass']) .rows {
    gap: var(--dv-gap-sm);
  }
  :host([data-devices-style='glass']) .tile {
    min-block-size: var(--dv-item-min-block);
    padding-block: var(--dv-item-pad-block);
    padding-inline: var(--dv-item-pad-inline);
    gap: 6px;
    background: var(--sw-surface-2);
  }
  :host([data-devices-style='glass']) .tile .t {
    gap: var(--dv-gap-sm);
    font-size: var(--dv-fs-item-name);
    font-weight: var(--sw-fw-semibold);
  }
  :host([data-devices-style='glass']) .tile .t > sw-icon {
    box-sizing: border-box;
    inline-size: var(--dv-icon-ring-size);
    block-size: var(--dv-icon-ring-size);
    padding: var(--dv-icon-ring-pad);
    border-radius: 50%;
    background: var(--dv-icon-ring-bg);
    color: var(--dv-icon-ring-fg);
  }
  :host([data-devices-style='glass']) .tile .s,
  :host([data-devices-style='glass']) .tile .lc {
    padding-inline-start: calc(var(--dv-icon-ring-size) + var(--dv-gap-sm));
  }
  :host([data-devices-style='glass']) sw-card[data-card='lighting'] .tile.on {
    background: linear-gradient(135deg, rgb(var(--dv-tile-on-cool) / var(--dv-glow-fill-start)), rgb(var(--dv-tile-on-cool) / var(--dv-glow-fill-end))), var(--sw-surface-2);
    border-color: rgb(var(--dv-tile-on-cool) / var(--dv-glow-border));
    box-shadow: 0 0 24px rgb(var(--dv-tile-on-cool) / var(--dv-glow-halo));
  }
  :host([data-devices-style='glass']) sw-card[data-card='switches'] .tile.on {
    background: linear-gradient(135deg, rgb(var(--dv-tile-on-switch) / var(--dv-glow-fill-start)), rgb(var(--dv-tile-on-switch) / var(--dv-glow-fill-end))), var(--sw-surface-2);
    border-color: rgb(var(--dv-tile-on-switch) / var(--dv-glow-border));
    box-shadow: 0 0 24px rgb(var(--dv-tile-on-switch) / var(--dv-glow-halo));
  }
  :host([data-devices-style='glass']) sw-card[data-card='lighting'] .tile.on .t > sw-icon,
  :host([data-devices-style='glass']) sw-card[data-card='switches'] .tile.on .t > sw-icon {
    background: var(--dv-icon-ring-on-bg);
    color: var(--dv-icon-ring-fg);
  }
  :host([data-devices-style='glass']) sw-toggle {
    --sw-accent: var(--dv-toggle-on);
  }
  :host([data-devices-style='glass']) .row {
    padding-block: var(--dv-item-pad-block);
    padding-inline: var(--dv-item-pad-inline);
    background: var(--sw-surface-2);
  }
  :host([data-devices-style='glass']) .row .v.big {
    font-size: var(--dv-fs-value-big);
    font-weight: var(--dv-fw-title);
  }
  :host([data-devices-style='glass']) .cover-group {
    border-radius: var(--dv-radius-sm);
    padding-block: var(--dv-gap-sm);
    padding-inline: var(--dv-item-pad-inline);
  }
  :host([data-devices-style='glass']) .bar {
    block-size: 8px;
    border-radius: var(--dv-radius-control);
  }
  :host([data-devices-style='glass']) .bar i {
    border-radius: var(--dv-radius-control);
  }

  /* compact density (either style) */
  :host([data-devices-density='compact']) .grid {
    grid-template-columns: repeat(auto-fill, minmax(min(260px, 100%), 1fr));
    gap: 8px;
  }
  :host([data-devices-density='compact']) sw-card {
    padding-block: 10px;
    padding-inline: 10px;
  }
  :host([data-devices-density='compact']) .tiles {
    gap: 6px;
  }
  :host([data-devices-density='compact']) .rows {
    gap: 4px;
  }
  :host([data-devices-density='compact']) .tile {
    min-block-size: 0;
    padding-block: 6px;
    padding-inline: 8px;
    gap: 2px;
  }
  :host([data-devices-density='compact']) .row {
    padding-block: 5px;
    padding-inline: 8px;
  }
  :host([data-devices-style='glass'][data-devices-density='compact']) .tile .t > sw-icon {
    inline-size: calc(var(--dv-icon-ring-size) - 8px);
    block-size: calc(var(--dv-icon-ring-size) - 8px);
    padding: calc(var(--dv-icon-ring-pad) - 3px);
  }
  :host([data-devices-style='glass'][data-devices-density='compact']) .tile .s,
  :host([data-devices-style='glass'][data-devices-density='compact']) .tile .lc {
    padding-inline-start: calc(var(--dv-icon-ring-size) - 8px + var(--dv-gap-sm));
  }
`;

/**
 * חשמל והתקנים › אזור (CR-007 slice 1, read-only): one Home Assistant area as the mockup's cards - lighting, switches,
 * climate, covers, security, media, sensors - with the sibling areas of the same floor as chips and a breadcrumb back
 * to the building tree. Cards with something in them come first; empty ones close the grid with the honest empty
 * state (DomusUI's own layout choice for phones, applied everywhere). No controls in this slice: a lit light is a
 * warm tile, a cover's position is a bar, nothing is a switch or a slider.
 */
@customElement('devices-area')
export class DevicesArea extends LitElement {
  @property() areaId = '';
  @state() private detail: DeviceAreaDetail | null = null;
  /** FIXTURE-SPECS-2405: the fit step (0 = as designed, 1 / 2 = packed tighter) - see measureFit. Reflected on the host as data-fit. */
  @state() private fit: 0 | 1 | 2 = 0;
  private fitKey = '';
  private fitRaf = 0;
  /** NOSCROLL-1366-2437: the pages of the cards region on a desktop (measureBands): the current page (0-based) and how many there are */
  @state() private bandPage = 0;
  @state() private bandCount = 1;
  private bandRo?: ResizeObserver;
  private bandObserved: HTMLElement | null = null;
  private bandMq = window.matchMedia(BANDS_MQ);
  /** PAGING-SETTING-2439 (owner round 32, Q-SYS-5): the long lists scroll -> no pages; the cards region scrolls inside itself. */
  private lists = new LongListsController(this, () => {
    this.bandPage = 0;
    if (!this.fitRaf) this.fitRaf = window.requestAnimationFrame(this.measureFit);
  });
  private onBandMq = () => this.requestUpdate();
  /** AREA-CAMS-PAGING-2600 (owner 09.12, up to 128 camera cards in one area; area-cam-pages.ts): above CAM_FREE camera cards only
   * one page of them is mounted. `bands`: the camera cards of the band shown (measureBands; undefined = not measured yet, null = one
   * band - every card). `slots`: the camera page shown (0-based) and the height a page of slots may take (the visible page area). */
  private bandCams: Set<string> | null | undefined = undefined;
  /** REVIEW-2600B finding 3: the slot pages remember the FIRST CAMERA shown (0-based index of the paged cameras; -1 = the cards page of
   * a cameras-first phone), not a page number: a new page size (rotation, the phone's address bar) keeps that camera in view. */
  @state() private camAnchor = 0;
  /** REVIEW-2600C M1: the slot page's height budget and the trim's progress (area-cam-pages.ts CamTrim: the visible page area it was
   * measured from, the scroll height after the last shrink, the stop). camAvail mirrors camTrim.avail so a change draws again; another
   * area in this element resets both (resetAreaState). */
  private readonly camTrim = new CamTrim(() => Math.max(240, window.innerHeight - 220));
  @state() private camAvail = this.camTrim.avail;
  /** REVIEW-2600B finding 3: the drawn slots' height and one full row of them (px). */
  private camSlotsPx = 0;
  private camRowPx = 0;
  /** The rAF of the overflow trim (trimCamPage). */
  private camTrimRaf = 0;
  /** What the last render drew (the pager, the keys and the swipe read it). */
  private cams: { mode: CamMode; order: string[]; pages: number; page: number; from: number; to: number; cards?: boolean; per?: number; withCards?: boolean } = { mode: 'all', order: [], pages: 1, page: 0, from: 0, to: 0 };
  private swipeFrom: { x: number; y: number; id: number } | null = null;
  @state() private error = '';
  @state() private forbidden = false;
  @state() private notFound = false;
  @state() private sync: HaSyncState | null = null;
  /** CR-007 HA refresh: "מבנה עודכן" for a few seconds after a structure_changed push (an entity moved in or out). */
  @state() private structureFlash = false;
  private flashTimer = 0;
  /** CR-007 slice 4: the "כל התריסים" group control's own draft position (0-100), local until "קבע מיקום" is pressed. */
  @state() private coverGroupPosition = 50;
  /** CR-007 slice 4: the "ללא שיוך" bucket's assign-area dialog - the entity being assigned, and the HA areas to
   * offer (loaded from the tree on demand: the assign action needs installation-wide names, not this caller's
   * possibly-scoped area list). */
  @state() private assigning: DeviceRow | null = null;
  @state() private assignAreas: { area_id: string; name: string; floor_name: string | null; sub_name?: string }[] | null = null;
  @state() private assignTarget = '';
  @state() private assignBusy = false;
  @state() private assignError = '';
  private stop: (() => void) | null = null;
  private loading = false;
  private loadAgain = false;
  /** CR-007 single-entity controls (devices-controls.ts, shared with the overview tiles' panel). */
  private ctl = new DeviceControls(this);
  /** CR-032: long press / menu item / Alt+Enter on a tile the server flagged `activity` opens the device activity popup (components/device-activity.ts). */
  readonly press = new ActivityPress(this, { area: () => this.detail?.area.name ?? '' });
  /** CR-007 6a: style, density and the sensors card (הגדרות › חשמל והתקנים). */
  @state() private prefs: DevicesPrefs = DEVICES_PREFS_DEFAULT;
  private prefsReady: Promise<void> = Promise.resolve();
  /** Owner decisions 2026-09-30 (area redesign): the direction in force (the installation's `devices.area_design`, or a
   * personaliser's own), the installation's value, devices of the layout that are not this area's own, the sensors sections
   * unfolded, the phone's folded sections and whether this is a phone. */
  @state() private design: AreaDesign = 'tiles';
  @state() private installationDesign: AreaDesign = 'tiles';
  @state() private extra = new Map<string, EntityRow>();
  /** CR-015: per media card key, how many screens its `<media-area-card>` drew (undefined = not known yet). */
  @state() private mediaCount = new Map<string, { n: number; p: number; off: boolean }>();
  @state() private sensOpen = new Set<string>();
  @state() private foldState = new Map<string, boolean>();
  @state() private phone = false;
  private phoneMq: MediaQueryList | null = null;
  private extraKey = '';
  /** Bubble skin (phase C): the skin in force mirrored on the host, and the device whose sheet is open. */
  private skin = new SkinController(this);
  @state() private sheet: { id: string; card: CardId } | null = null;
  /** AREAPOPUP-297: a neighbouring area pressed on the plan card - its quick-control pop-up (the home screen's shapes and settings). */
  @state() private quick: { area: DeviceArea; mode: QuickMode } | null = null;
  @state() private desktopArea: DesktopArea = 'drawer';
  /** AREA-PRESENCE-LINE-2351: the area's presence answer (null = not read, not permitted, or a failed first read: no line at all). */
  @state() private presence: AreaPresence | null = null;
  private presenceTimer = 0;
  /** CR-007 6b: the area's card layout (one per installation and area; edited with system.configure). */
  private lay: DevicesLayoutController = new DevicesLayoutController(this, {
    scope: 'area',
    id: () => this.areaId,
    screenName: () => tr('מסך האזור ‹ {name}', { name: this.detail?.area.name ?? '' }),
    measure: () => this.measureCards(),
    defaultH: () => 30,
    label: (key: string): string => (key.startsWith('card:c-') ? this.lay.customTitle(key) : key.startsWith('camera:') ? this.lay.item(key)?.title || tr('מצלמה') : this.detail ? (this.detail.cards[key.slice(5) as CardId]?.label ?? key) : key),
    compact: () => this.prefs.density === 'compact',
    entities: (key) => {
      if (key.startsWith('card:c-')) return this.customRows(key).map((r) => ({ id: r.entity_id, name: r.name }));
      const c = this.detail?.cards[key.slice(5) as CardId];
      return c ? this.displayRows(c).map((r) => ({ id: r.entity_id, name: r.name, group: c.id === 'sensors' ? SENSOR_GROUP_LABELS[r.group ?? 'other'] : undefined })) : [];
    },
    // 6c: lighting, switches and sensors are two-up tiles; the other cards' rows are the card's full width
    tileSpan: (key) => {
      const type = this.lay.customOf(key)?.type;
      if (type) return CARD_TYPES[type as keyof typeof CARD_TYPES]?.tiles ? 1 : (TILE_COLS[type] ?? 2);
      return TILE_CARDS.has(key.slice(5) as CardId) ? 1 : (TILE_COLS[key.slice(5)] ?? 1);
    },
    // owner request 2026-09-30 (card library): every device of the area, for a custom card's picker and the starting picks
    pool: () => this.areaPool(),
    barExtra: () => this.renderDesignPersonal(),
    phoneCamerasFirst: () => this.prefs.phoneCamsFirst,
  });

  /** Every device of the area (all the built-in cards' devices the screen shows this caller), as the library lists them. */
  private areaPool(): AreaEntity[] {
    const d = this.detail;
    if (!d) return [];
    return CARD_IDS.filter((id) => this.prefs.showSensors || id !== 'sensors').flatMap((id) => (d.cards[id]?.entities ?? []).map((r) => ({ id: r.entity_id, name: r.name, card: id, domain: r.domain, group: r.group, door: r.door_class })));
  }

  /** CR-G1-HOME-AREA-2440 (06:PERF-6): the row index and the push filter's id set are built once per loaded detail and extra rows (both
   * are replaced, never mutated) - the index was rebuilt up to six times per render, the id set on every push. */
  private readonly rowsMemo = new Memo2(rowIndexOf);
  private readonly idsMemo = new Memo2(areaEntityIds);

  private rowIndex(): RowIndex {
    return this.rowsMemo.get(this.detail, this.extra);
  }

  /** AREA-CAMS-PAGING-2600: what sits above the camera slots (the area's header, its other cards) takes part of the page: when the
   * drawn page still overflows its scroll parent, the slots' height shrinks until nothing scrolls. A new page size (resize, rotation)
   * starts over from the whole visible area (updated).
   * REVIEW-2600B finding 3: only what the slots can give up is taken (area-cam-pages.ts trimSlots: never under one full row of slots);
   * a shrink that did not lower the page's scroll height stops the trim (the overflow is not the slots'); and a page that may scroll
   * (long lists set to scroll) is not trimmed at all. */
  private trimCamPage = () => {
    this.camTrimRaf = 0;
    // AREA-PHONE-CAMS-FIRST-2600: the cards page of a cameras-first phone holds no slots - its height says nothing about them
    if (this.cams.mode !== 'slots' || this.cams.cards || !this.isConnected || !this.lists.paged || this.camTrim.stop) return;
    const sc = scrollParentOf(this) ?? (document.scrollingElement as HTMLElement | null);
    if (!sc) return;
    if (this.camTrim.step(sc.scrollHeight, sc.clientHeight, this.camSlotsPx, this.camRowPx)) this.camAvail = this.camTrim.avail;
  };

  protected updated() {
    if (this.getAttribute('data-fit') !== String(this.fit)) this.setAttribute('data-fit', String(this.fit));
    this.toggleAttribute('data-pages', this.bandsOn());
    this.watchBands();
    // AREA-CAMS-PAGING-2600: a camera slot page takes at most the visible page area (less the room of a sticky bar)
    if (this.cams.mode === 'slots') {
      const sc = scrollParentOf(this);
      const base = Math.max(160, Math.round((sc?.clientHeight || window.innerHeight) - 24));
      this.camTrim.rebase(base);
      if (this.camAvail !== this.camTrim.avail) this.camAvail = this.camTrim.avail;
      if (!this.camTrimRaf) this.camTrimRaf = window.requestAnimationFrame(this.trimCamPage);
    }
    if (!this.fitRaf) this.fitRaf = window.requestAnimationFrame(this.measureFit);
    // the layout arrives after the area: fetch what its custom cards / main strips list that is not this area's own
    const d = this.detail;
    if (!d) return;
    const own = new Set(CARD_IDS.flatMap((id) => d.cards[id].entities.map((r) => r.entity_id)));
    const want = this.lay.listedEntityIds().filter((id) => !own.has(id)).join(',');
    if (want !== this.extraKey && !(want === '' && this.extra.size === 0)) void this.loadExtra();
  }

  /**
   * FIXTURE-SPECS-2405 (owner decisions 2026-09-30, the area redesign: a 30-device room fits 1440x900 and 1920x1080 without a vertical
   * scroll; owner rule 2026-10-24: a control screen does not scroll). The shell's sub-navigation row and the bolder cards of later
   * rounds made the owner's room taller than a 1440x900 page (55 px in the tiles direction, 37 in the sections one). Like the home
   * screen (devices-building.ts measureFit), the automatic layout is packed one step tighter at a time while the page area still
   * scrolls on a desktop-width screen; the steps restart from the loosest whenever the viewport, the area, the direction or its
   * devices change. A phone scrolls as usual, and so do the layout editor and an owner-arranged grid (its rows are the owner's).
   */
  private measureFit = () => {
    this.fitRaf = 0;
    const d = this.detail;
    if (!d || !this.isConnected) return;
    const eligible = window.innerWidth >= FIT_MIN_WIDTH && !this.phone && !this.lay.editing && !this.lay.gridOn('cards');
    if (!eligible) {
      if (this.fit !== 0) this.fit = 0;
      else this.measureBands(); // NOSCROLL-1366-2437: an owner-arranged grid is not packed, but it pages like the automatic one
      return;
    }
    const key = [window.innerWidth, window.innerHeight, this.areaId, this.design, this.entityIds.size].join('|');
    // CR-G1-HOME-AREA-2440 (06:DUP-10): the step shared with the home screen (a changed key restarts from 0, measured again after that render)
    const step = fitStep(this.fit, key, this.fitKey, () => {
      const sc = scrollParentOf(this);
      // NOSCROLL-1366-2437: while the cards region pages, the page area no longer scrolls - the region's own overflow is what is packed
      const box = this.bandsOn() ? this.renderRoot.querySelector<HTMLElement>('.fitbox') : null;
      const grid = box?.querySelector<HTMLElement>(':scope > .grid');
      const inner = box && grid ? grid.offsetHeight - box.clientHeight : 0;
      return (!!sc && sc.scrollHeight - sc.clientHeight > 1) || inner > 1;
    });
    this.fitKey = step.lastKey;
    if (!step.settled) {
      this.fit = step.fit;
      return;
    }
    this.measureBands();
  };

  /** NOSCROLL-1366-2437: the cards region pages (a desktop window, not the layout editor). */
  private bandsOn(): boolean {
    return this.bandMq.matches && !this.phone && !this.lay.editing;
  }

  /** The region is measured again whenever it or its grid change size (a card that grew, a window resize). */
  private watchBands() {
    const box = this.renderRoot.querySelector<HTMLElement>('.fitbox');
    if (box === this.bandObserved || typeof ResizeObserver === 'undefined') return;
    this.bandRo?.disconnect();
    this.bandObserved = box;
    if (!box) return;
    this.bandRo ??= new ResizeObserver(() => {
      if (!this.fitRaf) this.fitRaf = window.requestAnimationFrame(this.measureFit);
    });
    this.bandRo.observe(box);
    const grid = box.querySelector<HTMLElement>(':scope > .grid');
    if (grid) this.bandRo.observe(grid);
  }

  /**
   * NOSCROLL-1366-2437 (owner rule: a control screen never scrolls; design audit round 30 #5: this screen scrolled the page by 232 px at
   * 1366x768 and 100 px at 1440x900 after both packing steps). From BANDS_MQ the cards region takes the height left under the header
   * and never scrolls: when the cards are taller than it, they are split into pages by their own geometry. Page 1 holds every card that
   * ends inside the region; the next page starts at the highest card not shown yet and holds every remaining card that ends within one
   * region's height from there; and so on. A page shows only its own cards (the others are hidden, so nothing is cut in half or shown
   * twice) and the grid is moved up to the page's first card. The grid itself - both automatic directions and an owner-arranged layout -
   * is not changed. A card taller than the region is a page of its own (its bottom is clipped).
   */
  private measureBands() {
    const box = this.renderRoot.querySelector<HTMLElement>('.fitbox');
    const grid = box?.querySelector<HTMLElement>(':scope > .grid');
    const items = grid ? ([...grid.children] as HTMLElement[]) : [];
    const clear = () => {
      for (const el of items) el.removeAttribute('data-band-off');
      grid?.style.removeProperty('--band-y');
      if (this.bandCount !== 1) this.bandCount = 1;
      if (this.bandPage !== 0) this.bandPage = 0;
      this.setBandCams(null);
    };
    if (!box || !grid || !this.bandsOn() || !this.lists.paged) return clear();
    const h = box.clientHeight;
    const g0 = grid.getBoundingClientRect().top;
    const geo = items
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter((x) => x.r.height > 0)
      .map((x) => ({ el: x.el, top: x.r.top - g0, bottom: x.r.bottom - g0 }));
    if (!geo.length || Math.max(...geo.map((x) => x.bottom)) <= h + 0.5) return clear();
    const pages: { y: number; els: Set<HTMLElement> }[] = [];
    let rest = [...geo].sort((a, b) => a.top - b.top);
    while (rest.length) {
      const y = rest[0].top;
      let mine = rest.filter((x) => x.bottom - y <= h + 0.5);
      if (!mine.length) mine = [rest[0]];
      pages.push({ y, els: new Set(mine.map((x) => x.el)) });
      rest = rest.filter((x) => !mine.includes(x));
    }
    const at = Math.min(this.bandPage, pages.length - 1);
    const page = pages[at];
    for (const x of geo) x.el.toggleAttribute('data-band-off', !page.els.has(x.el));
    // AREA-CAMS-PAGING-2600: the camera cards of this band are the ones mounted (the others stay parked: no player, no request)
    this.setBandCams(new Set([...page.els].map((el) => el.getAttribute('data-lay-key') ?? '').filter((k) => k.startsWith('camera:'))));
    // the first page is never moved: the cards keep their place, only the ones that do not fit are hidden
    grid.style.setProperty('--band-y', `${at === 0 ? 0 : page.y}px`);
    if (this.bandCount !== pages.length) this.bandCount = pages.length;
    if (this.bandPage !== at) this.bandPage = at;
  }

  /** AREA-CAMS-PAGING-2600: the band's camera cards changed - the render mounts them (and parks the rest). */
  private setBandCams(next: Set<string> | null) {
    const cur = this.bandCams;
    const same = cur === next || (!!cur && !!next && cur.size === next.size && [...next].every((k) => cur.has(k)));
    if (same) return;
    this.bandCams = next;
    this.requestUpdate();
  }

  /** AREA-CAMS-PAGING-2600: one page forward / back (wrapping, the wall's stepPage) - the band pages or the camera slot pages. */
  private turnCamPage(dir: number) {
    if (this.cams.mode === 'slots') this.goCamPage(stepPage(this.cams.page, this.cams.pages, dir));
    else if (this.bandCount > 1 && this.bandsOn()) this.goBand(stepPage(this.bandPage, this.bandCount, dir) + 1);
  }

  /** Page Down / Page Up turn the page (the arrows and Home / End stay the controls'); not while typing. */
  private onPageKey = (e: KeyboardEvent) => {
    if (e.key !== 'PageDown' && e.key !== 'PageUp') return;
    if (this.lay.editing || (this.cams.mode !== 'slots' && !(this.bandCount > 1 && this.bandsOn()))) return;
    const t = e.composedPath()[0] as HTMLElement | undefined;
    if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    e.preventDefault();
    this.turnCamPage(e.key === 'PageDown' ? 1 : -1);
  };

  /** REVIEW-2600B finding 3: a slot page by its number (0-based) - stored as the first camera it shows, or -1 for the cards page of a
   * cameras-first phone. */
  private goCamPage(page: number) {
    const c = this.cams;
    const per = Math.max(1, c.per ?? 1);
    const camPages = c.withCards ? c.pages - 1 : c.pages;
    this.camAnchor = c.withCards && page >= camPages ? -1 : Math.max(0, Math.min(page, camPages - 1)) * per;
  }

  /** A horizontal swipe on the cards turns the page (the wall's swipeStep: in RTL a finger moving right brings the next page).
   * REVIEW-2600B finding 1: armed only on a camera card or the grid's empty space, never on a control (area-cam-pages.ts swipeArms) -
   * a 60 px drag of a brightness or shade slider used to turn the page as well. */
  private onSwipeDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' || this.lay.editing) return;
    if (!swipeArms(e.composedPath() as unknown as PathNode[])) {
      this.swipeFrom = null;
      return;
    }
    this.swipeFrom = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };

  private onSwipeUp = (e: PointerEvent) => {
    const from = this.swipeFrom;
    this.swipeFrom = null;
    if (!from || from.id !== e.pointerId) return;
    const step = swipeStep(e.clientX - from.x, e.clientY - from.y, getComputedStyle(this).direction === 'rtl');
    if (step) this.turnCamPage(step);
  };

  private goBand(page: number) {
    this.bandPage = Math.max(0, Math.min(page - 1, this.bandCount - 1));
    if (!this.fitRaf) this.fitRaf = window.requestAnimationFrame(this.measureFit);
  }

  /** CR-FE-NITS-2442 (06:RESIZE-1): a run of window resize events asks for one render per animation frame (was one request per event). */
  private resizeFrame = new FrameCoalescer(() => this.requestUpdate());
  private onFitResize = this.resizeFrame.schedule;

  /** A custom card's devices: the rows of the area it lists (one that left the area is skipped), in the order it lists. */
  private customRows(key: string): DeviceRow[] {
    const idx = this.rowIndex();
    return (this.lay.customOf(key)?.entities ?? []).flatMap((id) => (idx.has(id) ? [idx.get(id)!.row] : []));
  }

  /** A card's devices in the order it draws them automatically (the sensors card: grouped by device class). */
  private displayRows(c: DeviceCard): DeviceRow[] {
    if (c.id !== 'sensors') return c.entities;
    const rank = (g: string | null | undefined) => {
      const i = SENSOR_GROUP_ORDER.indexOf(g ?? 'other');
      return i === -1 ? (g && g !== 'other' ? SENSOR_GROUP_ORDER.length : SENSOR_GROUP_ORDER.length + 1) : i;
    };
    return c.entities
      .map((r, i) => ({ r, i }))
      .sort((a, b) => rank(a.r.group) - rank(b.r.group) || (rank(a.r.group) === SENSOR_GROUP_ORDER.length ? (a.r.group ?? '').localeCompare(b.r.group ?? '') : 0) || a.i - b.i)
      .map((x) => x.r);
  }

  private measureCards(): MeasuredGrid[] {
    const el = this.renderRoot.querySelector<HTMLElement>('[data-lay-grid="cards"]');
    if (!el) return [];
    return [{ el, items: [...el.querySelectorAll<HTMLElement>(':scope > [data-lay-key]')].map((c) => ({ key: c.dataset.layKey!, el: c })) }];
  }

  /** CR-007 slice 3: the area's own bulk actions (the same popover as the tree's area tile), for a holder of
   * devices.control_bulk where the server says it would accept them (`can_bulk`); the dialog alone sends. */
  private get bulkAllowed(): boolean {
    return isApi() && canAnywhere('devices.control_bulk') && this.detail?.can_bulk === true;
  }

  /** RENAME-PLACES-2860: the server's word that this person may give the room another name. */
  private get renameAllowed(): boolean {
    return isApi() && this.detail?.can_rename === true;
  }

  private onRename = async (e: Event) => {
    e.stopPropagation();
    const id = this.detail?.area.area_id;
    await whenScreen('place-rename');
    if (id) await this.renderRoot.querySelector<PlaceRename>('place-rename')?.show?.({ kind: 'area', id });
  };

  private onBulkRequest = (e: CustomEvent<BulkRequest>) => {
    e.stopPropagation();
    void this.renderRoot.querySelector<DevicesBulkDialog>('devices-bulk-dialog')?.show(e.detail);
  };

  static styles = [devicesStyleTokens, deviceControlStyles, css`
    /* K88: the live plan card */
    .plancard {
      display: block;
      margin-block-end: 16px;
    }
    .plancard explore-floor-map {
      display: flex;
      block-size: 360px;
      border-radius: var(--sw-r-md);
      overflow: hidden;
      border: 1px solid var(--sw-border);
    }
    .plancard .plan-open {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      color: var(--sw-accent-text, var(--sw-accent));
      font-size: var(--sw-fs-sm);
      text-decoration: none;
    }
    @media (max-width: 767px) {
      .plancard explore-floor-map {
        block-size: 300px;
      }
    }
    :host {
      display: block;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
      gap: 12px;
      align-items: start;
    }
    sw-card[data-empty] {
      background: var(--sw-surface-2);
    }
    .count {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      font-variant-numeric: tabular-nums;
    }
    .tiles {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }
    .sensor-groups {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .sensor-group-label {
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-medium);
      color: var(--sw-text-3);
      margin-block-end: 4px;
    }
    .tile .lc {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      font-variant-numeric: tabular-nums;
    }
    /* HOMEFABLE-297 (impeccable bolder; craft floor "nested cards are always wrong"): a device inside a section card is a WELL - a tone
       step down, rounded, no hairline - and a device that is on is a solid lit field with the heading ink; the section card above it
       keeps the only outline on the screen */
    .tile {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 10px 12px;
      border-radius: var(--sw-r-md);
      border: 1px solid transparent;
      background: var(--sw-surface-2);
      min-inline-size: 0;
    }
    .tile.on {
      background: var(--sw-lit-soft);
      border-color: transparent;
    }
    .tile.on .t {
      color: var(--sw-heading);
    }
    /* HOME polish (2026-10-10): a device's state change fades in (the warm fill, the icon); still under reduced motion */
    @media (prefers-reduced-motion: no-preference) {
      .tile,
      .row,
      .msens,
      .tile .t sw-icon,
      .sec-chip {
        transition: background-color var(--sw-t-state) var(--sw-ease), border-color var(--sw-t-state) var(--sw-ease), color var(--sw-t-state) var(--sw-ease), opacity var(--sw-t-state) var(--sw-ease);
      }
    }
    .tile .t sw-icon {
      color: var(--sw-text-2);
    }
    .tile.off {
      color: var(--sw-text-2);
    }
    .tile.unavailable,
    .row.unavailable {
      opacity: 0.6;
    }
    .tile .t {
      display: flex;
      align-items: center;
      gap: 6px;
      font-weight: var(--sw-fw-medium);
      font-size: var(--sw-fs-sm);
      min-inline-size: 0;
    }
    .tile .t span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .tile.on .t sw-icon {
      color: var(--sw-warning);
    }
    .tile .s {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      font-variant-numeric: tabular-nums;
    }
    .rows {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .row {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 4px 10px;
      align-items: center;
      padding: 9px 12px;
      border-radius: var(--sw-r-md);
      border: 1px solid transparent;
      background: var(--sw-surface-2);
    }
    .row.on {
      border-color: transparent;
      background: var(--sw-lit-soft);
    }
    .row .n {
      font-weight: var(--sw-fw-semibold);
      font-size: var(--sw-fs-base);
      color: var(--sw-heading);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .row .v {
      font-size: var(--sw-fs-sm);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      text-align: end;
    }
    .row .v.big {
      font-size: var(--sw-fs-2xl);
      font-weight: 800;
      letter-spacing: -0.03em;
      color: var(--sw-heading);
    }
    .row .d {
      grid-column: 1 / -1;
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      min-inline-size: 0;
      /* WIDGETBREAK-297: a long media title or source wraps inside the row, an unbreakable one breaks at the card edge */
      overflow-wrap: anywhere;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
    }
    .bar {
      grid-column: 1 / -1;
      block-size: 6px;
      border-radius: 3px;
      background: var(--sw-surface-3);
      overflow: hidden;
    }
    .bar i {
      display: block;
      block-size: 100%;
      background: var(--sw-accent);
      border-radius: 3px;
    }
    .note {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    /* ---- the loading skeleton (HOME polish 2026-10-10): the shared blocks and shimmer (devices-shared.ts, CR-G1-HOME-AREA-2440), then the strip and three section cards in the screen's own shape ---- */
    ${SKELETON_CSS}
    .skl.strip {
      block-size: 44px;
    }
    .skl-cards {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
      gap: 12px;
    }
    .skl-cards .card {
      block-size: 200px;
    }
    .row .n .muted {
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-regular, normal);
      color: var(--sw-text-3);
    }
    /* WORSTCASE-2310: a cover's row is its name and its kind ("· תריס"). Both used to run in one ellipsis line, so a long name pushed the
       kind past the card edge (the guard saw it 26-29 px outside the card in domus and classic dark). The name now takes what is left
       and ends in an ellipsis (the row's title has the whole name); the kind is short and always stays visible at the end */
    .row .n.nk {
      display: flex;
      align-items: baseline;
      gap: 4px;
      min-inline-size: 0;
    }
    .row .n.nk > sw-icon {
      flex: none;
      align-self: center;
    }
    .row .n.nk .nt {
      flex: 0 1 auto;
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .row .n.nk .muted {
      flex: none;
      white-space: nowrap;
    }
    @media (max-width: 767px) {
      .grid {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    .managed-note {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      white-space: normal;
    }
    /* CR-007 slice 4: the covers card's own "כל התריסים" group control */
    .cover-group {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      padding: 8px 10px;
      margin-block-end: 6px;
      border-radius: var(--sw-r-sm);
      border: 1px solid var(--sw-border);
      background: var(--sw-surface-2);
    }
    .cover-group .lbl {
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-medium);
      color: var(--sw-text-2);
    }
    .cover-group input[type='range'] {
      flex: 1;
      min-inline-size: 80px;
      accent-color: var(--sw-accent);
    }
    /* CR-007 slice 4: assign an unassigned entity to an area */
    .assign-btn {
      grid-column: 1 / -1;
    }
    .assign-select {
      inline-size: 100%;
      font: inherit;
      font-size: var(--sw-fs-sm);
      border-radius: var(--sw-r-sm);
      border: 1px solid var(--sw-border);
      background: var(--sw-surface);
      color: var(--sw-text);
      padding: 6px 8px;
    }
    .assign-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      padding-block-start: 10px;
      margin-block-start: 8px;
      border-block-start: 1px solid var(--sw-border);
    }
    .assign-err {
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-sm);
    }
    .assign-muted {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    /* owner 2026-09-30: a camera card is the picture edge to edge (the glass style's card padding does not apply to it) */
    :host sw-card[data-camera-card] {
      padding: 0 !important;
      overflow: hidden;
    }
    .lay-item > sw-card[data-camera-card] {
      display: flex;
      flex-direction: column;
    }
    .cam-parked {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      block-size: 100%;
      min-block-size: 120px;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-sm);
      background: var(--sw-surface-3);
      border-radius: inherit;
      text-align: center;
      padding: 8px;
      box-sizing: border-box;
      overflow: hidden;
    }
    .fitbox[data-area-cam-mode='slots'] > .grid {
      touch-action: pan-y pinch-zoom;
    }
    .cam-range {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-3);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .lay-item > sw-card[data-camera-card] > devices-camera-card,
    .lay-item > sw-card[data-camera-card] > .cam-parked {
      flex: 1 1 auto;
    }
  `, AREA_GLASS, AREA_DESIGN, bubbleAreaStyles];

  connectedCallback() {
    super.connectedCallback();
    this.prefsReady = Promise.all([
      loadDevicesPrefs().then((p) => {
        this.prefs = p;
        applyDevicesPrefs(this, p);
      }),
      this.loadDesign(),
    ]).then(() => undefined);
    void loadHomeScreen().then((o) => (this.desktopArea = o.desktop_area)); // AREAPOPUP-297: how a neighbouring area opens from the plan card
    try {
      this.phoneMq = window.matchMedia('(max-width: 599px)');
      this.phone = this.phoneMq.matches;
      this.phoneMq.addEventListener('change', this.onPhone);
    } catch {
      this.phoneMq = null;
    }
    window.addEventListener('resize', this.onFitResize);
    this.addEventListener('keydown', this.onPageKey);
    this.bandMq.addEventListener('change', this.onBandMq);
    if (!isApi()) return;
    if (!canAnywhere('devices.read')) {
      this.forbidden = true;
      return;
    }
    this.stop = subscribeHa(
      (m) =>
        routeDevicePush(m, {
          // only pushes about this area's own entities refetch it; until the area is loaded every push may be one of them
          entity: (id) => {
            if (!this.detail || this.entityIds.has(id)) this.scheduleReload();
          },
          structure: (reason) => {
            // the entity filter above cannot see an entity moved INTO this area, nor a rename: refetch whole
            this.scheduleReload();
            if (reason === 'resync') return; // LOWS-BACKEND-2550: a forced refetch is not a structure change - no "מבנה עודכן"
            this.structureFlash = true;
            window.clearTimeout(this.flashTimer);
            this.flashTimer = window.setTimeout(() => (this.structureFlash = false), STRUCTURE_FLASH_MS);
          },
          connected: (on) => {
            this.sync = withConnected(this.sync, on);
            this.scheduleReload();
          },
          heartbeat: (sync) => (this.sync = sync),
        }),
      (connected) => {
        if (connected) this.scheduleReload();
      },
    );
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.stop?.();
    this.stop = null;
    this.reloads.cancel();
    window.cancelAnimationFrame(this.camTrimRaf);
    this.camTrimRaf = 0;
    // CR-FE-NITS-2442 (06:TIMER-1): the badge's timer goes with the screen, and so does the badge it would have hidden
    window.clearTimeout(this.flashTimer);
    this.flashTimer = 0;
    this.structureFlash = false;
    window.clearInterval(this.presenceTimer);
    this.presenceTimer = 0;
    this.phoneMq?.removeEventListener('change', this.onPhone);
    window.removeEventListener('resize', this.onFitResize);
    this.removeEventListener('keydown', this.onPageKey);
    this.resizeFrame.cancel();
    this.bandMq.removeEventListener('change', this.onBandMq);
    this.bandRo?.disconnect();
    this.bandRo = undefined;
    this.bandObserved = null;
    if (this.fitRaf) window.cancelAnimationFrame(this.fitRaf);
    this.fitRaf = 0;
  }

  private onPhone = () => {
    this.phone = this.phoneMq?.matches ?? false;
  };

  /** The direction: the installation's setting, then - for a holder of screen.personalize - this browser's own choice. */
  private async loadDesign() {
    let installation: unknown = 'tiles';
    if (isApi()) {
      try {
        installation = (await productSettings())['devices.area_design' as keyof Awaited<ReturnType<typeof productSettings>>];
      } catch {
        /* the default */
      }
    }
    this.installationDesign = resolveAreaDesign(installation, null, false);
    this.applyDesign();
  }

  private get mayPersonalize(): boolean {
    return isApi() && can(PERSONALIZE_PERMISSION);
  }

  private personalDesign(): string | null {
    try {
      return localStorage.getItem(AREA_DESIGN_KEY);
    } catch {
      return null;
    }
  }

  private applyDesign() {
    this.design = resolveAreaDesign(this.installationDesign, this.personalDesign(), this.mayPersonalize);
    this.setAttribute('data-area-design', this.design);
  }

  private setPersonalDesign(v: AreaDesign | '') {
    try {
      if (v) localStorage.setItem(AREA_DESIGN_KEY, v);
      else localStorage.removeItem(AREA_DESIGN_KEY);
    } catch {
      /* private mode: this visit only */
    }
    this.applyDesign();
  }

  /** The loaded area's entity ids (all cards), for the push filter. */
  private get entityIds(): Set<string> {
    return this.idsMemo.get(this.detail, this.extra);
  }

  /** Devices a custom card or a main strip lists that are not this area's own are fetched by id (same visibility as the
   * tree); refetched with every load so their state is live. */
  private async loadExtra() {
    const d = this.detail;
    if (!d) return;
    const own = new Set(CARD_IDS.flatMap((id) => d.cards[id].entities.map((r) => r.entity_id)));
    const want = this.lay.listedEntityIds().filter((id) => !own.has(id));
    const key = want.join(',');
    if (!want.length) {
      if (this.extra.size) this.extra = new Map();
      this.extraKey = '';
      return;
    }
    const area = this.areaId;
    try {
      const r = await getEntityRows(want);
      if (area !== this.areaId) return; // CR-G1-HOME-AREA-2440 (06:RACE-7): the route moved on while this was in flight
      this.extra = new Map(r.entities.map((e) => [e.entity_id, e]));
      this.extraKey = key;
    } catch {
      if (area !== this.areaId) return;
      this.extraKey = key; // no retry storm: the strip simply shows what it has until the next load
    }
  }

  protected willUpdate(changed: PropertyValues<this>) {
    if (changed.has('areaId') && isApi() && !this.forbidden) {
      void this.lay.load();
      this.resetAreaState();
      void this.load();
    }
  }

  /** CR-G1-HOME-AREA-2440 (06:DA-1): another area in the same element (the chip row, a neighbour on the plan card) starts from a clean
   * state - the old area's quick pop-up, device sheet, assign dialog, media counts, unfolded sensor groups, extra rows and page were kept. */
  private resetAreaState() {
    this.detail = null;
    this.presence = null;
    this.notFound = false;
    this.error = '';
    this.quick = null;
    this.sheet = null;
    this.assigning = null;
    this.assignAreas = null;
    this.assignTarget = '';
    this.assignBusy = false;
    this.assignError = '';
    this.mediaCount = new Map();
    this.sensOpen = new Set();
    this.extra = new Map();
    this.extraKey = '';
    this.coverGroupPosition = 50;
    this.bandPage = 0;
    this.camAnchor = 0;
    // REVIEW-2600C M1: the old area's camera-page trim (its stop, last scroll height and shrunk budget) must not carry over - the new
    // area's slot page starts from the whole visible area and is trimmed again, so it never scrolls
    this.camTrim.reset();
    this.camAvail = this.camTrim.avail;
    this.bandCams = undefined;
    this.fitKey = '';
  }

  /** Throttle, as devices-building: one refetch per window while pushes keep coming, one more after they stop (the shared ReloadThrottle). */
  private readonly reloads = new ReloadThrottle(REFRESH_WINDOW_MS, () => void this.load());

  private scheduleReload() {
    this.reloads.schedule();
  }

  private async load() {
    if (!this.areaId) return;
    if (this.loading) {
      this.loadAgain = true;
      return;
    }
    this.loading = true;
    const id = this.areaId;
    try {
      // AREA-PRESENCE-LINE-2351: the presence line is read WITH the area, so it is part of the first paint (no layout shift when it appears)
      const [d, pres] = await Promise.all([getDevicesArea(id), this.readPresence(id), this.prefsReady]); // first paint already in the installation's style
      if (id !== this.areaId) return; // the route moved on while this was in flight
      if (pres !== undefined) this.presence = pres;
      this.detail = d;
      this.sync = d.sync;
      this.error = '';
      this.notFound = false;
      void this.loadExtra();
    } catch (err) {
      // CR-G1-HOME-AREA-2440 (06:RACE-7): a failure of the previous area's read says nothing about this one (the success path was guarded)
      if (id !== this.areaId) return;
      if (err instanceof ApiError && err.status === 403) this.forbidden = true;
      else if (err instanceof ApiError && err.status === 404) this.notFound = true;
      else this.error = describeError(err);
    } finally {
      this.loading = false;
      if (this.loadAgain) {
        this.loadAgain = false;
        void this.load();
      }
    }
  }

  /** AREA-PRESENCE-LINE-2351: the caller may see at least one part of the line (anonymous sensors or people). Without either nothing is asked. */
  private presenceMayRead(): boolean {
    return isApi() && (canAnywhere('presence.building.view') || canAnywhere('presence.view'));
  }

  /** The area's presence answer; null when not permitted, undefined after a failed read (the last answer is kept - nothing is invented). */
  private async readPresence(id: string): Promise<AreaPresence | null | undefined> {
    if (!this.presenceMayRead()) return null;
    try {
      const a = await getAreaPresence(id);
      this.syncPresencePoll(a.line);
      return a;
    } catch {
      return undefined;
    }
  }

  /** Live updates: a quiet 30 s poll while the line is switched on and the page is visible (the area's own pushes refresh it too, via load()). */
  private syncPresencePoll(on: boolean) {
    if (!on) {
      window.clearInterval(this.presenceTimer);
      this.presenceTimer = 0;
      return;
    }
    if (this.presenceTimer) return;
    this.presenceTimer = window.setInterval(() => {
      if (document.hidden || !this.areaId || !this.isConnected) return;
      const id = this.areaId;
      void this.readPresence(id).then((a) => {
        if (a !== undefined && id === this.areaId) this.presence = a;
      });
    }, PRESENCE_POLL_MS);
  }

  /** AREA-PRESENCE-LINE-2351: one compact line - "נוכחות · פעיל · דנה, יוסי ועוד 2". Names only when the server sent them (permission + the
   * people "show names" setting); otherwise a count. One line, fixed height, ellipsis: an update never moves the screen. */
  private renderPresenceLine() {
    const v = areaLineView(this.presence);
    if (!v.show) return nothing;
    const who = presenceWho(v);
    return html`<div class="pres-line" data-area-presence data-tone=${v.tone} role="status" aria-label=${BP.areaLineAria} title=${v.title}>
      <sw-icon name="users" size=${15}></sw-icon><span class="pres-lbl">${BP.areaLineLabel}</span>
      ${v.room ? html`<span class="pres-sep" aria-hidden="true">·</span><b data-area-presence-room>${v.room}</b>` : nothing}
      ${v.people ? html`<span class="pres-sep" aria-hidden="true">·</span><span class="pres-who" data-area-presence-people>${who}</span>` : nothing}
    </div>`;
  }

  render() {
    const heading = tr('חשמל והתקנים');
    if (!isApi()) {
      return html`<sw-page heading=${tr('אזור')} subheading=${`${heading} · ${tr('נתוני הדגמה')}`} backHref="/devices/building" crumbs=${`${heading} | ${tr('אזור')}`}><sw-state-panel icon="home" state="empty" heading=${tr('מסך האזור עובד מול השרת')} hint=${tr('במצב הדגמה אין אזורים להצגה; עץ המבנה מציג נתוני הדגמה.')}></sw-state-panel></sw-page>`;
    }
    if (this.forbidden) {
      return html`<sw-page heading=${heading} subheading=${tr('אזור')} backHref="/devices/building"><sw-state-panel data-devices-state="no_permission" state="forbidden" heading=${tr('אין לך הרשאת צפייה בחשמל והתקנים')} hint=${tr('נדרשת ההרשאה צפייה בחשמל והתקנים. פנה למנהל המערכת.')}></sw-state-panel></sw-page>`;
    }
    if (this.notFound) {
      return html`<sw-page heading=${heading} subheading=${tr('אזור')} backHref="/devices/building" crumbs=${`${heading} | ${tr('אזור')}`}><sw-state-panel icon="home" data-devices-state="not_found" state="empty" heading=${tr('האזור לא נמצא')} hint=${tr('האזור אינו קיים, או שאין בו התקנים שבהרשאתך.')}></sw-state-panel></sw-page>`;
    }
    const d = this.detail;
    if (!d) {
      return html`<sw-page heading=${heading} subheading=${tr('אזור')} backHref="/devices/building">${this.error
        ? html`<sw-state-panel data-devices-state="load_error" state="error" heading=${tr('לא ניתן לטעון את האזור')} hint=${this.error} actionLabel=${tr('נסה שוב')} @action=${() => void this.load()}></sw-state-panel>`
        : html`<div class="skeleton" data-devices-state="loading" role="status" aria-label=${tr('טוען…')} aria-busy="true">
            <div class="skl strip"></div>
            <div class="skl-cards"><div class="skl card"></div><div class="skl card"></div><div class="skl card"></div></div>
          </div>`}</sw-page>`;
    }
    const floorName = d.area.floor_name ?? '';
    // the floor is a crumb now (devices-area-nav.ts): the subtitle keeps only the counts
    const sub = `${tr('{n} התקנים', { n: d.counts.entities })}${d.scoped ? ` · ${tr('לפי הקומות שלך')}` : ''}`;
    const connected = this.sync?.connected ?? false;
    const cards = CARD_IDS.filter((id) => this.prefs.showSensors || id !== 'sensors').map((id) => d.cards[id]);
    // Owner feedback 2026-09-29 ("hide empty domains"): a domain this area has nothing of is not a card at all. Its saved
    // layout slot stays in the record; a viewer's layout packs its rows away (devices-layout.ts, as for an item gone
    // from Home Assistant), and the card comes back in its saved place when the domain appears.
    const withDevices = cards.filter((c) => c.count > 0);
    // owner request 2026-09-30 (card library): a built-in card the editor deleted is not drawn (its slot stays a grid key so
    // a viewer's layout packs it away), and the area's custom cards join the grid
    // the security state is a strip above the sections now; its own section is drawn only where the owner laid the screen
    // out (a stored layout, or the editor) - the strip is what a room shows by default
    const showSecuritySection = this.lay.gridOn('cards') || this.lay.editing;
    const ordered = withDevices.filter((c) => !this.lay.isRemoved(`card:${c.id}`) && (c.id !== 'security' || showSecuritySection));
    const customKeys = this.lay.customKeys();
    const gridKeys = [...withDevices.map((c) => `card:${c.id}`), ...customKeys, ...this.lay.removedKeys().filter((k) => !withDevices.some((c) => `card:${c.id}` === k))];
    const anyControllable = cards.some((c) => c.entities.some((r) => r.can_control));
    const bulk = this.bulkAllowed;
    // owner 2026-09-30: camera cards (`camera:<slug>` items of the layout) sit on the same grid as the domain cards
    const cameraKeys = this.lay.keysWithPrefix('camera:').filter((k) => isCameraSource(this.lay.cameraOf(k)));
    // REVIEW-2600B finding 2: a viewer pages only the camera cards that are not hidden ("מוסתר לכולם"): a hidden card is neither a slot
    // nor a paged camera, and the range counts only the shown ones (the editor keeps every card)
    const shownCams = this.lay.editing ? null : new Set(this.lay.drawnKeys(cameraKeys));
    const camList = shownCams ? pagedCameras(cameraKeys, (k) => !shownCams.has(k)) : cameraKeys;
    // AREA-CAMS-PAGING-2600 (owner 09.12, up to 128 camera cards in one area; area-cam-pages.ts): above CAM_FREE cards only one
    // page of camera cards is mounted - the desktop's bands, else pages of the first cards' slots; the editor shows light previews
    const mode = camMode(camList.length, this.lay.editing, this.bandsOn() && this.lists.paged);
    // AREA-PHONE-CAMS-FIRST-2600 (owner 09.12, `devices.phone_cameras_first`): a phone that shows the generated layout with the cameras
    // first pages the cameras alone - the other cards are not on a camera page (their rows packed away) but on one page of their own
    // after the last camera page; a hand-arranged phone layout and the setting off keep the cards above / beside the slots, as before
    const camsFirst = mode === 'slots' && this.lay.camerasFirstView();
    const otherKeys = camsFirst ? this.lay.drawnKeys([...ordered.map((c) => `card:${c.id}`), ...customKeys]) : [];
    const places = mode === 'slots' ? this.lay.placesOf(camList) : [];
    const per = mode === 'slots' ? slotsPerPage(places, this.camAvail) : 1;
    const withCards = otherKeys.length > 0;
    // REVIEW-2600B finding 3: the page that keeps the first camera seen in view (a page past the end is clamped: the last one)
    const slots = mode === 'slots' ? phoneSlotPage(camList, per, this.camAnchor < 0 ? Number.MAX_SAFE_INTEGER : pageOf(this.camAnchor, per), withCards) : null;
    this.camSlotsPx = slots ? spanRows(places, Math.min(per, camList.length)) * 8 : 0;
    this.camRowPx = slots ? firstRowPx(places) : 0;
    const othersOff = !!slots && withCards && !slots.cards;
    const band = mode === 'bands' && this.bandCams ? bandRange(camList, this.bandCams) : null;
    this.cams = slots
      ? { mode, order: camList, pages: slots.pages, page: slots.page, from: slots.from, to: slots.to, cards: slots.cards, per, withCards }
      : { mode, order: camList, pages: this.bandCount, page: this.bandPage, from: band?.from ?? 0, to: band?.to ?? 0 };
    this.lay.prepare([{ id: 'cards', keys: [...gridKeys, ...cameraKeys], away: slots ? [...slots.away, ...(othersOff ? otherKeys : [])] : undefined }]);
    // 6c: "סידור התקנים" - the editor shows the card being arranged alone
    const arranging = this.lay.tileCard ? ordered.find((c) => this.lay.arranging(`card:${c.id}`)) : undefined;
    const arrangingCustom = this.lay.tileCard && customKeys.includes(this.lay.tileCard) && this.lay.arranging(this.lay.tileCard) ? this.lay.tileCard : '';
    const bubble = this.skin.bubble;
    // owner 2026-10-10: the area picker in the breadcrumb row IS the title (its value is the h1); the unassigned bucket keeps the plain one
    return html`<sw-page heading=${bubble || d.area.area_id !== 'unassigned' ? '' : bidi(d.area.name)} subheading=${bubble ? '' : sub} wide @bulk-request=${this.onBulkRequest}>
      <devices-area-nav slot="crumbs" .areaId=${d.area.area_id} .areaName=${d.area.name} .floorName=${floorName} .subName=${d.area.sub_area?.name ?? ''} .areas=${d.floor_areas}></devices-area-nav>
      <div slot="actions">
        ${this.renderCamRange(camList.length)}
        ${this.bandCount > 1 && this.bandsOn() ? html`<sw-pager data-area-pager .page=${this.bandPage + 1} .pages=${this.bandCount} @page-change=${(e: CustomEvent<{ page: number }>) => this.goBand(e.detail.page)}></sw-pager>` : nothing}
        ${slots && slots.pages > 1 ? html`<sw-pager data-area-cam-pager .page=${slots.page + 1} .pages=${slots.pages} @page-change=${(e: CustomEvent<{ page: number }>) => this.goCamPage(e.detail.page - 1)}></sw-pager>` : nothing}
        ${d.area.map && canOpen('#/explore/floors/f0') ? html`<sw-button size="sm" variant="ghost" icon="map" data-show-on-map @click=${() => { location.hash = mapHrefForArea(d.area.map) ?? location.hash; }}>${tr('הצג על המפה')}</sw-button>` : nothing}
        ${bulk || this.renameAllowed ? html`<devices-bulk-menu scope="area" .targetId=${d.area.area_id} .targetName=${d.area.name} .counts=${d.counts} variant="popover" .actions=${bulk} .rename=${this.renameAllowed ? 'area' : ''} @place-rename=${this.onRename} label=${tr('פעולות לאזור')} mapHref=${mapHrefForArea(d.area.map) ?? ''} data-bulk-area=${d.area.area_id}></devices-bulk-menu>` : nothing}
        ${d.counts.alarm && !bubble ? html`<sw-badge data-area-alarm kind=${alarmTone(d.counts.alarm)} label=${`${tr('אזעקה')}: ${ALARM_HE[d.counts.alarm] ?? d.counts.alarm}`}></sw-badge>` : nothing}
        ${bubble && connected ? nothing : html`<sw-badge data-devices-sync kind=${connected ? 'live' : 'stale'} label=${connected ? tr('מסונכרן') : tr('לא מסונכרן')}></sw-badge>`}
        ${this.structureFlash ? html`<sw-badge data-structure-changed kind="live" label=${tr('מבנה עודכן')}></sw-badge>` : nothing}
      </div>
      ${this.error ? html`<sw-state-panel compact state="error" heading=${tr('הרענון האחרון נכשל')} hint=${this.error}></sw-state-panel>` : nothing}
      ${this.renameAllowed ? html`<place-rename @place-renamed=${() => void this.load()}></place-rename>` : nothing}
      ${bubble ? this.renderBubbleHead(d) : nothing}
      ${this.lay.renderBar()}
      ${this.lay.editing ? nothing : this.renderPresenceLine()}
      ${this.lay.editing ? nothing : this.renderSecurityStrip(d)}
      ${this.lay.editing || !d.area.map || !this.prefs.planSurfaces.includes('area') || !isApi() ? nothing : this.renderPlanCard(d)}
      ${arranging
        ? this.lay.stage(`card:${arranging.id}`, this.renderCard(arranging))
        : arrangingCustom
        ? this.lay.stage(arrangingCustom, this.renderCustomCard(arrangingCustom))
        : ordered.length || customKeys.length || cameraKeys.length || (this.lay.editing && withDevices.length > 0)
        ? html`<div class="fitbox" data-area-cards data-area-cam-mode=${mode} @pointerdown=${this.onSwipeDown} @pointerup=${this.onSwipeUp} @pointercancel=${() => (this.swipeFrom = null)}><div class=${classMap({ grid: true, 'lay-grid': this.lay.gridOn('cards') })} data-lay-grid="cards" data-lay-cols=${this.lay.gridCols('cards')} ?data-lay-phone-preview=${this.lay.phonePreview('cards')}>
            ${othersOff ? nothing : repeat(ordered, (c) => c.id, (c) => this.lay.wrap(`card:${c.id}`, this.renderCard(c)))}
            ${othersOff ? nothing : repeat(customKeys, (k) => k, (k) => this.lay.wrap(k, this.renderCustomCard(k)))}
            ${slots
              ? repeat(slots.shown, (s) => s.key, (s) => this.lay.wrap(s.slot, this.renderCameraCard(s.key)))
              : repeat(cameraKeys, (k) => k, (k) => this.lay.wrap(k, mode === 'preview' || (mode === 'bands' && !(this.bandCams === null || this.bandCams?.has(k))) ? this.renderCameraParked(k, mode) : this.renderCameraCard(k)))}
          </div></div>`
        : html`<sw-state-panel icon="home" data-devices-state="area_empty" state="empty" heading=${tr('אין התקנים באזור הזה')} hint=${tr('התקנים שישויכו לאזור יופיעו כאן.')}></sw-state-panel>`}
      ${anyControllable ? nothing : html`<div class="note" data-readonly-note>${tr('תצוגה לקריאה בלבד: מצב ההתקנים כפי שדווח.')}</div>`}
      ${bulk ? html`<devices-bulk-dialog @bulk-done=${() => void this.load()}></devices-bulk-dialog>` : nothing}
      ${this.canAssignArea ? this.renderAssignDialog() : nothing}
      ${this.lay.renderPanel()}
      ${bubble ? this.renderBubbleSheet() : nothing}
      ${this.renderQuickSheet(d)}
    </sw-page>`;
  }

  // ---------------------------------------------------------------- Bubble skin (phase C, 2026-10-02): the head pill, the
  // device sheet, the section separators and the pills (devices-area-bubble.ts draws them; the commands are this screen's own)

  private bubbleHost = {
    ctl: this.ctl,
    openSheet: (r: DeviceRow, card: CardId) => {
      this.sheet = { id: r.entity_id, card };
    },
    assignButton: (r: DeviceRow) => (this.canAssignArea ? html`<sw-button slot="subs" class="assign-btn" size="sm" variant="ghost" data-assign-entity=${r.entity_id} @click=${(e: Event) => { e.stopPropagation(); void this.openAssign(r); }}>${tr('שייך לאזור')}</sw-button>` : nothing),
  };

  /** K88 (plan.surfaces has "area"): the area's room on its floor's live plan, the room focused; the title opens the full map. */
  private renderPlanCard(d: DeviceAreaDetail) {
    const link = d.area.map!;
    return html`<sw-card class="plancard" data-area-plan-card heading=${tr('על התוכנית')}>
      <a slot="actions" class="plan-open" href=${mapHrefForArea(link) ?? ''} data-area-plan-open>${tr('למפה המלאה')}<sw-icon name="chevron" size=${12}></sw-icon></a>
      <explore-floor-map embedded compact .floorId=${link.floor_id} .focusZone=${link.zone_id} @area-open=${(e: CustomEvent<{ area_id: string | null }>) => this.onPlanAreaOpen(d, e.detail.area_id)}></explore-floor-map>
    </sw-card>`;
  }

  /** AREAPOPUP-297: a room of the plan card pressed - another area of the floor opens in the quick-control pop-up (this area itself is the screen). */
  private onPlanAreaOpen(d: DeviceAreaDetail, areaId: string | null) {
    if (!areaId || areaId === d.area.area_id) return;
    const fa = d.floor_areas.find((a) => a.area_id === areaId);
    if (!fa) return;
    const mode = pressTarget(this.phone, 'sheet', this.desktopArea);
    if (mode === 'screen') {
      location.hash = `#/devices/areas/${encodeURIComponent(areaId)}`;
      return;
    }
    const area: DeviceArea = { area_id: fa.area_id, name: fa.name, icon: fa.icon, floor_id: d.area.floor_id, counts: fa.counts, has_camera: false, can_bulk: d.can_bulk };
    this.quick = { area, mode };
  }

  private onQuickBulk = (e: CustomEvent<{ kind: BulkKind; position?: number; area: DeviceArea }>) => {
    const { kind, position, area } = e.detail;
    if (!this.bulkAllowed) return;
    void this.renderRoot.querySelector<DevicesBulkDialog>('devices-bulk-dialog')?.show({ scope: 'area', id: area.area_id, name: area.name, kind, position });
  };

  private renderQuickSheet(d: DeviceAreaDetail) {
    const q = this.quick;
    return html`<area-quick-sheet data-area-quick=${q?.area.area_id ?? nothing} .area=${q?.area ?? null} .floorName=${d.area.floor_name ?? ''} .mode=${q?.mode ?? 'drawer'} ?open=${!!q}
      ?canBulk=${this.bulkAllowed} @close=${() => (this.quick = null)} @area-bulk=${this.onQuickBulk}></area-quick-sheet>`;
  }

  /** The area's head pill: name, counts, the room temperature (its first temperature sensor), and "כבה הכל" for a bulk holder. */
  private renderBubbleHead(d: DeviceAreaDetail) {
    const c = d.counts;
    const parts = [c.lights_on ? tr('{n} דולקים', { n: ltrNum(c.lights_on) }) : '', c.climate_active + c.heating_active ? tr('{n} מיזוג', { n: ltrNum(c.climate_active + c.heating_active) }) : '', c.covers_open ? tr('{n} פתוחים', { n: ltrNum(c.covers_open) }) : ''].filter(Boolean);
    const state = [parts.length ? parts.join(' · ') : tr('{n} התקנים', { n: ltrNum(c.entities) }), d.area.floor_name ?? ''].filter(Boolean).join(' · ');
    const temp = d.cards.sensors.entities.find((r) => r.domain === 'sensor' && r.device_class === 'temperature' && r.available && r.value !== null && r.value !== undefined);
    const alarm = d.counts.alarm;
    return html`<sw-pill class="bhead" variant="plain" ring-static icon="home" .label=${bidi(d.area.name)} .state=${state} .hue=${hueOf(d.area.area_id)} tabindex="-1" data-area-head=${d.area.area_id}>
      ${temp ? html`<span slot="subs" class="chip plain" data-area-temperature title=${bidi(temp.name)}><sw-icon name="thermometer" size=${14}></sw-icon>${deg(temp.value)}</span>` : nothing}
      ${alarm ? html`<a slot="subs" class="chip" href="#/security/alarm" data-area-alarm title=${tr('לאזעקה')} style="text-decoration:none"><sw-icon name="shield" size=${14}></sw-icon>${ALARM_HE[alarm] ?? alarm}</a>` : nothing}
      ${this.bulkAllowed && (c.lights_on || c.switches_on) ? html`<button slot="subs" type="button" class="sb" aria-label=${tr('כבה הכל באזור')} data-area-all-off @click=${() => this.openCoverGroupBulk('all_off')}><sw-icon name="power" size=${18}></sw-icon></button>` : nothing}
    </sw-pill>`;
  }

  /** The open device's sheet: its own pill as the head, the full controls as the body. The row is read live from the loaded
   * area (a state push re-renders it), so the sheet follows the device like the pill does. */
  private renderBubbleSheet() {
    const s = this.sheet;
    const hit = s ? this.rowIndex().get(s.id) : undefined;
    const r = hit?.row;
    const card = s?.card ?? hit?.card ?? 'sensors';
    return html`<sw-sheet ?open=${!!r} heading=${r ? bidi(r.name) : ''} data-device-sheet=${r?.entity_id ?? ''} @close=${() => (this.sheet = null)}>
      ${r ? html`<sw-pill slot="head" variant="plain" ring-static .icon=${sectionIcon(card)} .label=${bidi(r.name)} .state=${rowLabel(r)} .hue=${hueOf(r.entity_id)} ?on=${r.active && r.available} fill-color=${card === 'lighting' ? 'var(--sw-lit)' : card === 'climate' || card === 'heating' ? (card === 'heating' ? 'var(--sw-heat)' : 'var(--sw-cool)') : 'var(--sw-accent-soft)'} tabindex="-1" data-sheet-head></sw-pill>${renderBubbleSheetBody(this.bubbleHost, r, card)}` : nothing}
    </sw-sheet>`;
  }

  /** A section in the bubble skin: a separator (icon, label, count, the fold on a phone, the bulk button) and its body. */
  private renderBubbleSection(c: DeviceCard, key: string, body: unknown) {
    const it = this.lay.item(key);
    const folded = this.phone && !this.lay.editing && this.folded(key, c.id === 'sensors');
    const actions = SECTION_BULK[c.id] && this.bulkAllowed && c.count && !this.lay.arranging(key)
      ? html`<span class="sec-bulk" data-section-bulk=${c.id} data-bulk-look=${this.lay.bulkLookOf(key)}>${sectionBulkActions(c.id, c.entities).map((a) => html`<button type="button" class="sb" aria-label=${`${a.label} · ${c.label}`} title=${a.label} data-section-bulk-kind=${a.kind} @click=${() => this.openCoverGroupBulk(a.kind)}><sw-icon .name=${a.icon} size=${18}></sw-icon></button>`)}</span>`
      : nothing;
    return html`${renderBubbleSep({ id: c.id, icon: it?.icon ?? sectionIcon(c.id), label: titleOf(it, c.label), count: c.count ? `${ltrNum(c.count)}` : '', fold: this.phone && !this.lay.editing ? { open: !folded, toggle: () => this.fold(key, !folded) } : null, actions })}
      ${folded ? nothing : body}`;
  }

  /** Owner 2026-09-30: a camera card - one camera as a live picture (screens/devices-camera-card.ts); its title is the
   * layout's own, else the camera's name. Placed by the layout like every card, so it fills the grid item it is given. */
  private renderCameraCard(key: string) {
    const it = this.lay.item(key);
    return html`<sw-card flush data-camera-card=${key} data-lay-key=${key}>
      <devices-camera-card .source=${this.lay.cameraOf(key) ?? null} .title=${it?.title ?? ''} .quality=${this.lay.qualityOf(key)} ?showQuality=${this.lay.editing} ?fill=${this.lay.gridOn('cards')}></devices-camera-card>
    </sw-card>`;
  }

  /** AREA-CAMS-PAGING-2600: a camera card that is not mounted - a band not shown (hidden; its place keeps the bands' geometry) or
   * the editor's light preview of a big camera set (the title and an icon: no player, no resolve, no picture request). */
  private renderCameraParked(key: string, mode: CamMode) {
    const it = this.lay.item(key);
    return html`<sw-card flush data-camera-card=${key} data-lay-key=${key} data-camera-parked=${mode}>
      <div class="cam-parked"><sw-icon name="camera" size=${22}></sw-icon>${it?.title ? html`<span>${bidi(it.title)}</span>` : nothing}</div>
    </sw-card>`;
  }

  /** AREA-CAMS-PAGING-2600: "מצלמות a–b מתוך N" beside the pager while the camera cards page (the wall's range text). */
  private renderCamRange(total: number) {
    const c = this.cams;
    if ((c.mode !== 'slots' && c.mode !== 'bands') || c.pages < 2 || !c.from) return nothing;
    return html`<span class="cam-range" data-area-cam-range=${`${c.from}-${c.to}/${total}`}>${tr('מצלמות {from}–{to} מתוך {total}', { from: c.from, to: c.to, total })}</span>`;
  }

  private renderCard(c: DeviceCard) {
    const e = CARD_EMPTY[c.id];
    const it = this.lay.item(`card:${c.id}`); // CR-007 6b: the layout's own title, icon and shown entities
    const ents = shownEntities(it, c.entities);
    // CR-007 6c: an arranged card (or the one being arranged) draws its tiles in the saved order / span / size
    const tiles = c.count ? this.lay.tiles(`card:${c.id}`, this.displayRows(c).map((r) => r.entity_id)) : null;
    const key = `card:${c.id}`;
    const bubble = this.skin.bubble;
    const body = c.count === 0
      ? html`<sw-state-panel icon="home" compact data-card-empty state="empty" heading=${e.heading} hint=${e.hint}></sw-state-panel>`
      : tiles
        ? this.renderArranged(c, tiles)
        : !ents.length
        ? html`<div class="count" data-card-all-hidden>${tr('כל ההתקנים בכרטיס הוסתרו בעורך הפריסה.')}</div>`
        : c.id === 'media' && this.mediaHook
        ? this.renderMedia(key, null, ents)
        : c.id === 'sensors'
          ? this.renderSensorsSection(key, ents)
          : bubble
            ? html`${c.id === 'covers' ? this.renderCoverGroupControl() : nothing}<div class="bgrid" data-bubble-grid=${c.id}>${repeat(ents, (r) => r.entity_id, (r) => renderBubblePill(this.bubbleHost, r, c.id))}</div>`
          : c.id === 'lighting' || c.id === 'switches'
            ? html`<div class="tiles">${repeat(ents, (r) => r.entity_id, (r) => this.renderTile(r, c.id))}</div>`
            : html`${c.id === 'covers' ? this.renderCoverGroupControl() : nothing}<div class="rows">${repeat(ents, (r) => r.entity_id, (r) => this.renderRow(r, c.id))}</div>`;
    // the bubble skin: the card is a bare container (the section is a separator + a grid of pills); the layout editor's
    // wrapper, keys and arranged tiles are untouched
    if (bubble) {
      return html`<sw-card data-card=${c.id} data-lay-key=${key} ?data-empty=${c.count === 0} data-bubble-card>${this.renderBubbleSection(c, key, body)}</sw-card>`;
    }
    return html`<sw-card data-card=${c.id} data-lay-key=${key} ?data-empty=${c.count === 0} ?row=${this.rowSections && c.id !== 'sensors' && c.id !== 'media'} ?collapsible=${this.phone && !this.lay.editing} ?collapsed=${this.phone && !this.lay.editing && this.folded(key, c.id === 'sensors')} @sw-card-toggle=${(ev: CustomEvent<{ collapsed: boolean }>) => this.fold(key, ev.detail.collapsed)} heading=${titleOf(it, c.label)} subheading=${c.count ? `${c.count === 1 ? tr('התקן אחד') : tr('{n} התקנים', { n: c.count })}${c.id === 'lighting' || c.id === 'switches' || c.id === 'climate' || c.id === 'heating' || c.id === 'covers' || c.id === 'media' ? ` · ${c.active === 1 ? tr('אחד פעיל') : tr('{n} פעילים', { n: c.active })}` : ''}` : ''}>
      ${this.renderSectionBulk(c, key)}
      <sw-icon slot="actions" .name=${it?.icon ?? CARD_ICON[c.id]} size=${18}></sw-icon>
      ${body}
    </sw-card>`;
  }

  // ---------------------------------------------------------------- owner decisions 2026-09-30: the area redesign

  /** The "sequential sections" direction draws each section as a row (title at the side) - only in the automatic layout. */
  private get rowSections(): boolean {
    return this.design === 'sections' && !this.phone && !this.lay.gridOn('cards');
  }

  /** A phone folds its sections (the sensors section starts folded); a section the user opened or closed stays so. */
  private folded(key: string, byDefault: boolean): boolean {
    return this.foldState.has(key) ? this.foldState.get(key)! : byDefault;
  }

  private fold(key: string, collapsed: boolean) {
    this.foldState = new Map(this.foldState).set(key, collapsed);
  }

  /** The section's "כבה הכל" button(s): the registry (devices-area-design.ts SECTION_BULK) decides which sections have one
   * and what it sends; the section's `bulk_look` (edit mode) decides icon / text / both. Every press opens the bulk flow's
   * confirmation dialog - nothing is sent from here. A holder of devices.control_bulk only (`can_bulk` of the area). */
  private renderSectionBulk(c: DeviceCard, key: string) {
    if (!SECTION_BULK[c.id] || !this.bulkAllowed || !c.count || this.lay.arranging(key)) return nothing;
    const actions = sectionBulkActions(c.id, c.entities); // ALLON: "הדלק הכל" only while something there could be turned on
    const look: BulkLook = this.lay.bulkLookOf(key);
    return html`<span slot="actions" class="sec-bulk" data-section-bulk=${c.id} data-bulk-look=${look}>${actions.map((a) =>
      look === 'icon'
        ? html`<sw-button size="sm" iconOnly icon=${a.icon} label=${a.label} data-section-bulk-kind=${a.kind} @click=${() => this.openCoverGroupBulk(a.kind)}></sw-button>`
        : html`<sw-button size="sm" icon=${look === 'both' ? a.icon : undefined} data-section-bulk-kind=${a.kind} @click=${() => this.openCoverGroupBulk(a.kind)}>${a.label}</sw-button>`,
    )}</span>`;
  }

  /** The strip above the sections: the security state at a glance (locks, the alarm, cameras, doors), read-only - the way in
   * to the alarm is its own screen. Only what the area has; absent when it has none of it. */
  private renderSecurityStrip(d: DeviceAreaDetail) {
    const rows = d.cards.security.entities;
    if (!rows.length) return nothing;
    const chip = (r: DeviceRow) => {
      const unavailable = !r.available || r.state === 'unavailable';
      const icon: IconName = r.kind === 'lock' ? (r.locked ? 'lock' : 'unlock') : r.kind === 'alarm' ? 'shield' : r.kind === 'camera' ? 'camera' : 'door';
      const tone = unavailable ? 'off' : r.kind === 'lock' ? (r.locked ? 'ok' : 'warn') : r.kind === 'alarm' ? (r.state === 'triggered' ? 'bad' : r.armed ? 'ok' : 'warn') : r.kind === 'camera' ? 'ok' : r.state === 'on' ? 'warn' : 'ok';
      const text = r.kind === 'camera' ? tr('מקוון') : rowLabel(r);
      const inner = html`<sw-icon .name=${icon} size=${14}></sw-icon><b title=${r.name}>${bidi(r.name)}</b><span>${text}</span>`;
      return r.kind === 'alarm'
        ? html`<a class="sec-chip ${tone}" href="#/security/alarm" data-sec-chip=${r.entity_id} title=${tr('לאזעקה')}>${inner}</a>`
        : html`<span class="sec-chip ${tone}" data-sec-chip=${r.entity_id}>${inner}</span>`;
    };
    return html`<div class="sec-strip" data-security-strip role="group" aria-label=${tr('אבטחה')}><span class="sec-lbl"><sw-icon name="shield" size=${15}></sw-icon>${tr('אבטחה')}</span>${rows.map(chip)}</div>`;
  }

  /**
   * The sensors section (owner 2026-09-30): the MAIN strip on top - temperature, humidity, motion and door, only those the
   * area has, or the owner's own pick of any sensors of the installation (edit mode) - and "עוד N חיישנים" folding the rest
   * away. A room whose sensors are none of those four shows them all, as before.
   */
  private renderSensorsSection(key: string, ents: DeviceRow[]) {
    const idx = this.rowIndex();
    const byId = new Map([...idx].map(([id, x]) => [id, x.row]));
    const areaRows = [...idx.values()].filter((x) => !this.extra.has(x.row.entity_id)).map((x) => x.row);
    const { rows: main } = mainStrip(this.lay.mainOf(key), byId, areaRows);
    const mainIds = new Set(main.map((r) => r.entity_id));
    const rest = ents.filter((r) => !mainIds.has(r.entity_id));
    if (!main.length) return this.renderSensorGroups(ents);
    const open = this.sensOpen.has(key);
    const toggle = () => {
      const next = new Set(this.sensOpen);
      if (open) next.delete(key);
      else next.add(key);
      this.sensOpen = next;
    };
    if (this.skin.bubble) {
      return html`<div class="kv" data-main-sensors>${main.map((r) => renderBubbleSensorTile(r, mainSlotOf(r)))}</div>
        ${rest.length ? html`<button type="button" class="bmore" data-sensors-more aria-expanded=${String(open)} @click=${toggle}>${open ? tr('הסתר חיישנים') : tr('עוד {n} חיישנים', { n: rest.length })}</button>${open ? this.renderSensorGroups(rest) : nothing}` : nothing}`;
    }
    return html`<div class="main-sensors" data-main-sensors>${main.map((r) => this.renderMainSensor(r))}</div>
      ${rest.length ? html`<button type="button" class="more-sens" data-sensors-more aria-expanded=${String(open)} @click=${toggle}>${open ? tr('הסתר חיישנים') : tr('עוד {n} חיישנים', { n: rest.length })}</button>${open ? this.renderSensorGroups(rest) : nothing}` : nothing}`;
  }

  private renderMainSensor(r: DeviceRow) {
    if (this.skin.bubble) return renderBubbleSensorTile(r, mainSlotOf(r));
    const slot = mainSlotOf(r);
    const icon: IconName = slot === 'temperature' ? 'sensor' : slot === 'humidity' ? 'sensor' : slot === 'motion' ? 'activity' : slot === 'door' ? 'door' : 'sensor';
    const unavailable = !r.available || r.state === 'unavailable';
    const value = unavailable ? tr('לא זמין') : r.domain === 'sensor' && r.value !== null && r.value !== undefined ? sensorValueText(r.value, r.unit, 'tight') : rowLabel(r);
    return html`<div class=${classMap({ msens: true, unavailable, hot: r.domain === 'binary_sensor' && r.state === 'on' })} data-main-sensor=${r.entity_id} data-slot=${slot ?? ''} title=${entityLabel(r)}>
      <sw-icon .name=${icon} size=${16}></sw-icon><div class="mv"><b>${value}</b><span>${bidi(r.name)}</span></div>
    </div>`;
  }

  /** The edit bar's own control (a holder of screen.personalize only): this browser's direction, over the installation's. */
  private renderDesignPersonal() {
    if (!this.mayPersonalize) return nothing;
    const own = this.personalDesign();
    return html`<span class="design-personal" data-design-personal><label>${tr('כיוון תצוגה (רק אצלי)')}
      <select data-design-personal-select @change=${(ev: Event) => this.setPersonalDesign(((ev.target as HTMLSelectElement).value as AreaDesign | ''))}>
        <option value="" ?selected=${!own}>${tr('ברירת המערכת')} · ${AREA_DESIGN_LABEL[this.installationDesign]}</option>
        ${AREA_DESIGNS.map((k) => html`<option value=${k} ?selected=${own === k}>${AREA_DESIGN_LABEL[k]}</option>`)}
      </select></label></span>`;
  }

  /** CR-007 6c: a card's devices as arranged - one grid of TILE_COLS columns in the saved order, each tile with its
   * span, size and title (the device's own row / tile inside; its controls unchanged). The card's numbers (heading,
   * the floor chips) still count every device, hidden or not; a sensors card arranged by hand is one list. */
  private renderArranged(c: DeviceCard, tiles: TileEntry[], custom?: { key: string; cardOf: (id: string) => CardId }) {
    if (!tiles.length) return html`<div class="count" data-card-all-hidden>${tr('כל ההתקנים בכרטיס הוסתרו בעורך הפריסה.')}</div>`;
    const key = custom?.key ?? `card:${c.id}`;
    const byId = new Map(c.entities.map((r) => [r.entity_id, r]));
    return html`${!custom && c.id === 'covers' && !this.lay.arranging(key) ? this.renderCoverGroupControl() : nothing}<div class="tiles lay-tgrid" data-lay-tiles=${custom ? key : c.id}>${repeat(
      tiles,
      (x) => x.id,
      (x, i) => {
        const raw = byId.get(x.id)!;
        const r = x.t.title ? { ...raw, name: x.t.title } : raw; // the custom title is text only (Lit escapes it)
        const style = custom ? custom.cardOf(x.id) : c.id; // a custom card draws each device the way its own card does
        return this.lay.wrapTile(key, x, i, tiles.length, TILE_CARDS.has(style) ? this.renderTile(r, style) : this.renderRow(r, style));
      },
    )}</div>`;
  }

  // ---------------------------------------------------------------- CR-015: the media card draws screens, not entities

  /** The media card (built-in or from the library) is drawn by `<media-area-card>` when the caller may see media at all
   * (media.read; the demo has the mock). Without it - or with the feature off, or no approved screen in the area - the
   * card keeps its rows exactly as before. */
  private get mediaHook(): boolean {
    return !isApi() || canAnywhere('media.read');
  }

  /** A row the media card's cards replace: a media player that is not a speaker or a receiver once the card draws screens (the server
   * dedupes the endpoints of one screen into one card), and a speaker or receiver once it also draws the area's players (CR-016). */
  private isScreenRow(r: DeviceRow, screens: boolean, players: boolean): boolean {
    if (r.domain !== 'media_player') return false;
    return r.device_class === 'speaker' || r.device_class === 'receiver' ? players : screens;
  }

  private renderMedia(key: string, entityIds: string[] | null, rows: DeviceRow[]) {
    const d = this.detail!;
    const st = this.mediaCount.get(key);
    const rest = st === undefined ? [] : rows.filter((r) => !this.isScreenRow(r, st.n > 0, st.p > 0));
    const look: BulkLook = this.lay.bulkLookOf(key);
    const ask = () => this.renderRoot.querySelector<HTMLElement & { ask: () => Promise<void> }>(`media-area-card[data-media-card="${key}"]`)?.ask();
    return html`${st?.off && !this.lay.arranging(key)
        ? html`<span slot="actions" class="sec-bulk" data-section-bulk="media" data-bulk-look=${look}>${look === 'icon'
            ? html`<sw-button size="sm" iconOnly icon="power" label=${tr('כבה הכל')} data-section-bulk-kind="screens_off" @click=${ask}></sw-button>`
            : html`<sw-button size="sm" icon=${look === 'both' ? 'power' : undefined} data-section-bulk-kind="screens_off" @click=${ask}>${tr('כבה הכל')}</sw-button>`}</span>`
        : nothing}
      <media-area-card external data-media-card=${key} .areaId=${d.area.area_id} .areaName=${d.area.name} .entityIds=${entityIds}
        @media-area-state=${(e: CustomEvent<{ screens: number; players?: number; canOff: boolean }>) => {
          const p = e.detail.players ?? 0;
          if (st?.n === e.detail.screens && st.p === p && st.off === e.detail.canOff) return;
          this.mediaCount = new Map(this.mediaCount).set(key, { n: e.detail.screens, p, off: e.detail.canOff });
        }}></media-area-card>
      ${rest.length ? html`<div class="rows">${repeat(rest, (r) => r.entity_id, (r) => this.renderRow(r, 'media'))}</div>` : nothing}`;
  }

  /**
   * Owner request 2026-09-30 (card library): a custom card - its own name, colours, size and device list (any devices of
   * the area, several cards of one type), drawn with the same tiles / rows as the built-in cards, each device the way its
   * own card draws it (a lighting device as a tile with its switch, a climate device as its row ...). The controls are the
   * same single-entity controls with the same permission checks.
   */
  private renderCustomCard(key: string) {
    const custom = this.lay.customOf(key);
    if (!custom || !isCardType(custom.type)) return html``;
    const info = CARD_TYPES[custom.type];
    const it = this.lay.item(key);
    const idx = this.rowIndex();
    const cardOf = (id: string): CardId => idx.get(id)?.card ?? 'sensors';
    const rows = shownEntities(it, this.customRows(key));
    const all = this.customRows(key);
    const pseudo: DeviceCard = { id: 'sensors', label: info.label, entities: all, count: all.length, active: all.filter((r) => r.active).length };
    const tiles = all.length ? this.lay.tiles(key, all.map((r) => r.entity_id)) : null;
    const tileRows = rows.filter((r) => TILE_CARDS.has(cardOf(r.entity_id)));
    const listRows = rows.filter((r) => !TILE_CARDS.has(cardOf(r.entity_id)));
    const bubble = this.skin.bubble;
    const body = !all.length
      ? html`<div class="count" data-card-empty>${tr('אין בכרטיס התקנים. בחרו התקנים בחלונית המאפיינים של הכרטיס.')}</div>`
      : tiles
        ? this.renderArranged(pseudo, tiles, { key, cardOf })
        : !rows.length
          ? html`<div class="count" data-card-all-hidden>${tr('כל ההתקנים בכרטיס הוסתרו בעורך הפריסה.')}</div>`
          : custom.type === 'media' && this.mediaHook
          ? this.renderMedia(key, custom.entities ?? null, rows)
          : bubble
            ? html`<div class="bgrid" data-bubble-grid=${custom.type}>${repeat(rows, (r) => r.entity_id, (r) => renderBubblePill(this.bubbleHost, r, cardOf(r.entity_id)))}</div>`
          : html`${tileRows.length ? html`<div class="tiles">${repeat(tileRows, (r) => r.entity_id, (r) => this.renderTile(r, cardOf(r.entity_id)))}</div>` : nothing}${listRows.length ? html`<div class="rows">${repeat(listRows, (r) => r.entity_id, (r) => this.renderRow(r, cardOf(r.entity_id)))}</div>` : nothing}`;
    if (bubble) {
      const sepCard: DeviceCard = { ...pseudo, id: (isCardType(custom.type) && (CARD_IDS as string[]).includes(custom.type) ? custom.type : 'sensors') as CardId, label: titleOf(it, info.label) };
      return html`<sw-card data-custom-card=${key.slice(5)} data-card-type=${custom.type} data-lay-key=${key} ?data-empty=${all.length === 0} data-bubble-card>${renderBubbleSep({ id: sepCard.id, icon: it?.icon ?? info.icon, label: sepCard.label, count: all.length ? `${ltrNum(all.length)}` : '' })}${body}</sw-card>`;
    }
    return html`<sw-card data-custom-card=${key.slice(5)} data-card-type=${custom.type} data-lay-key=${key} ?data-empty=${all.length === 0} heading=${titleOf(it, info.label)} subheading=${all.length ? (all.length === 1 ? tr('התקן אחד') : tr('{n} התקנים', { n: all.length })) : ''}>
      <sw-icon slot="actions" .name=${it?.icon ?? info.icon} size=${18}></sw-icon>
      ${body}
    </sw-card>`;
  }

  /** CR-007 slice 4: the sensors card grouped by device class, compact - temperature, humidity, power/energy,
   * illuminance, CO2, battery and generic numeric sensors, plus the binary sensors outside the security set. */
  private renderSensorGroups(entities: DeviceRow[]) {
    const groups = new Map<string, DeviceRow[]>();
    for (const r of entities) {
      const g = r.group ?? 'other';
      const list = groups.get(g);
      if (list) list.push(r);
      else groups.set(g, [r]);
    }
    const keys = [...groups.keys()].sort((a, b) => {
      const ia = SENSOR_GROUP_ORDER.indexOf(a);
      const ib = SENSOR_GROUP_ORDER.indexOf(b);
      if (ia === -1 && ib === -1) return a === 'other' ? 1 : b === 'other' ? -1 : a.localeCompare(b);
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
    if (this.skin.bubble) {
      return html`<div class="sensor-groups">${keys.map((g) => html`<div class="sensor-group" data-sensor-group=${g}>
        <div class="bsh">${SENSOR_GROUP_LABELS[g] ?? g}</div>
        <div class="bgrid" data-bubble-grid="sensors">${repeat(groups.get(g)!, (r) => r.entity_id, (r) => renderBubblePill(this.bubbleHost, r, 'sensors'))}</div>
      </div>`)}</div>`;
    }
    return html`<div class="sensor-groups">${keys.map((g) => html`<div class="sensor-group" data-sensor-group=${g}>
      <div class="sensor-group-label">${SENSOR_GROUP_LABELS[g] ?? g}</div>
      <div class="tiles">${repeat(groups.get(g)!, (r) => r.entity_id, (r) => this.renderTile(r, 'sensors'))}</div>
    </div>`)}</div>`;
  }

  private renderTile(raw: DeviceRow, card: CardId) {
    if (this.skin.bubble) return renderBubblePill(this.bubbleHost, raw, card);
    const controllable = raw.can_control && raw.available && raw.state !== 'unavailable' && (card === 'lighting' || card === 'switches') && !EQUIPMENT_DOMAINS.has(raw.domain);
    // LAT1 (owner 2026-10-08): the tile follows the tap at once - its colour and state word show the power target while the
    // command is pending or just confirmed; `data-reported` keeps what Home Assistant last reported, a rollback restores it
    const r = controllable ? this.ctl.shownRow(raw) : raw;
    const unavailable = !r.available || r.state === 'unavailable';
    const icon: IconName = card === 'lighting' ? 'light' : card === 'switches' ? 'bolt' : 'sensor';
    const value =
      card === 'sensors'
        ? r.domain === 'sensor'
          ? r.value !== null && r.value !== undefined
            ? sensorValueText(r.value, r.unit, 'spaced')
            : (r.state ?? '—')
          : rowLabel(r)
        : rowLabel(r);
    const on = r.active && !unavailable;
    return html`<div class=${classMap({ tile: true, on, off: !on && !unavailable, unavailable, pending: controllable && this.ctl.rowPendingVisible(r.entity_id) })} data-entity=${r.entity_id} data-activity=${ifDefined(activityTag(r, rowLabel(r)))} data-active=${String(on)} data-reported=${String(raw.active && !unavailable)} ?data-can-control=${controllable} title=${entityLabel(r)}>
      <div class="t"><sw-icon .name=${icon} size=${15}></sw-icon><span>${bidi(r.name)}</span>${controllable ? this.ctl.renderPowerToggle(r) : nothing}</div>
      <div class="s">${unavailable ? tr('לא זמין') : value}</div>
      ${card === 'sensors' && r.last_changed ? html`<div class="lc" data-last-changed>${fmtTime(r.last_changed)}</div>` : nothing}
      ${controllable && card === 'lighting' && isDimmable(r) && (on || this.ctl.live<boolean>(r.entity_id, 'power') === true) ? this.ctl.renderBrightnessSlider(r) : nothing}
      ${controllable ? this.ctl.renderCmdStatus(r.entity_id) : nothing}
      ${r.alarm_managed ? html`<div class="managed-note" data-alarm-managed>${r.managed_label ?? tr('נשלט ממסך האזעקה')} · <a href="#/security/alarm">${tr('לאזעקה')}</a></div>` : nothing}
      ${this.renderAssignButton(r)}
    </div>`;
  }

  // ---------------------------------------------------------------- CR-007 slice 4: covers card - the "כל התריסים"
  // group control (open all / stop all / close all / position all), the same server-enforced bulk path (never a
  // fan-out path of its own) as the floor/area/building menus - just started from here, with kind covers_open /
  // covers_stop / covers_close / covers_position, scoped to this area.

  /** Wording/icon per device class (CR-007 slice 4): shutter/blind/curtain/awning/window get the shutter controls;
   * door/garage/gate stay read-only (server-side `can_control` is already false for them). */
  private coverLabel(r: DeviceRow): string {
    if (r.door_class) return DOOR_COVER_LABELS[r.device_class ?? ''] ?? tr('דלת / שער');
    return COVER_CLASS_LABEL[r.device_class ?? ''] ?? tr('תריס');
  }

  private get coverGroupAllowed(): boolean {
    return this.bulkAllowed && (this.detail?.counts.covers ?? 0) > 0;
  }

  private openCoverGroupBulk(kind: BulkKind, position?: number) {
    const d = this.detail;
    if (!d) return;
    void this.renderRoot.querySelector<DevicesBulkDialog>('devices-bulk-dialog')?.show({ scope: 'area', id: d.area.area_id, name: d.area.name, kind, position });
  }

  private renderCoverGroupControl() {
    if (!this.coverGroupAllowed) return nothing;
    if (this.skin.bubble) {
      // the bubble skin: one pill for every cover of the area - a position slider (sent on "קבע") and open / stop / close
      const v = this.coverGroupPosition;
      return html`<sw-pill class="bgroup" variant="slider" icon="layers" label=${tr('כל התריסים')} .state=${`${tr('מיקום לכולם')} · ${ltrNum(v)}%`} .value=${v / 100} on fill-color="var(--sw-accent-soft)" keep-text data-cover-group
        @input=${(e: CustomEvent<{ value: number }>) => (this.coverGroupPosition = Math.round(e.detail.value * 100))} @toggle=${() => (this.coverGroupPosition = v > 0 ? 0 : 100)}>
        <button slot="subs" type="button" class="sb" aria-label=${tr('פתח הכל')} data-cover-group-kind="covers_open" @click=${() => this.openCoverGroupBulk('covers_open')}><sw-icon name="arrowUp" size=${18}></sw-icon></button>
        <button slot="subs" type="button" class="sb" aria-label=${tr('עצור הכל')} data-cover-group-kind="covers_stop" @click=${() => this.openCoverGroupBulk('covers_stop')}><sw-icon name="pause" size=${18}></sw-icon></button>
        <button slot="subs" type="button" class="sb" aria-label=${tr('סגור הכל')} data-cover-group-kind="covers_close" @click=${() => this.openCoverGroupBulk('covers_close')}><sw-icon name="arrowDown" size=${18}></sw-icon></button>
        <button slot="subs" type="button" class="chip on" data-cover-group-kind="covers_position" @click=${() => this.openCoverGroupBulk('covers_position', this.coverGroupPosition)}>${tr('קבע {n}%', { n: ltrNum(v) })}</button>
      </sw-pill>`;
    }
    const setPos = (ev: Event) => (this.coverGroupPosition = Number((ev.target as HTMLInputElement).value));
    return html`<div class="cover-group" data-cover-group>
      <span class="lbl">${tr('כל התריסים')}:</span>
      <sw-button size="sm" data-cover-group-kind="covers_open" @click=${() => this.openCoverGroupBulk('covers_open')}>${tr('פתח הכל')}</sw-button>
      <sw-button size="sm" data-cover-group-kind="covers_stop" @click=${() => this.openCoverGroupBulk('covers_stop')}>${tr('עצור הכל')}</sw-button>
      <sw-button size="sm" data-cover-group-kind="covers_close" @click=${() => this.openCoverGroupBulk('covers_close')}>${tr('סגור הכל')}</sw-button>
      <input type="range" data-cover-group-position-input min="0" max="100" .value=${String(this.coverGroupPosition)} @input=${setPos} @click=${(e: Event) => e.stopPropagation()} aria-label=${tr('מיקום לכל התריסים')} />
      <span class="ctl-val">${ltrNum(this.coverGroupPosition)}%</span>
      <sw-button size="sm" variant="primary" data-cover-group-kind="covers_position" @click=${() => this.openCoverGroupBulk('covers_position', this.coverGroupPosition)}>${tr('קבע מיקום לכולם')}</sw-button>
    </div>`;
  }

  // ---------------------------------------------------------------- CR-007 slice 4: assign an unassigned entity

  private get canAssignArea(): boolean {
    return this.detail?.area.area_id === 'unassigned' && this.detail?.can_assign_area === true;
  }

  private renderAssignButton(r: DeviceRow) {
    if (!this.canAssignArea) return nothing;
    return html`<sw-button class="assign-btn" size="sm" variant="ghost" data-assign-entity=${r.entity_id} @click=${(e: Event) => { e.stopPropagation(); void this.openAssign(r); }}>${tr('שייך לאזור')}</sw-button>`;
  }

  private async openAssign(r: DeviceRow) {
    this.assigning = r;
    this.assignTarget = '';
    this.assignError = '';
    this.assignBusy = false;
    if (!this.assignAreas) {
      try {
        const t = await getDevicesTree();
        this.assignAreas = this.flattenAreas(t);
      } catch (err) {
        this.assignError = describeError(err);
      }
    }
  }

  /** The areas offered by the assign dialog: every HA area this caller's tree carries, floor name alongside. */
  private flattenAreas(t: DeviceTree): { area_id: string; name: string; floor_name: string | null; sub_name?: string }[] {
    const sub = new Map(t.floors.flatMap((f) => (f.sub_areas ?? []).flatMap((s) => s.area_ids.map((id) => [id, s.name] as const))));
    return t.floors.flatMap((f) => f.areas.map((a) => ({ area_id: a.area_id, name: a.name, floor_name: f.floor_id === 'none' ? null : f.name, sub_name: sub.get(a.area_id) })));
  }

  private closeAssign = () => {
    if (this.assignBusy) return;
    this.assigning = null;
  };

  private async confirmAssign() {
    const r = this.assigning;
    if (!r || !this.assignTarget || this.assignBusy) return;
    this.assignBusy = true;
    this.assignError = '';
    try {
      await assignEntityArea(r.entity_id, this.assignTarget);
      this.assigning = null;
      void this.load();
    } catch (err) {
      this.assignError = describeError(err);
    } finally {
      this.assignBusy = false;
    }
  }

  private renderAssignDialog() {
    const r = this.assigning;
    if (!r) return html`<sw-dialog data-assign-dialog="closed"></sw-dialog>`;
    return html`<sw-dialog open data-assign-dialog="open" heading=${tr('שיוך לאזור')} subheading=${bidi(r.name)} @close=${this.closeAssign}>
      ${this.assignError ? html`<div class="assign-err" data-assign-error>${this.assignError}</div>` : nothing}
      ${this.assignAreas === null
        ? html`<div class="assign-muted">${tr('טוען אזורים…')}</div>`
        : html`<select class="assign-select" data-assign-select aria-label=${tr('אזור')} @change=${(e: Event) => (this.assignTarget = (e.target as HTMLSelectElement).value)}>
            <option value="" ?selected=${!this.assignTarget} disabled>${tr('בחרו אזור')}</option>
            ${this.assignAreas.map((a) => html`<option value=${a.area_id} ?selected=${a.area_id === this.assignTarget}>${bidi(a.name)}${a.floor_name ? ` · ${bidi(a.floor_name)}` : ''}${a.sub_name ? ` · ${bidi(a.sub_name)}` : ''}</option>`)}
          </select>`}
      <div class="assign-actions">
        <sw-button data-assign-cancel autofocus @click=${this.closeAssign}>${tr('ביטול')}</sw-button>
        <sw-button data-assign-confirm variant="primary" ?disabled=${!this.assignTarget || this.assignBusy} @click=${() => void this.confirmAssign()}>${tr('שייך')}</sw-button>
      </div>
    </sw-dialog>`;
  }

  private renderRow(raw: DeviceRow, card: CardId) {
    if (this.skin.bubble) return renderBubblePill(this.bubbleHost, raw, card);
    const controllable = raw.can_control && raw.available && raw.state !== 'unavailable' && (card === 'climate' || card === 'heating' || card === 'covers' || card === 'media');
    const r = raw; // the row's text is always what HA last reported; only the controls show a pending target
    const unavailable = !r.available || r.state === 'unavailable';
    const on = r.active && !unavailable;
    const pendingCls = controllable && this.ctl.rowPendingVisible(r.entity_id);
    if (card === 'climate' || card === 'heating') {
      const isClimate = r.domain === 'climate';
      return html`<div class=${classMap({ row: true, on, unavailable, pending: pendingCls })} data-entity=${r.entity_id} data-activity=${ifDefined(activityTag(r, rowLabel(r)))} data-active=${String(r.active)} ?data-can-control=${controllable} title=${entityLabel(r)}>
        <span class="n">${bidi(r.name)}</span>
        <span class="v big">${unavailable ? tr('לא זמין') : isClimate ? deg(r.current_temperature) : rowLabel(r)}</span>
        ${isClimate && !unavailable
          ? html`<div class="d">
              <span>${tr('מצב')}: ${rowLabel(r)}</span>
              ${r.hvac_action ? html`<span>${HVAC_ACTION_HE[r.hvac_action] ?? r.hvac_action}</span>` : nothing}
              ${r.target_temperature !== null && r.target_temperature !== undefined ? html`<span>${tr('יעד {t}', { t: deg(r.target_temperature) })}</span>` : nothing}
              ${r.target_temp_low !== null && r.target_temp_low !== undefined && r.target_temp_high !== null && r.target_temp_high !== undefined ? html`<span>${tr('טווח {low}–{high}', { low: deg(r.target_temp_low), high: deg(r.target_temp_high) })}</span>` : nothing}
              ${r.fan_mode ? html`<span>${tr('מאוורר')}: ${climateWord('fan', r.fan_mode)}</span>` : nothing}
              ${r.preset_mode ? html`<span>${tr('מצב מוגדר')}: ${climateWord('preset', r.preset_mode)}</span>` : nothing}
              ${r.swing_mode ? html`<span>${tr('נדנוד')}: ${climateWord('swing', r.swing_mode)}</span>` : nothing}
              ${r.target_humidity !== null && r.target_humidity !== undefined ? html`<span>${tr('לחות יעד {n}%', { n: ltrNum(r.target_humidity) })}</span>` : nothing}
            </div>`
          : r.domain === 'humidifier' && !unavailable
            ? html`<div class="d">
                ${r.mode ? html`<span>${tr('מצב')}: ${climateWord('hmode', r.mode)}</span>` : nothing}
                ${r.current_humidity !== null && r.current_humidity !== undefined ? html`<span>${tr('לחות {n}%', { n: ltrNum(r.current_humidity) })}</span>` : nothing}
                ${r.target_humidity !== null && r.target_humidity !== undefined ? html`<span>${tr('יעד {t}', { t: `${ltrNum(r.target_humidity)}%` })}</span>` : nothing}
              </div>`
            : nothing}
        ${controllable ? this.ctl.renderClimateControls(r) : nothing}
        ${controllable ? this.ctl.renderCmdStatus(r.entity_id) : nothing}
        ${this.renderAssignButton(r)}
      </div>`;
    }
    if (card === 'covers') {
      const coverIcon: IconName = r.door_class ? (COVER_CLASS_ICON[r.device_class ?? ''] ?? 'lock') : 'layers';
      return html`<div class=${classMap({ row: true, on, unavailable, pending: pendingCls })} data-entity=${r.entity_id} data-activity=${ifDefined(activityTag(r, rowLabel(r)))} data-active=${String(r.active)} data-door-class=${String(!!r.door_class)} ?data-can-control=${controllable} title=${entityLabel(r)}>
        <span class="n nk">${r.door_class ? html`<sw-icon .name=${coverIcon} size=${14}></sw-icon>` : nothing}<span class="nt">${bidi(r.name)}</span><span class="muted">· ${this.coverLabel(r)}</span></span>
        <span class="v">${rowLabel(r)}</span>
        ${r.position !== null && r.position !== undefined && !unavailable ? html`<div class="bar" role="img" aria-label=${tr('פתוח {n}%', { n: r.position })}><i style=${`inline-size:${r.position}%`}></i></div>` : nothing}
        ${r.tilt !== null && r.tilt !== undefined && !unavailable ? html`<div class="d"><span>${tr('הטיה {n}%', { n: ltrNum(r.tilt) })}</span></div>` : nothing}
        ${r.door_class ? html`<div class="d"><span>${tr('דלת / שער - תנועה של מעבר, לקריאה בלבד כאן')}</span></div>` : nothing}
        ${controllable ? this.ctl.renderCoverControls(r) : nothing}
        ${controllable ? this.ctl.renderCmdStatus(r.entity_id) : nothing}
        ${this.renderAssignButton(r)}
      </div>`;
    }
    if (card === 'security') {
      let badge: { kind: StateKind; label: string };
      if (unavailable) badge = { kind: 'offline', label: tr('לא זמין') };
      else if (r.kind === 'lock') badge = r.locked ? { kind: 'live', label: tr('נעול') } : { kind: 'stale', label: rowLabel(r) };
      else if (r.kind === 'alarm') badge = { kind: alarmTone(r.state), label: rowLabel(r) };
      else if (r.kind === 'camera') badge = { kind: 'neutral', label: tr('מצלמת התקן') };
      else badge = { kind: r.state === 'on' ? 'stale' : 'neutral', label: rowLabel(r) };
      const kindIcon: IconName = r.kind === 'lock' ? (r.locked ? 'lock' : 'unlock') : r.kind === 'alarm' ? 'shield' : r.kind === 'camera' ? 'camera' : 'sensor';
      return html`<div class=${classMap({ row: true, unavailable })} data-entity=${r.entity_id} data-activity=${ifDefined(activityTag(r, rowLabel(r)))} data-kind=${r.kind ?? ''} title=${entityLabel(r)}>
        <span class="n"><sw-icon .name=${kindIcon} size=${14}></sw-icon> ${bidi(r.name)}</span>
        <sw-badge kind=${badge.kind} label=${badge.label}></sw-badge>
        ${r.kind === 'camera' ? html`<div class="d"><span>${tr('אין תמונה ממצלמת התקן במסך הזה עדיין; מצלמות ה־NVR מוצגות ב"מצלמות".')}</span></div>` : nothing}
        ${this.renderAssignButton(r)}
      </div>`;
    }
    // media
    return html`<div class=${classMap({ row: true, on, unavailable, pending: pendingCls })} data-entity=${r.entity_id} data-activity=${ifDefined(activityTag(r, rowLabel(r)))} data-active=${String(r.active)} ?data-can-control=${controllable} title=${entityLabel(r)}>
      <span class="n"><sw-icon name="play" size=${14}></sw-icon> ${bidi(r.name)}</span>
      <span class="v">${rowLabel(r)}</span>
      ${!unavailable && (r.media_title || r.source || r.volume_pct !== null)
        ? html`<div class="d">
            ${r.media_title ? html`<span>${r.media_title}</span>` : nothing}
            ${r.source ? html`<span>${tr('מקור')}: ${r.source}</span>` : nothing}
            ${r.volume_pct !== null && r.volume_pct !== undefined ? html`<span>${tr('עוצמה {n}%', { n: ltrNum(r.volume_pct) })}${r.muted ? ` · ${tr('מושתק')}` : ''}</span>` : nothing}
          </div>`
        : nothing}
      ${controllable ? this.ctl.renderMediaControls(r) : nothing}
      ${controllable ? this.ctl.renderCmdStatus(r.entity_id) : nothing}
      ${this.renderAssignButton(r)}
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'devices-area': DevicesArea;
  }
}

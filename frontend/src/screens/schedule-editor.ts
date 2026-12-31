import { LitElement, html, css, nothing } from 'lit';
import { KeyedMemo } from './editor-guards';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-page';
import '../components/sw-button';
import '../components/sw-icon';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import '../components/sw-dialog';
import '../components/sw-toggle';
import '../components/sw-state-panel';
import '../components/sw-schedule-grid';
import type { GridRowView, GridSlotView, SwScheduleGrid } from '../components/sw-schedule-grid';
import { LEGEND } from '../components/sw-schedule-grid';
import './schedule-slot-panel';
import './schedule-table-view';
import './schedule-entity-picker';
import './schedule-conditions';
import './schedule-lowering-dialog';
import './schedule-create-dialog';
import './schedules-week-view';
import '../components/sw-schedule-bar';
import { ApiError, describeError, isNoConnection, issuesOf } from '../api/client';
import { isApi } from '../api/session';
import { DEMO_SUN } from '../api/schedules-mock';
import {
  DAY_LONG,
  DAY_ORDER,
  DAY_SHORT,
  SUN_FALLBACK,
  actionLabel,
  approximateUpcoming,
  conditionSummary,
  createSchedule,
  daysLabel,
  detectPreset,
  draftFromSchedule,
  emptyDraft,
  formatTime,
  getSchedule,
  getScheduleCatalog,
  getScheduleStatus,
  parseTime,
  previewSchedule,
  resolveDays,
  setScheduleEnabled,
  splitSchedule,
  subscribeSchedules,
  updateSchedule,
  whenLabel,
  type CatalogEntity,
  type ConditionPreset,
  type CreateResult,
  type DayId,
  type DraftConditions,
  type DraftSlot,
  type PreviewResult,
  type Problem,
  type RepeatType,
  type Schedule,
  type ScheduleConditions,
  type ScheduleDraft,
  type ScheduleStatus,
  type SunTimes,
} from '../api/schedules';
import { CHECK_MS, SAVE_MS, SameSave, changeUnansweredText, isScheduleUnknown, newUnansweredText, scheduleUnknownText } from '../api/schedule-unknown';
import { navigate, parseRoute } from '../router';
import { devicesStyleTokens } from './devices-style';
import { mediaGlassKnobs, mediaBubbleKnobs } from '../styles/media-glass';
import { applyAutomationsGlass } from '../styles/glass';
import {
  actsOn,
  addEntitiesToSlots,
  classOfEntity,
  cloneSlots,
  compareDrafts,
  entitiesOf,
  estimateSun,
  groupActions,
  isLoweringAction,
  isSensitiveAction,
  joinsWithRoom,
  loweringSummary,
  makeOffSlot,
  metaFromCatalog,
  metaFromSchedule,
  motzashDraft,
  newSlotActions,
  notIncludedText,
  pairedOffSlot,
  planSplit,
  plainSlots,
  removeEntityFromSlots,
  sameDraft,
  slotOfPath,
  validateDraft,
  withUid,
  type EditSlot,
  type EntityMeta,
  type LoweringSummary,
  tooMuch,
  type MetaMap,
} from './schedule-edit-logic';
import {
  addSlot,
  createSlot,
  dayRows,
  duplicateSlot,
  isSun,
  moveSlot,
  removeSlot,
  resizeSlot,
  slotCategory,
  sorted,
  spanOf,
  toggleDay,
  tokensOf,
  type OpOptions,
  type SlotCategory,
} from './schedule-grid-logic';
import { NEW_DRAFT_KEY } from './schedule-create-dialog';
import { TEMPLATES, templateById, withPreset, type TemplateDraft } from './schedule-templates';
import { dateInputLang } from '../api/day-format';
import { conflictMove, conflictSlotIndex, draftConflicts, warningsHeading, type ConflictRow } from '../api/automations-ext';
import './automation-ext-dialogs';
import { getScheduleTarget, getTargetPlaces, isMine, placeKey, previewTarget, sameTarget, type PlaceRef, type SavedTargetNow, type TargetChoice, type TargetKind, type TargetNow, type ClimateWish, type TargetSpec } from '../api/schedule-targets';
import './schedule-target-section';
import {
  askedOf,
  asStored,
  closedKinds,
  effectLines,
  membersIn,
  nextTurn,
  offAtEnd,
  onlyAir,
  onlyOff,
  pairedOffTurn,
  placeUnknown,
  placeUnknownText,
  placeWords,
  problemsShown,
  rightsText,
  takeoverTexts,
  slotsForDevices,
  slotsForPlace,
  specOf,
  targetLine,
  targetProblems,
  turnOf,
  turnWords,
  withTurns, standsStill,
  type KnownPlace,
  type Takeover,
} from './schedule-target-logic';
import { tr } from '../i18n/msg/automation';
import { tr as tt } from '../i18n/msg/schedule-targets';
import { t } from '../i18n/he';
import { browserSession, dropStored, storeText, storedText } from '../api/safe-storage';

/**
 * CR-014 S4: the schedule editor (mockup 05-09, 17-19 editor level, 21, 24-25).
 *
 * Route (S3 mounts it): `#/devices/schedules/<id>/edit` → `<schedule-editor .scheduleId=${id}>`, and
 * `#/devices/schedules/new/edit?template=<id>&preset=<id>` (or `?draft=1` from the quick create) for a new one.
 *
 * One model drives the three views of the 24-hour scheme: the week grid (7 days x 24 h, the days of the schedule linked - the
 * component keeps ONE set of slots and ONE day set per schedule), the day view (a vertical timeline on a phone) and the table
 * of the same rows. A difference for some days only is the split: "עריכה רק ל…" edits those days as a separate arrangement and
 * saving asks to split the schedule (server op `split`), never silently.
 *
 * Everything the server decides stays the server's: the preview validates and lists the next runs, a save carries the
 * revision it was based on (409 → the conflict banner), a schedule that lowers protection needs the explicit confirmation.
 */

type EditView = 'week' | 'day' | 'table';
/** A finding with its path always present (the server may leave it out). */
type Found = Problem & { path: string };
const withPath = (p: Problem): Found => ({ ...p, path: p.path ?? '' });
interface EditDraft extends Omit<ScheduleDraft, 'slots'> {
  slots: EditSlot[];
}

const VIEW_KEY = 'sw.schedules.editor_view';
const STASH_PREFIX = 'sw.schedules.stash.';

function readView(): EditView | null {
  const v = storedText(VIEW_KEY);
  return v === 'week' || v === 'day' || v === 'table' ? v : null;
}

const CAT_ICON: Record<SlotCategory, GridSlotView['icon']> = { on: 'power', off: 'power', level: 'light', climate: 'thermo', cover: 'blinds', secure: 'shield', custom: 'lock', empty: 'plus' };

@customElement('schedule-editor')
export class ScheduleEditor extends LitElement {
  /** The schedule's id; empty (or "new") = a new schedule. */
  @property() scheduleId = '';
  /** A new schedule: the template of the create flow (`?template=`) and the holiday preset laid over it (`?preset=`). */
  @property() template = '';
  @property() preset = '';
  /** CR-032: a device to start a new schedule with (the activity popup's "תזמון חדש להתקן"); the route's `entity` parameter does the same. */
  @property() entity = '';
  /** Today's sunrise / sunset in minutes, when the caller knows them (else the demo / fallback values, marked as estimates). */
  @property({ attribute: false }) sun: SunTimes | null = null;

  @state() private loading = true;
  @state() private loadError = '';
  @state() private forbidden = false;
  @state() private status: ScheduleStatus | null = null;
  @state() private schedule: Schedule | null = null;
  @state() private draft: EditDraft = { ...emptyDraft(), slots: [] };
  @state() private override: { days: DayId[]; slots: EditSlot[] } | null = null;
  @state() private meta: MetaMap = new Map();
  @state() private lockedUids: Record<string, Problem[]> = {};
  @state() private enabledNew = true;
  @state() private view: EditView = 'week';
  @state() private day: DayId = 'sun';
  @state() private selected = '';
  @state() private snap = 15;
  @state() private phone = false;
  @state() private phoneTab: 'board' | 'settings' = 'board';
  @state() private preview: PreviewResult | null = null;
  /** KAV079-295 (mockup r079 state 7): the conflicts of this draft with the automations / schedules around it (empty while the checks are off). */
  @state() private kavConflicts: ConflictRow[] = [];
  @state() private kavSaveWithWarnings = true;
  /** KAV079 state 7: the checks are on (the "בדיקה בלי הפעלה" button is offered) and its dialog. */
  @state() private kavOn = false;
  @state() private kavDry = false;
  @state() private kavDevTest = false;
  @state() private kavDevTestEnd: 'ask' | 'restore' | 'keep' = 'ask';
  @state() private kavDevOpen = false;
  @state() private showErrors = false;
  @state() private saving = false;
  @state() private saveError = '';
  /** Not known whether the new schedule was made: the editor stays open and says so (SCHEDULE-CREATE-UNKNOWN-2830). */
  @state() private unsure = '';
  @state() private note = '';
  @state() private pickerOpen = false;
  @state() private copyOpen = false;
  @state() private copyPick: DayId[] = [];
  @state() private splitDialog: { name: string } | null = null;
  @state() private lowering: { summary: LoweringSummary; needsCode: boolean; kind: 'save' | 'split'; error: string } | null = null;
  @state() private conflict: { current: Schedule } | null = null;
  @state() private compareOpen = false;
  @state() private leave: { href: string } | null = null;
  @state() private gone = false;
  @state() private stash: { draft: ScheduleDraft } | null = null;
  @state() private nowMin = 0;
  @state() private condNames: Record<string, string> = {};
  @state() private chosen: string[] = [];
  /** SCHEDULE-AREA-SCREEN-2850: the names of the places of `draft.target` and the words of the kinds, as the server gave them. */
  @state() private places: KnownPlace[] = [];
  @state() private kinds: TargetKind[] = [];
  /** Who the target holds now, for the draft of `whoFor`. */
  @state() private who: TargetNow | null = null;
  /** The answer before it: the choices of the air conditioners stay on the screen while the next one is on its way. */
  private whoBefore: TargetNow | null = null;
  @state() private whoFailed = false;
  /** Why the server refused the choice of the draft. */
  @state() private whoRefused = '';
  /** The target as it is saved: who saved it and how many it holds by their rights. */
  @state() private savedWho: SavedTargetNow | null = null;
  private savedWhoFor = '';
  /** The schedule on a place as the server holds it at `baseRevision`, its hours in the order of the server; after a conflict it may differ from the baseline. */
  private held: ScheduleDraft | null = null;
  /** A save that waits for a word, because it would put the rights of this person in place of another's. */
  @state() private taking: (Takeover & { split: boolean }) | null = null;
  @state() private pickerMembers = false;
  private whoFor = '';
  private whoToken = 0;
  private whoTimer = 0;

  private baseline: ScheduleDraft = emptyDraft();
  private baseRevision = '';
  private previewToken = 0;
  private previewTimer = 0;
  /** The draft `preview` was computed for. The server's findings are its word on THAT draft only: once the person edits, they
   * are history (they must neither flash back as errors nor block "שמירה") until the next preview answers. */
  private previewFor: ScheduleDraft | null = null;
  private stopSub: (() => void) | null = null;
  private clockTimer = 0;
  private mq: MediaQueryList | null = null;
  private loadedFor = '';
  private loadedKey = '\u0000';
  private savedOk = false;
  /** SCREEN-FIXES-2880: a save that got no answer goes again as the same save */
  private readonly saves = new SameSave<readonly unknown[]>();
  private readonly makes = new SameSave<{ draft: ScheduleDraft; enabled: boolean }>();

  static styles = [...devicesStyleTokens, mediaGlassKnobs, mediaBubbleKnobs, css`
    /* KAV079-295: the conflict box of the schedule editor (mockup r079 state 7) */
    .kav-vbox { display: flex; flex-direction: column; gap: 8px; padding: 12px 14px; border-radius: var(--sw-r-lg); margin-block-end: 10px;
      background: color-mix(in srgb, var(--dv-warning) 10%, transparent); border: 1px solid color-mix(in srgb, var(--dv-warning) 35%, transparent); }
    .kav-vbox > b { display: flex; gap: 8px; align-items: center; }
    .kav-vbox > b small { font-weight: var(--sw-fw-regular); color: var(--dv-text-2, var(--sw-text-2)); }
    .kav-iss { display: flex; flex-direction: column; gap: 4px; align-items: flex-start; }
    .kav-iss span { font-size: var(--sw-fs-sm); color: var(--dv-text-2, var(--sw-text-2)); }
    :host {
      display: block;
      min-block-size: 100%;
    }
    .actions {
      display: flex;
      gap: 8px;
      align-items: center;
      flex-wrap: wrap;
    }
    .ver {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      background: var(--sw-surface-3);
      border-radius: var(--sw-r-pill);
      padding: 1px 8px;
      font-family: var(--sw-font-mono);
    }
    .banner {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      padding: 10px 14px;
      border-radius: var(--sw-r-md);
      font-size: var(--sw-fs-sm);
      border: 1px solid transparent;
    }
    .banner .sp {
      flex: 1;
      min-inline-size: 8px;
    }
    .banner.warn {
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
      border-color: color-mix(in srgb, var(--sw-warning) 40%, transparent);
    }
    .banner.err {
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
      border-color: color-mix(in srgb, var(--sw-danger) 40%, transparent);
    }
    .banner.info {
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
    }
    .banner.ok {
      background: var(--sw-success-soft);
      color: var(--sw-success-text);
    }
    .banner ul {
      margin: 0;
      padding-inline-start: 18px;
    }
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 340px;
      gap: 14px;
      align-items: start;
    }
    .col {
      display: flex;
      flex-direction: column;
      gap: 14px;
      min-inline-size: 0;
    }
    /* R5-DEVICES-297: the editor's panels are the top step (shadow 2, larger radius) */
    .card {
      background: var(--sw-surface);
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-2xl);
      padding: 16px 18px;
      box-shadow: var(--sw-shadow-2);
      min-inline-size: 0;
    }
    .toolbar {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      margin-block-end: 10px;
    }
    .toolbar .sp {
      flex: 1;
    }
    /* CR-CMP2-SEGMENTED-C-2450: the view switch is sw-segmented - its 2 px track, 36 px keys and bold chosen label through the knobs */
    .toolbar sw-segmented {
      --sw-seg-pad: 2px;
      --sw-seg-gap: 0px;
      --sw-seg-radius: var(--sw-r-sm);
      --sw-seg-btn-radius: var(--sw-r-sm);
      --sw-seg-h: 36px;
      --sw-seg-fs: var(--sw-fs-base);
      --sw-seg-fw: var(--sw-fw-semibold);
      --sw-seg-on-fw: var(--sw-fw-bold);
    }
    label.snap {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-sm);
    }
    select,
    input[type='text'],
    input[type='date'] {
      min-block-size: 32px;
      box-sizing: border-box;
      padding: 4px 10px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-sm);
      min-inline-size: 0;
    }
    select:focus,
    input:focus {
      outline: none;
      border-color: var(--sw-accent);
      box-shadow: 0 0 0 3px var(--sw-accent-soft);
    }
    .legend {
      display: flex;
      flex-wrap: wrap;
      gap: 6px 14px;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      align-items: center;
      margin-block-end: 8px;
    }
    .legend .k {
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }
    .legend .sw {
      inline-size: 14px;
      block-size: 10px;
      border-radius: 3px;
      border-inline-start: 4px solid var(--c);
      background: var(--bg);
    }
    .legend .now {
      display: inline-block;
      inline-size: 14px;
      block-size: 2px;
      background: var(--sw-danger);
    }
    /* DU1: the same state tokens as sw-schedule-grid's --sc-* knobs, so the legend and the grid agree in every scheme and skin */
    .c-on {
      --c: var(--sw-success-text);
      --bg: color-mix(in srgb, var(--sw-success) 16%, transparent);
    }
    .c-off {
      --c: var(--sw-text-2);
      --bg: color-mix(in srgb, var(--sw-text-3) 15%, transparent);
    }
    .c-level {
      --c: var(--sw-warning-text);
      --bg: color-mix(in srgb, var(--sw-warning) 18%, transparent);
    }
    .c-climate {
      --c: var(--sw-accent-text);
      --bg: color-mix(in srgb, var(--sw-accent) 14%, transparent);
    }
    .c-cover {
      --c: var(--sw-circuit-6);
      --bg: color-mix(in srgb, var(--sw-circuit-6) 16%, transparent);
    }
    .c-secure {
      --c: var(--sw-purple);
      --bg: color-mix(in srgb, var(--sw-purple) 15%, transparent);
    }
    .linked {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      margin-block-end: 8px;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 1px 9px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-medium);
    }
    .chip.sens {
      background: rgba(139, 92, 246, 0.14);
      color: var(--sw-purple);
    }
    .chip.warn {
      background: var(--sw-danger-soft);
      color: var(--sw-danger);
    }
    .foot {
      margin-block-start: 8px;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .dayrow {
      display: flex;
      gap: 6px;
      margin-block-end: 10px;
    }
    .dayrow button {
      flex: 1;
      min-block-size: 46px;
      border: 1px solid var(--sw-border);
      background: var(--sw-surface);
      border-radius: var(--sw-r-md);
      font: inherit;
      color: var(--sw-text);
      cursor: pointer;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 1px;
    }
    .dayrow button b {
      font-size: var(--sw-fs-md);
    }
    .dayrow button small {
      font-size: var(--sw-fs-2xs);
      color: var(--sw-text-3);
    }
    .dayrow button[aria-pressed='true'] {
      background: var(--sw-accent);
      border-color: var(--sw-accent);
      color: var(--sw-text-inverse);
    }
    .dayrow button[aria-pressed='true'] small {
      color: rgba(255, 255, 255, 0.85);
    }
    .dayrow button.off {
      border-style: dashed;
      color: var(--sw-text-3);
    }
    /* ------------------------------------------------------------------ side */
    /* R5-DEVICES-297 loop 2: the side panel's section titles are headings (lg/700, heading ink), not grey labels */
    .side h4 {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0 0 8px;
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading, var(--sw-text));
      letter-spacing: -0.01em;
    }
    .side h4 small {
      color: var(--sw-text-3);
      font-weight: var(--sw-fw-regular);
    }
    .sec {
      padding-block: 14px;
      border-block-start: 1px solid var(--sw-border);
    }
    .sec:first-child {
      border-block-start: 0;
      padding-block-start: 0;
    }
    .status {
      display: flex;
      gap: 8px;
      align-items: flex-start;
      padding: 10px 12px;
      border-radius: var(--sw-r-md);
      font-size: var(--sw-fs-sm);
      margin-block-end: 14px;
    }
    .status.ok {
      background: var(--sw-success-soft);
      color: var(--sw-success-text);
    }
    .status.bad {
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
    }
    .status ul {
      margin: 0;
      padding: 0;
      list-style: none;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .status button {
      border: 0;
      background: none;
      font: inherit;
      color: inherit;
      text-align: start;
      padding: 0;
      cursor: pointer;
      text-decoration: underline;
    }
    .field {
      display: flex;
      flex-direction: column;
      gap: 5px;
      margin-block-end: 8px;
    }
    .field > label {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      font-weight: var(--sw-fw-medium);
    }
    .field input[type='text'] {
      inline-size: 100%;
    }
    .tags {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .idle {
      margin: var(--sw-s-1h) 0 0;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    .ent {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 2px 4px 2px 10px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface-3);
      font-size: var(--sw-fs-sm);
    }
    .ent button {
      display: grid;
      place-items: center;
      inline-size: 20px;
      block-size: 20px;
      border: 0;
      border-radius: 50%;
      background: transparent;
      color: var(--sw-text-3);
      cursor: pointer;
    }
    .ent button:hover {
      background: var(--sw-border);
      color: var(--sw-text);
    }
    .days {
      display: flex;
      gap: 5px;
      flex-wrap: wrap;
      margin-block-end: 8px;
    }
    .days button {
      inline-size: 34px;
      block-size: 34px;
      border-radius: 50%;
      border: 1px solid var(--sw-border-strong);
      background: var(--sw-surface);
      font: inherit;
      font-size: var(--sw-fs-sm);
      cursor: pointer;
      color: var(--sw-text);
    }
    .days button[aria-pressed='true'] {
      background: var(--sw-accent);
      border-color: var(--sw-accent);
      color: var(--sw-text-inverse);
    }
    .days button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .quick {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .quick button {
      border: 1px solid var(--sw-border-strong);
      background: var(--sw-surface);
      border-radius: var(--sw-r-sm);
      padding: 4px 10px;
      min-block-size: 30px;
      font: inherit;
      font-size: var(--sw-fs-sm);
      cursor: pointer;
      color: var(--sw-text);
    }
    .quick button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .hint {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      margin-block-start: 6px;
    }
    .repeat {
      display: flex;
    }
    .repeat button {
      flex: 1;
      border: 1px solid var(--sw-border-strong);
      background: var(--sw-surface);
      font: inherit;
      font-size: var(--sw-fs-xs);
      padding: 6px 4px;
      cursor: pointer;
      color: var(--sw-text);
    }
    .repeat button:first-child {
      border-start-start-radius: var(--sw-r-sm);
      border-end-start-radius: var(--sw-r-sm);
    }
    .repeat button:last-child {
      border-start-end-radius: var(--sw-r-sm);
      border-end-end-radius: var(--sw-r-sm);
    }
    .repeat button[aria-pressed='true'] {
      background: var(--sw-accent);
      border-color: var(--sw-accent);
      color: var(--sw-text-inverse);
    }
    .dates {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }
    .dates .field {
      margin: 0;
    }
    .dates input {
      inline-size: 100%;
    }
    .runs {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .runs li {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      font-size: var(--sw-fs-sm);
      padding: 6px 10px;
      background: var(--sw-surface-2);
      border-radius: var(--sw-r-sm);
    }
    .runs li span:last-child {
      color: var(--sw-text-2);
    }
    .runs .cond {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .tabs {
      display: none;
    }
    .panelcard {
      margin-block-start: 14px;
    }
    .empty-board {
      padding: 26px 12px;
      text-align: center;
      color: var(--sw-text-3);
    }
    .weekhead {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    @media (max-width: 1100px) {
      .layout {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    @media (max-width: 767px) {
      .tabs {
        display: flex;
        background: var(--sw-surface);
        border: 1px solid var(--sw-border);
        border-radius: var(--sw-r-md);
        overflow: hidden;
      }
      .tabs button {
        flex: 1;
        border: 0;
        background: none;
        font: inherit;
        font-weight: var(--sw-fw-medium);
        padding: 10px;
        color: var(--sw-text-2);
        cursor: pointer;
      }
      .tabs button[aria-selected='true'] {
        background: var(--sw-accent);
        color: var(--sw-text-inverse);
      }
      .layout[data-tab='board'] .side,
      .layout[data-tab='settings'] .boardcol {
        display: none;
      }
      .card {
        padding: 12px;
      }
      .toolbar sw-segmented {
        --sw-seg-key-pad: 9px;
      }
    }
  `];

  // ------------------------------------------------------------------------------------------------ lifecycle

  connectedCallback() {
    super.connectedCallback();
    // owner 2026-10-04 (docs/design/schedules-parity.md): the editor wears the automations area's material - the glass knobs bridged
    // to the v2 tokens every rule below and every nested component reads (styles/devices-themes.ts), light or dark by devices.scheme,
    // the bubble skin through its knobs. Only the token layer: the editor keeps its own layout (the week board needs the full page).
    applyAutomationsGlass(this);
    this.mq = window.matchMedia('(max-width: 767px)');
    this.phone = this.mq.matches;
    this.mq.addEventListener('change', this.onMq);
    window.addEventListener('beforeunload', this.onBeforeUnload);
    document.addEventListener('click', this.onDocClick, true);
    this.tick();
    this.clockTimer = window.setInterval(() => this.tick(), 30_000);
    this.stopSub = subscribeSchedules(() => void this.refreshRemote());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.mq?.removeEventListener('change', this.onMq);
    window.removeEventListener('beforeunload', this.onBeforeUnload);
    document.removeEventListener('click', this.onDocClick, true);
    window.clearInterval(this.clockTimer);
    window.clearTimeout(this.previewTimer);
    window.clearTimeout(this.whoTimer);
    this.stopSub?.();
    this.stopSub = null;
    // leaving with unsaved edits (a nav-rail click, the back button): keep the draft for the next visit
    if (this.dirty && !this.savedOk && this.loadedFor) storeText(STASH_PREFIX + this.loadedFor, JSON.stringify({ draft: this.currentDraft() }), browserSession());
  }

  private onMq = (e: MediaQueryListEvent) => {
    this.phone = e.matches;
    if (e.matches && this.view === 'week') this.view = 'day';
  };

  private tick() {
    const d = new Date();
    this.nowMin = d.getHours() * 60 + d.getMinutes();
  }

  willUpdate() {
    this.valCache = null;
    this.ebuCache = null;
    this.viewCache = null;
    // the route decides what opens: an id, or nothing / "new" plus the template and preset of the create flow
    const key = `${this.scheduleId}|${this.template}|${this.preset}`;
    if (key !== this.loadedKey) {
      this.loadedKey = key;
      this.loadedFor = this.creating ? 'new' : this.scheduleId;
      void this.load();
    }
  }

  updated() {
    this.askWho();
  }

  // ------------------------------------------------------------------------------------------------ derived state

  /** No id (S3's `#/devices/schedules/new/edit` passes an empty one) or the word "new": a schedule being created. */
  private get creating() {
    return !this.scheduleId || this.scheduleId === 'new';
  }

  private get sunBase(): SunTimes {
    return this.sun ?? (isApi() ? SUN_FALLBACK : DEMO_SUN);
  }

  private get sunNow(): SunTimes {
    return this.preview ? estimateSun({ slots: this.draft.slots }, this.preview.upcoming, this.sunBase) : this.sunBase;
  }

  private get allowNegativeSun() {
    return !!this.status?.capabilities.negative_sun_offset;
  }

  private get opts(): OpOptions {
    return { step: this.snap, sun: this.sunNow, allowNegativeSun: this.allowNegativeSun };
  }

  /** The person cannot change this schedule (no permission, unsupported content, writes blocked): a viewing mode. */
  private get readOnly(): boolean {
    if (this.creating) return !this.status?.can.manage || this.status.writable === false;
    return !this.schedule || !this.schedule.can.edit;
  }

  private get work(): EditSlot[] {
    return this.override ? this.override.slots : this.draft.slots;
  }

  private currentDraft(): ScheduleDraft {
    const { target, ...d } = this.draft;
    return { ...d, name: (d.name ?? '').trim() === '' ? (this.creating ? '' : d.name ?? '') : d.name, slots: plainSlots(d.slots), ...(target ? { target: specOf(target, d.slots) } : {}) };
  }

  /** What goes to the server: the hours of a schedule on a place in the order it holds them (`asStored`). */
  private sent(d = this.currentDraft()) {
    return asStored(d, this.creating ? null : this.held);
  }

  private async askPreview(d: ScheduleDraft): Promise<PreviewResult> {
    const { draft, shown } = this.sent(d);
    const p = await previewSchedule(draft, this.creating ? null : this.scheduleId, 6, CHECK_MS);
    return { ...p, errors: problemsShown(p.errors, shown), warnings: problemsShown(p.warnings, shown), upcoming: p.upcoming.map((u) => ({ ...u, slot_index: shown[u.slot_index] ?? u.slot_index })) };
  }

  private get dirty(): boolean {
    if (this.loading || !this.loadedFor) return false;
    if (this.override) return true;
    // CR-EDITORS-MEMO-2440 (06:PERF-6): two canonical stringifies per call, and it is called by every render, every click anywhere in
    // the document and the unload guard; the draft and the baseline are REPLACED on every change, so identity says "nothing moved"
    const { draft, baseline, creating } = this;
    return this.dirtyMemo.get([draft, baseline, creating], () => !sameDraft(this.currentDraft(), baseline));
  }
  private readonly dirtyMemo = new KeyedMemo<boolean>();

  private get classOf() {
    return (id: string | null) => classOfEntity(this.meta, id);
  }

  private valCache: { errors: Found[]; warnings: Found[] } | null = null;
  private ebuCache: Record<string, Problem[]> | null = null;

  private get validation(): { errors: Found[]; warnings: Found[] } {
    return (this.valCache ??= this.computeValidation());
  }

  private computeValidation(): { errors: Found[]; warnings: Found[] } {
    const v = validateDraft(this.currentDraft(), { creating: this.creating, meta: this.meta, sun: this.sunNow, original: this.baseline, lockedConditions: this.schedule?.conditions.items ?? [] });
    const target = this.currentDraft().target;
    let errors: Found[] = [...v.errors, ...(target ? targetProblems(target, this.kinds) : [])].map(withPath);
    const warnings: Found[] = v.warnings.map(withPath);
    if (this.override) {
      const mine = target ? specOf(target, this.override.slots) : null;
      const o = validateDraft({ ...this.currentDraft(), weekdays: tokensOf(this.override.days), slots: plainSlots(this.override.slots), target: mine }, { creating: false, meta: this.meta, sun: this.sunNow, original: this.baseline, lockedConditions: this.schedule?.conditions.items ?? [] });
      errors = [...errors, ...[...o.errors, ...(mine ? targetProblems(mine, this.kinds) : [])].map(withPath).filter((e) => e.path.startsWith('slots')).map((e) => ({ ...e, path: `override.${e.path}` }))];
    }
    // the server's own findings (preview) join, without repeating what is already said - while they still describe this draft
    const said = this.previewOfThisDraft;
    for (const e of (said?.errors ?? []).map(withPath)) if (!errors.some((x) => x.path === e.path && x.message === e.message)) errors = [...errors, e];
    for (const w of (said?.warnings ?? []).map(withPath)) if (!warnings.some((x) => x.path === w.path && x.message === w.message)) warnings.push(w);
    return { errors, warnings };
  }

  /** The preview, but only while the draft on screen is the one it answered for (an edit made it history). */
  private get previewOfThisDraft(): PreviewResult | null {
    return this.preview && this.previewFor && sameDraft(this.previewFor, this.currentDraft()) ? this.preview : null;
  }

  private errorsByUid(): Record<string, Problem[]> {
    return (this.ebuCache ??= this.computeErrorsByUid());
  }

  private computeErrorsByUid(): Record<string, Problem[]> {
    const out: Record<string, Problem[]> = {};
    for (const e of this.validation.errors) {
      const over = e.path.startsWith('override.');
      const i = slotOfPath(over ? e.path.slice('override.'.length) : e.path);
      const slot = i >= 0 ? (over ? this.override?.slots[i] : this.draft.slots[i]) : undefined;
      if (slot) (out[slot.uid] ??= []).push(e);
    }
    return out;
  }

  // ------------------------------------------------------------------------------------------------ loading

  private async load() {
    this.loading = true;
    this.loadError = '';
    this.forbidden = false;
    this.override = null;
    this.selected = '';
    this.conflict = null;
    this.gone = false;
    this.savedOk = false;
    this.unsure = '';
    this.saves.forget();
    this.makes.forget();
    this.previewToken += 1; // an answer still in flight belongs to what was open before
    this.preview = null;
    this.previewFor = null;
    this.stash = null;
    const id = this.scheduleId;
    const key = this.loadedKey;
    try {
      const [status, sched, cat] = await Promise.all([
        getScheduleStatus().catch(() => null),
        this.creating ? Promise.resolve(null) : getSchedule(id),
        getScheduleCatalog().catch(() => null),
      ]);
      if (key !== this.loadedKey) return;
      this.status = status;
      this.snap = status?.settings.snap_minutes ?? 15;
      const catalog = cat?.entities ?? [];
      const stored = readView();
      this.view = this.phone ? 'day' : stored ?? 'week';
      let meta: MetaMap = metaFromSchedule(sched);
      meta = metaFromCatalog(catalog, meta);
      this.meta = meta;
      if (sched) this.adopt(sched);
      else this.startNew(status, meta);
      const raw = storedText(STASH_PREFIX + this.loadedFor, browserSession());
      if (raw) {
        try {
          this.stash = JSON.parse(raw) as { draft: ScheduleDraft };
        } catch {
          this.stash = null;
        }
      }
      const active = resolveDays(this.draft.weekdays) ?? [];
      const today = DAY_ORDER[new Date().getDay()];
      this.day = active.includes(today) ? today : active[0] ?? 'sun';
      this.loading = false;
      this.schedulePreview(0);
      // a new schedule from a template starts with the device picker (the template says what, not for which devices)
      if (this.creating && this.draft.slots.length && !entitiesOf(this.draft.slots).length && !this.readOnly) this.pickerOpen = true;
    } catch (e) {
      if (key !== this.loadedKey) return;
      this.loading = false;
      if (e instanceof ApiError && (e.status === 403 || e.status === 404)) this.forbidden = true;
      this.loadError = describeError(e);
    }
  }

  /** Take a loaded schedule as the editor's state (first load, "load the latest", a silent refresh). */
  private adopt(s: Schedule) {
    this.schedule = s;
    if (s.revision !== this.baseRevision) this.savedWho = null; // perhaps another person saved this one
    this.baseRevision = s.revision;
    const d = draftFromSchedule(s);
    const slots = withTurns(d.slots, d.target).map(withUid);
    const locked: Record<string, Problem[]> = {};
    s.slots.forEach((sl, i) => {
      if (!sl.supported) locked[slots[i].uid] = sl.unsupported.length ? sl.unsupported : [{ code: 'unsupported_content', message: tr('התזמון כולל תוכן שהמערכת אינה מציגה במלואו.') }];
    });
    this.lockedUids = locked;
    this.chosen = [];
    this.meta = metaFromSchedule(s, new Map(this.meta));
    this.places = s.target?.places ?? [];
    this.kinds = s.target?.kinds ?? [];
    this.draft = { ...d, slots: sorted(slots, this.sunNow).slots };
    this.baseline = this.currentDraft();
    this.held = d.target ? d : null;
    this.taking = null;
    this.override = null;
    this.conflict = null;
    if (!this.draft.slots.some((x) => x.uid === this.selected)) this.selected = '';
  }

  private startNew(status: ScheduleStatus | null, meta: MetaMap) {
    const params = parseRoute().params;
    const sensor = status?.settings.shabbat_sensor?.entity_id ?? null;
    const repeat: RepeatType = status?.settings.default_repeat ?? 'repeat';
    let td: TemplateDraft | null = null;
    if (params.get('draft')) {
      const raw = storedText(NEW_DRAFT_KEY, browserSession());
      dropStored(NEW_DRAFT_KEY, browserSession());
      if (raw) {
        try {
          const d = JSON.parse(raw) as ScheduleDraft;
          td = { ...d, slots: d.slots };
        } catch {
          td = null;
        }
      }
    }
    if (!td) {
      // the properties come from the route (S3); the address is read as well for a page that mounts the element by hand
      const tpl = templateById(this.template || params.get('template')) ?? TEMPLATES.find((t) => t.id === 'blank')!;
      td = tpl.build({ sensor, defaultRepeat: repeat, now: new Date() });
      const p = this.preset || params.get('preset');
      td = withPreset(td, p === 'only_holy_days' || p === 'not_holy_days' ? (p as ConditionPreset) : null, sensor);
    }
    this.schedule = null;
    this.baseRevision = '';
    this.meta = meta;
    this.lockedUids = {};
    const wanted = this.entity || params.get('entity') || '';
    this.chosen = wanted && meta.has(wanted) ? [wanted] : [];
    const slots = withTurns(td.slots, td.target).map(withUid);
    this.places = [];
    this.kinds = [];
    this.draft = { ...td, slots: sorted(slots, this.sunNow).slots };
    this.baseline = this.currentDraft();
    this.held = null;
    this.enabledNew = true;
  }

  /** A change made elsewhere: quietly adopt it when nothing is unsaved here, else offer the choices. */
  private async refreshRemote() {
    if (this.creating || !this.scheduleId || this.loading || this.saving || this.saves.waiting) return; // the change may be the save of this very editor
    // CR-EDITORS-MEMO-2440 (06:RACE-7): the shell re-uses the editor when only the id in the address changes. An answer for the
    // schedule that was open when the push came must not be adopted into, raise a conflict on, or mark as deleted the one open now.
    const id = this.scheduleId;
    const stillOpen = () => this.scheduleId === id && this.loadedFor === id && !this.loading;
    try {
      const fresh = await getSchedule(id);
      if (!stillOpen()) return;
      if (fresh.revision === this.baseRevision) return;
      if (!this.dirty) this.adopt(fresh);
      else this.conflict = { current: fresh };
    } catch (e) {
      if (stillOpen() && e instanceof ApiError && e.status === 404) this.gone = true;
    }
  }

  // ------------------------------------------------------------------------------------------------ unsaved guard

  private onBeforeUnload = (e: BeforeUnloadEvent) => {
    if (this.dirty) {
      e.preventDefault();
      e.returnValue = '';
    }
  };

  /** A link inside the app that would leave the editor with edits unsaved: ask first. */
  private onDocClick = (e: MouseEvent) => {
    if (!this.dirty || e.defaultPrevented) return;
    const a = e.composedPath().find((n): n is HTMLAnchorElement => n instanceof HTMLAnchorElement && (n.getAttribute('href') ?? '').startsWith('#/'));
    if (!a) return;
    const href = a.getAttribute('href') ?? '';
    if (href.split('?')[0] === window.location.hash.split('?')[0]) return;
    e.preventDefault();
    e.stopPropagation();
    this.leave = { href };
  };

  private cancel() {
    const target = this.creating || !this.scheduleId ? '#/devices/schedules' : `#/devices/schedules/${encodeURIComponent(this.scheduleId)}`;
    if (this.dirty) {
      this.leave = { href: target };
      return;
    }
    this.go(target);
  }

  private go(href: string) {
    this.savedOk = true; // nothing to stash: the person chose to leave
    dropStored(STASH_PREFIX + this.loadedFor, browserSession());
    if (href.startsWith('#')) navigate(href.slice(1).split('?')[0], Object.fromEntries(new URLSearchParams(href.split('?')[1] ?? '')));
    else window.location.assign(href);
  }

  // ------------------------------------------------------------------------------------------------ editing

  private mark() {
    this.valCache = null;
    this.ebuCache = null;
    this.viewCache = null;
    this.saveError = '';
    this.savedOk = false;
    this.previewToken += 1; // a preview still in flight answers for the draft before this edit: it must not land on the new one
    this.schedulePreview();
  }

  private setWork(slots: EditSlot[], keep?: string) {
    const s = sorted(slots, this.sunNow).slots;
    if (this.override) this.override = { ...this.override, slots: s };
    else this.draft = { ...this.draft, slots: s };
    if (keep) this.selected = keep;
    this.mark();
  }

  private patch(p: Partial<EditDraft>) {
    this.draft = { ...this.draft, ...p };
    this.mark();
  }

  private idxOf(uid: string, list: EditSlot[] = this.work) {
    return list.findIndex((s) => s.uid === uid);
  }

  private grid(): SwScheduleGrid | null {
    return this.renderRoot.querySelector('sw-schedule-grid');
  }

  private say(text: string) {
    this.grid()?.announce(text);
  }

  private onCreate(from: number, to: number) {
    const work = this.work;
    const r = createSlot(work, from, to, this.opts, withUid);
    if (!r) return this.say(tr('אין מקום פנוי כאן.'));
    const uid = r.slots[r.index].uid;
    this.setWork(r.slots.map((s) => (s.uid === uid ? this.filled(s, work) : s)), uid);
    this.reveal();
    this.say(tr('נוצרה משבצת {n}.', { n: (r.index ?? 0) + 1 }));
  }

  private onAddButton() {
    const work = this.work;
    const r = addSlot(work, this.opts, 8 * 60, withUid);
    if (!r) return this.say(tr('אין מקום למשבצת נוספת.'));
    const uid = r.slots[r.index].uid;
    this.setWork(r.slots.map((s) => (s.uid === uid ? this.filled(s, work) : s)), uid);
    this.reveal();
  }

  /** A new slot starts with something to do: the opposite of the last one. */
  private filled(s: EditSlot, work: EditSlot[]): EditSlot {
    const startOf = (x: DraftSlot) => spanOf(x, this.sunNow)?.start ?? 0;
    if (this.draft.target) {
      const turn = nextTurn(work, startOf, onlyOff(this.draft.target.kinds, this.kinds));
      return { ...s, actions: [], turn, climate: turn === 'on' && s.turn === 'on' ? s.climate : null }; // the second half of an hour that was split keeps its setting while it still turns on
    }
    return s.actions.length ? s : { ...s, actions: newSlotActions(plainSlots(work), this.meta, startOf, this.chosen) };
  }

  /** On a phone the panel sits far below the timeline: bring it into view. On a wide screen it is already next to the board
   * and the page must not move under a pointer that is still working on the grid. */
  private reveal() {
    if (!this.phone) return;
    // a frame later: the keys inside the panel draw after it, and until then it is about 90 px shorter than it will be. A panel that is taller than the screen shows its head.
    void this.updateComplete.then(() => requestAnimationFrame(() => this.renderRoot.querySelector('[data-panel-card]')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })));
  }

  private onGrid(name: string, d: Record<string, unknown>) {
    const work = this.work;
    const key = String(d.key ?? '');
    const i = this.idxOf(key, work);
    switch (name) {
      case 'slot-select':
        this.selected = key;
        this.reveal();
        break;
      case 'slot-create':
        this.onCreate(Number(d.from), Number(d.to));
        break;
      case 'slot-move': {
        if (i < 0) return;
        const r = moveSlot(work, i, Number(d.delta), this.opts);
        this.setWork(r.slots, key);
        break;
      }
      case 'slot-resize': {
        if (i < 0) return;
        const r = resizeSlot(work, i, d.edge as 'start' | 'end', Number(d.minute), { ...this.opts, detach: !!d.detach });
        this.setWork(r.slots, key);
        break;
      }
      case 'slot-remove':
        if (i >= 0) this.removeAt(i);
        break;
      case 'row-add':
        if (!this.override) {
          this.patch({ weekdays: toggleDay(this.draft.weekdays, d.row as DayId) });
          this.day = d.row as DayId;
        }
        break;
      case 'row-select':
        if (DAY_ORDER.includes(d.row as DayId)) this.day = d.row as DayId;
        break;
    }
  }

  private removeAt(i: number) {
    const gone = this.work[i];
    if (!gone) return;
    const before = this.slotEntityIds;
    this.setWork(removeSlot(this.work, i));
    if (this.slotEntityIds.length) this.leaveChoice(before); // the last slot keeps the choice for the next one
    if (this.selected === gone.uid) this.selected = '';
    this.say(tr('המשבצת נמחקה.'));
  }

  private onSlotChange(slot: EditSlot) {
    const i = this.idxOf(slot.uid);
    if (i < 0) return;
    const next = this.work.slice();
    next[i] = slot;
    const before = this.slotEntityIds;
    this.setWork(next, slot.uid);
    this.leaveChoice(before);
  }

  /** A device that no slot holds any more leaves the choice too, or the picker would still show it and bring it back. */
  private leaveChoice(before: readonly string[]) {
    const now = new Set(this.slotEntityIds);
    this.chosen = this.chosen.filter((id) => now.has(id) || !before.includes(id));
  }

  private onDuplicate(uid: string) {
    const i = this.idxOf(uid);
    if (i < 0) return;
    const r = duplicateSlot(this.work, i, this.opts, withUid);
    if (!r) return this.say(tr('אין מקום לשכפול.'));
    this.setWork(r.slots, r.slots[r.index].uid);
  }

  /** The slot that turns off at the end of slot `i`, when there is one. */
  private readonly pairOf = (i: number): number | null => (this.draft.target ? pairedOffTurn(this.work, i) : pairedOffSlot(plainSlots(this.work), i));

  private offFor(i: number) {
    return this.draft.target ? offAtEnd(this.work[i]) : makeOffSlot(plainSlots(this.work)[i]);
  }

  private onPairOff(on: boolean) {
    const i = this.idxOf(this.selected);
    if (i < 0) return;
    const work = this.work;
    if (!on) {
      const j = this.pairOf(i);
      if (j !== null) this.setWork(removeSlot(work, j), work[i].uid);
      return;
    }
    const off = this.offFor(i);
    if (!off) return;
    const next = [...work, withUid(off)];
    if (sorted(next, this.sunNow).slots.some((_, a, all) => all.slice(a + 1).some((b) => this.overlapIdx(all[a], b)))) {
      this.saveError = '';
      this.note = tr('אין מקום לכיבוי בסיום: קיימת משבצת בשעה הזו.');
      return;
    }
    this.setWork(next, work[i].uid);
  }

  private overlapIdx(a: EditSlot, b: EditSlot): boolean {
    const x = spanOf(a, this.sunNow);
    const y = spanOf(b, this.sunNow);
    return !!x && !!y && x.start < y.end && y.start < x.end;
  }

  private setView(v: EditView) {
    this.view = v;
    storeText(VIEW_KEY, v);
  }

  // ------------------------------------------------------------------------------------------------ split (one day / some days)

  private get canSplit(): boolean {
    if (this.creating || this.readOnly || this.override) return false;
    const days = resolveDays(this.draft.weekdays);
    return !!days && days.length >= 2;
  }

  private startOverride(days: DayId[]) {
    this.override = { days, slots: cloneSlots(this.draft.slots) };
    this.selected = '';
    this.mark();
  }

  private cancelOverride() {
    this.override = null;
    this.selected = '';
    this.mark();
  }

  private openCopyDays() {
    this.copyPick = this.override ? [...this.override.days] : [];
    this.copyOpen = true;
  }

  private applyCopyDays() {
    if (this.override) {
      const all = resolveDays(this.draft.weekdays) ?? [];
      const days = all.filter((d) => this.copyPick.includes(d));
      if (days.length && days.length < all.length) this.override = { ...this.override, days };
    } else if (this.copyPick.length) {
      const cur = resolveDays(this.draft.weekdays) ?? [];
      this.patch({ weekdays: tokensOf([...new Set([...cur, ...this.copyPick])]) });
    }
    this.copyOpen = false;
  }

  // ------------------------------------------------------------------------------------------------ devices

  /** The devices in the slots' actions. */
  private get slotEntityIds(): string[] {
    return [...new Set([...entitiesOf(this.draft.slots), ...(this.override ? entitiesOf(this.override.slots) : [])])];
  }

  /** The schedule's devices: those in the slots and those chosen before any slot does something with them. */
  private get entityIds(): string[] {
    return [...new Set([...this.slotEntityIds, ...this.chosen.filter((id) => this.meta.has(id))])];
  }

  /** PICK-WHOLE-ROOM-2850: whether the schedule, as it is now, does anything with a device once it is chosen. */
  private readonly acts = (e: EntityMeta): boolean => actsOn(this.onDevices(this.draft.slots), e) || (!!this.override && actsOn(this.onDevices(this.override.slots), e));

  private readonly joins = (e: EntityMeta): boolean => joinsWithRoom(this.onDevices([...this.draft.slots, ...(this.override?.slots ?? [])]), e);

  /** The slots as they would act on devices: those of a schedule on a place keep turning on or off. */
  private onDevices(slots: EditSlot[]): EditSlot[] {
    return this.draft.target ? slotsForDevices(slots) : slots;
  }

  /** The chosen devices that nothing in the schedule operates: they are not saved, so they are not listed as its devices. */
  private get idleIds(): string[] {
    const drawn = this.draft.slots.length > 0;
    const inSlots = new Set(this.slotEntityIds);
    return this.entityIds.filter((id) => !inSlots.has(id) && (drawn || !this.acts(this.meta.get(id)!)));
  }

  /** What a choice of devices does to a list of slots: the new ones join every slot, the ones taken down leave it. */
  private applierOf(ids: string[], meta: MetaMap) {
    const have = this.slotEntityIds;
    const adds = ids.filter((id) => !have.includes(id)).map((id) => meta.get(id)).filter((m): m is NonNullable<typeof m> => !!m);
    const drops = have.filter((id) => !ids.includes(id));
    return (slots: EditSlot[]) => drops.reduce((acc, id) => removeEntityFromSlots(acc, id), addEntitiesToSlots(this.onDevices(slots), adds));
  }

  /** PICK-WHOLE-ROOM-2850: the picker says before the confirmation that a choice does not fit in one schedule. */
  private readonly pickProblem = (ids: string[], entities: CatalogEntity[]): string => {
    const meta = metaFromCatalog(entities, new Map(this.meta));
    const apply = this.applierOf(ids, meta);
    const operated = ids.filter((id) => {
      const m = meta.get(id);
      return !m || this.acts(m);
    });
    return tooMuch(apply(this.draft.slots), operated) || (this.override ? tooMuch(apply(this.override.slots), operated) : '');
  };

  private onPicked(ids: string[], entities: CatalogEntity[]) {
    this.pickerOpen = false;
    const meta = metaFromCatalog(entities, new Map(this.meta));
    this.meta = meta;
    const apply = this.applierOf(ids, meta);
    this.chosen = ids;
    const slots = apply(this.draft.slots);
    if (this.override) this.override = { ...this.override, slots: apply(this.override.slots) };
    this.draft = { ...this.draft, slots, target: null };
    this.mark();
  }

  // ------------------------------------------------------------------------------------------------ a whole area (SCHEDULE-AREA-SCREEN-2850)

  private openPicker(members = false) {
    this.pickerMembers = members;
    this.pickerOpen = true;
  }

  private onArea(d: { choice: TargetChoice; places: (PlaceRef & { name: string })[]; kinds: TargetKind[] }) {
    this.pickerOpen = false;
    this.places = d.places;
    this.kinds = d.kinds;
    this.chosen = [];
    this.setTarget(d.choice);
  }

  private setTarget(choice: TargetChoice) {
    const slots = slotsForPlace(this.draft.slots);
    if (this.override) this.override = { ...this.override, slots: slotsForPlace(this.override.slots) };
    this.draft = { ...this.draft, slots, target: specOf(choice, slots) };
    this.mark();
  }

  private removePlace(place: PlaceRef) {
    const t = this.draft.target;
    if (t) this.setTarget({ ...t, places: t.places.filter((p) => p.kind !== place.kind || p.id !== place.id) });
  }

  /** The places of the draft with their names, and the kinds with their words. */
  private targetWords(t: TargetSpec) {
    const named = t.places.map((p) => {
      const known = this.places.find((x) => x.kind === p.kind && x.id === p.id);
      return { ...p, name: known?.name ?? '', state: known?.state };
    });
    return { places: named, kinds: this.kinds.filter((k) => t.kinds.includes(k.value)) };
  }

  /** Ask who the target holds now, once for each state of it: the saved one with its history, a changed one as it would be. */
  private askWho() {
    const target = this.loading ? null : this.sent().draft.target ?? null;
    const saved = !!target && !this.creating && sameTarget(target, this.held?.target);
    const key = target ? `${this.loadedFor}|${saved ? this.baseRevision : ''}|${JSON.stringify(target)}` : '';
    if (key === this.whoFor) return;
    this.whoFor = key;
    window.clearTimeout(this.whoTimer);
    const token = ++this.whoToken;
    // what was said of the choice before is not said of this one
    this.who = null;
    this.whoFailed = false;
    this.whoRefused = '';
    if (!target?.places.length || !target.kinds.length) return void (this.whoBefore = null);
    this.whoTimer = window.setTimeout(() => void this.readWho(target, saved, token), 250);
  }

  private async readWho(target: TargetSpec, saved: boolean, token: number) {
    try {
      // a draft that was kept from the last visit has no names with it
      if (target.places.some((p) => !this.places.some((x) => x.kind === p.kind && x.id === p.id)) || !this.kinds.length) {
        const all = await getTargetPlaces();
        if (token !== this.whoToken) return;
        this.places = [...this.places, ...all.places];
        const closed = closedKinds(this.kinds.map((k) => k.value), all.kinds);
        this.kinds = [...all.kinds, ...this.kinds.filter((k) => closed.includes(k.value))]; // the words of one that was closed since
      }
      const held = await this.readSaved();
      if (token !== this.whoToken) return;
      const who = saved && held ? held : await previewTarget(askedOf(target, this.kinds), this.creating ? null : this.scheduleId);
      if (token === this.whoToken) this.who = this.whoBefore = who;
    } catch (e) {
      if (token !== this.whoToken) return;
      if (e instanceof ApiError && e.status >= 400 && e.status < 500) {
        this.whoRefused = describeError(e);
        this.savedWhoFor = ''; // a place may have been deleted since it was read
        void this.readSaved().catch(() => undefined);
      } else this.whoFailed = true;
    }
  }

  /** The saved target, read once for each revision; null for a schedule that is not on a place. */
  private async readSaved(): Promise<SavedTargetNow | null> {
    if (this.creating || !this.held) return (this.savedWho = null);
    const key = `${this.scheduleId}|${this.baseRevision}`;
    if (this.savedWho && this.savedWhoFor === key) return this.savedWho;
    const now = await getScheduleTarget(this.scheduleId);
    if (key !== `${this.scheduleId}|${this.baseRevision}`) return now;
    this.savedWho = now;
    this.savedWhoFor = key;
    const states = new Map(now.places.map((p) => [placeKey(p), p.state]));
    this.places = this.places.map((p) => ({ ...p, state: states.get(placeKey(p)) ?? p.state }));
    return now;
  }

  /** What each of these hours asks of the air conditioners of the place. */
  private wishes(slots: readonly EditSlot[]): (ClimateWish | null)[] {
    return this.draft.target ? specOf(this.draft.target, slots).climate ?? [] : [];
  }

  private turnText(s: EditSlot): string {
    return turnWords(turnOf(s), this.wishes([s])[0]);
  }

  /** What a save of these targets changes when another person saved the place: the schedule acts by the rights of the last one who saved it. Null when nothing changes hands. */
  private async takeover(targets: (TargetSpec | null | undefined)[]): Promise<Takeover | null> {
    const next = this.held && !this.creating ? targets.find((t) => !!t && !sameTarget(t, this.held?.target)) : null;
    if (!next) return null;
    let now = this.savedWho;
    try {
      this.savedWhoFor = ''; // the number of this moment, not of when the editor opened
      now = await this.readSaved();
      if (now && isMine(now.saved_by)) return null;
      const after = await previewTarget(askedOf(next, this.kinds), this.scheduleId, CHECK_MS);
      return { by: now?.saved_by ?? null, before: now ? membersIn(now).length : null, after: membersIn(after).length };
    } catch (e) {
      if (now && e instanceof ApiError && e.status >= 400 && e.status < 500) return null; // the save itself answers with the refusal
      return { by: now?.saved_by ?? null, before: null, after: null };
    }
  }

  /** The same for the draft as it is, once both lists are here: said in the side before anybody presses "save". */
  private get takes(): Takeover | null {
    const t = this.draft.target, now = this.savedWho;
    if (this.creating || this.readOnly || !t || !now || !this.held || isMine(now.saved_by) || sameTarget(this.sent().draft.target, this.held.target) || !this.who || this.who === now) return null;
    return { by: now.saved_by, before: membersIn(now).length, after: membersIn(this.who).length };
  }

  /** The place of the saved schedule is not in the system: why it does nothing and what to do. */
  private get lostPlace(): Problem | undefined {
    return this.schedule && !this.draft.target ? placeUnknown(this.schedule) : undefined;
  }

  private renderTarget(t: TargetSpec) {
    const { places, kinds } = this.targetWords(t);
    return html`<div class="sec" data-devices data-target>
      <h4>${tr('התקנים')}</h4>
      <schedule-target-section .places=${places} .kinds=${kinds} .now=${this.who} ?failed=${this.whoFailed} .refusal=${this.whoRefused} ?readonly=${this.readOnly}
        .by=${this.savedWho ? rightsText(this.savedWho.saved_by, isMine(this.savedWho.saved_by)) : ''} .takes=${this.takes} @retry=${() => { this.whoFor = ''; this.askWho(); }}
        @edit=${() => this.openPicker()} @members=${() => this.openPicker(true)} @remove-place=${(e: CustomEvent<{ place: PlaceRef }>) => this.removePlace(e.detail.place)}></schedule-target-section>
    </div>`;
  }

  private removeEntity(id: string) {
    this.chosen = this.chosen.filter((x) => x !== id);
    this.draft = { ...this.draft, slots: removeEntityFromSlots(this.draft.slots, id) };
    if (this.override) this.override = { ...this.override, slots: removeEntityFromSlots(this.override.slots, id) };
    this.mark();
  }

  // ------------------------------------------------------------------------------------------------ preview

  private schedulePreview(delay = 450) {
    window.clearTimeout(this.previewTimer);
    this.previewTimer = window.setTimeout(() => void this.runPreview(), delay);
  }

  private async runPreview() {
    if (this.loading || this.readOnly && !this.creating) {
      this.preview = null;
      this.previewFor = null;
      return;
    }
    const draft = this.currentDraft();
    if (!draft.slots.length) {
      this.preview = null;
      this.previewFor = null;
      return;
    }
    const token = ++this.previewToken;
    try {
      const p = await this.askPreview(draft);
      if (token === this.previewToken) {
        this.previewFor = draft;
        this.preview = p;
      }
      void draftConflicts('schedule', this.creating ? null : this.scheduleId, draft).then((r) => {
        if (token !== this.previewToken) return;
        this.kavOn = !!r.enabled;
        this.kavDevTest = !!r.device_test;
        this.kavDevTestEnd = r.device_test_end ?? 'ask';
        this.kavConflicts = r.enabled ? r.conflicts : [];
        this.kavSaveWithWarnings = (r as { save_with_warnings?: boolean }).save_with_warnings !== false;
      }).catch(() => { if (token === this.previewToken) { this.kavConflicts = []; this.kavOn = false; this.kavDevTest = false; } });
    } catch {
      if (token === this.previewToken) {
        this.preview = null;
        this.previewFor = null;
      }
    }
  }

  // ------------------------------------------------------------------------------------------------ saving

  private sensitiveSig(d: ScheduleDraft): string {
    return d.slots
      .flatMap((s) => s.actions.filter((a) => isSensitiveAction(a, classOfEntity(this.meta, a.entity_id))).map((a) => `${a.service}|${a.entity_id}`))
      .sort()
      .join(',');
  }

  private async onSave() {
    if (this.readOnly || this.saving) return;
    this.showErrors = true;
    this.note = '';
    const { errors } = this.validation;
    if (errors.length) {
      const first = errors.find((e) => slotOfPath(e.path.replace(/^override\./, '')) >= 0);
      if (first) {
        const over = first.path.startsWith('override.');
        const list = over ? this.override?.slots : this.draft.slots;
        const s = list?.[slotOfPath(first.path.replace(/^override\./, ''))];
        if (s) this.selected = s.uid;
      }
      this.phoneTab = 'settings';
      return;
    }
    if (this.override) {
      const same = plainSlots(this.override.slots);
      const turns = (list: EditSlot[]) => (this.draft.target ? JSON.stringify([list.map(turnOf), this.wishes(list)]) : '');
      if (JSON.stringify(same) === JSON.stringify(plainSlots(this.draft.slots)) && turns(this.override.slots) === turns(this.draft.slots)) this.override = null;
      else {
        const plan = planSplit(this.currentDraft(), this.baseline, { days: this.override.days, slots: plainSlots(this.override.slots), turns: this.override.slots.map(turnOf), climate: this.wishes(this.override.slots) });
        await this.askTakeover(plan.ok ? [plan.created, plan.originalUpdate].map((d) => d && this.sent(d).draft.target) : [], true);
        this.splitDialog = { name: `${(this.draft.name ?? '').trim() || tr('תזמון')} · ${this.override.days.map((d) => DAY_SHORT[d]).join(', ')}` };
        return;
      }
    }
    if (!(await this.askTakeover([this.sent().draft.target], false))) await this.persist();
  }

  /** Whether the save has to wait for a word about whose rights will count. */
  private async askTakeover(targets: (TargetSpec | null | undefined)[], split: boolean): Promise<boolean> {
    this.taking = null;
    this.saving = true;
    const t = await this.takeover(targets);
    this.saving = false;
    this.taking = t && { ...t, split };
    return !!t;
  }

  /** Create or update; asks for the explicit confirmation of a sensitive schedule first. */
  private async persist(confirmed = false, alarmCode: string | null = null) {
    const draft = this.currentDraft();
    this.saving = true;
    this.saveError = '';
    this.unsure = this.owed;
    try {
      const p = await this.askPreview(draft);
      this.previewFor = draft;
      this.preview = p;
      if (!p.valid) {
        this.showErrors = true;
        this.saving = false;
        return;
      }
      const summary = loweringSummary(draft, this.meta);
      const sensitiveChanged = this.creating || this.sensitiveSig(draft) !== this.sensitiveSig(this.baseline);
      if (!confirmed && (p.requires.confirm_lowering || summary.lowering || (summary.sensitive && sensitiveChanged) || p.requires.alarm_code)) {
        this.lowering = { summary, needsCode: p.requires.alarm_code, kind: 'save', error: '' };
        this.saving = false;
        return;
      }
      const wire = { confirm_lowering: summary.lowering || p.requires.confirm_lowering, alarm_code: alarmCode, timeoutMs: SAVE_MS };
      if (this.creating) {
        const r = await this.makes.send({ draft, enabled: this.enabledNew }, (id, first, changed) => this.createOnce(first, changed ? { draft, enabled: this.enabledNew } : null, { ...wire, client_request_id: id }), true);
        this.lowering = null;
        this.unsure = '';
        if (isScheduleUnknown(r)) this.unsure = scheduleUnknownText();
        else {
          this.savedOk = true;
          this.dispatchEvent(new CustomEvent('saved', { detail: { id: r.schedule.id }, bubbles: true, composed: true }));
          this.note = tr('התזמון נוצר.');
          this.go(`#/devices/schedules/${encodeURIComponent(r.schedule.id)}`);
        }
      } else {
        const sent = this.sent(draft).draft;
        const r = await this.saves.send([this.scheduleId, sent, this.baseRevision], (id) => updateSchedule(this.scheduleId, sent, this.baseRevision, { ...wire, client_request_id: id }));
        this.lowering = null;
        this.unsure = '';
        if (isScheduleUnknown(r)) this.unsure = changeUnansweredText(); // the first press reached the server, which does not know either
        else {
          this.savedOk = true;
          this.adopt(r.schedule);
          this.note = tr('השינויים נשמרו.');
          this.dispatchEvent(new CustomEvent('saved', { detail: { id: r.schedule.id }, bubbles: true, composed: true }));
          this.go(`#/devices/schedules/${encodeURIComponent(r.schedule.id)}`);
        }
      }
    } catch (e) {
      this.handleSaveError(e, 'save');
    }
    this.saving = false;
  }

  /** What is said while the answer to an earlier save is owed; '' when none is. */
  private get owed(): string {
    return this.makes.waiting ? newUnansweredText() : this.saves.waiting ? changeUnansweredText() : '';
  }

  /** SCREEN-FIXES-2880: a new schedule. `next`: an earlier press got no answer, so the server is asked for that schedule (`first`) again, and what is on the screen now is written over
   * it: one schedule, whatever became of the first press. */
  private async createOnce(first: { draft: ScheduleDraft; enabled: boolean }, next: { draft: ScheduleDraft; enabled: boolean } | null, wire: NonNullable<Parameters<typeof updateSchedule>[3]>): Promise<CreateResult> {
    const r = await createSchedule(first.draft, { ...wire, enabled: first.enabled });
    if (isScheduleUnknown(r)) return r;
    // it was made and the server does not have it at hand: the same question again, or a second one would be made
    if (!r.schedule) throw new ApiError(409, { code: 'op_pending', user_message: '', retryable: true, correlation_id: '', details: {} });
    if (!next) return r;
    const own = { ...wire, client_request_id: undefined };
    const { schedule } = await updateSchedule(r.schedule.id, next.draft, r.schedule.revision, own);
    return { ...r, schedule: schedule.enabled === next.enabled ? schedule : (await setScheduleEnabled(schedule.id, next.enabled, own)).schedule };
  }

  private handleSaveError(e: unknown, kind: 'save' | 'split') {
    this.unsure = '';
    if (this.owed && (isNoConnection(e) || (e instanceof ApiError && e.code === 'op_pending'))) {
      this.lowering = null;
      this.unsure = this.owed;
      return;
    }
    if (kind === 'save' && this.creating && isScheduleUnknown(e)) {
      this.lowering = null;
      this.unsure = scheduleUnknownText();
      return;
    }
    if (e instanceof ApiError) {
      const details = (e.body.details ?? {}) as Record<string, unknown>;
      if (e.code === 'schedule_changed' && details.current) {
        this.lowering = null;
        this.conflict = { current: details.current as Schedule };
        return;
      }
      if (e.code === 'lowering_confirmation_required' || e.code === 'code_required') {
        this.lowering = { summary: loweringSummary(this.currentDraft(), this.meta), needsCode: e.code === 'code_required', kind, error: '' };
        return;
      }
      if (e.code === 'wrong_code' && this.lowering) {
        this.lowering = { ...this.lowering, error: e.message };
        return;
      }
      if (e.code === 'validation' || e.code === 'slots_overlap') {
        const errs: Problem[] = kind === 'save' ? problemsShown(issuesOf(e), this.sent().shown) : issuesOf(e); // ADR-019: canonical `problems` first, the legacy `errors` list second
        this.previewFor = this.currentDraft(); // the server just judged this draft
        this.preview = { ...(this.preview ?? { valid: false, warnings: [], upcoming: [], conditional: false, sensitive: false, lowering: false, requires: { sensitive_permission: false, confirm_lowering: false, alarm_code: false } }), valid: false, errors: errs.length ? errs : [{ path: '', code: e.code, message: e.message }] };
        this.showErrors = true;
        this.lowering = null;
        return;
      }
    }
    if (this.lowering) this.lowering = { ...this.lowering, error: describeError(e) };
    this.saveError = describeError(e);
  }

  /** "עריכה רק ל…" saved: split first (the server copies the schedule for the chosen days), then write the halves. */
  private async persistSplit(name: string, confirmed = false, alarmCode: string | null = null) {
    if (!this.override) return;
    const plan = planSplit(this.currentDraft(), this.baseline, { days: this.override.days, slots: plainSlots(this.override.slots), turns: this.override.slots.map(turnOf), climate: this.wishes(this.override.slots) });
    if (!plan.ok) {
      this.saveError = plan.error;
      this.splitDialog = null;
      return;
    }
    const summaries = [loweringSummary(plan.created, this.meta), loweringSummary(plan.originalUpdate ?? plan.afterSplit, this.meta)];
    const lowers = summaries.some((s) => s.lowering);
    if (!confirmed && (lowers || summaries.some((s) => s.sensitive && this.sensitiveSig(plan.created) !== this.sensitiveSig(this.baseline)))) {
      const merged: LoweringSummary = { entities: [...new Set(summaries.flatMap((s) => s.entities))], kinds: [...new Set(summaries.flatMap((s) => s.kinds))], times: summaries.map((s) => s.times).filter(Boolean).join(', '), sensitive: summaries.some((s) => s.sensitive), lowering: lowers };
      this.splitDialog = { name };
      this.lowering = { summary: merged, needsCode: false, kind: 'split', error: '' };
      return;
    }
    this.saving = true;
    this.saveError = '';
    this.unsure = this.owed;
    const wire = { confirm_lowering: lowers, alarm_code: alarmCode, timeoutMs: SAVE_MS };
    let stage = 'split';
    try {
      const ask = [this.scheduleId, this.baseRevision, plan.days, name.trim() || null] as const;
      const s = await this.saves.send(ask, (id) => splitSchedule(...ask, { client_request_id: id, timeoutMs: SAVE_MS }));
      this.unsure = '';
      if (isScheduleUnknown(s)) {
        this.lowering = this.splitDialog = null;
        this.unsure = scheduleUnknownText();
        this.saving = false;
        return;
      }
      stage = 'update';
      if (plan.originalUpdate) await updateSchedule(s.original.id, this.sent(plan.originalUpdate).draft, s.original.revision, wire);
      await updateSchedule(s.created.id, { ...this.sent(plan.created).draft, name: name.trim() || s.created.name }, s.created.revision, wire);
      this.lowering = null;
      this.splitDialog = null;
      this.savedOk = true;
      this.override = null;
      this.dispatchEvent(new CustomEvent('saved', { detail: { id: s.original.id }, bubbles: true, composed: true }));
      this.go(`#/devices/schedules/${encodeURIComponent(s.original.id)}`);
    } catch (e) {
      this.splitDialog = null;
      this.handleSaveError(e, 'split');
      if (stage === 'update') this.saveError = tr('הפיצול בוצע, אך שמירת השינויים בתזמון נכשלה: {error} בדקו את שני התזמונים ברשימה.', { error: this.saveError || describeError(e) });
    }
    this.saving = false;
  }

  private onLoweringConfirm(code: string | null) {
    const kind = this.lowering?.kind;
    if (kind === 'split') void this.persistSplit(this.splitDialog?.name ?? '', true, code);
    else void this.persist(true, code);
  }

  private keepMine() {
    if (!this.conflict) return;
    this.baseRevision = this.conflict.current.revision;
    const now = draftFromSchedule(this.conflict.current);
    this.held = now.target ? now : null;
    this.savedWho = null;
    this.conflict = null;
    void this.onSave();
  }

  private loadLatest() {
    if (!this.conflict) return;
    this.adopt(this.conflict.current);
    this.mark();
  }

  private restoreStash() {
    if (!this.stash) return;
    const d = this.stash.draft;
    this.draft = { ...d, slots: sorted(withTurns(d.slots, d.target).map(withUid), this.sunNow).slots };
    this.stash = null;
    dropStored(STASH_PREFIX + this.loadedFor, browserSession());
    this.mark();
  }

  private dropStash() {
    this.stash = null;
    dropStored(STASH_PREFIX + this.loadedFor, browserSession());
  }

  // ------------------------------------------------------------------------------------------------ view models

  private slotView(s: EditSlot, order: number, count: number): GridSlotView {
    const span = spanOf(s, this.sunNow) ?? { start: 0, end: 1 };
    const cat = this.draft.target ? turnOf(s) : slotCategory(s, this.classOf);
    const g = groupActions(s.actions);
    const locked = !!this.lockedUids[s.uid];
    const first = g[0];
    const title = this.draft.target ? this.turnText(s) : !first ? tr('בחרו פעולה') : `${actionLabel({ service: first.service, data: first.data })}${g.length > 1 ? ` +${g.length - 1}` : ''}`;
    const st = parseTime(s.start);
    const sp = s.stop ? parseTime(s.stop) : null;
    // "שקיעה +00:30" keeps its sign after the offset: an LRM in front of the sign (the word before it is right-to-left)
    const shown = (t: ReturnType<typeof parseTime>) => formatTime(t).replace(/ ([+−])/, ' ‎$1');
    const timeLabel = `${shown(st)}${s.stop ? `–${s.stop === '00:00:00' ? '00:00' : shown(sp)}` : ''}`;
    const lowering = s.actions.some((a) => {
      const m = a.entity_id ? this.meta.get(a.entity_id) : undefined;
      return isLoweringAction(a, m?.class ?? null, m?.actions);
    });
    const sensitive = s.actions.some((a) => isSensitiveAction(a, classOfEntity(this.meta, a.entity_id)));
    const bad = !!this.errorsByUid()[s.uid]?.length;
    return {
      key: s.uid,
      start: span.start,
      end: span.end,
      category: locked ? 'custom' : cat,
      title,
      timeLabel,
      icon: CAT_ICON[cat],
      point: s.stop == null,
      sunStart: isSun(s.start),
      sunEnd: isSun(s.stop),
      locked,
      sensitive,
      lowering,
      invalid: this.showErrors && bad,
      conflict: this.views().conflicts.has(s.uid),
      aria: `${tr('משבצת {n} מתוך {count}', { n: order + 1, count })}: ${title}, ${timeLabel}${lowering ? `, ${tr('פותח או מנטרל')}` : sensitive ? `, ${tr('פעולה רגישה')}` : ''}${locked ? `, ${tr('לקריאה בלבד')}` : ''}`,
    };
  }

  /** The uids of the draft's slots that a conflict row points at (`slots.N`) - the dashed mark on the board. */
  private kavConflictUids(): Set<string> {
    const out = new Set<string>();
    for (const c of this.kavConflicts) {
      const i = conflictSlotIndex(c);
      const s = i === null ? undefined : this.draft.slots[i];
      if (s) out.add(s.uid);
    }
    return out;
  }

  /** "הזזת המשבצת ל־HH:MM": the slot moves just outside the window (the board's own move, so neighbours and the snap still apply); the checks run again. */
  private moveConflictSlot(c: ConflictRow) {
    const i = conflictSlotIndex(c);
    const mv = conflictMove(c);
    const s = i === null ? undefined : this.draft.slots[i];
    if (!s || !mv || this.override) return;
    const at = this.draft.slots.findIndex((x) => x.uid === s.uid);
    const r = moveSlot(this.draft.slots, at, mv.delta, this.opts);
    this.setWork(r.slots, s.uid);
  }

  /** CR-EDITORS-MEMO-2440 (06:PERF-6): the view models of one update. Linked days show the same slot list, so its views are built once
   * (not once per day), and the conflict marks once (not once per slot). Forgotten in `willUpdate` and on every edit (`mark`). */
  private viewCache: { conflicts: Set<string>; bySlots: Map<EditSlot[], GridSlotView[]> } | null = null;
  private views() {
    return (this.viewCache ??= { conflicts: this.kavConflictUids(), bySlots: new Map() });
  }

  private slotViews(slots: EditSlot[]): GridSlotView[] {
    const by = this.views().bySlots;
    let v = by.get(slots);
    if (!v) by.set(slots, (v = slots.map((s, i) => this.slotView(s, i, slots.length))));
    return v;
  }

  private gridRows(): GridRowView[] {
    const info = dayRows(this.draft.weekdays);
    const today = DAY_ORDER[new Date().getDay()];
    const ov = this.override;
    if (!info) return [{ key: 'all', label: daysLabel(this.draft.weekdays), active: true, slots: this.slotViews(this.draft.slots) }];
    return info.map((r) => {
      const inOv = !!ov && ov.days.includes(r.day);
      const slots = inOv ? ov!.slots : this.draft.slots;
      return {
        key: r.day,
        label: DAY_LONG[r.day],
        sub: r.active ? (r.day === today ? tr('היום') : ov ? (inOv ? tr('פיצול') : tr('מקושר')) : r.linked > 1 ? tr('מקושר') : '') : r.day === today ? tr('היום') : '',
        today: r.day === today,
        active: r.active,
        slots: r.active ? this.slotViews(slots) : [],
        addLabel: tr('הוספת {day} לתזמון', { day: DAY_LONG[r.day] }),
        readOnly: !!ov && !inOv,
      };
    });
  }

  private nextByUid(): Record<string, string> {
    const out: Record<string, string> = {};
    const up = this.preview?.upcoming ?? [];
    const cond = this.draft.conditions.items.length > 0;
    for (const u of up) {
      const s = this.draft.slots[u.slot_index];
      if (s && !out[s.uid]) out[s.uid] = `${whenLabel(u.at)}${cond ? ` · ${tr('בתנאי')}` : ''}`;
    }
    return out;
  }

  // ------------------------------------------------------------------------------------------------ render

  private renderBanners() {
    const reasons = this.schedule?.read_only?.reasons ?? [];
    return html`
      ${this.readOnly && !this.creating && this.schedule
        ? html`<div class="banner warn" data-readonly-banner><sw-icon name="lock" size="16"></sw-icon><div>${tr('מצב צפייה.')}${reasons.length ? html` ${reasons.map((r) => html`<div>${r.message}</div>`)}` : nothing}</div></div>`
        : this.creating && this.readOnly
          ? html`<div class="banner warn" data-readonly-banner><sw-icon name="lock" size="16"></sw-icon><div>${tr('שמירת תזמונים אינה זמינה כרגע.')}</div></div>`
          : nothing}
      ${this.gone ? html`<div class="banner err" data-gone-banner><sw-icon name="warning" size="16"></sw-icon><span>${tr('התזמון נמחק במקום אחר.')}</span></div>` : nothing}
      ${this.conflict
        ? html`<div class="banner err" role="alert" data-conflict-banner>
            <sw-icon name="warning" size="16"></sw-icon>
            <span><b>${tr('התזמון שונה במקום אחר')}</b> (${tr('גרסה {from} ← {to}', { from: this.baseRevision.slice(0, 4), to: this.conflict.current.revision.slice(0, 4) })}). ${tr('השינויים שלכם עדיין לא נשמרו.')}</span>
            <span class="sp"></span>
            <sw-button size="sm" data-conflict-compare @click=${() => (this.compareOpen = true)}>${tr('השוואה')}</sw-button>
            <sw-button size="sm" data-conflict-latest @click=${() => this.loadLatest()}>${tr('טעינת הגרסה החדשה')}</sw-button>
            <sw-button size="sm" variant="danger" data-conflict-mine @click=${() => this.keepMine()}>${tr('שמירה בכל זאת')}</sw-button>
          </div>`
        : nothing}
      ${this.saveError
        ? html`<div class="banner err" role="alert" data-save-error><sw-icon name="warning" size="16"></sw-icon><span><b>${tr('השמירה לא הושלמה.')}</b> ${this.saveError}</span><span class="sp"></span><sw-button size="sm" data-save-retry @click=${() => this.onSave()}>${tr('ניסיון נוסף')}</sw-button></div>`
        : nothing}
      ${this.unsure ? html`<div class="banner warn" role="alert" data-save-unsure><sw-icon name="warning" size="16"></sw-icon><span>${this.unsure}</span></div>` : nothing}
      ${this.note ? html`<div class="banner ok" role="status" data-note>${this.note}</div>` : nothing}
      ${this.stash
        ? html`<div class="banner info" data-stash-banner><sw-icon name="info" size="16"></sw-icon><span>${tr('נמצאה טיוטה שלא נשמרה מהעריכה הקודמת.')}</span><span class="sp"></span><sw-button size="sm" data-stash-restore @click=${() => this.restoreStash()}>${tr('שחזור')}</sw-button><sw-button size="sm" variant="ghost" @click=${() => this.dropStash()}>${tr('התעלמות')}</sw-button></div>`
        : nothing}
      ${this.override
        ? html`<div class="banner info" data-override-banner><sw-icon name="link" size="16"></sw-icon><span>${tr('עורכים רק את {days}. בשמירה יפוצל תזמון נפרד ליום הזה.', { days: this.override.days.map((d) => DAY_LONG[d]).join(', ') })}</span><span class="sp"></span><sw-button size="sm" data-override-cancel @click=${() => this.cancelOverride()}>${tr('ביטול הפיצול')}</sw-button></div>`
        : nothing}
      ${this.status && !this.status.writable && !this.readOnly ? html`<div class="banner warn"><sw-icon name="offline" size="16"></sw-icon><span>${tr('שמירת שינויים אינה זמינה כרגע.')}</span></div>` : nothing}`;
  }

  private renderLegend() {
    return html`<div class="legend" aria-label=${tr('מקרא צבעים')}>
      ${LEGEND.map((l) => html`<span class="k"><span class="sw c-${l.cat}"></span>${l.label}</span>`)}
      <span class="k"><sw-icon name="clock" size="12"></sw-icon>${tr('זריחה / שקיעה (משוער)')}</span>
      <span class="k"><span class="now"></span>${tr('עכשיו')}</span>
    </div>`;
  }

  private renderBoard() {
    const rows = this.gridRows();
    const activeDays = resolveDays(this.draft.weekdays);
    const linkedCount = activeDays?.length ?? 0;
    const ro = this.readOnly;
    const dayRow = rows.find((r) => r.key === this.day) ?? rows[0];
    const vertical = this.phone && this.view === 'day';
    const work = this.work;
    const editingDays = this.override ? this.override.days : null;
    return html`<div class="card" data-board>
      <div class="toolbar">
        <sw-segmented label=${tr('תצוגה')} value=${this.view} @change=${(e: CustomEvent<SegmentedChange>) => this.setView(e.detail.value as EditView)}
          .options=${[
            { value: 'week', label: tr('שבוע'), icon: html`<sw-icon name="calendar" size="14"></sw-icon>`, attrs: { 'data-view-btn': 'week' } },
            { value: 'day', label: tr('יום'), icon: html`<sw-icon name="clock" size="14"></sw-icon>`, attrs: { 'data-view-btn': 'day' } },
            { value: 'table', label: tr('טבלה'), icon: html`<sw-icon name="list" size="14"></sw-icon>`, attrs: { 'data-view-btn': 'table' } },
          ]}></sw-segmented>
        <span class="sp"></span>
        ${this.view === 'table'
          ? nothing
          : html`<label class="snap">${tr('הצמדה')} <select data-snap aria-label=${tr('הצמדת זמן')} .value=${String(this.snap)} @change=${(e: Event) => (this.snap = Number((e.target as HTMLSelectElement).value))}>
              ${[5, 15, 30].map((n) => html`<option value=${n} ?selected=${this.snap === n}>${tr('{n} דק׳', { n })}</option>`)}
            </select></label>`}
        ${ro || this.view === 'table' ? nothing : html`<sw-button size="sm" icon="plus" data-add-slot @click=${() => this.onAddButton()}>${tr('משבצת')}</sw-button>`}
      </div>
      ${this.view === 'table' ? nothing : this.renderLegend()}
      ${this.view === 'table' || !activeDays
        ? nothing
        : html`<div class="linked">
            ${linkedCount > 1 && !this.override ? html`<span class="chip" data-linked-chip><sw-icon name="link" size="12"></sw-icon>${tr('{n} ימים מקושרים', { n: linkedCount })}</span><span>${tr('כל שינוי במשבצת חל על כל הימים: {days}.', { days: daysLabel(this.draft.weekdays) })}</span>` : nothing}
            ${this.canSplit ? html`<sw-button size="sm" icon="link" data-split-start @click=${() => this.startOverride([this.day])}>${tr('עריכה רק ל{day}…', { day: DAY_LONG[this.day] })}</sw-button>` : nothing}
            ${editingDays ? html`<span class="chip" data-override-chip>${tr('עורכים: {days}', { days: editingDays.map((d) => DAY_SHORT[d]).join(', ') })}</span>` : nothing}
          </div>`}
      ${this.view === 'day' && activeDays
        ? html`<div class="dayrow" role="group" aria-label=${tr('בחירת יום')}>${rows.map((r) => html`<button type="button" class=${r.active ? '' : 'off'} data-day-btn=${r.key} aria-pressed=${this.day === r.key} @click=${() => (this.day = r.key as DayId)}><b>${DAY_SHORT[r.key as DayId]}</b><small>${r.today ? tr('היום') : r.active ? tr('בתזמון') : tr('לא בתזמון')}</small></button>`)}</div>`
        : nothing}
      ${this.view === 'table'
        ? html`<schedule-table-view
            .slots=${work}
            .meta=${this.meta}
            .sun=${this.sunNow}
            .snap=${this.snap}
            .allowNegativeSun=${this.allowNegativeSun}
            .readOnly=${ro}
            .selected=${this.selected}
            .lockedUids=${this.lockedUids}
            .errorsByUid=${this.errorsByUid()}
            .nextByUid=${this.nextByUid()}
            .pairOf=${this.pairOf}
            .onPlace=${this.placeName()}
            .offOnly=${onlyOff(this.draft.target?.kinds ?? [], this.kinds)}
            .air=${this.draft.target?.kinds.includes('climate') ? { now: this.who ?? this.whoBefore, required: onlyAir(this.draft.target.kinds, this.kinds) } : null}
            @slots-change=${(e: CustomEvent<{ slots: EditSlot[]; uid: string }>) => this.setWork(e.detail.slots, e.detail.uid)}
            @slot-change=${(e: CustomEvent<{ slot: EditSlot }>) => this.onSlotChange(e.detail.slot)}
            @slot-select=${(e: CustomEvent<{ uid: string }>) => (this.selected = e.detail.uid)}
            @slot-delete=${(e: CustomEvent<{ uid: string }>) => this.removeAt(this.idxOf(e.detail.uid))}
            @slot-duplicate=${(e: CustomEvent<{ uid: string }>) => this.onDuplicate(e.detail.uid)}
            @slot-add=${() => this.onAddButton()}
          ></schedule-table-view>`
        : html`<sw-schedule-grid
            data-grid
            .rows=${this.view === 'day' && dayRow ? [dayRow] : rows}
            .snap=${this.snap}
            .editable=${!ro}
            .sun=${this.sunNow}
            .now=${this.nowMin}
            .selected=${this.selected}
            .orientation=${vertical ? 'vertical' : 'horizontal'}
            @slot-select=${(e: CustomEvent) => this.onGrid('slot-select', e.detail)}
            @slot-create=${(e: CustomEvent) => this.onGrid('slot-create', e.detail)}
            @slot-move=${(e: CustomEvent) => this.onGrid('slot-move', e.detail)}
            @slot-resize=${(e: CustomEvent) => this.onGrid('slot-resize', e.detail)}
            @slot-remove=${(e: CustomEvent) => this.onGrid('slot-remove', e.detail)}
            @row-add=${(e: CustomEvent) => this.onGrid('row-add', e.detail)}
            @row-select=${(e: CustomEvent) => this.onGrid('row-select', e.detail)}
          ></sw-schedule-grid>
          ${ro ? nothing : html`<div class="foot">${tr('גררו על ציר ריק ליצירה · גררו משבצת להזזה · משכו קצה לשינוי אורך · הצמדה ל־{n} דקות · הקצה העבה הוא רגע הביצוע', { n: this.snap })}</div>`}`}
    </div>`;
  }

  private renderPanel() {
    const i = this.idxOf(this.selected);
    const slot = i >= 0 ? this.work[i] : null;
    if (!slot) return nothing;
    const paired = this.pairOf(i) !== null;
    const errs = this.errorsByUid()[slot.uid] ?? [];
    return html`<div class="card panelcard" data-panel-card>
      <schedule-slot-panel
        .slotData=${slot}
        .index=${i}
        .count=${this.work.length}
        .meta=${this.meta}
        .entityIds=${this.entityIds}
        .allowNegativeSun=${this.allowNegativeSun}
        .readOnly=${this.readOnly}
        .locked=${this.lockedUids[slot.uid] ?? []}
        .errors=${errs}
        .paired=${paired}
        .canPair=${!!this.offFor(i)}
        .onPlace=${this.placeName()}
        .kinds=${this.draft.target ? this.targetWords(this.draft.target).kinds : []}
        .who=${this.who ?? this.whoBefore}
        .canCopyDays=${!!resolveDays(this.draft.weekdays)}
        @slot-change=${(e: CustomEvent<{ slot: EditSlot }>) => this.onSlotChange(e.detail.slot)}
        @slot-delete=${() => this.removeAt(i)}
        @slot-duplicate=${() => this.onDuplicate(slot.uid)}
        @slot-copy-days=${() => this.openCopyDays()}
        @slot-close=${() => (this.selected = '')}
        @pair-off=${(e: CustomEvent<{ on: boolean }>) => this.onPairOff(e.detail.on)}
      ></schedule-slot-panel>
    </div>`;
  }

  /** KAV079-295: the conflict box (a warning: the save stays possible as "שמירה עם אזהרות" unless the administrator turned that off). */
  private renderKavConflicts() {
    const c = this.kavConflicts;
    if (!c.length || this.readOnly) return nothing;
    return html`<div class="kav-vbox" role="status" data-kav-conflicts><b><sw-icon name="warning" size="16"></sw-icon>${warningsHeading(c.length)}<small>· ${this.kavSaveWithWarnings ? tr('אפשר לשמור עם אזהרות') : tr('יש לטפל באזהרות לפני השמירה')}</small></b>
      ${c.map((x) => html`<div class="kav-iss" data-kav-conflict=${x.other.id}><b>${x.title}</b><span>${x.detail}</span>
        ${(() => {
          const mv = conflictMove(x), i = conflictSlotIndex(x), s = i === null ? undefined : this.draft.slots[i];
          const fixed = !!s && parseTime(s.start)?.kind === 'fixed';
          return mv && fixed && !this.override && !this.readOnly ? html`<sw-button size="sm" data-kav-move-slot @click=${() => this.moveConflictSlot(x)}>${tr('הזזת המשבצת ל־{time}', { time: mv.to })}</sw-button>` : nothing;
        })()}
        <sw-button size="sm" data-kav-open-other @click=${() => navigate(x.other.kind === 'schedule' ? `/devices/schedules/${encodeURIComponent(x.other.id)}/edit` : `/devices/automations/${encodeURIComponent(x.other.id)}`)}>${x.other.kind === 'schedule' ? tr('פתיחת התזמון') : tr('פתיחת האוטומציה')}</sw-button></div>`)}
    </div>`;
  }

  private renderSide() {
    const v = this.validation;
    const ro = this.readOnly;
    const d = this.draft;
    const days = resolveDays(d.weekdays);
    const idle = this.idleIds;
    const ids = this.entityIds.filter((id) => !idle.includes(id));
    const upcoming = this.preview?.upcoming?.length ? this.preview.upcoming : this.schedule?.upcoming?.length ? this.schedule.upcoming : approximateUpcoming(this.currentDraft(), new Date(), this.sunNow);
    const cond = d.conditions.items.length > 0;
    const sensor = this.status?.settings.shabbat_sensor ?? null;
    const condWarn = v.warnings.filter((w) => w.path.startsWith('conditions'));
    const lost = this.lostPlace;
    const still = !!d.target && !this.whoFailed && standsStill(this.who); // no "all is well" above the words that it does nothing
    const summaryFor = (u: { slot_index: number; summary?: string }) => this.runSummary(u);
    return html`<aside class="card side" data-side>
      ${this.renderKavConflicts()}
      <div class="status ${v.errors.length && this.showErrors ? 'bad' : v.errors.length ? '' : 'ok'}" data-validation-status style=${lost || (still && !v.errors.length) || (v.errors.length && !this.showErrors) ? 'display:none' : ''}>
        <sw-icon name=${v.errors.length ? 'warning' : 'check'} size="16"></sw-icon>
        ${v.errors.length
          ? html`<ul>${v.errors.map((e) => html`<li><button type="button" @click=${() => this.jumpTo(e)}>${e.message}</button></li>`)}</ul>`
          : html`<span>${ro ? tr('התזמון תקין.') : tr('התזמון תקין ומוכן לשמירה.')}${v.warnings.filter((w) => !w.path.startsWith('conditions')).map((w) => html`<div>${w.message}</div>`)}${d.target && this.who && !this.whoFailed && d.slots.length ? effectLines(this.who).map((x) => html`<div data-target-effect>${x}</div>`) : nothing}</span>`}
      </div>
      <div class="sec">
        <h4>${tr('פרטים')} ${this.schedule?.sensitive || this.entityIds.some((id) => this.meta.get(id)?.sensitive) ? html`<span class="chip sens"><sw-icon name="shield" size="12"></sw-icon>${tr('רגיש')}</span>` : nothing}</h4>
        <div class="field"><label for="name">${tr('שם')}</label><input id="name" type="text" data-editor-name maxlength="80" ?disabled=${ro} .value=${d.name ?? ''} placeholder=${this.creating ? tr('שם התזמון') : ''} @input=${(e: Event) => this.patch({ name: (e.target as HTMLInputElement).value })} /></div>
        ${this.creating && !ro ? html`<div class="field"><sw-toggle .checked=${this.enabledNew} label=${tr('התזמון פעיל')} @change=${(e: CustomEvent<{ checked: boolean }>) => (this.enabledNew = e.detail.checked)}></sw-toggle></div>` : nothing}
        ${d.tags.length || this.status?.capabilities.tags ? html`<div class="tags" data-tags>${d.tags.map((t) => html`<span class="chip">${t}</span>`)}</div>` : nothing}
      </div>
      ${d.target ? this.renderTarget(d.target) : lost ? html`<div class="sec" data-devices><h4>${tr('התקנים')}</h4><p class="idle" role="status" data-place-unknown>${lost.message}</p></div>` : html`<div class="sec" data-devices>
        <h4>${tr('התקנים')} <small>(${ids.length})</small></h4>
        <div class="tags">${ids.map((id) => html`<span class="ent">${this.meta.get(id)?.name ?? id}${ro ? nothing : html`<button type="button" aria-label=${tr('הסרת {name}', { name: this.meta.get(id)?.name ?? id })} @click=${() => this.removeEntity(id)}><sw-icon name="close" size="12"></sw-icon></button>`}</span>`)}</div>
        ${idle.length ? html`<p class="idle" role="status" data-not-included>${notIncludedText(idle.map((id) => this.meta.get(id)!))}</p>` : nothing}
        ${ro ? nothing : html`<div style="margin-block-start:8px"><sw-button size="sm" icon="plus" data-open-picker @click=${() => this.openPicker()}>${tr('בחירת התקנים…')}</sw-button></div>`}
      </div>`}
      <div class="sec" data-days>
        <h4>${tr('ימים')}</h4>
        <div class="days" role="group" aria-label=${tr('ימי התזמון')}>
          ${DAY_ORDER.map((day) => html`<button type="button" data-day-chip=${day} aria-pressed=${!!days?.includes(day)} aria-label=${DAY_LONG[day]} ?disabled=${ro || !!this.override} @click=${() => this.patch({ weekdays: toggleDay(d.weekdays, day) })}>${DAY_SHORT[day]}</button>`)}
        </div>
        ${!days ? html`<div class="chip">${daysLabel(d.weekdays)}</div>` : nothing}
        ${ro ? nothing : html`<div class="quick">
          <button type="button" data-days-preset="daily" ?disabled=${!!this.override} @click=${() => this.patch({ weekdays: ['daily'] })}>${tr('כל יום')}</button>
          <button type="button" data-days-preset="work" ?disabled=${!!this.override} @click=${() => this.patch({ weekdays: ['sun', 'mon', 'tue', 'wed', 'thu'] })}>${tr('א׳–ה׳')}</button>
          <button type="button" data-days-preset="weekend" ?disabled=${!!this.override} @click=${() => this.patch({ weekdays: ['fri', 'sat'] })}>${tr('סוף שבוע')}</button>
        </div>`}
      </div>
      <div class="sec" data-repeat>
        <h4>${tr('חזרה')}</h4>
        <div class="repeat" role="group" aria-label=${tr('חזרה')}>
          ${(['repeat', 'pause', 'single'] as RepeatType[]).map((r) => html`<button type="button" data-repeat-btn=${r} aria-pressed=${d.repeat === r} ?disabled=${ro} @click=${() => this.patch({ repeat: r })}>${{ repeat: tr('חוזר'), pause: tr('פעם אחת, מושהה'), single: tr('פעם אחת, נמחק') }[r]}</button>`)}
        </div>
        ${d.repeat === 'single' ? html`<div class="hint" style="color:var(--sw-warning-text)" data-single-warning>${tr('התזמון יימחק אחרי ההרצה האחרונה.')}</div>` : nothing}
      </div>
      <div class="sec" data-period>
        <h4>${tr('תקופה')}</h4>
        <div class="dates">
          <div class="field"><label for="from">${tr('מתאריך')}</label><input id="from" type="date" lang=${dateInputLang()} data-date-from ?disabled=${ro} .value=${d.start_date ?? ''} @change=${(e: Event) => this.patch({ start_date: (e.target as HTMLInputElement).value || null })} /></div>
          <div class="field"><label for="to">${tr('עד תאריך')}</label><input id="to" type="date" lang=${dateInputLang()} data-date-to ?disabled=${ro} .value=${d.end_date ?? ''} @change=${(e: Event) => this.patch({ end_date: (e.target as HTMLInputElement).value || null })} /></div>
        </div>
      </div>
      <div class="sec" data-conditions-sec>
        <h4>${tr('תנאים')} <small>${cond ? '' : tr('ללא תנאים')}</small></h4>
        <schedule-conditions
          .conditions=${d.conditions}
          .views=${this.schedule?.conditions.items ?? []}
          .sensor=${sensor}
          .canConfigure=${!!this.status?.can.configure}
          .warnings=${condWarn}
          .readOnly=${ro}
          @conditions-change=${(e: CustomEvent<{ conditions: DraftConditions; names?: Record<string, string> }>) => {
            if (e.detail.names) this.condNames = { ...this.condNames, ...e.detail.names };
            this.patch({ conditions: e.detail.conditions });
          }}
          @preset-motzash=${() => this.applyMotzash()}
        ></schedule-conditions>
      </div>
      <div class="sec" data-upcoming>
        <h4>${tr('ההרצות הבאות')}</h4>
        ${upcoming.length
          ? html`<ul class="runs">${upcoming.slice(0, 5).map((u) => html`<li><span>${whenLabel(u.at)}${cond ? html` <span class="cond">· ${tr('בתנאי')}</span>` : nothing}</span><span>${summaryFor(u)}</span></li>`)}</ul>`
          : html`<div class="hint">${tr('אין הרצה קרובה.')}</div>`}
      </div>
    </aside>`;
  }

  /** The draft's conditions in the read model's shape, for S3's condition chip (shared with the list and the drawer). */
  private condView(): ScheduleConditions {
    const d = this.draft.conditions;
    const sensor = this.status?.settings.shabbat_sensor?.entity_id ?? null;
    const names: Record<string, string> = { ...this.condNames };
    for (const v of this.schedule?.conditions.items ?? []) names[v.entity_id] = v.name;
    if (this.status?.settings.shabbat_sensor) names[this.status.settings.shabbat_sensor.entity_id] = this.status.settings.shabbat_sensor.name;
    return {
      items: d.items.map((c) => ({ ...c, name: names[c.entity_id] ?? c.entity_id, readable: true, state: null, available: null, locked: false })),
      type: d.type,
      track: d.track,
      uniform: true,
      summary: conditionSummary(d, names, sensor),
      preset: detectPreset(d, sensor),
    };
  }

  /** The names of the places of the draft; '' for a schedule on devices. */
  private placeName(): string {
    return this.draft.target ? placeWords(this.targetWords(this.draft.target).places.map((p) => p.name)) || tt('עוד לא נבחר מקום') : '';
  }

  private runSummary(u: { slot_index: number; summary?: string }): string {
    return this.draft.target ? this.slotSummaryText(u.slot_index) : u.summary ?? this.slotSummaryText(u.slot_index);
  }

  private slotSummaryText(index: number): string {
    const s = this.draft.slots[index];
    if (!s) return '';
    if (this.draft.target) return `${this.turnText(s)} · ${this.placeName()}`;
    const g = groupActions(s.actions)[0];
    if (g && this.lostPlace) return `${actionLabel({ service: g.service })} · ${placeUnknownText()}`;
    return g ? `${actionLabel({ service: g.service, data: g.data })} · ${g.entities.map((e) => (e ? this.meta.get(e)?.name ?? e : '')).join(', ')}` : '';
  }

  private applyMotzash() {
    const sensor = this.status?.settings.shabbat_sensor?.entity_id;
    if (!sensor || this.readOnly) return;
    const m = motzashDraft(sensor);
    const patch: Partial<EditDraft> = { weekdays: m.weekdays, conditions: m.conditions };
    if (!this.draft.slots.length) {
      const slot = withUid({ start: m.start, stop: null, actions: [] });
      if (this.draft.target) patch.slots = [{ ...slot, turn: 'off' }];
      else patch.slots = addEntitiesToSlots([{ ...slot, intent: { kind: 'off' } }], this.entityIds.map((id) => this.meta.get(id)).filter((x): x is NonNullable<typeof x> => !!x));
    }
    this.override = null;
    this.patch(patch);
  }

  private jumpTo(e: Found) {
    const over = e.path.startsWith('override.');
    const i = slotOfPath(e.path.replace(/^override\./, ''));
    const list = over ? this.override?.slots : this.draft.slots;
    if (i >= 0 && list?.[i]) {
      this.selected = list[i].uid;
      this.phoneTab = 'board';
      this.reveal();
    }
  }

  /** The row of the target in the comparison of two versions, when one of them is on another place. */
  private compareTargets(other: Schedule) {
    const mine = this.draft.target;
    const theirs = draftFromSchedule(other).target;
    const bare = (t: TargetSpec | null | undefined) => (t ? { ...t, slots: [], climate: [] } : null);
    if (sameTarget(bare(mine), bare(theirs))) return [];
    const words = (places: readonly { name: string }[], kinds: readonly TargetKind[], left: number) => `${targetLine(places, kinds)}${left ? ` · ${tt('הוחרגו {n}', { n: left })}` : ''}`;
    const m = mine ? this.targetWords(mine) : null;
    return [{
      label: tt('אזור שלם'), mine: m && mine ? words(m.places, m.kinds, mine.excluded.length) : tt('לא'),
      theirs: other.target ? words(other.target.places, other.target.kinds, other.target.excluded.length) : tt('לא'),
    }];
  }

  private renderDialogs() {
    const cmp = this.conflict ? compareDrafts(this.currentDraft(), draftFromSchedule(this.conflict.current), (id) => (id ? this.meta.get(id)?.name ?? id : tr('ללא התקן')), daysLabel) : [];
    if (this.conflict) cmp.push(...this.compareTargets(this.conflict.current));
    const activeSet = new Set(resolveDays(this.draft.weekdays) ?? []);
    return html`
      <schedule-entity-picker ?open=${this.pickerOpen} ?areaOffered=${!!this.status} ?areaAble=${this.status?.capabilities.area_target === true} .areaBlock=${this.status?.write_block ?? ''} .target=${this.draft.target ?? null} .placeNames=${this.places} .kindNames=${this.kinds} .turns=${this.draft.slots.map(turnOf)}
        .scheduleId=${this.creating ? '' : this.scheduleId} ?startMembers=${this.pickerMembers} @confirm-area=${(e: CustomEvent<{ choice: TargetChoice; places: (PlaceRef & { name: string })[]; kinds: TargetKind[] }>) => this.onArea(e.detail)}
        .selected=${this.entityIds} .problem=${this.pickProblem} .acts=${this.acts} .joins=${this.joins} @close=${() => (this.pickerOpen = false)} @confirm=${(e: CustomEvent<{ ids: string[]; entities: CatalogEntity[] }>) => this.onPicked(e.detail.ids, e.detail.entities)}></schedule-entity-picker>
      <schedule-lowering-dialog
        ?open=${!!this.lowering}
        .summary=${this.lowering?.summary ?? { entities: [], kinds: [], times: '', sensitive: true, lowering: true }}
        .needsCode=${this.lowering?.needsCode ?? false}
        .busy=${this.saving}
        .error=${this.lowering?.error ?? ''}
        @confirm=${(e: CustomEvent<{ alarm_code: string | null }>) => this.onLoweringConfirm(e.detail.alarm_code)}
        @close=${() => (this.lowering = null)}
      ></schedule-lowering-dialog>
      <sw-dialog ?open=${!!this.splitDialog && !this.lowering} heading=${tr('פיצול התזמון')} data-split-dialog @close=${() => (this.splitDialog = null)}>
        ${this.override
          ? html`<div>${tr('נפצל לשני תזמונים:')} <b>${this.override.days.map((d) => DAY_LONG[d]).join(', ')}</b> ${tr('יהיו תזמון נפרד, ו')}<b>${tr('שאר הימים')}</b> ${tr('יישארו בתזמון הנוכחי. שני התזמונים יכללו את אותם התקנים, תנאים ותקופה.')}</div>
              <div class="field" style="margin-block-start:10px"><label for="split-name">${tr('שם התזמון החדש')}</label><input id="split-name" type="text" data-split-name style="inline-size:100%" .value=${this.splitDialog?.name ?? ''} @input=${(e: Event) => (this.splitDialog = { name: (e.target as HTMLInputElement).value })} /></div>`
          : nothing}
        ${this.taking?.split ? html`<div style="margin-block-start:var(--sw-s-2)" data-split-takes>${takeoverTexts(this.taking).map((x) => html`<div>${x}</div>`)}</div>` : nothing}
        <div slot="footer" style="display:contents">
          <sw-button ?disabled=${this.saving} @click=${() => (this.splitDialog = null)}>${tr('ביטול')}</sw-button>
          <sw-button variant="primary" data-split-ok ?disabled=${this.saving} @click=${() => void this.persistSplit(this.splitDialog?.name ?? '')}>${this.saving ? tr('מפצל…') : tr('פיצול ושמירה')}</sw-button>
        </div>
      </sw-dialog>
      <sw-dialog ?open=${!!this.taking && !this.taking.split} heading=${tt('התזמון יפעל לפי ההרשאות שלך')} data-takes-dialog @close=${() => (this.taking = null)}>
        ${this.taking ? takeoverTexts(this.taking).map((x) => html`<p style="margin:0 0 var(--sw-s-2)">${x}</p>`) : nothing}
        <div slot="footer" style="display:contents">
          <sw-button data-takes-cancel @click=${() => (this.taking = null)}>${tr('ביטול')}</sw-button>
          <sw-button variant="primary" data-takes-ok @click=${() => { this.taking = null; void this.persist(); }}>${tt('שמירה')}</sw-button>
        </div>
      </sw-dialog>
      <sw-dialog ?open=${this.copyOpen} heading=${this.override ? tr('העתקת הסידור לימים') : tr('העתקה לימים')} data-copy-dialog @close=${() => (this.copyOpen = false)}>
        <div class="days" role="group" aria-label=${tr('ימים')}>
          ${DAY_ORDER.map((day) => {
            const inSchedule = activeSet.has(day);
            const on = this.copyPick.includes(day) || (!this.override && inSchedule);
            const disabled = this.override ? !inSchedule : inSchedule;
            return html`<button type="button" data-copy-day=${day} aria-pressed=${on} ?disabled=${disabled} aria-label=${DAY_LONG[day]} @click=${() => (this.copyPick = this.copyPick.includes(day) ? this.copyPick.filter((x) => x !== day) : [...this.copyPick, day])}>${DAY_SHORT[day]}</button>`;
          })}
        </div>
        <div class="hint">${this.override ? tr('הימים שיקבלו את הסידור הזה (כולם יפוצלו יחד לתזמון נפרד).') : tr('הימים שנוספים לתזמון יקבלו את אותן משבצות, כמו שאר הימים המקושרים.')}</div>
        <div slot="footer" style="display:contents">
          <sw-button @click=${() => (this.copyOpen = false)}>${tr('ביטול')}</sw-button>
          <sw-button variant="primary" data-copy-ok @click=${() => this.applyCopyDays()}>${tr('אישור')}</sw-button>
        </div>
      </sw-dialog>
      <sw-dialog ?open=${this.kavDry} heading=${tr('בדיקה בלי הפעלה')} data-kav-dry-dialog @close=${() => (this.kavDry = false)}>
        <div class="hint">${tr('לא מופעל דבר. כך התזמון יפעל בפעמים הקרובות לפי מה שמוצג עכשיו, כולל שינויים שעוד לא נשמרו.')}</div>
        ${(this.preview?.upcoming ?? []).length
          ? html`<ul class="runs">${(this.preview?.upcoming ?? []).slice(0, 10).map((u) => html`<li><span>${whenLabel(u.at)}</span><span>${this.runSummary(u)}</span></li>`)}</ul>`
          : html`<div>${tr('אין הרצה קרובה.')}</div>`}
        ${this.kavConflicts.length ? html`<div class="hint" data-kav-dry-conflicts>${warningsHeading(this.kavConflicts.length)} ${tr('בהתנגשות עם פריטים אחרים (מוצגות בתיבה שמעל הלוח).')}</div>` : nothing}
        <div slot="footer" style="display:contents"><sw-button variant="primary" @click=${() => (this.kavDry = false)}>${tr('סגירה')}</sw-button></div>
      </sw-dialog>
      <sw-dialog ?open=${this.kavDevOpen} heading=${tr('בדיקה על ההתקן')} data-kav-devtest-dialog @close=${() => (this.kavDevOpen = false)}>
        ${this.kavDevOpen ? html`<kav-device-test source="schedule" .itemId=${this.scheduleId} .draft=${this.currentDraft()} .flags=${{ device_test_end: this.kavDevTestEnd } as never}
          @test-close=${() => (this.kavDevOpen = false)}></kav-device-test>` : nothing}
      </sw-dialog>
      <sw-dialog ?open=${this.compareOpen} heading=${tr('השוואה לגרסה החדשה')} data-compare-dialog @close=${() => (this.compareOpen = false)}>
        ${cmp.length
          ? html`<table style="inline-size:100%;border-collapse:collapse;font-size:var(--sw-fs-sm)">
              <thead><tr><th style="text-align:start;padding:4px">${tr('שדה')}</th><th style="text-align:start;padding:4px">${tr('אצלכם')}</th><th style="text-align:start;padding:4px">${tr('בגרסה החדשה')}</th></tr></thead>
              <tbody>${cmp.map((r) => html`<tr style="vertical-align:top"><td style="padding:4px;font-weight:600">${r.label}</td><td style="padding:4px;white-space:pre-line">${r.mine}</td><td style="padding:4px;white-space:pre-line">${r.theirs}</td></tr>`)}</tbody>
            </table>`
          : html`<div>${tr('אין הבדלים בתוכן.')}</div>`}
        <div slot="footer" style="display:contents"><sw-button variant="primary" @click=${() => (this.compareOpen = false)}>${tr('סגירה')}</sw-button></div>
      </sw-dialog>
      <sw-dialog ?open=${!!this.leave} heading=${tr('יש שינויים שלא נשמרו')} data-leave-dialog @close=${() => (this.leave = null)}>
        <div>${tr('אם תצאו עכשיו, השינויים שערכתם יאבדו.')}</div>
        <div slot="footer" style="display:contents">
          <sw-button data-leave-stay @click=${() => (this.leave = null)}>${tr('הישארות')}</sw-button>
          <sw-button variant="danger" data-leave-go @click=${() => this.leave && this.go(this.leave.href)}>${tr('יציאה בלי לשמור')}</sw-button>
        </div>
      </sw-dialog>`;
  }

  render() {
    if (this.loading) return html`<sw-page wide heading=${tr('עריכת תזמון')}><sw-state-panel state="loading" data-editor-state="loading"></sw-state-panel></sw-page>`;
    if (this.forbidden || (this.loadError && !this.schedule && !this.creating)) {
      return html`<sw-page wide heading=${tr('עריכת תזמון')} crumbs=${`${tr('תזמונים')}|${tr('עריכה')}`}><sw-state-panel icon="calendar" data-editor-state=${this.forbidden ? 'forbidden' : 'error'} state=${this.forbidden ? 'forbidden' : 'error'} heading=${this.forbidden ? tr('התזמון לא נמצא') : ''} hint=${this.forbidden ? tr('ייתכן שנמחק, או שאינו בהרשאתכם.') : this.loadError} actionLabel=${this.forbidden ? '' : tr('נסה שוב')} @action=${() => void this.load()}></sw-state-panel></sw-page>`;
    }
    if (this.creating && !this.status?.can.manage && this.status) {
      return html`<sw-page wide heading=${tr('תזמון חדש')} crumbs=${`${tr('תזמונים')}|${tr('חדש')}`}><sw-state-panel data-editor-state="forbidden" state="forbidden" hint=${tr('אין הרשאה ליצור תזמונים.')}></sw-state-panel></sw-page>`;
    }
    const title = (this.draft.name ?? '').trim() || (this.schedule?.display_name ?? (this.creating ? tr('תזמון חדש') : tr('תזמון')));
    const ro = this.readOnly;
    const sensitive = this.entityIds.some((id) => this.meta.get(id)?.sensitive) || !!this.schedule?.sensitive;
    // `inert` while a save is on its way: its answer replaces the draft, so what is changed until then would be lost
    return html`<sw-page wide heading=${title} crumbs=${`${tr('תזמונים')}|${this.creating ? tr('חדש') : tr('עריכה')}`} data-editor data-editor-mode=${ro ? 'view' : this.creating ? 'new' : 'edit'}>
      <div slot="actions" class="actions">
        ${this.schedule ? html`<span class="ver" title=${tr('גרסה')}>${tr('גרסה {rev}', { rev: this.schedule.revision.slice(0, 4) })}</span>` : nothing}
        <schedule-condition-chip data-condition-chip .conditions=${this.condView()}></schedule-condition-chip>
        ${sensitive ? html`<sw-schedule-markers data-sensitive-badge .sensitive=${true} .lowering=${loweringSummary(this.currentDraft(), this.meta).lowering}></sw-schedule-markers>` : nothing}
        ${this.kavOn && !ro ? html`<sw-button icon="play" data-kav-dry @click=${() => (this.kavDry = true)}>${tr('בדיקה בלי הפעלה')}</sw-button>` : nothing}
        ${this.kavDevTest && !ro && !this.creating && !this.draft.target ? html`<sw-button icon="play" data-kav-devtest @click=${() => (this.kavDevOpen = true)}>${tr('בדיקה על ההתקן')}</sw-button>` : nothing}
        <sw-button data-editor-cancel @click=${() => this.cancel()}>${ro ? t('actions.back') : tr('ביטול')}</sw-button>
        ${ro ? nothing : this.kavConflicts.length
          ? html`<sw-button icon="warning" data-editor-save data-editor-save-warnings ?disabled=${!this.dirty || this.saving || !this.kavSaveWithWarnings} @click=${() => void this.onSave()}>${this.saving ? tr('שומר…') : tr('שמירה עם אזהרות')}</sw-button>`
          : html`<sw-button variant="primary" icon="check" data-editor-save ?disabled=${!this.dirty || this.saving} @click=${() => void this.onSave()}>${this.saving ? tr('שומר…') : tr('שמירה')}</sw-button>`}
      </div>
      ${this.renderBanners()}
      <div class="tabs" role="tablist">
        <button type="button" role="tab" aria-selected=${this.phoneTab === 'board'} data-phone-tab="board" @click=${() => (this.phoneTab = 'board')}>${tr('לוח זמנים')}</button>
        <button type="button" role="tab" aria-selected=${this.phoneTab === 'settings'} data-phone-tab="settings" @click=${() => (this.phoneTab = 'settings')}>${tr('הגדרות')}</button>
      </div>
      <div class="layout" data-tab=${this.phoneTab} ?inert=${this.saving}>
        <div class="col boardcol">${this.renderBoard()}${this.renderPanel()}</div>
        ${this.renderSide()}
      </div>
      ${this.renderDialogs()}
    </sw-page>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'schedule-editor': ScheduleEditor;
  }
}

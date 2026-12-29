import { LitElement, html, css, nothing, type PropertyValues } from 'lit';
import { liftRef, liftedReset } from '../components/top-layer';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-page';
import '../components/sw-button';
import '../components/sw-icon';
import '../components/sw-dialog';
import '../components/sw-state-panel';
import '../components/sw-pager';
import { GridFit } from '../components/grid-fit';
import {
  ARM_LABEL,
  CODE_ERROR_LABEL,
  alarmPanels,
  alarmStale,
  panelAction,
  panelState,
  setMyPin,
  zoneBypass,
  zoneState,
  type AlarmAction,
  type AlarmPanel,
  type AlarmPanels,
  type AlarmZone,
  type CodePrompt,
} from '../api/alarm';
import { ApiError, describeError } from '../api/client';
import { answerLost } from '../api/physical-outcome';
import { TapOnce } from '../components/tap-once';
import { awaitAction, subscribeHa, type HaActionRecord } from '../api/ha';
import { Latest } from '../api/latest';
import { PollController } from '../components/poll-controller';
import { noteAlarmPanels } from '../api/alarm-presence';
import { isApi, onSession } from '../api/session';
import { navigate, parseRoute } from '../router';
import { DEMO_ALARM } from '../fixtures/alarm-demo';
import { SkinController } from '../design/skin';
import { bubbleChrome } from '../styles/bubble-chrome';
import { dayText, dayTimeText, timeText } from '../api/day-format';
import { incidentsModuleOn } from '../shell/nav'; // CR-LIVEEVENT100 (T1 manual): "פתח אירוע חי" only while the module is on
import { mayOpenHere, openIncident } from '../api/incidents';
import { dwt } from '../i18n/door-windows';
import { it as incText } from '../i18n/incidents';
import { tr } from '../i18n/msg/media';
import '../components/sw-toggle';
import { switchPress } from '../components/sw-toggle';
import { live } from 'lit/directives/live.js';
import { ToastController } from '../components/toast-controller';
import { DISARM_ANSWER_MS, SendOnce } from '../home/home-once';

type Filter = 'all' | 'open' | 'bypassed' | 'faults';
/** SEC polish: the zones as cards (the default) or as one dense list per area; kept per browser. */
type ZoneView = 'cards' | 'list';
const ZONE_VIEW_KEY = 'sw.alarm.zones.view';
function storedZoneView(): ZoneView {
  try {
    return localStorage.getItem(ZONE_VIEW_KEY) === 'list' ? 'list' : 'cards';
  } catch {
    return 'cards';
  }
}

/** What the keypad / confirmation is about to send. */
interface Pending {
  kind: 'panel' | 'bypass';
  action: AlarmAction | 'bypass_on' | 'bypass_off';
  panel: AlarmPanel;
  zone?: AlarmZone;
  prompt: CodePrompt;
  needsConfirm: boolean;
}

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: tr('הכל') },
  { id: 'open', label: tr('פתוחים בלבד') },
  { id: 'bypassed', label: tr('עקופים') },
  { id: 'faults', label: tr('תקלות') },
];

function when(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const s = Math.round((Date.now() - d.getTime()) / 1000);
  if (s < 60) return tr('עכשיו');
  if (s < 3600) return tr('לפני {n} דק׳', { n: Math.round(s / 60) });
  if (s < 86400) return tr('לפני {n} שע׳', { n: Math.round(s / 3600) });
  return dayTimeText(d);
}

/** A time to put after "since": the hour, and the day too when it is not today - never "now" or "3 min ago". */
const sinceTime = (iso: string): string => (dayText(iso) === dayText(new Date()) ? timeText(iso) : dayTimeText(iso));

/**
 * הגדרות › אבטחה › אזעקה (CR-010, moved from אבטחה › אזעקה 2026-09-30): the intrusion alarm - per panel a state card with the arm modes it supports and disarm, a
 * "ready to arm" summary, and its zones grouped by area with live state and the bypass switch of each. Codes are typed
 * into a masked keypad dialog (numeric keypad, no autocomplete) that is cleared when it closes and after sending; the
 * code never leaves this component except in the body of the one request that needs it.
 */
@customElement('security-alarm')
export class SecurityAlarm extends LitElement {
  /** 0.1.157: the bubble skin's chrome keys on the host's data-skin (styles/bubble-chrome.ts). */
  readonly bubbleSkin = new SkinController(this);
  /** SCROLL-AUDIT-2480 (owner rule: a control screen never scrolls; long lists page): from 1024 px the sensors region takes the room the
   * page leaves and (from 1024x560, `data-pages-on`) never scrolls. When the sensors fit, the areas stay side by side; when they do not,
   * the sensors are drawn in one grid of the columns x rows that fit the region (cards) or the rows that fit its height (list), each
   * sensor naming its area, and the rest are on the next pages (`sw-pager` at the end of the toolbar; components/grid-fit.ts). The long
   * lists set to scroll (הגדרות › כללי › עיצוב הממשק): every sensor is drawn by area and the region scrolls inside itself, as before. */
  private fit = new GridFit(this, () => this.renderRoot.querySelector<HTMLElement>('.areas'));
  @property() panelId = '';
  @state() private data: AlarmPanels | null = null;
  @state() private error = '';
  /** FIX-UTIL3-2571 (CU3-08): failed reads in a row since the last good one, and when that was */
  @state() private misses = 0;
  @state() private lastOkAt: string | null = null;
  @state() private loading = true;
  @state() private filter: Filter = 'all';
  @state() private zoneView: ZoneView = storedZoneView();
  /** The panel state the hero last showed: a change plays the state-in motion once (reduced motion: none). */
  @state() private stateFlash = false;
  private lastHeroState: string | null | undefined;
  private flashTimer = 0;
  @state() private pending: Pending | null = null;
  @state() private code = '';
  @state() private codeError = '';
  @state() private busy = false;
  /** EMERGENCY-NEVER-WAITS-2850: disarming has a lock of its own - no other command holds it up, and an answer that does not come ends it after 5 seconds. */
  private readonly off = new SendOnce(() => this.requestUpdate());
  private sends = 0;
  private readonly taps = new TapOnce();
  @state() private sent: { label: string; record: HaActionRecord | null; entity: string } | null = null;
  /** CR-CMP2-TOAST-2440 (07:F12): the flash message and its one timer (stopped when the element leaves the page). */
  private readonly toaster = new ToastController(this, { ms: 4000 });
  private get toast(): string {
    return this.toaster.text;
  }
  @state() private pinOpen = false;
  @state() private pinForm = { current: '', next: '', again: '', panel: '' };
  @state() private pinError = '';
  private stopHa?: () => void;
  private stopSession?: () => void;
  private refetchTimer = 0;
  /** CR-POLL-SCREENS-B-2440 (D2): the 15 s fallback read goes through the shared poll (visible only, never two at once). */
  private poller = new PollController(this);
  /** 06:ALARM-1: the poll, the push refetch and the reads after a command overlap - only the newest read's answer is drawn. */
  private reads = new Latest();
  /** 06:ALARM-1: the follow-up of the last command (api/ha awaitAction), stopped when another command is sent or the screen leaves. */
  private actionSignal: { stopped: boolean } | null = null;
  private watched = new Set<string>();

  static styles = [liftedReset, css`
    :host {
      display: block;
      --al-ok: var(--sw-success);
      --al-open: var(--sw-warning);
      --al-fault: var(--sw-danger);
      --al-bypass: var(--sw-purple);
      --al-motion: var(--sw-accent);
      --al-armed: var(--sw-accent);
    }
    /* ---- the panel switcher (two or more partitions) ---- */
    .switcher {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .switcher button {
      font: inherit;
      font-size: var(--sw-fs-sm);
      border: 1px solid var(--sw-border);
      background: var(--sw-surface);
      color: var(--sw-text-2);
      border-radius: var(--sw-r-pill);
      padding: 6px 14px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-block-size: var(--sw-ctl-h-lg);
      touch-action: manipulation;
      -webkit-tap-highlight-color: transparent;
      transition: background var(--sw-t-fast) var(--sw-ease), border-color var(--sw-t-fast) var(--sw-ease), color var(--sw-t-fast) var(--sw-ease),
        transform var(--sw-t-press) var(--sw-ease);
    }
    /* ROUND4-LEFTOVERS-2390 (WP9): the panel switcher's hover only under a fine hovering pointer (it stuck after a tap on a
       touch screen), and a press on pointer-down like the filter chips */
    @media (hover: hover) and (pointer: fine) {
      .switcher button:hover {
        background: var(--sw-surface-2);
        color: var(--sw-text);
      }
    }
    .switcher button:active {
      transform: scale(var(--sw-press-scale));
    }
    .switcher button[aria-pressed='true'] {
      background: var(--sw-accent-soft);
      border-color: var(--sw-accent);
      color: var(--sw-accent-text);
      font-weight: var(--sw-fw-semibold);
    }
    .dot {
      inline-size: 8px;
      block-size: 8px;
      border-radius: 50%;
      background: var(--sw-offline);
      flex: none;
    }
    .dot.disarmed {
      background: var(--al-ok);
    }
    .dot.armed {
      background: var(--al-armed);
    }
    .dot.partial {
      background: var(--al-bypass);
    }
    .dot.pending {
      background: var(--al-open);
    }
    .dot.triggered {
      background: var(--al-fault);
    }
    /* ---- the state card: one tone (bar, shield ring, a faint wash) says what is armed; the label is the biggest text on the screen ---- */
    .hero {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 16px 20px;
      align-items: center;
      padding: 22px 24px;
      border-radius: var(--sw-r-lg);
      /* R5-SECURITY: the hero step - the tone is a field (12%), not a wash (4%); its edge and its shadow carry the same tone */
      background: var(--sw-glass-sheen), color-mix(in srgb, var(--tone, var(--sw-offline)) 12%, var(--sw-surface));
      -webkit-backdrop-filter: var(--sw-glass-blur);
      backdrop-filter: var(--sw-glass-blur);
      border: 1px solid color-mix(in srgb, var(--tone, var(--sw-offline)) 38%, var(--sw-border));
      box-shadow: var(--sw-shadow-2), inset 0 1px 0 var(--sw-highlight);
      position: relative;
      overflow: hidden;
      transition: background var(--sw-t-state) var(--sw-ease), box-shadow var(--sw-t-state) var(--sw-ease);
    }
    .hero::before {
      content: '';
      position: absolute;
      inset-block: 0;
      inset-inline-start: 0;
      inline-size: 6px;
      background: var(--tone, var(--sw-offline));
      transition: background var(--sw-t-state) var(--sw-ease);
    }
    .hero[data-tone='disarmed'] {
      --tone: var(--al-ok);
    }
    .hero[data-tone='armed'] {
      --tone: var(--al-armed);
    }
    .hero[data-tone='partial'] {
      --tone: var(--al-bypass);
    }
    .hero[data-tone='pending'] {
      --tone: var(--al-open);
    }
    .hero[data-tone='triggered'] {
      --tone: var(--al-fault);
      background: color-mix(in srgb, var(--al-fault) 16%, var(--sw-surface));
      border-color: color-mix(in srgb, var(--al-fault) 60%, var(--sw-border));
    }
    .hero[data-tone='offline'] {
      --tone: var(--sw-offline);
    }
    /* R5-SECURITY (animation-performance): the triggered pulse is a ring on the shield, on transform + opacity (composited), not a
       box-shadow of the whole card (paint every frame) */
    .hero[data-tone='triggered'] .shield::after {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: inherit;
      border: 2px solid var(--al-fault);
      animation: pulse 1.4s var(--sw-ease) infinite;
      pointer-events: none;
    }
    @keyframes pulse {
      from {
        transform: scale(1);
        opacity: 0.9;
      }
      to {
        transform: scale(1.45);
        opacity: 0;
      }
    }
    /* the arrival of a new state: the shield and the label settle in (once, never looping) */
    @keyframes state-in {
      from {
        opacity: 0.4;
        transform: translateY(4px) scale(0.96);
      }
    }
    .hero.changed .shield,
    .hero.changed .state-label {
      animation: state-in var(--sw-t-med) var(--sw-ease) both;
    }
    /* FIX-UTIL3-2571 (CU3-08): the last read is not current - said on the hero; arming and bypassing are off, disarming is not */
    .stale-note {
      grid-column: 1 / -1;
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      padding: var(--sw-s-2) var(--sw-s-3);
      border-radius: var(--sw-r-md);
      background: var(--sw-warning-soft);
      font-size: var(--sw-fs-sm);
    }
    .stale-tag {
      margin-inline-start: var(--sw-s-2);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-warning-text);
    }
    @media (prefers-reduced-motion: reduce) {
      .hero[data-tone='triggered'] .shield::after,
      .hero.changed .shield,
      .hero.changed .state-label {
        animation: none;
      }
    }
    .state-row {
      display: flex;
      align-items: center;
      gap: 14px;
      min-inline-size: 0;
    }
    .shield {
      inline-size: 68px;
      block-size: 68px;
      border-radius: var(--sw-r-lg);
      display: grid;
      place-items: center;
      position: relative;
      background: color-mix(in srgb, var(--tone, var(--sw-offline)) 18%, var(--sw-surface));
      color: var(--tone, var(--sw-offline));
      box-shadow: var(--sw-shadow-1), inset 0 1px 0 var(--sw-highlight), inset 0 0 0 1px color-mix(in srgb, var(--tone, var(--sw-offline)) 40%, transparent);
      flex: none;
      transition: background var(--sw-t-state) var(--sw-ease), color var(--sw-t-state) var(--sw-ease);
    }
    .hero[data-tone='triggered'] .shield {
      background: var(--al-fault);
      color: var(--sw-text-inverse);
    }
    .state-label {
      /* R5-SECURITY: the display word of the screen - 34/800, tracking -0.03em (impeccable craft-floor: obvious scale steps) */
      font-size: clamp(26px, 5.5vw, 34px);
      font-weight: 800;
      color: var(--sw-heading, var(--sw-text));
      line-height: 1.1;
      letter-spacing: -0.03em;
    }
    .meta {
      font-weight: var(--sw-fw-medium);
    }
    .hero[data-tone='triggered'] .state-label {
      color: var(--sw-danger-text);
    }
    .meta {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-sm);
      margin-block-start: 4px;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      justify-content: flex-end;
    }
    .actions sw-button {
      min-inline-size: 110px;
    }
    .ready {
      grid-column: 1 / -1;
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 12px 14px;
      border-radius: var(--sw-r-md);
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-medium);
      background: var(--sw-success-soft);
      color: var(--sw-success-text);
    }
    .ready.no {
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
    }
    .ready sw-icon {
      flex: none;
      margin-block-start: 1px;
    }
    .ready ul {
      margin: 4px 0 0;
      padding-inline-start: 18px;
    }
    .sent {
      grid-column: 1 / -1;
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .sent::before {
      content: '';
      inline-size: 8px;
      block-size: 8px;
      border-radius: 50%;
      background: var(--sw-stale);
      flex: none;
    }
    .sent[data-alarm-sent='confirmed']::before {
      background: var(--sw-success);
    }
    .sent[data-alarm-sent='failed']::before,
    .sent[data-alarm-sent='denied']::before,
    .sent[data-alarm-sent='unknown']::before {
      background: var(--sw-danger);
    }
    /* ---- the zones: filter chips, a card / list switch, the count ---- */
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      justify-content: space-between;
    }
    .toolbar .end {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .chips {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    /* R5-SECURITY: the filter chips are raised keys (a tone step + shadow 1), not outlined pills; they sink on pointer-down */
    .chips button {
      font: inherit;
      font-size: var(--sw-fs-base);
      font-weight: var(--sw-fw-semibold);
      border: 1px solid transparent;
      background: var(--sw-surface);
      border-radius: var(--sw-r-pill);
      padding: 4px 14px;
      cursor: pointer;
      color: var(--sw-text);
      min-block-size: 36px;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      box-shadow: var(--sw-shadow-1), inset 0 1px 0 var(--sw-highlight);
      touch-action: manipulation;
      -webkit-tap-highlight-color: transparent;
      user-select: none;
      -webkit-user-select: none;
      transition: background var(--sw-t-fast) var(--sw-ease), color var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-press) var(--sw-ease), box-shadow var(--sw-t-fast) var(--sw-ease);
    }
    @media (hover: hover) and (pointer: fine) {
      .chips button:hover {
        background: var(--sw-surface-2);
        box-shadow: var(--sw-shadow-2), inset 0 1px 0 var(--sw-highlight);
      }
    }
    .chips button:active,
    .vt button:active {
      transform: scale(var(--sw-press-scale));
    }
    .chips button[aria-pressed='true'] {
      background: var(--sw-accent);
      color: var(--sw-text-inverse);
      font-weight: var(--sw-fw-bold);
    }
    .chips button[aria-pressed='true'] .n {
      background: color-mix(in srgb, currentColor 22%, transparent);
      color: inherit;
    }
    .chips button .n {
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-bold);
      min-inline-size: 20px;
      block-size: 20px;
      padding-inline: 6px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
      display: inline-grid;
      place-items: center;
      font-variant-numeric: tabular-nums;
    }
    .chips button[data-filter='open'] .n:not(:empty) {
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
    }
    .chips button[data-filter='faults'] .n:not(:empty) {
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
    }
    .chips button[data-filter='bypassed'] .n:not(:empty) {
      background: color-mix(in srgb, var(--al-bypass) 14%, var(--sw-surface));
      color: var(--al-bypass);
    }
    .vt {
      display: inline-flex;
      gap: 2px;
      background: var(--sw-surface-3);
      border-radius: var(--sw-r-sm);
      padding: 2px;
    }
    .vt button {
      border: 0;
      background: transparent;
      color: var(--sw-text-2);
      inline-size: 32px;
      block-size: 30px;
      border-radius: var(--sw-r-xs);
      display: grid;
      place-items: center;
      cursor: pointer;
      padding: 0;
      touch-action: manipulation;
      -webkit-tap-highlight-color: transparent;
      transition: background var(--sw-t-fast) var(--sw-ease), color var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-press) var(--sw-ease);
    }
    .vt button[aria-pressed='true'] {
      background: var(--sw-seg-key, var(--sw-surface));
      color: var(--sw-seg-key-ink, var(--sw-accent-text));
      box-shadow: var(--sw-seg-thumb-shadow, var(--sw-shadow-1));
    }
    .counts {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-3);
      font-variant-numeric: tabular-nums;
    }
    /* R5-SECURITY: the area is a heading (16/800 in the heading ink), its count a filled pill */
    h3 {
      margin: 8px 0 8px;
      font-size: var(--sw-fs-xl);
      color: var(--sw-heading, var(--sw-text));
      font-weight: 800;
      letter-spacing: -0.02em;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    h3 .n {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      font-weight: var(--sw-fw-bold);
      min-inline-size: 20px;
      block-size: 20px;
      padding-inline: 6px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface-3);
      display: inline-grid;
      place-items: center;
      font-variant-numeric: tabular-nums;
    }
    /* the areas pack side by side on a wide screen (an area with one sensor no longer owns a whole row); each keeps its own cards grid */
    .areas {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
      gap: 4px 16px;
      align-items: start;
    }
    .areas.list {
      grid-template-columns: minmax(0, 1fr);
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
      gap: 10px;
    }
    /* a zone card: icon, name, state; the tone shows as the icon square, the state word and a faint wash - never a colour alone */
    .zone {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      gap: 4px 10px;
      align-items: center;
      padding: 12px 14px;
      border-radius: var(--sw-r-lg);
      background: var(--sw-glass-sheen), var(--sw-surface);
      -webkit-backdrop-filter: var(--sw-glass-blur);
      backdrop-filter: var(--sw-glass-blur);
      border: 1px solid transparent;
      box-shadow: var(--sw-shadow-1), inset 0 1px 0 var(--sw-highlight);
      position: relative;
      transition: background var(--sw-t-state) var(--sw-ease), border-color var(--sw-t-state) var(--sw-ease), box-shadow var(--sw-t-fast) var(--sw-ease);
    }
    /* R5-SECURITY: a sensor that needs a look is a FILLED field (the whole card in the tone's soft colour), not a 6% wash + a 1px edge */
    .zone[data-tone='open'] {
      border-color: color-mix(in srgb, var(--al-open) 45%, transparent);
      background: var(--sw-glass-sheen), var(--sw-warning-soft);
    }
    .zone[data-tone='fault'] {
      border-color: color-mix(in srgb, var(--al-fault) 45%, transparent);
      background: var(--sw-glass-sheen), var(--sw-danger-soft);
    }
    .zone[data-tone='bypassed'] {
      background: var(--sw-glass-sheen), color-mix(in srgb, var(--al-bypass) 14%, var(--sw-surface));
    }
    .zone[data-tone='motion'] {
      background: var(--sw-glass-sheen), var(--sw-accent-soft);
    }
    .zicon {
      inline-size: 40px;
      block-size: 40px;
      border-radius: var(--sw-r-md);
      display: grid;
      place-items: center;
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
      transition: background var(--sw-t-state) var(--sw-ease), color var(--sw-t-state) var(--sw-ease);
    }
    .zone[data-tone='ok'] .zicon {
      background: var(--sw-success-soft);
      color: var(--sw-success-text);
    }
    .zone[data-tone='open'] .zicon {
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
    }
    .zone[data-tone='fault'] .zicon {
      background: var(--sw-danger-soft);
      color: var(--al-fault);
    }
    .zone[data-tone='bypassed'] .zicon {
      background: color-mix(in srgb, var(--al-bypass) 14%, var(--sw-surface));
      color: var(--al-bypass);
    }
    .zone[data-tone='motion'] .zicon {
      background: var(--sw-accent-soft);
      color: var(--al-motion);
    }
    .zname {
      font-weight: var(--sw-fw-bold);
      font-size: var(--sw-fs-lg);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      color: var(--sw-heading, var(--sw-text));
    }
    .zsub {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      display: flex;
      flex-wrap: wrap;
      gap: 4px 8px;
      grid-column: 2 / 3;
      align-items: center;
    }
    .zstate {
      /* R5-SECURITY: the state word reads first - 15/800 */
      font-size: var(--sw-fs-lg);
      font-weight: 800;
      transition: color var(--sw-t-state) var(--sw-ease);
    }
    .zone[data-tone='open'] .zstate,
    .zrow[data-tone='open'] .zstate {
      color: var(--sw-warning-text);
    }
    .zone[data-tone='fault'] .zstate,
    .zrow[data-tone='fault'] .zstate {
      color: var(--sw-danger-text);
    }
    .zone[data-tone='bypassed'] .zstate,
    .zrow[data-tone='bypassed'] .zstate {
      color: var(--al-bypass);
    }
    .zone[data-tone='ok'] .zstate,
    .zrow[data-tone='ok'] .zstate {
      color: var(--sw-success-text);
    }
    .zone[data-tone='motion'] .zstate,
    .zrow[data-tone='motion'] .zstate {
      color: var(--sw-accent-text);
    }
    .flag {
      color: var(--sw-danger-text);
      font-weight: var(--sw-fw-medium);
    }
    .bypass {
      grid-row: 1 / span 2;
      grid-column: 3;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;
      font-size: var(--sw-fs-2xs);
      color: var(--sw-text-3);
    }
    /* the list view: one dense row per zone, the same icon / name / state / bypass switch, hairlines between the rows */
    .zlist {
      display: flex;
      flex-direction: column;
      border: 1px solid transparent;
      border-radius: var(--sw-r-lg);
      background: var(--sw-glass-sheen), var(--sw-surface);
      -webkit-backdrop-filter: var(--sw-glass-blur);
      backdrop-filter: var(--sw-glass-blur);
      box-shadow: var(--sw-shadow-1), inset 0 1px 0 var(--sw-highlight);
      overflow: hidden;
    }
    .zrow {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto auto;
      gap: 0 10px;
      align-items: center;
      padding: 7px 12px;
      min-block-size: 46px;
      border-block-end: 1px solid var(--sw-border);
      position: relative;
      transition: background var(--sw-t-fast) var(--sw-ease);
    }
    .zrow:last-child {
      border-block-end: 0;
    }
    @media (hover: hover) and (pointer: fine) {
      .zrow:hover {
        background: var(--sw-hover-wash);
      }
    }
    /* R5-SECURITY: the list row carries the same filled field as the card */
    .zrow[data-tone='open'] {
      background: var(--sw-warning-soft);
    }
    .zrow[data-tone='fault'] {
      background: var(--sw-danger-soft);
    }
    .zrow[data-tone='bypassed'] {
      background: color-mix(in srgb, var(--al-bypass) 14%, var(--sw-surface));
    }
    .zrow .zicon {
      inline-size: 32px;
      block-size: 32px;
      border-radius: var(--sw-r-sm);
    }
    .zrow .zname {
      font-size: var(--sw-fs-md);
    }
    .zrow .zsub {
      grid-column: 2;
    }
    .zrow .zstate {
      font-size: var(--sw-fs-sm);
      min-inline-size: 48px;
      text-align: end;
    }
    .zrow .bypass {
      grid-row: auto;
      grid-column: 4;
      flex-direction: row;
      gap: 6px;
    }
    .zrow::before {
      content: '';
      position: absolute;
      inset-block: 0;
      inset-inline-start: 0;
      inline-size: 3px;
      background: transparent;
    }
    .zrow[data-tone='open']::before {
      background: var(--al-open);
    }
    .zrow[data-tone='fault']::before {
      background: var(--al-fault);
    }
    .zrow[data-tone='bypassed']::before {
      background: var(--al-bypass);
    }
    /* CR-CMP2-TOAST-2440 (06:CMP-2 step 2): the bypass switch is the shared sw-toggle; "bypassed" keeps the zone's bypass colour */
    .bypass sw-toggle {
      --sw-toggle-on: var(--al-bypass);
    }
    .keys button:focus-visible,
    .switcher button:focus-visible,
    .chips button:focus-visible,
    .vt button:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    /* VISDIFF-246: the filter chips and the cards / list switch are 44 px touch targets on a phone and a tablet (the chips were
       32 px and the switch 30 x 28 px in every layout) */
    @media (max-width: 1100px) {
      .chips button {
        min-block-size: 44px;
      }
      .vt button {
        inline-size: 44px;
        block-size: 44px;
      }
      .switcher button {
        min-block-size: 44px;
      }
    }
    @media (pointer: coarse) {
      details.unpaired summary {
        min-block-size: 44px;
      }
    }
    details.unpaired {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
      border: 1px dashed var(--sw-border-strong);
      border-radius: var(--sw-r-md);
      padding: 8px 12px;
    }
    details.unpaired summary {
      cursor: pointer;
      min-block-size: 28px;
      display: flex;
      align-items: center;
    }
    details.unpaired li {
      margin-block: 2px;
    }
    /* ---- the keypad: its own material (big digits, a masked field, large keys), both schemes ---- */
    .keypad {
      display: flex;
      flex-direction: column;
      gap: 12px;
      align-items: stretch;
    }
    .keypad input {
      font: inherit;
      font-size: var(--sw-fs-3xl);
      letter-spacing: 0.4em;
      text-align: center;
      padding: 10px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-md);
      direction: ltr;
      background: var(--sw-surface-2);
      color: var(--sw-text);
      min-block-size: 52px;
    }
    .keypad input:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 1px;
    }
    .keys {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
      direction: ltr;
    }
    .keys button {
      font: inherit;
      font-size: var(--sw-fs-3xl);
      font-weight: var(--sw-fw-semibold);
      min-block-size: 56px;
      border-radius: var(--sw-r-lg);
      border: 1px solid var(--sw-border);
      background: var(--sw-surface);
      color: var(--sw-text);
      cursor: pointer;
      box-shadow: var(--sw-shadow-1);
      touch-action: manipulation;
      -webkit-tap-highlight-color: transparent;
      transition: background var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-press) var(--sw-ease);
    }
    /* ROUND4-LEFTOVERS-2390 (WP9): a keypad is pressed with a finger - its hover only under a fine pointer (a tapped digit kept
       the hover wash), the press scale from the motion tokens (zeroed with reduced motion) */
    @media (hover: hover) and (pointer: fine) {
      .keys button:hover {
        background: var(--sw-surface-2);
      }
    }
    .keys button:active {
      background: var(--sw-accent-soft);
      transform: scale(var(--sw-press-scale));
    }
    .keys button[data-key='clear'],
    .keys button[data-key='back'] {
      font-size: var(--sw-fs-xl);
      color: var(--sw-text-2);
      background: var(--sw-surface-2);
    }
    .err {
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-sm);
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .hint {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-sm);
    }
    .pinform {
      display: grid;
      gap: 8px;
    }
    .pinform label {
      display: grid;
      gap: 4px;
    }
    .pinform input {
      font: inherit;
      padding: 8px 10px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      direction: ltr;
      text-align: center;
      letter-spacing: 0.3em;
      background: var(--sw-surface-2);
      color: var(--sw-text);
      min-block-size: var(--sw-ctl-h-lg);
    }
    .pinform input:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 1px;
    }
    .toast {
      position: fixed;
      inset-block-end: calc(var(--sw-bottomnav-h) + 16px + env(safe-area-inset-bottom, 0px));
      inset-inline-start: 50%;
      transform: translateX(50%);
      background: var(--sw-toast-bg);
      color: var(--sw-toast-text);
      padding: 10px 16px;
      border-radius: var(--sw-r-md);
      font-size: var(--sw-fs-sm);
      z-index: var(--sw-z-toast);
      max-inline-size: calc(100vw - 32px);
      box-shadow: var(--sw-shadow-3);
    }
    @media (max-width: 767px) {
      .hero {
        grid-template-columns: minmax(0, 1fr);
        padding: 16px;
      }
      .actions {
        justify-content: stretch;
      }
      .actions sw-button {
        flex: 1 1 40%;
        min-inline-size: 0;
      }
      .grid {
        grid-template-columns: minmax(0, 1fr);
      }
      .toolbar .end {
        inline-size: 100%;
        justify-content: space-between;
      }
      .zrow .zstate {
        min-inline-size: 0;
      }
    }
    /* NOSCROLL-1366-2437 (owner rule: a control screen never scrolls): from 1024 px the page takes the screen's height, the state
       panel is a little denser, and the sensors (the one list that grows with the installation) take the room left and scroll inside
       their own region; the state, the arm keys and the filters never leave the screen */
    @media (min-width: 1024px) {
      sw-page {
        block-size: 100%;
      }
      .hero {
        padding: 14px 20px;
        gap: 10px 20px;
      }
      .ready {
        padding: 8px 12px;
        font-size: var(--sw-fs-sm);
      }
      .ready ul {
        margin-block-start: 2px;
      }
      .areas {
        flex: 1 1 0;
        min-block-size: 0;
        overflow-y: auto;
        overscroll-behavior: contain;
        /* room for the cards' shadow and focus ring inside the region */
        padding: 2px 4px 6px;
        margin-inline: -4px;
      }
      /* SCROLL-AUDIT-2480: the measured pages are in force (long lists paged) - the region clips and shows the sensors that fit */
      :host([data-pages-on]) .areas {
        overflow: hidden;
      }
      /* SCROLL-AUDIT-2480: the one-grid pages (components/grid-fit.ts, the sensors did not fit by area) - the cards in the columns the
         region's width takes, the rows that fit its height, stretched (--fit-row-h) so a page fills the region to its bottom edge */
      .areas.flat {
        /* a card at least 19 em wide (about 266 px at the screen's text size): a usual sensor name is not cut, and the state line
           (state, area, time, a flag) stays one line */
        grid-template-columns: repeat(auto-fill, minmax(19em, 1fr));
        grid-auto-rows: var(--fit-row-h, auto);
        gap: var(--sw-s-3);
        align-items: stretch;
        align-content: start;
      }
      .areas.flat.list {
        display: block;
      }
      /* one line of state: every item keeps one height (the rows are counted from it). The state word and the flags (tamper, low
         battery, caused the alarm) come first; the area and the time follow and, when the card is too narrow for them, wrap to a
         second line that is clipped - they leave whole, never as a cut word */
      .areas.flat .zsub {
        line-height: 1.5;
        max-block-size: calc(var(--sw-fs-lg) * 1.5);
        overflow: hidden;
      }
      .areas.flat .zsub > * {
        white-space: nowrap;
        order: 2;
      }
      .areas.flat .zsub > .zstate {
        order: 0;
      }
      .areas.flat .zsub > .flag {
        order: 1;
      }
      .areas.flat .zrow {
        box-sizing: border-box;
        block-size: var(--fit-row-h, auto);
      }
    }
    .zarea {
      color: var(--sw-text-2);
      font-weight: var(--sw-fw-medium);
    }
    /* the bubble skin: the list and its rows are flat layers, the view switch a pill track */
    :host([data-skin='bubble']) .zlist {
      border-color: transparent;
      background: var(--sw-surface);
      box-shadow: none;
    }
    :host([data-skin='bubble']) .vt {
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface-2);
    }
    :host([data-skin='bubble']) .vt button {
      border-radius: var(--sw-r-pill);
      min-inline-size: var(--sw-touch-desktop);
      min-block-size: var(--sw-touch-desktop);
    }
  `, bubbleChrome];

  connectedCallback() {
    super.connectedCallback();
    this.stopSession = onSession((s) => {
      if (s.mode === 'loading') return;
      void this.load();
      if (s.mode === 'api' && !this.stopHa) {
        this.stopHa = subscribeHa((m) => {
          if (m.type === 'entity_state_changed' && this.watched.has(m.entity.entity_id)) this.scheduleRefetch();
          if (m.type === 'structure_changed') this.scheduleRefetch();
        });
        // a fallback for anything the push does not carry (a floor-scoped reader's unplaced zones, a dropped socket)
        this.poller.every('panels', 15_000, () => this.load(true));
      }
    });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.stopHa?.();
    this.stopHa = undefined; // 06:ALARM-1: a screen put back on the page subscribes (and polls) again
    this.stopSession?.();
    this.poller.cancel('panels');
    this.reads.cancel(); // an answer still in flight is not drawn on a screen that left
    if (this.actionSignal) this.actionSignal.stopped = true;
    this.actionSignal = null;
    window.clearTimeout(this.refetchTimer);
    window.clearTimeout(this.flashTimer);
    this.clearCode();
  }

  protected willUpdate(changed: PropertyValues<this>) {
    if (changed.has('panelId') && !this.panelId) {
      const p = parseRoute().params.get('panel');
      if (p) this.panelId = p;
    }
    // the hero's state changed (a command landed, a push arrived): play the state-in motion once (presentation only)
    const st = this.panel ? `${this.panel.entity_id}:${this.panel.state ?? ''}:${this.panel.available}` : undefined;
    if (st !== this.lastHeroState) {
      const first = this.lastHeroState === undefined;
      this.lastHeroState = st;
      if (!first && st !== undefined) {
        this.stateFlash = true;
        window.clearTimeout(this.flashTimer);
        this.flashTimer = window.setTimeout(() => (this.stateFlash = false), 700);
      }
    }
  }

  private setZoneView(v: ZoneView) {
    this.zoneView = v;
    try {
      localStorage.setItem(ZONE_VIEW_KEY, v);
    } catch {
      /* private mode: the choice lasts until the page closes */
    }
  }

  private scheduleRefetch() {
    window.clearTimeout(this.refetchTimer);
    this.refetchTimer = window.setTimeout(() => void this.load(true), 250);
  }

  private async load(quiet = false) {
    const current = this.reads.begin(); // 06:ALARM-1: an older answer that arrives after a newer read began is dropped
    if (!quiet) this.loading = !this.data;
    try {
      const data = isApi() ? await alarmPanels() : DEMO_ALARM;
      if (!current()) return;
      this.data = data;
      if (isApi()) noteAlarmPanels(this.data.panels.length); // the navigation's "is there a panel" answer, refreshed for free
      this.error = '';
      this.misses = 0;
      this.lastOkAt = new Date().toISOString();
      this.watched = new Set(this.data.panels.flatMap((p) => [p.entity_id, ...p.zones.flatMap((z) => [z.entity_id, ...(z.aux ?? []), ...(z.bypass ? [z.bypass.entity_id] : [])]), ...p.unpaired_controls.map((c) => c.entity_id)]));
    } catch (err) {
      if (!current()) return;
      if (!quiet || !this.data) this.error = describeError(err);
      if (this.data) this.misses += 1; // CU3-08: the last read stays on screen, marked "not current" after ALARM_STALE_MISSES
    } finally {
      if (current()) this.loading = false; // the newest read ends the loading state (a dropped one leaves it to the newer)
    }
  }

  /** CU3-08: why the shown state is not current (the platform link down / the server not answering), null while it is. */
  private get stale(): 'link' | 'server' | null {
    return this.data ? alarmStale(this.misses, this.data.sync) : null;
  }

  private get panel(): AlarmPanel | null {
    const ps = this.data?.panels ?? [];
    return ps.find((p) => p.entity_id === this.panelId) ?? ps[0] ?? null;
  }

  private choosePanel(id: string) {
    this.panelId = id;
    navigate('/system/security/alarm', { panel: id });
  }

  /** CR-LIVEEVENT100: open a live incident for this panel (the first open zone placed on a plan gives the location; the merge window
   * attaches it to an open incident of the same floor). Nothing is armed, disarmed or bypassed: it only opens the incident page. */
  private async openLiveIncident(panelId: string) {
    this.busy = true;
    try {
      const r = await openIncident({ alarm_panel: panelId });
      navigate(`/investigate/incidents/${encodeURIComponent(r.incident.id)}`);
    } catch (err) {
      this.flash(describeError(err));
    } finally {
      this.busy = false;
    }
  }

  private flash(text: string) {
    this.toaster.show(text);
  }

  // ---- actions

  /** BUTTON-DISABLED-2830: when the arm / disarm button of this mode is off - the button is drawn by it and the press itself asks again. */
  private modeOff(p: AlarmPanel, action: AlarmAction): boolean {
    if (this.held(action) || !p.available) return true;
    // a panel that is being armed still reads "disarmed" until it reports: disarming is offered from the press.
    // DISARM-NOT-CURRENT-FIX: also while the state shown is not current - the panel may be armed, or ringing, whatever the last read says
    if (action === 'disarm') return p.state === 'disarmed' && !this.busy && !this.stale;
    return !!this.stale || p.state === action.replace('arm_', 'armed_');
  }

  /** A command that has to wait for another one: disarming only for a disarming of the same panel that is on its way. `id`: that panel, else the one on the screen. */
  private held(action: Pending['action'], id = this.panel?.entity_id): boolean {
    return this.off.busy(`${id} disarm`) || (this.busy && action !== 'disarm');
  }

  private start(p: Pending) {
    if (p.kind === 'panel' && this.modeOff(p.panel, p.action as AlarmAction)) return;
    if (p.prompt === 'pin_missing') {
      // security review M3: the first PIN comes from an administrator - or from the panel's own code, when one is stored
      if (this.data?.panels.some((x) => x.panel_code_set)) {
        this.pinOpen = true;
        this.pinError = tr('נדרש קוד אישי. הקלידו את קוד הלוח כדי להגדיר אותו, או פנו למנהל המערכת לקבלת קוד אישי.');
      } else this.flash(tr('פנה למנהל המערכת לקבלת קוד אישי.'));
      return;
    }
    if (p.prompt === 'unverifiable') {
      this.flash(CODE_ERROR_LABEL.code_unverifiable + tr(' - פנו למנהל המערכת.'));
      return;
    }
    if (p.prompt === 'none' && !p.needsConfirm) {
      void this.send(p, '');
      return;
    }
    this.clearCode();
    this.pending = p;
  }

  private clearCode() {
    this.code = '';
    this.codeError = '';
    const input = this.renderRoot?.querySelector<HTMLInputElement>('input[data-code]');
    if (input) input.value = '';
  }

  private closeDialog() {
    this.pending = null;
    this.clearCode();
  }

  private async send(p: Pending, code: string) {
    if (this.held(p.action, p.panel.entity_id)) return; // BUTTON-DISABLED-2830: whatever pressed it (a button, or Enter in the keypad)
    if (!isApi()) {
      // the static preview: the dialogs are there for review, nothing is sent
      this.closeDialog();
      this.flash(tr('נתוני הדגמה: לא נשלחה פקודה.'));
      return;
    }
    const disarm = p.action === 'disarm';
    if (p.kind === 'panel' && !disarm && !code && this.taps.again(`${p.panel.entity_id} ${p.action}`)) return;
    const n = ++this.sends;
    // another command's dialog may be open by the time this one is answered: only its own is closed or written to
    const mine = () => this.pending === p;
    const say = (text: string) => this.flash((this.data?.panels.length ?? 0) > 1 ? `${p.panel.name} · ${text}` : text); // another panel may be on the screen by now
    let told = false;
    const unknown = () => {
      told = true;
      if (mine()) this.closeDialog();
      say(tr('לא ידוע אם הפקודה בוצעה · בדקו את מצב הלוח לפני שליחה חוזרת'));
      void this.load(true);
    };
    if (!disarm) this.busy = true;
    this.codeError = '';
    try {
      const ask = () =>
        p.kind === 'panel'
          ? panelAction(p.panel.entity_id, p.action as AlarmAction, { confirmed: disarm, code: code || undefined })
          : zoneBypass(p.zone!.entity_id, p.action === 'bypass_on', { confirmed: true, code: code || undefined });
      const rec = disarm ? await this.off.run(`${p.panel.entity_id} disarm`, ask, { answerMs: DISARM_ANSWER_MS, late: unknown }) : await ask();
      if (mine()) this.closeDialog();
      if (n !== this.sends) return void this.load(true); // a newer command was sent meanwhile: the line is about that one
      const label = p.kind === 'panel' ? ARM_LABEL[p.action as AlarmAction] : p.action === 'bypass_on' ? tr('עקיפת {name}', { name: p.zone!.name }) : tr('החזרת {name} להגנה', { name: p.zone!.name });
      this.sent = { label, record: rec as unknown as HaActionRecord, entity: rec.entity_id };
      if (this.actionSignal) this.actionSignal.stopped = true; // 06:ALARM-1: the previous command's follow-up stops here
      const signal = { stopped: false };
      this.actionSignal = signal;
      void awaitAction(rec.id, (a) => {
        if (this.sent && this.sent.record && this.sent.record.id === a.id) this.sent = { ...this.sent, record: a };
      }, signal)
        .then(() => (signal.stopped ? undefined : this.load(true)))
        // 06:ALARM-1: a failed read of the action (getAction rejected) was an unhandled rejection; the panel's own state - the read
        // below, the push and the 15 s poll - still shows what the command did
        .catch(() => undefined);
      void this.load(true);
    } catch (err) {
      const code = err instanceof ApiError ? err.body.code : '';
      if (err instanceof ApiError && code === 'code_required' && (!this.pending || mine())) {
        // the server asks for a code after all (settings changed meanwhile): open the keypad
        this.pending = { ...p, prompt: ((err.body.details?.prompt as CodePrompt) ?? 'panel') };
        this.codeError = '';
      } else if (err instanceof ApiError && mine() && ['wrong_code', 'code_locked', 'rate_limited', 'code_rejected'].includes(code)) {
        this.clearCode();
        this.codeError = CODE_ERROR_LABEL[code] ?? describeError(err);
      } else {
        if (mine()) this.closeDialog();
        // FIX-FE4-2572 (FE4-07): a lost answer (no answer, a proxy's 5xx page) may hide a command the panel carried out - say so; the
        // panel's own state (the read below, the push, the 15 s poll) shows what happened. Nothing is sent again.
        if (answerLost(err) && n !== this.sends && (!disarm || told)) void this.load(true); // a newer command was sent meanwhile: the line is about that one, but a lost disarming is always told
        else if (answerLost(err)) unknown();
        else say(CODE_ERROR_LABEL[code] ?? describeError(err));
      }
    } finally {
      if (!disarm) this.busy = false;
    }
  }

  private submitCode() {
    const p = this.pending;
    if (!p) return;
    if (p.prompt !== 'none' && !this.code) {
      this.codeError = tr('הקלידו קוד');
      return;
    }
    const code = this.code;
    this.code = '';
    void this.send(p, p.prompt === 'none' ? '' : code);
  }

  private key(k: string) {
    if (k === 'back') this.code = this.code.slice(0, -1);
    else if (k === 'clear') this.code = '';
    else if (this.code.length < 32) this.code += k;
    this.codeError = '';
  }

  private async savePin() {
    const f = this.pinForm;
    if (!/^\d{4,8}$/.test(f.next)) {
      this.pinError = tr('קוד אישי: 4–8 ספרות.');
      return;
    }
    if (f.next !== f.again) {
      this.pinError = tr('הקודים אינם זהים.');
      return;
    }
    if (!isApi()) {
      this.pinOpen = false;
      this.flash(tr('נתוני הדגמה: הקוד לא נשמר.'));
      return;
    }
    this.busy = true;
    try {
      await setMyPin(f.next, f.current || undefined, f.panel || undefined);
      this.pinOpen = false;
      this.pinForm = { current: '', next: '', again: '', panel: '' };
      this.pinError = '';
      this.flash(tr('הקוד האישי נשמר'));
      await this.load(true);
    } catch (err) {
      this.pinError = err instanceof ApiError && err.body.code === 'wrong_code' ? (this.data?.me.pin_set ? tr('הקוד הנוכחי שגוי.') : tr('קוד הלוח שגוי.')) : err instanceof ApiError ? (CODE_ERROR_LABEL[err.body.code] ?? describeError(err)) : describeError(err);
    } finally {
      this.busy = false;
    }
  }

  // ---- rendering

  render() {
    if (this.loading && !this.data) return html`<sw-page heading=${tr('אזעקה')}><sw-state-panel state="loading"></sw-state-panel></sw-page>`;
    if (this.error && !this.data) {
      return html`<sw-page heading=${tr('אזעקה')}><sw-state-panel state="error" heading=${tr('לא ניתן לטעון את האזעקה')} hint=${this.error} actionLabel=${tr('נסו שוב')} @action=${() => void this.load()}></sw-state-panel></sw-page>`;
    }
    const d = this.data!;
    const p = this.panel;
    if (!p) {
      return html`<sw-page heading=${tr('אזעקה')}><sw-state-panel icon="shield" data-alarm-empty state="empty" heading=${tr('לא נמצא לוח אזעקה')}
        hint=${tr('המערכת לא מצאה לוח אזעקה מחובר. מתקין או מנהל המערכת יכול לבדוק בהגדרות ‹ אבטחה ‹ ניהול אזעקה שמערכת האזעקה מחוברת לתשתית המערכת ושההרשאות מאפשרות לראות אותה.')}></sw-state-panel></sw-page>`;
    }
    const sub = `${tr('{zones} חיישנים · {open} פתוחים · {bypassed} עקופים', { zones: d.counts.zones, open: d.counts.open, bypassed: d.counts.bypassed })}${d.counts.faults ? tr(' · {n} תקלות', { n: d.counts.faults }) : ''}${d.channel === 'remote' ? tr(' · מחוץ לרשת המקומית') : ''}`;
    return html`<sw-page heading=${tr('אזעקה')} subheading=${sub}>
      <sw-button slot="actions" size="sm" variant="ghost" icon="lock" data-alarm-pin @click=${() => { this.pinOpen = true; this.pinError = ''; }}>${tr('הקוד האישי שלי')}</sw-button>
      ${mayOpenHere(incidentsModuleOn()) ? html`<sw-button slot="actions" size="sm" icon="warning" data-alarm-incident ?disabled=${this.busy} @click=${() => void this.openLiveIncident(p.entity_id)}>${incText('alarmOpen')}</sw-button>` : nothing}
      ${d.panels.length > 1
        ? html`<div class="switcher" role="group" aria-label=${tr('בחירת לוח')} data-alarm-switcher>${d.panels.map((x) => {
            const st = panelState(x.state, x.available);
            return html`<button type="button" aria-pressed=${x.entity_id === p.entity_id} data-panel=${x.entity_id} @click=${() => this.choosePanel(x.entity_id)}><i class="dot ${st.tone}"></i>${x.name}<span class="hint">· ${st.label}</span></button>`;
          })}</div>`
        : nothing}
      ${this.renderHero(p)}
      ${this.renderZones(p)}
      ${p.unpaired_controls.length
        ? html`<details class="unpaired" data-alarm-unpaired><summary>${tr('ללא שיוך · {length} מתגי עקיפה שלא שויכו לחיישן', { length: p.unpaired_controls.length })}</summary><ul>${p.unpaired_controls.map((c) => html`<li>${c.name}${c.bypassed ? tr(' · עוקף') : ''}</li>`)}</ul><div class="hint">${tr('שיוך ידני: הגדרות ‹ אבטחה ‹ ניהול אזעקה.')}</div></details>`
        : nothing}
    </sw-page>
    ${this.renderKeypad()} ${this.renderPin()} ${this.toast ? html`<div class="toast" role="status" aria-live="polite" ${liftRef() /* DIALOG-TOPLAYER-2381: above an open sw-dialog */}>${this.toast}</div>` : nothing}`;
  }

  /** Why the state is not current, and what still works: a person who may not disarm, or a panel that is not available, has no action left. */
  private staleText(p: AlarmPanel, stale: 'link' | 'server'): string {
    const t = this.lastOkAt ? sinceTime(this.lastOkAt) : '';
    if (p.can.disarm && p.available) return stale === 'link' ? dwt('almLinkDown') : dwt('almServerDown', { since: t && dwt('almSince', { t }) });
    return stale === 'link'
      ? tr('אין קשר למערכת האזעקה. המצב המוצג הוא האחרון שנקרא ואינו עדכני; הפעולות מושבתות עד שהקשר יחזור.')
      : tr('אין קשר לשרת{since}. המצב המוצג אינו עדכני; הפעולות מושבתות עד שהקשר יחזור.', { since: t && tr(' מאז {t}', { t }) });
  }

  private renderHero(p: AlarmPanel) {
    const st = panelState(p.state, p.available);
    const disarmed = p.state === 'disarmed';
    const zonesById = new Map(p.zones.map((z) => [z.entity_id, z]));
    const name = (id: string) => zonesById.get(id)?.name ?? id;
    const sent = this.sent && this.sent.entity === p.entity_id ? this.sent : null;
    const stale = this.stale; // CU3-08: never "armed / disarmed" as fresh while the server or the link is down
    return html`<section class="hero ${this.stateFlash ? 'changed' : ''}" data-tone=${stale ? 'offline' : st.tone} data-alarm-state=${p.state ?? 'unknown'} data-alarm-panel=${p.entity_id} data-alarm-stale=${stale ?? ''}>
      <div class="state-row">
        <span class="shield" aria-hidden="true"><sw-icon name=${st.tone === 'triggered' ? 'warning' : disarmed ? 'unlock' : 'shield'} size=${30}></sw-icon></span>
        <div>
          <div class="state-label" role="status" aria-live="polite">${st.label}${stale ? html`<span class="stale-tag" data-alarm-stale-tag>${tr('לא עדכני')}</span>` : nothing}</div>
          <div class="meta">${p.name}${p.changed_by ? tr(' · שונה על ידי {changed_by}', { changed_by: p.changed_by }) : ''}${p.last_changed ? ` · ${when(p.last_changed)}` : ''}</div>
        </div>
      </div>
      <div class="actions">
        ${p.can.arm
          ? p.arm_modes.filter((m) => m !== 'arm_custom_bypass' || p.can.bypass).map((m) => html`<sw-button variant=${m === 'arm_away' ? 'primary' : 'secondary'} icon="shield" data-arm=${m} ?disabled=${this.modeOff(p, m)}
              @click=${() => this.start({ kind: 'panel', action: m, panel: p, prompt: p.code.arm, needsConfirm: false })}>${ARM_LABEL[m]}</sw-button>`)
          : nothing}
        ${p.can.disarm
          ? html`<sw-button variant="danger" icon="unlock" data-disarm ?disabled=${this.modeOff(p, 'disarm')}
              @click=${() => this.start({ kind: 'panel', action: 'disarm', panel: p, prompt: p.code.disarm, needsConfirm: true })}>${ARM_LABEL.disarm}</sw-button>`
          : nothing}
      </div>
      ${stale
        ? html`<div class="stale-note" role="status" data-alarm-stale-note=${stale}><sw-icon name="warning" size=${16}></sw-icon><span>${this.staleText(p, stale)}</span></div>`
        : nothing}
      ${disarmed
        ? html`<div class="ready ${p.ready.ready ? '' : 'no'}" data-alarm-ready=${p.ready.ready ? 'yes' : 'no'}>
            <sw-icon name=${p.ready.ready ? 'check' : 'warning'} size=${16}></sw-icon>
            <div>${p.ready.ready
              ? tr('מוכנה לדריכה: כל החיישנים סגורים.')
              : html`<b>${tr('לא מוכנה לדריכה')}</b>
                  <ul>${p.ready.open.map((id) => html`<li>${tr('פתוח:')} ${name(id)}</li>`)}${p.ready.faults.map((id) => html`<li>${tr('תקלה:')} ${name(id)}</li>`)}</ul>
                  <span class="hint">${tr('אפשר לסגור, או לעקוף חיישן לפני הדריכה.')}</span>`}</div>
          </div>`
        : nothing}
      ${sent
        ? html`<div class="sent" data-alarm-sent=${sent.record?.status ?? 'pending'}>${sent.label}: ${sent.record?.status === 'confirmed'
            ? tr('הלוח אישר.')
            : sent.record?.status === 'unknown'
              ? tr('הלוח לא אישר את הפקודה בזמן (ייתכן שהקוד שגוי) - המצב המוצג הוא מה שהלוח מדווח.')
              : sent.record?.status === 'failed' || sent.record?.status === 'denied'
                ? tr('הפקודה לא בוצעה{why}.', { why: sent.record.error ? ` (${CODE_ERROR_LABEL[sent.record.error] ?? sent.record.error})` : '' })
                : tr('נשלח · ממתין לאישור הלוח…')}</div>`
        : nothing}
    </section>`;
  }

  private visibleZones(p: AlarmPanel): AlarmZone[] {
    switch (this.filter) {
      case 'open':
        return p.zones.filter((z) => z.open && !z.bypassed);
      case 'bypassed':
        return p.zones.filter((z) => z.bypassed);
      case 'faults':
        return p.zones.filter((z) => z.fault || z.tamper);
      default:
        return p.zones;
    }
  }

  private renderZones(p: AlarmPanel) {
    const zones = this.visibleZones(p);
    const groups = new Map<string, AlarmZone[]>();
    for (const z of zones) {
      const k = z.area_name ?? tr('ללא אזור');
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k)!.push(z);
    }
    const n: Record<Filter, number> = {
      all: p.zones.length,
      open: p.zones.filter((z) => z.open && !z.bypassed).length,
      bypassed: p.zones.filter((z) => z.bypassed).length,
      faults: p.zones.filter((z) => z.fault || z.tamper).length,
    };
    const list = this.zoneView === 'list';
    // the measured pages: the sensors in reading order (area by area); a new filter, view, panel or set of sensors starts at page 1
    this.toggleAttribute('data-pages-on', this.fit.on);
    this.fit.sync(zones.length, `${p.entity_id}|${this.filter}|${this.zoneView}|${zones.map((z) => z.entity_id).join(',')}`);
    const flat = this.fit.flat
      ? [...groups.entries()].flatMap(([area, zs]) => zs.map((z) => [area, z] as const)).filter((_, i) => this.fit.shows(i))
      : [];
    return html`<div class="toolbar">
        <div class="chips" role="group" aria-label=${tr('סינון חיישנים')}>${FILTERS.map((f) => html`<button type="button" aria-pressed=${this.filter === f.id} data-filter=${f.id} @click=${() => (this.filter = f.id)}>${f.label}${f.id !== 'all' && n[f.id] ? html`<span class="n">${n[f.id]}</span>` : nothing}</button>`)}</div>
        <div class="end">
          <span class="counts">${tr('{n} מתוך {total} חיישנים', { n: zones.length, total: p.zones.length })}</span>
          <div class="vt" role="group" aria-label=${tr('תצוגת חיישנים')} data-alarm-view>
            <button type="button" aria-pressed=${!list} aria-label=${tr('כרטיסים')} title=${tr('כרטיסים')} data-alarm-view-cards @click=${() => this.setZoneView('cards')}><sw-icon name="grid" size=${15}></sw-icon></button>
            <button type="button" aria-pressed=${list} aria-label=${tr('רשימה')} title=${tr('רשימה')} data-alarm-view-list @click=${() => this.setZoneView('list')}><sw-icon name="list" size=${15}></sw-icon></button>
          </div>
          ${this.fit.on && this.fit.pages > 1 ? html`<span class="pg"><sw-pager data-alarm-pager .page=${this.fit.page} .pages=${this.fit.pages} @page-change=${(e: CustomEvent<{ page: number }>) => this.fit.go(e.detail.page)}></sw-pager></span>` : nothing}
        </div>
      </div>
      ${!p.zones.length
        ? html`<sw-state-panel icon="sensor" compact state="empty" heading=${tr('אין חיישנים ללוח הזה')} hint=${tr('החיישנים מגיעים מאותה מערכת אזעקה. מנהל המערכת יכול לשייך חיישנים ידנית בהגדרות ‹ אבטחה ‹ ניהול אזעקה.')}></sw-state-panel>`
        : !zones.length
          ? html`<sw-state-panel icon="filter" compact state="empty" heading=${tr('אין חיישנים שמתאימים לסינון')} data-alarm-filter-empty actionLabel=${tr('הצג הכל')} @action=${() => (this.filter = 'all')}></sw-state-panel>`
          : this.fit.flat
            ? list
              ? html`<div class="areas flat list"><div class="zlist" data-alarm-zones="list">${flat.map(([area, z]) => this.renderZone(p, z, true, area))}</div></div>`
              : html`<div class="areas flat" data-alarm-zones="cards">${flat.map(([area, z]) => this.renderZone(p, z, false, area))}</div>`
            : html`<div class="areas ${list ? 'list' : ''}">${[...groups.entries()].map(([area, zs]) => html`<section data-area=${area}><h3>${area}<span class="n">${zs.length}</span></h3>${list
                ? html`<div class="zlist" data-alarm-zones="list">${zs.map((z) => this.renderZone(p, z, true))}</div>`
                : html`<div class="grid" data-alarm-zones="cards">${zs.map((z) => this.renderZone(p, z, false))}</div>`}</section>`)}</div>`}`;
  }

  /** `area`: the one-grid pages (GridFit flat) have no area headings - each sensor names its area in its second line */
  private renderZone(p: AlarmPanel, z: AlarmZone, row = false, area = '') {
    const areaTag = area ? html`<span class="zarea" data-zone-area>${area}</span>` : nothing;
    const st = zoneState(z);
    const icon = z.kind === 'motion' ? 'activity' : z.kind === 'fault' ? 'warning' : z.kind === 'opening' ? 'door' : 'sensor';
    const b = z.bypass;
    const canToggle = !!b && b.available && (z.bypassed ? p.can.restore : p.can.bypass);
    const toggle = b
      ? html`<div class="bypass"><sw-toggle .checked=${live(z.bypassed)} label=${tr('עקיפת {name}', { name: z.name })} labelHidden data-bypass=${z.entity_id}
            ?disabled=${!canToggle || this.busy || !!this.stale} title=${canToggle ? '' : tr('אין הרשאה או שהמתג אינו זמין')}
            @change=${switchPress(!!z.bypassed, () => this.start({ kind: 'bypass', action: z.bypassed ? 'bypass_off' : 'bypass_on', panel: p, zone: z, prompt: p.code.bypass, needsConfirm: true }))}></sw-toggle>${tr('עקיפה')}</div>`
      : html`<span></span>`;
    if (row) {
      return html`<article class="zrow" data-fit-item data-tone=${st.tone} data-zone=${z.entity_id}>
        <span class="zicon" aria-hidden="true"><sw-icon name=${icon} size=${15}></sw-icon></span>
        <div class="zname" title=${z.name}>${z.zone_number !== null ? html`<span class="hint">${z.zone_number} · </span>` : nothing}${z.name}</div>
        <span class="zstate" data-zone-state>${st.label}</span>
        ${toggle}
        <div class="zsub">
          ${areaTag}
          ${z.last_changed ? html`<span>${when(z.last_changed)}</span>` : nothing}
          ${z.tamper ? html`<span class="flag">${tr('חבלה')}</span>` : nothing}
          ${z.battery_low ? html`<span class="flag">${tr('סוללה חלשה')}</span>` : z.battery_level !== null ? html`<span>${tr('סוללה {battery_level}%', { battery_level: z.battery_level })}</span>` : nothing}
          ${z.alarmed ? html`<span class="flag">${tr('גרם לאזעקה')}</span>` : nothing}
          ${z.shared ? html`<span title=${tr('החיישן משותף לכל המחיצות של המערכת')}>${tr('משותף')}</span>` : nothing}
        </div>
      </article>`;
    }
    return html`<article class="zone" data-fit-item data-tone=${st.tone} data-zone=${z.entity_id}>
      <span class="zicon" aria-hidden="true"><sw-icon name=${icon} size=${18}></sw-icon></span>
      <div class="zname" title=${z.name}>${z.zone_number !== null ? html`<span class="hint">${z.zone_number} · </span>` : nothing}${z.name}</div>
      ${toggle}
      <div class="zsub">
        <span class="zstate" data-zone-state>${st.label}</span>
        ${areaTag}
        ${z.last_changed ? html`<span>${when(z.last_changed)}</span>` : nothing}
        ${z.tamper ? html`<span class="flag">${tr('חבלה')}</span>` : nothing}
        ${z.battery_low ? html`<span class="flag">${tr('סוללה חלשה')}</span>` : z.battery_level !== null ? html`<span>${tr('סוללה {battery_level}%', { battery_level: z.battery_level })}</span>` : nothing}
        ${z.alarmed ? html`<span class="flag">${tr('גרם לאזעקה')}</span>` : nothing}
        ${z.shared ? html`<span title=${tr('החיישן משותף לכל המחיצות של המערכת')}>${tr('משותף')}</span>` : nothing}
      </div>
    </article>`;
  }

  private renderKeypad() {
    const p = this.pending;
    if (!p) return nothing;
    const verb = p.kind === 'panel' ? ARM_LABEL[p.action as AlarmAction] : p.action === 'bypass_on' ? tr('עקיפת {name}', { name: p.zone!.name }) : tr('החזרת {name} להגנה', { name: p.zone!.name });
    const heading = p.prompt === 'none' ? `${verb}?` : verb;
    const sub =
      p.prompt === 'pin'
        ? tr('הקלידו את הקוד האישי שלכם')
        : p.prompt === 'panel'
          ? tr('הקלידו את קוד לוח האזעקה')
          : p.kind === 'bypass' && p.action === 'bypass_on'
            ? tr('החיישן לא יתריע עד שיוחזר להגנה.')
            : p.action === 'disarm'
              ? tr('{name} תנוטרל.', { name: p.panel.name })
              : '';
    const needsCode = p.prompt === 'pin' || p.prompt === 'panel';
    return html`<sw-dialog open heading=${heading} subheading=${sub} data-alarm-dialog @close=${() => this.closeDialog()}>
      ${needsCode
        ? html`<form class="keypad" data-keypad autocomplete="off" @submit=${(e: Event) => { e.preventDefault(); this.submitCode(); }}>
            <input data-code type="password" inputmode="numeric" autocomplete="one-time-code" autocorrect="off" autocapitalize="off" spellcheck="false" name="sw-alarm-code-nofill" aria-label=${tr('קוד')}
              maxlength="32" .value=${this.code} @input=${(e: Event) => { this.code = (e.target as HTMLInputElement).value; this.codeError = ''; }} />
            <div class="keys">${['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clear', '0', 'back'].map((k) => html`<button type="button" data-key=${k} aria-label=${k === 'back' ? tr('מחיקה') : k === 'clear' ? tr('ניקוי') : k} @click=${() => this.key(k)}>${k === 'back' ? '⌫' : k === 'clear' ? 'C' : k}</button>`)}</div>
            ${this.codeError ? html`<div class="err" role="alert" data-code-error><sw-icon name="warning" size=${14}></sw-icon>${this.codeError}</div>` : nothing}
          </form>`
        : this.codeError
          ? html`<div class="err" role="alert"><sw-icon name="warning" size=${14}></sw-icon>${this.codeError}</div>`
          : nothing}
      <sw-button slot="footer" variant="ghost" @click=${() => this.closeDialog()}>${tr('ביטול')}</sw-button>
      <sw-button slot="footer" variant=${p.action === 'disarm' || p.action === 'bypass_on' ? 'danger' : 'primary'} data-alarm-confirm ?disabled=${this.held(p.action, p.panel.entity_id)} @click=${() => this.submitCode()}>${p.kind === 'panel' ? ARM_LABEL[p.action as AlarmAction] : p.action === 'bypass_on' ? tr('עקוף') : tr('החזר להגנה')}</sw-button>
    </sw-dialog>`;
  }

  private renderPin() {
    if (!this.pinOpen) return nothing;
    const has = this.data?.me.pin_set;
    const set = (k: 'current' | 'next' | 'again' | 'panel') => (e: Event) => (this.pinForm = { ...this.pinForm, [k]: (e.target as HTMLInputElement).value });
    return html`<sw-dialog open heading=${tr('הקוד האישי שלי')} subheading=${tr('קוד של 4–8 ספרות להפעלה ולנטרול מהאפליקציה. זה אינו קוד הלוח.')} data-alarm-pin-dialog
      @close=${() => { this.pinOpen = false; this.pinForm = { current: '', next: '', again: '', panel: '' }; }}>
      <form class="pinform" autocomplete="off" @submit=${(e: Event) => { e.preventDefault(); void this.savePin(); }}>
        ${has
          ? html`<label class="hint">${tr('הקוד הנוכחי')}<input type="password" inputmode="numeric" autocomplete="one-time-code" maxlength="8" data-pin-current .value=${this.pinForm.current} @input=${set('current')} /></label>`
          : html`<label class="hint">${tr('קוד הלוח (להגדרת הקוד האישי הראשון)')}<input type="password" inputmode="numeric" autocomplete="one-time-code" maxlength="32" data-pin-panel .value=${this.pinForm.panel} @input=${set('panel')} /></label>`}
        <label class="hint">${tr('קוד חדש')}<input type="password" inputmode="numeric" autocomplete="new-password" maxlength="8" data-pin-new .value=${this.pinForm.next} @input=${set('next')} /></label>
        <label class="hint">${tr('שוב, לאימות')}<input type="password" inputmode="numeric" autocomplete="new-password" maxlength="8" data-pin-again .value=${this.pinForm.again} @input=${set('again')} /></label>
        ${this.pinError ? html`<div class="err" role="alert">${this.pinError}</div>` : nothing}
      </form>
      <sw-button slot="footer" variant="ghost" @click=${() => { this.pinOpen = false; this.pinForm = { current: '', next: '', again: '', panel: '' }; }}>${tr('ביטול')}</sw-button>
      <sw-button slot="footer" variant="primary" data-pin-save ?disabled=${this.busy} @click=${() => void this.savePin()}>${tr('שמירה')}</sw-button>
    </sw-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'security-alarm': SecurityAlarm;
  }
}

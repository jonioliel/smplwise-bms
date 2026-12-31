import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { liftRef } from '../components/top-layer';
import { customElement, property, state } from 'lit/decorators.js';
import { countHtml } from '../i18n/count-html';
import { classMap } from 'lit/directives/class-map.js';
import { live } from 'lit/directives/live.js';
import '../components/sw-dialog';
import '../components/sw-toggle';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import { switchPress } from '../components/sw-toggle';
import '../components/sw-page';
import '../components/sw-tabs';
import '../components/sw-table';
import type { TableColumn } from '../components/sw-table';
import '../pwa/notifications-settings';
import '../components/notify-whatsapp-section'; // NOTIFWA: the WhatsApp section, one separable element
import '../components/notify-whatsapp-mine'; // NOTIFWA review F2: the user's own number and consent
import { waNotify, type WaNotifyView } from '../api/notify-whatsapp';
import {
  CENTER_LAYOUTS, CENTER_LAYOUT_LABEL, CHANNEL_LABEL, DELIVERY_STATUS_LABEL, FAILURES_AUDIENCES, FAILURE_SOURCES, LOCKSCREEN_LABEL, LOCKSCREEN_LEVELS, RECIPIENT_LABEL, RETENTION_CHOICES,
  BILL_SOURCES, SEVERITIES, SEVERITY_LABEL, SOURCE_CATALOG, TICKET_SOURCES, RFQ_SOURCES, MAINTENANCE_SOURCES, METER_SOURCES, NOTICE_SOURCES, REACH_SOURCES, SAFETY_LINK, SAFETY_LINK_TARGETS, WEEKDAYS, WEEKDAY_LETTER, announceStatus, channelCell, channelStatus, clockText, deliveryReasonText, errorCode, hhmmToMin, notify, notifyErrorText,
  policyBody, recipientsRuleFor, relativeTime, settingsBody, validateSettings, withTarget, parseRecipients, NOTIFY_ERROR_LABEL,
  type CenterLayout, type Channel, type Delivery, type EmailSecurity, type EscalationSettings, type FailuresAudience, type LockscreenLevel, type NotifyPolicy,
  type NotifySettings, type NotifyStats, type RetentionDays, type Severity, type Weekday,
} from '../api/notifications';
import { can, cap, isApi } from '../api/session';
import { needsNvrSource } from '../api/capabilities';
import { productSettings } from '../api/prefs';
import { listSubscriptions } from '../pwa/push';
import { mediaGlassStyles } from '../styles/media-glass';
import { mediaPageStyles } from '../styles/media-page';
import { nIcon } from '../components/notify-icons';
import '../shift/escalation'; // SHIFT-SCREENS-2820: with teams, every step to somebody else; the card of today is its slot
import { notifyControls, notifyKnobs } from '../components/notify-css';
import {
  enabledCount, escalationLines, MAIL_PARTS, mailDraftAfterReload, mailDraftOf, mailFormError, mailGetsLines, mailResultText, mailShown, mailTyped, mailValues, mailWaitingDone, notifySection, type MailBody, type MailDraft, type MailPart, type MailValues, type MailTestResult, type NotifySectionId, failedCount, failurePanel, logRows, lockPreview, matrixGroups, policyWithChannel, policyWithRule, policyWithSeverity, stepAfterMin, toggleDay, togglePass,
  type MatrixGroup,
} from '../components/notify-logic';
import { applyNotifyGlass, notifyStore } from '../components/notify-store';
import { conflictBox } from '../components/edit-conflict-box';
import { SharedEdit } from '../components/shared-edit';
import { SkinController } from '../design/skin';
import { bubbleChrome } from '../styles/bubble-chrome';
import { subscribeClock } from '../api/clock-ticker';
import { dateInputLang } from '../api/day-format';
import './system-quiet-windows'; // APP-SERVER-LEFTOVERS-2380: the quiet-window card (quiet.windows.*, incl. channels)
import { qwt } from '../i18n/quiet-windows';
import { ltrIsolate } from '../i18n/bidi';
import { tr } from '../i18n/msg/system-b';
import '../components/sw-field';
import '../shift/ring-mark'; // SHIFT-SCREENS-2820

type SecId = NotifySectionId; // CR-WISKEY-NOTIF-2443: the ids live in components/notify-logic.ts (with the guard `notifySection`)
const SECTIONS: { id: SecId; label: string; icon: string }[] = [
  { id: 'sources', label: tr('מקורות והרשאות – מה נשלח'), icon: 'list' },
  { id: 'quiet', label: tr('שעות שקט ומה עובר'), icon: 'moon' },
  { id: 'esc', label: tr('הסלמה'), icon: 'escal' },
  { id: 'lock', label: tr('פרטיות מסך נעול'), icon: 'lock' },
  { id: 'keep', label: tr('שמירה'), icon: 'calendar' },
  { id: 'mail', label: tr('דואר יוצא'), icon: 'mail' },
  { id: 'wa', label: tr('וואטסאפ'), icon: 'chat' }, // NOTIFWA
  { id: 'chan', label: tr('ערוצים'), icon: 'phone' },
  { id: 'log', label: tr('יומן מסירה וכשלים'), icon: 'inbox' },
];
type Phase = 'loading' | 'ready' | 'user' | 'error';
interface Person { id: string; name: string }
const DEMO_USERS: Person[] = [{ id: 'u-yoni', name: 'יוני' }, { id: 'u-dana', name: 'דנה' }, { id: 'u-uri', name: 'אורי' }, { id: 'u-roni', name: 'רוני' }]; // i18n-keep: demo data: invented names, as the api demo stores
const RULES: NotifyPolicy['recipients']['rule'][] = ['scope', 'managers', 'initiator', 'users'];
/** CR-CMP2-TABLES-REST-2470 (owner N10 / N21): a delivery's outcome in the shared status tones - sent ok, failed / gone bad, the rest
 * (skipped, queued, retry) neutral */
const STATUS_TONE: Record<Delivery['status'], 'ok' | 'bad' | undefined> = { sent: 'ok', failed: 'bad', gone: 'bad', skipped: undefined, queued: undefined, retry: undefined };

/** The log table reaches back 14 days; the failures panel above it counts the last 24 hours (each is labelled with its own window). */
const s14 = () => tr('{n} יום', { n: 14 });

/**
 * CR-018 / CR §19: הגדרות › התראות. For a holder of `notify.manage`: the eight sections of the approved mockup - מקורות והרשאות (the source x severity x recipients x channel
 * matrix), שעות שקט ומה עובר, הסלמה, פרטיות מסך נעול (with the three lock-screen previews), שמירה, דואר יוצא (with the test button), ערוצים (the center's presentation, the
 * channel slots, this device) and יומן מסירה וכשלים (the failures panel and the delivery table) - and the two owner choices (`notify.center_layout`, `notify.failures_audience`).
 * Every change is saved at once through the revisioned PUTs of the contract (a stale revision reloads); the mail form saves on its own button. Everyone else sees only this
 * device's registration (no personal preferences exist, owner 4ב). Without a backend the in-memory mock answers.
 */
@customElement('system-notifications')
export class SystemNotifications extends LitElement {
  /** 0.1.157: the bubble skin's chrome keys on the host's data-skin (styles/bubble-chrome.ts). */
  readonly bubbleSkin = new SkinController(this);
  /** `?section=<id>` of the address. */
  @property() section = '';
  @state() private phase: Phase = 'loading';
  @state() private error = '';
  @state() private settings: NotifySettings | null = null;
  @state() private policies: NotifyPolicy[] = [];
  @state() private stats: NotifyStats | null = null;
  @state() private log: Delivery[] = [];
  @state() private titles: Record<string, string> = {};
  @state() private users: Person[] | null = null;
  @state() private devices = 0;
  /** NOTIFWA: the WhatsApp channel's switch and account (the chips and the channel card read it; the section edits it) */
  @state() private wa: WaNotifyView | null = null;
  @state() private onlyFailed = false;
  @state() private sec: SecId = 'sources';
  @state() private phone = window.matchMedia('(max-width: 1099px)').matches;
  @state() private toast: { text: string; bad: boolean } | null = null;
  @state() private invalid: string | null = null;
  private mailForm: SharedEdit<MailValues, MailPart> | null = null;
  private mailRev: string | undefined;
  @state() private mail: MailDraft = { linkBase: '', host: '', port: '587', security: 'starttls', user: '', password: '', pwEdit: true, from: '', recipients: '', waiting: '', byPerson: true };
  @state() private mailBusy: 'save' | 'test' | null = null;
  @state() private mailResult: MailTestResult | null = null;
  @state() private mailError = '';
  /** The server said that somebody saved meanwhile, and nothing was typed or sent since: only then is the person asked to save again. */
  @state() private mailStale = false;
  @state() private picker: { target: 'esc' | string; selected: string[] } | null = null;
  /** SAFETY-LINK-SHIFT-2870: the last target was pressed off: it stays, and the row says why. */
  @state() private noTarget = false;
  @state() private now = Date.now();
  /** CLOCK-293: the screen's clock minus the wall clock (zero live; the demo's fixed mock clock keeps its own base), so the relative times age. */
  private clockOffset = 0;
  private offClock: (() => void) | null = null;
  @state() private tz: string | undefined = undefined;
  private rev = 1;
  private chain: Promise<void> = Promise.resolve();
  private toastTimer = 0;
  private phoneMq = window.matchMedia('(max-width: 1099px)');

  static styles = [
    bubbleChrome,
    mediaGlassStyles,
    mediaPageStyles,
    notifyKnobs,
    notifyControls,
    css`
      :host {
        --nt-sheet-w: 480px;
        /* COLOR-LITERAL-A-2480: the lock-screen preview's inner bezel ring, written once (the same literal) */
        --nt-bezel-ring: rgba(255, 255, 255, 0.08);
      }
      /* AUDIT30-I4 / I6: the page frame is sw-page (its title, its crumb); the media page keeps its inline padding */
      sw-page.page {
        padding-block-start: var(--sw-s-4);
      }
      .set {
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-4);
        min-inline-size: 0;
      }
      .settabs {
        align-self: stretch;
      }
      /* POLISH4-WP8: hover washes only on a fine pointer (they stuck after a tap on a tablet); a key gives on pointer-down */
      @media (hover: hover) and (pointer: fine) {
        .pick button:hover {
          background: var(--dv-surface-3);
        }
      }
      .pick button,
      .sevseg button,
      button.chip {
        transition: background-color var(--sw-t-hover) var(--sw-ease-color), transform var(--sw-t-press) var(--sw-ease);
      }
      .pick button:active {
        background: var(--dv-surface-3);
      }
      .sevseg button:active:not(:disabled),
      button.chip:active:not(:disabled) {
        transform: scale(var(--sw-press-scale));
      }
      @media (prefers-reduced-motion: reduce) {
        .pick button,
        .sevseg button,
        button.chip {
          transition-duration: 0ms;
        }
        .sevseg button:active:not(:disabled),
        button.chip:active:not(:disabled) {
          transform: none;
        }
      }
      /* owner Q7: the outgoing-mail form saves on its own row; on a phone that row stays in view while the form scrolls under it */
      .frow.mailfoot {
        border-block-start: 0;
        justify-content: flex-end;
        gap: 8px;
      }
      @media (max-width: 767px) {
        .frow.mailfoot {
          position: sticky;
          inset-block-end: var(--sw-s-2);
          z-index: 3;
          padding: 10px var(--sw-s-2);
          border: 1px solid var(--sw-border-strong);
          border-radius: var(--sw-r-lg);
          background: var(--sw-surface-solid);
          box-shadow: var(--sw-shadow-3);
        }
      }
      .secs {
        display: flex;
        flex-direction: column;
        gap: 18px;
        min-inline-size: 0;
      }
      .sec {
        padding: var(--dv-card-pad-block) var(--dv-card-pad-inline);
        display: flex;
        flex-direction: column;
        gap: 14px;
        min-inline-size: 0;
        scroll-margin-block-start: 20px;
      }
      .sec header {
        display: flex;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
      }
      /* R5-SYSTEM-297: a section title at the card-title step of the ladder (20/700), its rows with a 15/600 label */
      .sec header h2 {
        margin: 0;
        font-size: var(--sw-fs-2xl);
        font-weight: var(--sw-fw-bold);
        letter-spacing: -0.02em;
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .sec header h2 .ic {
        font-size: var(--sw-fs-2xl);
        color: var(--dv-text-2);
      }
      .sec header .sp {
        margin-inline-start: auto;
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .frow {
        display: flex;
        align-items: center;
        gap: 14px;
        min-block-size: 52px;
        padding: 4px 0;
        border-block-start: 1px solid var(--dv-border);
        flex-wrap: wrap;
      }
      .sec header + .frow {
        border-block-start: 0;
      }
      .frow .l {
        flex: 1 1 180px;
        min-inline-size: 0;
        display: flex;
        flex-direction: column;
        line-height: 1.3;
      }
      .frow .l b {
        font-size: var(--sw-fs-lg);
        font-weight: var(--sw-fw-semibold);
        letter-spacing: -0.005em;
      }
      .frow .l small {
        font-size: var(--sw-fs-sm);
        color: var(--dv-text-2);
      }
      .frow .r {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
        justify-content: flex-end;
      }
      .frow.dis .l {
        opacity: 0.55;
      }
      .frow.dis .r {
        opacity: 0.55;
        pointer-events: none;
      }
      .fgrid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
        gap: 12px 14px;
      }
      .fgrid label,
      .fgrid .w2 {
        display: flex;
        flex-direction: column;
        gap: 6px;
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-semibold);
        color: var(--dv-text-2);
        min-inline-size: 0;
      }
      .fgrid .w2 {
        grid-column: span 2;
      }
      .fgrid small {
        font-size: inherit;
        font-weight: var(--sw-fw-regular);
      }
      .errline {
        color: var(--dv-danger);
        font-size: var(--sw-fs-base);
        font-weight: var(--sw-fw-semibold);
      }
      /* the sources matrix */
      .mxw {
        overflow-x: auto;
      }
      .mx {
        inline-size: 100%;
        border-collapse: separate;
        border-spacing: 0;
        font-size: var(--sw-fs-base);
        table-layout: fixed;
        min-inline-size: 860px;
      }
      .mx th {
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-semibold);
        color: var(--dv-text-3);
        text-align: start;
        padding: 8px;
        background: var(--nt-matrix-head);
        border-block-end: 1px solid var(--dv-border);
        white-space: nowrap;
      }
      .mx th:first-child {
        border-start-start-radius: var(--sw-r-sm);
      }
      .mx th:last-child {
        border-start-end-radius: var(--sw-r-sm);
      }
      .mx th.c,
      .mx td.c {
        text-align: center;
      }
      .mx td {
        padding: 6px 8px;
        border-block-end: 1px solid var(--dv-border);
        vertical-align: middle;
        block-size: 56px;
      }
      /* NATIVE-SELECT-A-2480: the select sits in sw-field; its block padding stays the browser's 0 (the field's 5 px would make it taller) */
      select.inp {
        padding-block: 0;
      }
      /* NATIVE-SELECT-A-2480: the recipient select sits in the shared field; the field keeps the select's own width in the cell */
      .mx td > sw-field {
        display: inline-flex;
        max-inline-size: 100%;
      }
      .mx tr:last-child td {
        border-block-end: 0;
      }
      .mx tr.cat td {
        background: transparent;
        border-block-end: 0;
        padding: 16px 8px 6px;
        font-weight: var(--sw-fw-bold);
        font-size: var(--sw-fs-sm);
        color: var(--dv-text-2);
        letter-spacing: 0.02em;
        block-size: auto;
      }
      .mx tr.cat td .ic {
        font-size: var(--sw-fs-md);
        vertical-align: -2px;
        margin-inline-end: 6px;
      }
      /* a row that only holds the mark of a shift is there while there is something to mark */
      .mark:has(> td > shift-ring-mark[hidden]),
      .mark:has(> shift-ring-mark[hidden]) {
        display: none;
      }
      .mark .nm b,
      .scard.mark .top b,
      .fixed .nm b,
      .scard.fixed .top b {
        white-space: normal;
      }
      .locked {
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        color: var(--dv-text-2);
        font-size: var(--sw-fs-sm);
        white-space: normal;
      }
      .locked .ic {
        flex: none;
      }
      .mx tr.off td:not(.keep) {
        opacity: 0.45;
      }
      .nm {
        display: flex;
        align-items: center;
        gap: 10px;
        min-inline-size: 0;
      }
      .nm .ring {
        inline-size: 32px;
        block-size: 32px;
        border-radius: 50%;
        background: var(--dv-icon-ring-bg);
        color: var(--dv-icon-ring-fg);
        display: grid;
        place-items: center;
        font-size: var(--sw-fs-lg);
        flex: none;
      }
      .nm b {
        font-weight: var(--sw-fw-semibold);
        font-size: var(--sw-fs-base);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      /* SAFETY-LINK-SHIFT-2870 */
      [data-pol-row='sensor.link_lost'] :is(.nm, .top) b {
        white-space: normal;
      }
      .note {
        display: block;
        margin-block-start: var(--sw-s-1);
        color: var(--dv-text-2);
        font-size: var(--sw-fs-sm);
        white-space: normal;
      }
      .targets {
        display: grid;
        justify-items: start;
      }
      .targets button {
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        min-block-size: var(--sw-s-8);
        padding: 0;
        border: 0;
        background: none;
        color: inherit;
        font: inherit;
        font-size: var(--sw-fs-sm);
        text-align: start;
        cursor: pointer;
      }
      .targets .chk[data-on='true'] {
        background: var(--dv-accent);
        border-color: transparent;
      }
      .targets .chk {
        inline-size: var(--sw-s-5);
        block-size: var(--sw-s-5);
        border-radius: calc(var(--sw-r-sm) / 2);
      }
      .targets .chk .ic {
        font-size: var(--sw-fs-sm);
      }
      .targets .chk[data-on='true'] .ic {
        opacity: 1;
      }
      .targets .edit {
        padding-inline-start: 28px;
        color: var(--dv-accent-text);
        text-decoration: underline;
      }
      .targets .none {
        color: var(--sw-danger-text);
        font-size: var(--sw-fs-sm);
        white-space: normal;
      }
      @media (pointer: coarse) {
        .targets button {
          min-block-size: var(--sw-touch);
        }
      }
      .sevseg {
        display: inline-flex;
        gap: 2px;
        padding: 2px;
        border-radius: var(--sw-r-pill);
        background: var(--dv-surface-3);
      }
      .sevseg button {
        border: 0;
        background: transparent;
        border-radius: var(--sw-r-pill);
        block-size: 40px;
        min-inline-size: 36px;
        padding: 0 10px;
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-semibold);
        color: var(--dv-text-2);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
      }
      /* AUDIT30-I1 (#3): left as the segmented thumb on purpose - measured readable in dark (label 15.6:1, key 11.3:1 from its track,
         tests/evidence-sys-audit-quickfix-2437.spec.ts); the Blue Wash pair would fall under the owner-approved DARK-SEG-ALL-2380 rule
         (the chosen key at least 3:1 from its track). Recorded in docs/changes/AUDIT30-I-DEVICES.md. */
      .sevseg button[aria-checked='true'] {
        background: var(--mm-seg-thumb);
        color: var(--mm-seg-fg-on, var(--dv-text));
        box-shadow: var(--dv-shadow-control);
      }
      .sevseg button i {
        inline-size: 8px;
        block-size: 8px;
        border-radius: 50%;
        background: var(--sev);
      }
      .chs {
        display: inline-flex;
        gap: 6px;
        align-items: center;
        flex-wrap: nowrap;
      }
      /* RESPONSE-HINTS-2480 (owner decision, option ב): in the sources matrix the channel chips wrap inside their cell (two lines),
         so no channel (WhatsApp, Companion, הכרזה) hides behind a sideways scroll of the table at 1280-1920 px */
      .mx td .chs {
        flex-wrap: wrap;
        max-inline-size: 100%;
        padding-block: 4px;
      }
      .chip {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        block-size: 40px;
        padding: 0 11px;
        border-radius: var(--sw-r-pill);
        border: 1px solid var(--dv-border);
        background: var(--dv-surface-2);
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-semibold);
        color: var(--dv-text-2);
        white-space: nowrap;
      }
      .chip .ic {
        font-size: var(--sw-fs-md);
      }
      .chip[aria-pressed='true'] {
        background: var(--dv-accent-soft);
        border-color: transparent;
        color: var(--dv-accent-text);
      }
      .chip.lock {
        background: var(--dv-neutral-soft);
        color: var(--dv-text-2);
        border-color: transparent;
      }
      .chip.soon {
        border-style: dashed;
        inline-size: 40px;
        padding: 0;
        justify-content: center;
        opacity: 0.55;
      }
      .chip.unconf {
        border-style: dashed;
      }
      .scards {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .scard {
        padding: 12px 14px;
        display: flex;
        flex-direction: column;
        gap: 10px;
        border-radius: var(--sw-r-2xl);
      }
      .scard .top {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .scard .top b {
        flex: 1;
        min-inline-size: 0;
        font-weight: var(--sw-fw-semibold);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .scard .ln {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .scard .ln > small {
        font-size: var(--sw-fs-sm);
        color: var(--dv-text-3);
        font-weight: var(--sw-fw-semibold);
        min-inline-size: 52px;
      }
      .scard.off .ln {
        opacity: 0.45;
      }
      /* UXFIX-A11Y-295 (UX audit 2026-10-20, finding 13): on a phone the channel chips ran off both edges of the card (one nowrap row)
         and the severity picker showed two of its three levels as a colour dot only. Every level now carries its name (above, in
         sevSeg), the rows wrap inside the card, and the keys are 44 px. */
      .scard .ln > .chs,
      .scard .ln > .sevseg {
        flex-wrap: wrap;
        min-inline-size: 0;
        max-inline-size: 100%;
      }
      .scard .ln > .sevseg {
        border-radius: var(--sw-r-xl);
      }
      @media (pointer: coarse), (max-width: 767px) {
        .sevseg button,
        .chip {
          block-size: 44px;
        }
      }
      /* release 2.10.0: since every severity level carries its name (finding 13) the three keys did not fit the 15 % column of the
         desktop table and ran under the recipient select. The column is wider, the keys are compact there, and as a last
         resort the picker wraps inside its cell instead of overlapping the next one. */
      .mx .sevseg {
        flex-wrap: wrap;
        max-inline-size: 100%;
      }
      .mx .sevseg button {
        padding: 0 6px;
        gap: 4px;
      }
      /* quiet hours matrix */
      .qmx {
        inline-size: 100%;
        border-collapse: separate;
        border-spacing: 0;
        font-size: var(--sw-fs-base);
      }
      .qmx th,
      .qmx td {
        padding: 6px 8px;
        border-block-end: 1px solid var(--dv-border);
        text-align: center;
      }
      .qmx td {
        block-size: 52px;
      }
      .qmx th {
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-semibold);
        color: var(--dv-text-3);
        background: var(--nt-matrix-head);
      }
      .qmx td:first-child,
      .qmx th:first-child {
        text-align: start;
      }
      .qmx tr:last-child td {
        border-block-end: 0;
      }
      .qmx .sv {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        font-weight: var(--sw-fw-semibold);
      }
      .qmx .sv i {
        inline-size: 10px;
        block-size: 10px;
        border-radius: 50%;
        background: var(--sev);
      }
      .qmx td .chk {
        margin-inline: auto;
      }
      .escprev {
        padding: 12px 14px;
        border-radius: var(--sw-r-lg);
        background: var(--dv-surface-2);
        border: 1px solid var(--dv-border);
      }
      .escprev.dis {
        opacity: 0.5;
      }
      .escprev .tl .ev {
        min-block-size: 40px;
      }
      /* the lock screens */
      .lockrow {
        display: flex;
        gap: 18px;
        justify-content: center;
        flex-wrap: wrap;
        padding: 6px 0;
      }
      .lphone {
        position: relative;
        inline-size: 250px;
        block-size: 500px;
        border-radius: 34px;
        overflow: hidden;
        background: radial-gradient(500px 340px at 20% -10%, #8fb4ff 0%, transparent 60%), radial-gradient(420px 300px at 100% 100%, #ffb36b 0%, transparent 55%), linear-gradient(180deg, #1b2a4a, #0b1020);
        box-shadow: 0 18px 44px rgba(0, 0, 0, 0.35), inset 0 0 0 7px var(--sw-video-bg), inset 0 0 0 8px var(--nt-bezel-ring);
        color: var(--sw-on-video);
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: 0 14px;
        opacity: 0.72;
        transition: opacity var(--mm-motion), transform var(--mm-motion) var(--mm-ease);
      }
      .lphone.sel {
        opacity: 1;
        transform: translateY(-4px);
        box-shadow: 0 22px 54px rgba(0, 0, 0, 0.42), inset 0 0 0 7px var(--sw-video-bg), inset 0 0 0 8px var(--nt-bezel-ring), 0 0 0 3px var(--dv-accent);
      }
      :host([data-devices-scheme='dark']) .lphone {
        background: radial-gradient(500px 340px at 20% -10%, #2a3f6e 0%, transparent 60%), radial-gradient(420px 300px at 100% 100%, #5a3a16 0%, transparent 55%), linear-gradient(180deg, #0a0d16, #000);
      }
      .lphone .notch {
        inline-size: 82px;
        block-size: 24px;
        background: var(--sw-video-bg);
        border-radius: 0 0 var(--sw-r-lg) var(--sw-r-lg);
        margin-block-start: 7px;
        flex: none;
      }
      .lphone .llabel {
        margin-block-start: 12px;
        block-size: 24px;
        padding: 0 10px;
        border-radius: 999px;
        background: rgba(0, 0, 0, 0.45);
        color: var(--sw-on-video);
        font-size: var(--sw-fs-xs);
        font-weight: var(--sw-fw-semibold);
        display: inline-flex;
        align-items: center;
        gap: 5px;
        border: 1px solid rgba(255, 255, 255, 0.14);
      }
      .lphone.sel .llabel {
        background: var(--sw-accent);
        border-color: var(--sw-accent);
      }
      .lphone .ltime {
        margin-block-start: 8px;
        font-size: 54px;
        font-weight: var(--sw-fw-semibold);
        letter-spacing: -0.04em;
        line-height: 1;
        direction: ltr;
        font-variant-numeric: tabular-nums;
      }
      .lphone .ldate {
        font-size: var(--sw-fs-base);
        font-weight: var(--sw-fw-medium);
        opacity: 0.9;
        margin-block-start: 4px;
      }
      .lphone .lcards {
        inline-size: 100%;
        display: flex;
        flex-direction: column;
        gap: 7px;
        margin-block-start: 18px;
      }
      .pushcard {
        inline-size: 100%;
        background: rgba(255, 255, 255, 0.78);
        color: var(--sw-text);
        border-radius: var(--sw-r-lg);
        padding: 8px 10px;
        display: flex;
        flex-direction: column;
        gap: 3px;
        font-family: var(--dv-font);
        -webkit-backdrop-filter: var(--sw-perf-blur, blur(30px));
        backdrop-filter: var(--sw-perf-blur, blur(30px));
        border: 1px solid rgba(255, 255, 255, 0.6);
      }
      :host([data-devices-scheme='dark']) .pushcard {
        background: rgba(44, 44, 46, 0.72);
        color: #f5f5f7;
        border-color: rgba(255, 255, 255, 0.12);
      }
      .pushcard .ph {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: var(--sw-fs-2xs);
        color: var(--sw-text-3);
      }
      :host([data-devices-scheme='dark']) .pushcard .ph {
        color: rgba(235, 235, 245, 0.64);
      }
      .pushcard .ph .app {
        inline-size: 16px;
        block-size: 16px;
        border-radius: var(--sw-r-2xs);
        background: var(--sw-accent);
        color: var(--sw-text-inverse);
        font-weight: 800;
        font-size: var(--sw-fs-2xs);
        display: grid;
        place-items: center;
      }
      .pushcard .ph .ago {
        margin-inline-start: auto;
        font-variant-numeric: tabular-nums;
      }
      .pushcard b {
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-bold);
        line-height: 1.25;
      }
      .pushcard p {
        margin: 0;
        font-size: var(--sw-fs-xs);
        color: #3a3a3c;
        line-height: 1.3;
      }
      :host([data-devices-scheme='dark']) .pushcard p {
        color: rgba(235, 235, 245, 0.76);
      }
      .pushcard .acts {
        display: flex;
        gap: 4px;
        margin-block-start: 2px;
        flex-wrap: wrap;
      }
      .pushcard .acts span {
        block-size: 24px;
        padding: 0 8px;
        border-radius: 999px;
        background: rgba(120, 120, 128, 0.14);
        display: inline-flex;
        align-items: center;
        gap: 4px;
        font-size: var(--sw-fs-2xs);
        font-weight: var(--sw-fw-semibold);
      }
      :host([data-devices-scheme='dark']) .pushcard .acts span {
        background: rgba(235, 235, 245, 0.14);
      }
      .pushcard .acts span .ic {
        font-size: var(--sw-fs-xs);
      }
      .pushcard .acts span.door .ic {
        color: var(--nt-sev-alert);
      }
      /* the log: CR-CMP2-TABLES-REST-2470 (owner N10) the shared table in its own frame (the module's border and header band); the
         notification and reason columns are cut with an ellipsis (their full text is the cell's title), never wider than the section */
      sw-table[data-log-table] {
        --sw-table-min: 0;
        --sw-table-head-bg: var(--nt-matrix-head);
        --sw-table-cell-pad: 9px 8px;
        border-color: var(--dv-border);
        border-radius: var(--sw-r-lg);
        box-shadow: none;
      }
      .lg-empty {
        text-align: center;
        padding: 18px;
        color: var(--dv-text-3);
      }
      .fails {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 10px;
      }
      .fstat {
        padding: 12px 14px;
        border-radius: var(--sw-r-lg);
        background: var(--dv-surface-2);
        border: 1px solid var(--dv-border);
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .fstat b {
        font-size: var(--sw-fs-3xl);
        font-weight: var(--sw-fw-bold);
        letter-spacing: -0.02em;
        font-variant-numeric: tabular-nums;
      }
      .fstat.bad b {
        color: var(--dv-danger);
      }
      .fstat small {
        font-size: var(--sw-fs-sm);
        color: var(--dv-text-2);
      }
      .fstat .ch {
        font-size: var(--sw-fs-sm);
        color: var(--dv-text-3);
        font-weight: var(--sw-fw-semibold);
      }
      .chgrid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
        gap: 12px;
      }
      .chc {
        padding: 14px;
        border-radius: var(--sw-r-2xl);
        background: var(--dv-surface-2);
        border: 1px solid var(--dv-border);
        display: flex;
        flex-direction: column;
        gap: 8px;
        min-block-size: 120px;
      }
      .chc .ring {
        inline-size: 40px;
        block-size: 40px;
        border-radius: 50%;
        background: var(--dv-icon-ring-bg);
        color: var(--dv-icon-ring-fg);
        display: grid;
        place-items: center;
        font-size: var(--sw-fs-2xl);
      }
      .chc b {
        font-size: var(--sw-fs-md);
        font-weight: var(--sw-fw-bold);
      }
      .chc small {
        font-size: var(--sw-fs-sm);
        color: var(--dv-text-2);
      }
      .chc.soon {
        border-style: dashed;
        opacity: 0.8;
      }
      .chc .tag {
        align-self: flex-start;
      }
      .devbox {
        border-block-start: 1px solid var(--dv-border);
        padding-block-start: 12px;
      }
      .skbox {
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .skbox .skl {
        block-size: 160px;
        border-radius: var(--dv-radius-md);
      }
      .pick {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .pick button {
        display: flex;
        align-items: center;
        gap: 12px;
        min-block-size: 44px;
        padding: 0 10px;
        border: 0;
        background: transparent;
        border-radius: var(--sw-r-md);
        text-align: start;
        font-size: var(--sw-fs-md);
      }
      @media (max-width: 1099px) {
        .fgrid .w2 {
          grid-column: span 1;
        }
        .lphone:not(.sel) {
          display: none;
        }
        .lphone {
          opacity: 1;
        }
      }
    `,
  ];

  connectedCallback() {
    super.connectedCallback();
    void applyNotifyGlass(this);
    this.phoneMq.addEventListener('change', this.onMq);
    void this.load();
    this.offClock = subscribeClock(() => (this.now = Date.now() + this.clockOffset));
  }
  disconnectedCallback() {
    this.offClock?.();
    this.offClock = null;
    this.phoneMq.removeEventListener('change', this.onMq);
    window.clearTimeout(this.toastTimer);
    super.disconnectedCallback();
  }
  private onMq = () => (this.phone = this.phoneMq.matches);

  protected willUpdate(changed: Map<string, unknown>) {
    const sec = changed.has('section') ? notifySection(this.section) : null;
    if (sec) this.sec = sec;
  }

  // ---------------------------------------------------------------------------------------------- loading

  private async load() {
    this.phase = 'loading';
    this.error = '';
    try {
      await notifyStore.prepare();
      if (isApi() && !can('notify.manage')) {
        this.phase = 'user';
        return;
      }
      const a = notify();
      let s: NotifySettings;
      try {
        s = await a.settings();
      } catch (err) {
        if (errorCode(err) === 'forbidden') {
          this.phase = 'user';
          return;
        }
        throw err;
      }
      const [policies, stats, log, rows, users, devices, clock, wa] = await Promise.all([
        a.policies(), a.stats().catch(() => null), a.adminDeliveries({ limit: 200 }).catch(() => [] as Delivery[]), a.list({ limit: 100 }).catch(() => null),
        this.loadUsers(), this.countDevices(), this.clockAndZone(), waNotify().view().catch(() => null),
      ]);
      this.wa = wa;
      const before = this.settings;
      this.settings = s;
      this.rev = s.revision;
      this.policies = policies;
      this.stats = stats;
      this.log = log;
      this.titles = Object.fromEntries((rows?.notifications ?? []).map((n) => [n.id, n.title]));
      this.users = users;
      this.devices = devices;
      this.now = clock.now;
      this.clockOffset = clock.now - Date.now();
      this.tz = clock.tz;
      if (this.mailForm && before) this.followMail(s);
      else {
        this.mail = mailDraftAfterReload(this.mail, before, s);
        this.standOn(s.email);
      }
      this.mailResult = null;
      this.phase = 'ready';
    } catch (err) {
      this.error = notifyErrorText(err);
      this.phase = 'error';
    }
  }
  private async clockAndZone(): Promise<{ now: number; tz: string | undefined }> {
    if (isApi()) {
      const ps = (await productSettings().catch(() => ({}))) as Record<string, unknown>;
      return { now: Date.now(), tz: typeof ps['time.zone'] === 'string' ? (ps['time.zone'] as string) : undefined };
    }
    const m = await import('../api/notifications-mock');
    return { now: m.notifyMock().clock, tz: m.MOCK_TZ };
  }
  private async loadUsers(): Promise<Person[] | null> {
    if (!isApi()) return DEMO_USERS;
    try {
      const { listUsers } = await import('../api/access');
      return (await listUsers()).users.filter((u) => u.active).map((u) => ({ id: u.id, name: u.name || u.username }));
    } catch {
      return null;
    }
  }
  private async countDevices(): Promise<number> {
    if (!isApi()) return (await import('../api/notifications-mock')).notifyMock().registered;
    try {
      return (await listSubscriptions()).subscriptions.length;
    } catch {
      return 0;
    }
  }

  // ---------------------------------------------------------------------------------------------- saving

  private say(text: string, bad = false) {
    this.toast = { text, bad };
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => (this.toast = null), 3000);
  }
  private enqueue(fn: () => Promise<void>) {
    this.chain = this.chain.then(fn).catch(() => undefined);
  }
  private async conflict(err: unknown) {
    this.say(notifyErrorText(err), true);
    await this.load();
  }

  /** A settings change: shown at once, validated like the server (quiet_invalid / escalation_invalid), saved in order through the revisioned PUT. */
  private patchSettings(patch: Partial<NotifySettings>) {
    if (!this.settings) return;
    this.settings = { ...this.settings, ...patch };
    const bad = validateSettings(settingsBody(this.settings));
    this.invalid = bad;
    if (bad) return;
    this.enqueue(async () => {
      if (!this.settings) return;
      try {
        const saved = await notify().saveSettings(settingsBody(this.settings), this.rev);
        this.rev = saved.revision;
        this.say(tr('נשמר'));
      } catch (err) {
        await this.conflict(err);
      }
    });
  }
  private patchPolicy(source: string, fn: (p: NotifyPolicy) => NotifyPolicy) {
    const cur = this.policies.find((p) => p.source === source);
    if (!cur) return;
    let next: NotifyPolicy;
    try {
      next = fn(cur);
    } catch (err) {
      this.say(notifyErrorText(err), true);
      return;
    }
    this.policies = this.policies.map((p) => (p.source === source ? next : p));
    this.enqueue(async () => {
      const now = this.policies.find((p) => p.source === source);
      if (!now) return;
      try {
        const saved = await notify().savePolicy(source, policyBody(now), now.revision);
        this.policies = this.policies.map((p) => (p.source === source ? { ...p, revision: saved.revision } : p));
        this.say(tr('נשמר'));
      } catch (err) {
        await this.conflict(err);
      }
    });
  }

  /** AUDIT30-I6 (#18, owner Q11 option a): one section at a time at every width (was: all nine on one 6,699 px page on a desktop) */
  private setSec(id: string) {
    const sec = notifySection(id); // CR-WISKEY-NOTIF-2443: only a known section (a stray id used to make `sections[this.sec]()` throw)
    if (sec) this.sec = sec;
  }

  // ---------------------------------------------------------------------------------------------- the mail form

  /** LOST-EDITS-2820: the form starts again on what is saved. */
  private standOn(e: NotifySettings['email']) {
    this.mailForm = new SharedEdit(MAIL_PARTS, mailValues(mailDraftOf({ email: e })));
    this.mailRev = e.revision;
  }
  /** What is saved now comes in under the open form (CR-WISKEY-NOTIF-2443: what was typed stays). */
  private followMail(s: Pick<NotifySettings, 'email'>) {
    const form = this.mailForm;
    if (!form) return;
    mailTyped(form, this.mail);
    const now = mailDraftOf(s);
    form.moved(mailValues(now));
    this.mailRev = s.email.revision;
    this.mail = { ...mailShown(form, this.mail), ...(this.mail.password ? {} : { pwEdit: now.pwEdit }) };
  }
  private setMail(m: MailDraft) {
    this.mailStale = false;
    this.mail = m;
    if (this.mailForm) mailTyped(this.mailForm, m);
  }
  private mailMeanwhile(form: SharedEdit<MailValues, MailPart>) {
    const label: Record<MailPart, string> = { host: tr('שרת'), port: tr('פורט'), security: tr('אבטחה'), user: tr('משתמש'), from: tr('מאת'), recipients: tr('נמענים'), waiting: tr('כתובות שמחכות לאישור'), link_base: tr('כתובת Arx לקישור'), by_person: tr('לפי ההרשאות של המשתמש') };
    const value = (f: MailPart, v: MailValues): string => (f === 'by_person' ? (v.by_person ? tr('כן') : tr('לא')) : f === 'security' ? (v.security === 'none' ? tr('ללא') : v.security.toUpperCase()) : f === 'recipients' || f === 'waiting' ? v[f].join(', ') : String(v[f]));
    return conflictBox(form, { label: (f) => label[f], value, disabled: this.mailBusy !== null, refused: this.mailStale, chosen: () => {
      this.mail = mailShown(form, this.mail);
      if (!form.both.length) this.mailError = '';
    } });
  }

  private mailBody(): MailBody | null {
    const m = this.mail;
    const body: MailBody = { ...mailValues(m), ...(this.mailRev ? { revision: this.mailRev } : {}) };
    if (m.pwEdit && m.password) body.password = m.password;
    return mailFormError(body) ? null : body;
  }
  private async saveMail() {
    const form = this.mailForm;
    if (form?.both.length) return;
    const typed = this.mail;
    const body = this.mailBody();
    if (!body) {
      this.mailError = NOTIFY_ERROR_LABEL.email_invalid;
      return;
    }
    this.mailError = '';
    this.mailStale = false;
    this.mailBusy = 'save';
    try {
      const saved = await notify().saveEmail(body);
      if (this.settings) this.settings = { ...this.settings, email: saved };
      this.mailResult = null; // a result belongs to the settings it tested
      if (form) {
        mailTyped(form, this.mail);
        form.saved(mailValues(typed), mailValues(mailDraftOf({ email: saved })));
        this.mail = mailShown(form, this.mail);
      }
      this.mailRev = saved.revision;
      this.mail = { ...this.mail, password: '', pwEdit: !saved.password_set };
      this.say(tr('הגדרות הדואר נשמרו'));
    } catch (err) {
      this.mailError = notifyErrorText(err);
      if (errorCode(err) === 'changed_meanwhile') {
        const s = await notify().settings().catch(() => null);
        if (s && this.settings) {
          this.settings = { ...this.settings, email: s.email };
          this.followMail(s);
          this.mailStale = true;
        }
      }
    } finally {
      this.mailBusy = null;
    }
  }
  private async testMail() {
    this.mailBusy = 'test';
    this.mailError = '';
    try {
      this.mailResult = (await notify().testEmail()) as MailTestResult;
      const s = await notify().settings().catch(() => null);
      if (s && this.settings) this.settings = { ...this.settings, email: s.email };
    } catch (err) {
      this.mailResult = null;
      this.mailError = notifyErrorText(err);
    } finally {
      this.mailBusy = null;
    }
  }

  // ---------------------------------------------------------------------------------------------- pickers

  private nameOf = (to: EscalationSettings['to']): string => {
    if (to === 'managers') return tr('מנהלי התראות');
    const names = to.map((id) => this.users?.find((u) => u.id === id)?.name ?? id);
    return names.length ? names.join(', ') : tr('משתמשים נבחרים');
  };
  private openPicker(target: 'esc' | string) {
    const cur = target === 'esc' ? (Array.isArray(this.settings?.escalation.to) ? (this.settings?.escalation.to as string[]) : []) : this.policies.find((p) => p.source === target)?.recipients.user_ids ?? [];
    this.picker = { target, selected: [...cur] };
  }
  private savePicker() {
    const p = this.picker;
    if (!p || !p.selected.length) return;
    if (p.target === 'esc') this.patchSettings({ escalation: { ...(this.settings as NotifySettings).escalation, to: p.selected } });
    else {
      const ids = p.selected;
      this.patchPolicy(p.target, (pol) => ({ ...pol, recipients: (p.target === SAFETY_LINK && withTarget(pol.recipients, 'people', true, ids)) || { rule: 'users', user_ids: ids } }));
      this.noTarget = false;
    }
    this.picker = null;
  }

  // ---------------------------------------------------------------------------------------------- sections

  private sevSeg(source: string, cur: Severity) {
    return html`<span class="sevseg" role="radiogroup" aria-label=${tr('חומרה')}>${SEVERITIES.slice().reverse().map((s) => html`<button type="button" role="radio" aria-checked=${String(cur === s)} data-pol-sev=${`${source}:${s}`} style=${`--sev:var(--nt-sev-${s})`} title=${SEVERITY_LABEL[s]} @click=${() => this.patchPolicy(source, (p) => policyWithSeverity(p, s))}><i aria-hidden="true"></i>${SEVERITY_LABEL[s]}</button>`)}</span>`;
  }
  /** SAFETY-LINK-SHIFT-2870: three targets, and one of them at least. People are chosen in the same dialog as everywhere. */
  private linkTargets(p: NotifyPolicy) {
    const r = p.recipients;
    const isOn = (id: string) => (id === 'people' ? !!r.user_ids?.length : !!r.targets?.includes(id));
    const press = (id: string) => {
      const on = !isOn(id);
      if (id === 'people' && on) return this.openPicker(p.source);
      const next = withTarget(r, id, on);
      this.noTarget = !next;
      if (next) this.patchPolicy(p.source, (x) => ({ ...x, recipients: next }));
    };
    return html`<div class="targets" role="group" aria-label=${tr('מי מקבל')} data-link-targets>${SAFETY_LINK_TARGETS.map(({ id, label }) => html`<button type="button" role="checkbox" aria-checked=${String(isOn(id))} data-link-target=${id} @click=${() => press(id)}><span class="chk" aria-hidden="true" data-on=${String(isOn(id))}>${nIcon('check')}</span><span>${label}${id === 'people' && isOn(id) ? ` (${r.user_ids?.length})` : ''}</span></button>`)}
      ${isOn('people') ? html`<button type="button" class="edit" data-link-people @click=${() => this.openPicker(p.source)}>${tr('משתמשים נבחרים')}</button>` : nothing}
      ${this.noTarget ? html`<span class="none" role="alert" data-link-none>${tr('צריך לבחור לפחות יעד אחד.')}</span>` : nothing}</div>`;
  }
  /** Under the name of that row: it is critical, so quiet hours do not hold it. A row that is off, or has no channel that sends (SCREEN-FIXES-2880), rings at no hour. */
  private linkNote(p: NotifyPolicy) {
    const sends = (['webpush', 'email', 'app', 'whatsapp', 'announce'] as const).map((c) => channelCell(p, c, this.settings, this.wa)).some((c) => c.on && c.note !== 'unconfigured');
    return p.enabled && sends && p.source === SAFETY_LINK && p.severity === 'critical' ? html`<small class="note" data-link-note>${tr('מצלצלת גם בלילה, אחרי {n} דקות בלי קשר.', { n: Math.round(p.after_s / 60) })}</small>` : nothing;
  }
  private whoSel(p: NotifyPolicy) {
    if (p.source === SAFETY_LINK) return this.linkTargets(p);
    const forced = FAILURE_SOURCES.includes(p.source);
    const eff = this.settings ? recipientsRuleFor(p, this.settings) : p.recipients.rule;
    const shown = forced ? eff : p.recipients.rule;
    return html`<sw-field><select class="inp sm" data-pol-who=${p.source} aria-label=${tr('מי מקבל')} ?disabled=${forced} @change=${(e: Event) => {
      const v = (e.target as HTMLSelectElement).value as NotifyPolicy['recipients']['rule'];
      if (v === 'users') {
        this.openPicker(p.source);
        (e.target as HTMLSelectElement).value = shown;
      } else this.patchPolicy(p.source, (x) => policyWithRule(x, v));
    }}>${(RULES.includes(shown) ? RULES : [...RULES, shown]).map((r) => html`<option value=${r} .selected=${shown === r}>${r === 'users' && p.recipients.rule === 'users' ? `${RECIPIENT_LABEL.users} (${p.recipients.user_ids?.length ?? 0})` : RECIPIENT_LABEL[r]}</option>`)}</select></sw-field>`;
  }
  private chans(p: NotifyPolicy) {
    const s = this.settings;
    const push = channelCell(p, 'webpush', s);
    const mail = channelCell(p, 'email', s);
    const app = channelCell(p, 'app', s);
    const wa = channelCell(p, 'whatsapp', s, this.wa); // NOTIFWA: editable; "unconfigured" while the channel's master switch is off
    const ann = channelCell(p, 'announce', s); // RESPONSE-HINTS-2480 (owner N58): spoken in the room the announcement settings name
    const unconfTitle: Partial<Record<Channel, string>> = { email: tr('הדוא"ל לא מוגדר'), whatsapp: tr('וואטסאפ כבוי') };
    const chip = (c: Channel, cell: ReturnType<typeof channelCell>, icon: string) => html`<button type="button" class=${classMap({ chip: true, unconf: cell.note === 'unconfigured' })} aria-pressed=${String(cell.on)} data-pol-ch=${`${p.source}:${c}`} title=${cell.note === 'unconfigured' ? unconfTitle[c] ?? '' : ''} @click=${() => this.patchPolicy(p.source, (x) => policyWithChannel(x, c, !cell.on))}>${nIcon(icon)}${CHANNEL_LABEL[c]}</button>`;
    return html`<span class="chs"><span class="chip lock" title=${tr('תמיד')}>${nIcon('inbox')}${CHANNEL_LABEL.inbox}</span>${chip('webpush', push, 'phone')}${chip('email', mail, 'mail')}${chip('app', app, 'phone')}${chip('whatsapp', wa, 'chat')}${chip('announce', ann, 'horn')}<span class="chip soon" role="img" title=${tr('Companion – בקרוב')} aria-label=${tr('Companion – בקרוב')}>${nIcon('phone')}</span></span>`;
  }
  private tog(on: boolean, attr: string, label: string, click: () => void, disabled = false) {
    // CR-CMP2-TOAST-2440 (06:CMP-2 step 2, owner O13 a): the shared sw-toggle instead of a hand-built track (switchPress: the model's value)
    return html`<sw-toggle .checked=${live(on)} label=${label} labelHidden ?disabled=${disabled} data-tog=${attr} @change=${switchPress(on, click)}></sw-toggle>`;
  }
  private polToggle(p: NotifyPolicy) {
    return html`<sw-toggle .checked=${live(p.enabled)} label=${tr('פעיל')} labelHidden data-pol-on=${p.source} @change=${switchPress(p.enabled, () => this.patchPolicy(p.source, (x) => ({ ...x, enabled: !x.enabled })))}></sw-toggle>`;
  }

  private renderSources() {
    // NN1: the recorder's own sources (recorder offline, recorder storage, camera lost) are not offered without an NVR
    const shown = cap('nvr') ? this.policies : this.policies.filter((p) => !needsNvrSource(p.source));
    const groups = matrixGroups(shown, [...SOURCE_CATALOG, ...REACH_SOURCES, ...TICKET_SOURCES, ...RFQ_SOURCES, ...MAINTENANCE_SOURCES, ...METER_SOURCES, ...NOTICE_SOURCES, ...BILL_SOURCES]); // NOTICEPUSH-295: the notice board's source (listed while that module is on); // CR-MAINT215 (maintenance, listed while that module is on); CR-038 / TKRFQ5: the tickets and RFQ sources (listed by the server only while the module is on)
    // SHIFT-FIXES-2820, ALERT-TYPES-ROWS-2850: an alert that this page has no controls for can still be marked for everybody, whatever its severity. Its name comes from the server
    const listed = new Set(groups.flatMap((g) => g.rows.map((x) => x.policy.source)));
    const bare = shown.filter((p) => !listed.has(p.source));
    const here = (g: MatrixGroup, locked: boolean) => bare.filter((p) => !!p.locked === locked && (groups.find((x) => x.category === p.category) ?? groups[groups.length - 1]) === g);
    const marks = (g: MatrixGroup) => here(g, false);
    // PASSWORD-CHANGE-2860: a notice that nobody turns off is shown, without a control
    const lockNote = html`<span class="locked">${nIcon('lock')}${tr('תמיד פעילה. אי אפשר לכבות אותה או לשנות מי מקבל.')}</span>`;
    const mark = (p: NotifyPolicy) => html`<shift-ring-mark key=${p.source} name=${p.label ?? p.source}></shift-ring-mark>`;
    const total = shown.length;
    const ruleOnly = (src: string) => src === 'rule.alert' || SOURCE_CATALOG.find((s) => s.key === src)?.rulesOnly === true;
    const s = this.settings as NotifySettings;
    let body: TemplateResult;
    if (!this.phone) {
      body = html`<div class="mxw"><table class="mx"><colgroup><col style="width:18%"><col style="width:6%"><col style="width:22%"><col style="width:16%"><col></colgroup>
        <thead><tr><th>${tr('מקור')}</th><th class="c">${tr('פעיל')}</th><th>${tr('חומרה')}</th><th>${tr('מי מקבל')}</th><th>${tr('ערוצים')}</th></tr></thead>
        <tbody>${groups.map((g: MatrixGroup) => html`<tr class="cat"><td colspan="5">${nIcon(g.icon)}${g.label}</td></tr>${g.rows.map(({ info, policy: p }) => html`<tr class=${p.enabled ? '' : 'off'} data-pol-row=${p.source}>
          <td class="keep"><span class="nm"><span class="ring">${nIcon(info.icon)}</span><b>${info.label}</b></span>${this.linkNote(p)}</td>
          <td class="c keep">${this.polToggle(p)}</td>
          <td>${ruleOnly(p.source) ? html`<span class="tag">${tr('לפי החוק')}</span>` : this.sevSeg(p.source, p.severity)}</td>
          <td>${this.whoSel(p)}<shift-ring-mark key=${p.source} name=${info.label}></shift-ring-mark></td><td>${this.chans(p)}</td></tr>`)}${marks(g).map((p) => html`<tr class="mark" data-mark-row=${p.source}>
          <td colspan="2"><span class="nm"><span class="ring">${nIcon(g.icon)}</span><b>${p.label ?? p.source}</b></span></td><td colspan="3">${mark(p)}</td></tr>`)}${here(g, true).map((p) => html`<tr class="fixed" data-lock-row=${p.source}>
          <td colspan="2"><span class="nm"><span class="ring">${nIcon(g.icon)}</span><b>${p.label ?? p.source}</b></span></td><td colspan="3">${lockNote}</td></tr>`)}`)}</tbody></table></div>`;
    } else {
      body = html`<div class="scards">${groups.map((g) => html`${g.rows.map(({ info, policy: p }) => html`<section class="glass scard ${p.enabled ? '' : 'off'}" data-pol-row=${p.source}>
        <div class="top"><span class="nm"><span class="ring">${nIcon(info.icon)}</span></span><b>${info.label}</b>${this.polToggle(p)}</div>${this.linkNote(p)}
        <div class="ln"><small>${tr('חומרה')}</small>${ruleOnly(p.source) ? html`<span class="tag">${tr('לפי החוק')}</span>` : this.sevSeg(p.source, p.severity)}</div>
        <div class="ln"><small>${tr('מי מקבל')}</small>${this.whoSel(p)}</div>
        <shift-ring-mark key=${p.source} name=${info.label}></shift-ring-mark>
        <div class="ln"><small>${tr('ערוצים')}</small>${this.chans(p)}</div></section>`)}${marks(g).map((p) => html`<section class="glass scard mark" data-mark-row=${p.source}>
        <div class="top"><span class="nm"><span class="ring">${nIcon(g.icon)}</span></span><b>${p.label ?? p.source}</b></div>${mark(p)}</section>`)}${here(g, true).map((p) => html`<section class="glass scard fixed" data-lock-row=${p.source}>
        <div class="top"><span class="nm"><span class="ring">${nIcon(g.icon)}</span></span><b>${p.label ?? p.source}</b></div>${lockNote}</section>`)}`)}</div>`;
    }
    return html`<section class="glass sec" data-set-section="sources" id="sec-sources"><header><h2>${nIcon('list')}${SECTIONS[0].label}</h2><div class="sp"><span class="tag soon">${nIcon('phone')}${tr('Companion – בקרוב')}</span><span class="tag" data-pol-count>${tr('{n} מתוך {total} פעילים', { n: enabledCount(this.policies), total })}</span></div></header>
      <div class="frow"><div class="l"><b>${tr('כשל בתזמון או באוטומציה מגיע אל')}</b></div><div class="r"><sw-segmented size="sm" label=${tr('כשל בתזמון או באוטומציה')} value=${s.failures_audience} @change=${(ev: CustomEvent<SegmentedChange>) => this.patchSettings({ failures_audience: ev.detail.value as FailuresAudience })}
        .options=${FAILURES_AUDIENCES.map((a: FailuresAudience) => ({ value: a, label: a === 'admins' ? tr('מנהלים') : tr('כל מי שרואה'), attrs: { 'data-failures-audience': a } }))}></sw-segmented></div></div>
      ${body}</section>`;
  }

  private renderQuiet() {
    const s = this.settings as NotifySettings;
    const q = s.quiet;
    const dis = !q.enabled;
    return html`<section class="glass sec" data-set-section="quiet" id="sec-quiet"><header><h2>${nIcon('moon')}${SECTIONS[1].label}</h2><div class="sp">${this.tog(q.enabled, 'quiet-on', tr('שעות שקט'), () => this.patchSettings({ quiet: { ...q, enabled: !q.enabled } }))}</div></header>
      <div class="frow ${dis ? 'dis' : ''}"><div class="l"><b>${tr('שעות')}</b></div><div class="r"><input class="inp sm ltr" type="time" lang=${dateInputLang()} data-quiet-from aria-label=${tr('מהשעה')} style="inline-size:112px" .value=${q.from} ?disabled=${dis} @change=${(e: Event) => this.setTime('from', (e.target as HTMLInputElement).value)} /><span>${tr('עד')}</span><input class="inp sm ltr" type="time" lang=${dateInputLang()} data-quiet-to aria-label=${tr('עד השעה')} style="inline-size:112px" .value=${q.to} ?disabled=${dis} @change=${(e: Event) => this.setTime('to', (e.target as HTMLInputElement).value)} /></div></div>
      ${this.invalid === 'quiet_invalid' ? html`<div class="errline" data-set-error>${NOTIFY_ERROR_LABEL.quiet_invalid}</div>` : nothing}
      <div class="frow ${dis ? 'dis' : ''}"><div class="l"><b>${tr('ימים')}</b></div><div class="r"><div class="days" role="group" aria-label=${tr('ימים')}>${WEEKDAYS.map((d: Weekday) => html`<button type="button" aria-pressed=${String(q.days.includes(d))} data-quiet-day=${d} ?disabled=${dis} @click=${() => this.patchSettings({ quiet: { ...q, days: toggleDay(q.days, d) } })}>${WEEKDAY_LETTER[d]}</button>`)}</div></div></div>
      <div class="frow ${dis ? 'dis' : ''}" style="align-items:flex-start"><div class="l"><b>${tr('מה עובר בשעות שקט')}</b></div></div>
      <table class="qmx ${dis ? 'dis' : ''}"><thead><tr><th>${tr('חומרה')}</th><th>${CHANNEL_LABEL.webpush}</th><th>${CHANNEL_LABEL.email}</th><th>${CHANNEL_LABEL.whatsapp}</th><th>Companion</th></tr></thead><tbody>${SEVERITIES.slice().reverse().map((sv) => html`<tr><td><span class="sv" style=${`--sev:var(--nt-sev-${sv})`}><i></i>${SEVERITY_LABEL[sv]}</span></td>
        ${(['webpush', 'email', 'whatsapp'] as const).map((c) => html`<td><button type="button" class="chk" role="checkbox" aria-checked=${String(s.pass_through[sv][c] ?? false)} aria-label=${`${SEVERITY_LABEL[sv]} · ${CHANNEL_LABEL[c]}`} data-pass=${`${sv}:${c}`} ?disabled=${dis} @click=${() => this.patchSettings({ pass_through: togglePass(s.pass_through, sv, c) })}>${nIcon('check')}</button></td>`)}
        <td><button type="button" class="chk" role="checkbox" aria-checked=${String(s.pass_through[sv].ha_mobile)} aria-label=${tr('Companion – בקרוב')} disabled>${nIcon('check')}</button></td></tr>`)}</tbody></table></section>
      <section class="glass sec" data-set-section="quiet-windows" id="sec-quiet-windows"><header><h2>${nIcon('moon')}${qwt('title')}</h2></header><system-quiet-windows></system-quiet-windows></section>`;
  }
  private setTime(which: 'from' | 'to', value: string) {
    if (!this.settings || !Number.isFinite(hhmmToMin(value))) return;
    this.patchSettings({ quiet: { ...this.settings.quiet, [which]: value } });
  }

  private renderEsc() {
    const s = this.settings as NotifySettings;
    const e = s.escalation;
    const dis = !e.enabled;
    const users = e.to !== 'managers';
    const set = (patch: Partial<EscalationSettings>) => this.patchSettings({ escalation: { ...e, ...patch } });
    const lines = escalationLines(e, 14 * 60 + 2, this.nameOf);
    return html`<shift-escalation><section class="glass sec" data-set-section="esc" id="sec-esc"><header><h2>${nIcon('escal')}${SECTIONS[2].label}</h2><div class="sp">${this.tog(e.enabled, 'esc-on', tr('הסלמה'), () => set({ enabled: !e.enabled }))}</div></header>
      <div class="frow ${dis ? 'dis' : ''}"><div class="l"><b>${tr('אחרי')}</b><small>${tr('קריטי בלי אישור')}</small></div><div class="r"><span class="stp"><button type="button" data-esc-step="-1" aria-label=${tr('פחות')} @click=${() => this.patchSettings({ escalation: stepAfterMin(e, -1) })}>${nIcon('minus')}</button><span class="vv" data-esc-min><span class="n">${e.after_min}</span><small>${tr('דק׳')}</small></span><button type="button" data-esc-step="1" aria-label=${tr('יותר')} @click=${() => this.patchSettings({ escalation: stepAfterMin(e, 1) })}>${nIcon('plus')}</button></span></div></div>
      <div class="frow ${dis ? 'dis' : ''}"><div class="l"><b>${tr('שלבים')}</b></div><div class="r"><sw-segmented size="sm" label=${tr('שלבים')} value=${String(e.steps)} @change=${(ev: CustomEvent<SegmentedChange>) => set({ steps: Number(ev.detail.value) })}
        .options=${[1, 2, 3].map((v) => ({ value: String(v), label: String(v), attrs: { 'data-esc-steps': String(v) } }))}></sw-segmented></div></div>
      <div class="frow ${dis ? 'dis' : ''}"><div class="l"><b>${tr('אל')}</b></div><div class="r"><sw-segmented size="sm" label=${tr('אל')} value=${users ? 'users' : 'managers'} @change=${(ev: CustomEvent<SegmentedChange>) => (ev.detail.value === 'users' ? this.openPicker('esc') : set({ to: 'managers' }))}
        .options=${[{ value: 'managers', label: tr('מנהלי התראות'), attrs: { 'data-esc-to': 'managers' } }, { value: 'users', label: tr('משתמשים נבחרים'), attrs: { 'data-esc-to': 'users' } }]}></sw-segmented>${users ? html`<span class="tag" data-esc-names>${this.nameOf(e.to)}</span>` : nothing}</div></div>
      <div class="frow ${dis ? 'dis' : ''}"><div class="l"><b>${tr('נעצרת באישור')}</b></div><div class="r"><span class="tag ok">${nIcon('lock')}${tr('תמיד')}</span></div></div>
      ${this.invalid === 'escalation_invalid' ? html`<div class="errline" data-set-error>${NOTIFY_ERROR_LABEL.escalation_invalid}</div>` : nothing}
      <div class="escprev ${dis ? 'dis' : ''}" data-esc-preview><div class="tl">${lines.map((l) => html`<div class="ev ${l.kind}"><span class="t">${l.clock}</span><span class="d"><i></i></span><span class="b"><b>${l.title}</b><small>${l.sub}</small></span></div>`)}</div></div></section></shift-escalation>`;
  }

  private lockPhone(level: LockscreenLevel, sel: boolean) {
    const cards = lockPreview(level, this.tz);
    return html`<div class=${classMap({ lphone: true, sel })} data-lock-phone=${level} data-lock-selected=${String(sel)}><span class="notch"></span><span class="llabel">${nIcon('lock')}${LOCKSCREEN_LABEL[level]}</span>
      <div class="ltime n">14:10</div><div class="ldate">${tr('יום רביעי, 1 באוקטובר')}</div>
      <div class="lcards">${(level === 'generic' ? cards.slice(0, 1) : cards).map((c) => html`<div class="pushcard" data-push-card><div class="ph"><span class="app">S</span>Arx<span class="ago">${c.ago}</span></div><b>${c.title}</b><p>${c.body}</p>
        <div class="acts">${c.actions.map((a) => html`<span class=${a.id === 'open_door' ? 'door' : ''}>${nIcon(a.id === 'open' ? 'open' : a.id === 'ack' ? 'checkAll' : a.id === 'snooze' ? 'snooze' : 'doorOpen')}${a.label}</span>`)}</div></div>`)}</div></div>`;
  }
  private renderLock() {
    const s = this.settings as NotifySettings;
    return html`<section class="glass sec" data-set-section="lock" id="sec-lock"><header><h2>${nIcon('lock')}${SECTIONS[3].label}</h2></header>
      <div class="frow"><div class="l"><b>${tr('רמת פירוט')}</b></div><div class="r"><sw-segmented label=${tr('רמת פירוט')} value=${s.lockscreen} @change=${(ev: CustomEvent<SegmentedChange>) => this.patchSettings({ lockscreen: ev.detail.value as LockscreenLevel })}
        .options=${LOCKSCREEN_LEVELS.map((l) => ({ value: l, label: LOCKSCREEN_LABEL[l], attrs: { 'data-lock-level': l } }))}></sw-segmented></div></div>
      <div class="lockrow" data-lock-preview>${(['generic', 'type_place', 'full'] as LockscreenLevel[]).map((l) => this.lockPhone(l, s.lockscreen === l))}</div>
      <div class="frow dis"><div class="l"><b>${tr('תמונה מהמצלמה בהתראה')}</b><small>${tr('התמונה נפתחת רק בתוך Arx')}</small></div><div class="r"><span class="tag soon">${tr('בקרוב')}</span>${this.tog(false, 'image-in-push', tr('תמונה בהתראה'), () => undefined, true)}</div></div>
      <div class="frow dis"><div class="l"><b>${tr('צליל קריטי שעוקף "נא לא להפריע"')}</b><small>${tr('בטיחות בלבד · טלפוני Companion')}</small></div><div class="r"><span class="tag soon">${tr('בקרוב')}</span>${this.tog(s.companion.critical_sound_safety, 'critical-sound', tr('צליל קריטי'), () => undefined, true)}</div></div></section>`;
  }

  private renderKeep() {
    const s = this.settings as NotifySettings;
    return html`<section class="glass sec" data-set-section="keep" id="sec-keep"><header><h2>${nIcon('calendar')}${SECTIONS[4].label}</h2></header>
      <div class="frow"><div class="l"><b>${tr('התראות')}</b></div><div class="r"><sw-segmented size="sm" label=${tr('שמירת התראות')} value=${String(s.retention_days)} @change=${(ev: CustomEvent<SegmentedChange>) => this.patchSettings({ retention_days: Number(ev.detail.value) as RetentionDays })}
        .options=${RETENTION_CHOICES.map((v: RetentionDays) => ({ value: String(v), label: String(v), attrs: { 'data-keep': String(v) } }))}></sw-segmented><span>${tr('ימים')}</span></div></div>
      <div class="frow"><div class="l"><b>${tr('יומן מסירה')}</b></div><div class="r"><span class="tag">${countHtml(s.deliveries_retention_days, tr('ימים'), (v) => html`<span class="n">${v}</span>`)}</span></div></div></section>`;
  }

  private renderMail() {
    const s = this.settings as NotifySettings;
    const m = this.mail;
    const e = s.email;
    const set = (patch: Partial<MailDraft>) => this.setMail({ ...this.mail, ...patch });
    const head = this.mailResult
      ? this.mailResult.ok ? html`<span class="tag ok" data-mail-result="ok">${nIcon('check')}${mailResultText(this.mailResult)}</span>` : html`<span class="tag bad" data-mail-result="bad">${nIcon('warning')}${mailResultText(this.mailResult)}</span>`
      : e.last_test ? html`<span class="tag ${e.last_test.ok ? 'ok' : 'bad'}" data-mail-last>${nIcon(e.last_test.ok ? 'check' : 'warning')}${e.last_test.ok ? `${tr('נבדק {time}', { time: clockText(e.last_test.at, this.tz) })} · ${tr('תקין')}` : `${tr('הבדיקה נכשלה')} · ${e.last_test.detail}`}</span>`
      : html`<span class="tag" data-mail-last>${e.configured ? tr('לא נבדק') : tr('לא מוגדר')}</span>`;
    return html`<section class="glass sec" data-set-section="mail" id="sec-mail"><header><h2>${nIcon('mail')}${SECTIONS[5].label}</h2><div class="sp">${head}</div></header>
      ${this.mailForm ? this.mailMeanwhile(this.mailForm) : nothing}
      <div class="fgrid">
        <label>${tr('שרת')}<input class="inp ltr" data-mail-host .value=${m.host} @input=${(ev: Event) => set({ host: (ev.target as HTMLInputElement).value })} /></label>
        <label>${tr('פורט')}<input class="inp ltr" inputmode="numeric" data-mail-port .value=${m.port} @input=${(ev: Event) => set({ port: (ev.target as HTMLInputElement).value })} /></label>
        <label>${tr('אבטחה')}<sw-field><select class="inp" data-mail-security @change=${(ev: Event) => set({ security: (ev.target as HTMLSelectElement).value as EmailSecurity })}>${(['starttls', 'tls', 'none'] as EmailSecurity[]).map((v) => html`<option value=${v} .selected=${m.security === v}>${v === 'none' ? tr('ללא') : v === 'tls' ? 'TLS' : 'STARTTLS'}</option>`)}</select></sw-field></label>
        <label>${tr('משתמש')}<input class="inp ltr" data-mail-user .value=${m.user} @input=${(ev: Event) => set({ user: (ev.target as HTMLInputElement).value })} /></label>
        <label>${tr('סיסמה')}<span style="display:flex;gap:8px"><input class="inp ltr" type="password" autocomplete="new-password" data-mail-password style="flex:1" .value=${m.pwEdit ? m.password : '••••••••••'} ?readonly=${!m.pwEdit} @input=${(ev: Event) => set({ password: (ev.target as HTMLInputElement).value })} />${e.password_set && !m.pwEdit ? html`<button type="button" class="btn quiet sm" data-mail-pw-change @click=${() => set({ pwEdit: true, password: '' })}>${tr('החלפה')}</button>` : nothing}</span></label>
        <label>${tr('מאת')}<input class="inp ltr" data-mail-from .value=${m.from} @input=${(ev: Event) => set({ from: (ev.target as HTMLInputElement).value })} /></label>
        <div class="w2"><label>${tr('נמענים')}<input class="inp ltr" data-mail-recipients aria-describedby="mail-recipients-note" .value=${m.recipients} @input=${(ev: Event) => set({ recipients: (ev.target as HTMLInputElement).value })} /></label><small id="mail-recipients-note" data-mail-recipients-note>${mailGetsLines(m, e).map((line) => html`<div>${line}</div>`)}</small></div>
        <label class="w2">${tr('כתובת Arx לקישור')}<input class="inp ltr" data-mail-linkbase placeholder="https://" .value=${m.linkBase} @input=${(ev: Event) => set({ linkBase: (ev.target as HTMLInputElement).value })} /></label>
      </div>
      ${parseRecipients(m.waiting).map((a) => this.renderMailWaiting(a))}
      <div class="frow"><div class="l"><b>${tr('לפי ההרשאות של המשתמש')}</b><small>${tr('כתובת של משתמש ב־Arx מקבלת רק התראות שפתוחות לו')}</small></div><div class="r">${this.tog(m.byPerson, 'mail-by-person', tr('לפי ההרשאות של המשתמש'), () => set({ byPerson: !m.byPerson }))}</div></div>
      ${this.mailError ? html`<div class="errline" data-mail-error role="alert">${this.mailError}</div>` : nothing}
      <div class="frow mailfoot"><button type="button" class="btn quiet" data-mail-test ?disabled=${this.mailBusy !== null || !e.configured} @click=${() => void this.testMail()}>${nIcon(this.mailBusy === 'test' ? 'refresh' : 'send')}${this.mailBusy === 'test' ? tr('שולח…') : tr('שליחת בדיקה')}</button><button type="button" class="btn primary" data-mail-save ?disabled=${this.mailBusy !== null || !!this.mailForm?.both.length} @click=${() => void this.saveMail()}>${tr('שמירה')}</button></div></section>`;
  }

  /** RESTORE-KEEPS-REMOVED-2810: an address of a backup, that may have been taken off since. */
  private renderMailWaiting(address: string) {
    const shown = ltrIsolate(address);
    const done = (approved: boolean) => {
      this.setMail(mailWaitingDone(this.mail, address, approved));
      this.renderRoot.querySelector<HTMLElement>('[data-mail-recipients]')?.focus();
    };
    return html`<div class="frow" data-mail-waiting=${address}><div class="l"><b style="overflow-wrap:anywhere">${shown}</b><small>${tr('חזרה מהגיבוי ומחכה לאישור. עד אז לא נשלחות אליה התראות.')}</small></div>
      <div class="r"><button type="button" class="btn quiet sm" data-mail-waiting-off aria-label=${tr('הסרת הכתובת {address}', { address: shown })} @click=${() => done(false)}>${tr('הסרה')}</button><button type="button" class="btn sm" data-mail-waiting-ok aria-label=${tr('אישור הכתובת {address}', { address: shown })} @click=${() => done(true)}>${tr('אישור הכתובת')}</button></div></div>`;
  }

  /** NOTIFWA: the WhatsApp section is its own element (the module's look is being redesigned); this screen only places it and refreshes the chips after a save. */
  private renderWa() {
    return html`<div data-set-section="wa" id="sec-wa"><notify-whatsapp-section section-id="wa-inner" @notify-saved=${(e: CustomEvent<{ text: string }>) => {
      this.say(e.detail.text);
      void waNotify().view().then((v) => (this.wa = v)).catch(() => undefined);
      this.renderRoot.querySelectorAll('notify-whatsapp-mine').forEach((el) => el.reload());
    }}></notify-whatsapp-section></div>`;
  }

  private renderChannels() {
    const s = this.settings as NotifySettings;
    const push = channelStatus('webpush', s, this.devices);
    const mail = channelStatus('email', s, this.devices);
    const wa = channelStatus('whatsapp', s, this.devices, this.wa ? { enabled: this.wa.enabled, mapped: this.wa.account.mapped } : null);
    const ann = announceStatus(this.policies);
    const pill = (state: string, text: string) => html`<span class="tag ${state === 'on' || state === 'always' ? 'ok' : state === 'soon' ? 'soon' : ''}">${state === 'on' || state === 'always' ? tr('פעיל') : text}</span>`;
    return html`<section class="glass sec" data-set-section="chan" id="sec-chan"><header><h2>${nIcon('phone')}${SECTIONS[7].label}</h2></header>
      <div class="frow"><div class="l"><b>${tr('מרכז ההתראות במחשב')}</b></div><div class="r"><sw-segmented size="sm" label=${tr('מרכז ההתראות במחשב')} value=${s.center_layout} @change=${(ev: CustomEvent<SegmentedChange>) => this.patchSettings({ center_layout: ev.detail.value as CenterLayout })}
        .options=${CENTER_LAYOUTS.map((l: CenterLayout) => ({ value: l, label: CENTER_LAYOUT_LABEL[l], attrs: { 'data-layout': l } }))}></sw-segmented></div></div>
      <div class="chgrid">
        <div class="chc" data-channel="inbox"><span class="ring">${nIcon('inbox')}</span><b>${tr('מרכז ההתראות')}</b><small>${tr('פעיל תמיד · לכל המשתמשים')}</small>${pill('always', '')}</div>
        <div class="chc" data-channel="webpush"><span class="ring">${nIcon('phone')}</span><b>${tr('דחיפה (Arx)')}</b><small>${push.state === 'on' ? tr('{n} מכשירים רשומים אצלך', { n: this.devices }) : push.text}</small>${pill(push.state, push.text)}</div>
        <div class="chc" data-channel="email"><span class="ring">${nIcon('mail')}</span><b>${tr('דוא"ל')}</b><small>${mail.state === 'on' ? tr('תקלות מערכת וגיבויים') : tr('לא מוגדר')}</small>${pill(mail.state, mail.text)}</div>
        <div class="chc" data-channel="app"><span class="ring">${nIcon('phone')}</span><b>${tr('אפליקציה לנייד')}</b><small>${tr('לפי המכשירים שנרשמו באפליקציה · שעות השקט כמו דחיפה')}</small>${pill('on', '')}</div>
        <div class="chc soon" data-channel="ha_mobile"><span class="ring">${nIcon('phone')}</span><b>Companion</b><small>${tr('טלפונים לפי משתמש')}</small><span class="tag soon">${tr('בקרוב')}</span></div>
        <div class="chc" data-channel="whatsapp"><span class="ring">${nIcon('chat')}</span><b>WhatsApp</b><small>${wa.text}</small>${pill(wa.state, wa.text)}</div>
        <div class="chc" data-channel="announce"><span class="ring">${nIcon('horn')}</span><b>${CHANNEL_LABEL.announce}</b><small>${ann.state === 'on' ? ann.text : tr('נשמעת ברמקול שנבחר בהגדרות ההכרזות')}</small>${pill(ann.state, ann.text)}</div>
      </div>
      <div class="devbox"><arx-notifications-settings devices-only embedded></arx-notifications-settings><notify-whatsapp-mine></notify-whatsapp-mine></div></section>`;
  }

  private renderLog() {
    const cards = failurePanel(this.stats);
    const list = logRows(this.log, this.onlyFailed);
    const fails = failedCount(this.log);
    return html`<section class="glass sec" data-set-section="log" id="sec-log"><header><h2>${nIcon('inbox')}${SECTIONS[8].label}</h2><div class="sp"><span class="tag" data-log-window>${s14()}</span><sw-segmented size="sm" label=${tr('סינון היומן')} value=${this.onlyFailed ? 'failed' : 'all'} @change=${(ev: CustomEvent<SegmentedChange>) => (this.onlyFailed = ev.detail.value === 'failed')}
        .options=${[{ value: 'all', label: tr('הכל'), attrs: { 'data-log-filter': 'all' } }, { value: 'failed', label: tr('רק כשלים'), count: fails || undefined, attrs: { 'data-log-filter': 'failed' } }]}></sw-segmented></div></header>
      <div class="fails" data-fail-panel>${cards.map((c) => html`<div class="fstat ${c.tone}" data-fail-card=${c.channel}><span class="ch">${c.label} · ${tr('24 שעות')}</span><b class="n">${c.failed > 0 ? c.failed : c.sent}</b><small>${c.failed > 0 ? tr('נכשלו') : tr('נשלחו')}${c.skipped ? ` · ${tr('{n} התראות לא נשלחו', { n: c.skipped })}` : ''}</small></div>`)}</div>
      <sw-table static-rows data-log-table .columns=${this.logColumns() as unknown as TableColumn[]} .rows=${list as unknown as Record<string, unknown>[]}
        .rowAttrs=${(d: Record<string, unknown>) => ({ 'data-log-row': String(d.id), 'data-log-status': String(d.status) })}><div slot="empty" class="lg-empty" data-log-empty>${tr('אין רשומות')}</div></sw-table></section>`;
  }

  /** CR-CMP2-TABLES-REST-2470 (owner N10): the delivery log on the shared table - when (relative), the notification, the person, the
   * channel (its name: the module's pictograms are styled by the screen and do not reach the table), the outcome chip in the shared tones, the reason. */
  private logColumns(): TableColumn<Delivery>[] {
    const reason = (d: Delivery) => deliveryReasonText(d.reason, d.channel) || '—';
    const title = (d: Delivery) => this.titles[d.notification_id] ?? '—';
    return [
      { key: 'at', label: tr('שעה'), kind: 'muted', render: (d) => relativeTime(d.at, this.now, this.tz) },
      { key: 'title', label: tr('התראה'), kind: 'truncate', cellTitle: title, render: title },
      { key: 'user', label: tr('משתמש'), render: (d) => d.user_display },
      { key: 'channel', label: tr('ערוץ'), render: (d) => CHANNEL_LABEL[d.channel] },
      { key: 'status', label: tr('מצב'), kind: 'status', render: (d) => html`<span class="chip" data-tone=${STATUS_TONE[d.status] ?? nothing}>${DELIVERY_STATUS_LABEL[d.status]}</span>` },
      { key: 'reason', label: tr('סיבה'), kind: 'truncate', cellTitle: reason, render: reason },
    ];
  }

  private renderPicker() {
    const p = this.picker;
    if (!p) return nothing;
    const users = this.users;
    return html`<sw-dialog open heading=${tr('משתמשים נבחרים')} data-user-picker @close=${() => (this.picker = null)}>
      ${users && users.length
        ? html`<div class="pick" role="group">${users.map((u) => html`<button type="button" role="checkbox" aria-checked=${String(p.selected.includes(u.id))} data-pick=${u.id} @click=${() => (this.picker = { ...p, selected: p.selected.includes(u.id) ? p.selected.filter((x) => x !== u.id) : [...p.selected, u.id] })}><span class="chk" aria-hidden="true" data-on=${String(p.selected.includes(u.id))} style=${p.selected.includes(u.id) ? 'background:var(--dv-accent);border-color:transparent' : ''}>${nIcon('check')}</span>${u.name}</button>`)}</div>`
        : html`<div class="errline">${tr('רשימת המשתמשים לא זמינה')}</div>`}
      <button slot="footer" type="button" class="btn quiet" @click=${() => (this.picker = null)}>${tr('ביטול')}</button>
      <button slot="footer" type="button" class="btn primary" data-pick-save ?disabled=${!p.selected.length} @click=${() => this.savePicker()}>${tr('שמירה')}</button>
    </sw-dialog>`;
  }

  private renderBody() {
    if (this.phase === 'loading') return html`<div class="skbox" data-set-state="loading" aria-busy="true"><span class="skl"></span><span class="skl"></span><span class="skl"></span></div>`;
    if (this.phase === 'error') return html`<div class="errbar" role="alert" data-set-state="error">${nIcon('warning')}<span>${this.error || tr('לא ניתן לטעון את ההגדרות')}</span><button type="button" class="btn sm" data-set-retry @click=${() => void this.load()}>${nIcon('refresh')}${tr('נסה שוב')}</button></div>`;
    if (this.phase === 'user') return html`<div class="secs" data-set-state="user"><section class="glass sec"><arx-notifications-settings devices-only embedded></arx-notifications-settings><notify-whatsapp-mine></notify-whatsapp-mine></section></div>`;
    const sections: Record<SecId, () => TemplateResult> = { sources: () => this.renderSources(), quiet: () => this.renderQuiet(), esc: () => this.renderEsc(), lock: () => this.renderLock(), keep: () => this.renderKeep(), mail: () => this.renderMail(), wa: () => this.renderWa(), chan: () => this.renderChannels(), log: () => this.renderLog() };
    // AUDIT30-I6 (#18, owner Q11 option a): the existing sections are underline tabs (the product's sw-tabs) above one section
    return html`<div class="set" data-set-state="ready"><sw-tabs variant="underline" class="settabs" data-set-tabs group-label=${tr('מדורים')} panel="set-panel" .items=${SECTIONS.map((x) => ({ id: x.id, label: x.label }))} .active=${this.sec} @change=${(e: CustomEvent<{ id: string }>) => this.setSec(e.detail.id)}></sw-tabs>
      <div class="secs" id="set-panel" data-set-panel=${this.sec}>${sections[this.sec]()}</div></div>`;
  }

  render() {
    return html`<sw-page class="page" heading=${tr('התראות')} crumbs=${tr('מערכת')} data-notify-settings data-phase=${this.phase}>
      ${this.renderBody()}
    </sw-page>
    ${this.renderPicker()}
    ${this.toast ? html`<div class="toast ${this.toast.bad ? 'bad' : ''}" role="status" data-set-toast ${liftRef() /* DIALOG-TOPLAYER-2381: above an open sw-dialog */}>${nIcon(this.toast.bad ? 'warning' : 'check')}${this.toast.text}</div>` : nothing}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'system-notifications': SystemNotifications;
  }
}

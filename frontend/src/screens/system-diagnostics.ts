import { t } from '../i18n/he';
import { LitElement, html, css, nothing } from 'lit';
import { html as shtml, unsafeStatic } from 'lit/static-html.js';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-page';
import '../components/sw-card';
import '../components/sw-badge';
import '../components/sw-button';
import '../components/sw-tabs';
import '../components/sw-field';
import '../components/sw-toggle';
import '../components/sw-icon';
import '../components/sw-state-panel';
import { ReadBack } from '../components/read-back';
import { isApi, nvrLess, onRemote, LOCAL_ONLY_GENERIC } from '../api/session';
import { getSettings, listSessions, listStreams, patchSettings, type AndroidDownloadStatus, type MediaStream, type ProductSettings } from '../api/media';
import { invalidateSettings } from '../api/prefs';
import { h265MemorySummary, primeH265Support, readH265Memory, resetH265Failures, type H265Report } from '../api/h265-support'; // H265-FIRST-2640: the media view's "H.265 במכשיר הזה" row
import { describeError, get } from '../api/client';
import { loadOnboardingDismissal, onboardingLoaded } from '../api/onboarding'; // DOCS-ONBOARDING-2530: the support tab's getting-started card
import { navigate, parseRoute, replaceRoute } from '../router';
import { settingsStyles } from '../styles/settings';
import { TabsModeController, settingsNavOf } from '../shell/tabs-mode';
import { bridgePairing, haStatus, fmtTime, installBridge, regenHint, regenMessage, type BridgePairing } from '../api/ha-bridge';
import type { HaIntegrationStatus, HaStatus } from '../api/ha';
import '../components/sw-kpi';
import { TILE_LAYOUT_LABEL, TILE_LAYOUTS, resolveTileLayout, setInstallationTileLayout, setTileLayoutOverride, tileLayoutOverride, type TileLayoutSetting } from '../api/tile-layout';
import { LONG_LISTS, LONG_LISTS_DEFAULT, type LongLists } from '../api/screen-display';
import { isLongLists, setLongListsMode } from '../api/long-lists';
import type { BackupEntry, FailedCopy, StoppedRestore, MeterBackupSetting, PaymentsLost } from '../api/backup';
import { STATUS_LABEL, healthReport, healthSummary, type HealthReport, type HealthSummary } from '../api/health';
import { applyWiskeyUi, applyWiskeyHidden, applySnapshotHidden } from '../shell/nav';
import { getSkinsStatus, type SkinsStatus, type SkinsTestResult } from '../api/skins';
import { setGlassScheme } from './devices-style';
import './system-nav-size'; // UI round 1b: הגדרות › כללי › גודל הניווט
import './system-design'; // design foundation: הגדרות › כללי › מראה המערכת (skin, light / dark)
import './system-look'; // Bubble foundation: הגדרות › כללי › מראה (the look dials)
import './system-mobile-options'; // owner 2026-09-30: הגדרות › כללי › אפשרויות נייד
import './system-xs-options'; // 2.29.0: הגדרות › כללי › חתך הבניין והמפה הסינופטית
import './system-brand-logos'; // LOGOS-295: הגדרות › כללי › מראה המערכת › לוגו ושם המערכת (company logo, size, dark background, tab title)
import './system-brand-installer'; // WHITELABEL097-295: הגדרות › כללי › מראה המערכת › מיתוג מתקין (default off)
import './system-brand-colors';// 2.4.4: הגדרות › כללי › צבעי המותג (accent, switch-on colour)
import {
  ACCESS_LAYOUT_KEY,
  ACCESS_TAB,
  VOICE_TAB,
  isCardsLayout,
  FOLD_SUMMARY_EVENT,
  parseAccessLayout,
  parseCard,
  tabOfCard,
  type AccessCardId,
  type AccessLayout,
  type FoldSummaryDetail,
  type CallScreensState,
} from '../access-control/settings-cards-logic';
import { sct } from '../i18n/settings-cards';
import { tr } from '../i18n/msg/system-a';
import { loadPushHelp } from '../components/recorder-push-help-lazy';
import { pushHelpParam, type PushHelpTarget } from '../components/recorder-alert-link-logic';
import { loadTree } from '../api/catalog';
import type { Site } from '../api/types';
import { SkinController } from '../design/skin';
import { BUBBLE_SCREENS_ENABLED } from '../design/skins'; // BUBBLECLEAN-297: the Look dials card is bubble-only, hidden while the skin is frozen
import { bubbleChrome } from '../styles/bubble-chrome';
import { syncDisconnectedText } from '../api/ha-sync-status';
import type { QualityMode } from '../map/quality-ladder';
import { loadOwnMode } from '../api/plan-quality';
import type { SiteLocation } from '../api/plan-view';
import { timeText } from '../api/day-format';
import { ToastController } from '../components/toast-controller';
import { canOpen } from '../shell/can-open';

/** CR-008 D7: GET /health `video_codecs` - how many main / sub streams play over WebRTC (from the last discovery). */
interface VideoCodecs {
  cameras: number;
  checked: number;
  main: { ok: number; no: number; unknown: number };
  sub: { ok: number; no: number; unknown: number };
  checked_at: string | null;
}

/** WISKEY-ADOPT-2272 review L9: "install / update" also stages WisKey's native component when the automatic installation is on, and then
 *  requests ONE Home Assistant restart - the button says so (text only). */
export const BRIDGE_INSTALL_RESTART_WARNING = tr('כשהתקנת WisKey האוטומטית פעילה, "התקן / עדכן" עלול להפעיל מחדש את Home Assistant');

/** SET-polish: one line under the page title per sub-tab - what the tab is about, as the title now names the tab. */
const TAB_SUB: Record<string, string> = {
  general: tr('המראה של המערכת, הניווט, הזמן והאינטגרציות'),
  tabs: tr('אילו לשוניות מוצגות בכל אזור, באיזה סדר ובאיזה סגנון'),
  media: tr('תעבורת וידאו, קיר המצלמות, מסך הפתיחה, מכסות ושמירת נתונים'),
  map: tr('איך מפות הקומה נפתחות ומה מוצג בסרגל המפלסים'),
  buildings: tr('איזה שם במערכת הבית שייך לאיזה בניין אצלנו, ותצוגת ריבוי הבניינים'),
  ha: tr('החיבור לתשתית, הגשר והצימוד שלו'),
  'access-control': tr('אילו מסכי WisKey מוטמעים ואילו נבנו כאן'),
  devices: tr('המראה של מסכי החשמל וההתקנים לכל המשתמשים'),
  remote: tr('כניסה מרחוק, אימות, הכניסות הפעילות והווידאו מבחוץ'),
  mobile: tr('שיתוף הנתונים של אפליקציית הטלפון ומדיניות החיישנים'),
  health: tr('מצב נפרד לכל רכיב, הבדיקות ותור העבודות'),
  backup: tr('גיבויים של הפרויקט, העלאה, שחזור וגיבוי אוטומטי'),
  support: tr('תחילת עבודה, גרסאות, יומן מצונזר ודיווח על תקלה'), // DOCS-ONBOARDING-2530
};

/** UXFIX-NAV-295: the settings' own first page is "מראה ותצוגה" - "כללי" is the label of the settings strip one level up (shell/nav.ts), so the strip, the
 * page title and this list each carry a different name. */
const TABS = [
  { id: 'general', label: tr('מראה ותצוגה') },
  { id: 'tabs', label: tr('לשוניות') }, // 2026-09-30: which tabs each navigation section shows and in which order (ui.tabs)
  { id: 'media', label: tr('וידאו ומדיה') },
  { id: 'map', label: tr('מפה') },
  { id: 'buildings', label: tr('בניינים ומיפוי') }, // MAPPING-ASSIST-2330: the multi-building switch and the mapping assistant
  { id: 'ha', label: tr('גשר Arx') },
  { id: 'access-control', label: tr('מתגי מסכי כניסה') },
  { id: 'devices', label: tr('חשמל והתקנים') },
  { id: 'remote', label: tr('גישה מרחוק') },
  { id: 'mobile', label: tr('אפליקציה לנייד') }, // CR-027: the phone app's data sharing, the employee notice, the required-sensors policy
  { id: 'health', label: tr('בריאות ועבודות') },
  { id: 'backup', label: tr('גיבוי ושחזור') },
  { id: 'support', label: tr('תמיכה') },
];

/** SETTINGS-INTERCOM-CARDS-2401: the sub-tabs as drawn - layout b (`access.settings_layout` = tabs) adds "הכרזות וקול" right after
 * "מתגי מסכי כניסה"; the other layouts keep the list above. */
function tabsFor(layout: AccessLayout): { id: string; label: string }[] {
  if (layout !== 'tabs') return TABS;
  const i = TABS.findIndex((x) => x.id === ACCESS_TAB);
  return [...TABS.slice(0, i + 1), { id: VOICE_TAB, label: sct().voiceTab }, ...TABS.slice(i + 1)];
}

/**
 * CR-DIAG-TABS-2440 (review 06:BUNDLE-2, the chunk seam of 06:STRUCT-1): the cards that only one tab draws are no longer imported by this
 * module - opening any settings tab downloaded all of them (35 side-effect imports, a 664 KB chunk). Each tab's cards are a module of
 * their own (screens/system-diagnostics-<tab>.ts, imports only), fetched when the tab is first opened; the tab's body is drawn once the
 * chunk landed, so no card is ever upgraded in place (the GATE2342 rule of shell/lazy-screens.ts). "מראה ותצוגה" (general), "גשר Arx"
 * and "תמיכה" need no chunk: the first page's cards stay static imports of this module.
 * SETTINGS-SPLIT-2640: the rows of each tab with a chunk now come with it too - the chunk module imports the tab's view
 * (screens/system-diagnostics-<tab>-view.ts), which registers the tab's body in `SystemDiagnostics.tabViews`. "מראה ותצוגה" and "גשר Arx"
 * stay here (no chunk).
 */
type TabChunk = () => Promise<unknown>;
const accessCards: TabChunk = () => import('./system-diagnostics-access');
export const TAB_CHUNKS: Readonly<Record<string, TabChunk>> = {
  tabs: () => import('./system-diagnostics-tabs'),
  media: () => import('./system-diagnostics-media'),
  map: () => import('./system-diagnostics-map'),
  buildings: () => import('./system-diagnostics-buildings'),
  [ACCESS_TAB]: accessCards,
  [VOICE_TAB]: accessCards, // layout b's second tab draws cards of the same set
  devices: () => import('./system-diagnostics-devices'),
  remote: () => import('./system-diagnostics-remote'),
  mobile: () => import('./system-diagnostics-mobile'),
  health: () => import('./system-diagnostics-health'),
  backup: () => import('./system-diagnostics-backup'),
  support: () => import('./system-diagnostics-support'), // DOCS-ONBOARDING-2530: the log export on the support tab
};

/** SC28 — system settings (board 3 screen 23): underline tabs, label / control rows; the media tab is live against the backend.
 * SETTINGS-SPLIT-2640: the members the tab views read or call (screens/system-diagnostics-<tab>-view.ts) are not `private`; nothing
 * but this screen and its views uses them. */
@customElement('system-diagnostics')
export class SystemDiagnostics extends LitElement {
  /** SETTINGS-SPLIT-2640: the body of a tab with a chunk of its own, keyed by tab id - set by the tab's view module when the chunk lands. */
  static readonly tabViews: Partial<Record<string, (h: SystemDiagnostics) => unknown>> = {};
  /** 0.1.157: the bubble skin's chrome keys on the host's data-skin (styles/bubble-chrome.ts). */
  readonly bubbleSkin = new SkinController(this);
  /** 0.1.157: the settings sub-tabs (11) follow the tabs mode and the dropdown style of the settings group like every other tab row. */
  // release 2.10.0: UXFIX-NAV-295's phone-only dropdown was reverted (owner rule 0.1.157: no phone-only gate; owner decision pending).
  private tabsMode = new TabsModeController(this, 'settings');
  @state() tab = 'general';
  /** PHONENAV-295 (owner 2026-10-21): at phone width a user who chose "dropdown" (Settings > General > Tabs, a personal preference) gets the sub-pages as ONE select instead of the tab row. */
  @state() private phone = typeof matchMedia === 'function' && matchMedia('(max-width: 767px)').matches;
  private phoneMq: MediaQueryList | null = null;
  private readonly onPhoneMq = (e: MediaQueryListEvent) => { this.phone = e.matches; };
  private get phoneSelect(): boolean { return this.phone && settingsNavOf() === 'dropdown'; }
  @state() settings: ProductSettings | null = null;
  @state() canEdit = false;
  /** HEALTH-WARN-2620: "איך מגדירים?" under the alarm channel of a recorder that sends its alarms by push (the dialog is its own chunk). */
  @state() pushHelpOpen = false;
  @state() pushHelpFailed = false;
  /** RECORDER-ALERT-LINK-2630: the recorder the open steps are for (null = the first recorder, the dialog's own default). */
  @state() pushHelpTarget: PushHelpTarget | null = null;
  /** The viewer's own 3D mode (null = the installation default; undefined = not read / no backend). */
  @state() ownQuality: QualityMode | null | undefined = undefined;
  /** CR-029 S2: the location the sun uses (GET /plan-view/prefs `location`); null = not read / no backend. */
  @state() siteLoc: SiteLocation | null = null;
  @state() nvrChannels: number | null = null;
  /** ANDROID-DEFAULT-URL-2610: which Android app the sign-in page offers (editors only; null = not reported). */
  @state() androidDownload: AndroidDownloadStatus | null = null;
  @state() floorTree: Site[] = [];
  @state() draft: Partial<ProductSettings> = {};
  @state() streams: MediaStream[] | null = null;
  @state() go2rtc: Record<string, unknown> | null = null;
  /** H265-FIRST-2640: what THIS device decodes (the player's own probe) and the transports it was seen failing on */
  @state() h265Device: { report: H265Report; memory: ReturnType<typeof h265MemorySummary> } | null = null;
  @state() foreign = 0;
  @state() sessions: { id: string; camera_id: string; stream: string; username: string; seconds: number; bytes_down: number }[] = [];
  @state() busy = false;
  /** CR-CMP2-TOAST-2440 (07:F12): the flash message and its one timer (stopped when the element leaves the page). */
  readonly toaster = new ToastController(this, { ms: 2500 });
  private get message(): string {
    return this.toaster.text;
  }
  /** POLISH4-WP7: why the bridge status, the health report or the backup list could not be read (their own error state, with a retry).
   * CR-DIAG-DEFECTS-2436 (06:DIAG-4): one entry per tab, so a failure on one tab is never drawn on another. */
  @state() loadFailed: Record<'ha' | 'health' | 'backup', string> = { ha: '', health: '', backup: '' };
  /** CR-DIAG-DEFECTS-2436 (06:DIAG-4): the error line of each tab (keyed by tab id), shown only on that tab. */
  @state() private errors: Record<string, string> = {};
  /** The product settings could not be read (the layout of the tabs is then the default one). */
  private settingsFailed = false;
  /** CR-DIAG-DEFECTS-2436 (06:DIAG-3): the server's cheap health summary for the General tab (null = not read yet). */
  @state() private summary: HealthSummary | null = null;
  @state() private summaryFailed = '';
  /** CR-DIAG-DEFECTS-2436 (06:MSG-1): the one timer that clears `message`; a newer message restarts it, disconnect clears it. */
  private copiedTimer: ReturnType<typeof setTimeout> | undefined;
  @state() version = '';
  @state() ha: HaStatus | null = null;
  @state() private pairing: BridgePairing | null = null;
  @state() private showCode = false;
  @state() private regenArmed = false;
  @state() private copied = false;
  @state() report: HealthReport | null = null;
  @state() reportBusy = false;
  @state() backups: BackupEntry[] | null = null;
  @state() backupPolicy: Record<string, number> = {};
  /** BACKUP-SIZE-2820: the largest file the server takes (null: not said), the copy that was not made, and the file that was too large to upload */
  @state() backupMax: number | null = null;
  @state() backupTotal: { all: number; free: number | null } | null = null;
  @state() backupParts = false;
  @state() backupFailed: FailedCopy | null = null;
  /** RESTORE-SAFE-2820: the restore that stopped in the middle, as long as the server tells of it */
  @state() restoreStopped: StoppedRestore | null = null;
  /** BACKUP-NOT-INCLUDED-2820: what a backup made now leaves out, and what the restore that `backupMsg` tells of did not bring. */
  @state() backupLeftOut: string[] | undefined;
  restoredWithout: { msg: string; codes: string[] | null | undefined; signIn: string[] | null | undefined } | null = null;
  @state() uploadTooBig: { name: string; bytes: number; max: number } | null = null;
  @state() sizeHelp: string | null = null;
  @state() backupBusy = false;
  @state() backupNote = '';
  /** BACKUP-HASH-ENC: typed at create / restore time, sent once, cleared right after; never stored or logged. */
  @state() backupPassword = '';
  @state() restorePassword = '';
  @state() restoreSkip = false;
  @state() restoreCanSkip = false;
  @state() backupMinBusy = false;
  // OFFBOX-RESTORE-2300 (owner 2026-10-30): the safety backup before a local restore - its switch (a setting) and its own password
  @state() localSafetyBusy = false;
  @state() restoreSafety = '';
  @state() backupMsg = '';
  @state() meterBackup: MeterBackupSetting | null = null;
  @state() meterBackupBusy = false;
  @state() meterBackupError = '';
  @state() skins: SkinsStatus | null = null;
  @state() skinsTest: SkinsTestResult | null = null;
  @state() skinsBusy = false;
  @state() skinsError = '';
  @state() restoreTarget: BackupEntry | null = null;
  /** BILL-RESTORE-COUNT-2830: what a full restore deletes; null: it could not be counted. The restore waits while it is counted. */
  @state() restoreLoss: PaymentsLost | null | undefined;
  @state() restoreChecking = false;
  @state() removeTarget: BackupEntry | null = null;
  @state() restoreMode: 'replace' | 'merge' = 'replace';
  @state() restoreAccess = false;
  @state() restoreConfirm = '';
  /** SETTINGS-INTERCOM-CARDS-2401 (layout a): the card opened in this visit ('' = all closed on a narrow screen; null = none chosen yet:
   * the remembered card, else the first), whether the cards stand beside their headers (a wide list), and what each card's own component
   * reported - its summary line and whether it draws anything for this viewer. `accessLink` is the `?card=` of the address, applied once
   * the layout is known. */
  @state() accessOpen: AccessCardId | '' | null = null;
  @state() accessWide = true;
  @state() foldSummary: Partial<Record<AccessCardId, string>> = {};
  @state() foldPresent: Partial<Record<AccessCardId, boolean>> = {};
  @state() callScreens: CallScreensState = { on: null, dirty: false }; // CALL-ON-WALL-KIOSK-2830: the second setting of the calls card
  private accessLink: AccessCardId | null = null;
  @state() health: { discovery?: Record<string, unknown>; video_codecs?: VideoCodecs; remote?: { live_streams?: number } } | null = null;

  static styles = [settingsStyles, css`
    .steps {
      margin: 0;
      padding-inline-start: var(--sw-s-5);
      font-size: var(--sw-fs-sm);
      line-height: 1.6;
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-1);
    }
    /* K88: the plan.surfaces check rows */
    .chk {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      font-size: var(--sw-fs-sm);
      cursor: pointer;
    }
    .health {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .health .dot {
      inline-size: 8px;
      block-size: 8px;
      border-radius: 50%;
      background: var(--sw-stale);
    }
    /* CR-DIAG-DEFECTS-2436: the General tab's live health row (the demo's dot has no data-status and keeps the colour above) */
    .health .dot[data-status='ok'] {
      background: var(--sw-live);
    }
    .health .dot[data-status='error'] {
      background: var(--sw-offline);
    }
    .health .dot[data-status='off'] {
      background: var(--sw-border, currentColor);
      opacity: 0.6;
    }
    .hgrid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr)); /* CR-026 guard: a 300px column overflowed a 320px phone */
      gap: 10px;
    }
    /* R5-SYSTEM-297: a health card is a well of the ladder (surface-2, no hairline); a failing one is a FILLED danger / stale field,
       not a coloured outline; its name reads at 14/600 in the heading ink */
    .hcard {
      border: 1px solid transparent;
      border-radius: var(--sw-r-md);
      padding: var(--sw-s-3) var(--sw-s-3h);
      background: var(--sw-surface-2);
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-1h);
    }
    .hcard.error {
      background: var(--sw-danger-soft);
      border-color: color-mix(in srgb, var(--sw-danger) 35%, transparent);
    }
    .hcard.warn {
      background: var(--sw-stale-soft);
      border-color: color-mix(in srgb, var(--sw-stale) 35%, transparent);
    }
    .hcard .hh {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-2);
      font-weight: var(--sw-fw-semibold);
      font-size: var(--sw-fs-md);
      color: var(--sw-heading, var(--sw-text));
    }
    .hcard .hd {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
      line-height: 1.5;
    }
    /* HEALTH-WARN-2620: "איך מגדירים?" under a push recorder's alarm channel - a text key in the accent ink */
    .hcard .linkbtn {
      all: unset;
      cursor: pointer;
      align-self: flex-start;
      color: var(--sw-accent-text);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      text-decoration: underline;
      text-underline-offset: var(--sw-focus-offset);
    }
    .hcard .linkbtn:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    .hsum {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      margin-block-end: 10px;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .hsum .grow {
      flex: 1;
    }
    .blist {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-1h);
      margin-block-start: var(--sw-s-2);
    }
    .brow {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: var(--sw-s-2) var(--sw-s-3);
      align-items: center;
      padding: 10px var(--sw-s-3);
      border: 0;
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
    }
    .brow .name {
      font-weight: var(--sw-fw-semibold);
      font-size: var(--sw-fs-md);
      color: var(--sw-heading, var(--sw-text));
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      flex-wrap: wrap;
    }
    .brow .sub {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      margin-block-start: 2px;
    }
    .brow .acts {
      display: flex;
      gap: var(--sw-s-1h);
      flex-wrap: wrap;
    }
    .brow a {
      text-decoration: none;
    }
    /* BACKUP-SIZE-2820: the size stands out in its line; a note with more than one sentence is a box and not a pill */
    .brow .sub .size {
      color: var(--sw-text-2);
      font-weight: var(--sw-fw-semibold);
    }
    .sub.big {
      display: flex;
      align-items: center;
      gap: var(--sw-s-1h);
      font-size: var(--sw-fs-xs);
      color: var(--sw-warning-text);
    }
    .brow .sub.big {
      color: var(--sw-warning-text);
    }
    .sub.big sw-icon {
      flex: none;
    }
    .msg.note {
      display: flex;
      align-items: flex-start;
      padding: var(--sw-s-2) var(--sw-s-3);
      margin-block-start: var(--sw-s-1h);
      border-radius: var(--sw-r-md);
      font-weight: var(--sw-fw-regular);
    }
    .msg.note sw-icon {
      margin-block-start: 3px;
    }
    .msg.note .muted {
      display: block;
      color: inherit;
    }
    .msg.note summary {
      cursor: pointer;
    }
    .msg.note .path {
      overflow-wrap: anywhere;
      text-align: start;
    }
    .lnk {
      border: 0;
      padding: 2px;
      background: none;
      font: inherit;
      font-weight: var(--sw-fw-semibold);
      color: inherit;
      text-decoration: underline;
      text-underline-offset: 2px;
      cursor: pointer;
    }
    .lnk:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 2px;
    }
    .steps {
      margin: var(--sw-s-2) 0;
      padding-inline-start: var(--sw-s-5);
      display: grid;
      gap: var(--sw-s-1h);
    }
    .note-in {
      inline-size: 200px;
      min-block-size: var(--sw-ctl-h-md);
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      padding: 5px 10px;
      font: inherit;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text);
      background: var(--sw-surface);
    }
    .note-in:focus,
    .confirm-in:focus {
      outline: none;
      border-color: var(--sw-accent);
      box-shadow: 0 0 0 3px var(--sw-accent-soft);
    }
    .confirm-in {
      inline-size: 100%;
      box-sizing: border-box;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      padding: var(--sw-s-2) 10px;
      font: inherit;
      font-family: var(--sw-font-mono);
      direction: ltr;
      margin-block-start: var(--sw-s-2);
      color: var(--sw-text);
      background: var(--sw-surface);
    }
    /* owner 2026-09-29: the live preview of "פריסת אריחים" (two sample tiles in the chosen shape) */
    .tile-preview {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 170px));
      gap: var(--sw-s-2);
      padding-block: var(--sw-s-1) var(--sw-s-2);
    }
    .bar {
      block-size: 6px;
      border-radius: var(--sw-r-2xs);
      background: var(--sw-surface-3);
      inline-size: 140px;
      overflow: hidden;
    }
    .bar i {
      display: block;
      block-size: 100%;
      background: var(--sw-accent);
      inline-size: var(--p);
    }
    .bar.fail i {
      background: var(--sw-danger);
    }
    /* CR-007 6a: הגדרות › חשמל והתקנים - the two style previews (static swatches, no screen is rendered) */
    .swatches {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-3);
      padding: 10px 0;
      border-block-end: 1px solid var(--sw-border);
    }
    .swatch {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-1h);
      padding: var(--sw-s-1h);
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-sm);
      text-align: start;
      cursor: pointer;
    }
    .swatch[aria-pressed='true'] {
      border-color: var(--sw-accent);
      box-shadow: 0 0 0 2px var(--sw-accent-soft);
    }
    .swatch:disabled {
      cursor: default;
    }
    .swatch .cap {
      display: flex;
      align-items: center;
      gap: var(--sw-s-1h);
      padding-inline: 2px;
      font-weight: var(--sw-fw-medium);
    }
    .swatch .cap .muted {
      font-weight: var(--sw-fw-regular);
    }
    .sw-prev {
      inline-size: 176px;
      block-size: 104px;
      border-radius: var(--sw-r-sm);
      padding: var(--sw-s-2);
      display: grid;
      grid-template-columns: 44px 1fr 1fr;
      grid-template-rows: 1fr 1fr;
      gap: var(--sw-s-1h);
      overflow: hidden;
    }
    .sw-prev i {
      display: block;
      border-radius: var(--sw-r-2xs);
    }
    .sw-prev .tree {
      grid-row: 1 / 3;
    }
    /* POLISH4-WP7: the two style previews read tokens only (no literal colours). The Arx preview is the flat ladder (surface-2 ground,
       solid tiles on a hairline); the glass preview is the same ground with translucent tiles and a tinted bloom, so both follow
       the light / dark scheme instead of staying pinned to one. */
    .sw-prev.smplwise {
      background: var(--sw-surface-2);
    }
    .sw-prev.smplwise i {
      background: var(--sw-surface);
      border: 1px solid var(--sw-border);
      box-shadow: var(--sw-shadow-1);
    }
    .sw-prev.smplwise i.on {
      background: linear-gradient(180deg, var(--sw-warning-soft), var(--sw-surface) 70%);
      border-color: color-mix(in srgb, var(--sw-warning) 40%, transparent);
    }
    .sw-prev.glass {
      background: radial-gradient(140px 80px at 85% -10%, color-mix(in srgb, var(--sw-warning) 45%, transparent), transparent 60%), radial-gradient(120px 80px at 10% 110%, color-mix(in srgb, var(--sw-accent) 50%, transparent), transparent 60%), var(--sw-surface-2);
    }
    .sw-prev.glass i {
      border-radius: var(--sw-r-md);
      background: color-mix(in srgb, var(--sw-surface-solid) 62%, transparent);
      border: 1px solid var(--sw-border-strong);
      box-shadow: var(--sw-shadow-2);
      display: flex;
      align-items: flex-start;
      padding: 5px;
    }
    .sw-prev.glass i::before {
      content: '';
      inline-size: 12px;
      block-size: 12px;
      border-radius: 50%;
      background: var(--sw-text-3);
      opacity: 0.45;
    }
    .sw-prev.glass i.tree::before {
      display: none;
    }
    .sw-prev.glass i.on {
      background: linear-gradient(135deg, color-mix(in srgb, var(--sw-accent) 55%, transparent), color-mix(in srgb, var(--sw-accent) 15%, transparent)), color-mix(in srgb, var(--sw-surface-solid) 62%, transparent);
      border-color: color-mix(in srgb, var(--sw-accent) 45%, transparent);
      box-shadow: 0 0 14px color-mix(in srgb, var(--sw-accent) 40%, transparent);
    }
    .stream {
      display: flex;
      justify-content: space-between;
      gap: var(--sw-s-2);
      font-size: var(--sw-fs-xs);
      padding: 5px 0;
      border-block-end: 1px solid var(--sw-border);
      font-family: var(--sw-font-mono);
      direction: ltr;
    }
    /* POLISH4-WP7 press + hover: the style swatch presses in on pointer-down (the same give as every key); hover only on a fine pointer */
    .swatch {
      transition: transform var(--sw-t-press) var(--sw-ease), border-color var(--sw-t-hover) var(--sw-ease-color);
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
    }
    .swatch:active:not(:disabled) {
      transform: scale(var(--sw-press-scale));
    }
    .swatch:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 2px;
    }
    @media (hover: hover) and (pointer: fine) {
      .swatch:hover:not(:disabled):not([aria-pressed='true']) {
        border-color: var(--sw-accent);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .swatch {
        transition-duration: 0ms;
      }
    }
    @media (max-width: 767px) {
      /* border-box: the full-width field keeps its padding and border inside the row (BACKUP-HASH-ENC's password / minimum
         fields stand alone in a stacked row and ran 7 px past the card at 390 - 2.7.0 gate) */
      .note-in {
        inline-size: 100%;
        box-sizing: border-box;
      }
      /* POLISH4-WP7 (D15): the rest of the host's fixed widths give way on a phone. A backup row stacks its name over its actions, the
         two preview tiles share the width, the style swatches take a line each, and a usage bar fills its row. */
      .brow {
        grid-template-columns: minmax(0, 1fr);
      }
      .brow .acts sw-button {
        flex: 1 1 auto;
      }
      .tile-preview {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .swatch {
        flex: 1 1 100%;
      }
      .sw-prev {
        inline-size: 100%;
        box-sizing: border-box;
      }
      .bar {
        inline-size: 100%;
        max-inline-size: 100%;
      }
      .hsum {
        align-items: flex-start;
      }
    }
    /* SETTINGS-INTERCOM-CARDS-2401 (layout a): the cards of "מתגי מסכי כניסה" take the page's width (the open card stands beside the
       headers) and draw their rows a step denser, so every open card fits 1366x768 without a scroll */
    sw-fold-cards.afolds {
      max-inline-size: 1180px;
    }
    /* SETTINGS-CARDS-ACCORDION-2402: in place, one column of cards - the settings column's own width (as the list) */
    sw-fold-cards.afolds[inplace] {
      max-inline-size: 880px;
    }
    .afold-body {
      min-inline-size: 0;
      --sw-set-row-pad: 8px 14px;
      --sw-set-row-gap: 4px;
    }
    .afold-body > * {
      --sw-card-pad: 14px;
    }
    /* SKIN-QA-2403: a short window in a skin with a taller page head (sw-fold-cards FOLD_TIGHT_ROOM) - the rows one more step denser */
    sw-fold-cards.afolds[tight] .afold-body {
      --sw-set-row-pad: 6px 12px;
    }
  `, bubbleChrome];

  connectedCallback() {
    super.connectedCallback();
    this.readTab();
    if (this.tab === 'general') void this.loadSummary();
    window.addEventListener('hashchange', this.onHash);
    this.addEventListener(FOLD_SUMMARY_EVENT, this.onFoldSummary);
    if (typeof matchMedia === 'function') {
      this.phoneMq = matchMedia('(max-width: 767px)');
      this.phone = this.phoneMq.matches;
      this.phoneMq.addEventListener('change', this.onPhoneMq);
    }
    void this.loadSettings();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('hashchange', this.onHash);
    this.removeEventListener(FOLD_SUMMARY_EVENT, this.onFoldSummary);
    this.phoneMq?.removeEventListener('change', this.onPhoneMq);
    this.phoneMq = null;
    clearTimeout(this.copiedTimer);
  }

  /** CR-DIAG-DEFECTS-2436 (06:MSG-1): show a saved / done message for `ms`; a newer message restarts the one timer. */
  flash(text: string, ms: number) {
    this.toaster.show(text, { ms });
  }

  /** CR-DIAG-DEFECTS-2436 (06:DIAG-4): the error line of one tab ('' clears it). */
  setError(tab: string, text: string) {
    if ((this.errors[tab] ?? '') !== text) this.errors = { ...this.errors, [tab]: text };
  }

  errorOf(tab: string): string {
    return this.errors[tab] ?? '';
  }

  private setLoadFailed(tab: 'ha' | 'health' | 'backup', text: string) {
    if (this.loadFailed[tab] !== text) this.loadFailed = { ...this.loadFailed, [tab]: text };
  }

  /** CR-DIAG-DEFECTS-2436 (06:DIAG-3): the General tab's health row reads the cached summary (job states only, never a device probe). */
  private async loadSummary() {
    if (!isApi()) return;
    this.summaryFailed = '';
    try {
      this.summary = await healthSummary();
    } catch (err) {
      this.summaryFailed = describeError(err);
    }
  }

  /** SET-polish: the sub-tab is a deep link (`#/system/diagnostics?tab=backup`): read on arrival and whenever the address changes while this
   * screen stays mounted (the settings navigation), written back in place when the user switches a tab. */
  private readTab() {
    const params = parseRoute().params;
    const wanted = params.get('tab') ?? 'general';
    // SETTINGS-INTERCOM-CARDS-2401: `&card=<id>` opens that card of "מתגי מסכי כניסה" (layout a) or its tab (layout b); "הכרזות וקול"
    // (layout b's second tab) is accepted in any layout - willUpdate turns it into the announcements card when the tabs are not split
    const card = parseCard(params.get('card'));
    if (card && (wanted === ACCESS_TAB || wanted === VOICE_TAB)) {
      this.accessLink = card;
      this.requestUpdate();
    }
    if (wanted !== this.tab && (TABS.some((x) => x.id === wanted) || wanted === VOICE_TAB)) this.openTab(wanted, false);
    // RECORDER-ALERT-LINK-2630: `?tab=health&push_help=<recorder>` (the "no events from the recorder" alert) opens the push-setup steps
    // of that recorder at once; the parameter is taken off the address, so a reload or "back" does not open them again
    const help = wanted === 'health' ? pushHelpParam(params) : null;
    if (help && this.tab === 'health') {
      replaceRoute('/system/diagnostics', new URLSearchParams({ tab: 'health' }));
      this.openPushHelp({ id: help, name: '' });
    }
  }

  /** SETTINGS-INTERCOM-CARDS-2401: the layout is known once the settings are read (always in the demo, which has no server). */
  layoutKnown(): boolean {
    return !isApi() || this.settings !== null || this.settingsFailed;
  }

  /** SETTINGS-INTERCOM-CARDS-2401: the saved layout of "מתגי מסכי כניסה" (a change applies after its save). */
  accessLayout(): AccessLayout {
    return parseAccessLayout(this.settings?.[ACCESS_LAYOUT_KEY]);
  }

  /** CR-DIAG-TABS-2440: each tab's chunk - absent = not asked for yet (or the tab needs none). */
  private tabChunks = new Map<string, 'loading' | 'ready' | 'failed'>();

  /** Fetch the cards of a tab once; the render that follows draws the tab (or the failure, which "נסו שוב" clears). */
  private ensureTabChunk(id: string): void {
    const load = TAB_CHUNKS[id];
    if (!load || this.tabChunks.has(id)) return;
    this.tabChunks.set(id, 'loading');
    void load().then(
      () => 'ready' as const,
      (err: unknown) => {
        console.warn(`settings tab chunk "${id}" failed to load`, err);
        return 'failed' as const;
      },
    ).then((state) => {
      this.tabChunks.set(id, state);
      this.requestUpdate();
    });
  }

  private retryTabChunk(id: string): void {
    this.tabChunks.delete(id);
    this.ensureTabChunk(id);
    this.requestUpdate();
  }

  protected willUpdate(): void {
    this.syncAccessTab();
    this.ensureTabChunk(this.tab); // after the tab settled (a deep link, "הכרזות וקול" folded into its card)
  }

  private syncAccessTab(): void {
    if (!this.layoutKnown()) return;
    const layout = this.accessLayout();
    if (this.tab === VOICE_TAB && layout !== 'tabs') {
      this.tab = ACCESS_TAB;
      if (!this.accessLink) this.accessLink = 'announce';
    }
    const link = this.accessLink;
    if (!link) return;
    this.accessLink = null;
    if (isCardsLayout(layout)) this.accessOpen = link;
    else if (layout === 'tabs' && (this.tab === ACCESS_TAB || this.tab === VOICE_TAB)) this.tab = tabOfCard(link);
  }

  /** SETTINGS-INTERCOM-CARDS-2401: a card's component reports its summary line and whether it draws anything for this viewer. */
  private readonly onFoldSummary = (e: Event) => {
    const d = (e as CustomEvent<FoldSummaryDetail>).detail;
    if (!d) return;
    e.stopPropagation();
    if (this.foldSummary[d.card] !== d.summary) this.foldSummary = { ...this.foldSummary, [d.card]: d.summary };
    if (this.foldPresent[d.card] !== d.present) this.foldPresent = { ...this.foldPresent, [d.card]: d.present };
  };

  private onHash = () => {
    const h = window.location.hash;
    if (h.startsWith('#/system/diagnostics') || h === '#/system') this.readTab();
  };

  openTab(id: string, write = true) {
    this.tab = id;
    if (id === 'general') void this.loadSummary();
    if (id === 'health') void this.loadReport();
    if (id === 'backup') void this.loadBackups();
    if (id === 'media') void this.loadMedia();
    if (id === 'ha') void this.loadHa();
    if (id === 'support') void this.loadSupport();
    if (write) replaceRoute('/system/diagnostics', id === 'general' ? undefined : new URLSearchParams({ tab: id }));
  }

  private async loadSettings() {
    if (!isApi()) return;
    try {
      const [r, h] = await Promise.all([getSettings(), get<{ version: string; discovery?: Record<string, unknown> }>('health').catch(() => null)]);
      this.settings = r.settings;
      this.canEdit = r.can_edit;
      this.nvrChannels = r.nvr_channels ?? null;
      this.androidDownload = r.android_download ?? null;
      this.draft = {};
      this.version = h?.version ?? '';
      this.health = (h as unknown as typeof this.health) ?? null;
    } catch (err) {
      this.settingsFailed = true;
      this.setError(this.tab, describeError(err));
    }
    // CR-DIAG-DEFECTS-2436 (06:DIAG-2): a deep link (?tab=media / ?tab=ha) ran its loader before `canEdit` was known - run it again now
    if (this.canEdit) {
      if (this.tab === 'media') void this.loadMedia();
      else if (this.tab === 'ha') void this.loadHa();
    }
    // the floors for הגדרות › מפה › קומת ברירת מחדל (grouped by site and building)
    void loadTree().then((t) => (this.floorTree = t.sites)).catch(() => undefined);
    // the viewer's own 3D mode (/me/prefs plan.quality): unreadable = the row stays disabled
    void loadOwnMode().then((m) => (this.ownQuality = m));
    void this.loadSiteLocation();
  }

  /** CR-029 S2 (owner 2026-10-11): the location the sun uses and the home's own value, for the site-location rows. */
  private async loadSiteLocation() {
    this.siteLoc = (await import('../api/plan-view').then((m) => m.planViewPrefs(true)).catch(() => null))?.location ?? null; // UNIT-REDS-2830: with the map tab, not with the screen
  }

  /** H265-FIRST-2640: ask this device (the same probe the player uses) for the "H.265 במכשיר הזה" row. */
  async loadH265Device() {
    try {
      const report = await primeH265Support();
      this.h265Device = { report, memory: h265MemorySummary(readH265Memory()) };
    } catch {
      this.h265Device = null;
    }
  }

  resetH265Device() {
    resetH265Failures();
    void this.loadH265Device();
  }

  async loadMedia() {
    void this.loadSkins();
    void this.loadH265Device();
    if (!isApi() || !this.canEdit || nvrLess()) return; // NVR-less mode: no camera streams to list
    try {
      const [s, sess] = await Promise.all([listStreams(), listSessions()]);
      this.streams = s.streams;
      this.go2rtc = s.go2rtc;
      this.foreign = s.foreign_streams;
      this.sessions = sess.sessions;
      this.setError('media', '');
    } catch (err) {
      this.streams = [];
      this.setError('media', describeError(err));
    }
  }

  /** TRUE-RESULTS-2780: what the installation did is said when the bridge's state reads so. */
  private readonly back = new ReadBack(this, async () => {
    const failed = await this.loadHa();
    if (failed) this.setError('ha', ''); // the row says it
    return failed;
  });

  /** '' when the bridge's state was read, else why not (a pairing code that was not read is this tab's own message, not a reason here). */
  private async loadHa(regenerate = false): Promise<string> {
    if (!isApi()) return '';
    this.setError('ha', '');
    this.setLoadFailed('ha', '');
    let read = false;
    try {
      this.ha = await haStatus();
      read = true;
      this.back.landed();
      if (this.canEdit && !onRemote()) this.pairing = await bridgePairing(regenerate);
      if (regenerate) {
        this.regenArmed = false;
        this.showCode = true;
        // BRIDGE-STALE-DISCOVERY-2383: say what really happened to the new code
        this.flash(regenMessage(this.pairing?.announced), this.pairing?.announced ? 6000 : 12000);
      }
    } catch (err) {
      const text = describeError(err);
      this.setError('ha', text);
      this.setLoadFailed('ha', text);
      return read ? '' : text;
    }
    return '';
  }

  private async copyCode() {
    if (!this.pairing) return;
    try {
      await navigator.clipboard.writeText(this.pairing.pairing_code ?? '');
      this.copied = true;
      clearTimeout(this.copiedTimer);
      this.copiedTimer = setTimeout(() => (this.copied = false), 2000);
    } catch {
      this.showCode = true;
    }
  }

  private async installBridgeNow() {
    this.busy = true;
    this.setError('ha', '');
    try {
      const st = await installBridge();
      const text = st.state === 'installed_pending' ? tr('האינטגרציה הועתקה ל־Home Assistant; הפעל מחדש את Home Assistant ואשר את הגשר שהתגלה.') : st.state === 'active' ? tr('האינטגרציה פעילה.') : st.state === 'not_available' ? tr('תיקיית ההגדרות של Home Assistant אינה נגישה ל־Add-on.') : tr('מצב: {state}', { state: st.state });
      await this.back.confirm(() => {
        this.toaster.show(text, { ms: 0 });
        this.flash(text, 6000);
      }, () => this.ha?.integration?.state === st.state);
    } catch (err) {
      this.setError('ha', describeError(err));
    } finally {
      this.busy = false;
    }
  }

  private integrationText(i: HaIntegrationStatus): string {
    switch (i.state) {
      case 'active':
        return tr('פעילה ב־Home Assistant (גרסה {v})', { v: i.active_version ?? '?' });
      case 'installed_pending':
        return tr('הועתקה לתיקיית ההגדרות של HA (גרסה {v}) ב־{fmtTime} · הפעל מחדש את Home Assistant ואז אשר את "SMPLWISE Bridge" שהתגלה בהגדרות → מכשירים ושירותים', { v: i.installed_version ?? '?', fmtTime: fmtTime(i.installed_at) });
      case 'update_pending':
        return tr('עודכנה לגרסה {v} אך Home Assistant עדיין מריץ {v2} · נדרש Restart ל־Home Assistant', { v: i.installed_version ?? '?', v2: i.active_version ?? '?' });
      case 'not_installed':
        return tr('טרם הועתקה');
      case 'error':
        return tr('ההעתקה נכשלה ({v})', { v: i.last_error ?? '' });
      default:
        return i.last_error === 'ha_config_not_mapped'
          ? tr('ה־Add-on לא רואה את תיקיית ההגדרות של Home Assistant (המיפוי homeassistant_config לא ניתן) · התקנה ידנית לפי השלבים למטה')
          : i.last_error === 'source_missing'
            ? tr('קבצי האינטגרציה חסרים בתמונת ה־Add-on · התקנה ידנית לפי השלבים למטה')
            : tr('ההתקנה האוטומטית נכשלה ({v}) · התקנה ידנית לפי השלבים למטה', { v: i.last_error ?? tr('סיבה לא ידועה') });
    }
  }

  private renderIntegration(h: HaStatus) {
    const i = h.integration;
    if (!i) return nothing;
    const kind = i.state === 'active' ? 'live' : i.state === 'installed_pending' || i.state === 'update_pending' ? 'stale' : i.state === 'error' ? 'error' : 'unknown';
    const label = i.state === 'active' ? tr('פעילה') : i.state === 'installed_pending' ? tr('ממתינה ל־Restart') : i.state === 'update_pending' ? tr('עדכון ממתין') : i.state === 'error' ? tr('שגיאה') : i.state === 'not_installed' ? tr('לא הותקנה') : tr('לא זמין');
    return html`<div class="row"><span class="lbl">${tr('התקנת האינטגרציה ב־Home Assistant')}<span class="muted">${this.integrationText(i)}${i.discovery_posted_at ? tr(' · הוכרזה ל־Supervisor {fmtTime}', { fmtTime: fmtTime(i.discovery_posted_at) }) : ''} · ${BRIDGE_INSTALL_RESTART_WARNING}</span></span><span class="end"><sw-badge kind=${kind} label=${label}></sw-badge>${this.canEdit && !onRemote() && i.state !== 'not_available' ? html`<sw-button size="sm" ?disabled=${this.busy} @click=${() => this.installBridgeNow()}>${tr('התקן / עדכן')}</sw-button>` : nothing}</span></div>`;
  }

  private renderHa() {
    if (!isApi()) {
      return html`<div class="sections"><sw-card heading=${tr('גשר Arx')}><div class="muted">${tr('נתוני הדגמה — הסטטוס והצימוד זמינים מול השרת.')}</div></sw-card></div>`;
    }
    const h = this.ha;
    const s = h?.sync;
    const p = this.pairing;
    return html`<div class="sections">
      <sw-card heading=${tr('חיבור ל־Home Assistant')} subheading=${tr('קריאה בלבד: מצבים, רישום ישויות, אזורים וקומות')}>
        ${!h
          ? this.loadFailed.ha
            ? html`<sw-state-panel compact state="error" heading=${tr('מצב החיבור לא נטען')} hint=${this.loadFailed.ha} actionLabel=${tr('נסו שוב')} @action=${() => void this.loadHa()}></sw-state-panel>`
            : html`<sw-state-panel compact state="loading"></sw-state-panel>`
          : html`
            <div class="row"><span class="lbl">${tr('גישה ל־API של Home Assistant')}<span class="muted">${h.configured ? tr('דרך ה־Supervisor (homeassistant_api) או HA_URL בפיתוח') : tr('לא מוגדר — ה־Add-on לא קיבל SUPERVISOR_TOKEN')}</span></span><sw-badge kind=${h.configured ? 'live' : 'offline'}></sw-badge></div>
            <div class="row"><span class="lbl">${tr('סנכרון מצבים (WebSocket)')}<span class="muted">${s?.connected ? tr('מחובר · HA {v} · {entities} ישויות · אירוע אחרון {fmtTime}', { v: s.ha_version ?? '?', entities: s.entities, fmtTime: fmtTime(s.last_event_at) }) : tr('{syncDisconnectedText} · {v} חיבורים מחדש', { syncDisconnectedText: syncDisconnectedText(s?.last_error), v: s?.reconnects ?? 0 })}</span></span><sw-badge kind=${s?.connected ? 'live' : 'offline'}></sw-badge></div>
            <div class="row"><span class="lbl">${tr('רישום ישויות (registry)')}<span class="muted">${tr('עודכן {fmtTime} · תמונת מצב {fmtTime2}', { fmtTime: fmtTime(s?.last_registry_at), fmtTime2: fmtTime(s?.last_snapshot_at) })}</span></span>${canOpen('#/system/entities') ? html`<sw-button size="sm" @click=${() => navigate('/system/entities')}>${tr('לקטלוג')}</sw-button>` : nothing}</div>`}
      </sw-card>
      <sw-card heading=${tr('גשר Arx (אינטגרציה ב־Home Assistant)')} subheading=${tr('פעולות על ישויות רצות רק דרך הגשר, בזהות המשתמש, לפי ההרשאות של Home Assistant')}>
        ${h
          ? html`${this.back.note()}${this.renderIntegration(h)}<div class="row"><span class="lbl">${tr('צימוד')}<span class="muted">${h.bridge.paired ? tr('מצומד מאז {fmtTime}', { fmtTime: fmtTime(h.bridge.paired_at) }) : tr('לא מצומד — פעולות HA ייחסמו עד להתקנת הגשר')}</span></span><sw-badge kind=${h.bridge.paired ? 'live' : 'stale'} label=${h.bridge.paired ? tr('מצומד') : tr('לא מצומד')}></sw-badge></div>
            <div class="row"><span class="lbl">${tr('ספריית משתמשי HA')}<span class="muted">${tr('{directory_users} משתמשים · עודכן {fmtTime}', { directory_users: h.bridge.directory_users, fmtTime: fmtTime(h.bridge.last_directory_at) })}</span></span><sw-badge kind=${h.bridge.directory_users ? 'recorded' : 'unknown'}></sw-badge></div>`
          : nothing}
        ${p
          ? html`<div class="row"><span class="lbl">${tr('כתובת ה־Add-on ברשת של HA')}<span class="muted">${tr('להדביק בשדה "כתובת" של האינטגרציה')}</span></span><code class="ltr">${p.addon_url}</code></div>
            <div class="row"><span class="lbl">${tr('קוד צימוד')}<span class="muted">${tr('סוד משותף; מוצג רק למנהלי מערכת ונרשם באודיט')}</span></span><span class="end">${p.pairing_code === null ? html`<span class="muted" data-pairing-replaced>${tr('הוחלף במפתח מתחלף (Key rotation)')}</span>` : html`<code class="ltr">${this.showCode ? p.pairing_code : '••••••••••••'}</code><sw-button size="sm" @click=${() => (this.showCode = !this.showCode)}>${this.showCode ? tr('הסתר') : tr('הצג')}</sw-button><sw-button size="sm" @click=${() => this.copyCode()}>${this.copied ? tr('הועתק') : tr('העתק')}</sw-button>`}</span></div>
            <div class="row"><span class="lbl">${tr('יצירת קוד חדש')}<span class="muted" data-regen-hint>${regenHint(p.announce_path)}</span></span>${this.regenArmed ? html`<span class="end"><sw-button size="sm" variant="danger" @click=${() => this.loadHa(true)}>${tr('אשר יצירה')}</sw-button><sw-button size="sm" variant="ghost" @click=${() => (this.regenArmed = false)}>${tr('ביטול')}</sw-button></span>` : html`<sw-button size="sm" @click=${() => (this.regenArmed = true)}>${tr('צור קוד חדש')}</sw-button>`}</div>`
          : onRemote()
            ? html`<div class="muted" data-ha-local-only>${LOCAL_ONLY_GENERIC}</div>`
            : this.canEdit
              ? nothing
              : html`<div class="muted">${tr('קוד הצימוד מוצג למנהלי מערכת בלבד.')}</div>`}
      </sw-card>
      <sw-card heading=${tr('התקנת הגשר (פעם אחת)')}>
        <ol class="steps">
          <li>${tr('ה־Add-on מעתיק בעצמו את')} <code class="ltr">custom_components/smplwise_bridge</code> ${tr('אל תיקיית ההגדרות של Home Assistant (השורה "התקנת האינטגרציה" למעלה). אם זה לא זמין: העתק את התיקייה מהמאגר אל')} <code class="ltr">/config/custom_components/</code>${tr(', או הוסף את המאגר ב־HACS כ־Custom repository מסוג Integration.')}</li>
          <li>${tr('הפעל מחדש את Home Assistant (הגדרות → מערכת → הפעלה מחדש) כדי שהרכיב ייטען.')}</li>
          <li>${tr('הגדרות → מכשירים ושירותים: אשר את')} <strong>SMPLWISE Bridge</strong> ${tr('שהתגלה (קוד הצימוד כבר מולא). אם לא הופיע: הוספת אינטגרציה → SMPLWISE Bridge והדבקת הכתובת והקוד מהמסך הזה.')}</li>
          <li>${tr('הסטטוס למעלה יתעדכן ל"מצומד"; ספריית המשתמשים נשלחת כל דקה ומאפשרת להקצות תפקידים למשתמשי HA.')}</li>
        </ol>
        <div class="muted">${tr('הגשר מריץ רק פעולות מרשימת ההיתר (תאורה, מתגים, מאווררים, תריסים, מנעולים, כפתורים, סקריפטים, סצנות) ורק עבור משתמש HA קיים ופעיל. ה־Supervisor token של ה־Add-on אינו משמש לפעולות.')}</div>
      </sw-card>
    </div>`;
  }

  set<K extends keyof ProductSettings>(key: K, value: ProductSettings[K]) {
    this.draft = { ...this.draft, [key]: value };
  }

  /** Same advisory rule for the two live-stream caps (never blocks the save; unknown capacity = no warning). */
  liveCapWarning(key: 'media.max_live_sessions' | 'remote.max_live_streams'): string {
    const channels = this.nvrChannels;
    const v = Number(this.value(key) ?? 0);
    if (!channels || !v || v * 2 <= channels) return '';
    const what = key === 'media.max_live_sessions' ? tr('זרמים חיים במקביל') : tr('זרמים חיים לכל כניסה מרחוק');
    return tr('{v} {what} זה יותר ממחצית הערוצים שה־NVR בנוי להם ({channels}). זה עלול להעמיס על ה־NVR ולפגוע בהקלטה. השמירה אפשרית.', { v, what, channels });
  }

  /** CR-029 S0 / S3: one dial of the installation's `plan.view`, the draft first (a partial object) then the stored value. */
  viewValue<K extends keyof NonNullable<ProductSettings['plan.view']>>(key: K, fallback: NonNullable<NonNullable<ProductSettings['plan.view']>[K]>): NonNullable<NonNullable<ProductSettings['plan.view']>[K]> {
    return (this.draft['plan.view']?.[key] ?? this.settings?.['plan.view']?.[key] ?? fallback) as NonNullable<NonNullable<ProductSettings['plan.view']>[K]>;
  }

  setView(patch: NonNullable<ProductSettings['plan.view']>): void {
    this.set('plan.view', { ...(this.draft['plan.view'] ?? {}), ...patch });
  }

  /** CR-029 S3: one key of `plan.bakes`, the draft first then the stored value. */
  bakeValue<K extends keyof NonNullable<ProductSettings['plan.bakes']>>(key: K, fallback: NonNullable<NonNullable<ProductSettings['plan.bakes']>[K]>): NonNullable<NonNullable<ProductSettings['plan.bakes']>[K]> {
    return (this.draft['plan.bakes']?.[key] ?? this.settings?.['plan.bakes']?.[key] ?? fallback) as NonNullable<NonNullable<ProductSettings['plan.bakes']>[K]>;
  }

  setBakes(patch: NonNullable<ProductSettings['plan.bakes']>): void {
    this.set('plan.bakes', { ...(this.draft['plan.bakes'] ?? {}), ...patch });
  }

  value<K extends keyof ProductSettings>(key: K): ProductSettings[K] | undefined {
    return (this.draft[key] ?? this.settings?.[key]) as ProductSettings[K] | undefined;
  }

  async save() {
    if (!Object.keys(this.draft).length) return;
    const tab = this.tab; // the tab whose save row asked (the answer may land after a tab switch)
    this.busy = true;
    this.setError(tab, '');
    try {
      const r = await patchSettings(this.draft);
      this.settings = r.settings;
      this.androidDownload = r.android_download ?? this.androidDownload;
      this.draft = {};
      invalidateSettings();
      applyWiskeyUi(r.settings as unknown as Record<string, unknown>); // the WisKey tabs follow at once, no reload
      // WisKey rc.37: the installation's density / wall defaults. UNIT-REDS-2830: fetched when it is needed; a panel that is not open yet reads them by itself
      void import('../wiskey/wiskey-prefs').then((m) => m.setInstallWiskeyView(r.settings as unknown as Record<string, unknown>)).catch(() => undefined);
      applyWiskeyHidden(r.settings as unknown as Record<string, unknown>); // ditto for a direct URL landing on "not available"
      applySnapshotHidden(r.settings as unknown as Record<string, unknown>); // ui.security_snapshot: the live overview tab follows
      setGlassScheme(r.settings['devices.glass_scheme']); // 2.4.4: every open glass surface follows at once
      void this.loadSiteLocation(); // CR-029 S2: the sun's location may have changed source
      this.flash(tr('ההגדרות נשמרו'), 2500);
    } catch (err) {
      this.setError(tab, describeError(err));
    } finally {
      this.busy = false;
    }
  }

  private renderDesign() {
    if (!isApi()) return nothing;
    const dirty = 'ui.tile_layout' in this.draft || 'ui.long_lists' in this.draft;
    // PAGING-SETTING-2439 (owner round 32, Q-SYS-5): the long lists of every control screen - pages (the default) or a list that scrolls
    // inside its own panel (the page itself never scrolls, Q-SYS-4)
    const longLists = isLongLists(this.value('ui.long_lists')) ? (this.value('ui.long_lists') as LongLists) : LONG_LISTS_DEFAULT;
    // owner 2026-09-29: the summary tiles' shape (Live overview, devices screens) - installation default + this browser
    const tileSetting = (this.value('ui.tile_layout') as TileLayoutSetting | undefined) ?? 'auto';
    const tileOverride = tileLayoutOverride();
    // review M5: the preview shows the INSTALLATION value being chosen; a local override is named next to it
    const previewLayout = resolveTileLayout(tileSetting);
    return html`<sw-card heading=${tr('עיצוב הממשק')}>
      <div class="row" data-tile-layout-row><span class="lbl">${tr('פריסת אריחים')}<span class="muted">${tr('אריחי הסיכום בתמונת המצב ובחשמל והתקנים: כרטיסים גבוהים, או קומפקטיים - מלבן עם הסמל לצד הערך. אוטומטי: קומפקטי בטלפון, כרטיסים במסך רחב. חל על כל המשתמשים אחרי שמירה; דפדפן שכבר פתוח מקבל את השינוי בטעינה הבאה של הדף')}</span></span><span class="ctl" style="display:flex;flex-direction:column;align-items:stretch;gap:4px"><sw-field><select data-set-tile-layout ?disabled=${!this.canEdit} @change=${(e: Event) => this.set('ui.tile_layout', (e.target as HTMLSelectElement).value as TileLayoutSetting)}>${TILE_LAYOUTS.map((v) => html`<option value=${v} .selected=${tileSetting === v}>${TILE_LAYOUT_LABEL[v]}</option>`)}</select></sw-field>${tileOverride ? html`<span class="muted" data-tile-override-note>${tr('עקיפה מקומית פעילה בדפדפן הזה: {v} ·', { v: TILE_LAYOUT_LABEL[tileOverride] })} <sw-button size="sm" variant="ghost" data-tile-override-clear @click=${() => { setTileLayoutOverride(null); this.requestUpdate(); }}>${tr('בטל עקיפה')}</sw-button></span>` : nothing}</span></div>
      <div class="row"><span class="lbl">${tr('פריסת אריחים בדפדפן הזה')}<span class="muted">${tr('עקיפה אישית שנשמרת במכשיר; לא משנה את ברירת המחדל')}</span></span><sw-field class="ctl"><select data-set-tile-override @change=${(e: Event) => { const v = (e.target as HTMLSelectElement).value; setTileLayoutOverride((TILE_LAYOUTS as readonly string[]).includes(v) ? (v as TileLayoutSetting) : null); this.requestUpdate(); }}><option value="" .selected=${!tileOverride}>${tr('לפי ברירת המחדל')}</option>${TILE_LAYOUTS.map((v) => html`<option value=${v} .selected=${tileOverride === v}>${TILE_LAYOUT_LABEL[v]}</option>`)}</select></sw-field></div>
      <div class="row" data-long-lists-row><span class="lbl">${t('longLists.label')}<span class="muted">${t('longLists.hint')}</span></span><sw-field class="ctl"><select data-set-long-lists ?disabled=${!this.canEdit} @change=${(e: Event) => this.set('ui.long_lists', isLongLists((e.target as HTMLSelectElement).value) ? ((e.target as HTMLSelectElement).value as LongLists) : LONG_LISTS_DEFAULT)}>${LONG_LISTS.map((v) => html`<option value=${v} .selected=${longLists === v}>${t(`longLists.${v}`)}</option>`)}</select></sw-field></div>
      <div class="tile-preview" data-tile-preview=${previewLayout} aria-label=${tr('תצוגה מקדימה: {v}', { v: previewLayout === 'compact' ? tr('קומפקטי') : tr('כרטיסים') })}>
        <sw-kpi icon="bolt" value="0/33" label=${tr('מתגים פעילים')} tone="neutral" layout=${previewLayout}></sw-kpi>
        <sw-kpi icon="lock" value="8/8" label=${tr('מנעולים נעולים')} detail=${tr('הכול נעול')} tone="live" layout=${previewLayout}></sw-kpi>
      </div>
      ${this.canEdit ? this.renderSaveRow({ tab: 'general', size: 'sm', disabled: !dirty || this.busy, onSave: () => this.saveDesign(), label: tr('שמור עיצוב') }) : nothing}
    </sw-card>`;
  }

  private async saveDesign() {
    await this.save();
    if (this.settings) setInstallationTileLayout(this.settings['ui.tile_layout']); // open screens follow at once
    if (this.settings) setLongListsMode(this.settings['ui.long_lists']); // PAGING-SETTING-2439: the open control screens follow at once
  }

  /** POLISH4-WP7: the ONE save row of the host's tabs (it was copied six times): the primary action first, the saved / error line next
   * to it, only on the tab that produced the message. `.foot.sticky` (settingsKitStyles) keeps it in view on a phone while a long tab
   * scrolls under it. `hook` is the data attribute the specs and the walkthroughs find the button by. */
  renderSaveRow(o: { tab: string; disabled: boolean; onSave: () => unknown; hook?: string; size?: 'sm'; label?: string }) {
    const here = this.tab === o.tab;
    const hook = unsafeStatic(o.hook ?? 'data-save-row');
    return shtml`<div class="foot sticky"><sw-button variant="primary" size=${o.size ?? 'md'} icon="check" ${hook} ?disabled=${o.disabled} @click=${o.onSave}>${o.label ?? tr('שמור')}</sw-button>${here && this.message ? html`<span class="msg ok" role="status"><sw-icon name="check" size=${13}></sw-icon>${this.message}</span>` : nothing}${here && this.errorOf(o.tab) ? html`<span class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${this.errorOf(o.tab)}</span>` : nothing}</div>`;
  }

  /** NVR-less mode: the neutral notice a settings section shows instead of NVR / video forms that could only fail. */
  renderNvrLessNotice(what: string) {
    return html`<sw-card heading=${tr('מצב ללא NVR')} subheading=${what} data-nvr-less-settings>
      <div class="muted">${tr('ההתקנה פועלת ללא NVR, ולכן ההגדרות של וידאו, הקלטות, ייצוא וחיפוש אירועים מוסתרות כאן. הן יחזרו כמו שהיו כשיחובר NVR בהגדרות ‹ חיבורים.')}</div>
    </sw-card>`;
  }

  /** CR-DIAG-DEFECTS-2436 (06:DIAG-3, owner decision O11 a): with a backend the General tab shows only what the server says - the
   * display zone in force, the two integration links and the health summary; the sample cards (fixed zone list, NVR time profile,
   * storage policy, always-on switches, fixed health sentence) stay in the demo, whose markup is unchanged (renderGeneralDemo). */
  private renderGeneral() {
    if (!isApi()) return this.renderGeneralDemo();
    const NVR = nvrLess();
    const zone = this.value('time.zone');
    return html`<div class="sections">
      ${this.renderDesign()}
      <system-design></system-design>
      <system-brand-logos></system-brand-logos>
      <system-brand-installer></system-brand-installer>
      <system-brand-colors></system-brand-colors>
      ${BUBBLE_SCREENS_ENABLED ? html`<system-look></system-look>` : nothing}
      <system-nav-size></system-nav-size>
      <system-mobile-options></system-mobile-options>
      <system-xs-options></system-xs-options>
      <sw-card heading=${tr('זמן ומיקום')}>
        <div class="row" data-general-zone><span class="lbl">${tr('אזור זמן לתצוגה')}<span class="muted">${tr('פנימית הכל UTC; שעון קיץ לפי התאריך המבוקש')}</span></span><span class="ltr">${typeof zone === 'string' && zone ? zone : '—'}</span></div>
      </sw-card>
      ${NVR ? this.renderNvrLessNotice(tr('מדיניות האחסון נקראת מה־NVR')) : nothing}
      <sw-card heading=${tr('אינטגרציות')}>
        <div class="row"><span class="lbl">${tr('go2rtc (חיצוני)')}<span class="muted">${tr('זרמים בשם smplwise_* בלבד · זרמים זרים לא ייגעו')}</span></span><sw-button size="sm" @click=${() => this.openTab('media')}>${tr('הגדרה')}</sw-button></div>
        <div class="row"><span class="lbl">${tr('גשר Arx')}<span class="muted">${tr('קטלוג ישויות, פעולות בשם המשתמש וספריית המשתמשים')}</span></span><sw-button size="sm" @click=${() => this.openTab('ha')}>${tr('הגדרה')}</sw-button></div>
      </sw-card>
      <sw-card heading=${tr('בריאות המערכת')}>${this.renderGeneralHealth()}</sw-card>
    </div>`;
  }

  /** CR-DIAG-DEFECTS-2436 (06:DIAG-3): the server's summary - the overall status in the health tab's words, then what needs a look. */
  private renderGeneralHealth() {
    const s = this.summary;
    const open = html`<sw-button size="sm" icon="activity" data-general-health-open @click=${() => this.openTab('health')}>${tr('הרצת דיאגנוסטיקה')}</sw-button>`;
    if (!s) {
      return this.summaryFailed
        ? html`<div class="row" data-general-health="failed"><span class="health"><i class="dot" data-status="error"></i><span class="lbl">${tr('מצב המערכת לא נטען')}<span class="muted">${this.summaryFailed}</span></span></span><span class="end"><sw-button size="sm" variant="ghost" @click=${() => void this.loadSummary()}>${tr('נסו שוב')}</sw-button>${open}</span></div>`
        : html`<div class="row" data-general-health="loading"><span class="health"><i class="dot" data-status="off"></i><span class="lbl">${tr('בודק את מצב המערכת…')}</span></span>${open}</div>`;
    }
    const label = s.status === 'ok' ? tr('הכל תקין') : s.status === 'warn' ? tr('יש מה לבדוק') : s.status === 'error' ? tr('יש תקלה') : STATUS_LABEL[s.status];
    const attention = s.items.filter((i) => i.status === 'warn' || i.status === 'error');
    const detail = attention.length ? attention.map((i) => `${i.label}: ${STATUS_LABEL[i.status]}`).join(' · ') : tr('כל הרכיבים תקינים');
    const checked = s.checked_at ? tr(' · נבדק {timeText}', { timeText: timeText(new Date(s.checked_at)) }) : '';
    return html`<div class="row" data-general-health=${s.status}><span class="health"><i class="dot" data-status=${s.status}></i><span class="lbl">${label}<span class="muted">${detail}${checked}</span></span></span>${open}</div>`;
  }

  /** The demo (no backend): the sample General tab exactly as before CR-DIAG-DEFECTS-2436 (its pixel baselines stay). */
  private renderGeneralDemo() {
    const NVR = nvrLess();
    return html`<div class="sections">
      ${this.renderDesign()}
      <system-design></system-design>
      <system-brand-logos></system-brand-logos>
      <system-brand-installer></system-brand-installer>
      <system-brand-colors></system-brand-colors>
      ${BUBBLE_SCREENS_ENABLED ? html`<system-look></system-look>` : nothing}
      <system-nav-size></system-nav-size>
      <system-mobile-options></system-mobile-options>
      <system-xs-options></system-xs-options>
      <sw-card heading=${tr('זמן ומיקום')}>
        <div class="row"><span class="lbl">${tr('אזור זמן לתצוגה')}<span class="muted">${tr('פנימית הכל UTC; שעון קיץ לפי התאריך המבוקש')}</span></span><sw-field class="ctl"><select><option>(UTC+02:00) Asia/Jerusalem</option></select></sw-field></div>
        ${NVR ? nothing : html`<div class="row"><span class="lbl">${tr('פרופיל זמן של ה־NVR')}<span class="muted">${tr('נקבע לפי ראיות לדגם ולקושחה')}</span></span><sw-field class="ctl"><select><option>${tr('hikvision · ds-76xx · שעון מקומי')}</option></select></sw-field></div>`}
        ${isApi() ? nothing : html`<div class="row"><span class="lbl">${tr('NTP במכשיר')}<span class="muted">${tr('pool.ntp.org · סטייה 2 שנ׳')}</span></span><sw-toggle checked label=${tr('פעיל')}></sw-toggle></div>`}
      </sw-card>
      ${NVR ? this.renderNvrLessNotice(tr('מדיניות האחסון נקראת מה־NVR')) : html`<sw-card heading=${tr('מדיניות אחסון (קריאה מה־NVR)')}>
        <div class="row"><span class="lbl">${tr('שמירת הקלטות')}</span><sw-field class="ctl"><select disabled><option>${tr('לפי מקום פנוי (overwrite)')}</option></select></sw-field></div>
        <div class="row"><span class="lbl">${tr('כשהאחסון מתמלא')}</span><sw-field class="ctl"><select disabled><option>${tr('דריסת הישן ביותר')}</option></select></sw-field></div>
        <div class="row"><span class="lbl">${tr('התראת אחסון נמוך')}<span class="muted">${tr('מתחת ל־10% פנוי')}</span></span><sw-toggle checked label=${tr('פעיל')}></sw-toggle></div>
      </sw-card>`}
      <sw-card heading=${tr('אינטגרציות')}>
        <div class="row"><span class="lbl">${tr('go2rtc (חיצוני)')}<span class="muted">${tr('זרמים בשם smplwise_* בלבד · זרמים זרים לא ייגעו')}</span></span><span class="end"><sw-toggle checked label=${tr('מופעל')}></sw-toggle><sw-button size="sm" @click=${() => this.openTab('media')}>${tr('הגדרה')}</sw-button></span></div>
        <div class="row"><span class="lbl">${tr('גשר Arx')}<span class="muted">${tr('קטלוג ישויות, פעולות בשם המשתמש וספריית המשתמשים')}</span></span><sw-button size="sm" @click=${() => this.openTab('ha')}>${tr('הגדרה')}</sw-button></div>
      </sw-card>
      <sw-card heading=${tr('בריאות המערכת')}>
        <div class="row"><span class="health"><i class="dot"></i><span class="lbl">${tr('מצב חלקי')}<span class="muted">${tr('גשר HA טרם חובר · שאר הרכיבים תקינים')}</span></span></span><sw-button size="sm" icon="activity">${tr('הרצת דיאגנוסטיקה')}</sw-button></div>
      </sw-card>
    </div>`;
  }

  async loadSkins() {
    if (!isApi()) return;
    try {
      this.skins = await getSkinsStatus();
    } catch {
      this.skins = null;
    }
  }

  async loadReport(fresh = false) {
    if (!isApi()) return;
    this.reportBusy = true;
    this.setLoadFailed('health', '');
    try {
      this.report = await healthReport(fresh);
    } catch (err) {
      this.setLoadFailed('health', describeError(err));
    } finally {
      this.reportBusy = false;
    }
  }

  /** RECORDER-ALERT-LINK-2630: the steps of `target` (the card's recorder, or the one the alert's link names); null = the first recorder. */
  openPushHelp(target: PushHelpTarget | null) {
    this.pushHelpTarget = target;
    void loadPushHelp().then((ok) => {
      this.pushHelpFailed = !ok;
      this.pushHelpOpen = ok;
    });
  }

  async loadBackups() {
    if (!isApi()) return;
    this.setLoadFailed('backup', '');
    try {
      const api = await import('../api/backup'); // UNIT-REDS-2830: with the backup tab, not with the screen
      void api.getMeterBackup().then((m) => (this.meterBackup = m));
      const r = await api.listBackups();
      this.backups = r.backups;
      this.backupPolicy = r.policy;
      this.backupMax = r.max_upload_bytes ?? null;
      this.backupTotal = { all: r.bytes, free: r.free_bytes ?? null };
      this.backupParts = typeof r.upload_chunk_bytes === 'number';
      this.backupFailed = r.failed ?? null;
      this.restoreStopped = r.restore_interrupted ?? null;
      this.backupLeftOut = r.not_included;
    } catch (err) {
      this.setLoadFailed('backup', describeError(err));
      this.backups = [];
    }
  }

  /** DOCS-ONBOARDING-2530: the support tab reads the versions it shows (the bridge and the home system come with /ha/status) and this
   * user's own getting-started choice. Read-only: nothing here contacts a device. */
  private async loadSupport() {
    if (!onboardingLoaded()) void loadOnboardingDismissal().then(() => this.requestUpdate());
    if (!isApi() || this.ha) return;
    try {
      this.ha = await haStatus();
    } catch {
      /* the two rows say "unknown" */
    }
  }

  /** The open tab's body. CR-DIAG-TABS-2440: a tab with cards of its own waits for their chunk (see TAB_CHUNKS). */
  private renderTab() {
    const chunk = TAB_CHUNKS[this.tab] ? this.tabChunks.get(this.tab) : 'ready';
    if (chunk === 'failed')
      return html`<div class="sections"><sw-state-panel compact state="error" heading=${tr('הלשונית לא נטענה')} hint=${tr('בדקו את החיבור ונסו שוב')} actionLabel=${tr('נסו שוב')} data-tab-chunk-failed @action=${() => this.retryTabChunk(this.tab)}></sw-state-panel></div>`;
    if (chunk !== 'ready') return html`<div class="sections" data-tab-chunk-loading><sw-state-panel compact state="loading"></sw-state-panel></div>`;
    const view = SystemDiagnostics.tabViews[this.tab]; // SETTINGS-SPLIT-2640: set by the tab's view module, which came with the chunk
    if (view) return view(this);
    return this.tab === 'general' ? this.renderGeneral() : this.tab === 'tabs' ? html`<system-tabs-config></system-tabs-config>` : this.tab === 'buildings' ? html`<system-mapping></system-mapping>` : this.tab === 'ha' ? this.renderHa() : this.tab === 'mobile' ? html`<system-presence></system-presence>` : nothing;
  }

  render() {
    const tabs = this.layoutKnown() ? tabsFor(this.accessLayout()) : TABS; // SETTINGS-INTERCOM-CARDS-2401: layout b adds "הכרזות וקול"
    const cur = tabs.find((t) => t.id === this.tab) ?? tabs[0];
    return html`
      <sw-page crumbs=${cur.id === 'general' ? tr('הגדרות') : tr('הגדרות | כללי')} heading=${cur.label} subheading=${`${(cur.id === VOICE_TAB ? sct().voiceTabSub : TAB_SUB[cur.id]) ?? ''}${isApi() ? '' : tr(' · נתוני הדגמה')}`}>
        <sw-tabs underline data-settings-tabs .variant=${this.phoneSelect ? 'dropdown' : this.tabsMode.props('').variant} ?adaptive=${this.phoneSelect ? false : this.tabsMode.props('').adaptive} ?tall=${this.phoneSelect} ?block=${this.phoneSelect} dd-style=${this.tabsMode.ddStyle} dd-size=${this.tabsMode.ddSize} dd-ring=${this.tabsMode.ddRing} dd-panel=${this.tabsMode.ddPanel} group-label=${tr('קטגוריה')} .items=${tabs} .active=${this.tab} @change=${(e: CustomEvent<{ id: string }>) => this.openTab(e.detail.id)}></sw-tabs>
        ${this.message && this.tab === 'ha' ? html`<div class="msg ok" role="status"><sw-icon name="check" size=${13}></sw-icon>${this.message}</div>` : nothing}
        ${this.errorOf('ha') && this.tab === 'ha' ? html`<div class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${this.errorOf('ha')}</div>` : nothing}
        ${this.renderTab()}
      </sw-page>
    `;
  }
}

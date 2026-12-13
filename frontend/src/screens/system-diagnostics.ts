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
import { toggled } from '../components/sw-toggle';
import '../components/sw-icon';
import '../components/sw-state-panel';
import { sa } from '../i18n/search-access';
import { parseSearchRoles, searchModeOf } from '../api/search-access';
import { logout as arxLogout } from '../arx/auth';
import { demoHealth, demoJobs } from '../fixtures/catalog';
import { can, canAnywhere, isApi, nvrLess, onRemote, session, LOCAL_ONLY_GENERIC } from '../api/session';
import { getSettings, listSessions, listStreams, patchSettings, streamStateLabel, syncStreams, type AndroidDownloadStatus, type MediaStream, type ProductSettings } from '../api/media';
import { invalidateSettings, TRANSPORT_DEFAULT, transportLabel } from '../api/prefs';
import { h265MemorySummary, normalizePolicy, primeH265Support, readH265Memory, resetH265Failures, type H265Policy, type H265Report } from '../api/h265-support';
import { webrtcAnswerMs } from '../api/video-policy'; // NMC-VIDEO-2632: the answer-wait setting, read like the player reads it

/** LIVE-H265-2341: הגדרות › וידאו ומדיה › "קידוד H.265 בדפדפן" (media.h265_policy). */
const H265_POLICY_OPTIONS: [H265Policy, string][] = [['auto', tr('אוטומטי — ברירת המחדל')], ['sub', tr('תמיד זרם משני')], ['transcode', tr('תמיד המרה')], ['off', tr('כבוי (הזרם כמו שהוא)')]];
/** CAM-H264-VERIFY-2361: הגדרות › וידאו ומדיה › "מצלמה שה־NVR מסרב לשנות" (nvr.batch_on_refusal) - owner 2026-11-02: skip is the default. */
const REFUSAL_OPTIONS: ['skip' | 'stop', string][] = [['skip', tr('לדלג ולהמשיך — ברירת המחדל')], ['stop', tr('לעצור את כל שינוי הקידוד')]];
/** H265-FIRST-2640 (owner 12.12): "המרות במקביל" - the default is 4 (was 2), the server's limit 16. */
const TRANSCODES_DEFAULT = 4;
const TRANSCODE_CHOICES = [0, 1, 2, 3, 4, 6, 8, 12, 16];
import { ApiError, describeError, get } from '../api/client';
import { loadOnboardingDismissal, ONBOARDING_HREF, onboardingDismissed, onboardingLoaded, parseEnabled, restoreOnboarding, setOnboardingEnabled } from '../api/onboarding'; // DOCS-ONBOARDING-2530: the support tab's getting-started card
import { navigate, parseRoute, replaceRoute } from '../router';
import { settingsStyles } from '../styles/settings';
import { TabsModeController, settingsNavOf } from '../shell/tabs-mode';
import { bridgePairing, haStatus, fmtTime, installBridge, regenHint, regenMessage, type BridgePairing, type HaIntegrationStatus, type HaStatus } from '../api/ha';
import '../components/sw-kpi';
import { TILE_LAYOUT_LABEL, TILE_LAYOUTS, resolveTileLayout, setInstallationTileLayout, setTileLayoutOverride, tileLayoutOverride, type TileLayoutSetting } from '../api/tile-layout';
import { LONG_LISTS, LONG_LISTS_DEFAULT, type LongLists } from '../api/screen-display';
import { isLongLists, setLongListsMode } from '../api/long-lists';
import { bpt } from '../i18n/backup-password';
import { obr, obrApiError } from '../i18n/backup-offbox-restore';
import { localSafetyOn, safetyBody, scopeFromSetting } from '../api/backup-offbox';
import { KIND_LABEL, TABLE_LABEL, backupDownloadUrl, createBackup, deleteBackup, fmtBytes, getMeterBackup, listBackups, restoreBackup, setMeterBackup, uploadBackup, type BackupEntry, type MeterBackupSetting } from '../api/backup';
import '../components/sw-dialog';
import { STATUS_KIND, STATUS_LABEL, fmtUptime, healthReport, healthSummary, type HealthReport, type HealthSummary } from '../api/health';
import { NOTICE_AFTER_CHOICES, noticeAfterLabel, noticeAfterValue } from '../api/video-services';
import { applyWiskeyUi, applyWiskeyHidden, applySnapshotHidden, type WiskeyScreen } from '../shell/nav';
import { setInstallWiskeyView } from '../wiskey/wiskey-prefs';
import { getSkinsStatus, runSkinsTest, type SkinsStatus, type SkinsTestResult } from '../api/skins';
import { GLASS_SCHEMES, devicesPrefsOf, setGlassScheme, type DevicesStyle } from './devices-style';
import type { AreaRowChange } from './area-row-editor';
import './system-nav-size'; // UI round 1b: הגדרות › כללי › גודל הניווט
import './system-design'; // design foundation: הגדרות › כללי › מראה המערכת (skin, light / dark)
import './system-look'; // Bubble foundation: הגדרות › כללי › מראה (the look dials)
import './system-mobile-options'; // owner 2026-09-30: הגדרות › כללי › אפשרויות נייד
import './system-xs-options'; // 2.29.0: הגדרות › כללי › חתך הבניין והמפה הסינופטית
import './system-brand-logos'; // LOGOS-295: הגדרות › כללי › מראה המערכת › לוגו ושם המערכת (company logo, size, dark background, tab title)
import './system-brand-installer'; // WHITELABEL097-295: הגדרות › כללי › מראה המערכת › מיתוג מתקין (default off)
import './system-brand-colors';// 2.4.4: הגדרות › כללי › צבעי המותג (accent, switch-on colour)
import type { FoldCard } from '../components/sw-fold-cards';
import {
  ACCESS_CARDS,
  ACCESS_LAYOUT_DEFAULT,
  ACCESS_LAYOUT_KEY,
  ACCESS_LAYOUTS,
  ACCESS_TAB,
  VOICE_TAB,
  isCardsLayout,
  FOLD_SUMMARY_EVENT,
  areaSummary,
  browserStorage,
  loadOpenCard,
  parseAccessLayout,
  parseCard,
  pickOpenCard,
  saveOpenCard,
  screensSummary,
  tabOfCard,
  toggleCard,
  withUnsaved,
  type AccessCardId,
  type AccessLayout,
  type FoldSummaryDetail,
} from '../access-control/settings-cards-logic';
import { sct } from '../i18n/settings-cards';
import { tr } from '../i18n/msg/system-a';
import { loadPushHelp, pushHelpFailedPanel } from '../components/recorder-push-help-lazy';
import { pushHelpOfCheck, pushHelpParam, type PushHelpTarget } from '../components/recorder-alert-link-logic';
import { tr as trm } from '../i18n/msg/mfa';
import { loadTree } from '../api/catalog';
import type { Site } from '../api/types';
import type { DevicesPick } from './devices-theme-picker';
import { inAndroidApp, switchServer } from '../arx/android-app';
import { offerSwitchOn, supersededNotice } from '../arx/android-download';
import { SkinController } from '../design/skin';
import { BUBBLE_SCREENS_ENABLED } from '../design/skins'; // BUBBLECLEAN-297: the Look dials card is bubble-only, hidden while the skin is frozen
import { bubbleChrome } from '../styles/bubble-chrome';
import { syncDisconnectedText } from '../api/ha-sync-status';
import { OWN_MODES, QUALITY_MODES, QUALITY_MODE_HINT, QUALITY_MODE_LABEL, modeFromWire, modeToWire, ownModeFromWire, type QualityWire } from '../map/quality-mode';
import { RUNG_HE, type QualityMode } from '../map/quality-ladder';
import { loadOwnMode, saveOwnMode } from '../api/plan-quality';
import { planViewPrefs, type SiteLocation } from '../api/plan-view';
import { timeText, dayTimeText } from '../api/day-format';
import { WALL_PHONE_BAR_HINT, WALL_PHONE_BAR_LABEL, WALL_PHONE_BAR_OPTIONS, wallPhoneBarMode, type WallPhoneBarMode } from './wall-phone-bar';
import { wallFillScreen } from './wall-paging';
import { DENSITY_STEPS, eventMarkMinutes, flagSetting, wallModeOf, type WallMode } from './wall-layout';
import { ToastController } from '../components/toast-controller';
const WALL_MODE_OPTIONS: [WallMode, string][] = [['grid', tr('רשת (מומלץ)')], ['focus', tr('מוקד')], ['floors', tr('לפי קומות (חדר בקרה)')]];
/** CAMWALL-REDESIGN-2630: the wall's density keys; a count stored before them (e.g. 16) stays listed as itself (the wall shows the key above it) */
const wallCountSteps = (cur: number): number[] => (cur > 0 && !DENSITY_STEPS.includes(cur) ? [...DENSITY_STEPS, cur].sort((a, b) => a - b) : [...DENSITY_STEPS]);

/** הגדרות › מתגי מסכי כניסה: the SMPLWISE WisKey screens that can show either WisKey's own panel or the screen built here. */
const ACCESS_SCREENS: { screen: WiskeyScreen; label: string; href: string; detail: string }[] = [
  { screen: 'overview', label: tr('מרכז הכניסה'), href: '#/wiskey/overview', detail: tr('עמדות, צלצולים, פתיחת דלת ושיחה') },
  { screen: 'events', label: tr('פעילות'), href: '#/wiskey/events', detail: tr('יומן הכניסות והאירועים') },
  { screen: 'people', label: tr('אנשים'), href: '#/wiskey/people', detail: tr('כולל עורך האדם וקליטת כרטיס שנפתחים ממנו') },
  { screen: 'stations', label: tr('תחנות ודלתות'), href: '#/wiskey/devices', detail: tr('התחנות, פתיחת דלת, מענה לשיחה והכרזה; לשונית "עמדות" של WisKey') },
  { screen: 'schedules', label: tr('לוחות זמנים'), href: '#/wiskey/schedules', detail: tr('תוכניות הדלתות, ספריית לוחות הזמנים והצעות הפריסה, לצפייה בלבד; ב־WisKey הם בכלי הניהול, ולכן בבחירת WisKey אין לשונית נפרדת') },
];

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

/** DOCS-ONBOARDING-2530: the support tab's versions in the static demo (no backend to ask). */
const DEMO_VERSIONS = { server: '2.53.0', bridge: '0.10.9', home: '2026.11.2' } as const;

/** ANDROID-DEFAULT-URL-2610 (review M2): a saved download address whose version is older or unlabelled is not offered; say so. */
function androidDownloadNote(s: AndroidDownloadStatus | null) {
  const n = supersededNotice(s);
  if (!n) return nothing;
  return html`<div class="row" role="status" data-android-download-superseded><span class="lbl">${n.unlabelled
    ? tr('לכתובת השמורה אין תווית גרסה; מוצעת גרסה {v}', { v: n.version })
    : tr('הכתובת השמורה מציעה גרסה ישנה; מוצעת גרסה {v}', { v: n.version })}</span></div>`;
}

/** SC28 — system settings (board 3 screen 23): underline tabs, label / control rows; the media tab is live against the backend. */
@customElement('system-diagnostics')
export class SystemDiagnostics extends LitElement {
  /** 0.1.157: the bubble skin's chrome keys on the host's data-skin (styles/bubble-chrome.ts). */
  readonly bubbleSkin = new SkinController(this);
  /** 0.1.157: the settings sub-tabs (11) follow the tabs mode and the dropdown style of the settings group like every other tab row. */
  // release 2.10.0: UXFIX-NAV-295's phone-only dropdown was reverted (owner rule 0.1.157: no phone-only gate; owner decision pending).
  private tabsMode = new TabsModeController(this, 'settings');
  @state() private tab = 'general';
  /** PHONENAV-295 (owner 2026-10-21): at phone width a user who chose "dropdown" (Settings > General > Tabs, a personal preference) gets the sub-pages as ONE select instead of the tab row. */
  @state() private phone = typeof matchMedia === 'function' && matchMedia('(max-width: 767px)').matches;
  private phoneMq: MediaQueryList | null = null;
  private readonly onPhoneMq = (e: MediaQueryListEvent) => { this.phone = e.matches; };
  private get phoneSelect(): boolean { return this.phone && settingsNavOf() === 'dropdown'; }
  @state() private settings: ProductSettings | null = null;
  @state() private canEdit = false;
  /** HEALTH-WARN-2620: "איך מגדירים?" under the alarm channel of a recorder that sends its alarms by push (the dialog is its own chunk). */
  @state() private pushHelpOpen = false;
  @state() private pushHelpFailed = false;
  /** RECORDER-ALERT-LINK-2630: the recorder the open steps are for (null = the first recorder, the dialog's own default). */
  @state() private pushHelpTarget: PushHelpTarget | null = null;
  /** The viewer's own 3D mode (null = the installation default; undefined = not read / no backend). */
  @state() private ownQuality: QualityMode | null | undefined = undefined;
  /** CR-029 S2: the location the sun uses (GET /plan-view/prefs `location`); null = not read / no backend. */
  @state() private siteLoc: SiteLocation | null = null;
  @state() private nvrChannels: number | null = null;
  /** ANDROID-DEFAULT-URL-2610: which Android app the sign-in page offers (editors only; null = not reported). */
  @state() private androidDownload: AndroidDownloadStatus | null = null;
  @state() private floorTree: Site[] = [];
  @state() private draft: Partial<ProductSettings> = {};
  @state() private streams: MediaStream[] | null = null;
  @state() private go2rtc: Record<string, unknown> | null = null;
  /** H265-FIRST-2640: what THIS device decodes (the player's own probe) and the transports it was seen failing on */
  @state() private h265Device: { report: H265Report; memory: ReturnType<typeof h265MemorySummary> } | null = null;
  @state() private foreign = 0;
  @state() private sessions: { id: string; camera_id: string; stream: string; username: string; seconds: number; bytes_down: number }[] = [];
  @state() private busy = false;
  /** CR-CMP2-TOAST-2440 (07:F12): the flash message and its one timer (stopped when the element leaves the page). */
  private readonly toaster = new ToastController(this, { ms: 2500 });
  private get message(): string {
    return this.toaster.text;
  }
  /** POLISH4-WP7: why the bridge status, the health report or the backup list could not be read (their own error state, with a retry).
   * CR-DIAG-DEFECTS-2436 (06:DIAG-4): one entry per tab, so a failure on one tab is never drawn on another. */
  @state() private loadFailed: Record<'ha' | 'health' | 'backup', string> = { ha: '', health: '', backup: '' };
  /** CR-DIAG-DEFECTS-2436 (06:DIAG-4): the error line of each tab (keyed by tab id), shown only on that tab. */
  @state() private errors: Record<string, string> = {};
  /** The product settings could not be read (the layout of the tabs is then the default one). */
  private settingsFailed = false;
  /** CR-DIAG-DEFECTS-2436 (06:DIAG-3): the server's cheap health summary for the General tab (null = not read yet). */
  @state() private summary: HealthSummary | null = null;
  @state() private summaryFailed = '';
  /** CR-DIAG-DEFECTS-2436 (06:MSG-1): the one timer that clears `message`; a newer message restarts it, disconnect clears it. */
  private copiedTimer: ReturnType<typeof setTimeout> | undefined;
  @state() private version = '';
  @state() private ha: HaStatus | null = null;
  @state() private pairing: BridgePairing | null = null;
  @state() private showCode = false;
  @state() private regenArmed = false;
  @state() private copied = false;
  @state() private report: HealthReport | null = null;
  @state() private reportBusy = false;
  @state() private backups: BackupEntry[] | null = null;
  @state() private backupPolicy: Record<string, number> = {};
  @state() private backupBusy = false;
  @state() private backupNote = '';
  /** BACKUP-HASH-ENC: typed at create / restore time, sent once, cleared right after; never stored or logged. */
  @state() private backupPassword = '';
  @state() private restorePassword = '';
  @state() private restoreSkip = false;
  @state() private restoreCanSkip = false;
  @state() private backupMinBusy = false;
  // OFFBOX-RESTORE-2300 (owner 2026-10-30): the safety backup before a local restore - its switch (a setting) and its own password
  @state() private localSafetyBusy = false;
  @state() private restoreSafety = '';
  @state() private backupMsg = '';
  @state() private meterBackup: MeterBackupSetting | null = null;
  @state() private meterBackupBusy = false;
  @state() private meterBackupError = '';
  @state() private skins: SkinsStatus | null = null;
  @state() private skinsTest: SkinsTestResult | null = null;
  @state() private skinsBusy = false;
  @state() private skinsError = '';
  @state() private restoreTarget: BackupEntry | null = null;
  @state() private removeTarget: BackupEntry | null = null;
  @state() private restoreMode: 'replace' | 'merge' = 'replace';
  @state() private restoreAccess = false;
  @state() private restoreConfirm = '';
  /** SETTINGS-INTERCOM-CARDS-2401 (layout a): the card opened in this visit ('' = all closed on a narrow screen; null = none chosen yet:
   * the remembered card, else the first), whether the cards stand beside their headers (a wide list), and what each card's own component
   * reported - its summary line and whether it draws anything for this viewer. `accessLink` is the `?card=` of the address, applied once
   * the layout is known. */
  @state() private accessOpen: AccessCardId | '' | null = null;
  @state() private accessWide = true;
  @state() private foldSummary: Partial<Record<AccessCardId, string>> = {};
  @state() private foldPresent: Partial<Record<AccessCardId, boolean>> = {};
  private accessLink: AccessCardId | null = null;
  @state() private health: { discovery?: Record<string, unknown>; video_codecs?: VideoCodecs; remote?: { live_streams?: number } } | null = null;

  static styles = [settingsStyles, css`
    .steps {
      margin: 0;
      padding-inline-start: 20px;
      font-size: var(--sw-fs-sm);
      line-height: 1.6;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    /* K88: the plan.surfaces check rows */
    .chk {
      display: flex;
      align-items: center;
      gap: 8px;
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
      padding: 12px 14px;
      background: var(--sw-surface-2);
      display: flex;
      flex-direction: column;
      gap: 6px;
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
      gap: 8px;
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
      gap: 6px;
      margin-block-start: 8px;
    }
    .brow {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 8px 12px;
      align-items: center;
      padding: 10px 12px;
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
      gap: 8px;
      flex-wrap: wrap;
    }
    .brow .sub {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      margin-block-start: 2px;
    }
    .brow .acts {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .brow a {
      text-decoration: none;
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
      padding: 8px 10px;
      font: inherit;
      font-family: var(--sw-font-mono);
      direction: ltr;
      margin-block-start: 8px;
      color: var(--sw-text);
      background: var(--sw-surface);
    }
    /* owner 2026-09-29: the live preview of "פריסת אריחים" (two sample tiles in the chosen shape) */
    .tile-preview {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 170px));
      gap: 8px;
      padding-block: 4px 8px;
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
      gap: 12px;
      padding: 10px 0;
      border-block-end: 1px solid var(--sw-border);
    }
    .swatch {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 6px;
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
      gap: 6px;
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
      padding: 8px;
      display: grid;
      grid-template-columns: 44px 1fr 1fr;
      grid-template-rows: 1fr 1fr;
      gap: 6px;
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
      gap: 8px;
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
  private flash(text: string, ms: number) {
    this.toaster.show(text, { ms });
  }

  /** CR-DIAG-DEFECTS-2436 (06:DIAG-4): the error line of one tab ('' clears it). */
  private setError(tab: string, text: string) {
    if ((this.errors[tab] ?? '') !== text) this.errors = { ...this.errors, [tab]: text };
  }

  private errorOf(tab: string): string {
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
  private layoutKnown(): boolean {
    return !isApi() || this.settings !== null || this.settingsFailed;
  }

  /** SETTINGS-INTERCOM-CARDS-2401: the saved layout of "מתגי מסכי כניסה" (a change applies after its save). */
  private accessLayout(): AccessLayout {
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

  private openTab(id: string, write = true) {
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
    this.siteLoc = (await planViewPrefs(true).catch(() => null))?.location ?? null;
  }

  /** The site-location rows (Plan Studio 6 sun): the home's location by default, an explicit manual override on request.
   * Shown to system.configure holders only (SEC247 I3: the server sends the override values to them only). */
  private renderSiteLocation(api: boolean) {
    const ro = !api || !this.canEdit;
    const mode = this.value('site.location_source') === 'manual' ? 'manual' : 'home';
    const home = this.siteLoc?.home ?? null;
    // CR-HA-WORDING-2443 (lead decision 3a of CR-UI-POLISH-2443): these rows read their text through msg/system-a; the Hebrew is
    // unchanged. A settings screen, so "Home Assistant" stays where the Hebrew says it (owner Q-DES-10).
    const homeLine = home
      ? `${tr('מיקום הבית בהגדרות Home Assistant: {lat}, {lon}', { lat: home.latitude.toFixed(2), lon: home.longitude.toFixed(2) })}${home.time_zone ? ` · ${home.time_zone}` : ''}`
      : tr('מיקום הבית עדיין לא נקרא מ־Home Assistant; עד אז השמש מחושבת למרכז הארץ');
    const coord = (key: 'site.latitude' | 'site.longitude', attr: string, label: string) => html`<sw-field class="ctl"><input type="text" inputmode="decimal" data-ltr
        aria-label=${label} placeholder=${label} data-set-site=${attr} ?disabled=${ro} .value=${String(this.value(key) ?? '')}
        @change=${(e: Event) => this.set(key, (e.target as HTMLInputElement).value.trim())} /></sw-field>`;
    return html`<div class="row" data-set-site-location-row><span class="lbl">${tr('מיקום האתר לשמש בתלת־ממד')}<span class="muted">${homeLine}</span></span>
        <sw-field class="ctl"><select data-set-site-location ?disabled=${ro} @change=${(e: Event) => this.set('site.location_source', (e.target as HTMLSelectElement).value === 'manual' ? 'manual' : 'home')}>
          <option value="home" ?selected=${mode === 'home'}>${tr('לפי מיקום הבית (ברירת מחדל)')}</option><option value="manual" ?selected=${mode === 'manual'}>${tr('ידני')}</option>
        </select></sw-field></div>
      ${mode === 'manual'
        ? html`<div class="row" data-set-site-manual-row><span class="lbl">${tr('מיקום ידני')}<span class="muted">${tr('קו רוחב וקו אורך במעלות (צפון ומזרח חיוביים); בלי שניהם — מיקום הבית')}</span></span>
            ${coord('site.latitude', 'lat', tr('קו רוחב'))}${coord('site.longitude', 'lon', tr('קו אורך'))}</div>`
        : nothing}`;
  }

  /** מצב התצוגה שלי: the viewer's own 3D mode ('' = back to the installation default), the same key the 3D toolbar writes. */
  private async saveOwnQuality(value: string) {
    const mode = value === '' ? null : ownModeFromWire(value);
    if (value !== '' && mode === null) return;
    this.ownQuality = mode;
    await saveOwnMode(mode);
  }

  /** H265-FIRST-2640: ask this device (the same probe the player uses) for the "H.265 במכשיר הזה" row. */
  private async loadH265Device() {
    try {
      const report = await primeH265Support();
      this.h265Device = { report, memory: h265MemorySummary(readH265Memory()) };
    } catch {
      this.h265Device = null;
    }
  }

  private resetH265Device() {
    resetH265Failures();
    void this.loadH265Device();
  }

  private async loadMedia() {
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

  private async loadHa(regenerate = false) {
    if (!isApi()) return;
    this.setError('ha', '');
    this.setLoadFailed('ha', '');
    try {
      this.ha = await haStatus();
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
    }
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
      this.toaster.show(text, { ms: 0 });
      await this.loadHa();
      this.flash(text, 6000);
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
            <div class="row"><span class="lbl">${tr('רישום ישויות (registry)')}<span class="muted">${tr('עודכן {fmtTime} · תמונת מצב {fmtTime2}', { fmtTime: fmtTime(s?.last_registry_at), fmtTime2: fmtTime(s?.last_snapshot_at) })}</span></span><sw-button size="sm" @click=${() => navigate('/system/entities')}>${tr('לקטלוג')}</sw-button></div>`}
      </sw-card>
      <sw-card heading=${tr('גשר Arx (אינטגרציה ב־Home Assistant)')} subheading=${tr('פעולות על ישויות רצות רק דרך הגשר, בזהות המשתמש, לפי ההרשאות של Home Assistant')}>
        ${h
          ? html`${this.renderIntegration(h)}<div class="row"><span class="lbl">${tr('צימוד')}<span class="muted">${h.bridge.paired ? tr('מצומד מאז {fmtTime}', { fmtTime: fmtTime(h.bridge.paired_at) }) : tr('לא מצומד — פעולות HA ייחסמו עד להתקנת הגשר')}</span></span><sw-badge kind=${h.bridge.paired ? 'live' : 'stale'} label=${h.bridge.paired ? tr('מצומד') : tr('לא מצומד')}></sw-badge></div>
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

  private set<K extends keyof ProductSettings>(key: K, value: ProductSettings[K]) {
    this.draft = { ...this.draft, [key]: value };
  }

  /** Advisory only (never blocks the save): more playback sessions than half of the recorder's channels. Unknown capacity = no warning. */
  private playbackWarning(): string {
    const channels = this.nvrChannels;
    const v = Number(this.value('playback.max_sessions') ?? 0);
    if (!channels || !v || v * 2 <= channels) return '';
    return tr('{v} סשני ניגון במקביל זה יותר ממחצית הערוצים שה־NVR בנוי להם ({channels}). זה עלול להעמיס על ה־NVR ולפגוע בהקלטה ובצפייה החיה. השמירה אפשרית.', { v, channels });
  }

  /** Same advisory rule for the two live-stream caps (never blocks the save; unknown capacity = no warning). */
  private liveCapWarning(key: 'media.max_live_sessions' | 'remote.max_live_streams'): string {
    const channels = this.nvrChannels;
    const v = Number(this.value(key) ?? 0);
    if (!channels || !v || v * 2 <= channels) return '';
    const what = key === 'media.max_live_sessions' ? tr('זרמים חיים במקביל') : tr('זרמים חיים לכל כניסה מרחוק');
    return tr('{v} {what} זה יותר ממחצית הערוצים שה־NVR בנוי להם ({channels}). זה עלול להעמיס על ה־NVR ולפגוע בהקלטה. השמירה אפשרית.', { v, what, channels });
  }

  /** CR-029 S0 / S3: one dial of the installation's `plan.view`, the draft first (a partial object) then the stored value. */
  private viewValue<K extends keyof NonNullable<ProductSettings['plan.view']>>(key: K, fallback: NonNullable<NonNullable<ProductSettings['plan.view']>[K]>): NonNullable<NonNullable<ProductSettings['plan.view']>[K]> {
    return (this.draft['plan.view']?.[key] ?? this.settings?.['plan.view']?.[key] ?? fallback) as NonNullable<NonNullable<ProductSettings['plan.view']>[K]>;
  }

  private setView(patch: NonNullable<ProductSettings['plan.view']>): void {
    this.set('plan.view', { ...(this.draft['plan.view'] ?? {}), ...patch });
  }

  /** CR-029 S3: one key of `plan.bakes`, the draft first then the stored value. */
  private bakeValue<K extends keyof NonNullable<ProductSettings['plan.bakes']>>(key: K, fallback: NonNullable<NonNullable<ProductSettings['plan.bakes']>[K]>): NonNullable<NonNullable<ProductSettings['plan.bakes']>[K]> {
    return (this.draft['plan.bakes']?.[key] ?? this.settings?.['plan.bakes']?.[key] ?? fallback) as NonNullable<NonNullable<ProductSettings['plan.bakes']>[K]>;
  }

  private setBakes(patch: NonNullable<ProductSettings['plan.bakes']>): void {
    this.set('plan.bakes', { ...(this.draft['plan.bakes'] ?? {}), ...patch });
  }

  private value<K extends keyof ProductSettings>(key: K): ProductSettings[K] | undefined {
    return (this.draft[key] ?? this.settings?.[key]) as ProductSettings[K] | undefined;
  }

  private async save() {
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
      setInstallWiskeyView(r.settings as unknown as Record<string, unknown>); // WisKey rc.37: the installation's density / wall defaults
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

  private async sync() {
    this.busy = true;
    this.setError('media', '');
    try {
      const r = await syncStreams();
      this.toaster.show(tr('זרמים: {created} נוצרו, {updated} עודכנו, {unchanged} ללא שינוי · {foreign_streams_untouched} זרמים זרים לא נגעו', { created: r.created, updated: r.updated, unchanged: r.unchanged, foreign_streams_untouched: r.foreign_streams_untouched }), { ms: 0 });
      await this.loadMedia();
    } catch (err) {
      this.setError('media', describeError(err));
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
      <div class="row" data-tile-layout-row><span class="lbl">${tr('פריסת אריחים')}<span class="muted">${tr('אריחי הסיכום בתמונת המצב ובחשמל והתקנים: כרטיסים גבוהים, או קומפקטיים - מלבן עם הסמל לצד הערך. אוטומטי: קומפקטי בטלפון, כרטיסים במסך רחב. חל על כל המשתמשים אחרי שמירה; דפדפן שכבר פתוח מקבל את השינוי בטעינה הבאה של הדף')}</span></span><span class="ctl" style="display:flex;flex-direction:column;align-items:stretch;gap:4px"><sw-field><select data-set-tile-layout ?disabled=${!this.canEdit} @change=${(e: Event) => this.set('ui.tile_layout', (e.target as HTMLSelectElement).value as TileLayoutSetting)}>${TILE_LAYOUTS.map((v) => html`<option value=${v} ?selected=${tileSetting === v}>${TILE_LAYOUT_LABEL[v]}</option>`)}</select></sw-field>${tileOverride ? html`<span class="muted" data-tile-override-note>${tr('עקיפה מקומית פעילה בדפדפן הזה: {v} ·', { v: TILE_LAYOUT_LABEL[tileOverride] })} <sw-button size="sm" variant="ghost" data-tile-override-clear @click=${() => { setTileLayoutOverride(null); this.requestUpdate(); }}>${tr('בטל עקיפה')}</sw-button></span>` : nothing}</span></div>
      <div class="row"><span class="lbl">${tr('פריסת אריחים בדפדפן הזה')}<span class="muted">${tr('עקיפה אישית שנשמרת במכשיר; לא משנה את ברירת המחדל')}</span></span><sw-field class="ctl"><select data-set-tile-override @change=${(e: Event) => { const v = (e.target as HTMLSelectElement).value; setTileLayoutOverride((TILE_LAYOUTS as readonly string[]).includes(v) ? (v as TileLayoutSetting) : null); this.requestUpdate(); }}><option value="" ?selected=${!tileOverride}>${tr('לפי ברירת המחדל')}</option>${TILE_LAYOUTS.map((v) => html`<option value=${v} ?selected=${tileOverride === v}>${TILE_LAYOUT_LABEL[v]}</option>`)}</select></sw-field></div>
      <div class="row" data-long-lists-row><span class="lbl">${t('longLists.label')}<span class="muted">${t('longLists.hint')}</span></span><sw-field class="ctl"><select data-set-long-lists ?disabled=${!this.canEdit} @change=${(e: Event) => this.set('ui.long_lists', isLongLists((e.target as HTMLSelectElement).value) ? ((e.target as HTMLSelectElement).value as LongLists) : LONG_LISTS_DEFAULT)}>${LONG_LISTS.map((v) => html`<option value=${v} ?selected=${longLists === v}>${t(`longLists.${v}`)}</option>`)}</select></sw-field></div>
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
  private renderSaveRow(o: { tab: string; disabled: boolean; onSave: () => unknown; hook?: string; size?: 'sm'; label?: string }) {
    const here = this.tab === o.tab;
    const hook = unsafeStatic(o.hook ?? 'data-save-row');
    return shtml`<div class="foot sticky"><sw-button variant="primary" size=${o.size ?? 'md'} icon="check" ${hook} ?disabled=${o.disabled} @click=${o.onSave}>${o.label ?? tr('שמור')}</sw-button>${here && this.message ? html`<span class="msg ok" role="status"><sw-icon name="check" size=${13}></sw-icon>${this.message}</span>` : nothing}${here && this.errorOf(o.tab) ? html`<span class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${this.errorOf(o.tab)}</span>` : nothing}</div>`;
  }

  /** NVR-less mode: the neutral notice a settings section shows instead of NVR / video forms that could only fail. */
  private renderNvrLessNotice(what: string) {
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

  /** H265-FIRST-2640: "H.265 במכשיר הזה" - what this browser decodes per transport (the player's own probe), the streams remembered
   * as not decoded here (review F1: per stream; the whole transport only after two cameras failed for sure) with the expiry, and the
   * reset (this browser's memory only: no permission, no request; every viewer also has "נסה H.265" on the camera itself). */
  private renderH265Device() {
    const d = this.h265Device;
    if (!d) return nothing;
    const day = (ms: number) => {
      const t = new Date(ms);
      return `${String(t.getDate()).padStart(2, '0')}.${String(t.getMonth() + 1).padStart(2, '0')}`;
    };
    const state = (t: 'webrtc' | 'mse') => {
      const m = d.memory[t];
      if (!d.report[t].ok) return tr('לא מפענח');
      // H265-FIRST-2640 check 3 N5: the sizes that decoded here keep playing under the device-wide state - say so
      if (m?.deviceWide && m.stillPlays.length) return tr('לא מפענח, חוץ מזרמים שכבר פוענחו כאן ({sizes}) (נכשל כאן בכמה מצלמות; ייבדק שוב ב־{until})', { sizes: m.stillPlays.slice(0, 3).join(', ') + (m.stillPlays.length > 3 ? ' …' : ''), until: day(m.until) });
      if (m?.deviceWide) return tr('לא מפענח (נכשל כאן בכמה מצלמות; ייבדק שוב ב־{until})', { until: day(m.until) });
      if (m) return tr('מפענח; זרמים שלא פוענחו כאן: {n} (ייבדקו שוב ב־{until})', { n: m.shapes, until: day(m.until) });
      return tr('מפענח');
    };
    const ok = { webrtc: d.report.webrtc.ok && !d.memory.webrtc?.deviceWide, mse: d.report.mse.ok && !d.memory.mse?.deviceWide };
    const label = ok.webrtc && ok.mse ? tr('WebRTC ו־MSE') : ok.webrtc ? tr('WebRTC בלבד') : ok.mse ? tr('MSE בלבד') : tr('זרם חלופי');
    const remembered = !!(d.memory.webrtc || d.memory.mse);
    return html`<div class="row" data-h265-device data-h265-webrtc=${ok.webrtc ? 'yes' : 'no'} data-h265-mse=${ok.mse ? 'yes' : 'no'} data-h265-via=${`${d.report.webrtc.via},${d.report.mse.via}`}>
      <span class="lbl">${tr('H.265 במכשיר הזה')}<span class="muted" data-h265-device-line>${tr('WebRTC: {webrtc} · MSE: {mse}. נבדק בדפדפן הזה בלבד; מה שהמכשיר לא מפענח מוצג אוטומטית בזרם חלופי', { webrtc: state('webrtc'), mse: state('mse') })}</span></span>
      <span class="end"><sw-badge kind=${ok.webrtc || ok.mse ? 'live' : 'neutral'} label=${label}></sw-badge>${remembered ? html`<sw-button size="sm" variant="ghost" data-h265-reset @click=${() => this.resetH265Device()}>${tr('איפוס')}</sw-button>` : nothing}</span>
    </div>`;
  }

  private renderMedia() {
    const api = isApi();
    const dirty = Object.keys(this.draft).length > 0;
    const NVR = nvrLess(); // NVR-less mode: only the map, display and retention settings stay
    // CR-013: "ראשי" (the device overview) is the default start screen
    const starts = NVR ? [['devices', tr('ראשי (ברירת מחדל)')], ['explore', tr('מפת קומה')]] : [['devices', tr('ראשי (ברירת מחדל)')], ['explore', tr('מפת קומה')], ['live', tr('סקירה (לייב)')], ['wall', tr('כל המצלמות')], ['events', tr('מרכז אירועים')], ['playback', tr('הקלטות')]];
    return html`<div class="sections">
      ${NVR ? this.renderNvrLessNotice(tr('הגדרות הווידאו וההקלטות אינן בשימוש')) : nothing}
      <sw-card heading=${NVR ? tr('תצוגה ומפה') : tr('תעבורת וידאו')} subheading=${NVR ? tr('מסך הפתיחה, המפה והתלת-ממד') : tr('ברירת המחדל לכל הנגנים; כל נגן יכול לעקוף אותה לדפדפן הנוכחי')}>
        ${NVR ? nothing : html`<div class="row"><span class="lbl">${tr('תעבורה ברירת מחדל')}<span class="muted">${tr('אוטומטי (ברירת המחדל): WebRTC תחילה (השהיה נמוכה), ו־MSE רק כש־WebRTC אינו זמין · WebRTC בלבד: לעולם לא MSE · MSE בלבד: בחירה מכוונת ללקוח שאצלו WebRTC בלתי אפשרי (אין UDP ישיר ל־go2rtc: Ingress, Cloudflare, CGNAT)')}</span></span>
          <sw-field class="ctl"><select data-set-transport-default ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('media.transport_default', (e.target as HTMLSelectElement).value as ProductSettings['media.transport_default'])}>
            ${(['auto', 'webrtc', 'mse'] as const).map((t) => html`<option value=${t} ?selected=${(this.value('media.transport_default') ?? TRANSPORT_DEFAULT) === t}>${t === TRANSPORT_DEFAULT ? tr('{transportLabel} — ברירת המחדל', { transportLabel: transportLabel(t) }) : transportLabel(t)}</option>`)}
          </select></sw-field></div>
        <div class="row"><span class="lbl">${tr('הודעות על אופן ההזרמה')}<span class="muted">${tr('הודעה על הנגן כשהווידאו עובר ב־MSE במקום WebRTC, ושורות ההסבר מתחת למצלמה. כבוי (ברירת מחדל): המסך נקי, והתג על הנגן ממשיך להראות מה מתנגן ומסביר בריחוף. הפעלה מתאימה למי שבודק בעיית תעבורה')}</span></span>
          <sw-field class="ctl"><select data-set-video-notices ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('media.video_notices', (e.target as HTMLSelectElement).value as 'true' | 'false')}>
            <option value="false" ?selected=${String(this.value('media.video_notices') ?? 'false') !== 'true'}>${tr('מוסתרות')}</option><option value="true" ?selected=${String(this.value('media.video_notices') ?? 'false') === 'true'}>${tr('מוצגות')}</option>
          </select></sw-field></div>
        <div class="row"><span class="lbl">${tr('קידוד H.265 בדפדפן')}<span class="muted">${tr('H.265 (וגם H.265+) מוצג כמו שהוא בכל מכשיר שמפענח אותו; הנגן בודק את המכשיר עצמו. ההגדרה קובעת מה יוצג במכשיר שלא מפענח: אוטומטי (ברירת מחדל): הזרם האחר של המצלמה כשהוא H.264, אחרת המרה ל־H.264 בשרת הווידאו, אחרת תמונה מתעדכנת או הודעה על האריח · תמיד זרם משני: רק הזרם האחר · תמיד המרה: רק המרה · כבוי: הזרם כמו שהוא. קידוד ה־NVR לא משתנה')}</span></span>
          <sw-field class="ctl"><select data-set-h265-policy ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('media.h265_policy', (e.target as HTMLSelectElement).value as H265Policy)}>
            ${H265_POLICY_OPTIONS.map(([v, l]) => html`<option value=${v} ?selected=${normalizePolicy(this.value('media.h265_policy')) === v}>${l}</option>`)}
          </select></sw-field></div>
        ${this.renderH265Device()}
        <div class="row"><span class="lbl">${tr('המרות במקביל')}<span class="muted">${tr('כמה מצלמות שונות מומרות ל־H.264 בו־זמנית. ההמרה רצה בשרת הווידאו (go2rtc), לא ב־Arx, וכבדה על המעבד שלו. מעבר למכסה האריח מציג תמונה מתעדכנת עם הודעה. 0 = בלי המרה')}</span></span>
          <sw-field class="ctl"><select data-set-h265-transcodes ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('media.h265_max_transcodes', Number((e.target as HTMLSelectElement).value))}>
            ${TRANSCODE_CHOICES.map((n) => html`<option value=${n} ?selected=${Number(this.value('media.h265_max_transcodes') ?? TRANSCODES_DEFAULT) === n}>${n === TRANSCODES_DEFAULT ? tr('{n} — ברירת המחדל', { n }) : n === 0 ? tr('0 — בלי המרה') : n}</option>`)}
          </select></sw-field></div>
        <div class="row"><span class="lbl">${tr('האצת חומרה בהמרה')}<span class="muted">${tr('כבוי (ברירת מחדל): ההמרה ל־H.264 רצה במעבד של שרת הווידאו (go2rtc). אוטומטי: go2rtc בודק פעם אחת, כשהוא עולה, אם יש במחשב שלו מאיץ וידאו, ומשתמש בו. להפעיל רק אחרי בדיקה במחשב הזה: מאיצים שונים מוגבלים ברזולוציה או במספר ההמרות, ואם המאיץ נכשל באמצע אין חזרה אוטומטית למעבד. חל רק על ההמרות של Arx')}</span></span>
          <sw-field class="ctl"><select data-set-h265-hw ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('media.h265_transcode_hw', (e.target as HTMLSelectElement).value as 'auto' | 'off')}>
            <option value="off" ?selected=${this.value('media.h265_transcode_hw') !== 'auto'}>${tr('כבוי (במעבד) — ברירת המחדל')}</option><option value="auto" ?selected=${this.value('media.h265_transcode_hw') === 'auto'}>${tr('אוטומטי (מאיץ וידאו)')}</option>
          </select></sw-field></div>
        <div class="row"><span class="lbl">${tr('מצלמה שה־NVR מסרב לשנות')}<span class="muted">${tr('בשינוי הקידוד במקליט לכמה מצלמות (למשל הכל ל־H.264). לדלג ולהמשיך (ברירת מחדל): המצלמה נשארת כמו שהיא, נרשמת בדוח הבדיקה, ושינוי הקידוד ממשיך · לעצור: שינוי הקידוד נעצר במצלמה הראשונה שנדחתה. אפשר לשנות גם לפני כל שינוי קידוד')}</span></span>
          <sw-field class="ctl"><select data-set-batch-refusal ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('nvr.batch_on_refusal', (e.target as HTMLSelectElement).value as 'skip' | 'stop')}>
            ${REFUSAL_OPTIONS.map(([v, l]) => html`<option value=${v} ?selected=${(this.value('nvr.batch_on_refusal') === 'stop' ? 'stop' : 'skip') === v}>${l}</option>`)}
          </select></sw-field></div>
        <div class="row"><span class="lbl">${tr('פרופיל לקיר המצלמות')}<span class="muted">${tr('משני חוסך CPU ורוחב פס; ראשי לתצוגה בודדת. עמוד של יותר מ־16 אריחים מנגן תמיד משני')}</span></span>
          <sw-field class="ctl"><select ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('media.wall_profile', (e.target as HTMLSelectElement).value as 'sub' | 'main')}>
            <option value="sub" ?selected=${(this.value('media.wall_profile') ?? 'sub') === 'sub'}>${tr('משני')}</option><option value="main" ?selected=${this.value('media.wall_profile') === 'main'}>${tr('ראשי')}</option>
          </select></sw-field></div>
        <div class="row" data-set-wall-fit-row><span class="lbl">${tr('מילוי האריח בקיר ובקיוסק')}<span class="muted">${tr('ממלא: התמונה מכסה את כל האריח והשוליים שלה נחתכים מעט (זרם משני של 4:3 לא משאיר פסים כהים). כל התמונה: בלי חיתוך, עם פסים כשצורת הזרם שונה מהאריח')}</span></span>
          <sw-field class="ctl"><select data-set-wall-fit ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('media.wall_fit', (e.target as HTMLSelectElement).value as 'cover' | 'contain')}>
            <option value="cover" ?selected=${this.value('media.wall_fit') !== 'contain'}>${tr('ממלא את האריח (מומלץ)')}</option><option value="contain" ?selected=${this.value('media.wall_fit') === 'contain'}>${tr('כל התמונה, עם פסים')}</option>
          </select></sw-field></div>
        <div class="row" data-set-wall-fill-screen-row><span class="lbl">${tr('מילוי המסך באריחים')}<span class="muted">${tr('בקיר המצלמות במחשב ובטאבלט: כל אריח ממלא את התא שלו (מצורה של 4:3 ועד 21:9), ולא נשאר שטח ריק בצדי המסך; שולי התמונה נחתכים מעט. הצג את כל התמונה: אריחים של 16:9, עם שטח ריק בצדדים במסך רחב. הטלפון והקיוסק לא משתנים')}</span></span>
          <sw-field class="ctl"><select data-set-wall-fill-screen ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('ui.wall_fill_screen', (e.target as HTMLSelectElement).value as 'true' | 'false')}>
            <option value="true" ?selected=${wallFillScreen(this.value('ui.wall_fill_screen'))}>${tr('מילוי המסך באריחים (מומלץ)')}</option><option value="false" ?selected=${!wallFillScreen(this.value('ui.wall_fill_screen'))}>${tr('הצג את כל התמונה')}</option>
          </select></sw-field></div>
        <div class="row" data-set-wall-mse-row><span class="lbl">${tr('קיר: מעבר אוטומטי ל־MSE')}<span class="muted">${tr('גם כשנבחר WebRTC בלבד: אריח בקיר או בקיוסק שלא מקבל וידאו ב־WebRTC תוך כמה שניות עובר ל־MSE, והדפדפן זוכר זאת לעשר דקות (אין אריחים תקועים על "מתחבר"). במסך של מצלמה אחת הבחירה נשמרת כמו שהיא')}</span></span>
          <sw-field class="ctl"><select data-set-wall-mse-fallback ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('media.wall_mse_fallback', (e.target as HTMLSelectElement).value as 'true' | 'false')}>
            <option value="true" ?selected=${String(this.value('media.wall_mse_fallback') ?? 'true') !== 'false'}>${tr('פעיל (מומלץ)')}</option><option value="false" ?selected=${String(this.value('media.wall_mse_fallback') ?? 'true') === 'false'}>${tr('כבוי')}</option>
          </select></sw-field></div>
        <div class="row" data-set-webrtc-answer-row><span class="lbl">${tr('המתנה לתשובת שרת הווידאו (WebRTC)')}<span class="muted">${tr('כמה שניות נגן ממתין שהשרת יתחיל את הזרם ויענה לפני שהוא עובר ל־MSE. זמן החיבור עצמו נספר רק אחרי התשובה. מומלץ: 10')}</span></span>
          <sw-field class="ctl"><select data-set-webrtc-answer ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('media.webrtc_answer_s', Number((e.target as HTMLSelectElement).value))}>
            ${[5, 8, 10, 15, 20, 30].map((n) => html`<option value=${n} ?selected=${webrtcAnswerMs(this.value('media.webrtc_answer_s')) === n * 1000}>${n === 10 ? tr('{n} שניות (מומלץ)', { n }) : tr('{n} שניות', { n })}</option>`)}
          </select></sw-field></div>
        <div class="row"><span class="lbl">${tr('מצלמות בקיר כברירת מחדל')}<span class="muted">${tr('כל דפדפן זוכר את הבחירה האחרונה שלו; זו נקודת הפתיחה. לפי גודל המסך: 42 במסך גדול, 30 במחשב נייד ובטאבלט, 12 בטלפון. מעל מכסת הזרמים החיים האריחים מציגים תמונה מתרעננת')}</span></span>
          <sw-field class="ctl"><select data-set-wall-count ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('ui.wall_count', Number((e.target as HTMLSelectElement).value))}>
            <option value="0" ?selected=${Number(this.value('ui.wall_count') ?? 0) === 0}>${tr('לפי גודל המסך (מומלץ)')}</option>
            ${wallCountSteps(Number(this.value('ui.wall_count') ?? 0)).map((n) => html`<option value=${n} ?selected=${Number(this.value('ui.wall_count') ?? 0) === n}>${n}</option>`)}
          </select></sw-field></div>
        <div class="row" data-set-wall-mode-row><span class="lbl">${tr('מצב הקיר בפתיחה')}<span class="muted">${tr('רשת: הקיר הרגיל. מוקד: מצלמה אחת גדולה, השאר סביבה ולוח האירועים בצד. לפי קומות: קיר לחדר בקרה, האריחים בפס לכל קומה. כל מכשיר זוכר את המצב שבחר בתפריט "עוד" של הקיר')}</span></span>
          <sw-field class="ctl"><select data-set-wall-mode ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('ui.wall_mode', wallModeOf((e.target as HTMLSelectElement).value))}>
            ${WALL_MODE_OPTIONS.map(([v, l]) => html`<option value=${v} ?selected=${wallModeOf(this.value('ui.wall_mode')) === v}>${l}</option>`)}
          </select></sw-field></div>
        <div class="row" data-set-wall-tree-row><span class="lbl">${tr('עץ האזורים בצד הקיר')}<span class="muted">${tr('במסך רחב (1600 פיקסלים ומעלה) עץ הקומות והמקליטים פתוח בצד הקיר, וכל מכשיר יכול לקפל אותו. במחשב נייד ובטלפון יש תמיד רשימה נפתחת. כבוי: רק הרשימה הנפתחת')}</span></span>
          <sw-field class="ctl"><select data-set-wall-tree ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('ui.wall_tree', (e.target as HTMLSelectElement).value as 'true' | 'false')}>
            <option value="true" ?selected=${flagSetting(this.value('ui.wall_tree'), true)}>${tr('פתוח במסך רחב (מומלץ)')}</option><option value="false" ?selected=${!flagSetting(this.value('ui.wall_tree'), true)}>${tr('רק רשימה נפתחת')}</option>
          </select></sw-field></div>
        <div class="row" data-set-wall-marks-row><span class="lbl">${tr('סימון אירועים על אריחי הקיר')}<span class="muted">${tr('אירוע של מצלמה (תנועה, חציית קו, אדם, רכב) מסמן את האריח שלה במסגרת כתומה ובתגית קטנה למשך הזמן הזה. תלוי באירועים שהמקליטים שולחים')}</span></span>
          <sw-field class="ctl"><select data-set-wall-marks ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('ui.wall_event_marks', Number((e.target as HTMLSelectElement).value))}>
            ${[0, 5, 15, 30, 60].map((n) => html`<option value=${n} ?selected=${eventMarkMinutes(this.value('ui.wall_event_marks')) === n}>${n === 0 ? tr('בלי סימון') : n === 15 ? tr('{n} דקות (מומלץ)', { n }) : tr('{n} דקות', { n })}</option>`)}
          </select></sw-field></div>
        <div class="row" data-set-wall-arrival-row><span class="lbl">${tr('סמל "איך הווידאו מגיע" באריחי הקיר')}<span class="muted">${tr('רק כשיש בעיה: האריח מציג את הסמל רק כשהווידאו לא מגיע בדרך הרגילה (תמונה מתרעננת, מעבר דרך השרת). תמיד: בכל אריח, כמו קודם')}</span></span>
          <sw-field class="ctl"><select data-set-wall-arrival ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('ui.wall_arrival_badge', (e.target as HTMLSelectElement).value === 'always' ? 'always' : 'issue')}>
            <option value="issue" ?selected=${this.value('ui.wall_arrival_badge') !== 'always'}>${tr('רק כשיש בעיה (מומלץ)')}</option><option value="always" ?selected=${this.value('ui.wall_arrival_badge') === 'always'}>${tr('תמיד')}</option>
          </select></sw-field></div>
        <div class="row" data-set-wall-layout-max-row><span class="lbl">${tr('מקסימום אריחים בעמוד של הקיר')}<span class="muted">${tr('כשיש יותר מצלמות, הקיר מתחלק לעמודים (חיצים, החלקה, מקשי המקלדת) - גם בבחירה "הכול". וידאו חי לפי מכסת הזרמים, ושאר האריחים תמונה מתרעננת. מומלץ: 100')}</span></span>
          <sw-field class="ctl"><select data-set-wall-layout-max ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('ui.wall_layout_max', Number((e.target as HTMLSelectElement).value))}>
            ${[16, 20, 25, 30, 32, 40, 42, 48, 56, 64, 80, 100].map((n) => html`<option value=${n} ?selected=${Number(this.value('ui.wall_layout_max') ?? 100) === n}>${n === 100 ? tr('{n} (מומלץ)', { n }) : n}</option>`)}
          </select></sw-field></div>
        <div class="row" data-set-wall-live-page-row><span class="lbl">${tr('וידאו חי בעמוד')}<span class="muted">${tr('כמה אריחים בעמוד אחד של הקיר או הקיוסק מנגנים וידאו חי; שאר האריחים מציגים תמונה שמתרעננת. ברירת המחדל: לפי המקסימום של ההתקנה כולה (למטה), שחל תמיד. מספר כאן מגביל עמוד אחד עוד יותר')}</span></span>
          <sw-field class="ctl"><select data-set-wall-live-page ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('media.wall_live_per_page', Number((e.target as HTMLSelectElement).value))}>
            ${[0, 4, 6, 8, 9, 12, 16, 20, 25, 32, 48, 56, 64].map((n) => html`<option value=${n} ?selected=${Number(this.value('media.wall_live_per_page') ?? 0) === n}>${n === 0 ? tr('לפי המקסימום של ההתקנה (מומלץ)') : n}</option>`)}
          </select></sw-field></div>
        <div class="row" data-set-wall-stills-row><span class="lbl">${tr('עמוד גדול: תמונות בלבד')}<span class="muted">${tr('עמוד שיש בו יותר אריחים מהמספר הזה מציג רק תמונות מתרעננות, בלי וידאו חי (לחיצה על אריח פותחת את המצלמה). מומלץ: אף פעם - כל עמוד מנגן וידאו חי לפי המכסה')}</span></span>
          <sw-field class="ctl"><select data-set-wall-stills-above ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('media.wall_stills_above', Number((e.target as HTMLSelectElement).value))}>
            ${[0, 16, 25, 32, 36, 48, 56, 64, 80].map((n) => html`<option value=${n} ?selected=${Number(this.value('media.wall_stills_above') ?? 0) === n}>${n === 0 ? tr('אף פעם (מומלץ)') : tr('מעל {n}', { n })}</option>`)}
          </select></sw-field></div>
        <div class="row"><span class="lbl">${tr('פריסת קיוסק כברירת מחדל')}<span class="muted">${tr('עמודות × שורות בעמוד; קישור קיוסק עם cols/rows גובר')}</span></span>
          <sw-field class="ctl"><select data-set-kiosk-layout ?disabled=${!api || !this.canEdit} @change=${(e: Event) => { const [c, r] = (e.target as HTMLSelectElement).value.split('x').map(Number); this.set('ui.kiosk_cols', c); this.set('ui.kiosk_rows', r); }}>
            ${[[2, 2], [3, 2], [3, 3], [4, 3], [4, 4], [5, 4], [6, 4], [6, 5], [7, 5], [8, 5], [8, 6]].map(([c, r]) => html`<option value=${`${c}x${r}`} ?selected=${Number(this.value('ui.kiosk_cols') ?? 3) === c && Number(this.value('ui.kiosk_rows') ?? 2) === r}>${tr('{c}×{r} · {v} מצלמות', { c, r, v: c * r })}</option>`)}
          </select></sw-field></div>
        <div class="row" data-set-kiosk-rotate-row><span class="lbl">${tr('החלפת עמוד אוטומטית בקיוסק')}<span class="muted">${tr('כמה שניות כל עמוד מוצג לפני הבא, כשקישור הקיוסק לא קובע זאת. מומלץ: 20 למסך שאיש אינו מפעיל, בלי החלפה לעמדה מאוישת')}</span></span>
          <sw-field class="ctl"><select data-set-kiosk-rotate ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('ui.kiosk_rotate_s', Number((e.target as HTMLSelectElement).value))}>
            ${[0, 15, 20, 30, 45, 60, 120].map((n) => html`<option value=${n} ?selected=${Number(this.value('ui.kiosk_rotate_s') ?? 0) === n}>${n === 0 ? tr('בלי החלפה') : n === 20 ? tr('{n} שניות (מומלץ למסך לא מאויש)', { n }) : tr('{n} שניות', { n })}</option>`)}
          </select></sw-field></div>
        <div class="row" data-set-wall-phone-bar-row><span class="lbl">${WALL_PHONE_BAR_LABEL}<span class="muted">${WALL_PHONE_BAR_HINT}</span></span>
          <sw-field class="ctl"><select data-set-wall-phone-bar ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('ui.wall_phone_bar', wallPhoneBarMode((e.target as HTMLSelectElement).value))}>
            ${WALL_PHONE_BAR_OPTIONS.map(([v, l]) => html`<option value=${v} ?selected=${wallPhoneBarMode(this.value('ui.wall_phone_bar')) === (v as WallPhoneBarMode)}>${l}</option>`)}
          </select></sw-field></div>`}
        <div class="row"><span class="lbl">${tr('מסך פתיחה')}<span class="muted">${tr('המסך שהמערכת נפתחת עליו כשהכתובת לא מציינת מסך (ריענון של הכתובת הראשית)')}</span></span>
          <sw-field class="ctl"><select data-set-start-route ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('ui.start_route', (e.target as HTMLSelectElement).value)}>
            ${starts.map(([v, l]) => html`<option value=${v} ?selected=${String(this.value('ui.start_route') ?? 'devices') === v}>${l}</option>`)}
          </select></sw-field></div>
        <div class="row"><span class="lbl">${tr('הסתרת המפה')}<span class="muted">${tr('מסיר את אזור המפה מהניווט לכל המשתמשים; למשתמש בודד: תפקיד בלי ההרשאה map.read')}</span></span>
          <sw-field class="ctl"><select data-set-hide-map ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('ui.hide_map', (e.target as HTMLSelectElement).value)}>
            <option value="false" ?selected=${String(this.value('ui.hide_map') ?? 'false') !== 'true'}>${tr('מוצגת')}</option><option value="true" ?selected=${String(this.value('ui.hide_map') ?? 'false') === 'true'}>${tr('מוסתרת')}</option>
          </select></sw-field></div>
        <div class="row"><span class="lbl">${tr('גודל תצוגת WisKey')}<span class="muted">${tr('רגיל: ממלא את אזור התוכן. מותאם: WisKey מוצג בגודל וירטואלי גדול יותר ומוקטן, כך שנכנסים בו יותר כרטיסים ואריחים. מסך מלא: מכסה את כל החלון (יציאה: כפתור קטן בפינה, Esc או חזרה)')}</span></span>
          <sw-field class="ctl"><select data-set-wiskey-size ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('ui.wiskey_size', (e.target as HTMLSelectElement).value as ProductSettings['ui.wiskey_size'])}>
            ${([['normal', tr('רגיל')], ['fit', tr('מותאם')], ['full', tr('מסך מלא')]] as const).map(([v, l]) => html`<option value=${v} ?selected=${(this.value('ui.wiskey_size') ?? 'normal') === v}>${l}</option>`)}
          </select></sw-field></div>
        ${(this.value('ui.wiskey_size') ?? 'normal') === 'fit'
          ? html`<div class="row"><span class="lbl">${tr('קנה מידה במצב מותאם')}<span class="muted">${tr('100% זהה לרגיל; ככל שהמספר נמוך יותר WisKey מציג יותר, בכתב קטן יותר')}</span></span>
              <sw-field class="ctl"><select data-set-wiskey-scale ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('ui.wiskey_scale', (e.target as HTMLSelectElement).value as ProductSettings['ui.wiskey_scale'])}>
                ${(['100', '90', '80', '70'] as const).map((v) => html`<option value=${v} ?selected=${String(this.value('ui.wiskey_scale') ?? '90') === v}>${v}%</option>`)}
              </select></sw-field></div>`
          : nothing}
        <div class="row"><span class="lbl">${tr('מספר כרטיסים בסקירת WisKey')}<span class="muted">${tr('נקודת הפתיחה בכל טעינה; משתמש יכול לבחור אחרת בחשבון שלו. שינוי בתוך WisKey אינו נשמר. אוטומטי: WisKey מחליט לפי הגודל הפנוי')}</span></span>
          <sw-field class="ctl"><select data-set-wiskey-density ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('ui.wiskey_density', (e.target as HTMLSelectElement).value as ProductSettings['ui.wiskey_density'])}>
            ${(['auto', '4', '6', '8', '9', '12'] as const).map((v) => html`<option value=${v} ?selected=${String(this.value('ui.wiskey_density') ?? 'auto') === v}>${v === 'auto' ? tr('אוטומטי') : v}</option>`)}
          </select></sw-field></div>
        <div class="row"><span class="lbl">${tr('מספר מצלמות בקיר WisKey')}<span class="muted">${tr('נקודת הפתיחה של קיר המצלמות; משתמש יכול לבחור אחרת בחשבון שלו. ברירת מחדל: 4 (12 דורש מספיק מצלמות פעילות ורוחב פס)')}</span></span>
          <sw-field class="ctl"><select data-set-wiskey-wall ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('ui.wiskey_wall', (e.target as HTMLSelectElement).value as ProductSettings['ui.wiskey_wall'])}>
            ${(['auto', '4', '9', '12'] as const).map((v) => html`<option value=${v} ?selected=${String(this.value('ui.wiskey_wall') ?? 'auto') === v}>${v === 'auto' ? tr('ברירת מחדל') : v}</option>`)}
          </select></sw-field></div>
        ${NVR ? nothing : html`<div class="row"><span class="lbl">${tr('HA recorder כמקור משני להיסטוריה')}<span class="muted">${tr('במפה ההיסטורית: כשההיסטוריה המקומית לא יודעת מצב של ישות, הוא נקרא מה־recorder של Home Assistant ומסומן כמקור משני')}</span></span>
          <sw-field class="ctl"><select data-set-ha-secondary ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('history.ha_secondary', (e.target as HTMLSelectElement).value)}>
            <option value="false" ?selected=${String(this.value('history.ha_secondary') ?? 'false') !== 'true'}>${tr('כבוי')}</option><option value="true" ?selected=${String(this.value('history.ha_secondary') ?? 'false') === 'true'}>${tr('פעיל')}</option>
          </select></sw-field></div>`}
        ${NVR ? nothing : html`<div class="row" data-set-timescrub-row><span class="lbl">${tr('ציר זמן במפה ההיסטורית')}<span class="muted">${tr('שכבות, ניגון תקופה ופסי שינויים לכל שכבה במפה ההיסטורית')}</span></span>
          <sw-field class="ctl"><select data-set-timescrub ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('history.timescrub', (e.target as HTMLSelectElement).value)}>
            <option value="false" ?selected=${String(this.value('history.timescrub') ?? 'false') !== 'true'}>${tr('כבוי')}</option><option value="true" ?selected=${String(this.value('history.timescrub') ?? 'false') === 'true'}>${tr('פעיל')}</option>
          </select></sw-field></div>
        <div class="row"><span class="lbl">${tr('טווח ניגון מרבי (ימים)')}<span class="muted">${tr('החלון הארוך ביותר שבקשת ניגון אחת יכולה לכסות')}</span></span><sw-field class="ctl"><input type="number" min="1" max="30" data-ltr data-set-range-max-days ?disabled=${!api || !this.canEdit} .value=${String(this.value('history.range_max_days') ?? 7)} @change=${(e: Event) => this.set('history.range_max_days', Number((e.target as HTMLInputElement).value))} /></sw-field></div>
        <div class="row"><span class="lbl">${tr('נוכחות בהיסטוריה - ימי שמירה')}<span class="muted">${tr('מצבי חיישני תנועה ונוכחות ישנים יותר נמחקים מההיסטוריה המקומית')}</span></span><sw-field class="ctl"><input type="number" min="1" max="30" data-ltr data-set-presence-retention ?disabled=${!api || !this.canEdit} .value=${String(this.value('history.presence_retention_days') ?? 7)} @change=${(e: Event) => this.set('history.presence_retention_days', Number((e.target as HTMLInputElement).value))} /></sw-field></div>`}
        <div class="row"><span class="lbl">${tr('מידות לפני כיול')}<span class="muted">${tr('בעורך התוכנית, כשגרסת התוכנית עדיין לא כוילה: להציג אורכים ושטחים משוערים עם ≈, או להסתיר מטרים עד הכיול')}</span></span>
          <sw-field class="ctl"><select data-set-plan-estimates ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('plan.estimates', (e.target as HTMLSelectElement).value as 'true' | 'false')}>
            <option value="true" ?selected=${String(this.value('plan.estimates') ?? 'true') !== 'false'}>${tr('משוערות עם ≈')}</option><option value="false" ?selected=${String(this.value('plan.estimates') ?? 'true') === 'false'}>${tr('מוסתרות עד כיול')}</option>
          </select></sw-field></div>
        <div class="row"><span class="lbl">${tr('מפלסים בפתיחת מפה')}<span class="muted">${tr('המפלס שמוצג כברירת מחדל בכל מפה; שבבי המפלסים ממשיכים לאפשר מעבר בין מפלסים')}</span></span>
          <sw-field class="ctl"><select data-set-plan-levels ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('plan.levels', (e.target as HTMLSelectElement).value as 'all' | 'default')}>
            <option value="all" ?selected=${String(this.value('plan.levels') ?? 'all') !== 'default'}>${tr('כל המפלסים יחד')}</option><option value="default" ?selected=${String(this.value('plan.levels') ?? 'all') === 'default'}>${tr('מפלס ברירת המחדל של הקומה')}</option>
          </select></sw-field></div>
        <div class="row"><span class="lbl">${tr('מצב תצוגה ברירת מחדל')}<span class="muted">${tr('מצב התלת-ממד במפה לכל המשתמשים. רק במצב אוטומטי התצוגה יורדת לבד לסכמטי; בחירה ידנית נשארת')}</span></span>
          <sw-field class="ctl"><select data-set-plan-quality ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('plan.quality', (e.target as HTMLSelectElement).value as QualityWire)}>
            ${QUALITY_MODES.map((m) => html`<option value=${modeToWire(m)} ?selected=${(modeFromWire(this.value('plan.quality')) ?? 'auto') === m}>${QUALITY_MODE_LABEL[m]} — ${QUALITY_MODE_HINT[m]}</option>`)}
          </select></sw-field></div>
        <div class="row" data-plan-quality-own-row><span class="lbl">${tr('מצב התצוגה שלי')}<span class="muted">${tr('גובר על ברירת המחדל, רק עבורך; גם הבחירה בסרגל התלת-ממד נשמרת כאן')}</span></span>
          <sw-field class="ctl"><select data-set-plan-quality-own ?disabled=${this.ownQuality === undefined} @change=${(e: Event) => void this.saveOwnQuality((e.target as HTMLSelectElement).value)}>
            <option value="" ?selected=${!this.ownQuality}>${tr('לפי ברירת המחדל')}</option>
            ${OWN_MODES.map((m) => html`<option value=${m} ?selected=${this.ownQuality === m}>${RUNG_HE[m]}</option>`)}
          </select></sw-field></div>
        <div class="row"><span class="lbl">${tr('דעיכת סימון תנועה במפה')}<span class="muted">${tr('חדר שזוהתה בו תנועה נצבע בכחול; הצבע דוהה במשך הזמן הזה אחרי שהתנועה פסקה (כבוי: רק בזמן התנועה)')}</span></span>
          <sw-field class="ctl"><select data-set-plan-presence-fade ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('plan.presence_fade', (e.target as HTMLSelectElement).value)}>
            ${[['off', tr('כבוי — רק בזמן תנועה')], ['1', tr('דקה')], ['2', tr('2 דקות')], ['3', tr('3 דקות')], ['5', tr('5 דקות')], ['10', tr('10 דקות')], ['15', tr('15 דקות')], ['30', tr('30 דקות')], ['60', tr('שעה')]].map(([v, l]) => html`<option value=${v} ?selected=${String(this.value('plan.presence_fade') ?? '3') === v}>${l}</option>`)}
          </select></sw-field></div>
        <div class="row" data-set-stills-row><span class="lbl">${tr('מסך קיר — תצוגת התוכנית')}<span class="muted">${tr('מסך קיר מציג תלת־ממד חי; תמונות מוכנות חוסכות חום וסוללה. קומה בלי תמונות מוכנות נשארת בתלת־ממד חי')}</span></span>
          <sw-field class="ctl"><select data-set-wall-display ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.setView({ wall_display: (e.target as HTMLSelectElement).value as 'live' | 'stills' })}>
            <option value="live" ?selected=${this.viewValue('wall_display', 'live') !== 'stills'}>${tr('תלת־ממד חי')}</option><option value="stills" ?selected=${this.viewValue('wall_display', 'live') === 'stills'}>${tr('תמונות מוכנות')}</option>
          </select></sw-field></div>
        <div class="row" data-set-kiosk-idle-row><span class="lbl">${tr('מסך קיר — מעבר לתמונה מוכנה')}<span class="muted">${tr('אחרי הזמן הזה בלי נגיעה ובלי שינוי בתוכנית, מסך קיר עובר לתמונה המוכנה ומפסיק לצייר פריימים; נגיעה או שינוי מחזירים את התלת־ממד. כל מסך קיר יכול לקבוע זאת בעצמו (הגדרות ‹ מסכי קיר)')}</span></span>
          <sw-field class="ctl"><select data-set-kiosk-idle ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.setView({ kiosk_idle_s: Number((e.target as HTMLSelectElement).value) as 0 | 10 | 30 | 120 | 600 })}>
            ${([[0, tr('לעולם לא')], [10, tr('10 שניות')], [30, tr('30 שניות')], [120, tr('2 דקות')], [600, tr('10 דקות')]] as const).map(([v, l]) => html`<option value=${v} ?selected=${this.viewValue('kiosk_idle_s', 30) === v}>${l}</option>`)}
          </select></sw-field></div>
        <div class="row"><span class="lbl">${tr('תמונות מוכנות — סגנונות ושעות')}<span class="muted">${tr('מה „הכן תמונות ותאורה” מצייר לכל קומה: יותר סגנונות ושעות = יותר תמונות ואחסון')}</span></span>
          <sw-field class="ctl"><select data-set-bake-styles ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.setBakes({ styles: (e.target as HTMLSelectElement).value.split(',') as ('light' | 'dark')[] })}>
            ${[['light,dark', tr('שני הסגנונות')], ['light', tr('אדריכלי בהיר')], ['dark', tr('תאום דיגיטלי כהה')]].map(([v, l]) => html`<option value=${v} ?selected=${this.bakeValue('styles', ['light', 'dark']).join(',') === v}>${l}</option>`)}
          </select></sw-field>
          <sw-field class="ctl"><select data-set-bake-bands ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.setBakes({ bands: (e.target as HTMLSelectElement).value.split(',') as ('day' | 'sunset' | 'night')[] })}>
            ${[['day,sunset,night', tr('יום, שקיעה ולילה')], ['day,night', tr('יום ולילה')], ['day', tr('יום בלבד')]].map(([v, l]) => html`<option value=${v} ?selected=${this.bakeValue('bands', ['day', 'sunset', 'night']).join(',') === v}>${l}</option>`)}
          </select></sw-field></div>
        <div class="row"><span class="lbl">${tr('תמונות מוכנות — הפעלה ומבטים')}<span class="muted">${tr('ידני: העורך לוחץ „הכן תמונות ותאורה”. אוטומטי: ההכנה מתחילה לבד כשעורך פותח קומה שתמונותיה חסרות או אינן מעודכנות (בדפדפן שלו)')}</span></span>
          <sw-field class="ctl"><select data-set-bake-trigger ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.setBakes({ bake_trigger: (e.target as HTMLSelectElement).value as 'manual' | 'auto' })}>
            <option value="manual" ?selected=${this.bakeValue('bake_trigger', 'manual') !== 'auto'}>${tr('ידני — בלחיצה')}</option><option value="auto" ?selected=${this.bakeValue('bake_trigger', 'manual') === 'auto'}>${tr('אוטומטי — בפתיחת קומה')}</option>
          </select></sw-field>
          <sw-field class="ctl"><select data-set-bake-views ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.setBakes({ bake_views: (e.target as HTMLSelectElement).value as 'iso' | 'iso_top' })}>
            <option value="iso" ?selected=${this.bakeValue('bake_views', 'iso') !== 'iso_top'}>${tr('מבט איזומטרי בלבד')}</option><option value="iso_top" ?selected=${this.bakeValue('bake_views', 'iso') === 'iso_top'}>${tr('איזומטרי ומבט מלמעלה')}</option>
          </select></sw-field></div>
        <div class="row"><span class="lbl">${tr('תמונות מוכנות — גודל ומפת תאורה')}<span class="muted">${tr('מפת התאורה מוסיפה הצללה רכה ואור מנורות לתצוגה הריאליסטית')}</span></span>
          <sw-field class="ctl"><select data-set-bake-size ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.setBakes({ size: (e.target as HTMLSelectElement).value })}>
            ${['1280x800', '1600x1000', '1920x1200'].map((v) => html`<option value=${v} ?selected=${this.bakeValue('size', '1600x1000') === v}>${v.replace('x', '×')}</option>`)}
          </select></sw-field>
          <sw-field class="ctl"><select data-set-bake-lightmap ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.setBakes({ lightmap: (e.target as HTMLSelectElement).value === 'true' })}>
            <option value="true" ?selected=${this.bakeValue('lightmap', true) !== false}>${tr('עם מפת תאורה')}</option><option value="false" ?selected=${this.bakeValue('lightmap', true) === false}>${tr('בלי מפת תאורה')}</option>
          </select></sw-field></div>
        <div class="row"><span class="lbl">${tr('אחסון לתמונות מוכנות')}<span class="muted">${tr('לכל קומה / לכל המערכת. כשנגמר המקום נמחקות קודם תמונות שאינן מעודכנות; תמונות מעודכנות לא נמחקות לבד')}</span></span>
          <sw-field class="ctl"><select data-set-bake-floor-cap ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.setBakes({ floor_cap_mb: Number((e.target as HTMLSelectElement).value) })}>
            ${[16, 32, 64, 128, 256].map((v) => html`<option value=${v} ?selected=${this.bakeValue('floor_cap_mb', 64) === v}>${tr('{v} MB לקומה', { v })}</option>`)}
          </select></sw-field>
          <sw-field class="ctl"><select data-set-bake-total-cap ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.setBakes({ total_cap_mb: Number((e.target as HTMLSelectElement).value) })}>
            ${[128, 256, 512, 1024, 2048].map((v) => html`<option value=${v} ?selected=${this.bakeValue('total_cap_mb', 512) === v}>${tr('{v} בסך הכול', { v: v >= 1024 ? `${v / 1024} GB` : `${v} MB` })}</option>`)}
          </select></sw-field></div>
        ${api && this.canEdit ? this.renderSiteLocation(api) : nothing}
        <div class="row" data-global-search-row><span class="lbl">${sa('label')}<span class="muted">${sa('hint')}</span></span>
          <sw-search-access .mode=${searchModeOf(this.value('ui.global_search'))} .roles=${String(this.value('ui.global_search_roles') ?? '')} ?disabled=${!api || !this.canEdit}
            @sw-search-access-change=${(e: CustomEvent<{ mode: 'off' | 'admins' | 'roles' | 'all'; roles: string }>) => { this.set('ui.global_search', e.detail.mode); this.set('ui.global_search_roles', parseSearchRoles(e.detail.roles).join(',')); }}></sw-search-access></div>
        ${NVR ? nothing : html`<div class="row"><span class="lbl">${tr('הסתרת חיפוש AI')}<span class="muted">${tr('מסיר את הלשונית מהניווט; המסך עצמו נשאר זמין בכתובת')}</span></span>
          <sw-field class="ctl"><select data-set-hide-search ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('ui.hide_search', (e.target as HTMLSelectElement).value)}>
            <option value="false" ?selected=${String(this.value('ui.hide_search') ?? 'false') !== 'true'}>${tr('מוצג')}</option><option value="true" ?selected=${String(this.value('ui.hide_search') ?? 'false') === 'true'}>${tr('מוסתר')}</option>
          </select></sw-field></div>
        <div class="row"><span class="lbl">${tr('תמונת מצב באבטחה')}<span class="muted">${tr('העמוד הראשון בלייב; כשהוא מוסתר, לייב נפתח על כל המצלמות והכתובת הישנה מפנה אליהן')}</span></span>
          <sw-field class="ctl"><select data-set-security-snapshot ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('ui.security_snapshot', (e.target as HTMLSelectElement).value)}>
            <option value="true" ?selected=${String(this.value('ui.security_snapshot') ?? 'true') !== 'false'}>${tr('מוצגת')}</option><option value="false" ?selected=${String(this.value('ui.security_snapshot') ?? 'true') === 'false'}>${tr('מוסתרת')}</option>
          </select></sw-field></div>
        <div class="row"><span class="lbl">${tr('מקסימום זרמים חיים במקביל')}<span class="muted">${tr('לכל ההתקנה יחד - כל המסכים וכל המשתמשים. מגן על המקליטים ועל שרת הווידאו; מעבר למכסה מוצג צילום מתרענן. מומלץ: 16 לכל מסך קיר שפתוח בו־זמנית ועוד כ־10% מרווח לצפייה במצלמה בודדת ולהשמעה (למשל 36 לשני מסכים), בגבול מה שהמקליטים מחזיקים')}</span></span><sw-field class="ctl"><input type="number" min="1" max="128" data-ltr data-live-max-sessions ?disabled=${!api || !this.canEdit} .value=${String(this.value('media.max_live_sessions') ?? 16)} @change=${(e: Event) => this.set('media.max_live_sessions', Number((e.target as HTMLInputElement).value))} /></sw-field></div>
        ${this.liveCapWarning('media.max_live_sessions') ? html`<div class="err" data-live-warning style="margin-block-start:-4px">${this.liveCapWarning('media.max_live_sessions')}</div>` : nothing}
        <div class="row"><span class="lbl">${tr('רעננות צילום (שניות)')}<span class="muted">${tr('snapshot מה־NVR לאריחים; cache בשרת')}</span></span><sw-field class="ctl"><input type="number" min="5" max="3600" data-ltr ?disabled=${!api || !this.canEdit} .value=${String(this.value('snapshots.max_age_s') ?? 60)} @change=${(e: Event) => this.set('snapshots.max_age_s', Number((e.target as HTMLInputElement).value))} /></sw-field></div>
        <div class="row"><span class="lbl">${tr('סשני ניגון במקביל')}<span class="muted">${tr('כל ניגון = זרם playback אחד מה־NVR דרך go2rtc')}</span></span><sw-field class="ctl"><input type="number" min="1" max="128" data-ltr data-playback-max-sessions ?disabled=${!api || !this.canEdit} .value=${String(this.value('playback.max_sessions') ?? 4)} @change=${(e: Event) => this.set('playback.max_sessions', Number((e.target as HTMLInputElement).value))} /></sw-field></div>
        ${this.playbackWarning() ? html`<div class="err" data-playback-warning style="margin-block-start:-4px">${this.playbackWarning()}</div>` : nothing}
        <div class="row" data-set-cross-sync-row><span class="lbl">${tr('ניגון מסונכרן בין מקליטים (ניסיוני)')}<span class="muted">${tr('לא הוכח על שני מקליטים אמיתיים. כבוי: ניגון מסונכרן רק למצלמות של אותו NVR. פעיל: כל מצלמה מנוגנת לפי אזור הזמן וסטיית השעון של המקליט שלה')}</span></span>
          <sw-field class="ctl"><select data-set-cross-sync ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('playback.cross_recorder_sync', (e.target as HTMLSelectElement).value)}>
            <option value="false" ?selected=${String(this.value('playback.cross_recorder_sync') ?? 'false') !== 'true'}>${tr('כבוי')}</option><option value="true" ?selected=${String(this.value('playback.cross_recorder_sync') ?? 'false') === 'true'}>${tr('פעיל (ניסיוני)')}</option>
          </select></sw-field></div>
        <div class="row"><span class="lbl">${tr('פקיעת סשן ניגון ללא פעילות (שניות)')}<span class="muted">${tr('אחרי הזמן הזה הזרם נמחק מ־go2rtc אוטומטית')}</span></span><sw-field class="ctl"><input type="number" min="60" max="3600" data-ltr ?disabled=${!api || !this.canEdit} .value=${String(this.value('playback.lease_s') ?? 600)} @change=${(e: Event) => this.set('playback.lease_s', Number((e.target as HTMLInputElement).value))} /></sw-field></div>
        <div class="row" data-set-stall-row><span class="lbl">${tr('זיהוי תקיעה בניגון (שניות)')}<span class="muted">${tr('ללא התקדמות בזמן הזה הנגן מציג "מתחבר מחדש" וממשיך מאותה נקודה')}</span></span><sw-field class="ctl"><input type="number" min="2" max="30" data-ltr data-set-stall-s ?disabled=${!api || !this.canEdit} .value=${String(this.value('playback.stall_s') ?? 5)} @change=${(e: Event) => this.set('playback.stall_s', Number((e.target as HTMLInputElement).value))} /></sw-field></div>
        <div class="row" data-set-stall-attempts-row><span class="lbl">${tr('ניסיונות חיבור מחדש אוטומטיים')}<span class="muted">${tr('אחריהם: "הניגון נעצר" עם כפתור נסה שוב. 0 = בלי ניסיון אוטומטי')}</span></span><sw-field class="ctl"><input type="number" min="0" max="5" data-ltr data-set-stall-attempts ?disabled=${!api || !this.canEdit} .value=${String(this.value('playback.auto_resume_attempts') ?? 3)} @change=${(e: Event) => this.set('playback.auto_resume_attempts', Number((e.target as HTMLInputElement).value))} /></sw-field></div>
        <div class="row"><span class="lbl">${tr('גודל ייצוא מקסימלי (MB)')}<span class="muted">${tr('לפי הנפח המשוער של קבצי ה־NVR בטווח')}</span></span><sw-field class="ctl"><input type="number" min="50" max="20480" data-ltr ?disabled=${!api || !this.canEdit} .value=${String(this.value('exports.max_mb') ?? 2048)} @change=${(e: Event) => this.set('exports.max_mb', Number((e.target as HTMLInputElement).value))} /></sw-field></div>
        <div class="row"><span class="lbl">${tr('שמירת קבצי ייצוא (ימים)')}<span class="muted">${tr('אחרי התקופה הקבצים נמחקים מ־/data/exports')}</span></span><sw-field class="ctl"><input type="number" min="1" max="365" data-ltr ?disabled=${!api || !this.canEdit} .value=${String(this.value('exports.retention_days') ?? 7)} @change=${(e: Event) => this.set('exports.retention_days', Number((e.target as HTMLInputElement).value))} /></sw-field></div>`}
        <div class="row"><span class="lbl">${tr('שמירת אירועים (ימים)')}<span class="muted">${tr('אירועים ישנים יותר נמחקים מהמאגר המקומי')}</span></span><sw-field class="ctl"><input type="number" min="1" max="3650" data-ltr data-set-events-retention ?disabled=${!api || !this.canEdit} .value=${String(this.value('events.retention_days') ?? 30)} @change=${(e: Event) => this.set('events.retention_days', Number((e.target as HTMLInputElement).value))} /></sw-field></div>
        <div class="row"><span class="lbl">${tr('שמירת היסטוריית פעילות (ימים)')}<span class="muted">${tr('מי הדליק, כיבה או שינה התקן; שורות ישנות יותר נמחקות')}</span></span><sw-field class="ctl"><input type="number" min="7" max="365" data-ltr data-set-activity-retention ?disabled=${!api || !this.canEdit} .value=${String(this.value('device_activity.retention_days') ?? 90)} @change=${(e: Event) => this.set('device_activity.retention_days', Number((e.target as HTMLInputElement).value))} /></sw-field></div>
        <div class="row"><span class="lbl">${tr('שמירת אודיט (ימים)')}<span class="muted">${tr('מי עשה מה ומתי — כתיבות ל־NVR, שינויי הרשאות, ייצוא; שורות ישנות יותר נמחקות')}</span></span><sw-field class="ctl"><input type="number" min="30" max="3650" data-ltr data-set-audit-retention ?disabled=${!api || !this.canEdit} .value=${String(this.value('audit.retention_days') ?? 365)} @change=${(e: Event) => this.set('audit.retention_days', Number((e.target as HTMLInputElement).value))} /></sw-field></div>
        ${NVR ? nothing : html`<div class="row"><span class="lbl">${tr('גודל מרבי לחבילת ראיות (MB)')}<span class="muted">${tr('אימות וייבוא של חבילה מהתקנה אחרת; הקובץ נכתב לקובץ זמני ונמחק')}</span></span><sw-field class="ctl"><input type="number" min="16" max="4096" data-ltr data-set-import-max ?disabled=${!api || !this.canEdit} .value=${String(this.value('cases.import_max_mb') ?? 512)} @change=${(e: Event) => this.set('cases.import_max_mb', Number((e.target as HTMLInputElement).value))} /></sw-field></div>`}
        <div class="row"><span class="lbl">${tr('אזור זמן של האתר וה־NVR')}<span class="muted">${tr('IANA · חיפוש והקלטות מתורגמים לשעון הקיר של ה־NVR לפי הכלל הזה (כולל שעון קיץ)')}</span></span><sw-field class="ctl"><input type="text" data-ltr ?disabled=${!api || !this.canEdit} .value=${String(this.value('time.zone') ?? 'Asia/Jerusalem')} @change=${(e: Event) => this.set('time.zone', (e.target as HTMLInputElement).value.trim())} /></sw-field></div>
        <div class="row" data-set-fast-network-row><span class="lbl">${tr('שרת: רכיב תקשורת מהיר')}<span class="muted">${tr('רכיבי התקשורת המהירים (uvloop ו־httptools) במקום הרגילים. כבוי (ברירת המחדל) יציב יותר. השינוי חל אחרי הפעלה מחדש של התוסף')}</span></span>
          <sw-field class="ctl"><select data-set-fast-network ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('server.fast_network', (e.target as HTMLSelectElement).value)}>
            <option value="false" ?selected=${String(this.value('server.fast_network') ?? 'false') !== 'true'}>${tr('כבוי')}</option><option value="true" ?selected=${String(this.value('server.fast_network') ?? 'false') === 'true'}>${tr('פעיל')}</option>
          </select></sw-field></div>
        <div class="row" data-set-video-notice-row><span class="lbl">${tr('התראה על שירות וידאו לא זמין')}<span class="muted">${tr('כמה זמן שירות הווידאו לא עונה לפני שמנהלי המערכת מקבלים התראה. הפסקה קצרה (הפעלה מחדש של השירות) לא שולחת התראה')}</span></span>
          <sw-field class="ctl"><select data-set-video-notice-after ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('media.video_notice_after_min', Number((e.target as HTMLSelectElement).value))}>
            ${NOTICE_AFTER_CHOICES.map((m) => html`<option value=${m} ?selected=${noticeAfterValue(this.value('media.video_notice_after_min')) === m}>${tr('אחרי {noticeAfterLabel}', { noticeAfterLabel: noticeAfterLabel(m) })}</option>`)}
          </select></sw-field></div>
        <div class="row" data-set-banner-warnings-row><span class="lbl">${tr('הצג אזהרות לא משביתות בראש המסך')}<span class="muted">${tr('כבוי (ברירת מחדל): רק תקלה משביתה (וידאו, הקלטות, מאגר או אחסון) מוצגת בפס האדום בראש המסך. אזהרה (כתום) - למשל מקליט שלא עונה לשאילתות בזמן שהווידאו עובד - מוצגת בבריאות המערכת, בפעמון ובנקודת המצב. פעיל: גם האזהרות מוצגות בפס, בכתום')}</span></span>
          <sw-field class="ctl"><select data-set-banner-warnings ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('health.banner_warnings', (e.target as HTMLSelectElement).value as 'true' | 'false')}>
            <option value="false" ?selected=${String(this.value('health.banner_warnings') ?? 'false') !== 'true'}>${tr('כבוי')}</option><option value="true" ?selected=${String(this.value('health.banner_warnings') ?? 'false') === 'true'}>${tr('פעיל')}</option>
          </select></sw-field></div>
        ${this.renderSaveRow({ tab: 'media', disabled: !dirty || this.busy || !api, onSave: () => this.save() })}
        ${!api ? html`<div class="muted">${tr('נתוני הדגמה: ההגדרות נשמרות רק מול השרת.')}</div>` : nothing}
      </sw-card>
      ${NVR ? nothing : html`<system-timeline-colors></system-timeline-colors>`}
      ${this.renderSkins()}
      <sw-card heading=${tr('שירות וידאו')} subheading=${tr('שירותי הווידאו שנמצאו בהתקנה, מצבם, ובאיזה מהם המערכת משתמשת')} data-video-services-card>
        ${!api || !this.canEdit
          ? html`<div class="muted">${api ? tr('נדרשת הרשאת מנהל מערכת.') : tr('נתוני הדגמה.')}</div>`
          : html`<sw-video-service-picker @video-service-changed=${() => this.loadMedia()}></sw-video-service-picker><sw-webrtc-reach></sw-webrtc-reach>`}
      </sw-card>
      <sw-card heading="go2rtc" subheading=${tr('זרמים של המוצר בשרת החיצוני (קריאה); זרמים זרים אינם מוצגים ואינם משתנים')}>
        ${!api || !this.canEdit
          ? html`<div class="muted">${api ? tr('נדרשת הרשאת מנהל מערכת.') : tr('נתוני הדגמה.')}</div>`
          : html`<div class="row"><span class="lbl">${tr('שרת')}<span class="muted">${this.go2rtc ? tr('גרסה {v}', { v: String((this.go2rtc as { version?: string }).version ?? '?') }) : tr('לא נבדק')}</span></span><span class="end"><sw-button size="sm" icon="refresh" ?disabled=${this.busy} @click=${() => this.loadMedia()}>${tr('בדיקה')}</sw-button><sw-button size="sm" variant="primary" icon="link" ?disabled=${this.busy} @click=${() => this.sync()}>${tr('סנכרון זרמים')}</sw-button></span></div>
              ${this.streams === null ? nothing : this.streams.length ? this.streams.map((st) => { const l = streamStateLabel(st); return html`<div class="stream" data-stream-state=${l.state}><span>${st.name}</span><span>${l.text}</span></div>`; }) : html`<div class="muted">${tr('אין עדיין זרמים של המוצר — לחץ "סנכרון זרמים".')}</div>`}
              ${this.streams !== null ? html`<div class="muted" style="margin-block-start:6px">${tr('{foreign} זרמים זרים (אינטרקום, מצלמות אחרות) קיימים בשרת ולא נגענו בהם.', { foreign: this.foreign })}</div>` : nothing}`}
      </sw-card>
      ${api && this.canEdit
        ? html`<sw-card heading=${tr('זרמים חיים כרגע')} subheading=${tr('sessions דרך ה־relay של ה־Add-on')}>
            ${this.sessions.length ? this.sessions.map((x) => html`<div class="row"><span class="lbl">${x.stream}<span class="muted">${tr('{username} · {seconds} שנ׳ · {v} MB', { username: x.username, seconds: x.seconds, v: (x.bytes_down / 1024 / 1024).toFixed(1) })}</span></span></div>`) : html`<div class="muted">${tr('אין זרמים פתוחים.')}</div>`}
          </sw-card>`
        : nothing}
    </div>`;
  }

  /** "קומת ברירת מחדל במפה" (owner 2026-09-30, `map.default_floor`): the floor the map's floor tab opens first, chosen
   * from the tree grouped by site and building; "אוטומטי" (empty) = the first floor each user may read. A user who may not
   * read the chosen floor gets their own first floor (the setting never grants access); deleting the floor clears it. */
  private renderDefaultFloor(api: boolean) {
    const current = String(this.value('map.default_floor') ?? '');
    const groups = this.floorTree.flatMap((s) => (s.buildings ?? []).map((b) => ({ label: `${s.name} ‹ ${b.name}`, floors: b.floors ?? [] }))).filter((g) => g.floors.length);
    return html`<div class="row"><span class="lbl">${tr('קומת ברירת מחדל במפה')}<span class="muted">${tr('הקומה שנפתחת ראשונה כשנכנסים ללשונית "מפת קומה"; אוטומטי: הקומה הראשונה שהמשתמש רשאי לראות. משתמש שאינו רשאי לראות את הקומה שנבחרה מקבל את הקומה הראשונה שלו')}</span></span>
      <sw-field class="ctl"><select data-set-default-floor ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('map.default_floor', (e.target as HTMLSelectElement).value)}>
        <option value="" ?selected=${current === ''}>${tr('אוטומטי')}</option>
        ${groups.map((g) => html`<optgroup label=${g.label}>${g.floors.map((f) => html`<option value=${f.id} ?selected=${f.id === current}>${f.name}</option>`)}</optgroup>`)}
      </select></sw-field></div>`;
  }

  /** "מפה" (owner 2026-09-29): how the floor maps open and what the level bar lists. plan.levels also stays on the
   * media tab (the same key, mirrored), so nothing that pointed there moves. */
  private renderMap() {
    const api = isApi();
    const dirty = Object.keys(this.draft).length > 0;
    const surfaces = (this.value('plan.surfaces') as ('devices' | 'area')[] | undefined) ?? ['devices', 'area'];
    const sel = (key: keyof ProductSettings, dflt: string, attr: string, options: [string, string][]) => html`<sw-field class="ctl"><select data-set=${attr} ?disabled=${!api || !this.canEdit}
        @change=${(e: Event) => this.set(key, (e.target as HTMLSelectElement).value as never)}>${options.map(([v, l]) => html`<option value=${v} ?selected=${String(this.value(key) ?? dflt) === v}>${l}</option>`)}</select></sw-field>`;
    return html`<div class="sections">
      <sw-card heading=${tr('מפה')} subheading=${tr('איך מפות הקומה נפתחות ומה מוצג בסרגל המפלסים')} data-settings-map>
        ${this.renderDefaultFloor(api)}
        <div class="row"><span class="lbl">${tr('תצוגת פתיחה של מפה')}<span class="muted">${tr('המפה החיה, המפה ההיסטורית ודף האירוע נפתחים בתצוגה הזו כשלקומה יש מבנה; הכפתור 2D / 3D ממשיך להחליף בכל ביקור')}</span></span>
          ${sel('map.default_view', '2d', 'map-default-view', [['2d', tr('דו-ממד (2D)')], ['3d', tr('תלת-ממד (3D)')]])}</div>
        <div class="row"><span class="lbl">${tr('מפלסים בפתיחת מפה')}<span class="muted">${tr('המפלס שמוצג כברירת מחדל בכל מפה; שבבי המפלסים ממשיכים לאפשר מעבר בין מפלסים')}</span></span>
          ${sel('plan.levels', 'all', 'map-plan-levels', [['all', tr('כל המפלסים יחד')], ['default', tr('מפלס ברירת המחדל של הקומה')]])}</div>
        <div class="row"><span class="lbl">${tr('מפלסים של חלל משותף')}<span class="muted">${tr('בעורך של הקומה שמציגה חלל משותף (חלל בגובה כפול שהרצפה שלו בקומה אחרת): להציג בסרגל המפלסים גם את מפלסי הקומה שלו ("מפלס ראשי · קומה -1")')}</span></span>
          ${sel('map.shared_levels', 'show', 'map-shared-levels', [['show', tr('מוצגים')], ['hide', tr('מוסתרים')]])}</div>
        <div class="row" data-plan-surfaces><span class="lbl">${tr('התוכנית החיה מחוץ ללשונית המפה')}<span class="muted">${tr('איפה עוד מוצגת תוכנית הקומה עם מצבי החדרים; כל מקום לחוד')}</span></span>
          <span class="ctl" style="display:flex;flex-direction:column;gap:6px">
            ${([['devices', tr('תצוגת "תוכנית" במסך חשמל והתקנים (העץ נשאר בצד)')], ['area', tr('כרטיס "על התוכנית" בדף האזור')]] as const).map(([v, l]) => html`<label class="chk"><sw-toggle size="sm" labelHidden in-label label=${l} data-set-plan-surface=${v} ?disabled=${!api || !this.canEdit} .checked=${surfaces.includes(v)} @change=${(e: Event) => this.set('plan.surfaces', toggled(e) ? [...surfaces.filter((x) => x !== v), v] : surfaces.filter((x) => x !== v))}></sw-toggle> ${l}</label>`)}
          </span></div>
        <div class="row" data-camsuggest-distance><span class="lbl">${tr('הצעת מצלמה לאזור: טווח מרבי')}<span class="muted">${tr('בעורך התוכנית, כפתור "הצע מצלמה קרובה" באזור מציע רק מצלמות שנמצאות בתוך הטווח הזה מקצה האזור, באחוזים מרוחב התוכנית. ההצעה לא נשמרת עד שלוחצים "קבל"')}</span></span>
          ${sel('plan.camsuggest_distance', '35', 'camsuggest-distance', [['10', '10%'], ['20', '20%'], ['35', '35%'], ['50', '50%'], ['75', '75%'], ['100', '100%']])}</div>
        <div class="row" data-camsuggest-fov><span class="lbl">${tr('הצעת מצלמה לאזור: משקל כיוון הצילום')}<span class="muted">${tr('מצלמה עם שדה ראייה ידוע שאינה פונה אל האזור יורדת בדירוג; "מרחק בלבד" מתעלם מהכיוון, "חובה" מסתיר מצלמה שמחטיאה את האזור לגמרי')}</span></span>
          ${sel('plan.camsuggest_fov', '50', 'camsuggest-fov', [['0', tr('מרחק בלבד')], ['25', tr('נמוך')], ['50', tr('בינוני')], ['75', tr('גבוה')], ['100', tr('חובה')]])}</div>
        <div class="row" data-camsuggest-count><span class="lbl">${tr('הצעת מצלמה לאזור: מספר הצעות')}</span>
          ${sel('plan.camsuggest_count', '3', 'camsuggest-count', [['1', tr('אחת')], ['2', tr('שתיים')], ['3', tr('שלוש')]])}</div>
        <!-- PLAN3D-R32-ANSWERS-2438 (owner round 32): the 3D map's rows (room labels, room card, all floors) moved into the one
             "3D map" card below (system-plan-view), with the look dials and the plan wizard's thresholds -->
        ${this.renderSaveRow({ tab: 'map', hook: 'data-save-map', disabled: !dirty || this.busy || !api, onSave: () => this.save() })}
        ${!api ? html`<div class="muted">${tr('נתוני הדגמה: ההגדרות נשמרות רק מול השרת.')}</div>` : nothing}
      </sw-card>
      <system-plan-view data-section="plan-view"></system-plan-view>
      ${api && this.canEdit ? html`<plan-area-links-admin data-section="area-links"></plan-area-links-admin>` : nothing}
    </div>`;
  }

  /** CR-006 phase 2 (slice 2a): AI-rendered floor skins - the provider, exactly what leaves the premises, the privacy
   * acknowledgement, the budgets and the owner's connection test (one synthetic 64x64 pattern, never a plan). */
  private renderSkins() {
    const api = isApi();
    const st = this.skins;
    const keys = ['skins.model', 'skins.privacy_ack', 'skins.budget_renders_per_floor', 'skins.budget_monthly'] as const;
    const dirty = keys.some((k) => k in this.draft);
    const ack = String(this.value('skins.privacy_ack') ?? 'false') === 'true';
    const t = this.skinsTest;
    return html`<sw-card data-skins heading=${tr('סקינים מרונדרים (AI)')} subheading=${tr('תמונה פוטוריאליסטית של קומה מספק רינדור חיצוני — נשלחת רק אחרי אישור, פעם אחת לקומה, ונשמרת לשימוש חוזר')}>
      <div class="row"><span class="lbl">${tr('ספק ומודל')}<span class="muted">${tr('OpenAI (עריכת תמונה לפי תמונת בקרה). המודל ניתן לשינוי כשיוצא מודל חדש')}</span></span>
        <sw-field class="ctl"><input type="text" data-ltr data-set-skins-model ?disabled=${!api || !this.canEdit} .value=${String(this.value('skins.model') ?? 'gpt-image-1.5')} @change=${(e: Event) => this.set('skins.model', (e.target as HTMLInputElement).value.trim())} /></sw-field></div>
      <div class="row" data-skins-key><span class="lbl">${tr('מפתח API')}<span class="muted">${tr('מוזן בהגדרות ‹ חיבורים ‹ סודות ונשמר מוצפן; לא ביומנים, והמסך יודע רק אם הוגדר')}</span></span>
        <sw-badge kind=${st?.key_configured ? 'live' : 'unknown'} label=${!st ? '—' : st.key_configured ? tr('מוגדר') : tr('לא מוגדר')}></sw-badge></div>
      <div class="row" data-skins-leaves style="flex-direction:column;align-items:stretch"><span class="lbl">${tr('מה יוצא מהמתקן לספק כשנשלח רינדור')}</span>
        <ul class="steps">${(st?.leaves ?? []).map((x) => html`<li>${x}</li>`)}</ul>
        <span class="lbl">${tr('מה לעולם לא נשלח')}</span>
        <ul class="steps">${(st?.never_leaves ?? []).map((x) => html`<li>${x}</li>`)}</ul></div>
      <div class="row"><span class="lbl">${tr('אישור פרטיות')}<span class="muted">${tr('כל עוד לא אושר, שום דבר לא נשלח — גם לא בדיקת החיבור')}</span></span>
        <sw-field class="ctl"><select data-set-skins-ack ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('skins.privacy_ack', (e.target as HTMLSelectElement).value as 'true' | 'false')}>
          <option value="false" ?selected=${!ack}>${tr('לא אושר — לא נשלח דבר')}</option><option value="true" ?selected=${ack}>${tr('אושר — מותר לשלוח את המתואר למעלה')}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${tr('רינדורים לקומה')}<span class="muted">${tr('לכל קומה ולכל גרסת מבנה (ברירת מחדל 4)')}</span></span><sw-field class="ctl"><input type="number" min="0" max="6" data-ltr data-set-skins-per-floor ?disabled=${!api || !this.canEdit} .value=${String(this.value('skins.budget_renders_per_floor') ?? 4)} @change=${(e: Event) => this.set('skins.budget_renders_per_floor', Number((e.target as HTMLInputElement).value))} /></sw-field></div>
      <div class="row"><span class="lbl">${tr('רינדורים בחודש')}<span class="muted">${st ? tr('נוצלו החודש {used_month} מתוך {monthly_cap} (כולל בדיקות חיבור)', { used_month: st.budget.used_month, monthly_cap: st.budget.monthly_cap }) : tr('לכל ההתקנה, לחודש קלנדרי')}</span></span><sw-field class="ctl"><input type="number" min="0" max="500" data-ltr data-set-skins-monthly ?disabled=${!api || !this.canEdit} .value=${String(this.value('skins.budget_monthly') ?? 20)} @change=${(e: Event) => this.set('skins.budget_monthly', Number((e.target as HTMLInputElement).value))} /></sw-field></div>
      ${st ? html`<div class="muted" data-skins-estimate>${tr('הערכת עלות לרינדור של קומה ({estimateCount}, {quality}): כ־${cost_estimate_usd} — הערכה בלבד, לא מחירון מאומת; העלות בפועל מופיעה בחשבון OpenAI.', { estimateCount: st.estimate.size, quality: st.estimate.quality, cost_estimate_usd: st.estimate.cost_estimate_usd })}</div>` : nothing}
      ${this.canEdit && api
        ? html`<div class="foot">
            <sw-button variant="primary" icon="check" data-save-skins ?disabled=${!dirty || this.busy} @click=${() => this.save().then(() => this.loadSkins())}>${tr('שמור')}</sw-button>
            <sw-button icon="send" data-skins-test ?disabled=${this.skinsBusy || dirty} @click=${() => this.runSkinsTest()}>${tr('בדיקת חיבור לספק הרינדור')}</sw-button>
            ${dirty ? html`<span class="muted" style="align-self:center">${tr('שמור קודם — הבדיקה משתמשת בהגדרות השמורות')}</span>` : nothing}
          </div>
          <div class="muted">${tr('הבדיקה שולחת תמונת ניסיון סינתטית אחת בגודל 64×64 (פסי צבע ולוח שחמט — לא תוכנית ולא תמונה מהמתקן) עם הנחיה קבועה, נרשמת ביומן, ונספרת בתקציב החודשי.')}</div>`
        : nothing}
      ${this.skinsBusy ? html`<div class="muted" data-skins-test-busy>${tr('שולח בקשת בדיקה…')}</div>` : nothing}
      ${this.skinsError ? html`<div class="err" data-skins-test-error>${this.skinsError}</div>` : nothing}
      ${t
        ? html`<div class="row" data-skins-test-result data-ok=${t.ok ? 'true' : 'false'}><span class="lbl">${t.ok ? tr('הספק ענה: HTTP {http_status}', { http_status: t.http_status }) : t.http_status ? tr('הספק סירב: HTTP {http_status}', { http_status: t.http_status }) : tr('הספק לא ענה')}<span class="muted">${t.model}${t.message ? ` · ${t.message}` : ''}${t.request_id ? ` · ${t.request_id}` : ''}${t.ok && !t.image ? tr(' · התשובה לא כללה תמונה') : ''}</span></span>
            ${t.image ? html`<img data-skins-test-image src=${t.image} alt=${tr('תשובת הספק לבדיקה')} style="inline-size:96px;block-size:96px;object-fit:cover;border-radius:var(--sw-r-xs);border:1px solid var(--sw-border)" />` : nothing}</div>`
        : st?.last_test
          ? html`<div class="muted" data-skins-last-test>${tr('בדיקה אחרונה: {fmtTime} · {v}', { fmtTime: fmtTime(st.last_test.created_at), v: st.last_test.status === 'ok' ? tr('הצליחה') : tr('נכשלה ({v})', { v: st.last_test.error_code ?? st.last_test.http_status ?? '' }) })}</div>`
          : nothing}
    </sw-card>`;
  }

  private async loadSkins() {
    if (!isApi()) return;
    try {
      this.skins = await getSkinsStatus();
    } catch {
      this.skins = null;
    }
  }

  private async runSkinsTest() {
    this.skinsBusy = true;
    this.skinsError = '';
    this.skinsTest = null;
    try {
      this.skinsTest = await runSkinsTest();
    } catch (err) {
      this.skinsError = describeError(err);
    } finally {
      this.skinsBusy = false;
      void this.loadSkins();
    }
  }

  /** הגדרות › מתגי מסכי כניסה (CR-005 recorded decision 2026-09-28, embedded panel): per screen, WisKey's own Home Assistant
   * panel embedded as-is (the default) or the SMPLWISE screen; WisKey's other screens are always embedded.
   * SETTINGS-INTERCOM-CARDS-2401 (owner 04.11, round 19 Q6 = a): the tab is drawn in the layout the installation chose
   * (`access.settings_layout`): collapsible cards (a, default), two tabs (b: this one and "הכרזות וקול") or the 2.40.0 list (c). The rows
   * below are shared by the three; every control keeps its data attribute. */
  private renderAccessControl() {
    if (!this.layoutKnown()) return html`<div class="sections"><sw-state-panel compact state="loading"></sw-state-panel></div>`;
    const layout = this.accessLayout();
    return isCardsLayout(layout) ? this.renderAccessCards(layout === 'accordion') : this.renderAccessList(layout);
  }

  /** The keys of the access-control rows this page saves itself (the other cards save their own). */
  private accessDirty(keys: 'screens' | 'area' | 'all' = 'all'): boolean {
    const screens = ACCESS_SCREENS.some((a) => `access.ui.${a.screen}` in this.draft);
    const area = 'ui.hide_wiskey' in this.draft || 'access.phone_embed' in this.draft || ACCESS_LAYOUT_KEY in this.draft;
    return keys === 'screens' ? screens : keys === 'area' ? area : screens || area;
  }

  private accessChoice(s: WiskeyScreen, saved = false): 'wiskey' | 'smplwise' {
    const v = saved ? this.settings?.[`access.ui.${s}`] : this.value(`access.ui.${s}`);
    return String(v ?? 'wiskey') === 'smplwise' ? 'smplwise' : 'wiskey';
  }

  private rowHideWiskey(api: boolean) {
    return html`<div class="row"><span class="lbl">${tr('הצג את WisKey במערכת')}<span class="muted">${tr('הסתרה מסירה את כל אזור WisKey מהניווט לכל המשתמשים, ללא תלות בתפקיד; הבחירות למסכים הבודדים למטה חלות רק כשהאזור מוצג')}</span></span>
          <sw-field class="ctl"><select data-set-hide-wiskey ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('ui.hide_wiskey', (e.target as HTMLSelectElement).value)}>
            <option value="false" ?selected=${String(this.value('ui.hide_wiskey') ?? 'false') !== 'true'}>${tr('מוצג')}</option><option value="true" ?selected=${String(this.value('ui.hide_wiskey') ?? 'false') === 'true'}>${tr('מוסתר')}</option>
          </select></sw-field></div>`;
  }

  private rowsScreens(api: boolean) {
    return ACCESS_SCREENS.map(
      (a) => html`<div class="row"><span class="lbl">${a.label}<span class="muted">${a.detail} · <span class="ltr">${a.href}</span></span></span>
            <sw-field class="ctl"><select data-set-access-ui=${a.screen} ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set(`access.ui.${a.screen}`, (e.target as HTMLSelectElement).value as 'wiskey' | 'smplwise')}>
              <option value="wiskey" ?selected=${this.accessChoice(a.screen) === 'wiskey'}>${tr('WisKey (מוטמע)')}</option>
              <option value="smplwise" ?selected=${this.accessChoice(a.screen) === 'smplwise'}>Arx</option>
            </select></sw-field></div>`,
    );
  }

  private rowPhoneEmbed(api: boolean) {
    return html`<div class="row"><span class="lbl">${tr('הטמעה גם באפליקציית הטלפון (ניסיוני)')}<span class="muted">${tr('כבוי: באפליקציית הטלפון WisKey לא מוטמע - מוצג המסך של Arx או הערה, עם "פתח ב-WisKey". מופעל: Arx מעביר את ההזדהות של האפליקציה לתשתית המערכת שבתוך המסגרת. אם ההזדהות לא מצליחה, המסך חוזר לבד להתנהגות הרגילה.')}</span></span>
          <sw-field class="ctl"><select data-set-phone-embed ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set('access.phone_embed', (e.target as HTMLSelectElement).value)}>
            <option value="false" ?selected=${String(this.value('access.phone_embed') ?? 'false') !== 'true'}>${tr('כבוי')}</option><option value="true" ?selected=${String(this.value('access.phone_embed') ?? 'false') === 'true'}>${tr('מופעל')}</option>
          </select></sw-field></div>`;
  }

  /** SETTINGS-INTERCOM-CARDS-2401: the layout of this tab (a / b / c), saved with the card's button like the other rows. */
  private rowLayout(api: boolean) {
    const t = sct().layout;
    const v = parseAccessLayout(this.value(ACCESS_LAYOUT_KEY));
    return html`<div class="row" data-access-layout-row><span class="lbl">${t.label}<span class="muted">${t.text}</span></span>
          <sw-field class="ctl"><select data-set-access-layout aria-label=${t.label} ?disabled=${!api || !this.canEdit} @change=${(e: Event) => this.set(ACCESS_LAYOUT_KEY, parseAccessLayout((e.target as HTMLSelectElement).value))}>
            ${ACCESS_LAYOUTS.map((l) => html`<option value=${l} ?selected=${v === l}>${l === ACCESS_LAYOUT_DEFAULT ? `${t[l]} ${t.defaultMark}` : t[l]}</option>`)}
          </select></sw-field></div>`;
  }

  private rowFixed() {
    return html`<div class="row" data-access-ui-fixed><span class="lbl">${tr('שאר מסכי WisKey (סנכרון, בריאות, יומן שינויים, ניהול)')}<span class="muted">${tr('קיימים רק ב־WisKey, ולכן תמיד מוטמעים')}</span></span><sw-field class="ctl"><select disabled><option selected>${tr('WisKey (מוטמע) · קבוע')}</option></select></sw-field></div>`;
  }

  private accessNotes() {
    return html`<div class="muted" style="margin-block-start:8px">${tr('במסך מוטמע הדפדפן מריץ את הממשק של WisKey עצמו בתוך תשתית המערכת, עם החיבור של המשתמש אליה: ההרשאות, האישורים והאודיט שם הם של WisKey, לא של Arx. "פתח בחלון מלא" פותח את אותו לוח בלשונית נפרדת.')}</div>
        <div class="muted" data-access-ui-embed-api style="margin-block-start:6px">${tr('ההטמעה משתמשת בממשק ההטמעה של WisKey (WisKey 2.0.0-rc.19 ומעלה): הלשוניות נבנות מהמסכים ש־WisKey מתיר למשתמש והמעבר ביניהן נעשה בהודעות; בגרסאות WisKey ישנות יותר ההטמעה עוברת אוטומטית לשיטה הקודמת.')}</div>
        <div class="muted" data-access-ui-warning style="margin-block-start:6px;color:var(--sw-text)"><b>${tr('שים לב:')}</b> ${tr('משתמש שחשבון תשתית המערכת שלו מחזיק ב־WisKey הרשאת ניהול (manage), או שהוא מנהל תשתית המערכת, יכול בתוך WisKey המוטמע לפתוח דלתות ולערוך אנשים (PIN, כרטיסים, תוקף) — בלי שלב האישור של Arx ובלי רישום באודיט של Arx. התיעוד של הפעולות האלה נמצא רק ביומן של WisKey.')}</div>`;
  }

  private accessSave(api: boolean, hook: string, dirty: boolean) {
    return this.canEdit
      ? this.renderSaveRow({ tab: 'access-control', hook, disabled: !dirty || this.busy || !api, onSave: () => this.save() })
      : html`<div class="muted">${api ? tr('שינוי הבחירה דורש הרשאת מנהל מערכת.') : tr('נתוני הדגמה: ההגדרות נשמרות רק מול השרת.')}</div>`;
  }

  /** Layouts c and b: the 2.40.0 single list (+ the layout row); b moves the announcements and the call banner to "הכרזות וקול". */
  private renderAccessList(layout: AccessLayout) {
    const api = isApi();
    return html`<div class="sections" data-access-layout=${layout}>
      <sw-card heading=${tr('מתגי מסכי כניסה')} subheading=${tr('לכל מסך: הממשק המקורי של WisKey מוטמע כמו שהוא, או המסך שנבנה ב־Arx. הלשונית נשארת באותו מקום ובאותו שם.')}>
        ${this.rowHideWiskey(api)}
        ${this.rowsScreens(api)}
        ${this.rowPhoneEmbed(api)}
        ${this.rowLayout(api)}
        ${this.rowFixed()}
        ${this.accessNotes()}
        ${this.accessSave(api, 'data-save-access-ui', this.accessDirty())}
      </sw-card>
      ${layout === 'tabs' ? html`<system-access-display show="display"></system-access-display>` : html`<system-access-display></system-access-display><system-call-banner></system-call-banner>`}
      ${!api || can('access.admin.read') ? html`<system-access-parity></system-access-parity>` : nothing}
      <system-wiskey-pairing></system-wiskey-pairing>
      <system-wiskey-diagnostics></system-wiskey-diagnostics>
      <system-wiskey-validation-card></system-wiskey-validation-card>
    </div>`;
  }

  /** Layout b's second tab, "הכרזות וקול": the announcements (targets, the fixed engine, the quick phrases) and the incoming-call banner. */
  private renderAccessVoice() {
    return html`<div class="sections" data-access-layout="tabs" data-access-voice>
      <system-access-display show="announce"></system-access-display>
      <system-call-banner></system-call-banner>
    </div>`;
  }

  /** Layout a: whether a card is drawn for this viewer before its component says otherwise (the same gates the components use). */
  private cardPresent(id: AccessCardId): boolean {
    const reported = this.foldPresent[id];
    if (reported !== undefined) return reported;
    const api = isApi();
    switch (id) {
      case 'parity':
      case 'checklist':
        return !api || can('access.admin.read');
      case 'calls':
      case 'pairing':
      case 'diagnostics':
        return api && can('system.configure');
      case 'validation':
        return api && canAnywhere('access.stations.manage');
      default:
        return true;
    }
  }

  /** Layout a: the summary line of a card - this page's own two from the SAVED settings, the others as their components report them. */
  private cardSummary(id: AccessCardId): string {
    if (id === 'screens') return withUnsaved(screensSummary(ACCESS_SCREENS.map((a) => ({ label: a.label, choice: this.accessChoice(a.screen, true) }))), this.accessDirty('screens'));
    if (id === 'area') {
      const s = this.settings;
      return withUnsaved(areaSummary(String(s?.['ui.hide_wiskey'] ?? 'false') === 'true', String(s?.['access.phone_embed'] ?? 'false') === 'true', parseAccessLayout(s?.[ACCESS_LAYOUT_KEY])), this.accessDirty('area'));
    }
    return this.foldSummary[id] ?? sct().sum.loading;
  }

  /** Layout a: a header was pressed - open that card (the open one folds on a narrow list) and remember it for this user. */
  private pressCard(id: string, current: AccessCardId | '', wide: boolean): void {
    const card = parseCard(id);
    if (!card) return;
    const next = toggleCard(current, card, wide);
    this.accessOpen = next;
    saveOpenCard(browserStorage(), session.me?.user.id, next);
  }

  /** Layout a (the default): the tab's sections as collapsible cards, one open at a time (components/sw-fold-cards.ts). */
  private renderAccessCards(inplace = false) {
    const api = isApi();
    const t = sct();
    const cards: FoldCard[] = ACCESS_CARDS.map((id) => ({ id, title: t.title[id], summary: this.cardSummary(id), hidden: !this.cardPresent(id) }));
    const shown = cards.filter((c) => !c.hidden).map((c) => c.id as AccessCardId);
    const wanted = this.accessOpen ?? loadOpenCard(browserStorage(), session.me?.user.id);
    // SETTINGS-CARDS-ACCORDION-2402: in place (the accordion) the open card can always be folded, as on a phone
    const wide = !inplace && this.accessWide;
    const open = pickOpenCard(wanted, shown, wide);
    const parity = !api || can('access.admin.read');
    const body = (id: AccessCardId, content: unknown) =>
      html`<div class="afold-body" slot=${`b-${id}`} role="region" aria-label=${t.title[id]} data-access-fold=${id} ?hidden=${id !== open}>${content}</div>`;
    return html`<sw-fold-cards class="afolds" data-access-layout=${inplace ? 'accordion' : 'cards'} ?inplace=${inplace} label=${t.cardsLabel} .cards=${cards} .open=${open}
        @fold-toggle=${(e: CustomEvent<{ id: string }>) => this.pressCard(e.detail.id, open, wide)} @fold-wide=${(e: CustomEvent<{ wide: boolean }>) => (this.accessWide = e.detail.wide)}>
      ${body('screens', html`<sw-card data-access-ui-card="screens">${this.rowsScreens(api)}${this.rowFixed()}${this.accessSave(api, 'data-save-access-ui', this.accessDirty())}</sw-card>`)}
      ${body('area', html`<sw-card data-access-ui-card="area">${this.rowHideWiskey(api)}${this.rowPhoneEmbed(api)}${this.rowLayout(api)}${this.accessNotes()}${this.accessSave(api, 'data-save-access-area', this.accessDirty())}</sw-card>`)}
      ${body('display', html`<system-access-display show="display" bare></system-access-display>`)}
      ${body('announce', html`<system-access-display show="announce" bare></system-access-display>`)}
      ${body('calls', html`<system-call-banner bare></system-call-banner>`)}
      ${body('parity', parity ? html`<system-access-parity show="report" bare></system-access-parity>` : nothing)}
      ${body('checklist', parity ? html`<system-access-parity show="checklist" bare></system-access-parity>` : nothing)}
      ${body('pairing', html`<system-wiskey-pairing bare></system-wiskey-pairing>`)}
      ${body('diagnostics', html`<system-wiskey-diagnostics bare></system-wiskey-diagnostics>`)}
      ${body('validation', html`<system-wiskey-validation-card bare></system-wiskey-validation-card>`)}
    </sw-fold-cards>`;
  }

  /** MFA-STEPUP-TRAIN-2490 (owner decisions 2026-11-22, Q45/Q46 + note): the step-up switch (off = the code only at sign-in), how long one
   * confirmation counts, and whether the local network asks too; the caller's own confirmation below. Saved with the tab's save row
   * (PATCH settings) - which itself needs a fresh confirmation while step-up is on. */
  /** RELEASE-2510-TRAIN (lead decision on MFA-SCREENS-2510 question 1): the step-up settings live in one place, Users & permissions ›
   * Second factor (sw-factor-policy-admin). This tab keeps only a pointer to it: the card's heading and explanation, one line, one button. */
  private renderStepUp() {
    return html`<sw-card heading=${t('stepUp.settingsHeading')} subheading=${t('stepUp.settingsSub')} data-card="remote.step-up" data-step-up-settings data-step-up-pointer>
        <div class="row" data-step-up-row="moved"><span class="lbl">${trm('ההגדרות נמצאות במשתמשים והרשאות ‹ אימות דו־שלבי')}</span>
          <sw-button size="sm" data-step-up-open-factor @click=${() => navigate('/system/access', { tab: 'factor' })}>${trm('פתיחה')}</sw-button></div>
      </sw-card>`;
  }

  /** הגדרות › גישה מרחוק (CR-008 SmplWise Arx, owner decisions D4/D5/D7/D8 of 2026-09-29): who may sign in through
   * `https://<HA hostname>/arx`, how the browser keeps the sign-in, and the remote video policy. The channel itself is the
   * add-on option remote_access; the per-user flag lives in משתמשים והרשאות. system.configure edits. */
  private renderRemote() {
    const api = isApi();
    const ro = !api || !this.canEdit;
    const keys = ['remote.policy', 'remote.admins_default', 'remote.session', 'remote.idle_lock_minutes', 'remote.default_profile', 'remote.mse_fallback', 'remote.require_mfa_admin', 'security.second_factor_policy', 'remote.max_live_streams', 'remote.wall_profile', 'app.android_offer', 'app.android_url', 'app.android_version', 'app.android_sha256'] as const;
    const dirty = keys.some((k) => k in this.draft);
    const v = <K extends (typeof keys)[number]>(k: K, d: string) => String(this.value(k) ?? d);
    const sel = (key: (typeof keys)[number], d: string, options: [string, string][]) => html`<sw-field class="ctl"><select data-set-remote=${key} ?disabled=${ro} @change=${(e: Event) => this.set(key, (e.target as HTMLSelectElement).value as never)}>
        ${options.map(([val, label]) => html`<option value=${val} ?selected=${v(key, d) === val}>${label}</option>`)}
      </select></sw-field>`;
    const idle = v('remote.session', 'rolling_90d') === 'rolling_90d_idle_lock';
    const offerOn = offerSwitchOn(this.value('app.android_offer'));
    return html`<div class="sections" data-remote-settings>
      ${inAndroidApp()
        ? html`<sw-card heading=${tr('אפליקציית Android')} subheading=${tr('האפליקציה שומרת רשימת שרתים; אפשר לעבור ביניהם בכל רגע.')} data-remote-android-app>
            <div class="row" data-remote-android-switch><span class="lbl">${tr('שרתים באפליקציה')}<span class="muted">${tr('רשימת השרתים של האפליקציה: מעבר לשרת אחר, הוספה ועריכה')}</span></span><sw-button size="sm" icon="list" data-arx-switch-server @click=${() => switchServer()}>${tr('החלף שרת')}</sw-button></div>
          </sw-card>`
        : nothing}
      <sw-card heading=${tr('גישה מרחוק · SmplWise Arx')} subheading=${tr('כניסה דרך https://<שם ה־Home Assistant>/arx עם מסך הכניסה של המערכת (שם משתמש וסיסמה של Home Assistant). הערוץ עצמו מופעל באפשרות ה־add-on remote_access.')}>
        <div class="row"><span class="lbl">${tr('מי רשאי להיכנס מרחוק')}<span class="muted">${tr('דגל אישי: רק משתמשים שהופעלה להם גישה מרחוק במסך משתמשים והרשאות · כל בעל תפקיד: כל משתמש Home Assistant עם תפקיד כלשהו במערכת')}</span></span>
          ${sel('remote.policy', 'flag', [['flag', tr('דגל אישי לכל משתמש')], ['any_role', tr('כל משתמש עם תפקיד')]])}</div>
        <div class="row" data-remote-admins-default-row><span class="lbl">${tr('מנהלים – גישה מרחוק כברירת מחדל')}<span class="muted">${tr('מנהל מערכת נכנס מרחוק בלי דגל אישי · חל על "דגל אישי לכל משתמש"')}</span></span>
          ${sel('remote.admins_default', 'true', [['true', tr('מופעלת')], ['false', tr('כבויה')]])}</div>
        <div class="row"><span class="lbl">${tr('שמירת הכניסה בדפדפן')}<span class="muted">${tr('90 יום מתחדשים: כמו האפליקציה של Home Assistant · עד סגירת הדפדפן: הכניסה נמחקת בסגירה · 90 יום עם נעילה: כניסה חוזרת אחרי זמן ללא פעילות')}</span></span>
          ${sel('remote.session', 'rolling_90d', [['rolling_90d', tr('90 יום מתחדשים')], ['browser_session', tr('עד סגירת הדפדפן')], ['rolling_90d_idle_lock', tr('90 יום עם נעילה בחוסר פעילות')]])}</div>
        <div class="muted" data-remote-shared-login style="margin-block-start:6px">${tr('שימו לב: הכניסה ל־Arx מחברת את אותו דפדפן גם ל־Home Assistant בכתובת')} <span class="ltr">/</span> ${tr('של אותו שם מתחם (כדי ש־WisKey ייפתח מחובר). ב"עד סגירת הדפדפן" החיבור ל־Home Assistant קיים רק כל עוד דף Arx פתוח; בנעילה בחוסר פעילות הוא מבוטל כשהנעילה מופעלת ב־Arx, אבל עד שפותחים את Arx שוב, Home Assistant בכתובת')} <span class="ltr">/</span> ${tr('עדיין פתוח באותו דפדפן. יציאה מ־Arx מנתקת משניהם.')}</div>
        ${idle
          ? html`<div class="row"><span class="lbl">${tr('נעילה אחרי (דקות ללא פעילות)')}<span class="muted">${tr('5 עד 10080 דקות · ברירת מחדל 720 (12 שעות)')}</span></span>
              <sw-field class="ctl"><input type="number" min="5" max="10080" step="5" data-set-remote="remote.idle_lock_minutes" .value=${v('remote.idle_lock_minutes', '720')} ?disabled=${ro} @change=${(e: Event) => this.set('remote.idle_lock_minutes', Number((e.target as HTMLInputElement).value))} /></sw-field></div>`
          : nothing}
        <div class="row"><span class="lbl">${tr('אימות דו־שלבי למנהלים')}<span class="muted">${tr('כשמופעל: משתמש עם הרשאות ניהול נכנס מרחוק רק אם הפעיל MFA בפרופיל ה־Home Assistant שלו')}</span></span>
          ${sel('remote.require_mfa_admin', 'false', [['false', tr('רשות')], ['true', tr('חובה למנהלים')]])}</div>
        <div class="row" data-second-factor-policy-row><span class="lbl">${t('secondFactor.policyLabel')}</span>
          ${sel('security.second_factor_policy', 'optional', [['optional', t('secondFactor.policyOptional')], ['admins', t('secondFactor.policyAdmins')]])}</div>
      </sw-card>
      ${this.renderStepUp()}
      <sw-card heading=${tr('הורדת אפליקציית Android')} subheading=${tr('מוצגת במסך הכניסה רק למי שנכנס ממכשיר Android. ריק = האפליקציה החתומה מ־GitHub; כתובת עם גרסה ישנה יותר או בלי תווית גרסה לא תוצג.')} data-card="remote.android-download" data-android-download-settings>
        <div class="row" data-android-offer-row><span class="lbl">${tr('הצג הורדת אפליקציה בדף הכניסה')}<span class="muted">${tr('כבוי: דף הכניסה לא מציע את האפליקציה')}</span></span>
          <sw-toggle data-set-remote="app.android_offer" ?disabled=${ro} .checked=${offerOn} label=${tr('הצג הורדת אפליקציה בדף הכניסה')} labelHidden @change=${(e: Event) => this.set('app.android_offer', toggled(e) ? 'true' : 'false')}></sw-toggle></div>
        <div class="row"><span class="lbl">${tr('כתובת הורדה')}<span class="muted">${tr('https בלבד')}</span></span>
          <sw-field class="ctl"><input type="url" inputmode="url" maxlength="2000" placeholder="https://" data-ltr data-set-remote="app.android_url" .value=${v('app.android_url', '')} ?disabled=${ro} @change=${(e: Event) => this.set('app.android_url', (e.target as HTMLInputElement).value.trim() as never)} /></sw-field></div>
        <div class="row"><span class="lbl">${tr('תווית גרסה')}<span class="muted">${tr('לא חובה')}</span></span>
          <sw-field class="ctl"><input type="text" maxlength="32" data-ltr data-set-remote="app.android_version" .value=${v('app.android_version', '')} ?disabled=${ro} @change=${(e: Event) => this.set('app.android_version', (e.target as HTMLInputElement).value.trim() as never)} /></sw-field></div>
        <div class="row"><span class="lbl">SHA-256<span class="muted">${tr('לא חובה · מוצג לאימות הקובץ')}</span></span>
          <sw-field class="ctl"><input type="text" maxlength="64" spellcheck="false" data-ltr data-set-remote="app.android_sha256" .value=${v('app.android_sha256', '')} ?disabled=${ro} @change=${(e: Event) => this.set('app.android_sha256', (e.target as HTMLInputElement).value.trim() as never)} /></sw-field></div>
        ${offerOn ? androidDownloadNote(this.androidDownload) : nothing}
      </sw-card>
      ${api
        ? html`<sw-card heading=${tr('כניסות פעילות מרחוק')} subheading=${this.canEdit ? tr('כל הכניסות הפעילות של כל המשתמשים: דפדפן או אפליקציה, מאיפה (מדינה או כתובת מוסתרת), מתי. ניתוק סוגר מיד את חיבורי הווידאו והעדכונים שלה, והכניסה הזו לא תוכל לחזור בלי כניסה מחדש.') : tr('הכניסות הפעילות שלך מרחוק.')} data-card="remote.sessions" data-remote-sessions-card>
            <sw-remote-sessions scope=${this.canEdit ? 'all' : 'own'} @remote-signed-out=${() => void arxLogout('logout')}></sw-remote-sessions>
          </sw-card>`
        : nothing}
      ${api && can('system.configure') ? html`<system-app-signin></system-app-signin>` : nothing}
      ${api && this.canEdit
        ? html`<sw-card heading=${tr('מדיניות אבטחת תוכן (CSP)')} subheading=${tr('מדיניות מחמירה יותר לגישה מרחוק: בלי תגיות עיצוב מוטמעות בדף. היא רצה קודם במצב דיווח בלבד; אחרי שעוברים על הדיווחים כאן אפשר לאכוף אותה.')} data-card="remote.csp" data-csp-card>
            <sw-csp-reports .canEdit=${this.canEdit}></sw-csp-reports>
          </sw-card>`
        : nothing}
      <sw-card heading=${tr('וידאו מרחוק')} subheading=${tr('WebRTC עובר ישירות בין הדפדפן ל־go2rtc; MSE מעביר את הווידאו עצמו דרך המנהרה ולכן הוא רק מוצא אחרון.')}>
        <div class="row"><span class="lbl">${tr('זרם ברירת מחדל')}<span class="muted">${tr('הזרם שצופה מרוחק מקבל ראשון, ב־WebRTC')}</span></span>
          ${sel('remote.default_profile', 'main', [['main', tr('ראשי (main)')], ['sub', tr('משני (sub)')]])}</div>
        <div class="row" data-remote-wall-profile-row><span class="lbl">${tr('איכות בקיר המצלמות מבחוץ')}<span class="muted">${tr('הזרם שכל אריח בקיר "כל המצלמות" מנגן מרחוק; אפשר לשנות גם במכשיר עצמו, בקיר.')}<br /><span data-remote-wall-hint>${tr('זרם ראשי בקיר דורש חיבור מהיר; במכשיר נייד מוצגות רק המצלמות שעל המסך')}</span></span></span>
          ${sel('remote.wall_profile', 'sub', [['sub', tr('רגילה (זרם משני)')], ['main', tr('גבוהה (זרם ראשי)')]])}</div>
        <div class="row"><span class="lbl">${tr('MSE כמוצא אחרון')}<span class="muted">${tr('כש־WebRTC לא מתחבר או לא מפענח (לא כשהתעבורה היא WebRTC בלבד). כבוי: אין וידאו דרך המנהרה בכלל')}</span></span>
          ${sel('remote.mse_fallback', 'true', [['true', tr('מותר (מוצג לצופה)')], ['false', tr('אסור')]])}</div>
        <div class="row"><span class="lbl">${tr('זרמים חיים לכל כניסה')}<span class="muted">${tr('כמה צפיות חיות במקביל מותרות לכל דפדפן או אפליקציה שנכנסו מרחוק (1 עד 128, ברירת מחדל 16); הצפייה הבאה נדחית עם הסבר. המכסה הכללית של המערכת חלה בנוסף')}<br /><span data-remote-cap-hint>${tr('מומלץ: 16 לפחות - כמה אריחים בעמוד של הקיר מנגנים וידאו חי')}</span>${this.health?.remote?.live_streams != null ? html` · <span data-remote-live-now>${tr('פעילים עכשיו: {live_streams}', { live_streams: this.health.remote.live_streams })}</span>` : nothing}</span></span>
          <sw-field class="ctl"><input type="number" min="1" max="128" data-ltr data-set-remote="remote.max_live_streams" .value=${v('remote.max_live_streams', '16')} ?disabled=${ro} @change=${(e: Event) => this.set('remote.max_live_streams', Number((e.target as HTMLInputElement).value))} /></sw-field></div>
        ${this.liveCapWarning('remote.max_live_streams') ? html`<div class="err" data-remote-live-warning style="margin-block-start:-4px">${this.liveCapWarning('remote.max_live_streams')}</div>` : nothing}
        ${this.renderCodecSummary()}
        <div class="muted" data-remote-codec-hint style="margin-block-start:8px">${tr('ב־WebRTC מתנגן H.264 ללא B-frames בכל דפדפן, ו־H.265 במכשיר שמפענח אותו (מומלץ Chrome, או Safari במכשירי Apple); במכשיר אחר מוצג זרם חלופי. אם הזרם הראשי של ה־NVR הוא H.264 עם B-frames, הגדירו בו H.264 ללא B-frames או בחרו כאן בזרם המשני.')}</div>
      </sw-card>
      ${api && can('system.configure') ? html`<system-video-conn-test></system-video-conn-test>` : nothing}
      ${this.canEdit
        ? this.renderSaveRow({ tab: 'remote', hook: 'data-save-remote', disabled: !dirty || this.busy, onSave: () => this.save() })
        : html`<div class="muted">${api ? tr('שינוי ההגדרות דורש הרשאת מנהל מערכת.') : tr('נתוני הדגמה: ההגדרות נשמרות רק מול השרת.')}</div>`}
    </div>`;
  }

  /** CR-008 D7: the codec check as one read-only line (counts from GET /health; the cameras and the hints are in the
   * health report's "וידאו ב־WebRTC" card). */
  private renderCodecSummary() {
    const v = this.health?.video_codecs;
    const open = (e: Event) => {
      e.preventDefault();
      this.openTab('health');
    };
    const link = html`<a href="#/system/diagnostics?tab=health" data-remote-codec-link @click=${open}>${tr('לפירוט בבריאות המערכת')}</a>`;
    let text: string;
    if (!isApi()) text = tr('נתוני הדגמה: קידוד הזרמים נקרא מה־NVR רק מול השרת.');
    else if (!v) text = tr('קידוד הזרמים לא נקרא.');
    else if (!v.checked) text = tr('קידוד הזרמים טרם נקרא מה־NVR (נקרא בגילוי המצלמות הבא).');
    else text = tr('זרם ראשי: {ok} מתוך {checked} מצלמות מתנגנים ב־WebRTC{v}{v2} · זרם משני: {ok2} מתוך {checked}', { ok: v.main.ok, checked: v.checked, v: v.main.no ? tr(' · {no} לא יתנגנו', { no: v.main.no }) : '', v2: v.main.unknown ? tr(' · {unknown} לא ידוע', { unknown: v.main.unknown }) : '', ok2: v.sub.ok });
    return html`<div class="row" data-remote-codec-summary><span class="lbl">${tr('קידוד הזרמים ב־NVR')}<span class="muted">${text}</span></span>${isApi() ? link : nothing}</div>`;
  }

  /** הגדרות › חשמל והתקנים (CR-007 slice 6a): how the device-control screens look for everyone in the installation -
   * the style (with a static preview of each), the building screen's first view, the density, the sensors card and
   * the climate strip. Presentation only; per-area layout editing is slice 6b. */
  private renderDevices() {
    const api = isApi();
    const ro = !api || !this.canEdit;
    const keys = ['devices.style', 'devices.default_view', 'devices.density', 'devices.show_sensors', 'devices.area_row', 'devices.floor_row', 'devices.theme', 'devices.scheme', 'devices.glass_scheme', 'devices.area_design', 'devices.phone_cameras_first'] as const;
    const areaDesign = ({ ...(this.settings ?? {}), ...this.draft })['devices.area_design'] === 'sections' ? 'sections' : 'tiles';
    const dirty = keys.some((k) => k in this.draft);
    const p = devicesPrefsOf({ ...(this.settings ?? {}), ...this.draft });
    const pick = (style: DevicesStyle) => this.set('devices.style', style);
    const swatch = (style: DevicesStyle, name: string, hint: string) => html`<button type="button" class="swatch" data-devices-swatch=${style} aria-pressed=${String(p.style === style)} ?disabled=${ro} @click=${() => pick(style)}>
      <span class=${`sw-prev ${style}`} aria-hidden="true"><i class="tree"></i><i class="on"></i><i></i><i></i><i class="on"></i></span>
      <span class="cap">${name}<span class="muted">${hint}</span></span>
    </button>`;
    return html`<div class="sections">
      <system-home-screen></system-home-screen>
      <sw-card data-devices-settings heading=${tr('חשמל והתקנים')} subheading=${tr('המראה של מסכי החשמל וההתקנים לכל המשתמשים במתקן. תצוגה בלבד: כללי הבטיחות של פעולות מרוכזות (חלון אישור, תוקף, בלי מנעולים, אזעקה ושחרור דלתות) אינם הגדרה.')}>
        <div class="row"><span class="lbl">${tr('סגנון')}<span class="muted">${tr('Arx הוא המראה של שאר המערכת; זכוכית היא הסגנון מהמוקאפ שאושר: משטחים שקופים ומטושטשים, אריחים מעוגלים עם אייקון. שניהם מימין לשמאל.')}</span></span>
          <sw-field class="ctl"><select data-set-devices-style ?disabled=${ro} @change=${(e: Event) => pick((e.target as HTMLSelectElement).value === 'glass' ? 'glass' : 'smplwise')}>
            <option value="smplwise" ?selected=${p.style === 'smplwise'}>Arx</option><option value="glass" ?selected=${p.style === 'glass'}>${tr('זכוכית')}</option>
          </select></sw-field></div>
        <div class="swatches" role="group" aria-label=${tr('תצוגה מקדימה של הסגנונות')} data-devices-style-preview>
          ${swatch('smplwise', 'Arx', tr('לבן, קווים דקים'))}
          ${swatch('glass', tr('זכוכית'), tr('שקוף, מעוגל, אייקונים'))}
        </div>
        <devices-theme-picker data-devices-theme-picker .theme=${p.theme} .scheme=${p.scheme} ?disabled=${ro} @devices-pick=${(e: CustomEvent<DevicesPick>) => this.set(e.detail.key, e.detail.value as never)}></devices-theme-picker>
        <div class="row" data-glass-scheme-row><span class="lbl">${t('glassScheme.label')}<span class="muted">${t('glassScheme.hint')}</span></span>
          <sw-field class="ctl"><select data-set-glass-scheme ?disabled=${ro} @change=${(e: Event) => this.set('devices.glass_scheme', (e.target as HTMLSelectElement).value as never)}>
            ${GLASS_SCHEMES.map((g) => html`<option value=${g} ?selected=${p.glassScheme === g}>${t(`glassScheme.${g}`)}</option>`)}
          </select></sw-field></div>
        <div class="row"><span class="lbl">${tr('תצוגת הפתיחה של המבנה')}<span class="muted">${tr('מה שמשתמש רואה בפעם הראשונה. מי שבחר בעצמו "כרטיסים" או "אריחים" ממשיך עם הבחירה שלו.')}</span></span>
          <sw-field class="ctl"><select data-set-devices-view ?disabled=${ro} @change=${(e: Event) => this.set('devices.default_view', (e.target as HTMLSelectElement).value === 'tiles' ? 'tiles' : 'cards')}>
            <option value="cards" ?selected=${p.defaultView === 'cards'}>${tr('כרטיסים: עץ המבנה וכרטיסי קומה')}</option><option value="tiles" ?selected=${p.defaultView === 'tiles'}>${tr('אריחים: אריח לכל אזור')}</option>
          </select></sw-field></div>
        <div class="row"><span class="lbl">${tr('כיוון מסך האזור')}<span class="muted">${tr('אריחים צפופים: כרטיס לכל סוג התקנים, בעמודות. מקטעים ברצף: קטע אחרי קטע עם הכותרת בצד והחיישנים לצידם. משתמש עם ההרשאה "התאמה אישית של מסכי חשמל והתקנים" יכול לבחור אחרת רק לעצמו.')}</span></span>
          <sw-field class="ctl"><select data-set-devices-area-design ?disabled=${ro} @change=${(e: Event) => this.set('devices.area_design', (e.target as HTMLSelectElement).value === 'sections' ? 'sections' : 'tiles')}>
            <option value="tiles" ?selected=${areaDesign === 'tiles'}>${tr('אריחים צפופים')}</option><option value="sections" ?selected=${areaDesign === 'sections'}>${tr('מקטעים ברצף')}</option>
          </select></sw-field></div>
        <div class="row"><span class="lbl">${tr('צפיפות')}<span class="muted">${tr('דחוסה: אריחים, שורות ורווחים קטנים יותר, יותר אזורים במסך אחד')}</span></span>
          <sw-field class="ctl"><select data-set-devices-density ?disabled=${ro} @change=${(e: Event) => this.set('devices.density', (e.target as HTMLSelectElement).value === 'compact' ? 'compact' : 'comfortable')}>
            <option value="comfortable" ?selected=${p.density === 'comfortable'}>${tr('מרווחת')}</option><option value="compact" ?selected=${p.density === 'compact'}>${tr('דחוסה')}</option>
          </select></sw-field></div>
        <div class="row"><span class="lbl">${tr('חיישנים')}<span class="muted">${tr('כרטיס החיישנים במסך האזור ומונה החיישנים במסך המבנה')}</span></span>
          <sw-field class="ctl"><select data-set-devices-sensors ?disabled=${ro} @change=${(e: Event) => this.set('devices.show_sensors', (e.target as HTMLSelectElement).value === 'false' ? 'false' : 'true')}>
            <option value="true" ?selected=${p.showSensors}>${tr('מוצג')}</option><option value="false" ?selected=${!p.showSensors}>${tr('מוסתר')}</option>
          </select></sw-field></div>
        <div class="row" data-phone-cams-first-row><span class="lbl">${tr('בטלפון: מצלמות לפני שאר הכרטיסים באזור')}<span class="muted">${tr('בסידור האוטומטי של הטלפון כרטיסי המצלמות של אזור באים לפני התאורה ושאר הכרטיסים, כך שבכל עמוד נכנסות יותר מצלמות. כשיש באזור הרבה מצלמות, שאר הכרטיסים מוצגים בעמוד משלהם אחרי המצלמות. פריסת טלפון שסודרה ידנית לא משתנה.')}</span></span>
          <sw-toggle data-set-devices-phone-cams-first ?disabled=${ro} .checked=${p.phoneCamsFirst} label=${tr('בטלפון: מצלמות לפני שאר הכרטיסים באזור')} labelHidden @change=${(e: Event) => this.set('devices.phone_cameras_first', toggled(e) ? 'true' : 'false')}></sw-toggle></div>
        <div data-area-row-setting style="margin-block:12px">
          <div class="lbl" style="margin-block-end:8px"><strong>${tr('מה מוצג ליד שם האזור')}</strong><span class="muted">${tr('בשורת כל אזור ובכותרת הקומה, שורה אחת בלי גלישה. הסדר קובע: בטלפון מוצגים רק הפריטים שמעל הקו, השאר נאספים ל־+N. כל השאר תמיד בתוך האזור. מי שמוגדרת לו התאמה אישית של המסך יכול לבחור אחרת לעצמו.')}</span></div>
          <area-row-editor style="display:block;max-inline-size:460px" data-area-row-editor-settings .area=${p.areaRow} .floor=${p.floorRow} ?disabled=${ro} @area-row-change=${(e: CustomEvent<AreaRowChange>) => { this.set('devices.area_row', e.detail.area); this.set('devices.floor_row', e.detail.floor); }}></area-row-editor>
        </div>
        <div class="muted" data-devices-layout-next style="margin-block-start:8px">${tr('הפריסה עצמה (מיקום וגודל של כרטיסים ואריחים, כותרת, אייקון, גודל טקסט וצבע לפי תפקיד) נערכת במסך המבנה ובמסך האזור, בכפתור "ערוך פריסה".')}</div>
        ${this.canEdit && api
          ? this.renderSaveRow({ tab: 'devices', hook: 'data-save-devices', disabled: !dirty || this.busy, onSave: () => this.save() })
          : html`<div class="muted" data-devices-readonly>${api ? tr('שינוי ההגדרות דורש הרשאת מנהל מערכת.') : tr('נתוני הדגמה: ההגדרות נשמרות רק מול השרת.')}</div>`}
      </sw-card>
      ${api && this.canEdit ? html`<devices-climate-kind-admin data-section="climate-kind"></devices-climate-kind-admin>` : nothing}
      ${api && this.canEdit ? html`<devices-type-admin data-section="device-types"></devices-type-admin>` : nothing}
      ${api && this.canEdit ? html`<devices-protected-switches data-section="protected-switches"></devices-protected-switches>` : nothing}
    </div>`;
  }

  private async loadReport(fresh = false) {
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

  private renderReport() {
    const r = this.report;
    if (!r) {
      return html`<div class="sections"><sw-card heading=${tr('בריאות המערכת')}>${this.loadFailed.health && !this.reportBusy
        ? html`<sw-state-panel compact state="error" heading=${tr('דוח הבריאות לא נטען')} hint=${this.loadFailed.health} actionLabel=${tr('נסו שוב')} @action=${() => void this.loadReport(true)}></sw-state-panel>`
        : html`<sw-state-panel compact state="loading" heading=${this.reportBusy ? tr('בודק…') : tr('טוען…')}></sw-state-panel>`}</sw-card>${this.loadFailed.health ? this.renderLogExport() : nothing}</div>`;
    }
    const checked = timeText(new Date(r.checked_at), { seconds: true });
    return html`<div class="sections">
      <sw-card heading=${tr('בריאות המערכת')} subheading=${tr('מצב נפרד לכל רכיב, לא נורה אחת')}>
        <div class="hsum"><sw-badge kind=${STATUS_KIND[r.status]} label=${r.status === 'ok' ? tr('הכל תקין') : r.status === 'warn' ? tr('יש מה לבדוק') : tr('יש תקלה')}></sw-badge><span>${tr('גרסה')} <span class="ltr">${r.version}</span> ${tr('· פעיל {fmtUptime} · נבדק', { fmtUptime: fmtUptime(r.uptime_s) })} <span class="ltr" data-health-checked>${checked}</span></span><span class="grow"></span><sw-button size="sm" icon="refresh" ?disabled=${this.reportBusy} @click=${() => this.loadReport(true)}>${this.reportBusy ? tr('בודק…') : tr('בדוק עכשיו')}</sw-button></div>
        ${r.installation && !r.installation.supported ? html`<div class="hcard error" role="alert" data-health-unsupported=${r.installation.reason ?? ""}><div class="hh"><span>${tr('התקנה לא נתמכת')}</span></div><div class="hd">${r.installation.message} ${r.installation.action}</div></div>` : nothing}
        <div class="hgrid">${r.checks.map((c) => html`<div class="hcard ${c.status}" data-health-card=${c.id}><div class="hh"><span>${c.label}</span><sw-badge kind=${STATUS_KIND[c.status]} label=${STATUS_LABEL[c.status]}></sw-badge></div><div class="hd">${c.detail}</div>${this.renderVideoHints(c)}${this.renderFeedCounters(c)}${this.renderPushHelpKey(c)}</div>`)}</div>
        <div class="muted" style="margin-block-start:10px">${tr('בדיקות המכשירים (NVR, go2rtc) נשמרות {probe_ttl_s} שניות; "בדוק עכשיו" מריץ אותן מחדש. זרמים זרים ב־go2rtc לעולם אינם נוגעים.', { probe_ttl_s: r.probe_ttl_s })}</div>
      </sw-card>
      ${this.renderModuleHealth()}
      ${r.mode !== 'ha_only' ? html`<recorder-health-panel ?manage=${this.canEdit}></recorder-health-panel>` : nothing}
      ${r.mode !== 'ha_only' && this.canEdit ? html`<camera-image-health-settings></camera-image-health-settings>` : nothing}
      ${this.renderLogExport()}
    </div>`;
  }

  /** MODULE-HEALTH-2610: health by module, the start-up times and the home system components - for a user who may edit the system
   * settings (the server also checks system.configure); in the static demo too, from its demo answer. */
  private renderModuleHealth() {
    return this.canEdit || !isApi() ? html`<module-health-panel></module-health-panel>` : nothing;
  }

  /** CR-FE-LOGEXPORT-TARIFF-EN-2440 (T033): the redacted log export - for a user who may edit the system settings (the server also
   * checks system.configure); also under a health report that failed to load, when the file is needed most. */
  private renderLogExport() {
    return this.canEdit ? html`<health-log-export></health-log-export>` : nothing;
  }

  /** FIX-CORE-DATA-2570: under the HA sync card, the counters of the state feed (`meta.state_feed`: refused frames, full re-reads, the
   * last state reconcile) and of the rule notifications sent to the home system (`meta.delivery`: queued, waiting, dropped by the bound,
   * skipped as too old). Shown only when the server sends them (an older server: nothing). */
  /** HEALTH-WARN-2620 (owner 10.12): the alarm channel of a recorder whose alarms come by push says "not in use - events by push"; when
   * none arrive (or push is not on for it) the card is orange and leads to the push-setup steps (RECORDER-PUSH-HELP-2600). */
  private renderPushHelpKey(c: HealthReport['checks'][number]) {
    if (c.id !== 'events_ingest' || c.meta.push_help !== true) return nothing;
    return html`<button type="button" class="linkbtn" data-health-push-help aria-haspopup="dialog" @click=${() => this.openPushHelp(pushHelpOfCheck(c.meta))}>${tr('איך מגדירים?')}</button>${this.pushHelpFailed ? pushHelpFailedPanel() : nothing}`;
  }

  /** RECORDER-ALERT-LINK-2630: the steps of `target` (the card's recorder, or the one the alert's link names); null = the first recorder. */
  private openPushHelp(target: PushHelpTarget | null) {
    this.pushHelpTarget = target;
    void loadPushHelp().then((ok) => {
      this.pushHelpFailed = !ok;
      this.pushHelpOpen = ok;
    });
  }

  /** The recorder's saved name for the dialog's sub-heading: the link names only the id; the alarm-channel card knows the name. */
  private pushHelpNameOf(id: string): string {
    const card = this.report?.checks.find((c) => c.id === 'events_ingest');
    const who = card ? pushHelpOfCheck(card.meta) : null;
    return who && who.id === id ? who.name : '';
  }

  /** The push-setup dialog of the health tab - outside the report, so the alert's link opens it while the report still loads. */
  private renderPushHelpDialog() {
    const t = this.pushHelpTarget;
    if (this.pushHelpOpen) {
      return html`<recorder-push-help open recorder-id=${t?.id ?? nothing} name=${t ? t.name || this.pushHelpNameOf(t.id) : ''} data-health-push-help-for=${t?.id ?? ''}
        @close=${() => { this.pushHelpOpen = false; this.pushHelpTarget = null; }}></recorder-push-help>`;
    }
    // the dialog's chunk did not load after the alert's link, and no alarm-channel card is there to show the failure under
    const card = this.report?.checks.some((c) => c.id === 'events_ingest' && c.meta.push_help === true);
    return this.pushHelpFailed && !card ? pushHelpFailedPanel() : nothing;
  }

  private renderFeedCounters(c: HealthReport['checks'][number]) {
    if (c.id !== 'ha_sync') return nothing;
    const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
    const n = (o: Record<string, unknown>, k: string): number => (typeof o[k] === 'number' ? (o[k] as number) : 0);
    const delivery = obj(c.meta.delivery);
    const feed = obj(c.meta.state_feed);
    if (!delivery && !feed) return nothing;
    const lines: ReturnType<typeof html>[] = [];
    if (feed) {
      lines.push(html`<li data-ha-feed-state>${tr('עדכוני מצב: {overflows} לא נכנסו לתור · {resyncs} קריאות מחדש מלאות · {dropped} לא הגיעו למסכים פתוחים', { overflows: n(feed, 'state_overflows'), resyncs: n(feed, 'state_resyncs'), dropped: n(feed, 'dropped_frames') })}</li>`);
      const last = obj(feed.last_reconcile);
      const at = last && typeof last.at === 'string' ? timeText(new Date(last.at)) : '';
      lines.push(!last
        ? html`<li data-ha-feed-reconcile="none">${tr('השוואת מצבים תקופתית: עוד לא רצה')}</li>`
        : typeof last.skipped === 'string'
          ? html`<li data-ha-feed-reconcile="skipped">${tr('השוואת מצבים אחרונה ({at}): דולגה', { at })}</li>`
          : html`<li data-ha-feed-reconcile="done">${tr('השוואת מצבים אחרונה ({at}): {read} נקראו · {repaired} תוקנו · {older} חדשים יותר נשמרו · {live} עודכנו בזמן אמת · {failed} לא נכתבו', { at, read: n(last, 'read'), repaired: n(last, 'repaired'), older: n(last, 'older'), live: n(last, 'live'), failed: n(last, 'failed') })}</li>`);
    }
    if (delivery) {
      lines.push(html`<li data-ha-feed-delivery>${tr('התראות של כללים: {queued} נשלחו לתור · {waiting} ממתינות · {dropped} נזרקו כשהתור היה מלא · {skipped} דולגו כי התיישנו', { queued: n(delivery, 'queued'), waiting: n(delivery, 'waiting'), dropped: n(delivery, 'dropped_full'), skipped: n(delivery, 'skipped_old') })}</li>`);
    }
    return html`<ul class="hd" data-ha-feed-counters style="margin:calc(var(--sw-s-1) * 1.5) 0 0;padding-inline-start:calc(var(--sw-s-3) * 1.5)">${lines}</ul>`;
  }

  /** CR-008 D7: under the "וידאו ב־WebRTC" card, the settings hint of each camera whose main stream will not play there. */
  private renderVideoHints(c: HealthReport['checks'][number]) {
    const items = c.id === 'video_webrtc' ? ((c.meta.main_not_webrtc as { camera_id: string; hint: string }[] | undefined) ?? []) : [];
    if (!items.length) return nothing;
    return html`<ul class="hd" data-video-hints style="margin:6px 0 0;padding-inline-start:18px">${items.map((it) => html`<li data-video-hint=${it.camera_id}>${it.hint}</li>`)}</ul>`;
  }

  private renderHealth() {
    if (isApi()) return html`${this.renderReport()}${this.renderPushHelpDialog()}`;
    return html`<div class="sections">
      <sw-card heading=${tr('מצבים נפרדים, לא נורה אחת')}>${demoHealth.map((h) => html`<div class="row"><span class="lbl">${h.name}<span class="muted">${h.detail}</span></span><sw-badge kind=${h.state}></sw-badge></div>`)}
        <div class="row"><span class="lbl">${tr('הקלטה ב־NVR')}<span class="muted">${tr('5/10 ערוצים מקליטים כרגע (לפי תצורה)')}</span></span><sw-badge kind="live"></sw-badge></div>
        <div class="row"><span class="lbl">${tr('זרמים פעילים')}<span class="muted">${tr('4 חיים · 1 ניגון · 0 יתומים')}</span></span><sw-badge kind="live"></sw-badge></div>
      </sw-card>
      ${this.renderModuleHealth()}
      <sw-card heading=${tr('תור עבודות')}>${demoJobs.map((j) => html`<div class="row"><span class="lbl">${j.title}<span class="muted">${j.status}</span></span><span style="display:flex;align-items:center;gap:10px"><span class="bar ${j.status.startsWith('נכשל' /* i18n-keep: compared against the server's Hebrew status text */) ? 'fail' : ''}"><i style="--p:${j.progress}%"></i></span><span class="ltr">${j.progress}%</span></span></div>`)}</sw-card>
    </div>`;
  }

  private async loadBackups() {
    if (!isApi()) return;
    void getMeterBackup().then((m) => (this.meterBackup = m));
    this.setLoadFailed('backup', '');
    try {
      const r = await listBackups();
      this.backups = r.backups;
      this.backupPolicy = r.policy;
    } catch (err) {
      this.setLoadFailed('backup', describeError(err));
      this.backups = [];
    }
  }

  /** CR-023: "include the meter readings in the backup" (energy.include_history_in_backup) - saved at once, like the other switches. */
  private async toggleMeterBackup(on: boolean) {
    const before = this.meterBackup;
    if (!before || this.meterBackupBusy) return;
    this.meterBackupBusy = true;
    this.meterBackupError = '';
    this.meterBackup = { ...before, on };
    try {
      this.meterBackup = (await setMeterBackup(on)) ?? { ...before, on };
    } catch (err) {
      this.meterBackup = before;
      this.meterBackupError = describeError(err);
    } finally {
      this.meterBackupBusy = false;
    }
  }

  private renderMeterBackup() {
    const m = this.meterBackup;
    if (!m) return nothing;
    const size = m.bytes != null && m.bytes > 0 ? tr(' (כרגע {fmtBytes})', { fmtBytes: fmtBytes(m.bytes) }) : '';
    return html`<div class="row" data-backup-meters><span class="lbl">${tr('נתוני מוני החשמל')}<span class="muted">${m.on ? tr('כל הקריאות נכנסות לגיבוי{size}', { size }) : tr('בלי הקריאות עצמן; מונים, חיובים וסיכומים יומיים נכנסים תמיד')}</span></span>
        <sw-toggle data-backup-meters-toggle ?checked=${m.on} ?disabled=${!m.editable || this.meterBackupBusy} label=${tr('לכלול את נתוני המונים בגיבוי')} labelHidden
          @change=${(e: CustomEvent<{ checked: boolean }>) => void this.toggleMeterBackup(e.detail.checked)}></sw-toggle></div>
      ${this.meterBackupError ? html`<div class="msg err" role="alert" data-backup-meters-error>${this.meterBackupError}</div>` : nothing}`;
  }

  private async createBackup() {
    this.backupBusy = true;
    this.backupMsg = '';
    this.setError('backup', '');
    try {
      const pw = this.backupPassword;
      const e = await createBackup({ note: this.backupNote.trim(), ...(pw ? { backup_password: pw } : {}) });
      this.backupNote = '';
      this.backupPassword = '';
      const sens = e.sensitive?.state === 'encrypted' ? bpt('createdEncrypted') : (e.sensitive?.counts?.password_hashes ?? 0) > 0 ? bpt('createdOmitted') : '';
      this.backupMsg = tr('הגיבוי {name} נוצר ({fmtBytes}){v}', { name: e.name, fmtBytes: fmtBytes(e.bytes), v: sens ? ` · ${sens}` : '' });
      await this.loadBackups();
    } catch (err) {
      this.setError('backup', describeError(err));
    } finally {
      this.backupBusy = false;
    }
  }

  /** BACKUP-HASH-ENC: the minimum length in force (`backup.password_min`, 8-64, default 12). */
  private backupMin(): number {
    const n = Number(this.settings?.['backup.password_min'] ?? 12);
    return Number.isFinite(n) ? Math.max(8, Math.min(64, Math.round(n))) : 12;
  }

  /** Saved at once (like the meter switch); the server refuses a value under 8 or over 64. */
  private async saveBackupMin(input: HTMLInputElement) {
    const n = Number(input.value);
    if (!Number.isInteger(n) || n < 8 || n > 64) {
      this.setError('backup', bpt('minRange'));
      input.value = String(this.backupMin());
      return;
    }
    this.backupMinBusy = true;
    this.setError('backup', '');
    try {
      const r = await patchSettings({ 'backup.password_min': n });
      this.settings = r.settings;
      invalidateSettings();
      this.backupMsg = bpt('minSaved');
    } catch (err) {
      this.setError('backup', describeError(err));
      input.value = String(this.backupMin());
    } finally {
      this.backupMinBusy = false;
    }
  }

  /** OFFBOX-RESTORE-2300 (owner answer 2026-10-30): `backup.local_restore_scope` (default project+access), saved at once. */
  private async toggleLocalScope(on: boolean) {
    this.localSafetyBusy = true;
    this.setError('backup', '');
    try {
      const r = await patchSettings({ 'backup.local_restore_scope': on ? 'project+access' : 'project' });
      this.settings = r.settings;
      invalidateSettings();
      this.backupMsg = obr('saved');
    } catch (err) {
      this.setError('backup', describeError(err));
    } finally {
      this.localSafetyBusy = false;
    }
  }

  /** OFFBOX-RESTORE-2300: `backup.safety_before_local_restore` (default on), saved at once like the other switches. */
  private async toggleLocalSafety(on: boolean) {
    this.localSafetyBusy = true;
    this.setError('backup', '');
    try {
      const r = await patchSettings({ 'backup.safety_before_local_restore': on ? 'on' : 'off' });
      this.settings = r.settings;
      invalidateSettings();
      this.backupMsg = obr('saved');
    } catch (err) {
      this.setError('backup', describeError(err));
    } finally {
      this.localSafetyBusy = false;
    }
  }

  private async onBackupFile(file: File | undefined) {
    if (!file) return;
    this.backupBusy = true;
    this.backupMsg = '';
    this.setError('backup', '');
    try {
      const e = await uploadBackup(file);
      this.backupMsg = tr('הקובץ הועלה כ־{name}; עכשיו אפשר לשחזר ממנו', { name: e.name });
      await this.loadBackups();
    } catch (err) {
      this.setError('backup', describeError(err));
    } finally {
      this.backupBusy = false;
    }
  }

  /** SET-polish: a destructive action asks in the product's own dialog (the native confirm box named no file size and could not be styled). */
  private async removeBackup(b: BackupEntry) {
    this.removeTarget = null;
    this.backupBusy = true;
    this.setError('backup', '');
    try {
      await deleteBackup(b.name);
      this.backupMsg = tr('הגיבוי {name} נמחק', { name: b.name });
      await this.loadBackups();
    } catch (err) {
      this.setError('backup', describeError(err));
    } finally {
      this.backupBusy = false;
    }
  }

  private renderRemoveDialog(b: BackupEntry) {
    return html`<sw-dialog open heading=${tr('למחוק את הגיבוי?')} subheading=${b.name} data-backup-remove-dialog @close=${() => (this.removeTarget = null)}>
      <div class="hint" style="font-size:var(--sw-fs-sm)">${tr('{fmtWhen} · {fmtBytes} · {v}{v2}. הקובץ נמחק מ־/data/backups ואי אפשר לשחזר ממנו אחר כך; עותק שהורד למחשב אינו מושפע.', { fmtWhen: this.fmtWhen(b.created_at), fmtBytes: fmtBytes(b.bytes), v: KIND_LABEL[b.kind] ?? b.kind, v2: b.note ? ` · ${b.note}` : '' })}</div>
      <div slot="footer"><sw-button variant="danger" icon="trash" ?disabled=${this.backupBusy} data-backup-remove-go @click=${() => void this.removeBackup(b)}>${this.backupBusy ? tr('מוחק…') : tr('מחק')}</sw-button><sw-button variant="ghost" @click=${() => (this.removeTarget = null)}>${tr('ביטול')}</sw-button></div>
    </sw-dialog>`;
  }

  private openRestore(b: BackupEntry) {
    this.restoreTarget = b;
    this.setError('backup', ''); // the dialog starts without an earlier action's error
    this.restoreMode = 'replace';
    this.restoreAccess = scopeFromSetting(this.settings?.['backup.local_restore_scope']) === 'project+access'; // owner answer 2026-10-30: a setting, default on
    this.restoreConfirm = '';
    this.restorePassword = '';
    this.restoreSkip = false;
    this.restoreCanSkip = false;
    this.restoreSafety = '';
  }

  private async doRestore() {
    const b = this.restoreTarget;
    if (!b || this.restoreConfirm !== 'RESTORE') return;
    this.backupBusy = true;
    this.setError('backup', '');
    try {
      const pw = this.restorePassword;
      const r = await restoreBackup(b.name, { mode: this.restoreMode, scope: this.restoreAccess ? 'project+access' : 'project', confirm: this.restoreConfirm,
        ...(pw ? { backup_password: pw } : {}), ...(this.restoreSkip ? { skip_sensitive: true } : {}),
        ...(localSafetyOn(this.settings?.['backup.safety_before_local_restore']) ? safetyBody(this.restoreSafety) : {}) });
      this.restorePassword = '';
      this.restoreSafety = '';
      const safety = r.safety_archive ? ` · ${obr('safetyDone', { safety: r.safety_archive.name })}` : '';
      const parts = Object.entries(r.tables).filter(([k]) => TABLE_LABEL[k]).map(([k, n]) => `${n} ${TABLE_LABEL[k]}`);
      const reset = r.passwords?.need_reset_count ? ` · ${bpt('resultNeedReset', { n: r.passwords.need_reset_count })}` : '';
      this.backupMsg = tr('שוחזר מ־{name} ({v}): {join} · {files} קבצים{v2}{reset}{safety}', { name: b.name, v: r.mode === 'replace' ? tr('החלפה') : tr('מיזוג'), join: parts.join(', '), files: r.files, v2: r.files_skipped ? tr(' · {files_skipped} קבצים לא שוחזרו', { files_skipped: r.files_skipped }) : '', reset, safety });
      this.restoreTarget = null;
      invalidateSettings();
      await this.loadBackups();
    } catch (err) {
      this.setError('backup', err instanceof ApiError && err.code.startsWith('safety_password_') ? obrApiError(err.code, err.body.details) : describeError(err));
      // BACKUP-HASH-ENC: a missing / wrong password (or a damaged encrypted part) offers "restore without the passwords"
      this.restoreCanSkip = err instanceof ApiError && err.body.details?.can_skip === true;
      this.restorePassword = '';
      this.restoreSafety = '';
    } finally {
      this.backupBusy = false;
    }
  }

  private fmtWhen(iso: string) {
    return dayTimeText(new Date(iso));
  }

  private renderBackupRow(b: BackupEntry) {
    const counts = ['sites', 'floors', 'plan_versions', 'map_anchors', 'spatial_zones', 'cameras'].filter((k) => b.tables[k] !== undefined).map((k) => `${b.tables[k]} ${TABLE_LABEL[k]}`).join(' · ');
    return html`<div class="brow" data-backup-row>
      <div>
        <div class="name"><span class="ltr">${b.name}</span><sw-badge kind=${b.kind.startsWith('auto') ? 'neutral' : b.kind === 'upload' ? 'stale' : 'live'} label=${KIND_LABEL[b.kind] ?? b.kind}></sw-badge>${this.renderSensitiveBadge(b)}${!b.valid ? html`<sw-badge kind="error" label=${tr('קובץ לא תקין')}></sw-badge>` : nothing}</div>
        <div class="sub">${tr('{fmtWhen} · {fmtBytes} · גרסה {v}{v2}', { fmtWhen: this.fmtWhen(b.created_at), fmtBytes: fmtBytes(b.bytes), v: b.app_version ?? '?', v2: b.note ? ` · ${b.note}` : '' })}</div>
        ${counts ? html`<div class="sub">${tr('{counts} · {files} קבצי תוכנית', { counts, files: b.files })}</div>` : nothing}
      </div>
      <div class="acts">
        <a href=${backupDownloadUrl(b.name)} download=${b.name} data-backup-download><sw-button size="sm" icon="download">${tr('הורד')}</sw-button></a>
        <sw-button size="sm" icon="history" ?disabled=${!b.valid || this.backupBusy} data-backup-restore @click=${() => this.openRestore(b)}>${tr('שחזר')}</sw-button>
        <sw-button size="sm" variant="ghost" icon="trash" ?disabled=${this.backupBusy} data-backup-remove @click=${() => (this.removeTarget = b)}>${tr('מחק')}</sw-button>
      </div>
    </div>`;
  }

  private renderSensitiveBadge(b: BackupEntry) {
    const s = b.sensitive;
    if (s?.state === 'encrypted') return html`<sw-badge kind="neutral" data-backup-sensitive="encrypted" label=${bpt('badgeEncrypted')}></sw-badge>`;
    if (s?.state === 'legacy') return html`<sw-badge kind="stale" data-backup-sensitive="legacy" label=${bpt('badgeLegacy')}></sw-badge>`;
    if (s?.state === 'omitted' && (s.counts?.password_hashes ?? 0) > 0) return html`<sw-badge kind="neutral" data-backup-sensitive="omitted" label=${bpt('badgeOmitted')}></sw-badge>`;
    return nothing;
  }

  /** BACKUP-HASH-ENC: the backup password (encrypted archive), the explicit "without the passwords" choice, or a one-line note. */
  private renderRestoreSensitive(b: BackupEntry) {
    const s = b.sensitive;
    if (s?.state === 'encrypted') {
      return html`<div class="row" data-restore-sensitive><span class="lbl">${bpt('restoreLabel')}<span class="muted">${bpt('restoreHint', { n: s.counts?.password_hashes ?? 0 })}</span></span>
          <input class="note-in" type="password" autocomplete="off" data-restore-password ?disabled=${this.restoreSkip} .value=${this.restorePassword} @input=${(e: Event) => (this.restorePassword = (e.target as HTMLInputElement).value)} /></div>
        ${this.restoreCanSkip || this.restoreSkip
          ? html`<div class="row" data-restore-skip-row><span class="lbl">${bpt('restoreSkip')}<span class="muted">${bpt('restoreSkipHint')}</span></span><sw-toggle data-restore-skip ?checked=${this.restoreSkip} label=${bpt('restoreSkip')} labelHidden @change=${(e: CustomEvent<{ checked: boolean }>) => { this.restoreSkip = e.detail.checked; if (this.restoreSkip) this.restorePassword = ''; }}></sw-toggle></div>`
          : nothing}`;
    }
    if (s?.state === 'legacy') return html`<div class="msg err" role="note" data-restore-legacy>${bpt('restoreLegacy')}</div>`;
    if (s?.state === 'omitted' && (s.counts?.password_hashes ?? 0) > 0) return html`<div class="muted" data-restore-omitted>${bpt('restoreOmitted')}</div>`;
    return nothing;
  }

  /** OFFBOX-RESTORE-2300: the safety backup written before the restore - its optional password, or a one-line note when it is off. */
  private renderRestoreSafety() {
    if (!localSafetyOn(this.settings?.['backup.safety_before_local_restore'])) return html`<div class="muted" role="note" data-restore-safety-off>${obr('safetyOff')}</div>`;
    return html`<div class="row" data-restore-safety-row><span class="lbl">${obr('safetyPassword')}<span class="muted">${obr('safetyHint')}</span></span>
      <input class="note-in" type="password" autocomplete="new-password" data-restore-safety placeholder=${obr('safetyPlaceholder', { n: this.backupMin() })}
        .value=${this.restoreSafety} @input=${(e: Event) => (this.restoreSafety = (e.target as HTMLInputElement).value)} /></div>`;
  }

  private renderRestoreDialog(b: BackupEntry) {
    return html`<sw-dialog open heading=${tr('שחזור גיבוי')} subheading=${b.name} @close=${() => (this.restoreTarget = null)}>
      <div class="row"><span class="lbl">${tr('אופן השחזור')}<span class="muted">${this.restoreMode === 'replace' ? tr('הנתונים הנוכחיים של הפרויקט מוחלפים במה שבגיבוי') : tr('רק פריטים שחסרים היום מתווספים; הקיימים נשארים')}</span></span>
        <sw-field><select data-restore-mode @change=${(e: Event) => (this.restoreMode = (e.target as HTMLSelectElement).value as 'replace' | 'merge')}><option value="replace" ?selected=${this.restoreMode === 'replace'}>${tr('החלפה')}</option><option value="merge" ?selected=${this.restoreMode === 'merge'}>${tr('מיזוג')}</option></select></sw-field></div>
      <div class="row"><span class="lbl">${obr('accessLabel')}<span class="muted">${obr('accessHint')}</span></span><sw-toggle data-restore-access ?checked=${this.restoreAccess} label=${obr('accessLabel')} labelHidden @change=${(e: CustomEvent<{ checked: boolean }>) => (this.restoreAccess = e.detail.checked)}></sw-toggle></div>
      ${this.renderRestoreSensitive(b)}
      ${this.renderRestoreSafety()}
      ${this.errorOf('backup') ? html`<div class="msg err" role="alert" data-restore-error><sw-icon name="warning" size=${13}></sw-icon>${this.errorOf('backup')}</div>` : nothing}
      <div class="muted" style="margin-block-start:8px">${tr('הגיבוי מגרסה {v} מ־{fmtWhen}. השחזור נרשם באודיט. לאישור הקלד', { v: b.app_version ?? '?', fmtWhen: this.fmtWhen(b.created_at) })} <code>RESTORE</code>:</div>
      <input class="confirm-in" data-restore-confirm placeholder="RESTORE" .value=${this.restoreConfirm} @input=${(e: Event) => (this.restoreConfirm = (e.target as HTMLInputElement).value)} />
      <div slot="footer"><sw-button variant="danger" icon="history" ?disabled=${this.restoreConfirm !== 'RESTORE' || this.backupBusy} data-restore-go @click=${() => this.doRestore()}>${this.backupBusy ? tr('משחזר…') : tr('שחזר עכשיו')}</sw-button><sw-button variant="ghost" @click=${() => (this.restoreTarget = null)}>${tr('ביטול')}</sw-button></div>
    </sw-dialog>`;
  }

  private renderBackup() {
    const list = this.backups ?? [];
    return html`<div class="sections">
      <sw-card heading=${tr('גיבויים של הפרויקט')} subheading=${tr('אתרים, קומות, תוכניות, עוגנים, אזורים, מצלמות והגדרות · בלי סודות גלויים ובלי וידאו')}>
        <div class="row"><span class="lbl">${tr('גיבוי ידני עכשיו')}<span class="muted">${tr('נשמר בתוך התוסף (/data/backups) ואפשר להוריד למחשב')}</span></span>
          <span style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><input class="note-in" placeholder=${tr('הערה (אופציונלי)')} .value=${this.backupNote} @input=${(e: Event) => (this.backupNote = (e.target as HTMLInputElement).value)} /><sw-button variant="primary" size="sm" icon="download" ?disabled=${this.backupBusy || !isApi()} data-backup-create @click=${() => this.createBackup()}>${this.backupBusy ? tr('עובד…') : tr('צור גיבוי')}</sw-button></span></div>
        <div class="row" data-backup-password-row><span class="lbl">${bpt('createLabel')}<span class="muted">${bpt('createHint')}</span></span>
          <input class="note-in" type="password" autocomplete="new-password" data-backup-password placeholder=${bpt('createPlaceholder', { n: this.backupMin() })} .value=${this.backupPassword} @input=${(e: Event) => (this.backupPassword = (e.target as HTMLInputElement).value)} /></div>
        <div class="row" data-backup-min-row><span class="lbl">${bpt('minLabel')}<span class="muted">${bpt('minHint')}</span></span>
          <input class="note-in" type="number" min="8" max="64" data-ltr data-backup-min ?disabled=${!isApi() || !this.canEdit || this.backupMinBusy} .value=${String(this.backupMin())} @change=${(e: Event) => void this.saveBackupMin(e.target as HTMLInputElement)} /></div>
        <div class="row" data-backup-local-scope-row><span class="lbl">${obr('localScope')}<span class="muted">${obr('localScopeHint')}</span></span>
          <sw-toggle controlled data-backup-local-scope ?checked=${scopeFromSetting(this.settings?.['backup.local_restore_scope']) === 'project+access'} ?disabled=${!isApi() || !this.canEdit || this.localSafetyBusy}
            label=${obr('localScope')} labelHidden @change=${(e: CustomEvent<{ checked: boolean }>) => void this.toggleLocalScope(e.detail.checked)}></sw-toggle></div>
        <div class="row" data-backup-local-safety-row><span class="lbl">${obr('localSafety')}<span class="muted">${obr('localSafetyHint')}</span></span>
          <sw-toggle controlled data-backup-local-safety ?checked=${localSafetyOn(this.settings?.['backup.safety_before_local_restore'])} ?disabled=${!isApi() || !this.canEdit || this.localSafetyBusy}
            label=${obr('localSafety')} labelHidden @change=${(e: CustomEvent<{ checked: boolean }>) => void this.toggleLocalSafety(e.detail.checked)}></sw-toggle></div>
        <div class="row"><span class="lbl">${tr('העלאת גיבוי')}<span class="muted">${tr('קובץ zip שהורד מכאן (גם מהתקנה קודמת); אחרי ההעלאה לוחצים "שחזר"')}</span></span>
          <span><input type="file" accept=".zip,application/zip" hidden @change=${(e: Event) => { const inp = e.target as HTMLInputElement; void this.onBackupFile(inp.files?.[0]); inp.value = ''; }} /><sw-button size="sm" icon="upload" ?disabled=${this.backupBusy || !isApi()} @click=${() => (this.renderRoot.querySelector('input[type=file]') as HTMLInputElement | null)?.click()}>${tr('בחר קובץ…')}</sw-button></span></div>
        ${this.renderMeterBackup()}
        ${this.backupMsg ? html`<div class="msg ok" role="status" data-backup-msg><sw-icon name="check" size=${13}></sw-icon>${this.backupMsg}</div>` : nothing}
        ${this.errorOf('backup') && !this.restoreTarget ? html`<div class="msg err" role="alert" data-backup-error><sw-icon name="warning" size=${13}></sw-icon>${this.errorOf('backup')}</div>` : nothing}
        ${!isApi()
          ? html`<div class="muted">${tr('נתוני הדגמה: הגיבויים עובדים מול השרת.')}</div>`
          : this.backups === null
            ? html`<sw-state-panel compact state="loading"></sw-state-panel>`
            : list.length
              ? html`<div class="blist" data-backups>${list.map((b) => this.renderBackupRow(b))}</div>`
              : this.loadFailed.backup // LOWS-FRONTEND-2550 (review SCR-47): the backup read's own failure - `loadFailed` itself (an object) was always true
                ? html`<sw-state-panel compact state="error" heading=${tr('רשימת הגיבויים לא נטענה')} hint=${this.loadFailed.backup} actionLabel=${tr('נסו שוב')} @action=${() => void this.loadBackups()}></sw-state-panel>`
                : html`<sw-state-panel icon="history" compact state="empty" heading=${tr('עדיין אין גיבויים')} hint=${tr('הראשון ייווצר אוטומטית לפני העדכון הבא, או עכשיו בלחיצה.')}></sw-state-panel>`}
      </sw-card>
      ${isApi() && can('backup.manage') ? html`<sw-offbox-backup data-offbox-section></sw-offbox-backup>` : nothing}
      ${isApi() && can('system.configure') ? html`<sw-legacy-import data-legacy-section @backups-changed=${() => void this.loadBackups()}></sw-legacy-import>` : nothing}
      <sw-card heading=${tr('אוטומטי ו־Rollback')}>
        <div class="row"><span class="lbl">${tr('לפני כל עדכון גרסה')}<span class="muted">${tr('עותק של הנתונים נכתב לפני שהגרסה החדשה נוגעת במסד; נשמרים {v} האחרונים', { v: this.backupPolicy['auto-pre-upgrade'] ?? 5 })}</span></span><sw-badge kind="live" label=${tr('פעיל')}></sw-badge></div>
        <div class="row"><span class="lbl">${tr('יומי')}<span class="muted">${tr('עותק אחד ביום, נשמרים {v} האחרונים', { v: this.backupPolicy['auto-daily'] ?? 7 })}</span></span><sw-badge kind="live" label=${tr('פעיל')}></sw-badge></div>
        <div class="row"><span class="lbl">Rollback<span class="muted">${tr('חוזרים לגרסה קודמת דרך Home Assistant ואז משחזרים את הגיבוי "לפני עדכון" (החלפה)')}</span></span><span class="ltr">${this.version || '…'}</span></div>
        <div class="row"><span class="lbl">${tr('גיבוי Home Assistant')}<span class="muted">${tr('ה־Add-on מוגדר backup: hot, ולכן /data (כולל הגיבויים האלה) נכלל גם בגיבוי המלא של HA')}</span></span></div>
      </sw-card>
    </div>
    ${this.restoreTarget ? this.renderRestoreDialog(this.restoreTarget) : nothing}
    ${this.removeTarget ? this.renderRemoveDialog(this.removeTarget) : nothing}`;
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

  /** DOCS-ONBOARDING-2530: the installation's getting-started switch, saved at once (system.configure; the server checks it too). */
  private async setOnboarding(on: boolean) {
    const tab = this.tab;
    this.busy = true;
    this.setError(tab, '');
    try {
      const r = await patchSettings({ 'onboarding.enabled': on ? 'true' : 'false' });
      this.settings = r.settings;
      setOnboardingEnabled(parseEnabled(r.settings['onboarding.enabled']));
      this.flash(on ? tr('רשימת תחילת העבודה הופעלה') : tr('רשימת תחילת העבודה כובתה'), 3000);
    } catch (err) {
      this.setError(tab, describeError(err));
    } finally {
      this.busy = false;
    }
  }

  /** DOCS-ONBOARDING-2530 (T071): הגדרות › תמיכה - the getting-started checklist (the installation's switch and this user's own
   * choice), the versions to quote, the redacted log export and how to report a problem. It replaces the placeholder "support bundle"
   * card (its button said "later" and its two switches did nothing): the redacted log export IS that bundle (T033). */
  private renderSupport() {
    const api = isApi();
    const on = api ? parseEnabled(this.settings?.['onboarding.enabled']) : true;
    const hidden = onboardingDismissed();
    const sync = this.ha?.sync;
    const bridge = this.ha?.integration?.active_version ?? this.ha?.bridge.integration_version ?? null;
    const unknown = tr('לא ידוע');
    const ui = typeof __ARX_BUILD__ === 'string' && __ARX_BUILD__ ? __ARX_BUILD__ : unknown;
    const err = this.errorOf('support');
    return html`<div class="sections" data-support>
      ${err ? html`<div class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${err}</div>` : nothing}
      <sw-card heading=${tr('תחילת עבודה')} subheading=${tr('רשימה מסודרת של מה מגדירים קודם, עם קישור לכל מסך')} data-support-onboarding>
        <div class="row"><span class="lbl">${tr('רשימת תחילת העבודה')}<span class="muted">${tr('נפתחת מעצמה למי שמגדיר את המערכת ומוצגת בשורה מתחת ללשוניות. בהתקנה חדשה היא מופעלת מעצמה; בהתקנה קיימת היא כבויה עד שמפעילים אותה כאן.')}</span></span>
          <sw-toggle controlled data-set-onboarding label=${on ? tr('מופעלת') : tr('כבויה')} ?checked=${on} ?disabled=${!api || !this.canEdit || this.busy} @change=${(e: Event) => void this.setOnboarding(toggled(e))}></sw-toggle></div>
        <div class="row"><span class="lbl">${tr('אצלך')}<span class="muted">${hidden ? tr('הסתרת את הרשימה: היא לא נפתחת מעצמה ואין לה שורה. אפשר להציג אותה שוב.') : tr('הרשימה מוצגת אצלך כל עוד היא מופעלת בהתקנה.')}</span></span>
          <span class="end">${hidden ? html`<sw-button size="sm" variant="ghost" icon="info" data-support-onboarding-restore @click=${() => void restoreOnboarding().then(() => this.requestUpdate())}>${tr('הצג שוב')}</sw-button>` : nothing}<sw-button size="sm" data-support-onboarding-open @click=${() => (window.location.hash = ONBOARDING_HREF)}>${tr('לרשימה')}</sw-button></span></div>
      </sw-card>
      <sw-card heading=${tr('גרסאות')} subheading=${tr('את הגרסאות האלה מצרפים לכל פנייה לתמיכה')} data-support-versions>
        <div class="row"><span class="lbl">${tr('Arx (השרת)')}<span class="muted">${tr('גם בהגדרות ‹ עדכונים ובכותרת של בריאות ועבודות')}</span></span><span class="ltr" data-version="server">${api ? this.version || unknown : DEMO_VERSIONS.server}</span></div>
        <div class="row"><span class="lbl">${tr('ממשק (הדפדפן)')}<span class="muted">${tr('הגרסה שהדפדפן טען; אחרי עדכון היא שונה מהשרת עד שמרעננים את הדף')}</span></span><span class="ltr" data-version="ui">${api ? ui : DEMO_VERSIONS.server}</span></div>
        <div class="row"><span class="lbl">${tr('גשר Arx')}<span class="muted">${tr('הרכיב שמחבר את Arx למערכת הבית')}</span></span><span class="ltr" data-version="bridge">${api ? bridge ?? unknown : DEMO_VERSIONS.bridge}</span></div>
        <div class="row"><span class="lbl">${tr('מערכת הבית')}<span class="muted">${tr('כפי שדווחה בחיבור האחרון')}</span></span><span class="ltr" data-version="home">${api ? sync?.ha_version ?? unknown : DEMO_VERSIONS.home}</span></div>
      </sw-card>
      ${!api || this.canEdit
        ? html`<health-log-export></health-log-export>`
        : html`<sw-card heading=${tr('יומן מצונזר לתמיכה')}><div class="muted">${tr('רק מי שמגדיר את המערכת יכול להוריד את היומן.')}</div></sw-card>`}
      <sw-card heading=${tr('דיווח על תקלה')} subheading=${tr('מה לשלוח, כדי שאפשר יהיה לבדוק בלי לחזור אליכם עם שאלות')} data-support-report>
        <ol class="steps">
          <li>${tr('כתבו מה קרה, באיזה מסך ובאיזו שעה, ומה ציפיתם שיקרה.')}</li>
          <li>${tr('צלמו את המסך, יחד עם הודעת השגיאה אם הופיעה.')}</li>
          <li>${tr('הורידו יומן מצונזר של השעה האחרונה (הכרטיס למעלה), או של חלון הזמן שבו זה קרה.')}</li>
          <li>${tr('צרפו את הגרסאות מהכרטיס "גרסאות".')}</li>
          <li>${tr('שלחו הכול למי שהתקין את המערכת או לתמיכה של SmplWise.')}</li>
        </ol>
        <div class="muted">${tr('היומן לא כולל וידאו, תמונות, תוכניות, סיסמאות, מפתחות או כתובות: הם מוסתרים לפני ההורדה, וכל הורדה נרשמת באודיט.')}</div>
      </sw-card>
    </div>`;
  }

  /** The open tab's body. CR-DIAG-TABS-2440: a tab with cards of its own waits for their chunk (see TAB_CHUNKS). */
  private renderTab() {
    const chunk = TAB_CHUNKS[this.tab] ? this.tabChunks.get(this.tab) : 'ready';
    if (chunk === 'failed')
      return html`<div class="sections"><sw-state-panel compact state="error" heading=${tr('הלשונית לא נטענה')} hint=${tr('בדקו את החיבור ונסו שוב')} actionLabel=${tr('נסו שוב')} data-tab-chunk-failed @action=${() => this.retryTabChunk(this.tab)}></sw-state-panel></div>`;
    if (chunk !== 'ready') return html`<div class="sections" data-tab-chunk-loading><sw-state-panel compact state="loading"></sw-state-panel></div>`;
    return this.tab === 'general' ? this.renderGeneral() : this.tab === 'tabs' ? html`<system-tabs-config></system-tabs-config>` : this.tab === 'media' ? this.renderMedia() : this.tab === 'map' ? this.renderMap() : this.tab === 'buildings' ? html`<system-mapping></system-mapping>` : this.tab === 'ha' ? this.renderHa() : this.tab === 'access-control' ? this.renderAccessControl() : this.tab === VOICE_TAB ? this.renderAccessVoice() : this.tab === 'devices' ? this.renderDevices() : this.tab === 'remote' ? this.renderRemote() : this.tab === 'mobile' ? html`<system-presence></system-presence>` : this.tab === 'health' ? this.renderHealth() : this.tab === 'backup' ? this.renderBackup() : this.renderSupport();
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

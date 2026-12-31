import { NO_TRAP, removeLayer, syncLayer, takesEscape } from '../components/modal-stack';
import { mountAnnouncer } from '../components/announcer';
import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { keyed } from 'lit/directives/keyed.js';
import '../components/sw-icon';
import '../components/sw-building-filter';
import { pickChosen, readChosen, type BuildingFilterMeta } from '../components/building-filter-logic';
import '../components/sw-button';
import '../components/sw-badge';
import '../components/sw-tabs';
import '../components/sw-checkbox'; // SHARED-CHECKBOX-2480: the shared selection check box, registered app-wide (as sw-toggle is) for the screens that move onto it
import '../components/sw-avatar';
import './sw-user-menu';
import './sw-nav-order';
import '../components/nvr-restart-banner';
import '../components/support-window-mark'; // SUPPORT-WINDOW-2670: the corner mark while a support window is open
// WXH-LEFTOVERS-2405: the bridge-key notice line on every Settings screen while no owner contact is set - ENTRY-DIET-2610: with the
// settings navigation column, an on-demand chunk (shell/settings-chrome-lazy.ts)
import {
  bridgeKeyNoticeFailed,
  bridgeKeyNoticeFailedLine,
  loadBridgeKeyBanner,
  loadSettingsChrome,
  retryOnRoute,
  settingsNavFailed,
  settingsNavFailedPanel,
  settingsNavSlot,
} from './settings-chrome-lazy';
import { UPDATE_HREF, onUpdateState, refreshUpdateMarker, updateAvailable, restartRequired } from './update-marker';
import { openAlertsText } from './sw-user-menu';
import { loadNavOrder, navOrder, onNavOrder, resetNavOrder, saveNavOrder } from './nav-order';
import { findScreenEdit, onScreenEdits, screenEdits } from './screen-edit';
import './add-camera'; // CAMWALL-REDESIGN-2630 (owner decision 1): "הוסף מצלמה" in the user menu, on every screen
import { findScreenView, onScreenViews, screenViews } from './screen-view';
import { loadNavSize, navCssVars, navDims, navSize, navSizeIsBuiltIn, onNavSize, setInstallationNavSize, type NavDims } from './nav-size';
import { onPairChip, pairChip } from './tab-pair';
import type { TabItem } from '../components/sw-tabs';
import { HYBRID_MAX_ITEMS, ddPanelOf, ddPlaceOf, ddRingOf, ddSizeOf, ddStyleOf, loadTabsMode, onTabsMode, setInstallationTabsMode, tabModeOf, type DdPanel, type DdRing, type DdSize, type DdStyle } from './tabs-mode';
import { listAlerts } from '../api/rules';
import { notifyStore } from '../components/notify-store';
import { badgeLabel } from '../components/notify-logic-entry';
import { ShellNotify } from './notify-wiring'; // CR-SHELL-EXTRACT-2440 (07:F24): the notification wiring (badge numbers, center state, push deep links)
import { NavOverlay } from './overlay-history'; // CR-SHELL-EXTRACT-B-2450: the overlays' history entry and the Back button (review M4)
import { PermissionsNotice } from './permissions-notice'; // CR-SHELL-EXTRACT-B-2450: "your permissions were updated" (T055)
import { inAndroidShell } from '../arx/android-app';
import { DESKTOP_ONLY, STRUCTURE_DESKTOP_ONLY, phoneRestricted, routeGuardKind, mobileOptions, onMobileOptions, setInstallationMobileOptions, type MobileKind } from './phone';
import { splitBar } from './phone-bar';
import '../screens/devices-building';
import { loadPendingScreens, loadScreen, pendingScreens, setScreenWarmup, waitingScreenTags, warmCommonScreens, warmHomeDrillDown } from './lazy-screens'; // PERF-HOME-DEVICES-2342: the route screens are lazy chunks (the home screen stays in the entry chunk)
// CR-017 S4's editors (<automation-builder>, <script-editor>, <scene-editor>) come with the list that mounts them (devices-automations imports them: PERF-HOME-DEVICES-2342)
import { refreshInsightsVisibility } from '../insights/access'; // CR-INSIGHT215
import { warmOverlays } from './lazy-overlays'; // PERF-2490: <device-activity> (CR-032) and <maint-close-prompt> (MAINT215B) load with their first event
import { refreshMaintenance } from '../maintenance/access'; // CR-MAINT215 slice 2: the section's switch for the navigation
import { refreshCalendars, wireCalendars } from '../calendars/access'; // CALENDARS-UI-2310: the module's switch and placement for the navigation
import { startRfqQuestions } from '../tickets/rfq-questions-store'; // RFQQUESTIONS: the nav badge of vendor questions
import { nt } from '../tickets/nav-text'; // CR-SHELL-LAZY-2436: the badge's aria words, not the whole RFQ dictionary
import '../xsection/sw-fire-bar'; // 2.29.0: the alarm bar (off unless the option fire_ui is on)
import '../components/sw-incoming-call'; // WISKEY-INBOUND-CALLS-2382: the incoming door-station call banner (off unless its setting is on)
import { setXsOptions, xsOptions } from '../xsection/xs-options'; // CR-SHELL-LAZY-2436: the options only, not the cross-section model
import { classifyDevice, classifyOptionsFor, readDeviceEnv, wallModeFor, watchDeviceClass } from '../wall/device-class';
import { incidentState, jumpNow, onIncidentState, pendingJump, startIncidents } from '../incidents/store';
import { startShift } from '../shift/store';
import { shiftAccess, shiftNeedsTeam, startShiftArea } from '../shift/area-store';
import { tr } from '../i18n/msg/shell';
import { setReadinessChip } from '../api/readiness-entry';
import '../components/sw-demo-banner';
import '../components/sw-card'; // PERF-2490: the shared primitives the push settings used to bring stay in the entry chunk -
import '../components/sw-field'; // screens and harness pages render them by tag without importing them
import '../components/sw-toggle';
// PERF-2490: the schedule dialogs and the week view are imported by the lazy schedules screens that render them (devices-schedules,
// schedule-drawer, schedule-editor) - no longer by the shell
import '../components/notify-center'; // CR-018: the notification center, opened from the user menu's bell
// CR-SHELL-LAZY-2436: <media-remote> is not rendered by the shell; the home widgets and the area media card import it themselves
import { bareAddress, decodeSegment, navigate, onRouteChange, type RouteState, parseRoute } from '../router';
import { KIND_ICON, KIND_LABEL, routeFor, search as apiSearch, type SearchResult } from '../api/search';
import { healthSummary, type HealthSummary } from '../api/health';
import { bannerOf, bannerSig, isHidden } from './health-banner-logic';
import { bannerHidden, bannerHiddenLoaded, hideBanner, loadBannerHidden, resetBannerFor } from './health-banner';
import { setupState } from '../api/setup-entry';
import { dismissHint, loadDismissal, onDismissal, resetDismissalFor } from '../api/setup-hint';
import { dismissOnboarding, loadOnboardingDismissal, ONBOARDING_HREF, onboardingActive, onboardingLoaded, onOnboardingDismissed, onOnboardingEnabled, parseEnabled, resetOnboardingFor, setOnboardingEnabled } from '../api/onboarding';
import { hintVisible, SETUP_HINT_TEXT, summarizeSetup, type SetupDismissal, type SetupSummary } from './setup-hint';
import { AREA_TABS, NAV_A, type AreaEntry, shiftWaiting, areaOf, activeAreaTab, visibleTabs, visibleAreas, demoRedirect, legacyRedirect, isTicketsEntryAddress, liveOverviewTarget, applySnapshotHidden, applySchedulesHidden, applyAutomationsHidden, applyMultimediaHidden, applyTicketsHidden, applyNoticesHidden, applyAnnounceHidden, applySynopticHidden, areaDot, incidentsOpen, isHomeEditRoute, isHomeRoute, isMultimediaEditRoute, applyAlarmPresent, HIDDEN_HREFS, START_ROUTES, MAP_HREFS, WISKEY_TABS, applyWiskeyUi, applyWiskeyHidden, applyExternalPlacement, applyDoorWindowsTab, WISKEY_HIDDEN, wiskeyRoute, onWiskeyEmbedNav, applyCapabilities, SECTION_TABS, pageTargets, rememberSection, sectionOf, securityTarget, visibleSections, settingsEntry, landingTarget, applyTabsConfig, onTabsConfig, areaBadge, areaRowSection, infraEntryHref, isSectionConfigured, tabStyleOf, tabGroupOf, type LegacyAccess, tabAllowed, kavarnitSegments, type NavTabId, ticketsPageOf, ticketsPageTabs, ticketsSectionOf, ticketsSectionRowShown, homeTarget, onePageOnly } from './nav';
import { addressOpen, pageLimits, pagesLimited } from './page-gate'; // PAGE-ACCESS-2770: the pages an administrator left open to this person
import { applyCustomers } from '../customer-card/switch'; // CUSTOMER-CARD-2780
import { applyTenants, onTenants } from '../tenants/shell'; // TENANTS-CORE-2690: the Tenant Relations switch and site kind
import { blockKind, routeMissing, sensorEventsOnly, type BlockKind } from './nav-capabilities';
import { ddPlaceDeclined } from './dd-place-fit';
import { PillReserve } from './pill-reserve'; // ALARM-FOLLOWUPS-2641: the incident pill's room on the first row
import { HeaderFit } from './header-fit'; // CR-SHELL-TIMERS-2439: the header-fit measurement (was fitDd here)
import { PollController } from '../components/poll-controller';
import { ALL_CAPABILITIES, UNSUPPORTED_NVR_WITHOUT_GO2RTC } from '../api/capabilities';
import { ENTER_GAP_MS, alarmPresence, onAlarmPresence, refreshAlarmPresence, resetAlarmPresence } from '../api/alarm-presence';
import { t } from '../i18n/he';
import { refreshInfraVisibility } from '../electricity/visibility';
import { refreshElevatorsVisibility } from '../elevators/access'; // CR-INFRA-ELEVATORS: the elevators tab under תשתיות
import { refreshTemperatureVisibility } from '../temperature/access'; // CR-INFRA-TEMPERATURE 2.9.1: the temperatures tab under תשתיות
import { refreshWaterVisibility } from '../water/access'; // CR-WATER78: the water tab (module on + water.view)
import { refreshGeneratorVisibility } from '../generator/access'; // CR-031: the generator tab under תשתיות
import { onTicketNames, setTicketNames } from '../tickets/naming'; // CR-038 D33: the tickets module's configurable name
import { isTicketId } from '../tickets/ticket-id'; // ENTRY-DIET-2610: not tickets/model (its dictionaries stay out of the entry chunk)
import { offeredReadinessTabs, readinessTabOf } from './readiness-route'; // SITE-HANDOVER-TABS-2640
import { can, canNav, isApi, loadSession, onRemote, onSession, watchPermissions, type Session } from '../api/session';
import { nvrLessHint } from '../api/camera-visibility'; // EVIDENCE-CAMERAS-2412: the no-NVR panel with cameras without a recorder
import { SENSOR_LABEL } from '../api/presence'; // CR-027: the names of the sensors a required-sensors gate names
import { productSettings, searchAllowed } from '../api/prefs';
import { applyTimelineColors } from '../api/timeline-colors';
import { setGlassScheme } from '../screens/devices-style';
import { applyPlaybackDisplay } from '../api/playback-display';
import { currentSkin, onDesign, setInstallationDesign } from '../design/apply';
import { applyInstallationColors, brandLogo, installerHasLogo, installerSlot, onBrandLogo } from '../design/brand-logo'; // LOGOS-295: the corner's logos follow the installation's choices
import '../components/sw-brand';
import { loadLook, setInstallationLook } from '../design/look';
import { BUBBLE_SCREENS_ENABLED } from '../design/skins'; // BUBBLECLEAN-297
import { loadBackgroundPref, setInstallationBackground } from '../design/background';
import { setCustomPalettes } from '../design/palette';
import { getDevicesTree } from '../api/devices-entry';
import type { DeviceTree } from '../api/devices';
import { put } from '../api/client';
import { DEMO_DEVICES_TREE } from '../screens/devices-building';
import '../components/sw-sheet';
import '../components/sw-cast-pill'; // CR-028: the global "משדר N" pill in the floating action row
import '../components/sw-pill';
import '../components/sw-state-panel';
import '../components/sw-page';

/** The system summary and the alert counts are read again this often while the page is visible. */
const SYS_POLL_MS = 60_000;

/**
 * Application shell (design SW A, the only design since 0.1.148 - the earlier "SW B" with a top bar was removed): a compact
 * side rail (phones: a bottom bar) of the areas, and the section's pages as a quiet pill-tab row above the content.
 * UI round 1: no top bar at all - a small search button and the system-status dot float in the content's
 * corner (RTL: the top left; Ctrl/Cmd+K opens the same search popover), the breadcrumb is gone, the security sections are
 * a segmented control at the head of the page, and the rail / bottom bar are ~20% smaller.
 * CR-013 (design SW A): the user avatar is the navigation's last item - the side rail's foot and the phone bottom
 * bar's last slot - and opens the user menu (sw-user-menu: התראות, סדר הלשוניות, מערכת, sign-out); the bell is gone
 * (a red dot on the avatar); the phone has no top bar (the security sections become a sticky row above the tab row);
 * the tabs follow the user's own order (nav-order.ts, stored on the server).
 */
@customElement('sw-app')
export class SwApp extends LitElement {
  @state() private route: RouteState | null = null;
  @state() private session: Session = { mode: 'loading', me: null, error: null, capabilities: ALL_CAPABILITIES };
  @state() private sys: HealthSummary | null = null;
  /** HEALTH-WARN-2620: bumped when this user's "הסתר" of the top health banner is read or changed (the store is shell/health-banner.ts). */
  @state() private bannerRev = 0;
  /** The system status poll has been started for this session (the summary pill and the alert counts). */
  private sysStarted = false;
  /** CR-SHELL-TIMERS-2439 (07:F14): the 60 s re-read of the system summary and the alert counts - paused while the page is hidden, never
   * two at once, read once on return (it used to keep requesting in a hidden tab). */
  private shellPoll = new PollController(this);
  /** T071 / TKWIZHINT: "complete the setup" for a system administrator while REQUIRED wizard steps remain; the dismissal is the user's own (/me/prefs setup.hint). */
  @state() private setupSum: SetupSummary | null = null;
  @state() private setupDis: SetupDismissal | null = null;
  private get setupHint(): { done: number; total: number } | null {
    const s = this.setupSum;
    return s && hintVisible(s, this.setupDis) && addressOpen('#/system/wizard') ? { done: s.done, total: s.total } : null;
  }
  private stopSetupDismissal: (() => void) | null = null;
  /** DOCS-ONBOARDING-2530 (T071): the first-run getting-started checklist - the installation's switch (`onboarding.enabled`) and this
   * user's own "hide" (/me/prefs `onboarding.dismissed`), both kept in api/onboarding.ts. */
  @state() private onbOn = false;
  @state() private onbHidden = false;
  private stopOnboarding: (() => void)[] = [];
  private get onboardingRow(): boolean {
    return this.session.mode === 'api' && onboardingLoaded() && onboardingActive(this.onbOn, this.onbHidden, can('system.configure')) && addressOpen(ONBOARDING_HREF);
  }
  @state() private searchQ = '';
  @state() private searchResults: SearchResult[] = [];
  /** MULTI-BUILDING-NEXT-2500: the search's building ('' = the whole site) and the filter the last search answered (null = none). */
  @state() private searchBuilding = '';
  @state() private searchMeta: BuildingFilterMeta | null = null;
  @state() private searchOpen = false;
  @state() private searchIndex = -1;
  @state() private searchBusy = false;
  /** UI round 1 (design A, no top bar): the search popover that opens from the corner button or Ctrl/Cmd+K. */
  @state() private searchPanel = false;
  /** POLISH4-WP1 D1: the read-only status note of a user without הגדרות › בריאות (opened from the corner's status dot). */
  @state() private sysPop = false;
  private sysPopOutsideOn = false;
  private searchTimer = 0;
  private searchSeq = 0;
  private stopRouter?: () => void;
  private stopSession?: () => void;
  /** T055: the /me/ws access channel - a permissions change re-fetches /me, re-mounts the screen and says so.
   * CR-SHELL-EXTRACT-B-2450: the channel, the screen's epoch and the notice's text and timer live in shell/permissions-notice.ts;
   * the shell passes the session calls and keeps the notice's markup (renderPermToast). */
  private perm = new PermissionsNotice(this, {
    watch: (onChanged) => watchPermissions(onChanged),
    reload: () => loadSession(),
    afterReload: () => resetAlarmPresence(), // the alarm pages follow the new permissions (the session listener asks again)
    text: () => tr('ההרשאות שלך עודכנו'),
    announce: () => void window.dispatchEvent(new CustomEvent('sw-permissions-changed')),
    setTimer: (fn, ms) => window.setTimeout(fn, ms),
    clearTimer: (id) => window.clearTimeout(id),
  });
  private stopWiskeyNav?: () => void;
  private stopAlarmPresence?: () => void;
  /** CR-013: the user menu (from the avatar, the navigation's last item), the tab-order dialog, the open alerts
   * (the avatar's red dot; null = this user may not read alerts) and this user's tab order. */
  @state() private menuOpen = false;
  @state() private orderOpen = false;
  /** SHIFT-NAV-2820: the sheet of the areas behind "עוד" (the phone's bottom menu). */
  @state() private moreOpen = false;
  /** CR-018: the notification center (opened from the user menu's bell), the row a deep link focuses, and the numbers of `/notifications/summary`
   * (the unread chip and the open-critical dot; null while it is not available: the rule-alert count stands in).
   * CR-SHELL-EXTRACT-2440 (07:F24): that state and the store wiring live in shell/notify-wiring.ts; the shell passes the store and the rules API. */
  private notify = new ShellNotify(this, {
    subscribe: (fn) => notifyStore.subscribe((s) => fn(s.summary)),
    start: () => notifyStore.start(),
    stop: () => notifyStore.stop(),
    refreshSummary: () => notifyStore.refreshSummary(),
    unackedAlerts: async () => (await listAlerts(true)).unacked,
    mayReadAlerts: () => canNav('events.read'),
  });
  @state() private navOrder: NavTabId[] = navOrder();
  private menuTrigger: HTMLElement | null = null;
  /** The phone layout (< 768 px): the user menu is a sheet, the tab row the underline variant. */
  private phoneMq = window.matchMedia('(max-width: 767px)');
  @state() private phone = this.phoneMq.matches;
  private onPhoneMq = () => (this.phone = this.phoneMq.matches);
  private stopNavOrder?: () => void;
  /** UI round 1b: the navigation's size (shell/nav-size.ts: the user's own over the installation's), as pixel sizes. */
  @state() private nav: NavDims = navDims(navSize());
  private stopNavSize?: () => void;
  /** CR-021 S2: an update exists (known only to a holder of system.update; shell/update-marker.ts). */
  @state() private updateMark = updateAvailable();
  /** CR-021 S3: the platform needs a restart (system.update holders only; the user-menu dot). */
  @state() private restartMark = restartRequired();
  private stopUpdateMark?: () => void;
  private stopScreenEdits?: () => void;
  private stopScreenViews?: () => void;
  private railObs: ResizeObserver | null = null;
  private observedRail: HTMLElement | null = null;
  private stopTabsConfig?: () => void;
  private stopTabsMode?: () => void;
  private stopPair?: () => void;
  private stopMobileOptions?: () => void;
  private stopTenants?: () => void;
  private stopBrandLogo?: () => void;
  private navOrderUser: string | null = null;
  /** Bubble foundation: the skin in force (the bubble skin's phone shell is a dock row: pill stack + home button). */
  @state() private skin = currentSkin();
  private stopDesign?: () => void;
  /** WALL-FOLLOWUPS-2390: a fold / unfold changes the device class while the page lives; render again so the wall display and the application swap at once */
  private stopDeviceClass?: () => void;
  private stopTicketNames?: () => void;
  private stopIncidents?: () => void;
  @state() private pickerOpen = false;
  @state() private pickerTree: DeviceTree | null = null;
  @state() private pickerCollapsed = new Set<string>();

  static styles = css`
    :host {
      display: grid;
      grid-template-columns: var(--sw-rail-w-wide) minmax(0, 1fr);
      grid-template-rows: var(--sw-topbar-h) minmax(0, 1fr);
      grid-template-areas:
        'rail topbar'
        'rail main';
      block-size: 100dvh;
      background: var(--sw-bg);
      /* WALL-PERF-2640: what lies behind the screens - a wall tile's corner caps repaint it; a skin that paints another canvas says so */
      --sw-tile-backdrop: var(--sw-bg);
    }
    :host([data-kiosk]) {
      display: block;
    }
    nav.rail {
      grid-area: rail;
      display: flex;
      flex-direction: column;
      background: var(--sw-surface);
      border-inline-end: 1px solid var(--sw-border);
      /* RTL always: inline-start is the visual right, inline-end the visual left */
      padding-block: 10px 8px;
      padding-inline-start: max(10px, env(safe-area-inset-right, 0px));
      padding-inline-end: max(10px, env(safe-area-inset-left, 0px));
      gap: 2px;
      overflow: auto;
      scrollbar-width: none;
    }
    /* RFQQUESTIONS: a count on an area icon (vendor questions waiting in the tickets area) */
    a.item,
    nav.bottom a {
      position: relative;
    }
    .nb {
      position: absolute;
      inset-block-start: 2px;
      inset-inline-end: 4px;
      display: inline-grid;
      place-items: center;
      min-inline-size: 16px;
      block-size: 16px;
      padding-inline: 4px;
      border-radius: 999px;
      background: var(--sw-danger);
      color: var(--sw-on-video); /* white on the danger fill */
      font-size: var(--sw-fs-2xs);
      font-weight: 700;
      line-height: 1;
      pointer-events: none;
    }
    a.item {
      display: flex;
      align-items: center;
      gap: 9px;
      min-block-size: 32px;
      padding: 0 10px;
      border-radius: var(--sw-r-sm);
      color: var(--sw-text-2);
      text-decoration: none;
      font-weight: var(--sw-fw-medium);
      font-size: var(--sw-fs-sm);
      transition: background var(--sw-t-fast) var(--sw-ease), color var(--sw-t-fast) var(--sw-ease);
    }
    a.item sw-icon {
      color: var(--sw-text-3);
    }
    a.item:hover {
      background: var(--sw-surface-3);
      color: var(--sw-text);
    }
    a.item.active {
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
      font-weight: var(--sw-fw-semibold);
    }
    a.item.active sw-icon {
      color: var(--sw-accent);
    }
    .rail .grow {
      flex: 1;
    }
    .search {
      inline-size: 280px;
      display: flex;
      align-items: center;
      gap: 8px;
      block-size: 30px;
      padding: 0 10px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-2);
      color: var(--sw-text-3);
      transition: border-color var(--sw-t-fast) var(--sw-ease), box-shadow var(--sw-t-fast) var(--sw-ease);
    }
    .search:focus-within {
      border-color: var(--sw-accent);
      box-shadow: 0 0 0 3px var(--sw-accent-soft);
      background: var(--sw-surface);
    }
    .search input {
      flex: 1;
      border: 0;
      background: transparent;
      font: inherit;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text);
      outline: none;
      min-inline-size: 0;
    }
    main {
      grid-area: main;
      min-block-size: 0;
      min-inline-size: 0;
      overflow: auto;
      display: flex;
      flex-direction: column;
      padding-block-start: var(--sw-banner-h, 0px);
      /* XBROWSER-FIX-2620: the PWA's install cards (pwa/arx-pwa-hints.ts) lie over the bottom of the screen while they show; the page
         keeps clear of the room they take (0 when they do not show) */
      padding-block-end: var(--sw-pwa-hint-room);
    }
    .subnav {
      padding: 12px 24px 0;
      display: flex;
    }
    .subnav:empty {
      display: none;
    }
    main > .screen {
      flex: 1;
      min-block-size: 0;
      display: flex;
      flex-direction: column;
    }
    main > .screen > * {
      flex: 1;
      min-block-size: 0;
    }
    /* SET-polish: the settings pages carry their own navigation column (screens/system-nav.ts) at the start side on a wide
       screen; up to 1100 px (the reference tablet width included, and the phone) it is the search row above the page */
    main > .screen[data-settings] {
      flex-direction: row;
      align-items: stretch;
    }
    main > .screen[data-settings] > system-nav {
      flex: none;
      /* CR-READY96: the sticky column never grows past the room the screen has (the tab row / banner above it used to push the shell's <main> into a page scroll by their own height) */
      max-block-size: 100%;
    }
    /* ENTRY-DIET-2610: the column's failed state (its chunk did not load) keeps the column's place, never the page's */
    main > .screen[data-settings] > .settings-nav-failed {
      flex: none;
      inline-size: var(--sw-settings-nav-w);
      box-sizing: border-box;
    }
    @media (max-width: 1100px) {
      main > .screen[data-settings] > .settings-nav-failed {
        inline-size: auto;
      }
    }
    /* REVIEW-2610-LOWS (review 2.61 L1): the column's place while its chunk is in flight - empty, the size the system-nav column will take (the same design/tokens.ts tokens it reads: 236 px
       wide; up to 1100 px its search row: 12 px above a 44 px field, 10 px on a phone), so the page never jumps when it lands */
    main > .screen[data-settings] > .settings-nav-slot {
      flex: none;
      inline-size: var(--sw-settings-nav-w);
    }
    @media (max-width: 1100px) {
      main > .screen[data-settings] > .settings-nav-slot {
        inline-size: auto;
        block-size: calc(var(--sw-settings-nav-row-pad) + var(--sw-settings-nav-field-h));
      }
      main > .screen[data-settings] > .settings-nav-slot[data-compact] {
        block-size: calc(var(--sw-settings-nav-row-pad-compact) + var(--sw-settings-nav-field-h));
      }
    }
    main > .screen[data-settings] > :not(system-nav):not(.settings-nav-failed):not(.settings-nav-slot) {
      min-inline-size: 0;
    }
    /* branch review 2620 M1: the bridge-key notice line's own failed line sits where the line would, with its side margins */
    main > .bridge-key-failed {
      margin: var(--sw-s-3) var(--sw-page-pad) 0;
    }
    @media (max-width: 1100px) {
      main > .screen[data-settings] {
        flex-direction: column;
      }
    }
    nav.bottom {
      display: none;
    }
    .gate {
      flex: 1;
      display: grid;
      place-items: center;
      padding: 24px;
    }
    @media (max-width: 1023px) {
      :host {
        grid-template-columns: var(--sw-rail-w) minmax(0, 1fr);
      }
      a.item span {
        display: none;
      }
      a.item {
        justify-content: center;
        padding: 0;
      }
      .subnav {
        padding: 10px 16px 0;
        overflow-x: auto;
        scrollbar-width: none;
      }
    }
    @media (max-width: 767px) {
      :host {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: var(--sw-topbar-h) minmax(0, 1fr) var(--sw-bottomnav-h);
        grid-template-areas:
          'topbar'
          'main'
          'bottom';
      }
      /* KIOSK polish: a pull at the top of a screen stays inside the app - the browser's own pull-to-refresh would reload the
         whole shell (and, installed, the whole app); the screens refresh themselves from the live channel */
      main {
        overscroll-behavior-y: contain;
        /* A11Y-R4-LEFTOVERS-2380 (WCAG 2.4.11): the settings save row (.foot.sticky: 44 px key + 2 x 10 px padding + the border = 66 px, 8 px above the
           bottom edge) is pinned over the page's lower edge; a field that takes focus or is scrolled to is kept clear of it, never left under it.
           The row sits in the flow (sticky), so at the end of a page it is in its own place and covers nothing: no bottom padding is needed. */
        scroll-padding-block-end: calc(var(--sw-s-2) + 66px);
        /* XBROWSER-FIX-2620: the cards' room above the bottom edge, less the bottom bar that already holds part of it (a negative
           result is clamped to 0) */
        padding-block-end: calc(var(--sw-pwa-hint-room) - var(--sw-bottomnav-h) - env(safe-area-inset-bottom));
      }
      nav.rail {
        display: none;
      }
      .subnav {
        padding: 8px 12px 0;
      }
      /* R5-SYSTEM-297 (phone shell): the bar is a surface that sits OVER the page (the upward shadow and the light line); an item
         gives on pointer-down (transform only, 120 ms); the current one reads in the accent ink at 600 */
      nav.bottom {
        grid-area: bottom;
        display: grid;
        grid-template-columns: repeat(5, 1fr);
        background: var(--sw-surface);
        border-block-start: 1px solid var(--sw-border);
        box-shadow: 0 -6px 18px rgba(16, 24, 40, 0.06), inset 0 1px 0 var(--sw-highlight);
        /* a landscape phone's notch/rounded corners sit on the inline edges too, not only the home indicator below */
        padding-inline: env(safe-area-inset-right, 0px) env(safe-area-inset-left, 0px);
        padding-block-end: env(safe-area-inset-bottom);
      }
      nav.bottom a,
      nav.bottom button {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 3px;
        font-size: var(--sw-fs-2xs);
        color: var(--sw-text-2);
        text-decoration: none;
        min-block-size: var(--sw-bottomnav-h);
        font-weight: var(--sw-fw-medium);
        background: none;
        border: none;
        padding: 0;
        font-family: inherit;
        cursor: pointer;
        transition: transform var(--sw-t-press) var(--sw-ease), color var(--sw-t-hover) var(--sw-ease-color);
        -webkit-tap-highlight-color: transparent;
        touch-action: manipulation;
        user-select: none;
        -webkit-user-select: none;
      }
      nav.bottom a:active,
      nav.bottom button:active {
        transform: scale(var(--sw-press-scale));
      }
      nav.bottom a.active,
      nav.bottom button.active {
        color: var(--sw-accent-text);
        font-weight: var(--sw-fw-semibold);
      }
      @media (prefers-reduced-motion: reduce) {
        nav.bottom a,
        nav.bottom button {
          transition-duration: 0ms;
        }
      }
      .search {
        display: none;
      }
    }

    /* ---- design SW A: four-area icon rail on the right, 72px top bar with crumbs, wide search, user chip ---- */
    :host([data-design='a']) {
      /* UI round 1: no top bar - the content owns the whole column; search and status float in its corner (.float) */
      grid-template-rows: minmax(0, 1fr);
      grid-template-areas: 'rail main';
      /* UI round 1b (shell/nav-size.ts): the rail is as wide as its widest label needs (never clipped); sw-app measures it
         into --sw-rail-w for what is placed beside it (the user menu, the alert banner) */
      grid-template-columns: auto minmax(0, 1fr);
    }
    :host([data-design='a']) nav.rail {
      padding-block: 12px 10px;
      padding-inline-start: max(7px, env(safe-area-inset-right, 0px));
      padding-inline-end: max(7px, env(safe-area-inset-left, 0px));
      gap: 4px;
      align-items: stretch;
    }
    :host([data-design='a']) nav.rail .brand-tile {
      align-self: center;
    }
    .brand-tile[data-demo] {
      background: repeating-linear-gradient(135deg, var(--sw-warning) 0 6px, var(--sw-warning-text) 6px 12px);
    }
    /* LOGOS-295: the SmplWise mark (a bundle file) replaces the blue "S" tile; the artwork is its own colour, no tile behind it.
       FIX2180-295: Domus and Crystal paint this tile in the accent gradient (skins/domus.ts, skins/crystal.ts), so the rail mark is
       drawn in the white tone there (.scheme='dark' on its <sw-brand>); every other skin and the dark scheme keep the default. */
    .brand-tile {
      display: grid;
      place-items: center;
      inline-size: 36px;
      block-size: 36px;
      text-decoration: none;
      margin-block-end: 8px;
    }
    /* LOGOS-295 + LOGOFIT-295: the logos share the floating corner's row (the page's own top row) - order inline-start -> end: the company
       logo, the search / status pill, a hairline, the SmplWise logo (RTL: the far left, to the left of the search; owner 2026-10-24).
       Desktop and tablet only: the phone has no strip. 2.16.0 drew them as a 48 px row of their own above every screen, which pushed the
       whole screen down (owner bug report on 2.16.0); now they add no height: the row is part of the absolute corner and the pages keep
       their end side clear of it through --sw-float-reserve (the measured logo width, --sw-corner-brand-w, on top of the pill's 76 px).
       Not sticky either (the 2.16.0 gate): the logos are decorative (no hit target - clicks reach the page under them) and fade out as
       soon as the content scrolls, so a page's sticky header (.dh, the tab rows) never has a logo over it; the pill stays where it was. */
    .float {
      pointer-events: none;
    }
    .float .pillrow,
    .float .evpill,
    .float .searchpanel {
      pointer-events: auto;
    }
    .float .cornerrow {
      position: relative; /* ALARM-FOLLOWUPS-2641: the incident pill hangs at this row's far edge, not at the open search panel's */
      display: flex;
      align-items: center;
      gap: 14px;
    }
    /* LOGOSIDE-295: with the setting brand.logo_side = start the developer / installer logos leave the corner row and sit at the START of
       the page's top row (RTL: the right, beside the rail), exactly where the page title begins; the pages keep their first row's start
       side clear of them through --sw-lead-reserve (the measured width, --sw-lead-brand). The same fade-on-scroll and no-hit-target rules. */
    .leadbrand {
      position: absolute;
      inset-block-start: calc(var(--sw-banner-h, 0px) + var(--sw-safe-top, 0px) + 8px);
      inset-inline-start: calc(var(--sw-rail-w, 0px) + 22px);
      z-index: var(--sw-z-topbar);
      display: flex;
      align-items: center;
      gap: 14px;
      min-block-size: 34px;
      max-inline-size: 46%;
      pointer-events: none;
    }
    .leadbrand,
    .leadbrand sw-brand {
      min-inline-size: 0;
      transition: opacity var(--sw-t-fast) var(--sw-ease), visibility 0s linear var(--sw-t-fast);
    }
    /* FIX2200: the row itself fades too, not only its logos - an empty 34 px box stayed over the page's sticky tab row once the content
       scrolled (the 2.20.0 layout guard: "div.leadbrand covers" a settings tab) */
    :host([data-scrolled]) .leadbrand,
    :host([data-scrolled]) .leadbrand sw-brand {
      opacity: 0;
      visibility: hidden;
    }
    :host(:not([data-scrolled])) .leadbrand,
    :host(:not([data-scrolled])) .leadbrand sw-brand {
      transition-delay: 0s;
    }
    .float .cornerrow sw-brand[kind='product'] {
      color: var(--sw-text-3); /* "Smpl" of the wordmark, as the mockup's strip (.strip .sw) */
    }
    .float .cornerrow sw-brand {
      transition: opacity var(--sw-t-fast) var(--sw-ease), visibility 0s linear var(--sw-t-fast);
    }
    .float .cornerrow .bsep {
      inline-size: 1px;
      block-size: 22px;
      background: var(--sw-border-strong);
      transition: opacity var(--sw-t-fast) var(--sw-ease), visibility 0s linear var(--sw-t-fast);
    }
    :host([data-scrolled]) .float .cornerrow sw-brand,
    :host([data-scrolled]) .float .cornerrow .bsep {
      opacity: 0;
      visibility: hidden;
    }
    :host(:not([data-scrolled])) .float .cornerrow sw-brand,
    :host(:not([data-scrolled])) .float .cornerrow .bsep {
      transition-delay: 0s;
    }
    @media (prefers-reduced-motion: reduce) {
      .float .cornerrow sw-brand,
      .leadbrand sw-brand,
      .float .cornerrow .bsep {
        transition: none;
      }
    }
    /* the tablet widths: the logos give the page title its room */
    @media (max-width: 1099px) {
      .float .cornerrow sw-brand[kind='company'],
      .float .cornerrow sw-brand[kind='installer'],
      .leadbrand sw-brand[kind='company'],
      .leadbrand sw-brand[kind='installer'] {
        max-inline-size: 130px;
      }
      .float .cornerrow sw-brand[kind='product'] {
        max-inline-size: 104px;
      }
    }
    .homebrand {
      display: flex;
      align-items: center;
      gap: 10px;
      flex: none;
      box-sizing: border-box;
      min-block-size: 36px;
      padding-block: 6px 0;
      padding-inline: 12px 96px; /* the float pill keeps its corner */
      min-inline-size: 0;
    }
    .homebrand .sp {
      flex: 1;
    }
    @media print {
      .float .cornerrow sw-brand,
      .float .cornerrow .bsep,
      .leadbrand,
      .homebrand {
        display: none;
      }
    }
    a.item.a {
      flex-direction: column;
      justify-content: center;
      gap: 3px;
      box-sizing: border-box;
      min-inline-size: var(--nav-item-w, 56px);
      min-block-size: var(--nav-item-h, 52px);
      padding: 6px 4px;
      line-height: 1.3;
      border-radius: var(--sw-r-md);
      font-size: var(--nav-label, 10.5px);
      white-space: nowrap;
      position: relative;
    }
    a.item.a span {
      display: inline;
    }
    /* POLISH-CLASSIC-DOMUS-297 second pass (P4): a long area label ("מולטימדיה", 76 px) overflowed the 68 px active pill on every
       screen. The rail keeps its width; the pill never grows past it, gives the label 2 px more each side and ends a longer one in an
       ellipsis (the link's aria-label / title carries the whole name) */
    a.item.a {
      max-inline-size: 100%;
      padding-inline: 2px;
    }
    a.item.a span {
      max-inline-size: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      letter-spacing: -0.01em;
    }
    /* labels off (a free size with no label): the icon alone; the link keeps its aria-label */
    :host([data-nolabels]) a.item.a span,
    :host([data-nolabels]) button.me .lbl,
    :host([data-nolabels]) nav.bottom .lbl {
      display: none;
    }
    /* WORSTCASE-2310: the active marker is the 3 px bar 5-8 px past the pill's inline end. It used to be an absolute box at
       inset-inline-end: -8px, which made the link's own content 8 px wider than its box (76 vs 68 px: the worst-case guard read it
       as a label overflow, whatever the label). The same bar is now drawn as the shadow of a zero-width line at the pill's edge: a
       shadow paints where the box did but is not layout overflow. Spread 1.5 px = a 3 px wide, fully rounded bar; offset 6.5 px puts it
       5-8 px past the edge, as before; inset-block grows by the spread so the bar keeps its length. */
    a.item.a.active::after {
      content: '';
      position: absolute;
      inset-inline-end: 0;
      inset-block: 17.5px;
      inline-size: 0;
      border-radius: 0;
      box-shadow: -6.5px 0 0 1.5px var(--sw-accent);
    }
    a.item.a.active:dir(ltr)::after {
      box-shadow: 6.5px 0 0 1.5px var(--sw-accent);
    }
    .secure {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      font-size: var(--sw-fs-2xs);
      color: var(--sw-text-3);
      padding: 8px 0 4px;
      text-align: center;
      line-height: 1.25;
    }
    .results {
      position: absolute;
      inset-inline-start: 0;
      inset-block-start: calc(100% + 6px);
      inline-size: min(560px, 90vw);
      max-block-size: 60vh;
      overflow: auto;
      /* a result list is a menu: opaque, never see-through (owner 2026-10-13) */
      background: var(--sw-menu-surface);
      border: 1px solid var(--sw-menu-border);
      border-radius: var(--sw-r-md);
      box-shadow: var(--sw-shadow-3);
      padding: 6px;
      z-index: var(--sw-z-drawer);
    }
    .results .row {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 10px;
      border-radius: var(--sw-r-sm);
      cursor: pointer;
      color: var(--sw-text);
    }
    .results .row.on,
    .results .row:hover {
      background: var(--sw-accent-soft);
    }
    .results .row sw-icon {
      color: var(--sw-text-3);
      flex: none;
    }
    .results .txt {
      display: flex;
      flex-direction: column;
      min-inline-size: 0;
      flex: 1;
    }
    .results .t {
      font-weight: var(--sw-fw-semibold);
      font-size: var(--sw-fs-sm);
    }
    .results .s {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .results .kind {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      flex: none;
    }
    .results .empty {
      padding: 10px 12px;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-3);
    }
    .search.a {
      block-size: 44px;
      border-radius: var(--sw-r-md);
      padding: 0 14px;
      border: 0;
      background: transparent;
    }
    .search.a:focus-within {
      box-shadow: none;
      background: transparent;
    }
    .search.a input {
      font-size: var(--sw-fs-md);
    }

    /* ---- UI round 1: no top bar. Search and the system status float in the content's corner (RTL: the top left) ---- */
    :host([data-design='a']) {
      position: relative;
    }
    .float {
      position: absolute;
      inset-block-start: calc(var(--sw-banner-h, 0px) + var(--sw-safe-top, 0px) + 8px);
      inset-inline-end: 22px;
      z-index: var(--sw-z-topbar);
      display: flex;
      flex-direction: column;
      align-items: flex-end;
    }
    /* CR-LIVEEVENT100: the "אירוע פעיל" pill beside the corner while an incident the viewer may read is open (one tap to the page) */
    .float .evpill {
      position: absolute;
      inset-block-start: 0;
      inset-inline-end: calc(100% + var(--sw-s-2));
      display: inline-flex;
      align-items: center;
      gap: 6px;
      block-size: 34px;
      padding: 0 12px 0 8px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-danger);
      color: var(--sw-text-inverse);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      text-decoration: none;
      white-space: nowrap;
      box-shadow: var(--sw-shadow-1);
    }
    .float .evpill i {
      inline-size: 8px;
      block-size: 8px;
      border-radius: 50%;
      background: var(--sw-text-inverse);
      animation: sw-evpulse 1.6s ease-in-out infinite;
    }
    @keyframes sw-evpulse { 50% { opacity: .35; } }
    /* ALARM-PROCEDURE-2660 RM3: while a jump of this station waits, the pill is a button "אירוע חדש · מעבר". The corner's own keys
       (.float button: 28 / 44 px wide, grey wash on hover and press) must not shape it: it keeps the pill's width and red. On the phone
       there is no room beside the corner (the page's switch starts there), so it keeps the dot like the other pill; its name is the label. */
    .float button.evpill { inline-size: auto; border: 0; font-family: inherit; cursor: pointer; }
    .float button.evpill:hover,
    .float button.evpill:active { background: var(--sw-danger); color: var(--sw-text-inverse); filter: brightness(0.92); }
    .float button.evpill:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    @media (max-width: 767px) {
      .float .evpill span { display: none; }
      .float .evpill { padding: 0 10px; }
    }
    /* ALARM-FOLLOWUPS-2641: "אירוע חדש · מעבר" is the longer of the two; below 1200 px it would take the tabs' room, so it keeps its dot
       there (its name is the label and the tooltip). The room either pill takes is kept free on the row: pill-reserve.ts */
    @media (max-width: 1199px) {
      .float button.evpill span { display: none; }
      .float button.evpill { padding-inline: calc(var(--sw-s-1) * 2.5); }
    }
    @media (prefers-reduced-motion: reduce) { .float .evpill i { animation: none; } }
    /* CR-LIVEEVENT100: the red dot on the security area icon (rail and bottom bar) */
    .ndot {
      position: absolute;
      inset-block-start: 6px;
      inset-inline-end: 12px;
      inline-size: 9px;
      block-size: 9px;
      border-radius: 50%;
      background: var(--sw-danger);
      border: 2px solid var(--sw-surface);
      pointer-events: none;
    }
    .ndot.wait { background: var(--sw-warning); }
    nav.bottom .ndot { inset-inline-end: calc(50% - 1.5rem); } /* on the corner of the icon, also when few areas share the bar */
    .moreareas { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--sw-s-2); }
    .moreareas a { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--sw-s-2); min-block-size: 5.5rem; padding: var(--sw-s-2); border-radius: var(--sw-r-lg); background: var(--sw-surface-2); color: var(--sw-text); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-medium); text-align: center; text-decoration: none; }
    .moreareas a.active { background: var(--sw-accent-soft); color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); }
    .moreareas a:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    .float .pillrow {
      display: inline-flex;
      align-items: center;
      block-size: 34px;
      padding-inline: 4px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface);
      border: 1px solid var(--sw-border);
      box-shadow: var(--sw-shadow-1);
    }
    .float button {
      all: unset;
      box-sizing: border-box;
      position: relative;
      display: grid;
      place-items: center;
      inline-size: 28px;
      block-size: 28px;
      border-radius: 50%;
      color: var(--sw-text-2);
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
    }
    /* a 44 px hit area without a bigger drawing (POLISH4-WP1 D1: -8 px all round, 28 + 16 = 44; it was -6 px = 40 px) */
    .float button::after {
      content: '';
      position: absolute;
      inset: -8px;
    }
    /* POLISH4-WP1 D1: the wash follows a hovering fine pointer only (on touch a tapped key stayed tinted); an open key keeps it,
       and a key gives on pointer-down (the press wash) */
    @media (hover: hover) and (pointer: fine) {
      .float button:hover {
        background: var(--sw-surface-3);
        color: var(--sw-text);
      }
    }
    .float button[aria-expanded='true'] {
      background: var(--sw-surface-3);
      color: var(--sw-text);
    }
    .float button:active {
      background: var(--sw-surface-3);
    }
    /* PAGE-ACCESS-2770: the person in the corner (one open page, no menu) */
    .float button.loneme {
      margin-inline-start: calc(var(--sw-s-1) / 2);
    }
    :host([data-bare]) main {
      padding-block-end: env(safe-area-inset-bottom, 0px);
    }
    @media (max-width: 767px) {
      :host([data-bare][data-design='a'][data-top='page']:not([data-evpill])) {
        --sw-float-reserve: calc(var(--sw-s-8) * 3.5); /* the corner holds the person too */
      }
    }
    .closedpage {
      display: grid;
      place-items: center;
      padding: var(--sw-page-pad, var(--sw-s-6));
    }
    .float button:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 1px;
    }
    /* POLISH4-WP1 D1: the status of a user who may not open הגדרות › בריאות is no longer a bare dot - the same dot is a key that
       opens a small read-only note with the state in words and the components behind it (no link that would end on a refusal) */
    .float .syspop {
      margin-block-start: 6px;
      inline-size: min(300px, calc(100vw - 24px));
      box-sizing: border-box;
      padding: 12px 14px;
      background: var(--sw-menu-surface);
      border: 1px solid var(--sw-menu-border);
      border-radius: var(--sw-r-lg);
      box-shadow: var(--sw-shadow-3);
      color: var(--sw-text);
      font-size: var(--sw-fs-sm);
      line-height: 1.45;
    }
    /* A11Y-R4-LEFTOVERS-2380: a keyboard open puts the focus on the note itself */
    .float .syspop:focus {
      outline: none;
    }
    .float .syspop:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 2px;
    }
    .float .syspop b {
      display: block;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading);
    }
    .float .syspop ul {
      margin: 6px 0 0;
      padding: 0;
      list-style: none;
      color: var(--sw-text-2);
    }
    .float .syspop li + li {
      margin-block-start: 2px;
    }
    .float .sysdot i {
      inline-size: 9px;
      block-size: 9px;
      border-radius: 50%;
      background: var(--sw-live);
    }
    .float .sysdot.warn i {
      background: var(--sw-stale);
    }
    .float .sysdot.error i {
      background: var(--sw-danger);
    }
    .float .sysdot.unknown i {
      background: var(--sw-border-strong);
    }
    .float .demodot {
      display: grid;
      place-items: center;
      inline-size: 20px;
      block-size: 28px;
    }
    .float .demodot i {
      inline-size: 9px;
      block-size: 9px;
      border-radius: 50%;
      background: var(--sw-border-strong);
    }
    /* UXFIX-A11Y-295 (UX audit 2026-10-20): the two keys were 28 x 28 and sat edge to edge, so their -8 px rings overlapped and the
       first key kept 28 px of width. On a touch screen each key is 44 px wide (the pill grows sideways; the icons and the 34 px pill
       height stay) and its ring adds 8 px above and below: 44 x 44 each, no overlap. */
    @media (max-width: 767px), (pointer: coarse) {
      .float button {
        inline-size: 44px;
        border-radius: var(--sw-r-pill);
      }
      .float button::after {
        inset: -8px 0;
      }
    }
    @media (max-width: 767px) {
      .float {
        inset-inline-end: 10px;
      }
    }
    .searchpanel {
      margin-block-start: 6px;
      inline-size: min(440px, calc(100vw - 24px));
      /* the search panel (field + results) hangs over the page like a menu: opaque, never see-through (owner 2026-10-13) */
      background: var(--sw-menu-surface);
      border: 1px solid var(--sw-menu-border);
      border-radius: var(--sw-r-lg);
      box-shadow: var(--sw-shadow-3);
      overflow: hidden;
    }
    .searchpanel .search.a {
      display: flex;
      inline-size: auto;
    }
    .searchpanel .results {
      position: static;
      inline-size: auto;
      max-block-size: min(60vh, 420px);
      border: 0;
      border-radius: 0;
      box-shadow: none;
      border-block-start: 1px solid var(--sw-menu-border);
    }
    /* the first thing in the content (a page header) keeps clear of the floating corner; wide screens with a tab row
       or a section switch above it have their own row and need no reserve */
    :host {
      --sw-float-reserve: 0px;
    }
    :host([data-design='a'][data-top='page']) {
      --sw-float-reserve: 76px;
    }
    /* LOGOFIT-295: with the logos in the corner's row, every reserve of that row grows by their measured width (--sw-corner-brand-w,
       written by syncBrandStrip; 160 px until the first measure) */
    :host([data-design='a'][data-top='page'][data-brandstrip]) {
      --sw-float-reserve: calc(76px + var(--sw-corner-brand-w, 160px));
    }
    /* the first rows of the content (setup hint, restart banner) keep clear of the corner's logos too */
    :host([data-brandstrip]) {
      --sw-corner-extra: var(--sw-corner-brand-w, 160px);
    }
    /* ALARM-FOLLOWUPS-2641: while an incident pill hangs beside the corner, each reserve of that row reaches to the pill's far edge instead
       (--sw-pill-end, measured with the logos in it: pill-reserve.ts) - here and beside the rows' own paddings below. The page's content
       starts at least --sw-s-2 in from the edge, the notice lines' own padding is 86 px */
    :host([data-design='a'][data-evpill][data-top='page']) {
      --sw-float-reserve: calc(var(--sw-pill-end) - var(--sw-s-2));
    }
    :host([data-evpill]) {
      --sw-pill-end: calc(var(--sw-s-10) * 3); /* the measured value is the host's own style and wins */
      --sw-corner-extra: calc(var(--sw-pill-end) - var(--sw-s-10) * 2);
    }
    :host([data-evpill]) .homebrand {
      padding-inline-end: var(--sw-pill-end);
    }
    /* LOGOSIDE-295 (side = start): the page's first row keeps the logos' measured width free at its start. With a tab row above the page the
       row itself keeps it; in the dropdown placements 2-4 (>= 1100 px) the chips hang on the page's first row, so the header keeps it
       (placement 4 adds it to the chips' own reserve, below). */
    :host([data-design='a'][data-brandside='start'][data-brandstrip][data-top='page']) {
      --sw-lead-reserve: var(--sw-lead-brand, 0px);
      /* LOGOFIX-295: a COLUMN at the page's start (the settings navigation) cannot move sideways, so it keeps the logos' height free instead */
      --sw-lead-reserve-h: var(--sw-lead-brand-h, 0px);
    }
    @media (min-width: 768px) {
      :host([data-design='a'][data-brandside='start'][data-brandstrip][data-top='tabs']:not([data-dd-head])) .subnav,
      :host([data-design='a'][data-brandside='start'][data-brandstrip][data-top='tabs'][data-dd-place='1']) .subnav {
        padding-inline-start: calc(30px + var(--sw-lead-brand, 0px));
      }
      :host([data-design='a'][data-brandside='start'][data-brandstrip][data-top='secrow']:not([data-dd-head])) .tabpair,
      :host([data-design='a'][data-brandside='start'][data-brandstrip][data-top='secrow'][data-dd-place='1']) .tabpair {
        padding-inline-start: calc(12px + var(--sw-lead-brand, 0px));
      }
    }
    @media (min-width: 1100px) {
      :host([data-design='a'][data-brandside='start'][data-brandstrip][data-dd-head][data-dd-place='2']),
      :host([data-design='a'][data-brandside='start'][data-brandstrip][data-dd-head][data-dd-place='3']) {
        --sw-lead-reserve: var(--sw-lead-brand, 0px);
        --sw-lead-reserve-h: var(--sw-lead-brand-h, 0px);
      }
    }
    @media (min-width: 768px) {
      :host([data-design='a'][data-brandstrip]) .tabpair,
      :host([data-design='a'][data-top='tabs'][data-brandstrip]) .subnav {
        padding-inline-end: calc(84px + var(--sw-corner-brand-w, 160px));
      }
      :host([data-design='a'][data-evpill]) .tabpair,
      :host([data-design='a'][data-top='tabs'][data-evpill]) .subnav {
        padding-inline-end: var(--sw-pill-end);
      }
    }
    @media (min-width: 1100px) {
      :host([data-design='a'][data-brandstrip][data-dd-head][data-dd-place='3']) .subnav[data-tabstyle='dropdown'],
      :host([data-design='a'][data-brandstrip][data-dd-head][data-dd-place='3']) .tabpair:not(.single),
      :host([data-design='a'][data-brandstrip][data-dd-head][data-dd-place='4']) .subnav[data-tabstyle='dropdown'],
      :host([data-design='a'][data-brandstrip][data-dd-head][data-dd-place='4']) .tabpair:not(.single) {
        padding-inline-end: calc(84px + var(--sw-corner-brand-w, 160px));
      }
      :host([data-design='a'][data-brandstrip][data-dd-head][data-dd-place='3']),
      :host([data-design='a'][data-brandstrip][data-dd-head][data-dd-place='4']) {
        --sw-float-reserve: calc(76px + var(--sw-corner-brand-w, 160px));
      }
      :host([data-design='a'][data-evpill][data-dd-head][data-dd-place='3']) .subnav[data-tabstyle='dropdown'],
      :host([data-design='a'][data-evpill][data-dd-head][data-dd-place='3']) .tabpair:not(.single),
      :host([data-design='a'][data-evpill][data-dd-head][data-dd-place='4']) .subnav[data-tabstyle='dropdown'],
      :host([data-design='a'][data-evpill][data-dd-head][data-dd-place='4']) .tabpair:not(.single) {
        padding-inline-end: var(--sw-pill-end);
      }
      :host([data-design='a'][data-evpill][data-dd-head][data-dd-place='3']),
      :host([data-design='a'][data-evpill][data-dd-head][data-dd-place='4']) {
        --sw-float-reserve: calc(var(--sw-pill-end) - var(--sw-s-2));
      }
    }
    .perm-toast {
      position: fixed;
      inset-block-end: calc(24px + env(safe-area-inset-bottom, 0px));
      /* CR-SHELL-EXTRACT-B-2450 (RTL/LTR): centred by the auto margins between two zero insets - the same place in Hebrew as the old
         inset-inline-start 50% + translateX(50%), which pushed the notice off the right edge in a left-to-right interface */
      inset-inline: 0;
      margin-inline: auto;
      inline-size: fit-content;
      z-index: var(--sw-z-topbar);
      padding: 10px 18px;
      border-radius: var(--sw-r-md);
      background: var(--sw-toast-bg);
      color: var(--sw-toast-text);
      font-size: var(--sw-fs-sm);
      box-shadow: var(--sw-shadow-3);
      max-inline-size: calc(100vw - 32px);
      /* POLISH-CLASSIC-DOMUS-297: the notice rises 8 px into place (it enters from the edge it lives on). STARTING-STYLE-AUDIT-2520 (the
         FLAKY-FIX-2520 rule of sw-dialog): no opacity fade - the notice is text, and a fade put it below contrast for its length; it is
         at full contrast from the first frame and only moves */
      opacity: 1;
      translate: 0 0;
      transition: translate var(--sw-t-toast) var(--sw-ease);
    }
    @starting-style {
      .perm-toast {
        translate: 0 8px;
      }
    }
    .sysbanner {
      position: fixed;
      inset-inline: 0;
      inset-block-start: var(--sw-topbar-h);
      /* one level under the topbar: at the topbar's own level the banner (later in the DOM) painted over the
         search results that drop out of the topbar, and their first rows could not be clicked (0.1.79 sweep) */
      z-index: calc(var(--sw-z-topbar) - 1);
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 20px;
      /* WALL-FOLLOWUPS-2660: the page scrolls under the banner and the soft status colours are translucent in most looks, so they are
         painted over the opaque surface every look has for what floats over a page (not over the page colour: the red ink reads 4.4:1 there
         in domus). The bottom line is the same colour once more over the fill, as before. */
      background: linear-gradient(var(--banner-tint), var(--banner-tint)) var(--sw-surface-solid);
      --banner-tint: var(--sw-danger-soft);
      color: var(--sw-danger-text);
      border-block-end: 1px solid var(--banner-tint);
      font-size: var(--sw-fs-sm);
    }
    /* no top bar (design A): the alert sits over the content column only, not over the rail's brand mark */
    @media (min-width: 768px) {
      :host([data-design='a']) .sysbanner {
        inset-inline-start: var(--sw-rail-w);
      }
    }
    .setuphint {
      flex: none;
      display: flex;
      align-items: center;
      gap: 10px;
      margin: 12px 24px 0;
      padding: 8px 12px;
      border-radius: var(--sw-r-md);
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
      font-size: var(--sw-fs-sm);
    }
    .setuphint a {
      margin-inline-start: auto;
      color: inherit;
      font-weight: var(--sw-fw-semibold);
      white-space: nowrap;
    }
    .setuphint .x {
      all: unset;
      cursor: pointer;
      display: grid;
      place-items: center;
      inline-size: 24px;
      block-size: 24px;
      border-radius: var(--sw-r-xs);
    }
    .setuphint .x:focus-visible {
      outline: 2px solid var(--sw-accent);
    }
    @media (max-width: 767px) {
      .setuphint {
        margin: 8px 12px 0;
      }
    }
    /* from 768 px up the floating search / status corner sits over the far end of this first row (a phone held sideways; and at
       desktop widths the hint's dismiss button, release stage 0.1.148): the row leaves room for it at every height */
    @media (min-width: 768px) {
      .setuphint {
        padding-inline-end: calc(86px + var(--sw-corner-extra, 0px)); /* LOGOFIT-295: the logos share the corner's row, so the pill sits further in */
      }
    }
    .sysbanner a {
      color: inherit;
      font-weight: var(--sw-fw-semibold);
      margin-inline-start: auto;
    }
    /* HEALTH-WARN-2620: non-blocking warnings join the banner only by the administrator's setting - orange, the shared warning tokens */
    .sysbanner.warning {
      --banner-tint: var(--sw-warning-soft);
      color: var(--sw-warning-text);
    }
    /* "הסתר": a quiet text key at the far end (after the link when there is one) */
    .sysbanner .hide {
      all: unset;
      cursor: pointer;
      flex: none;
      padding: var(--sw-s-1) var(--sw-s-2);
      border-radius: var(--sw-r-xs);
      font-weight: var(--sw-fw-semibold);
      text-decoration: underline;
      text-underline-offset: var(--sw-focus-offset);
    }
    .sysbanner a + .hide {
      margin-inline-start: var(--sw-s-1);
    }
    .sysbanner span + .hide {
      margin-inline-start: auto;
    }
    .sysbanner .hide:focus-visible {
      outline: var(--sw-focus-w) solid currentColor;
      outline-offset: var(--sw-focus-offset);
    }
    :host([data-design='a']) .subnav {
      padding: 14px 30px 0;
      /* the security sections (a page-level segmented control) sit before the page's own tab row */
      align-items: center;
      gap: 16px;
    }
    /* SERVICEIA1-295: the service-management sections and the section's pages - side by side like the security sections and their
       pages, wrapping to a second line when they do not fit (the phone always stacks them, below) */
    :host([data-design='a']) .subnav[data-tickets-row] {
      flex-wrap: wrap;
      row-gap: 8px;
    }
    :host([data-design='a']) nav.bottom {
      /* 0.1.103: WisKey made this 5 areas (was 4); CR-007 made it 6 (חשמל); CR-010 folded לייב and חקירה into אבטחה (5).
         visibleAreas() renders unsliced here, so the grid follows the item count. */
      grid-auto-flow: column;
      grid-auto-columns: 1fr;
      grid-template-columns: none;
    }
    :host([data-design='a']) nav.bottom a {
      font-size: var(--sw-fs-2xs);
      padding-inline: 2px;
    }
    /* CR-010 / UI round 1: the security area's sections as a segmented control at the head of the page (the row above the
       page's own tab row; on the phone a sticky row) - not in a top bar */
    nav.sections {
      display: inline-flex;
      flex: none;
      gap: 2px;
      padding: 3px;
      background: var(--sw-surface-3);
      border-radius: var(--sw-r-md);
    }
    nav.sections a {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-block-size: 34px;
      box-sizing: border-box;
      padding: 0 14px;
      border-radius: var(--sw-r-sm);
      color: var(--sw-text-2);
      text-decoration: none;
      font-size: var(--sw-fs-base);
      font-weight: var(--sw-fw-medium);
      white-space: nowrap;
    }
    nav.sections a:hover {
      color: var(--sw-text);
    }
    nav.sections a.on {
      background: var(--sw-seg-key, var(--sw-surface));
      color: var(--sw-seg-key-ink, var(--sw-accent-text));
      font-weight: var(--sw-fw-semibold);
      box-shadow: var(--sw-seg-thumb-shadow, var(--sw-shadow-1));
    }
    nav.sections a:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 1px;
    }
    @media (max-width: 767px) {
      nav.sections sw-icon {
        display: none;
      }
      nav.sections a {
        padding: 0 11px;
        font-size: var(--sw-fs-sm);
      }
    }
    @media (max-width: 1023px) {
      :host([data-design='a']) {
        grid-template-columns: auto minmax(0, 1fr);
      }
      :host([data-design='a']) a.item.a span {
        display: inline;
      }
      :host([data-design='a'][data-nolabels]) a.item.a span {
        display: none;
      }
      :host([data-design='a']) .subnav {
        padding: 10px 16px 0;
      }
    }
    @media (max-width: 767px) {
      /* the tablet rule above (rail + content) is more specific than the base phone rule: repeat the
         single-column phone grid for SW A, otherwise the hidden rail keeps an empty column */
      :host([data-design='a']) {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: var(--sw-topbar-h) minmax(0, 1fr) var(--sw-bottomnav-h);
        grid-template-areas:
          'topbar'
          'main'
          'bottom';
      }
    }

    /* the area picker's rows (Bubble foundation; inside the sheet the pills are translucent layers) */
    .pk-floor {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .pk-head {
      display: flex;
      align-items: center;
      gap: 10px;
      min-block-size: 44px;
      padding-inline: 8px;
      border: 0;
      border-radius: var(--sw-r-pill);
      background: transparent;
      color: var(--sw-text);
      font: inherit;
      font-weight: var(--sw-fw-semibold);
      text-align: start;
      cursor: pointer;
    }
    .pk-head .t {
      flex: 1;
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .pk-head .n {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      font-weight: var(--sw-fw-regular);
    }
    .pk-head:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 2px;
    }
    .pk-areas {
      display: flex;
      flex-direction: column;
      gap: var(--sw-gap);
    }
    .pk-areas sw-pill {
      --pill-base: var(--sw-layer);
    }

    /* ---- CR-013: the user as the navigation's last item; no top bar on the phone ---- */
    :host {
      /* the status-bar inset the page must keep clear of; the Android app's own WebView reserves it natively */
      --sw-safe-top: env(safe-area-inset-top, 0px);
    }
    :host([data-android-shell]) {
      --sw-safe-top: 0px;
    }
    nav.sections a .pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    nav.secrow {
      display: none;
    }
    nav.sectabs {
      display: inline-flex;
      flex: none;
      max-inline-size: 100%;
      min-inline-size: 0;
    }
    /* the phone's copy exists only on the phone (renderSections builds it there), and hides on wider screens like .secrow */
    nav.sectabs.phone {
      display: none;
    }
    button.me {
      all: unset;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 5px;
      cursor: pointer;
      color: var(--sw-text-2);
      -webkit-tap-highlight-color: transparent;
    }
    button.me .av {
      position: relative;
      display: inline-grid;
      border-radius: 50%;
      box-shadow: 0 0 0 2px var(--sw-surface), 0 0 0 3px transparent;
      transition: box-shadow var(--sw-t-fast) var(--sw-ease);
    }
    /* review M9: a neutral grey circle; blue only while the menu is open or on the settings (the avatar's own area) */
    button.me sw-avatar {
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
      transition: background var(--sw-t-fast) var(--sw-ease), color var(--sw-t-fast) var(--sw-ease);
    }
    button.me.open sw-avatar,
    button.me.active sw-avatar {
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
    }
    @media (hover: hover) {
      button.me:hover .av {
        box-shadow: 0 0 0 2px var(--sw-surface), 0 0 0 4px var(--sw-surface-3);
      }
    }
    button.me:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 2px;
      border-radius: var(--sw-r-md);
    }
    button.me .dot {
      position: absolute;
      inset-block-start: -1px;
      inset-inline-end: -1px;
      inline-size: 11px;
      block-size: 11px;
      border-radius: 50%;
      background: var(--sw-danger);
      border: 2px solid var(--sw-surface);
      box-sizing: border-box;
    }
    button.me .lbl {
      max-inline-size: 8em;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    button.me.rail {
      min-inline-size: var(--nav-item-w, 56px);
      min-block-size: var(--nav-item-h, 52px);
      padding: 5px 4px 3px;
      border-radius: var(--sw-r-md);
      gap: 2px;
      line-height: 1.3;
      font-size: var(--nav-label, 10.5px);
      font-weight: var(--sw-fw-medium);
    }
    button.me.rail.open {
      background: var(--sw-surface-3);
      color: var(--sw-text);
    }
    button.me.rail.active {
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
      font-weight: var(--sw-fw-semibold);
    }
    button.me.bottom {
      display: none;
    }
    .menu-pills {
      display: contents;
    }
    .setup-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 5px 10px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      text-decoration: none;
      white-space: nowrap;
    }
    /* 0.1.157: the dropdown works on every width. On a wide screen the pair row (the two levels as chips, the alarm button) is the page
       head's own row (the .subnav padding) and its chips keep their natural width; the corner reserve stays. */
    @media (min-width: 768px) {
      :host([data-design='a']) .tabpair {
        display: flex;
        flex: none;
        align-items: center;
        gap: 12px;
        padding: 14px 30px 0;
        padding-inline-end: 84px;
      }
      /* HDRFIX-295: a pair with no chip in it (one section, one page) is no row: it takes no height above the page title */
      :host([data-design='a']) .tabpair:not(:has(> *)) {
        display: none;
      }
      :host([data-design='a']) .tabpair > sw-tabs,
      :host([data-design='a']) .tabpair > sw-dropdown {
        flex: 0 1 auto;
        min-inline-size: 0;
      }
      :host([data-design='a']) .subnav[data-tabstyle='dropdown'] sw-tabs {
        align-self: flex-start;
      }
      :host([data-design='a']) .tabpair a.alarmpin {
        position: relative;
        flex: none;
        display: inline-grid;
        place-items: center;
        inline-size: 32px;
        block-size: 32px;
        box-sizing: border-box;
        border: 1px solid var(--sw-danger);
        border-radius: var(--sw-r-md);
        color: var(--sw-danger);
        background: var(--sw-surface);
      }
      :host([data-design='a']) .tabpair a.alarmpin::after {
        content: '';
        position: absolute;
        inset: -6px;
      }
    }
    /* Header dropdown placement (owner 2026-10-17; setting ui.dd_place, installation default + personal override, default 4 since
       HEADER-ORDER-2620 - owner 10.12: the chips at the start edge, the page title right after them on the same row, the page's controls
       row flush under it; it was 1). On a wide screen
       (>= 1100 px) the dropdown form of a tab group (the single chip of an area, or the two chips + alarm button of the pair) can share the
       page title's row instead of taking a row above it. The chrome row then collapses to zero height and its chips hang on the page's first
       row. data-dd-place is the EFFECTIVE placement, written by updated(): 1 own row (also below 1100 px and on the phone; for the areas in
       DD_PLACE_DECLINED; and when the measured layout still collides - fitDd; data-dd-fallback says which), 2 the far end of the row, clear of
       the floating corner (--sw-dd-float-end, measured), 3 right after the title (--sw-dd-title-offset, measured by the header fit; the row under
       the title when there is no room after it), 4 the start edge, before the title: the page header keeps --sw-lead-reserve free there (sw-page,
       styles/lead-reserve.ts; a title with no room left on that row takes the own row - header-fit).
       data-dd-head = how many chips hang there. Everything is in logical properties: RTL puts the start on the right, LTR mirrors it. */
    @media (min-width: 1100px) {
      :host([data-design='a'][data-dd-head]:not([data-dd-place='1'])) .subnav[data-tabstyle='dropdown'],
      :host([data-design='a'][data-dd-head]:not([data-dd-place='1'])) .tabpair:not(.single) {
        position: relative;
        z-index: 16; /* above the pages' sticky page header (.dh, z-index 15 in styles/media-page.ts), which otherwise swallows the clicks on a chip hanging over it */
        flex: none;
        align-items: flex-start;
        block-size: 0;
        min-block-size: 0;
        padding-block: 0;
        overflow: visible;
      }
      :host([data-design='a'][data-dd-head]:not([data-dd-place='1'])) .subnav[data-tabstyle='dropdown'] sw-tabs,
      :host([data-design='a'][data-dd-head]:not([data-dd-place='1'])) .tabpair > sw-tabs,
      :host([data-design='a'][data-dd-head]:not([data-dd-place='1'])) .tabpair > sw-dropdown,
      :host([data-design='a'][data-dd-head]:not([data-dd-place='1'])) .tabpair > a.alarmpin {
        flex: 0 0 auto;
        position: relative;
        inset-block-start: 14px;
        align-self: flex-start;
      }
      /* FIX2231C-295: placements 2 and 3 are measured; until the shell's first clear measurement (data-dd-fit, written by fitDd) the chips
         keep their box but are not painted, so they never show at the default place and then jump */
      :host([data-design='a'][data-dd-head][data-dd-place='2']:not([data-dd-fit])) .subnav[data-tabstyle='dropdown'] > *,
      :host([data-design='a'][data-dd-head][data-dd-place='2']:not([data-dd-fit])) .tabpair:not(.single) > *,
      :host([data-design='a'][data-dd-head][data-dd-place='3']:not([data-dd-fit])) .subnav[data-tabstyle='dropdown'] > *,
      :host([data-design='a'][data-dd-head][data-dd-place='3']:not([data-dd-fit])) .tabpair:not(.single) > * {
        visibility: hidden;
      }
      /* 2: far end of the title row, clear of the floating corner (--sw-dd-float-end: the corner's measured far-end extent + a gap); the
         pages keep their end side free through --sw-float-reserve, the chips' measured extent (--sw-dd-end) */
      :host([data-design='a'][data-dd-head][data-dd-place='2']) .subnav[data-tabstyle='dropdown'],
      :host([data-design='a'][data-dd-head][data-dd-place='2']) .tabpair:not(.single) {
        justify-content: flex-end;
        padding-inline: 30px var(--sw-dd-float-end, 104px);
      }
      /* CAMWALL-ONE-ROW-2600: while chips hang on the page's first row, their measured height (header-fit) - a page that puts its actions on
         the row under a short title keeps that row below them (sw-page actions-inline) */
      :host([data-design='a'][data-dd-head]:not([data-dd-place='1'])) {
        --sw-dd-hang-h: var(--sw-dd-chip-h, 0px);
      }
      :host([data-design='a'][data-dd-head='1'][data-dd-place='2']) {
        --sw-float-reserve: var(--sw-dd-end, 296px);
      }
      :host([data-design='a'][data-dd-head='2'][data-dd-place='2']) {
        --sw-float-reserve: var(--sw-dd-end, 520px);
      }
      /* 3: right after the title: --sw-dd-title-offset is measured by the header fit (shell/header-fit.ts: the title's far edge + a gap).
         HEADER-ORDER-2620: when the title's row has no room right after the title, the chips take the row under the title, at its start
         edge (--sw-dd-drop moves them down; the page keeps that row free, sw-page --sw-dd-under-room) - never further along the title row */
      :host([data-design='a'][data-dd-head][data-dd-place='3']) .subnav[data-tabstyle='dropdown'],
      :host([data-design='a'][data-dd-head][data-dd-place='3']) .tabpair:not(.single) {
        justify-content: flex-start;
        padding-inline: var(--sw-dd-title-offset, 360px) 84px;
      }
      :host([data-design='a'][data-dd-head][data-dd-place='3']) .subnav[data-tabstyle='dropdown'] sw-tabs,
      :host([data-design='a'][data-dd-head][data-dd-place='3']) .tabpair > sw-tabs,
      :host([data-design='a'][data-dd-head][data-dd-place='3']) .tabpair > sw-dropdown,
      :host([data-design='a'][data-dd-head][data-dd-place='3']) .tabpair > a.alarmpin {
        margin-block-start: var(--sw-dd-drop, 0);
      }
      /* 4: the start edge: fixed-width chips, the page header leaves --sw-lead-reserve at its start. HEADER-ORDER-2620: the reserve is the
         chips' extent from the row's start (30 px + 190 px a chip + 12 px between them; the alarm button, data-dd-pin, 12 + 32 px more)
         less 2 px: a page whose title block starts 14 px or more in from that edge (every skin's page padding, sw-page flush 16 px) keeps
         at least DD_GAP (12 px) between the last chip and its title (26 px at the usual 28 px). A title that has no room on that row
         beside them (it would wrap) sends the route to the own row (header-fit, data-dd-fallback="collision"). */
      :host([data-design='a'][data-dd-head][data-dd-place='4']) .subnav[data-tabstyle='dropdown'],
      :host([data-design='a'][data-dd-head][data-dd-place='4']) .tabpair:not(.single) {
        justify-content: flex-start;
        padding-inline: calc(30px + var(--sw-lead-brand, 0px)) 84px;
      }
      :host([data-design='a'][data-dd-head][data-dd-place='4']) .subnav[data-tabstyle='dropdown'] sw-tabs,
      :host([data-design='a'][data-dd-head][data-dd-place='4']) .tabpair > sw-tabs,
      :host([data-design='a'][data-dd-head][data-dd-place='4']) .tabpair > sw-dropdown {
        flex: 0 0 190px;
        inline-size: 190px;
        max-inline-size: 190px;
      }
      :host([data-design='a'][data-dd-head='1'][data-dd-place='4']) {
        --sw-dd-lead-base: 218px;
      }
      :host([data-design='a'][data-dd-head='2'][data-dd-place='4']) {
        --sw-dd-lead-base: 420px;
      }
      :host([data-design='a'][data-dd-head][data-dd-pin][data-dd-place='4']) {
        --sw-dd-pin-w: 44px;
      }
      /* HEADER-ORDER-2620: and the title block of a page is at least as tall as the chips at its start (their measured height), so a
         controls row that wraps under the title - flush at the start edge - starts below them, never beside or under them */
      :host([data-design='a'][data-dd-head][data-dd-place='4']) {
        --sw-lead-reserve: calc(var(--sw-dd-lead-base) + var(--sw-dd-pin-w, 0px) + var(--sw-lead-brand, 0px));
        --sw-dd-lead-h: var(--sw-dd-chip-h, 0);
      }
      /* FOLLOWUPS-2610 (review 2600c L3): 3 keeps the chips' room after the title free on a page with its actions on the title's row
         (sw-page actions-inline): the chips' span and a gap each side, measured by header-fit (--sw-dd-span-room, written on this host;
         until the first measurement nothing is reserved - the chips stay hidden until data-dd-fit, and the measurement makes the page fit
         again through DD_ROOM_EVENT) */
      :host([data-design='a'][data-dd-head][data-dd-place='3']) {
        --sw-dd-title-room: var(--sw-dd-span-room, 0);
      }
      /* 3 and 4: the row no longer holds the floating corner's reserve, so the page's first row keeps clear of it */
      :host([data-design='a'][data-dd-head][data-dd-place='3']),
      :host([data-design='a'][data-dd-head][data-dd-place='4']) {
        --sw-float-reserve: 76px;
      }
    }
    @media (max-width: 767px) {
      :host([data-design='a']) {
        grid-template-rows: minmax(0, 1fr) auto;
        grid-template-areas:
          'main'
          'bottom';
      }
      /* Bubble foundation: the phone dock is a ROW of the shell's grid (never an overlay), so the content scrolls above it and nothing
         can sit under it: a floating pill stack (the areas + the user) beside the round home button that opens the area picker */
      :host([data-design='a']) nav.bottom.dock {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 6px 8px calc(12px + env(safe-area-inset-bottom, 0px));
        min-inline-size: 0;
        background: transparent;
        border: 0;
        box-shadow: none;
        grid-template-columns: none;
      }
      :host([data-design='a']) nav.bottom.dock .stack {
        flex: 1;
        min-inline-size: 0;
        display: flex;
        align-items: stretch;
        block-size: 66px;
        padding: 5px;
        gap: 2px;
        border-radius: var(--sw-r-pill);
        background: var(--sw-surface);
        box-shadow: var(--sw-shadow-2);
        animation: dock-rise 0.6s var(--sw-ease-thumb) both;
      }
      :host([data-design='a']) nav.bottom.dock .stack a,
      :host([data-design='a']) nav.bottom.dock .stack button {
        flex: 1;
        min-inline-size: 0;
        min-block-size: 44px;
        padding: 2px;
        border-radius: var(--sw-r-pill);
        overflow: hidden;
      }
      :host([data-design='a']) nav.bottom.dock .stack .lbl {
        max-inline-size: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        /* UXFIX-NAV-295: a long module name ("ניהול השירות") wraps to a second line instead of ending in "..." */
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        line-clamp: 2;
        white-space: normal;
        line-height: 1.1;
        text-align: center;
      }
      :host([data-design='a']) nav.bottom.dock .fab {
        flex: none;
        inline-size: 56px;
        block-size: 56px;
        border: 0;
        border-radius: 50%;
        background: var(--sw-accent);
        color: var(--sw-text-inverse);
        display: grid;
        place-items: center;
        cursor: pointer;
        box-shadow: var(--sw-shadow-3);
        padding: 0;
        transition: transform var(--sw-t-fast) var(--sw-ease-thumb);
      }
      :host([data-design='a']) nav.bottom.dock .fab:active {
        transform: scale(0.94);
      }
      :host([data-design='a']) nav.bottom.dock .fab:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: 2px;
      }
      /* 320-359 px: six 44 px items (the areas and the user) and a 44 px home button fit exactly with 2 px paddings */
      @media (max-width: 359px) {
        :host([data-design='a']) nav.bottom.dock {
          gap: 4px;
          padding-inline: 2px;
        }
        :host([data-design='a']) nav.bottom.dock .stack {
          padding-inline: 2px;
          gap: 0;
        }
        :host([data-design='a']) nav.bottom.dock .stack a,
        :host([data-design='a']) nav.bottom.dock .stack button {
          padding-inline: 0;
          min-inline-size: 44px;
        }
        :host([data-design='a']) nav.bottom.dock .fab {
          inline-size: 44px;
          block-size: 44px;
        }
      }
      /* CR-023: with a sixth area (תשתיות) the dock holds seven 44 px items. Below 420 px the dock tightens (the room picker button
         44 px, minimal paddings: 368 px are enough); below 368 px the room picker button steps aside (the floors and areas stay
         reachable in ראשי) so every target keeps 44 px and nothing escapes the dock */
      @media (max-width: 419px) {
        :host([data-design='a']) nav.bottom.dock.crowded {
          gap: 4px;
          padding-inline: 4px;
        }
        :host([data-design='a']) nav.bottom.dock.crowded .stack {
          padding-inline: 2px;
          gap: 0;
        }
        :host([data-design='a']) nav.bottom.dock.crowded .stack a,
        :host([data-design='a']) nav.bottom.dock.crowded .stack button {
          padding-inline: 0;
          min-inline-size: 44px;
        }
        :host([data-design='a']) nav.bottom.dock.crowded .fab {
          inline-size: 44px;
          block-size: 44px;
        }
      }
      @media (max-width: 367px) {
        :host([data-design='a']) nav.bottom.dock.crowded .fab {
          display: none;
        }
      }
      @keyframes dock-rise {
        0% {
          transform: translateY(90px);
        }
        40% {
          transform: translateY(-6px);
        }
        62% {
          transform: translateY(2px);
        }
        100% {
          transform: none;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        :host([data-design='a']) nav.bottom.dock .stack {
          animation: none;
        }
      }
      /* the kiosk and the Lovelace card view have no bars and keep the whole screen (review M5) */
      :host([data-design='a']:not([data-kiosk]):not([data-embed])) {
        padding-block-start: var(--sw-safe-top);
      }
      /* the degraded-system alert keeps the top edge (below the status bar) now that no top bar is there */
      :host([data-design='a']) .sysbanner {
        inset-block-start: var(--sw-safe-top);
        padding-inline: 12px;
      }
      /* the setup progress moved into the user menu's header (a pill), with the health pill and "נתוני הדגמה" */
      :host([data-design='a']) .setuphint {
        display: none;
      }
      /* review M7: only the section selector stays (slim, sticky); the page's tab row is the second level - the underline
         variant - and scrolls away with the content. Its tabs keep 44 px targets (review M8). */
      :host([data-design='a']) .subnav {
        padding: 2px 12px 0;
        --sw-tab-min-h: 44px;
      }
      :host([data-design='a']) .subnav sw-tabs {
        align-self: stretch;
      }
      /* SERVICEIA1-295: on the phone the section row (short labels) sits above the section's page row, each on its own line */
      :host([data-design='a']) .subnav[data-tickets-row]:not([data-tabstyle='dropdown']) > sw-tabs {
        flex: 1 1 100%;
      }
      :host([data-design='a']) .subnav[data-tickets-row][data-tabstyle='pill'] > sw-tabs[data-tickets-sections] {
        flex: 0 1 auto;
      }
      /* 0.1.148: a segmented (pill) row keeps its natural width at the start of the row (the pill's 44 px tap area already
         holds 5 px of air around the 34 px track); the compact underline row takes no more room than its 32 px (its 44 px tap
         targets overlap the empty space below it) */
      :host([data-design='a']) .subnav[data-tabstyle='pill'] sw-tabs {
        align-self: flex-start;
      }
      /* the sections as an underline row (the installation's choice): sticky like the segmented row, tap targets of 44 px */
      :host([data-design='a']) nav.sectabs.phone {
        position: sticky;
        inset-block-start: var(--sw-banner-h, 0px);
        z-index: 4;
        display: flex;
        flex: none;
        padding-inline: 12px 112px;
        background: var(--sw-bg);
        --sw-tab-min-h: 44px;
      }
      :host([data-design='a']) nav.sectabs.phone sw-tabs {
        flex: 1;
      }
      /* 0.1.153, dropdown mode: the chip keeps its natural width at the start of the row, the alarm button beside it */
      :host([data-design='a']) .subnav[data-tabstyle='dropdown'] sw-tabs {
        align-self: flex-start;
      }
      /* 0.1.153, the pair: the two levels as two equal chips in ONE row (primary on the inline-start side), clear of the floating corner */
      :host([data-design='a']) .tabpair {
        position: sticky;
        inset-block-start: var(--sw-banner-h, 0px);
        z-index: 4;
        display: flex;
        flex: none;
        align-items: center;
        gap: 8px;
        padding: 0 12px;
        padding-inline-end: 112px;
        background: var(--sw-bg);
      }
      :host([data-design='a']) .tabpair > sw-tabs,
      :host([data-design='a']) .tabpair > sw-dropdown {
        flex: 1 1 0;
        min-inline-size: 0;
      }
      :host([data-design='a']) .tabpair.single > sw-dropdown {
        flex: 0 1 50%;
        padding-block: 4px;
      }
      :host([data-design='a']) .tabpair > sw-dropdown {
        padding-block: 4px;
      }
      :host([data-design='a']) .tabpair a.alarmpin {
        position: relative;
        flex: none;
        display: inline-grid;
        place-items: center;
        inline-size: 32px;
        block-size: 32px;
        box-sizing: border-box;
        border: 1px solid var(--sw-danger);
        border-radius: var(--sw-r-md);
        color: var(--sw-danger);
        background: var(--sw-surface);
      }
      :host([data-design='a']) .tabpair a.alarmpin::after {
        content: '';
        position: absolute;
        inset: -6px;
      }
      /* the floating search / status corner sits over the first row's far end: that row keeps clear of it (release 2.10.0: the
         phone reserve is 112 px - 84 px fitted the 28 px keys; UXFIX-A11Y-295 made each key 44 px wide, the corner reaches 108 px) */
      :host([data-design='a'][data-top='tabs']) .subnav {
        padding-inline-end: 112px;
      }
      :host([data-design='a']) nav.secrow {
        position: sticky;
        inset-block-start: var(--sw-banner-h, 0px);
        z-index: 4;
        display: flex;
        flex: none;
        gap: 0;
        padding-block: 0;
        padding-inline: 12px 112px;
        border-radius: 0;
        background: var(--sw-bg);
        border-block-end: 1px solid var(--sw-border);
      }
      /* ALARM-FOLLOWUPS-2641: and clear of the incident pill's dot beside the corner (the corner with both keys ends where the dot starts) */
      :host([data-design='a'][data-evpill]) nav.sectabs.phone,
      :host([data-design='a'][data-evpill]) nav.secrow,
      :host([data-design='a'][data-evpill]) .tabpair,
      :host([data-design='a'][data-evpill][data-top='tabs']) .subnav {
        padding-inline-end: var(--sw-pill-end);
      }
      :host([data-design='a'][data-evpill]) nav.secrow::before {
        inset-inline-end: var(--sw-pill-end);
      }
      /* the track is drawn slim (34px); each segment keeps a 44px tap target */
      :host([data-design='a']) nav.secrow::before {
        content: '';
        position: absolute;
        inset-block: 5px;
        inset-inline: 12px 112px;
        border-radius: var(--sw-r-md);
        background: var(--sw-surface-3);
      }
      :host([data-design='a']) nav.secrow a {
        position: relative;
        flex: 1;
        justify-content: center;
        min-block-size: 44px;
        padding: 0 3px;
        background: none;
        box-shadow: none;
        border-radius: 0;
        font-size: var(--sw-fs-base);
      }
      :host([data-design='a']) nav.secrow a .pill {
        justify-content: center;
        inline-size: 100%;
        block-size: 28px;
        border-radius: var(--sw-r-sm);
        transition: background var(--sw-t-fast) var(--sw-ease), box-shadow var(--sw-t-fast) var(--sw-ease);
      }
      :host([data-design='a']) nav.secrow a.on {
        background: none;
        box-shadow: none;
      }
      :host([data-design='a']) nav.secrow a.on .pill {
        background: var(--sw-seg-key, var(--sw-surface));
        box-shadow: var(--sw-seg-thumb-shadow, var(--sw-shadow-1), 0 0 0 1px var(--sw-border));
      }
      :host([data-design='a']) nav.secrow a:focus-visible {
        outline: none;
      }
      :host([data-design='a']) nav.secrow a:focus-visible .pill {
        outline: var(--sw-focus-w) solid var(--sw-focus);
      }
      :host([data-design='a']) nav.bottom {
        position: relative;
        z-index: var(--sw-z-topbar);
        box-shadow: 0 -6px 18px rgba(34, 49, 76, 0.06);
      }
      :host([data-design='a']) nav.bottom a,
      :host([data-design='a']) nav.bottom button {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 2px;
        box-sizing: border-box;
        min-block-size: var(--sw-bottomnav-h);
        min-inline-size: 44px;
        padding: 3px 2px 4px;
        font-size: var(--nav-p-label, 10px);
        font-weight: var(--sw-fw-medium);
        color: var(--sw-text-3);
        -webkit-tap-highlight-color: transparent;
      }
      :host([data-design='a']) nav.bottom .ic {
        display: grid;
        place-items: center;
        inline-size: var(--nav-pill-w, 44px);
        block-size: var(--nav-pill-h, 26px);
        border-radius: 999px;
        transition: background var(--sw-t-med) var(--sw-ease), color var(--sw-t-med) var(--sw-ease);
      }
      :host([data-design='a']) nav.bottom a.active {
        color: var(--sw-accent-text);
        font-weight: var(--sw-fw-semibold);
      }
      :host([data-design='a']) nav.bottom a.active .ic {
        background: var(--sw-accent-soft);
        color: var(--sw-accent);
      }
      :host([data-design='a']) nav.bottom a:focus-visible,
      :host([data-design='a']) nav.bottom button:focus-visible {
        outline: none;
      }
      :host([data-design='a']) nav.bottom a:focus-visible .ic,
      :host([data-design='a']) nav.bottom button:focus-visible .ic {
        outline: var(--sw-focus-w) solid var(--sw-focus);
      }
      :host([data-design='a']) nav.bottom button.open {
        color: var(--sw-text);
      }
      :host([data-design='a']) nav.bottom button.active {
        color: var(--sw-accent-text);
        font-weight: var(--sw-fw-semibold);
      }
      :host([data-design='a']) nav.bottom button.active .ic {
        background: var(--sw-accent-soft);
      }
      :host([data-design='a']) nav.bottom button.me .dot {
        inline-size: 9px;
        block-size: 9px;
        border-width: 1.5px;
      }
      :host([data-design='a']) nav.bottom .lbl {
        max-inline-size: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        /* UXFIX-NAV-295: a long module name ("ניהול השירות") wraps to a second line instead of ending in "..." */
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        line-clamp: 2;
        white-space: normal;
        line-height: 1.1;
        text-align: center;
      }
      /* release 2.10.0: the two-line display above outranked "labels off" (:host([data-nolabels]) nav.bottom .lbl); labels off wins */
      :host([data-design='a'][data-nolabels]) nav.bottom .lbl {
        display: none;
      }
      /* CR-023: seven items (six areas and the user) share the phone bar: the label size is capped at 10.5 px (the bigger navigation
         presets keep their icons) and the side padding goes, so no label is cut */
      :host([data-design='a']) nav.bottom.crowded a,
      :host([data-design='a']) nav.bottom.crowded button {
        font-size: min(var(--nav-p-label, 10px), 10.5px);
        padding-inline: 0;
      }
      :host([data-design='a']) nav.bottom.crowded .ic {
        max-inline-size: 100%;
      }
    }
  `;

  /** True when the page opened without a route: the start screen decides where it lands. CR-013: an explicit
   * #/explore/floors/f0 is a deep link like any other (it used to count as "no route" while the map was the default). */
  private landedDefault = bareAddress();

  /** LANDING-KEEPS-CHOICE-2880: the start screen, unless he chose a screen while the settings were on their way: that one stays. */
  private landDefault(path: string): boolean {
    this.landedDefault &&= bareAddress();
    const due = this.landedDefault;
    if (due) this.land(path);
    return due;
  }

  /** Replace the bare address with the start screen, now - not on the next hashchange, so no other screen mounts in between. */
  private land(path: string) {
    // HOME-SIMPLE-2420: a person whose interface is the home one lands there (a default address only)
    if (this.session.me?.interface?.interface === 'home' && this.session.mode === 'api') path = '/home';
    this.landedDefault = false;
    window.location.replace(`#${path}`);
    this.route = parseRoute(`#${path}`);
  }
  /** The default screen waits for the product settings (the start-screen choice) before it renders - otherwise the
   * map's own floor redirect would race the start-screen redirect. */
  @state() private startResolved = false;
  /** SERVICEIA3-295: the entry-address redirects waited long enough for the settings (a slow or failed read must not hold the page forever). */
  @state() private settingsWaitOver = false;
  private settingsWaitTimer = 0;

  connectedCallback() {
    super.connectedCallback();
    mountAnnouncer(); // A11Y-FOLLOWUPS-2560: the app's one polite + one assertive live region exist before the first outcome
    this.toggleAttribute('data-android-shell', inAndroidShell()); // the app reserves the status bar itself (CR-013)
    this.setAttribute('data-design', 'a'); // the one design: the attribute stays as the styling hook of the shell's CSS
    this.phoneMq.addEventListener('change', this.onPhoneMq);
    this.stopNavOrder = onNavOrder((o) => (this.navOrder = o));
    this.stopNavSize = onNavSize((sz) => (this.nav = navDims(sz)));
    this.stopUpdateMark = onUpdateState(() => { this.updateMark = updateAvailable(); this.restartMark = restartRequired(); });
    this.stopDesign = onDesign(() => (this.skin = currentSkin())); // the bubble skin renders the phone dock (its own row)
    this.stopDeviceClass = watchDeviceClass(() => this.requestUpdate());
    this.stopTicketNames = onTicketNames(() => this.requestUpdate()); // CR-038 D33: the rail, the tabs and the crumbs follow a rename at once
    this.stopIncidents = onIncidentState(() => this.requestUpdate()); // CR-LIVEEVENT100: the pill and the red dots follow the open count
    this.stopScreenEdits = onScreenEdits(() => this.requestUpdate()); // a screen registered / dropped its edit mode
    this.stopScreenViews = onScreenViews(() => this.requestUpdate()); // a screen registered / dropped / changed its view choice
    this.stopTabsConfig = onTabsConfig(() => this.requestUpdate()); // הגדרות › כללי › לשוניות: every tab row follows at once
    this.stopPair = onPairChip(() => this.requestUpdate()); // 0.1.153: a screen's second chip joins the first in one row
    this.stopTabsMode = onTabsMode(() => this.requestUpdate()); // 0.1.153: tabs / hybrid / dropdown follows at once
    this.stopBrandLogo = onBrandLogo(() => this.requestUpdate()); // LOGOS-295: a saved logo / size shows at once
    this.stopMobileOptions = onMobileOptions(() => this.requestUpdate()); // הגדרות › כללי › אפשרויות נייד: the phone guards follow at once
    this.stopTenants = onTenants(() => this.requestUpdate()); // TENANTS-CORE-2690: the rail follows the module's switch at once
    this.stopSession = onSession((s) => {
      this.session = s;
      applyCapabilities(s.mode === 'api' ? s.capabilities : null); // NN1: what the installation has decides which areas are offered (nav-capabilities.ts)
      // CR-038: the optional tickets module - its switch and its configured name (D33) arrive with the session (OFF by default, the static demo too: shell/nav.ts visibleAreas)
      if (!applyTicketsHidden({ 'tickets.enabled': s.mode === 'demo' ? 'false' : String(!!s.me?.modules?.tickets) })) startRfqQuestions(); // RFQQUESTIONS: the nav badge
      applyNoticesHidden(s.mode === 'api' && !!s.me?.modules?.notices); // CR-NOTICE106: the notice board tab (OFF by default, the static demo too)
      applyTenants(s.mode === 'api' && !!s.me?.modules?.tenants, s.me?.modules?.tenants_kind, s.me?.modules?.tenants_count); // TENANTS-CORE-2690: OFF by default, the static demo too
      applyCustomers(s.mode === 'api' && !!s.me?.modules?.customers); // CUSTOMER-CARD-2780: OFF by default, the static demo too
      applyAnnounceHidden(s.mode === 'api' && !!s.me?.modules?.announce); // FIX2200: the הכרזות tab follows announce.enabled (OFF by default, the static demo too)
      wireCalendars(); // CALENDARS-UI-2310: the module asks GET /calendar/module on every session (OFF in the navigation until it answers)
      setTicketNames(s.me?.modules?.tickets_name);
      startIncidents(s.mode === 'api' && !!s.me?.modules?.incidents && addressOpen('#/investigate/incidents')); // CR-LIVEEVENT100: the open-incident pill / dots (OFF by default, the static demo too)
      startShift(s.mode === 'api' && !!s.me?.modules?.shift, canNav('reports.shift')); // SHIFT-HANDOVER-2640: the tab and its dot (OFF by default, never in the demo)
      startShiftArea(s.mode === 'api' && !!s.me); // SHIFT-SCREENS-2820
      setReadinessChip(s.mode === 'api' ? s.me?.readiness : null); // CR-READY96: the score chip on the settings entry (configure holders only)
      // TKFIX260 (review A F13): the setup-hint dismissal is one user's - a sign-out or another user on this tab starts clean
      if (resetOnboardingFor(s.mode === 'api' ? s.me?.user.id ?? null : null) && this.sysStarted) void loadOnboardingDismissal(); // DOCS-ONBOARDING-2530: the same per-user rule
      if (resetBannerFor(s.mode === 'api' ? s.me?.user.id ?? null : null)) this.bannerRev += 1; // HEALTH-WARN-2620: the banner's "הסתר" is one user's
      if (resetDismissalFor(s.mode === 'api' ? s.me?.user.id ?? null : null) && this.sysStarted) {
        this.setupDis = null;
        this.setupSum = null;
        void this.loadSetupHint();
      }
      // CR-013: this user's tab order (cached copy at once, the server's copy when it answers) and open alerts
      const who = s.mode === 'demo' ? 'demo' : s.me?.user.id ?? null;
      if (who && who !== this.navOrderUser) {
        this.navOrderUser = who;
        void loadNavOrder(who, s.mode === 'api' || s.mode === 'no_access');
        void loadNavSize(who, s.mode === 'api' || s.mode === 'no_access');
        void loadLook(who, s.mode === 'api' || s.mode === 'no_access'); // Bubble foundation: this user's look dials
        void loadBackgroundPref(who, s.mode === 'api' || s.mode === 'no_access'); // CRY: this user's own background choice
        void loadTabsMode(who, s.mode === 'api' || s.mode === 'no_access');
      }
      if (s.mode !== 'loading') {
        this.openPendingCenter();
        void this.pollAlerts();
        this.notify.startLive(s.mode, this.embedded()); // CR-018: the badge's summary and the live events
      }
      // the static demo has no start-screen setting: the bare address opens "ראשי"
      if (s.mode === 'demo') this.landDefault(START_ROUTES.devices);
      if (s.mode === 'api' && this.route) this.redirectDemo(this.route);
      if (s.mode === 'api') void refreshAlarmPresence(); // one answer per session, kept 10 minutes (no request per screen)
      this.perm.follow(s.mode); // T055: api / no_access follow the access channel (once)
      if (s.mode === 'api' && !this.sysStarted) {
        void productSettings().then((ps) => {
          HIDDEN_HREFS.clear();
          setInstallationNavSize(ps['ui.nav_size']); // the installation's default size of the navigation
          setScreenWarmup(ps['server.startup_warmup']); // WARMUP-POLISH-2421: the idle warm-up of the common screens (on unless "false")
          setInstallationDesign(ps['ui.skin'], ps['ui.scheme'], ps['ui.motion'], ps['ui.rail_tone'], undefined, ps['ui.chip_selected']); // the installation's skin, light / dark choice (design foundation), motion (MOTIONSETTING-297) and rail tone (SKINCOMP-297)
          setInstallationLook(ps['ui.look']); // the installation's look dials (Bubble foundation)
          setInstallationBackground(ps['ui.background'], ps['ui.background_images']); // CRY: the background artwork and the uploaded pictures' stamps
          setCustomPalettes(ps['ui.palettes']); // the installation's custom colour palettes (a palette id in the look dial may point at one)
          setInstallationTabsMode(ps as unknown as Record<string, unknown>); // ui.tabs_mode(+_groups): tabs / hybrid / dropdown (0.1.153)
          setInstallationMobileOptions(ps['ui.mobile']); // the phone UX guards (הגדרות › כללי › אפשרויות נייד)
          setXsOptions(ps['ui.xs']); // 2.29.0: the cross-section and the synoptic map options (הגדרות › כללי › חתך הבניין)
          applyPlaybackDisplay(ps); // the helper line and the diagnostics block of the recording screens
          applyTimelineColors(ps['timeline.colors']); // the investigation timeline's colours (הגדרות › וידאו ומדיה › צבעי ציר הזמן)
          applyInstallationColors(ps['ui.accent'], ps['ui.toggle_on']); // 2.4.4: the installation's accent and switch-on colours (design/brand.ts)
          setGlassScheme(ps['devices.glass_scheme']); // 2.4.4: the glass screens follow the product's scheme, or a fixed light / dark
          if (String(ps['ui.hide_search'] ?? 'false') === 'true') HIDDEN_HREFS.add('#/investigate/search');
          this.requestUpdate(); // TOPPILL-295: the search button follows the answer
          const hideMap = String(ps['ui.hide_map'] ?? 'false') === 'true';
          if (hideMap) for (const h of MAP_HREFS) HIDDEN_HREFS.add(h);
          // הגדרות › מתגי מסכי כניסה: hide the whole WisKey area for everyone, regardless of role (T054 follow-up) - same
          // "hidden for everyone" shape as hideMap above, applied to the whole WISKEY_TABS group at once.
          applyDoorWindowsTab(ps as unknown as Record<string, unknown>); // CR-039 DOORWIN-295: the tab exists only while a door feature is switched on
          if (applyWiskeyHidden(ps as unknown as Record<string, unknown>)) for (const wt of WISKEY_TABS) HIDDEN_HREFS.add(wt.href ?? '');
          applyExternalPlacement(ps as unknown as Record<string, unknown>); // SHAREDID-293: where "גישת חוץ" sits (before the WisKey tabs rebuild)
          applyWiskeyUi(ps as unknown as Record<string, unknown>); // הגדרות › מתגי מסכי כניסה: embed or SMPLWISE per WisKey screen
          applySnapshotHidden(ps as unknown as Record<string, unknown>); // ui.security_snapshot: the live overview leaves the navigation
          applySchedulesHidden(ps as unknown as Record<string, unknown>); // schedules.enabled (CR-014): the "תזמונים" tab of the home area
          applyAutomationsHidden(ps as unknown as Record<string, unknown>); // automations.enabled (CR-017): the "אוטומציות" tab of the home area
          applyMultimediaHidden(ps as unknown as Record<string, unknown>); // multimedia.enabled (CR-015): the "מולטימדיה" area
          if (!applyTicketsHidden(ps as unknown as Record<string, unknown>)) startRfqQuestions(); // tickets.enabled (CR-038): the optional tickets area (+ RFQQUESTIONS: the nav badge)
          applyNoticesHidden(this.session.mode === 'api' && !!this.session.me?.modules?.notices); // CR-NOTICE106: HIDDEN_HREFS was just rebuilt
          applyAnnounceHidden(this.session.mode === 'api' && !!this.session.me?.modules?.announce); // FIX2200: the same for the הכרזות tab
          applySynopticHidden(xsOptions().syn_tab); // 2.29.0: HIDDEN_HREFS was just rebuilt - the synoptic tab follows ui.xs syn_tab
          void refreshElevatorsVisibility(); // CR-INFRA-ELEVATORS: the elevators tab appears once an elevator is defined
          void refreshInsightsVisibility(); // CR-INSIGHT215: the reports tab appears once a part is on for this viewer
          void refreshTemperatureVisibility(); // CR-INFRA-TEMPERATURE 2.9.1: the temperatures tab appears once a unit is defined (always for a manager)
          void refreshMaintenance(); // CR-MAINT215 slice 2: the maintenance section appears while its module is on (maintenance.view)
          void refreshCalendars(); // CALENDARS-UI-2310: HIDDEN_HREFS was just rebuilt - the home tab / rail entry follow the module state again
          void refreshWaterVisibility(); // CR-WATER78: the water tab appears while the module is on and the viewer holds water.view
          void refreshGeneratorVisibility(); // CR-031: the generator tab appears when a generator is detected (or to a manager)
          void refreshInfraVisibility(); // CR-023: "תשתיות" appears when there are meters or the user may manage them
          applyTabsConfig(ps as unknown as Record<string, unknown>); // ui.tabs: the installation's tab order and hidden tabs (before the landing target below)
          // the start screen (0.1.68): only when the address carried no route of its own. CR-013: "ראשי" (the device
          // overview) by default; a start screen this user does not see falls back to their first tab
          const start = START_ROUTES[String(ps['ui.start_route'] ?? 'devices')] ?? START_ROUTES.devices;
          let target = hideMap && start.startsWith('/explore') ? '/live/wall' : start;
          // NVR-less mode: a start screen that needs the NVR opens the map (or, with the map hidden, the device control)
          if (routeMissing(parseRoute(`#${target}`)).length) target = hideMap ? START_ROUTES.devices : START_ROUTES.explore;
          target = landingTarget(target, true, canNav, navOrder());
          // DOCS-ONBOARDING-2530 (T071): the installation's getting-started switch ("true" only on a fresh installation)
          setOnboardingEnabled(parseEnabled(ps['onboarding.enabled']));
          if (parseEnabled(ps['onboarding.enabled']) && can('system.configure')) void loadOnboardingDismissal(); // the row waits for this user's choice
          if (this.landDefault(target)) void this.landOnOnboarding(target);
          this.requestUpdate();
        }).catch(() => undefined).finally(() => {
          // settings unreadable: still no bare address - "ראשי", or this user's first tab
          this.landDefault(landingTarget(START_ROUTES.devices, true, canNav, navOrder()));
          this.startResolved = true;
          window.clearTimeout(this.settingsWaitTimer);
          if (this.route) this.redirectDemo(this.route); // SERVICEIA3-295: an entry address that waited for ui.tabs is resolved now
        });
        // safety net: after 6 s the entry addresses resolve with whatever is known (the built-in order)
        this.settingsWaitTimer = window.setTimeout(() => {
          this.settingsWaitOver = true;
          if (this.route) this.redirectDemo(this.route);
        }, 6000);
        void this.pollSummary();
        this.sysStarted = true;
        // allSettled: a failed read never backs the poll off (the period stays 60 s, as with the old interval)
        this.shellPoll.every('system', SYS_POLL_MS, () => Promise.allSettled([this.pollSummary(), this.pollAlerts()]));
        void this.loadSetupHint();
      }
    });
    window.addEventListener('sw-setup-state', this.onSetupState);
    // the dismissal's first read answers "not hidden" too: render either way, so the row waits for it (onboardingRow: onboardingLoaded())
    this.stopOnboarding.push(onOnboardingEnabled((on) => (this.onbOn = on)), onOnboardingDismissed((d) => { this.onbHidden = d; this.requestUpdate(); }));
    void loadSession();
    window.addEventListener('keydown', this.onGlobalKey);
    // WisKey embed API v1: the tab row follows the panel's catalog and its confirmed location
    this.stopWiskeyNav = onWiskeyEmbedNav(() => this.requestUpdate());
    // הגדרות › אבטחה: the alarm pages exist only while the platform has an alarm panel (one cached answer, api/alarm-presence.ts)
    applyAlarmPresent(alarmPresence());
    this.stopAlarmPresence = onAlarmPresence((v) => {
      applyAlarmPresent(v);
      this.requestUpdate();
    });
    this.stopRouter = onRouteChange((route, replaced) => {
      this.route = route;
      // the search popover never outlives the screen it was opened on (Back, a tab, a result, the bottom bar)
      this.closeSearchPanel(false);
      this.sysPop = false;
      // not the WisKey embed mirroring the panel's own moves into the address (replaced)
      if (!replaced) {
        // CR-013: a menu item (or any navigation) closes the user menu and the tab-order dialog; their history entry
        // is behind the new one now and simply stays (Back returns to the same screen)
        this.overlay.forget();
        this.closeMenu(false, false);
        this.orderOpen = false;
        this.moreOpen = false;
        this.notify.routeChanged(); // the center closes, unless a deep link has just opened it
      }
      // CR-018 / CR §9: the push's "פתח דלת" is a deep link (#/doors/<id>?confirm=<notification id>). It opens the center on that notification with the
      // in-app confirmation - never an unlock by itself, and only inside a signed-in session (the center opens once the session is known); the address
      // then falls back to the home screen so Back does not repeat it. Every other push opens '#/notifications/<id>': the center on that row.
      if (!replaced && this.notify.takeLink(window.location.hash)) {
        this.openPendingCenter();
        queueMicrotask(() => window.location.replace('#/devices/building'));
        return;
      }
      if (this.redirectDemo(route)) return;
      // CR-010: the security section in use, so #/security (the rail entry) reopens it
      const section = sectionOf(route);
      if (section) rememberSection(section);
      // the alarm tab: entering the security area while the "is there a panel" answer is not a yes asks again (a panel may
      // have appeared since a negative answer)
      if (areaOf(route) === 'security' && alarmPresence() !== true) void refreshAlarmPresence(true, ENTER_GAP_MS);
      // REVIEW-2610-LOWS (review 2.61 L2): a settings chrome chunk that did not load is asked for again on a move into / within הגדרות
      // while the browser is online (never on every render), until one retry failed (branch review 2620 M2: then the failed state's own
      // "נסו שוב" / "רענן את הדף" is the way back, and nothing is fetched again on every navigation)
      if (areaOf(route) === 'system' && navigator.onLine) {
        const again = retryOnRoute();
        if (again) void again.then(() => this.requestUpdate());
      }
      this.toggleAttribute('data-kiosk', route.segments[0] === 'kiosk');
      // embed=1 (Lovelace card iframe, T056): no chrome for the rest of the session, whatever the in-app navigation does
      if (route.params.get('embed') === '1') {
        try {
          sessionStorage.setItem('sw-embed', '1');
        } catch {
          /* private mode: the attribute below still applies to this route */
        }
      }
      this.toggleAttribute('data-embed', this.embedded(route));
    });
  }

  /** The degraded-system banner is fixed under the top bar and used to cover the first rows of <main> (the tab row, and
   * since T071 the setup hint's link). Its measured height pads <main>, so nothing sits under it at rest. Caveat: a
   * screen toolbar that is `position: sticky; top: 0` inside <main> sticks to the scrollport's top edge, which the padding
   * does not move, so while scrolled it still passes under the banner; such a toolbar should use
   * `top: var(--sw-banner-h, 0px)` (inherited from sw-app's host) if it must stay clear. */
  private bannerObs: ResizeObserver | null = null;
  /** CR-SHELL-TIMERS-2439 (07:F14, 07:F24): the header dropdown's measured placement (shell/header-fit.ts): after every render, on a
   * size change of the measured pieces, and on a 1.2 s tick only until the row is settled (then a slow re-check); nothing while hidden. */
  private headerFit = new HeaderFit(this);
  private pillReserve = new PillReserve(this);
  private observedBanner: HTMLElement | null = null;

  /** The navigation's sizes onto the host as CSS variables (the one design), the rail's real width into --sw-rail-w (the
   * user menu and the alert banner sit beside it), and whether labels show at all. */
  private applyNavSize() {
    for (const [k, v] of Object.entries(navCssVars(this.nav))) this.style.setProperty(k, v);
    // GATE-FIX-2270: the classic / domus polish draws the rail label at 11 px only while no size was chosen (the approved R5
    // look); a chosen size - preset or free - reaches the label exactly. The skins read var(--nav-label-polish, var(--nav-label)).
    if (navSizeIsBuiltIn()) this.style.setProperty('--nav-label-polish', '11px');
    else this.style.removeProperty('--nav-label-polish');
    this.style.setProperty('--sw-bottomnav-h', `${this.nav.bar}px`);
    this.toggleAttribute('data-nolabels', !this.nav.labels);
    const rail = this.renderRoot.querySelector<HTMLElement>('nav.rail');
    if (rail !== this.observedRail) {
      this.railObs?.disconnect();
      this.railObs = null;
      this.observedRail = rail;
      if (rail) {
        // DOMUS-DEFAULT-2439: the width the rail takes of the shell, not only its box - a skin may float the rail off the edge
        // (domus: 12 px) and what sits beside it (the user menu, the notification sheet, the banner) starts after that margin too.
        // The border box is observed: a skin switch changes the border and the margin, not the content box.
        this.railObs = new ResizeObserver(() => this.measureRail(rail));
        this.railObs.observe(rail, { box: 'border-box' });
      } else this.style.removeProperty('--sw-rail-w');
    }
    // PAGE-ACCESS-2770: no rail and no bottom bar: nothing beside or under the page to keep clear of
    this.toggleAttribute('data-bare', !rail && this.bare);
    if (this.hasAttribute('data-bare')) for (const v of ['--sw-rail-w', '--sw-bottomnav-h']) this.style.setProperty(v, '0px');
    // RELEASE-2439-TRAIN: a size change takes effect in this call, so the offset follows at once too - the observer alone delivers it
    // a frame later, and what is placed beside the rail (or reads it) in between saw the previous size's offset
    if (rail) this.measureRail(rail);
  }

  private measureRail(rail: HTMLElement) {
    const w = rail.offsetWidth;
    if (w <= 0) return;
    const cs = getComputedStyle(rail);
    const margin = (parseFloat(cs.marginInlineStart) || 0) + (parseFloat(cs.marginInlineEnd) || 0);
    this.style.setProperty('--sw-rail-w', `${w + margin}px`);
  }

  /** LOGOS-295 + LOGOFIT-295: the logos sit in the floating corner's row; the host attribute tells the CSS, and the logos' measured width
   * (the row minus the pill: it follows the size scale, the company file's aspect and the tablet caps) is the extra reserve the pages
   * keep at their end side (--sw-corner-brand-w). A ResizeObserver re-measures when a logo file arrives or the size changes. */
  private brandRowObs: ResizeObserver | null = null;
  private observedBrandRow: HTMLElement | null = null;
  private observedLead: HTMLElement | null = null;
  private syncBrandStrip() {
    const row = this.renderRoot.querySelector<HTMLElement>('[data-brand-strip]');
    const lead = this.renderRoot.querySelector<HTMLElement>('[data-lead-brand]');
    this.toggleAttribute('data-brandstrip', !!row);
    // LOGOSIDE-295: the developer / installer logos at the start of the top row: the host says so, and their measured width (+ a gap)
    // is what the page's first row keeps free at its start (--sw-lead-brand; 0 while no logo is drawn)
    if (lead) this.setAttribute('data-brandside', 'start');
    else this.removeAttribute('data-brandside');
    if (row !== this.observedBrandRow || lead !== this.observedLead) {
      this.brandRowObs?.disconnect();
      this.brandRowObs = null;
      this.observedBrandRow = row;
      this.observedLead = lead;
      if (row) {
        const measure = () => {
          const pill = row.querySelector<HTMLElement>('.pillrow');
          const w = Math.max(0, Math.round(row.offsetWidth - (pill?.offsetWidth ?? 0)));
          if (row.offsetWidth > 0 && this.style.getPropertyValue('--sw-corner-brand-w') !== `${w}px`) this.style.setProperty('--sw-corner-brand-w', `${w}px`);
          if (lead) {
            const lw = lead.offsetWidth > 0 ? lead.offsetWidth + 14 : 0;
            if (this.style.getPropertyValue('--sw-lead-brand') !== `${lw}px`) this.style.setProperty('--sw-lead-brand', `${lw}px`);
            // LOGOFIX-295: and the height they take (the row + its top offset + a gap): the block a column at the page's start keeps free
            const lh = lead.offsetHeight > 0 ? lead.offsetHeight + 14 : 0;
            if (this.style.getPropertyValue('--sw-lead-brand-h') !== `${lh}px`) this.style.setProperty('--sw-lead-brand-h', `${lh}px`);
          }
        };
        this.brandRowObs = new ResizeObserver(measure);
        this.brandRowObs.observe(row);
        if (lead) this.brandRowObs.observe(lead);
        measure();
      } else this.style.removeProperty('--sw-corner-brand-w');
      if (!lead) {
        this.style.removeProperty('--sw-lead-brand');
        this.style.removeProperty('--sw-lead-brand-h');
      }
    }
  }

  /** LOGOFIT-295: the corner's logos fade out once the content scrolls (a sticky page header never has a logo over it). */
  private onMainScroll = (e: Event) => {
    const scrolled = (e.currentTarget as HTMLElement).scrollTop > 4;
    if (scrolled !== this.hasAttribute('data-scrolled')) this.toggleAttribute('data-scrolled', scrolled);
  };

  /** CR-MODAL-STACK-B-2442: the search panel / the system-status popover in the shared modal stack (one entry: they never stack). */
  private readonly popLayer = {};

  protected updated() {
    syncLayer(this.popLayer, this.searchPanel || this.sysPop, NO_TRAP);
    // The first load is over: the session is known and, with a backend, the product settings (ui.tabs, the start screen, the
    // hidden areas) are applied. Nothing in the UI reads this; specs wait for it instead of sleeping.
    // PERF-HOME-DEVICES-2342: a route screen rendered before its lazy chunk arrived starts the chunk here; the shell is not "ready"
    // while one is in flight (the screen's element upgrades when it lands, and the re-render after it settles sets the flag)
    loadPendingScreens(this.renderRoot, () => this.requestUpdate());
    // ENTRY-DIET-2610: nor while the settings chrome's chunk (the navigation column of a הגדרות page) is in flight, nor (REVIEW-2610-LOWS)
    // the bridge-key notice line's own chunk
    this.toggleAttribute('data-shell-ready', this.session.mode !== 'loading' && (this.session.mode !== 'api' || this.startResolved) && pendingScreens() === 0 && loadBridgeKeyBanner.state() !== 'loading' && loadSettingsChrome.state() !== 'loading');
    if (this.hasAttribute('data-shell-ready') && isHomeRoute(this.route)) warmHomeDrillDown();
    if (this.hasAttribute('data-shell-ready') && !pagesLimited()) warmCommonScreens(); // WARMUP-POLISH-2421: the common screens' chunks, idle, one at a time; PAGE-ACCESS-2770: a limited person's closed screens are never fetched
    if (this.hasAttribute('data-shell-ready')) warmOverlays(); // PERF-2490: the device popup's chunk, idle
    this.syncSearchOutside();
    this.syncSysPopOutside();
    this.applyNavSize();
    this.syncBrandStrip();
    this.pillReserve.sync();
    // what the floating corner (search, status) sits above: the phone's sticky section row, a tab / section row, or
    // the page's own header (sw-page reads --sw-float-reserve to keep its actions clear)
    // HDRFIX-295: a row counts only when it holds something. The security area draws its `.tabpair` even when the section and page chips are
    // not offered (one section, one page: the NVR-less sensor events); the empty pair made the shell believe a row sat between the logos and
    // the page title, so the title kept no room free of the developer / installer logos (--sw-lead-reserve) and was drawn over them.
    const top = this.renderRoot.querySelector('nav.secrow, nav.sectabs.phone, .tabpair > *') ? 'secrow' : this.renderRoot.querySelector('.subnav > *') ? 'tabs' : 'page';
    if (this.getAttribute('data-top') !== top) this.setAttribute('data-top', top);
    // the dropdown form's chips share the page title's row on a wide screen (CSS, min-width 1100): how many chips hang there, and where
    const chips = this.renderRoot.querySelectorAll('.subnav[data-tabstyle="dropdown"] > sw-tabs, .tabpair:not(.single) > sw-tabs, .tabpair:not(.single) > sw-dropdown').length;
    const dd = chips ? String(Math.min(chips, 2)) : null;
    if (this.getAttribute('data-dd-head') !== dd) {
      if (dd === null) this.removeAttribute('data-dd-head');
      else this.setAttribute('data-dd-head', dd);
    }
    // HEADER-ORDER-2620: the pair's alarm button hangs beside the chips too - placement 4 keeps its room before the title
    this.toggleAttribute('data-dd-pin', !!dd && !!this.renderRoot.querySelector('.tabpair:not(.single) > a.alarmpin'));
    const route = location.hash;
    const asked = ddPlaceOf();
    // a collision or a title wait seen on the previous screen does not count here; a title placement 4 squeezed here before: the own row
    this.headerFit.enterRoute(route, asked);
    const declined = ddPlaceDeclined(areaOf(this.route) ?? '', route, asked); // the area's table + the screen's (dd-place-fit.ts)
    const place = declined || this.headerFit.collideRoute ? '1' : asked;
    const fallback = declined ? 'declared' : this.headerFit.collideRoute ? 'collision' : null;
    if (this.getAttribute('data-dd-place') !== place) this.setAttribute('data-dd-place', place);
    if (this.getAttribute('data-dd-fallback') !== fallback) {
      if (fallback) this.setAttribute('data-dd-fallback', fallback);
      else this.removeAttribute('data-dd-fallback');
    }
    this.headerFit.sync(`${route}|${place}|${dd ?? ''}`); // a new key starts the first-paint burst; one measurement a frame later
    const banner = this.renderRoot.querySelector<HTMLElement>('[data-sys-banner]');
    if (banner === this.observedBanner) return;
    this.bannerObs?.disconnect();
    this.bannerObs = null;
    this.observedBanner = banner;
    if (!banner) {
      this.style.removeProperty('--sw-banner-h');
      return;
    }
    this.bannerObs = new ResizeObserver(() => this.style.setProperty('--sw-banner-h', `${banner.offsetHeight}px`));
    this.bannerObs.observe(banner);
  }

  disconnectedCallback() {
    this.bannerObs?.disconnect();
    removeLayer(this.popLayer);
    super.disconnectedCallback();
    this.stopDesign?.();
    this.stopDeviceClass?.();
    this.stopTicketNames?.();
    this.stopIncidents?.();
    this.stopRouter?.();
    this.stopSession?.();
    // CR-SHELL-EXTRACT-B-2450: the access channel and the notice's timer end in PermissionsNotice.hostDisconnected, the popstate
    // listener in NavOverlay.hostDisconnected (both inside super.disconnectedCallback)
    this.stopWiskeyNav?.();
    this.stopAlarmPresence?.();
    // CR-SHELL-EXTRACT-2440: the notification store's subscription and live events end in ShellNotify.hostDisconnected (super.disconnectedCallback)
    this.stopNavOrder?.();
    this.stopNavSize?.();
    this.stopUpdateMark?.();
    this.stopScreenEdits?.();
    this.stopScreenViews?.();
    this.railObs?.disconnect();
    this.railObs = null;
    this.brandRowObs?.disconnect();
    this.brandRowObs = null;
    this.observedBrandRow = null;
    this.stopTabsConfig?.();
    this.stopTabsMode?.();
    this.stopPair?.();
    this.stopMobileOptions?.();
    this.stopTenants?.();
    this.stopBrandLogo?.();
    this.phoneMq.removeEventListener('change', this.onPhoneMq);
    window.removeEventListener('keydown', this.onGlobalKey);
    this.searchPanel = false;
    this.syncSearchOutside();
    this.sysPop = false;
    this.syncSysPopOutside();
    window.removeEventListener('sw-setup-state', this.onSetupState);
    this.stopSetupDismissal?.();
    this.stopSetupDismissal = null;
    for (const s of this.stopOnboarding) s();
    this.stopOnboarding = [];
    this.shellPoll.cancel('system');
    this.sysStarted = false;
  }

  // ---- system status (top-bar pill + degraded banner) ----

  private async pollSummary() {
    try {
      const s = await healthSummary();
      // GATE2342-C: a summary without its items list (a partial or older backend, a test's catch-all route answering {}) is not
      // a state: sysWords / the banner read s.items, and a throw there aborts the WHOLE shell render - since the lazy route screens
      // (GATE2342-B) the screen then never appears. Keep the last known state, as for a failed read.
      if (s && typeof s === 'object' && Array.isArray(s.items)) this.sys = s;
    } catch {
      /* keep the last known state; the pill shows what we last knew */
    }
  }

  /** The status in words (the pill's text, the dot's accessible name) and the per-component detail (its tooltip). */
  private sysWords(s: HealthSummary): { text: string; title: string } {
    const first = s.items.find((i) => i.status === 'error') ?? s.items[0];
    const text = s.status === 'ok' ? tr('מערכת תקינה') : s.status === 'warn' ? tr('יש מה לבדוק') : tr('תקלה: {name}', { name: first?.label.split(' — ')[0] ?? '' });
    const title = s.items.length ? s.items.map((i) => `• ${i.label}`).join('\n') : tr('כל הרכיבים שהמערכת רואה עובדים');
    return { text, title };
  }

  /** UI round 1 (design A): the system status as a small dot in the floating corner - the state is its accessible name
   * and tooltip; a click opens הגדרות › בריאות. The demo data have no status, only a grey dot that says so. */
  private renderSysDot() {
    const mode = this.session.mode;
    if (mode === 'demo') return html`<span class="demodot" data-demo-dot role="img" title=${tr('נתוני הדגמה')} aria-label=${tr('נתוני הדגמה')}><i></i></span>`;
    if (mode !== 'api' && mode !== 'no_access') return nothing;
    const s = this.sys;
    const status = s?.status ?? 'unknown';
    const { text, title } = s ? this.sysWords(s) : { text: tr('מערכת מקומית'), title: tr('מערכת מקומית') };
    // only for users who may open הגדרות › בריאות (system.configure); everyone else sees the state without a link that
    // would end on a refusal
    // POLISH4-WP1 D1: for them the dot is a key that opens a read-only note (the state in words + the components), not a bare dot
    if (!this.canOpenHealth())
      return html`<button type="button" class="sysdot ${status}" data-sys-pill data-sys-static data-status=${status} title=${`${text}\n${title}`.trim()} aria-label=${tr('מצב המערכת: {status}', { status: text })}
        aria-haspopup="dialog" aria-expanded=${this.sysPop ? 'true' : 'false'} aria-controls=${this.sysPop ? 'sys-pop' : nothing} @click=${this.onSysDotClick}><i></i></button>`;
    return html`<button type="button" class="sysdot ${status}" data-sys-pill data-status=${status} title=${`${text}\n${title}`.trim()} aria-label=${tr('מצב המערכת: {status}', { status: text })} @click=${() => (window.location.hash = '#/system/diagnostics?tab=health')}><i></i></button>`;
  }

  /** The status dot, the legacy pill and the alert banner lead to הגדרות › בריאות: allowed only with system.configure. */
  /** POLISH4-WP1 D1: the note under the status dot of a user who may not open הגדרות › בריאות - the state in words and what is
   * behind it (the dot's tooltip, which a touch screen never shows). Read-only: no link, nothing to press. */
  private renderSysPop() {
    const s = this.sys;
    const { text } = s ? this.sysWords(s) : { text: tr('מערכת מקומית') };
    const items = s?.items ?? [];
    return html`<div class="syspop" id="sys-pop" data-sys-pop role="dialog" aria-label=${tr('מצב המערכת')} tabindex="-1" @focusout=${this.onSysPopFocusOut}>
      <b>${tr('מצב המערכת: {status}', { status: text })}</b>
      <ul>${items.length ? items.map((i) => html`<li>${i.label}</li>`) : html`<li>${tr('כל הרכיבים שהמערכת רואה עובדים')}</li>`}</ul>
    </div>`;
  }

  /** A press outside the note (or a second press on the dot) closes it; the press is not swallowed - the note covers nothing
   * that a tap there could have meant. */
  private syncSysPopOutside() {
    if (this.sysPop === this.sysPopOutsideOn) return;
    this.sysPopOutsideOn = this.sysPop;
    if (this.sysPop) document.addEventListener('pointerdown', this.onSysPopOutside, true);
    else document.removeEventListener('pointerdown', this.onSysPopOutside, true);
  }

  private onSysPopOutside = (e: PointerEvent) => {
    const path = e.composedPath();
    if (path.some((n) => n instanceof HTMLElement && (n.hasAttribute('data-sys-pop') || n.hasAttribute('data-sys-static')))) return;
    this.sysPop = false;
  };

  /** A11Y-R4-LEFTOVERS-2380: a press on the key toggles the note; opened from the KEYBOARD (Enter / Space: a click with `detail` 0) the focus moves into
   * the note, so a screen reader reads it and Escape (onGlobalKey) gives the focus back to the key. A pointer or touch open leaves the focus alone. */
  private onSysDotClick = (e: MouseEvent) => {
    this.sysPop = !this.sysPop;
    if (!this.sysPop || e.detail !== 0) return;
    void this.updateComplete.then(() => this.renderRoot.querySelector<HTMLElement>('[data-sys-pop]')?.focus({ preventScroll: true }));
  };

  /** The note is not modal: Tab leaves it for the next control, and it closes behind the focus (focus is not pulled back; a focus that leaves the window
   * - relatedTarget null - keeps it open). */
  private onSysPopFocusOut = (e: FocusEvent) => {
    const to = e.relatedTarget as Element | null;
    if (!to) return;
    const note = this.renderRoot.querySelector('[data-sys-pop]');
    if (note?.contains(to) || to.closest?.('[data-sys-static]')) return;
    this.sysPop = false;
  };

  private closeSysPop(restoreFocus = false) {
    this.sysPop = false;
    if (restoreFocus) this.renderRoot.querySelector<HTMLElement>('[data-sys-static]')?.focus({ preventScroll: true });
  }

  private canOpenHealth(): boolean {
    return tabAllowed('#/system/diagnostics', canNav);
  }

  private onHideBanner(sig: string) {
    void hideBanner(sig); // hidden at once; the server keeps it for this user's other devices
    this.bannerRev += 1;
  }

  /** HEALTH-WARN-2620 (owner 10.12): the banner is for BLOCKING problems (level error) only; the non-blocking warnings (orange) show in
   * Health, in the bell and as the status dot - in the banner too only when the administrator turned `health.banner_warnings` on.
   * "הסתר" hides it for this user until the problems shown change or 24 hours pass (shell/health-banner-logic.ts). */
  private renderSysBanner() {
    void this.bannerRev; // re-render when the stored "הסתר" was read or changed
    const b = bannerOf(this.sys, this.sys?.banner_warnings === true);
    if (!b) return nothing;
    const sig = bannerSig(b.items);
    if (!bannerHiddenLoaded()) void loadBannerHidden().then(() => (this.bannerRev += 1)); // read once, only when a banner is due
    if (isHidden(bannerHidden(), sig, Date.now())) return nothing;
    return html`<div class="sysbanner ${b.tone}" role=${b.tone === 'error' ? 'alert' : 'status'} data-sys-banner data-tone=${b.tone}><sw-icon name="warning" size=${16}></sw-icon><span>${b.items.map((i) => i.label).join(' · ')}</span>${this.canOpenHealth() ? html`<a href="#/system/diagnostics?tab=health">${tr('לבריאות המערכת')}</a>` : nothing}<button type="button" class="hide" data-sys-banner-hide title=${tr('מוסתר עד שהמצב משתנה, ולכל היותר 24 שעות')} @click=${() => this.onHideBanner(sig)}>${tr('הסתר')}</button></div>`;
  }

  // ---- setup hint (T071) ----

  /** GET /setup/state never probes a device, so this costs a few database reads, once per session load. */
  private async loadSetupHint() {
    if (!can('system.configure')) return;
    this.stopSetupDismissal ??= onDismissal((d) => (this.setupDis = d));
    this.setupDis = await loadDismissal();
    try {
      this.setupSum = summarizeSetup(await setupState());
    } catch {
      this.setupSum = null;
    }
  }

  private onSetupState = (e: Event) => {
    if (!can('system.configure')) return;
    this.setupSum = (e as CustomEvent<SetupSummary>).detail;
  };

  private dismissSetupHint() {
    void dismissHint(this.setupSum);
  }

  /** DOCS-ONBOARDING-2530 (T071): what the operator of a FRESH installation sees first - the default landing of the session (an address
   * of its own is never replaced) moves on to the getting-started checklist while it is on and this user has not hidden it. Once per tab
   * session, so "back" or a reload of the start screen stays where it is. */
  private async landOnOnboarding(target: string) {
    if (!this.onbOn || this.session.mode !== 'api' || !can('system.configure') || this.embedded() || pageLimits()?.home || !addressOpen(ONBOARDING_HREF)) return; // PAGE-ACCESS-2770: the home page chosen for him comes first
    const hidden = await loadOnboardingDismissal();
    if (hidden || !this.onbOn || window.location.hash !== `#${target}`) return;
    try {
      if (window.sessionStorage.getItem('arx.onboarding.landed') === '1') return;
      window.sessionStorage.setItem('arx.onboarding.landed', '1');
    } catch {
      /* storage blocked: land on the checklist this time */
    }
    window.location.replace(ONBOARDING_HREF);
  }

  /** DOCS-ONBOARDING-2530: while the getting-started checklist is on for this user, its row stands in for the setup hint (the checklist
   * starts with the wizard's required steps). Hidden on the checklist itself. */
  private renderOnboardingRow() {
    if (this.gated || (this.route?.mode === 'system' && this.route.segments[1] === 'onboarding')) return nothing;
    return html`<div class="setuphint" role="status" data-onboarding-row><sw-icon name="info" size=${16}></sw-icon><span><b>${tr('ברוכים הבאים')}</b> · ${tr('רשימת תחילת העבודה מראה מה מגדירים קודם')}</span><a href=${ONBOARDING_HREF}>${tr('לרשימת תחילת העבודה')}</a><button type="button" class="x" aria-label=${tr('הסתר את רשימת תחילת העבודה')} title=${tr('הסתר את רשימת תחילת העבודה')} data-onboarding-row-dismiss @click=${() => void dismissOnboarding()}><sw-icon name="close" size=${14}></sw-icon></button></div>`;
  }

  private renderSetupHint() {
    if (this.onboardingRow) return this.renderOnboardingRow();
    const h = this.setupHint;
    if (!h || this.gated || (this.route?.mode === 'system' && this.route.segments[1] === 'wizard')) return nothing;
    return html`<div class="setuphint" role="status" data-setup-hint><sw-icon name="info" size=${16}></sw-icon><span><b>${SETUP_HINT_TEXT.title}</b> · ${SETUP_HINT_TEXT.progress(h.done, h.total)}</span><a href="#/system/wizard">${SETUP_HINT_TEXT.toWizard}</a><button type="button" class="x" aria-label=${SETUP_HINT_TEXT.dismiss} title=${SETUP_HINT_TEXT.dismiss} data-setup-hint-dismiss @click=${() => this.dismissSetupHint()}><sw-icon name="close" size=${14}></sw-icon></button></div>`;
  }

  // ---- global search (top bar) ----

  private onGlobalKey = (e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      this.openSearch();
      return;
    }
    if (e.key === 'Escape' && (this.searchPanel || this.sysPop) && !takesEscape(this.popLayer, e)) return; // CR-MODAL-STACK-B-2442: only the top layer answers
    if (e.key === 'Escape' && this.searchPanel) this.closeSearchPanel();
    if (e.key === 'Escape' && this.sysPop) this.closeSysPop(true);
  };

  private onSearchInput(e: Event) {
    const q = (e.target as HTMLInputElement).value;
    this.searchQ = q;
    window.clearTimeout(this.searchTimer);
    if (!q.trim()) {
      this.searchResults = [];
      this.searchOpen = false;
      return;
    }
    this.searchTimer = window.setTimeout(() => void this.runSearch(q), 180);
  }

  /** CR-010: the app's own screens matching the query (the security sections), shown before the server's results. */
  private pageHits(q: string): SearchResult[] {
    return pageTargets(q, isApi(), canNav).map((p) => ({ kind: 'page' as const, id: p.href, title: p.label, subtitle: p.subtitle, route: p.href.replace(/^#/, '') }));
  }

  private async runSearch(q: string) {
    if (!isApi()) {
      this.searchResults = this.pageHits(q);
      this.searchIndex = this.searchResults.length ? 0 : -1;
      this.searchOpen = true;
      return;
    }
    const seq = ++this.searchSeq;
    this.searchBusy = true;
    try {
      const r = await apiSearch(q, 6, this.searchBuilding);
      if (seq !== this.searchSeq) return;
      this.searchMeta = r.building_filter ?? null;
      // the device's last building, once a search shows this person's hits span buildings (one more read, then kept for the session)
      const want = this.searchBuilding || pickChosen(this.searchMeta, readChosen());
      if (want !== this.searchBuilding && !this.searchBuilding) {
        this.searchBuilding = want;
        void this.runSearch(q);
        return;
      }
      this.searchResults = [...this.pageHits(q), ...r.results.filter((x) => addressOpen(routeFor(x, this.route?.path)))]; // PAGE-ACCESS-2770: nothing that would open a closed page
      this.searchIndex = r.results.length ? 0 : -1;
      this.searchOpen = true;
    } catch {
      if (seq === this.searchSeq) {
        this.searchResults = this.pageHits(q);
        this.searchOpen = true;
      }
    } finally {
      if (seq === this.searchSeq) this.searchBusy = false;
    }
  }

  /** Design A: open the search popover (the corner button, Ctrl/Cmd+K) with the input focused and, when it still holds
   * the last query, that query selected. Not inside the kiosk / Lovelace card view (no shell there), nor behind the gate. */
  /** TOPPILL-295: the search is off by default; the server says whether this user may use it (the static demo keeps its page search). */
  private searchEnabled(): boolean {
    return !isApi() || searchAllowed();
  }

  private openSearch() {
    if (this.gated || this.bare || !this.searchEnabled() || this.route?.segments[0] === 'kiosk' || this.embedded()) return;
    this.searchPanel = true;
    if (this.searchQ.trim() && this.searchResults.length) this.searchOpen = true;
    void this.updateComplete.then(() => {
      const input = this.renderRoot.querySelector<HTMLInputElement>('.searchpanel input');
      input?.focus();
      input?.select();
    });
  }

  private outsideOn = false;

  /** While the popover is open a press anywhere outside it closes it. There is no scrim: a full-screen layer under the
   * popover took every touch, so a swipe over it neither scrolled the page nor closed the popover and, on a phone, the
   * pages could no longer be scrolled after the search was opened. A TAP outside is swallowed (it only closes, it never
   * also presses what was under the finger: a power button, a card); a swipe is not, it scrolls what it started on. */
  private syncSearchOutside() {
    if (this.searchPanel === this.outsideOn) return;
    this.outsideOn = this.searchPanel;
    if (this.searchPanel) document.addEventListener('pointerdown', this.onSearchOutside, true);
    else document.removeEventListener('pointerdown', this.onSearchOutside, true);
  }

  private onSearchOutside = (e: PointerEvent) => {
    const path = e.composedPath();
    if (path.some((n) => n instanceof HTMLElement && (n.hasAttribute('data-search-panel') || n.hasAttribute('data-search-open')))) return;
    this.closeSearchPanel(false);
    const swallow = (c: Event) => {
      c.preventDefault();
      c.stopPropagation();
    };
    const stop = () => {
      window.removeEventListener('click', swallow, true);
      window.removeEventListener('pointercancel', stop, true);
    };
    window.addEventListener('click', swallow, { capture: true, once: true });
    window.addEventListener('pointercancel', stop, { capture: true, once: true }); // the browser took the touch for a scroll: no click follows
    window.setTimeout(stop, 700);
  };

  private closeSearchPanel(restoreFocus = true) {
    if (!this.searchPanel) return;
    this.searchPanel = false;
    this.closeSearch();
    if (restoreFocus) this.renderRoot.querySelector<HTMLElement>('[data-search-open]')?.focus({ preventScroll: true });
  }

  private onSearchKey(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.stopPropagation();
      this.closeSearchPanel();
      return;
    }
    if (!this.searchOpen || !this.searchResults.length) {
      if (e.key === 'Enter' && this.searchQ.trim()) void this.runSearch(this.searchQ);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      this.searchIndex = (this.searchIndex + 1) % this.searchResults.length;
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      this.searchIndex = (this.searchIndex - 1 + this.searchResults.length) % this.searchResults.length;
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const r = this.searchResults[this.searchIndex] ?? this.searchResults[0];
      if (r) this.openResult(r);
    }
  }

  private openResult(r: SearchResult) {
    this.closeSearch();
    const input = this.renderRoot.querySelector<HTMLInputElement>('.search input');
    if (input) {
      input.value = '';
      input.blur();
    }
    this.searchQ = '';
    this.searchResults = [];
    this.searchPanel = false;
    window.location.hash = `#${routeFor(r, this.route?.path)}`;
  }

  private closeSearch() {
    this.searchOpen = false;
    this.searchIndex = -1;
  }

  /** Demo-only routes land on their real counterpart once a backend is known (F1 F3 F4 F5 F6 F10). */
  private redirectDemo(route: RouteState): boolean {
    if (this.enforceHome(route)) return true;
    if (this.enforceKiosk(route)) return true;
    // routes that moved (the alarm, camera health, the alarm management): with or without a backend, query kept
    const moved = legacyRedirect(route, this.legacyAccess());
    if (moved) {
      window.location.replace(`#${moved}`);
      return true;
    }
    const target = demoRedirect(route.path, this.session.mode === 'api');
    if (!target) return false;
    window.location.replace(`#${target}`);
    return true;
  }

  /** Who is asking, for the redirects that depend on it (the device catalogue: settings for system.configure, else the map). */
  private legacyAccess(): LegacyAccess {
    return { api: this.session.mode === 'api', ready: this.session.mode !== 'loading', can: canNav, settings: this.session.mode !== 'api' || this.startResolved || this.settingsWaitOver };
  }

  /** A user whose only role is the kiosk role belongs on the wall: the shell keeps such a session there (T057).
   * The API already limits the role to map.read + video.live; this closes the navigation side. */
  private get kioskOnly(): boolean {
    const b = (this.session.me?.bindings ?? []).filter((x) => x.effect !== 'deny');
    return this.session.mode === 'api' && b.length > 0 && b.every((x) => x.role_id === 'kiosk');
  }

  /** HOME-SIMPLE-2420: a home-only person (or a wall panel of the home interface) never opens the full interface; the server refuses
   * its API areas too (services/home_interface.enforce). */
  private enforceHome(route: RouteState): boolean {
    const i = this.session.mode === 'api' ? this.session.me?.interface : null;
    if (!i?.home_only || route.segments[0] === 'home') return false;
    window.location.replace('#/home');
    return true;
  }

  private enforceKiosk(route: RouteState): boolean {
    if (!this.kioskOnly || route.segments[0] === 'kiosk' || !addressOpen('#/kiosk/all')) return false; // PAGE-ACCESS-2770: with the wall closed, his open pages are his place
    window.location.replace('#/kiosk/all');
    return true;
  }

  private get gated(): boolean {
    return this.session.mode === 'no_access' || this.session.mode === 'unauthenticated';
  }

  /** The result list of the search popover. */
  private renderResults() {
    return html`${this.searchMeta && isApi() ? html`<sw-building-filter class="sbf" data-search-building .filter=${this.searchMeta} value=${this.searchBuilding}
      @mousedown=${(e: Event) => e.preventDefault()}
      @building-change=${(e: CustomEvent<{ value: string }>) => { this.searchBuilding = e.detail.value; void this.runSearch(this.searchQ); }}></sw-building-filter>` : nothing}<div class="results" id="search-results" role="listbox" aria-label=${tr('תוצאות חיפוש')}>
      ${!isApi() && !this.searchResults.length
        ? html`<div class="empty">${tr('החיפוש עובד מול השרת (במצב הדגמה אין נתונים).')}</div>`
        : this.searchBusy && !this.searchResults.length
          ? html`<div class="empty">${tr('מחפש…')}</div>`
          : this.searchResults.length
            ? this.searchResults.map((r, i) => html`<div class="row ${i === this.searchIndex ? 'on' : ''}" role="option" aria-selected=${i === this.searchIndex} @mousedown=${(e: Event) => e.preventDefault()} @click=${() => this.openResult(r)}><sw-icon .name=${KIND_ICON[r.kind]} size=${16}></sw-icon><span class="txt"><span class="t">${r.title}</span><span class="s">${r.subtitle}</span></span><span class="kind">${KIND_LABEL[r.kind]}</span></div>`)
            : html`<div class="empty">${tr('לא נמצא דבר עבור "{q}". חדרים מופיעים רק אם סומנו "הכללה בחיפוש מרחבי"; אירועים מסוננים במרכז האירועים.', { q: this.searchQ })}</div>`}
    </div>`;
  }

  /** Design A: the floating corner - the system status dot and the search button (the popover opens under them). */
  private renderFloat(editor = false) {
    const dot = this.renderSysDot();
    const bare = this.bare;
    const canSearch = !this.gated && !bare && this.searchEnabled();
    const brand = this.brandStripOn(editor);
    if (dot === nothing && !canSearch && !brand && !bare) return nothing;
    const open = this.searchOpen && !!this.searchQ.trim();
    const incidents = addressOpen('#/investigate/incidents') ? incidentsOpen() : 0; // PAGE-ACCESS-2770
    const latest = incidentState().latest_id;
    const jumpTo = pendingJump(); // ALARM-PROCEDURE-2660 RM3: a held-back jump of this station - one tap goes
    // ALARM-FOLLOWUPS-2641: the pill's words are the shell's own (i18n/msg/shell.ts): it never waits for the incident dictionary's chunk.
    // One pill at a time: the jump pill stands in for the active one
    const jumpText = tr('אירוע חדש · מעבר');
    const activeText = incidents === 1 ? tr('אירוע פעיל') : tr('{n} אירועים פעילים', { n: incidents });
    const pill = incidents && !this.gated && jumpTo
      ? html`<button type="button" class="evpill" data-incident-pill data-incident-jump=${jumpTo} aria-label=${jumpText} title=${jumpText} @click=${() => jumpNow()}><i aria-hidden="true"></i><span>${jumpText}</span></button>`
      : incidents && !this.gated
      ? html`<a class="evpill" data-incident-pill href=${incidents === 1 && latest ? `#/investigate/incidents/${encodeURIComponent(latest)}` : '#/investigate/incidents'}
          aria-label=${incidents === 1 ? tr('אירוע פעיל - {title}', { title: incidentState().latest_title ?? '' }) : activeText}><i aria-hidden="true"></i><span>${activeText}</span></a>`
      : nothing;
    // LOGOSIDE-295: where the developer logo goes - the start of the page's top row (default) or the corner row beside the SmplWise logo.
    // LOGO-INSTALLER-2590: the installer logo has its own placement - beside the developer logo (on its side; the behaviour before 2.59)
    // or beside the SmplWise logo - and its own screens (every screen, or the home screen only: elsewhere it is not drawn at all)
    const b = brandLogo();
    const startSide = brand && b.logoSide === 'start';
    const slot = installerSlot(b.wl, isHomeRoute(this.route));
    const wlDrawn = slot !== null && installerHasLogo(b.wl);
    const companyDrawn = !!(b.files.light || b.files.dark) || (slot === 'company' && wlDrawn);
    const lead = startSide && companyDrawn; // LOGOFIX-295: no logo chosen = no (empty) row over the page
    // the element stays beside the developer logo unless it sits beside the SmplWise logo: with the profile off it draws nothing (and the row
    // keeps the spacing it always had); on an inner screen of a "sign-in and home only" profile it is hidden (no box, no gap)
    const installerLogo = html`<sw-brand kind="installer" .h=${34} .maxw=${190} ?hidden=${slot === null && b.wl.enabled} data-installer-logo data-installer-slot=${slot ?? ''}></sw-brand>`;
    const companyLogos = html`<sw-brand kind="company" .h=${34} .maxw=${190}></sw-brand>${slot === 'product' ? nothing : installerLogo}`;
    // the hairline between the pill and the SmplWise logo: only beside a company / installer logo drawn in the corner row
    const bsep = (!lead && companyDrawn) || (slot === 'product' && wlDrawn);
    return html`${lead ? html`<div class="leadbrand" data-lead-brand>${companyLogos}</div>` : nothing}<div class="float" data-float>
        <div class="cornerrow" ?data-brand-strip=${brand}>
          ${pill}
          ${this.session.mode === 'api' && !this.gated && this.session.me?.support_window_open ? html`<support-window-mark></support-window-mark>` : nothing}
          ${brand && !startSide ? companyLogos : nothing}
          ${dot === nothing && !canSearch && !bare
            ? nothing
            : html`<div class="pillrow">${this.session.mode === 'api' && !this.gated ? html`<sw-cast-pill data-cast-slot ?remote=${onRemote()}></sw-cast-pill>` : nothing}${dot}${canSearch ? html`<button type="button" data-search-open aria-label=${t('app.search')} title=${t('app.search')} aria-haspopup="dialog" aria-expanded=${this.searchPanel ? 'true' : 'false'} @click=${() => (this.searchPanel ? this.closeSearchPanel(false) : this.openSearch())}><sw-icon name="search" size=${16}></sw-icon></button>` : nothing}${bare ? this.renderLoneMe() : nothing}</div>`}
          ${brand ? html`${bsep ? html`<span class="bsep" aria-hidden="true"></span>` : nothing}${slot === 'product' ? installerLogo : nothing}<sw-brand kind="product" decorative .h=${32} data-brand-product></sw-brand>` : nothing}
        </div>
        ${this.sysPop && !this.searchPanel ? this.renderSysPop() : nothing}
        ${this.searchPanel
          ? html`<div class="searchpanel" data-search-panel role="dialog" aria-label=${tr('חיפוש')}>
              <label class="search a"><sw-icon name="search" size=${16}></sw-icon><input type="search" placeholder=${tr('חיפוש חדרים, מצלמות, קומות וישויות…')} aria-label=${t('app.search')} autocomplete="off" role="combobox" aria-expanded=${open} aria-controls="search-results" .value=${this.searchQ} @input=${this.onSearchInput} @keydown=${this.onSearchKey} @focus=${() => { if (this.searchResults.length) this.searchOpen = true; }} /></label>
              ${open ? this.renderResults() : nothing}
            </div>`
          : nothing}
      </div>`;
  }

  /** Full-screen gate for identity problems; `null` (not lit's `nothing`, which is truthy) when the app may render. */
  private renderGate() {
    const s = this.session;
    if (s.retrying) return html`<div class="gate">${this.renderRetry()}</div>`;
    if (s.mode === 'unauthenticated') {
      return html`<div class="gate"><sw-state-panel state="forbidden" heading=${tr('נדרשת כניסה למערכת')} hint=${s.error ?? ''}></sw-state-panel></div>`;
    }
    if (s.mode === 'no_access') {
      return html`<div class="gate"><sw-state-panel state="forbidden" heading=${tr('אין לך עדיין תפקיד במערכת')} hint=${tr('המשתמש {name} מזוהה במערכת, אך מנהל המערכת טרם שייך לו תפקיד והיקף. פנה למנהל המערכת.', { name: s.me?.user.display_name || s.me?.user.username || '' })}></sw-state-panel></div>${this.renderPermToast()}`;
    }
    const gate = s.me?.presence_gate;
    if (gate?.blocked) {
      // CR-027: the required-sensors policy - the server refuses everything but /me and the app's own routes until a registered
      // phone of this user reports the required sensors on; the app's native sensor screen is where that happens
      const missing = gate.missing.map((k) => SENSOR_LABEL[k] ?? k).join(', ');
      return html`<div class="gate" data-presence-gate><sw-state-panel state="forbidden" heading=${tr('נדרש להפעיל שיתוף נתונים')} hint=${tr('כדי להשתמש במערכת {from} יש להפעיל באפליקציה: {missing}. לאחר ההפעלה טענו את המסך מחדש.', { from: gate.channel === 'app' ? tr('מהאפליקציה') : '', missing })}></sw-state-panel></div>${this.renderPermToast()}`;
    }
    return null;
  }

  /** SESSION-DEMO-WS-2435: /me failed while a backend is there (a 502 while the add-on restarts) - the existing offline state, no demo
   * data and nothing granted; session.ts asks again with back-off, the button asks now. */
  private renderRetry() {
    // CR-SHELL-EXTRACT-B-2450: the first-load note reads in the interface language (it was Hebrew in every language)
    return html`<sw-state-panel state="stale" data-session-retry heading=${tr('אין חיבור לשרת')} hint=${`${this.session.error ? `${this.session.error} · ` : ''}${tr('מנסה להתחבר שוב…')}`}
      actionLabel=${tr('נסה עכשיו')} @action=${() => void loadSession()}></sw-state-panel>`;
  }

  /** T055: the notice after a permissions change (shell/permissions-notice.ts keeps its text and its 5 s timer). */
  private renderPermToast() {
    const text = this.perm.text;
    return text ? html`<div class="perm-toast" role="status" aria-live="polite" data-perm-toast>${text}</div>` : nothing;
  }

  private renderScreen() {
    const view = this.renderRoute();
    // GATE2342-B: a lazy screen whose chunk is still on its way is not rendered yet (an element upgraded in place reads its properties
    // only after connectedCallback - lazy-screens.ts waitingScreenTags); nothing is drawn in its place until it lands (as the
    // unupgraded element drew nothing), and data-shell-ready stays off meanwhile (pendingScreens)
    const waiting = waitingScreenTags(view);
    if (waiting.length) {
      for (const tag of waiting) loadScreen(tag, () => this.requestUpdate());
      return html`${this.renderPermToast()}`;
    }
    return html`${keyed(this.perm.epoch, view)}${this.renderPermToast()}`;
  }

  private renderRoute() {
    const r = this.route;
    if (!r) return nothing;
    if (this.landedDefault && this.session.mode === 'api' && !this.startResolved) return html`<sw-state-panel state="loading"></sw-state-panel>`;
    const s = r.segments;
    // SERVICEIA3-295: a service-management entry address shows nothing (no flash of the wrong page) until the settings that decide its landing page are in
    if (this.session.mode === 'api' && isTicketsEntryAddress(r) && this.legacyAccess().settings === false) return html`<sw-state-panel state="loading"></sw-state-panel>`;
    const moved = legacyRedirect(r, this.legacyAccess()); // safety net: the route handler redirects first
    if (moved) {
      queueMicrotask(() => window.location.replace(`#${moved}`));
      return html`<sw-state-panel state="loading"></sw-state-panel>`;
    }
    if (this.pageClosed(r)) return this.renderClosed(); // PAGE-ACCESS-2770: before any screen is made (its chunk is not fetched, its routes are not asked)
    if (this.session.mode === 'api') { const gap = routeMissing(r); if (gap.length) return this.renderNvrLess(blockKind(gap)); }
    // Mobile options (owner 2026-09-30, הגדרות › כללי › אפשרויות נייד): a screen that creates, edits or deletes things is not
    // offered on a phone while its option is on. A UX guard, NOT a security boundary: the server still enforces every permission.
    const guarded = routeGuardKind(s);
    if (guarded && phoneRestricted(guarded)) return this.desktopOnly(guarded, s);
    if (s[0] === 'mockup' && s[1] === 'customer-card') return html`<customer-card-mockup></customer-card-mockup>`; // CUSTOMER-CARD-2780: mockup for the owner (no menu entry)
    if (s[0] === 'styleguide' && s[1] === 'bubble' && BUBBLE_SCREENS_ENABLED) return html`<bubble-demo></bubble-demo>`; // Bubble foundation: the components' demo page (fixture)
    if (s[0] === 'styleguide') return html`<styleguide-screen></styleguide-screen>`;
    if (s[0] === 'screens') return html`<screens-index></screens-index>`;
    if (s[0] === 'kiosk' && s[1] === 'synoptic') return html`<devices-synoptic wall></devices-synoptic>`; // 2.29.0: the wall screen of the synoptic map (a separate address, no shell)
    if (s[0] === 'kiosk') return html`<kiosk-wall></kiosk-wall>`;
    switch (r.mode) {
      case 'live':
        if (s[1] === 'wall') return html`<live-wall .cameras=${r.params.get('cameras') ?? ''} .fromMap=${r.params.get('from') === 'map'} .savedView=${r.params.get('view') ?? ''}></live-wall>`;
        if (s[1] === 'views') return html`<live-views></live-views>`;
        if (s[1] === 'cameras') return html`<live-camera .cameraId=${s[2] ?? 'cam-1'}></live-camera>`;
        return this.snapshotHidden() ?? html`<live-overview></live-overview>`;
      case 'investigate':
        if (s[1] === 'playback' && s[2] === 'sync') return html`<investigate-sync></investigate-sync>`;
        if (s[1] === 'playback') return html`<investigate-playback .cameraId=${r.params.get('camera') ?? ''} .at=${r.params.get('t') ?? ''} .extraParam=${r.params.get('extra') ?? ''} .fromMap=${r.params.get('from') === 'map'}></investigate-playback>`;
        if (s[1] === 'floors') return html`<investigate-history-map .floorId=${s[2] ?? 'f0'} .at=${r.params.get('t') ?? ''} .camera=${r.params.get('camera') ?? ''}></investigate-history-map>`;
        if (s[1] === 'events' && s[2]) return html`<investigate-event-detail .eventId=${s[2]}></investigate-event-detail>`;
        if (s[1] === 'incidents') return html`<investigate-incidents .incidentId=${s[2] ? decodeSegment(s[2]) : ''} .view=${r.params.get('view') ?? ''}></investigate-incidents>`; // CR-LIVEEVENT100; ALARM-STATS-2670: the list page's view
        if (s[1] === 'events' && sensorEventsOnly() && this.session.mode === 'api') return html`<investigate-ha-events .date=${r.params.get('date') ?? ''}></investigate-ha-events>`; // NVRLESS-295: no recorder events, the sensor events list
        if (s[1] === 'events') return html`<investigate-events .cameraId=${r.params.get('camera') ?? ''} .date=${r.params.get('date') ?? ''}></investigate-events>`;
        // NN5-F1B: the review screen; with no Frigate recorder it renders the event windows itself (investigate-reviews)
        if (s[1] === 'reviews') return html`<investigate-reviews .cameraId=${r.params.get('camera') ?? ''} .date=${r.params.get('date') ?? ''}></investigate-reviews>`;
        if (s[1] === 'cases' && s[2]) return html`<investigate-case-detail .caseId=${s[2]}></investigate-case-detail>`;
        if (s[1] === 'cases') return html`<investigate-cases></investigate-cases>`;
        if (s[1] === 'exports') return html`<investigate-exports></investigate-exports>`;
        if (s[1] === 'health') return html`<system-devices></system-devices>`; // camera health (was #/system/devices)
        if (s[1] === 'search') return html`<investigate-search></investigate-search>`;
        if (s[1] === 'rules' && s[2]) return html`<investigate-rule-editor .ruleId=${s[2]}></investigate-rule-editor>`;
        if (s[1] === 'rules') return html`<investigate-rules .initialTab=${r.params.get('tab') ?? ''}></investigate-rules>`;
        return html`<investigate-playback></investigate-playback>`;
      case 'system':
        if (s[1] === 'audit' && s[2] === 'viewing') return html`<system-viewing-report></system-viewing-report>`; // VIEWING-REPORT-2640: דוח צפייה במצלמות
        if (s[1] === 'audit') return html`<system-audit></system-audit>`;
        if (s[1] === 'setup') return html`<system-setup></system-setup>`;
        if (s[1] === 'wizard') return html`<system-wizard></system-wizard>`;
        // הגדרות › מוכנות ומסירה: the readiness (CR-READY96) and the handover (SITE-HANDOVER-2640) are the two tabs of one row (SITE-HANDOVER-TABS-2640)
        if (s[1] === 'readiness') {
          return readinessTabOf(r.params.get('tab'), offeredReadinessTabs(this.session.mode === 'api', canNav)) === 'handover'
            ? html`<system-handover></system-handover>` : html`<system-readiness></system-readiness>`;
        }
        if (s[1] === 'onboarding') return html`<system-onboarding></system-onboarding>`; // DOCS-ONBOARDING-2530: תחילת עבודה (T071)
        if (s[1] === 'wiskey-validation') return html`<system-wiskey-validation></system-wiskey-validation>`; // WISKEY-LIVE-VALIDATION-2390: הגדרות › בדיקת קבלה לעמדות
        if (s[1] === 'security') return html`<system-security .sub=${s[2] ?? ''} .panelId=${r.params.get('panel') ?? ''}></system-security>`;
        if (s[1] === 'shift') return html`<system-shift></system-shift>`; // SHIFT-SCREENS-2820: הגדרות › משמרת
        if (s[1] === 'storage') return html`<system-storage></system-storage>`;
        if (s[1] === 'update') return html`<system-update></system-update>`; // הגדרות › עדכונים (CR-021, system.update)
        if (s[1] === 'schedules') return html`<system-schedules></system-schedules>`; // הגדרות › תזמונים (CR-014)
        if (s[1] === 'wall') return html`<system-wall></system-wall>`; // הגדרות › מסכי קיר (CR-030)
        if (s[1] === 'notices') return html`<system-notices .boardId=${s[2] ?? ''}></system-notices>`; // הגדרות › לוח הודעות (CR-NOTICE106)
        if (s[1] === 'tenants') return html`<system-tenants></system-tenants>`; // TENANTS-CORE-2690: הגדרות › קשרי דיירים (answers while the module is off)
        if (s[1] === 'calendars') return html`<system-calendars .route=${r}></system-calendars>`; // CALENDARS-UI-2310: הגדרות › יומנים
        if (s[1] === 'calendar-sync') return html`<system-calendar-sync></system-calendar-sync>`; // CALENDARS-UI-2310: הגדרות › חיבורי יומן
        if (s[1] === 'transit') return html`<system-transit></system-transit>`; // הגדרות › תחבורה ציבורית (BUSTIMES-295)
        if (s[1] === 'automations') return html`<system-automations></system-automations>`; // הגדרות › אוטומציות (CR-017)
        if (s[1] === 'multimedia') return html`<system-multimedia></system-multimedia>`; // הגדרות › מולטימדיה (CR-015)
        if (s[1] === 'infra') return html`<system-infra .route=${r}></system-infra>`; // הגדרות › תשתיות (CR-023)
        if (s[1] === 'fleet-report') return html`<system-fleet-report></system-fleet-report>`; // CR-FLEET215: דיווח בריאות
        if (s[1] === 'logs') return html`<system-live-logs></system-live-logs>`; // LIVE-LOGS-2610: יומן חי (system administrators)
        if (s[1] === 'unmapped') return html`<system-unmapped></system-unmapped>`; // UNMAPPED-2610: נמצא ולא ממופה
        if (s[1] === 'intercom-installer') return html`<system-intercom-installer .view=${s[2] ?? ''}></system-intercom-installer>`; // WISKEY-INSTALLER-NATIVE-2400
        if (s[1] === 'intercom-operations') return html`<system-intercom-ops .view=${s[2] ?? ''}></system-intercom-ops>`; // WISKEY-OPS-VIEWS-2400: תפעול האינטרקום
        if (s[1] === 'messaging-accounts') return html`<system-messaging-accounts></system-messaging-accounts>`; // CR-038 S5a: ערוץ ההודעות
        if (s[1] === 'tickets') return html`<system-tickets></system-tickets>`; // CR-038: the tickets module (its label is the configured name, D33)
        if (s[1] === 'entities') return html`<explore-entities></explore-entities>`; // the device catalogue, formerly the map's "התקנים" tab (system.configure only: the screen checks it too)
        if (s[1] === 'access' && s[2] === 'pages') return html`<page-access-screen .kind=${s[3] === 'role' ? 'role' : 'user'} .subjectId=${decodeSegment(s[4] ?? '')} .meId=${this.session.me?.user.id ?? ''}></page-access-screen>`; // PAGE-ACCESS-2770
        if (s[1] === 'access') return html`<system-access></system-access>`;
        if (s[1] === 'access-control') return html`<system-access-control .view=${s[2] ?? ''}></system-access-control>`; // הגדרות › בקרת כניסה (CR-036 S10, access.admin.read)
        if (s[1] === 'notifications') return html`<system-notifications .section=${r.params.get('section') ?? ''}></system-notifications>`; // CR-018: the administrator's eight sections; everyone else: the device registration
        return html`<system-diagnostics></system-diagnostics>`;
      case 'wiskey': {
        // T054/0.1.103: WisKey entry center (CR-005), now its own top-level area, not an explore sub-tab.
        // CR-005 phase 1b: the read-only activity log at #/wiskey/events and people directory at #/wiskey/people.
        // CR-005 recorded decision 2026-09-28: each of those three renders either the SMPLWISE screen or WisKey's own
        // panel embedded as-is (הגדרות › מתגי מסכי כניסה, the embed by default); WisKey's other tabs are always embedded.
        // The choice lives in the product settings, so wait for them rather than flash one screen and swap to the other.
        if (this.session.mode === 'api' && !this.startResolved) return html`<sw-state-panel state="loading"></sw-state-panel>`;
        // T054 follow-up: the whole area hidden (הגדרות › מתגי מסכי כניסה) - a direct URL lands on the same "not
        // available" panel a missing access.read permission shows (wiskey-*.ts `data-wiskey-state="no_permission"`),
        // not the embed or either SMPLWISE screen; the per-screen choice does not apply while the area is hidden.
        if (this.session.mode === 'api' && WISKEY_HIDDEN) {
          return html`<sw-page heading="WisKey"><sw-state-panel data-wiskey-state="hidden" state="forbidden" heading=${tr('אזור WisKey מוסתר')} hint=${tr('מנהל המערכת הסתיר את אזור WisKey עבור כל המשתמשים, בהגדרות ‹ מתגי מסכי כניסה. אפשר להציג אותו מחדש שם.')}></sw-state-panel></sw-page>`;
        }
        // SHAREDID-293: "גישת חוץ" - an Arx-only screen under the access-control area (owner decision 6: or under service management)
        if (s[1] === 'external') return html`<access-external-screen .route=${r}></access-external-screen>`;
        if (s[1] === 'door-windows') return html`<door-windows-screen .route=${r}></door-windows-screen>`; // CR-039 DOORWIN-295 (off by default)
        if (s[1] === 'profiles') return html`<wiskey-profiles-screen .route=${r}></wiskey-profiles-screen>`; // WISKEY-PROFILES-EDIT-2390: קבוצות ושדות (the server checks people.manage at installation scope)
        // WISKEY-CONFLICTS-2400: conflicts and fleet alerts acted on in Arx (an Arx-only screen, never the embed; the server checks the rights)
        if (s[1] === 'conflicts' || s[1] === 'alerts') return html`<wiskey-triage .route=${r}></wiskey-triage>`;
        if (s[1] === 'access-diag') return html`<wiskey-access-diag .route=${r}></wiskey-access-diag>`; // WISKEY-ACCESS-DIAG-2400: אבחון הרשאות (the server checks access.read at installation scope)
        const w = wiskeyRoute(r, this.session.mode === 'api');
        // one call site: switching embedded tabs keeps the loaded frame (embed API v1: a wiskey:navigate message)
        if (w.kind === 'embed') return html`<wiskey-embed .tab=${w.tab} .tool=${w.tool ?? ''}></wiskey-embed>`;
        if (w.screen === 'events') return html`<wiskey-events></wiskey-events>`;
        if (w.screen === 'people') return html`<wiskey-people></wiskey-people>`;
        if (w.screen === 'stations') return html`<wiskey-stations></wiskey-stations>`; // CR-036 S6: "תחנות ודלתות", behind access.ui.stations
        if (w.screen === 'schedules') return html`<wiskey-schedules></wiskey-schedules>`; // CR-036 S9: "לוחות זמנים" (read only), behind access.ui.schedules
        return html`<wiskey-overview></wiskey-overview>`;
      }
      case 'security': {
        // CR-010: #/security/alarm is the alarm section again (0.1.147) - the same screen as הגדרות › אבטחה › אזעקה; a link
        // to it on a system without a panel shows the screen's own "no alarm panel" state, never a blank page.
        // #/security itself opens the section this browser used last (לייב by default).
        if (s[1] === 'alarm') return html`<security-alarm .panelId=${r.params.get('panel') ?? ''}></security-alarm>`;
        if (this.session.mode === 'loading') return html`<sw-state-panel state="loading"></sw-state-panel>`;
        // ui.tabs decides which section and page open first: wait for the product settings (as the start screen does)
        if (this.session.mode === 'api' && !this.startResolved) return html`<sw-state-panel state="loading"></sw-state-panel>`;
        const target = securityTarget(this.session.mode === 'api', canNav);
        queueMicrotask(() => window.location.replace(target));
        return html`<sw-state-panel state="loading"></sw-state-panel>`;
      }
      case 'devices':
        // CR-007 slice 1: the read-only electricity / device control area - the building tree and one area's cards.
        if (s[1] === 'areas' && s[2]) return html`<devices-area .areaId=${decodeSegment(s[2])}></devices-area>`;
        // CR-014: "תזמונים", the second tab of the home area. The list, its drawer (#/devices/schedules/<id>), the trash
        // and the review are one element (it reads the address itself); the editor is a screen of its own (registered by
        // screens/schedule-editor), and `new` / `trash` / `review` are not schedule ids (the component's ids are 6-hex).
        if (s[1] === 'schedules' && s[3] === 'edit') {
          return html`<schedule-editor .scheduleId=${s[2] === 'new' ? '' : decodeSegment(s[2] ?? '')} .template=${r.params.get('template') ?? ''} .preset=${r.params.get('preset') ?? ''}></schedule-editor>`;
        }
        // 0.1.154: the schedules are the first segment of "קברניט"; the address stays #/devices/schedules (old links, notifications and the
        // guide keep working) and the screen draws the segment strip itself, from what this user is offered
        if (s[1] === 'schedules') return html`<devices-schedules .kavarnit=${kavarnitSegments(this.session.mode === 'api', canNav)}></devices-schedules>`;
        // CR-017: "אוטומציות" - the list (automations, scenes, scripts), its drawer, the trash AND the editors are one element that reads the address itself:
        // the routes `.../<id>/edit` and `.../new/edit?kind=&template=` open S4's editor sheet (<automation-builder> / <script-editor> / <scene-editor>) over
        // the list, which stays mounted underneath (closing the sheet returns to the item's drawer or the list without a reload).
        if (s[1] === 'synoptic') return html`<devices-synoptic></devices-synoptic>`; // 2.29.0: ראשי › מפה סינופטית
        if (s[1] === 'notices') return html`<devices-notices></devices-notices>`; // CR-NOTICE106: לוח הודעות (the screen checks the module and the rights)
        if (s[1] === 'calendars') return html`<calendars-page .route=${r}></calendars-page>`; // CALENDARS-UI-2310: יומנים as a tab of the home area
        if (s[1] === 'announce') return html`<devices-announce></devices-announce>`; // ANNOUNCE-295: הכרזות (the screen checks the right and the switch)
        if (s[1] === 'automations') return html`<devices-automations .kavarnit=${kavarnitSegments(this.session.mode === 'api', canNav)}></devices-automations>`;
        return html`<devices-building></devices-building>`;
      case 'infra':
        // CR-031: #/infra/generator/<live|charts|alerts|history>[/<alert id>]
        if (s[1] === 'generator') return html`<infra-generator .route=${r}></infra-generator>`;
        if (s[1] === 'elevators') return html`<infra-elevators .route=${r}></infra-elevators>`; // CR-INFRA-ELEVATORS
        if (s[1] === 'temperature') return html`<infra-temperature .route=${r}></infra-temperature>`; // CR-INFRA-TEMPERATURE 2.9.1 (#/infra/temperature[/log])
        // CR-WATER78: #/infra/water/<meters|usage|alerts|accounts|bills|customers|settings>[/...]; a bare #/infra/water opens its first page
        if (s[1] === 'water') {
          if (!s[2]) {
            const entry = this.session.mode === 'api' ? infraEntryHref('water', canNav) : null;
            queueMicrotask(() => window.location.replace(entry ?? '#/infra/water/meters'));
          }
          return html`<infra-water .route=${r}></infra-water>`;
        }
        // CR-023: #/infra/electricity/<page> (meters, accounts, bills, customers); #/infra opens the meters page
        // TABSET-293: once the owner ordered them (ui.tabs), a bare #/infra opens the area's first visible tab and a bare #/infra/electricity its first configured page (ui.tabs)
        if (!s[1] || s[1] !== 'electricity' || !s[2]) {
          const api = this.session.mode === 'api';
          const target = s[1] === 'electricity' ? (api ? infraEntryHref('electricity', canNav) : null) : api && isSectionConfigured('infra') ? visibleTabs(AREA_TABS.infra, api, canNav)[0]?.href : null;
          queueMicrotask(() => window.location.replace(target ?? '#/infra/electricity/meters'));
        }
        return html`<infra-electricity .route=${r}></infra-electricity>`;
      case 'shift':
        // SHIFT-SCREENS-2820: what happens now, the plan, the people. Without a team the first page is the summary of SHIFT-HANDOVER-2640
        return s[1] === 'board' ? html`<shift-board></shift-board>` : s[1] === 'team' ? html`<shift-team></shift-team>`
          : (shiftAccess()?.teams || shiftNeedsTeam()) && r.params.get('view') !== 'full' ? html`<shift-now></shift-now>` : html`<live-shift></live-shift>`;
      case 'calendars':
        // CALENDARS-UI-2310: the rail entry's address; the screen checks the module and the rights itself
        return html`<calendars-page .route=${r}></calendars-page>`;
      case 'tenants':
        // TENANTS-BOARD-2690: the notice board tab - the board's own screen, drawn exactly as at #/devices/notices (which redirects here while the module is on)
        if (s[1] === 'board') return html`<devices-notices></devices-notices>`;
        // TENANTS-CORE-2690: #/tenants/<section> - the category's screens (tenants/shell.ts TENANTS_SCREENS)
        return html`<tenants-index .route=${r}></tenants-index>`;
      case 'tickets':
        // CR-038: #/tickets/<id> is a ticket on the full screen (D18); #/tickets/<mine|department|all> the list with its drawer (?t=) and the
        // create form (?new=1). #/tickets opens this user's first visible scope tab. The screens answer "the module is off" themselves.
        if (isTicketId(s[1])) return keyed(s[1], html`<tickets-detail .ticketId=${s[1]}></tickets-detail>`);
        if (s[1] === 'reports') return s[2] === 'doors' ? html`<insights-doors></insights-doors>` : s[2] === 'waste' ? html`<insights-waste></insights-waste>` : html`<infra-report .route=${r}></infra-report>`; // CR-INSIGHT215
        if (s[1] === 'recordings') return html`<reports-recordings></reports-recordings>`; // REPORTS-ACCESS-2660
        if (s[1] === 'maintenance') return html`<tickets-maintenance .route=${r}></tickets-maintenance>`; // CR-MAINT215 slice 2 (answers while the tickets module is off)
        if (s[1] === 'overview') {
          void import('../screens/tickets-overview'); // MGRDASH: the manager overview, a lazy chunk of its own (the element upgrades when it lands)
          return html`<tickets-overview .route=${r}></tickets-overview>`;
        }
        if (s[1] === 'board') return html`<tickets-board .route=${r}></tickets-board>`; // CR-038 slice 6: the manager board (13.5)
        if (s[1] === 'handlers') return html`<tickets-handlers></tickets-handlers>`; // owner 2026-10-14: handlers, employees, vendors, contacts
        if (s[1] === 'accounts') return html`<tickets-vendor-accounts></tickets-vendor-accounts>`; // TK258: the vendors account
        if (s[1] === 'rfqs') return html`<tickets-rfqs .route=${r}></tickets-rfqs>`; // TKRFQ2: requests for quotation (list, board, comparison, new)
        if (s[1] === 'external') return html`<access-external-screen .route=${r}></access-external-screen>`; // SHAREDID-293 (owner decision 6)
        if (!s[1] || !['mine', 'department', 'all'].includes(s[1])) {
          const first = visibleTabs(AREA_TABS.tickets, this.session.mode === 'api', canNav)[0]?.href ?? '#/tickets/mine';
          queueMicrotask(() => window.location.replace(first));
        }
        return html`<tickets-list .route=${r}></tickets-list>`;
      case 'multimedia':
        // CR-015 / CR-016: the screens page, the players page and the groups page (`?player=<key>` opens a player's panel)
        if (s[1] === 'players') return html`<multimedia-players .playerKey=${r.params.get('player') ?? ''}></multimedia-players>`;
        if (s[1] === 'cast') return html`<cast-my-screens></cast-my-screens>`; // CR-028: "המסכים שלי לשידור" (linked from the picker)
        if (s[1] === 'groups') return html`<multimedia-groups .playerKey=${r.params.get('player') ?? ''}></multimedia-groups>`;
        return html`<multimedia-screens .remoteKey=${r.params.get('remote') ?? ''}></multimedia-screens>`;
      case 'explore':
      default: {
        if (s[1] === 'sites') return html`<explore-sites></explore-sites>`;
        if (s[1] === 'presence') return html`<explore-presence></explore-presence>`; // WHOIN034-295: "מי במבנה" (presence.view; the screen checks it too)
        if (s[1] === 'buildings') return html`<explore-floors .buildingId=${s[2] ?? 'bld-a'}></explore-floors>`;
        if (s[1] === 'entities') return html`<sw-state-panel state="loading"></sw-state-panel>`; // legacyRedirect decides once the session is known
        if (s[1] === 'floors' && s[3] === 'import') return html`<explore-plan-import .floorId=${s[2]}></explore-plan-import>`;
        if (s[1] === 'floors' && s[3] === 'wizard') return keyed(s[2], html`<plan-wizard-screen .floorId=${s[2]} .demoStep=${Number(r.params.get('step') ?? 0) || 0} .demoResume=${r.params.get('resume') === '1'}></plan-wizard-screen>`); // PLAN3D-R28-WIZARD-2433 (resume: 2434)
        if (s[1] === 'floors' && s[3] === 'edit') return keyed(s[2], html`<explore-plan-editor .floorId=${s[2]} .presetEntity=${r.params.get('entity') ?? ''} .presetCandidates=${r.params.get('candidates') ?? ''} .presetZone=${r.params.get('zone') ?? ''}></explore-plan-editor>`); // keyed: another floor is another editor (CR-009 section 14 jump)
        const floorId = s[1] === 'floors' && s[2] ? s[2] : 'f0';
        const screenState = (r.params.get('state') ?? 'ready') as 'ready';
        const focus = r.params.get('focus') ?? '';
        return html`<explore-floor-map .floorId=${floorId} .screenState=${screenState} .focusZone=${r.params.get('zone') ?? ''} .focusCamera=${r.params.get('camera') ?? ''} .focusEntity=${r.params.get('entity') ?? ''} .focusObject=${focus.startsWith('object:') ? focus.slice('object:'.length) : ''} .picksParam=${r.params.get('picks') ?? ''}></explore-floor-map>`;
      }
    }
  }

  /** The phone's answer to #/explore/floors/<id>/edit and /import: a short clean state and a way back to the map (viewing, layers, tools
   * and the read-only map stay fully available on a phone). */
  private desktopOnly(kind: MobileKind, s: readonly string[]) {
    const floorId = kind === 'structure' ? s[2] : undefined;
    const back = floorId ? `#/explore/floors/${encodeURIComponent(floorId)}` : kind === 'structure' ? '#/explore/sites' : '#/system/diagnostics';
    const label = floorId ? tr('חזרה למפת הקומה') : kind === 'structure' ? tr('חזרה לאתרים') : tr('חזרה להגדרות');
    return html`<div data-desktop-only=${kind}>
      <sw-state-panel state="empty" heading=${kind === 'structure' ? STRUCTURE_DESKTOP_ONLY : DESKTOP_ONLY} hint="">
        <div style="margin-block-start:10px"><sw-button variant="primary" size="lg" icon="chevron" data-desktop-only-back @click=${() => { window.location.hash = back; }}>${label}</sw-button></div>
      </sw-state-panel>
    </div>`;
  }

  /** ui.security_snapshot off: the live overview ("תמונת מצב") sends its address to the next live page this user sees
   * (a bookmark keeps working); null when it is shown, or when there is no other live page to go to. */
  private snapshotHidden() {
    if (this.session.mode !== 'api') return null;
    if (!this.startResolved) return html`<sw-state-panel state="loading"></sw-state-panel>`; // the settings decide
    const target = liveOverviewTarget(true, canNav);
    if (!target) return null;
    queueMicrotask(() => window.location.replace(target));
    return html`<sw-state-panel state="loading"></sw-state-panel>`;
  }

  /** PAGE-ACCESS-2770: the address belongs to a page that is closed to this person (shell/page-gate.ts). */
  private pageClosed(r = this.route): boolean {
    return this.session.mode === 'api' && !!r && !addressOpen(`#${r.path}${r.params.toString() ? `?${r.params.toString()}` : ''}`);
  }

  /** CALL-ON-WALL-KIOSK-2830: this kiosk address draws <kiosk-wall>, which holds the call card itself (under its header). Every other thing a kiosk
   * address can draw - the synoptic map, a closed page, a site without a recorder, the retry note - gets the card from here (the order of renderRoute). */
  private get kioskWallDrawn(): boolean {
    const r = this.route;
    if (r?.segments[0] !== 'kiosk' || r.segments[1] === 'synoptic' || this.session.retrying || this.pageClosed(r)) return false;
    return this.session.mode !== 'api' || !routeMissing(r).length;
  }

  /** What a closed address answers: the words of the page access screen's own preview, and the way to the person's home page. */
  private renderClosed() {
    const home = this.session.me?.interface?.home_only ? null : homeTarget(true, canNav, this.navOrder);
    return html`<div class="closedpage" data-page-closed><sw-state-panel state="forbidden" icon="lock" heading=${tr('הדף הזה לא פתוח לך')} hint=${tr('צריכים אותו? פנו למנהל המערכת.')}
      actionLabel=${home ? tr('לדף הבית שלי') : ''} @action=${() => (window.location.hash = home ?? '')}></sw-state-panel></div>`;
  }

  /** One open page needs no menu: no rail, no bottom bar, no tabs, no search; the person himself moves to the corner. */
  private get bare(): boolean {
    return !this.gated && onePageOnly(this.session.mode === 'api', canNav, this.navOrder);
  }

  /** NVR-less mode: a URL of an NVR area (a bookmark, an old link, the Lovelace card) lands here instead of a screen that
   * would only fail. Inside the Lovelace card (embed=1) the card degrades to the map, its only view that needs no NVR. */
  private renderNvrLess(kind: BlockKind = 'no_nvr') {
    if (this.embedded()) return html`<explore-floor-map .floorId=${'f0'} .screenState=${'ready'}></explore-floor-map>`;
    const toSetup = can('system.configure') && addressOpen('#/system/setup') ? tr('לחיבורים') : ''; // PAGE-ACCESS-2770: no way to a page that is not his
    // NN1: a recorder installation without its media server is not a supported installation (owner decision D2): say so, in operator words
    if (kind === 'no_media') return html`<sw-page heading=${tr('וידאו אינו זמין')}><sw-state-panel icon="camera" data-capability-panel="no_media" state="empty" heading=${tr('האזור הזה דורש שרת מדיה')} hint=${UNSUPPORTED_NVR_WITHOUT_GO2RTC} actionLabel=${toSetup} @action=${() => (window.location.hash = '#/system/setup')}></sw-state-panel></sw-page>`;
    // CR-022: the NVR connection lives in Arx settings now (מערכת › חיבורים); only a holder of system.configure is offered the way there
    return html`<sw-page heading=${tr('מצב ללא NVR')}><sw-state-panel icon="camera" data-nvr-less data-capability-panel="no_nvr" state="empty" heading=${tr('האזור הזה דורש NVR')}
      hint=${nvrLessHint(this.session.capabilities.cameras_available)}
      actionLabel=${toSetup} @action=${() => (window.location.hash = '#/system/setup')}></sw-state-panel></sw-page>`;
  }

  // ---- CR-013: the user (avatar) as the navigation's last item, its menu and the tab order ----

  private get userName(): string {
    const me = this.session.me;
    return me?.user.display_name || me?.user.username || (this.session.mode === 'demo' ? 'יוני' : ''); // i18n-keep: demo data: invented names, as the api demo stores
  }

  private get userRole(): string {
    const me = this.session.me;
    return me?.bindings[0]?.role_name ?? (this.session.mode === 'demo' ? 'מנהל מערכת' : this.session.mode === 'loading' ? '' : tr('ללא שיוך')); // i18n-keep: demo data: invented names, as the api demo stores
  }

  /** The avatar's accessible name: who, and the open alerts (the red dot says it visually). */
  private userLabel(): string {
    const s = this.notify.summary;
    // CR-018: the center's numbers (unread, open critical) when `/notifications/summary` answers, the open rule alerts of today's poll otherwise
    if (s) {
      const t = badgeLabel(this.badge(), s.open_critical);
      return `${tr('תפריט המשתמש')}${this.userName ? ` · ${this.userName}` : ''}${t ? ` · ${t}` : ''}`;
    }
    const n = this.notify.alertCount ?? 0;
    return `${tr('תפריט המשתמש')}${this.userName ? ` · ${this.userName}` : ''}${n ? ` · ${openAlertsText(n)}` : ''}`;
  }

  /** The avatar's dot and the menu chip (CR-018): see `badgeOf` (shell/notify-wiring.ts). */
  private badge() {
    return this.notify.badge(this.gated);
  }

  /** The numbers behind the red dot and the menu's chip. CR-018: `/notifications/summary` (unread, open critical), refreshed by the live events of `/me/ws`
   * and by this poll as the fallback; when it does not answer (an older backend) the rule-alert count stands in: the server's `unacked`, the open alerts in
   * this user's scope (routers/rules.py filters by camera scope), null = this user may not read alerts. Never inside the kiosk or the Lovelace card view:
   * they have no user menu. CR-SHELL-EXTRACT-2440: the reading itself is ShellNotify.poll. */
  private pollAlerts() {
    return this.notify.poll(this.session.mode, this.route?.segments[0] === 'kiosk' || this.embedded());
  }

  // ---- the notification center (CR-018) ----

  private openPendingCenter() {
    if (this.notify.takePending(this.session.mode)) this.openCenter();
  }

  private openCenter() {
    // the menu hands over to the center: its history entry (the phone sheet's) now stands for the center
    this.closeMenu(false, false);
    this.orderOpen = false;
    this.notify.show();
    this.overlay.push();
  }

  private closeCenter() {
    if (!this.notify.hide()) return;
    this.overlay.pop();
    this.menuTrigger?.focus({ preventScroll: true });
  }

  // ---- overlays and the Back button (review M4): while the phone sheet or the tab-order dialog is open, one history
  // entry (same address) stands for it, so Back closes the overlay instead of leaving the screen underneath.
  // CR-SHELL-EXTRACT-B-2450: the entry, the run that waits for its popstate and the popstate listener live in
  // shell/overlay-history.ts (NavOverlay); the shell says which overlays close on Back. ----

  private overlay = new NavOverlay(this, {
    history: window.history,
    target: window,
    onBack: () => {
      this.orderOpen = false;
      this.moreOpen = false;
      this.notify.dismiss();
      this.closeMenu(true, false);
    },
  });

  /** The overlays a menu item leaves: the menu (its entry is dropped by NavOverlay.leave), the tab-order dialog, the center. */
  private dismissOverlays() {
    this.closeMenu(false, false);
    this.orderOpen = false;
    this.moreOpen = false;
    this.notify.dismiss();
  }

  /** A menu item's navigation: close the overlay, drop its history entry first (Back then returns to the screen the
   * user was on, not to a duplicate of it), then go. */
  private navigateFromOverlay(href: string) {
    if (href === '#/home') void put('me/interface', { interface: 'home' }).catch(() => undefined); // HOME-SIMPLE-2420: the choice is remembered for the next visit
    this.dismissOverlays();
    this.overlay.leave(() => (window.location.hash = href));
  }

  /** A menu item that acts on the screen instead of leaving it (a screen's edit mode): the same order as a navigation -
   * close the menu, drop its history entry (Back then still means "leave the screen"), then run. */
  private runFromOverlay(run: () => void) {
    this.dismissOverlays();
    this.overlay.leave(run);
  }

  private openMenu(from: HTMLElement | null) {
    this.menuTrigger = from;
    this.menuOpen = true;
    if (this.phone) this.overlay.push();
    void this.pollAlerts();
    void refreshUpdateMarker();
  }

  private closeMenu(restoreFocus = true, dropEntry = true) {
    if (!this.menuOpen) return;
    this.menuOpen = false;
    if (dropEntry) this.overlay.pop();
    if (restoreFocus) this.menuTrigger?.focus({ preventScroll: true });
  }

  private renderMe(where: 'rail' | 'bottom') {
    const n = this.badge().dot ? 1 : 0;
    const first = this.userName.split(/\s+/)[0] || tr('חשבון');
    // review M6: the settings (#/system/...) are reached from here, so the avatar is the active item there
    const here = areaOf(this.route) === 'system';
    // A11Y-AUDIT-2490 (owner N50): the avatar's initials are a picture of the name, not its text - drawn by CSS (sw-avatar decorative)
    // and hidden from screen readers, so the key's visible text is the first name, which its label (תפריט המשתמש · <name>) contains
    // (WCAG 2.5.3 label in name; axe reads the on-screen text nodes, aria-hidden alone does not take them out)
    return html`<button type="button" class=${classMap({ me: true, [where]: true, open: this.menuOpen, active: here })} ?data-profile-menu=${where === 'rail'} ?data-nav-me=${where === 'bottom'} data-has-alerts=${n ? 'true' : 'false'}
      aria-current=${here ? 'page' : 'false'} aria-haspopup="dialog" aria-expanded=${this.menuOpen ? 'true' : 'false'} aria-label=${this.userLabel()} title=${this.userLabel()}
      @click=${(e: Event) => (this.menuOpen ? this.closeMenu(false) : this.openMenu(e.currentTarget as HTMLElement))}>
      <span class="ic" aria-hidden="true"><span class="av"><sw-avatar decorative name=${this.userName} size=${where === 'rail' ? this.nav.avatar : this.nav.pAvatar}></sw-avatar>${n ? html`<i class="dot" data-alert-dot aria-hidden="true"></i>` : nothing}</span></span><span class="lbl">${first}</span>
    </button>`;
  }

  /** PAGE-ACCESS-2770: the person without a rail or a bottom bar (one open page): the same avatar, in the corner's pill. */
  private renderLoneMe() {
    return html`<button type="button" class="loneme" data-lone-me aria-haspopup="dialog" aria-expanded=${this.menuOpen ? 'true' : 'false'} aria-label=${this.userLabel()} title=${this.userLabel()}
      @click=${(e: Event) => (this.menuOpen ? this.closeMenu(false) : this.openMenu(e.currentTarget as HTMLElement))}><sw-avatar decorative name=${this.userName} size=${26}></sw-avatar></button>`;
  }

  /** The status pills of the old phone top bar (demo data, the setup progress), now in the user menu's header on the
   * phone (sw-user-menu shows the slot there only). The system health is the corner dot on every width. */
  private renderMenuPills() {
    // only while the phone sheet is open: on a wide screen the setup progress is the hint under the tab row
    if (!this.menuOpen || !this.phone) return nothing;
    const h = this.setupHint;
    return html`<span slot="pills" class="menu-pills">
      ${this.session.mode === 'demo' ? html`<sw-badge kind="neutral" label=${tr('נתוני הדגמה')} data-demo-pill></sw-badge>` : nothing}
      ${this.onboardingRow
        ? html`<a class="setup-pill" href=${ONBOARDING_HREF} data-onboarding-pill @click=${(e: Event) => { e.preventDefault(); this.navigateFromOverlay(ONBOARDING_HREF); }}><sw-icon name="info" size=${14}></sw-icon>${tr('תחילת עבודה')}</a>`
        : nothing}
      ${h && !this.onboardingRow ? html`<a class="setup-pill" href="#/system/wizard" data-setup-pill @click=${(e: Event) => { e.preventDefault(); this.navigateFromOverlay('#/system/wizard'); }}><sw-icon name="info" size=${14}></sw-icon>${SETUP_HINT_TEXT.title} · ${h.done}/${h.total}</a>` : nothing}
    </span>`;
  }

  /** "עריכת המסך הראשי": the same people who may edit the home screen's layout - devices-layout.ts `canEdit` (a backend
   * answers and the user holds system.configure at the installation) - and only while the home area is in their navigation.
   * Like every screen-level edit item (shell/screen-edit.ts) it is offered only on its own screen: the home (isHomeRoute),
   * not on the wall, the maps or an area (owner 2026-09-30). */
  private canEditHome(): boolean {
    return !this.gated && isHomeRoute(this.route) && isApi() && can('system.configure') && !phoneRestricted('layout_editor') && addressOpen('#/devices/building') && visibleAreas(true, canNav, this.navOrder).some((a) => a.id === 'devices');
  }

  private renderUserMenu() {
    const api = this.session.mode === 'api';
    const settings = this.gated ? null : settingsEntry(api, canNav);
    const noTabs = this.gated || !visibleAreas(api, canNav, this.navOrder).length;
    const badge = this.badge();
    return html`<sw-user-menu .open=${this.menuOpen} .name=${this.userName} .role=${this.userRole} .api=${api} .gated=${noTabs} .alerts=${badge.item ? badge.count : null}
        .notifyCenter=${!!this.notify.summary} .alertsHot=${badge.dot} @open-notifications=${() => this.openCenter()}
        .settingsHref=${settings?.href ?? ''} .updateHref=${!this.gated && api && this.updateMark && tabAllowed(UPDATE_HREF, canNav) ? UPDATE_HREF : ''} .restartHref=${!this.gated && api && this.restartMark && tabAllowed(UPDATE_HREF, canNav) ? UPDATE_HREF : ''} .editHomeHref=${this.canEditHome() ? '#/devices/building?edit=1' : ''}
        .homeHref=${!this.gated && api && this.session.me?.interface?.may_switch && addressOpen('#/home') ? '#/home' : ''} ?corner=${this.bare}
        .screenEdits=${this.gated ? [] : screenEdits().map((a) => ({ id: a.id, label: a.label, icon: a.icon ?? 'edit' }))}
        .screenViews=${this.gated ? [] : screenViews()}
        @screen-view=${(e: CustomEvent<{ id: string; value: string }>) => findScreenView(e.detail.id)?.set(e.detail.value)}
        @screen-edit=${(e: CustomEvent<{ id: string }>) => { const a = findScreenEdit(e.detail.id); if (a) this.runFromOverlay(() => a.run()); }}
        @close=${() => this.closeMenu()} @navigate=${(e: CustomEvent<{ href: string }>) => this.navigateFromOverlay(e.detail.href)} @nav-order=${() => {
          // the sheet hands over to the dialog: its history entry now stands for the dialog
          this.closeMenu(false, false);
          this.orderOpen = true;
          this.overlay.push();
        }}>${this.renderMenuPills()}</sw-user-menu>
      <sw-nav-order .open=${this.orderOpen} .tabs=${visibleAreas(api, canNav, this.navOrder).filter((a) => a.id !== 'notices' && a.id !== 'calendars' && a.id !== 'tenants') /* NOTICEADD-295: follows מולטימדיה, not movable (TENANTS-CORE-2690: nor the category in its place); CALENDARS-UI-2310: follows ראשי */} .order=${[...this.navOrder]}
        .onSave=${(o: string[]) => saveNavOrder(o)} .onReset=${() => resetNavOrder()}
        @close=${() => {
          if (!this.orderOpen) return;
          this.orderOpen = false;
          this.overlay.pop();
          this.menuTrigger?.focus({ preventScroll: true });
        }}></sw-nav-order>
      ${this.gated ? nothing : html`<notify-center .open=${this.notify.open} .focusId=${this.notify.focusId} .confirmDoor=${this.notify.confirmDoor}
        @close=${() => this.closeCenter()} @navigate=${(e: CustomEvent<{ href: string }>) => this.navigateFromOverlay(e.detail.href)}></notify-center>`}${this.gated ? nothing : html`<device-activity></device-activity>`}`;
  }

  private renderA() {
    const area = areaOf(this.route);
    const api = this.session.mode === 'api';
    // CR-010: in the security area the tab row shows the current SECTION's pages; the sections themselves are the
    // segmented control at the head of the page (renderSections) - on the phone, the sticky row above the tab row (CR-013)
    const section = area === 'security' ? sectionOf(this.route) : null;
    const bare = this.bare; // PAGE-ACCESS-2770: one open page - no menu at all
    const tabs = bare ? [] : section ? visibleTabs(SECTION_TABS[section], api, canNav) : area && area !== 'security' ? visibleTabs(AREA_TABS[area], api, canNav) : [];
    // the plan editors' and the schedule editor's routes, and the home layout editor (`?edit=1`, CR-014): no tab row
    const editor = this.route?.segments[3] === 'edit' || this.route?.segments[3] === 'import' || isHomeEditRoute(this.route) || isMultimediaEditRoute(this.route) || (this.route?.mode === 'devices' && this.route.segments[1] === 'automations' && this.route.segments[this.route.segments.length - 1] === 'edit'); // CR-017: the builder (scripts/<id>/edit is one segment deeper)
    const areas = visibleAreas(api, canNav, this.navOrder);
    const { bar, more } = splitBar(areas, mobileOptions().menu_one_row); // SHIFT-NAV-2820: the phone's bottom menu
    const slots = bar.length + (more.length ? 1 : 0);
    const showSections = area === 'security' && !this.gated && !bare;
    // 0.1.148: the look of this row (pill / underline / compact underline) is the installation's choice per hierarchy level,
    // overridable per section (הגדרות › כללי › לשוניות) - one helper for every row (nav.ts tabStyleOf)
    const rowStyle = tabStyleOf(areaRowSection(area, section));
    // 0.1.153: tabs (default) / hybrid / dropdown for this area's group (הגדרות › כללי › לשוניות; every width since 0.1.157, tabModeOf)
    const rowMode = this.rowModeProps(area, rowStyle);
    return html`
      ${bare ? nothing : html`<nav class="rail" aria-label=${tr('ניווט ראשי')}>
        <span class="brand-tile" aria-hidden="true" data-brand-tile ?data-demo=${this.session.me?.demo?.active === true}><sw-brand kind="product" mark decorative .h=${15} .maxw=${38} .previewSize=${'m'} .scheme=${this.skin === 'domus' || this.skin === 'crystal' ? 'dark' : 'auto'}></sw-brand></span>
        ${areas.map(
          (n) => html`<a class=${classMap({ item: true, a: true, active: area === n.id })} href=${n.href} title=${n.label} aria-label=${n.label} aria-current=${area === n.id ? 'page' : 'false'} data-nav=${n.id}>
            <sw-icon .name=${n.icon} size=${this.nav.icon}></sw-icon><span>${n.label}</span>${this.areaCount(n.id)}
          </a>`,
        )}
        <div class="grow"></div>
        ${this.renderMe('rail')}
      </nav>`}
      ${this.renderFloat(editor)}
      ${this.renderSysBanner()}
      <main @scroll=${this.onMainScroll}>
        <sw-demo-banner></sw-demo-banner>
        ${this.renderHomeBrand(editor)}
        ${this.renderSetupHint()}
        ${this.embedded() || this.gated || this.session.mode !== 'api' ? nothing : html`<nvr-restart-banner></nvr-restart-banner>`}
        ${this.renderBridgeKeyNotice(area, editor)}
        ${this.renderGate() || html`
          ${bare ? nothing : this.renderChrome(section, tabs, editor, rowMode, rowStyle, showSections)}
          <div class="screen" ?data-settings=${this.settingsNav(area, editor)}>${this.settingsNav(area, editor) ? this.renderSettingsNav() : nothing}${this.session.mode === 'loading' ? nothing : this.renderScreen()}</div>`}
      </main>
      ${bare
        ? nothing
        : this.skin === 'bubble'
        ? html`<nav class=${classMap({ bottom: true, dock: true, crowded: slots >= 6 })} aria-label=${tr('ניווט ראשי')} data-dock>
            <div class="stack">
              ${bar.map((n) => html`<a class=${classMap({ active: area === n.id })} href=${n.href} aria-label=${n.label} aria-current=${area === n.id ? 'page' : 'false'} data-nav=${n.id}><span class="ic"><sw-icon .name=${n.icon} size=${this.nav.pIcon}></sw-icon></span><span class="lbl">${n.label}</span>${this.areaCount(n.id)}</a>`)}
              ${more.length ? this.renderMoreKey(more, area) : nothing}${this.renderMe('bottom')}
            </div>
            ${addressOpen('#/devices/building') ? html`<button type="button" class="fab" aria-label=${tr('בחירת אזור')} aria-haspopup="dialog" aria-expanded=${this.pickerOpen ? 'true' : 'false'} data-area-picker @click=${() => void this.openPicker()}><sw-icon name="home" size=${24}></sw-icon></button>` : nothing}
          </nav>
          ${this.renderPicker()}`
        : html`<nav class=${classMap({ bottom: true, crowded: slots >= 6 })} aria-label=${tr('ניווט ראשי')}>
            ${bar.map((n) => html`<a class=${classMap({ active: area === n.id })} href=${n.href} aria-label=${n.label} aria-current=${area === n.id ? 'page' : 'false'} data-nav=${n.id}><span class="ic"><sw-icon .name=${n.icon} size=${this.nav.pIcon}></sw-icon></span><span class="lbl">${n.label}</span>${this.areaCount(n.id)}</a>`)}
            ${more.length ? this.renderMoreKey(more, area) : nothing}${this.renderMe('bottom')}
          </nav>`}
      ${more.length ? this.renderMoreSheet(more, area) : nothing}
      ${this.renderUserMenu()}
      ${this.gated ? nothing : html`<sw-add-camera></sw-add-camera>`}
      <maint-close-prompt></maint-close-prompt>
    `;
  }

  /** LOGOS-295: show the strip on desktop / tablet, in the shell proper (not embedded, not in a full-screen editor). */
  private brandStripOn(editor: boolean): boolean {
    return !this.phone && !this.embedded() && !editor && this.route?.segments[0] !== 'kiosk';
  }

  /** LOGOS-295 (P2, owner 2026-10-24): on the PHONE the company logo shows only at the top of the home screen (one row, the SmplWise logo at its
   * end) - inner screens have no logo row at all, the float pill keeps its corner. LOGO-INSTALLER-2590: the installer logo sits beside the
   * developer logo or beside the SmplWise logo, as its placement says (this row is the home screen's, so both screen choices show it). */
  private renderHomeBrand(editor: boolean) {
    if (!this.phone || this.embedded() || editor || this.gated || !isHomeRoute(this.route)) return nothing;
    const slot = installerSlot(brandLogo().wl, true);
    const installerLogo = html`<sw-brand kind="installer" .h=${32} .maxw=${150} data-installer-logo data-installer-slot=${slot ?? ''}></sw-brand>`;
    return html`<div class="homebrand" role="presentation" data-home-brand>
      <sw-brand kind="company" .h=${32} .maxw=${150}></sw-brand>
      ${slot === 'product' ? nothing : installerLogo}
      <span class="sp"></span>
      ${slot === 'product' ? installerLogo : nothing}
      <sw-brand kind="product" decorative .h=${34}></sw-brand>
    </div>`;
  }

  /** RFQQUESTIONS: the small count on an area icon (vendor questions waiting in the tickets area for a manager). */
  private areaCount(id: string) {
    const n = areaBadge(id);
    if (!n && areaDot(id)) return html`<span class=${classMap({ ndot: true, wait: id === 'shift' && shiftWaiting() !== 'alert' })} role="status" aria-label=${id !== 'shift' ? tr('אירוע פעיל') : shiftWaiting() === 'alert' ? tr('התראה פתוחה במשמרת') : shiftWaiting() ? tr('בקשה מחכה לתשובה') : tr('מסירה ממתינה לקריאה')} data-nav-dot=${id}></span>`; // CR-LIVEEVENT100, SHIFT-NAV-2820
    return n ? html`<span class="nb" role="status" aria-label=${nt('navQuestionsAria', { n })} data-nav-badge=${id}>${n > 99 ? '99+' : n}</span>` : nothing;
  }

  /** SHIFT-NAV-2820: "עוד" - the place of the areas that are not in the bar. It is the marked one on their pages and carries their mark. */
  private renderMoreKey(more: readonly AreaEntry[], area: string | null) {
    const here = more.some((n) => n.id === area);
    const marked = more.find((n) => areaBadge(n.id) > 0 || areaDot(n.id));
    return html`<button type="button" class=${classMap({ more: true, active: here, open: this.moreOpen })} aria-haspopup="dialog" aria-expanded=${this.moreOpen ? 'true' : 'false'} aria-current=${here ? 'page' : 'false'} data-nav-more
      @click=${() => { this.moreOpen = true; this.overlay.push(); }}><span class="ic"><sw-icon name="grid" size=${this.nav.pIcon}></sw-icon></span><span class="lbl">${tr('עוד')}</span>${marked ? this.areaCount(marked.id) : nothing}</button>`;
  }

  private renderMoreSheet(more: readonly AreaEntry[], area: string | null) {
    return html`<sw-sheet heading=${tr('אזורים נוספים')} ?open=${this.moreOpen} data-more-sheet @close=${() => {
      if (!this.moreOpen) return;
      this.moreOpen = false;
      this.overlay.pop();
    }}>
      <nav class="moreareas" aria-label=${tr('אזורים נוספים')}>${more.map((n) => html`<a class=${classMap({ active: area === n.id })} href=${n.href} aria-current=${area === n.id ? 'page' : 'false'} data-nav=${n.id}
        @click=${(e: MouseEvent) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); this.navigateFromOverlay(n.href); }}><sw-icon .name=${n.icon} size=${26}></sw-icon><span>${n.label}</span>${this.areaCount(n.id)}</a>`)}</nav>
    </sw-sheet>`;
  }

  /** Bubble foundation: the phone dock's home button opens the room picker - floors (collapsible) and areas as pill rows. */
  private async openPicker() {
    this.pickerOpen = true;
    if (this.pickerTree) return;
    try {
      this.pickerTree = isApi() ? await getDevicesTree() : DEMO_DEVICES_TREE;
    } catch {
      this.pickerTree = { ...DEMO_DEVICES_TREE, floors: [] };
    }
  }

  private renderPicker() {
    const t = this.pickerTree;
    const seg = this.route?.segments ?? [];
    const here = seg[0] === 'devices' && seg[1] === 'areas' ? seg[2] ?? '' : '';
    return html`<sw-sheet heading=${tr('בחירת אזור')} ?open=${this.pickerOpen} data-area-picker-sheet @close=${() => (this.pickerOpen = false)}>
      ${!t
        ? html`<sw-state-panel state="loading"></sw-state-panel>`
        : !t.floors.length
          ? html`<sw-state-panel icon="home" state="empty" heading=${tr('אין אזורים')}></sw-state-panel>`
          : t.floors.map((f) => {
              const col = this.pickerCollapsed.has(f.floor_id);
              return html`<div class="pk-floor" data-picker-floor=${f.floor_id}>
                <button type="button" class="pk-head" aria-expanded=${col ? 'false' : 'true'} @click=${() => { const n = new Set(this.pickerCollapsed); n.has(f.floor_id) ? n.delete(f.floor_id) : n.add(f.floor_id); this.pickerCollapsed = n; }}>
                  <sw-icon name=${col ? 'chevronBack' : 'chevronDown'} size=${16}></sw-icon><span class="t">${f.name}</span>${f.counts.lights_on ? html`<span class="n">${tr('{n} דולקים', { n: f.counts.lights_on })}</span>` : nothing}
                </button>
                ${col ? nothing : html`<div class="pk-areas">${f.areas.map((a) => html`<sw-pill variant="plain" icon="home" .label=${a.name} .state=${a.counts.lights_on ? tr('{n} דולקים', { n: a.counts.lights_on }) : tr('{n} התקנים', { n: a.counts.entities })} ?accent=${a.area_id === here} data-picker-area=${a.area_id}
                  @activate=${() => { this.pickerOpen = false; navigate(`/devices/areas/${encodeURIComponent(a.area_id)}`); }}></sw-pill>`)}</div>`}
              </div>`;
            })}
    </sw-sheet>`;
  }

  /**
   * The page chrome above the screen. On a wide screen and in the tabs form it is what it always was. On the phone, in the dropdown form,
   * the two levels (the security sections and pages, or the area's tabs and the screen's own filter, published through shell/tab-pair.ts)
   * share ONE row of two equal chips (the `tabpair`, 0.1.153). A level in the bar form (hybrid, three items or fewer) keeps its own row.
   */
  private renderChrome(section: ReturnType<typeof sectionOf>, tabs: TabItem[], editor: boolean, rowMode: { variant: string; adaptive: boolean; label: string; ddStyle: DdStyle; ddSize: DdSize; ddRing: DdRing; ddPanel: DdPanel }, rowStyle: ReturnType<typeof tabStyleOf>, showSections: boolean) {
    if (this.route?.mode === 'tickets' && !editor) return this.renderTicketsChrome(tabs, rowMode, rowStyle);
    const second = !editor && !this.gated ? pairChip() : null;
    const secondChip = second ? html`<sw-dropdown block data-pair-chip dd-style=${ddStyleOf(second.group)} dd-size=${ddSizeOf(second.group)} dd-ring=${ddRingOf(second.group)} dd-panel=${ddPanelOf(second.group)} .items=${second.items} .value=${second.value} .label=${second.label} @change=${(e: CustomEvent<{ id: string }>) => second.onPick(e.detail.id)}></sw-dropdown>` : nothing;
    const pageChip = (label: string) => html`<sw-tabs block variant="dropdown" dd-style=${rowMode.ddStyle} dd-size=${rowMode.ddSize} dd-ring=${rowMode.ddRing} dd-panel=${rowMode.ddPanel} .items=${tabs} .active=${activeAreaTab(this.route)} group-label=${label} data-area-tabs></sw-tabs>`;
    if (showSections && tabModeOf('security') === 'dropdown') {
      const sections = visibleSections(this.session.mode === 'api', canNav);
      const alarm = sections.find((s) => s.id === 'alarm');
      const first = sections.length > 1 ? html`<sw-tabs block variant="dropdown" dd-style=${ddStyleOf('security')} dd-size=${ddSizeOf('security')} dd-ring=${ddRingOf('security')} dd-panel=${ddPanelOf('security')} .items=${sections.map((s) => ({ id: s.id, label: s.label, href: s.href }))} .active=${section ?? ''} group-label=${tr('אבטחה')} data-section-tabs></sw-tabs>` : nothing;
      const pin = sections.length > 1 && alarm && section !== 'alarm' ? html`<a class="alarmpin" href=${alarm.href} data-section-alarm aria-label=${alarm.label} title=${alarm.label}><sw-icon name="bell" size=${16}></sw-icon></a>` : nothing;
      return html`<div class="tabpair" data-tab-pair data-tabs-mode="dropdown" data-security-row>${first}${tabs.length > 1 && !editor ? pageChip(tr('עמודים')) : nothing}${pin}</div>`;
    }
    const own = html`<div class="subnav" data-tabstyle=${rowMode.variant === 'dropdown' ? 'dropdown' : rowStyle}>${showSections && !this.phone ? this.renderSections(section) : nothing}${tabs.length > 1 && !editor ? html`<sw-tabs .items=${tabs} .active=${activeAreaTab(this.route)} .variant=${rowMode.variant} ?adaptive=${rowMode.adaptive} dd-style=${rowMode.ddStyle} dd-size=${rowMode.ddSize} dd-ring=${rowMode.ddRing} dd-panel=${rowMode.ddPanel} group-label=${rowMode.variant === 'dropdown' || rowMode.adaptive ? rowMode.label : nothing} data-area-tabs></sw-tabs>` : nothing}</div>`;
    const sections = showSections && this.phone ? this.renderSections(section, true) : nothing;
    if (!second) return html`${sections}${own}`;
    const pagesDd = tabs.length > 1 && !editor && (rowMode.variant === 'dropdown' || (rowMode.adaptive && tabs.length > HYBRID_MAX_ITEMS));
    if (pagesDd) return html`<div class="tabpair" data-tab-pair>${pageChip(rowMode.label)}${secondChip}</div>`;
    return html`${sections}${own}<div class="tabpair single" data-tab-pair>${secondChip}</div>`;
  }

  /**
   * SERVICEIA1-295 (owner decisions 24.10): the service-management area's two rows - the SECTIONS (level 1, the area's own row: its style,
   * its tabs / hybrid / dropdown mode, short labels on the phone, the RFQ-questions dot) and the current section's PAGES (level 2, the
   * `tickets.<section>` style; a section with one page draws no page row, as every row of one). The section row is left out for a user who
   * sees one section only unless the installation says otherwise (`ui.tickets_section_row`). In the dropdown form the two levels share one
   * row of two chips (the security sections' `tabpair`). The rail and the phone bottom bar are untouched (the areas).
   */
  private renderTicketsChrome(sections: TabItem[], rowMode: { variant: string; adaptive: boolean; label: string; ddStyle: DdStyle; ddSize: DdSize; ddRing: DdRing; ddPanel: DdPanel }, rowStyle: ReturnType<typeof tabStyleOf>) {
    const api = this.session.mode === 'api';
    const own = ticketsSectionOf(this.route);
    // a direct link to a page of a section this user is not offered (the "not a manager" state of the overview): the rows show his own
    // first section, as the old one-row navigation showed his tabs on every route of the area
    const sec = own && !sections.some((s) => s.id === own) && sections[0] ? (sections[0].id as typeof own) : own;
    const pages = ticketsPageTabs(sec, api, canNav);
    const page = ticketsPageOf(this.route);
    const showL1 = !this.gated && ticketsSectionRowShown(sections.length);
    const showL2 = !this.gated && pages.length > 1;
    const pageStyle = tabStyleOf(sec ? `tickets.${sec}` : null, 2);
    const areaLabel = NAV_A.find((n) => n.id === 'tickets')?.label ?? '';
    if (rowMode.variant === 'dropdown') {
      const chip = (items: TabItem[], active: string, label: string, attr: 'sections' | 'pages') => html`<sw-tabs block variant="dropdown" dd-style=${rowMode.ddStyle} dd-size=${rowMode.ddSize} dd-ring=${rowMode.ddRing} dd-panel=${rowMode.ddPanel} .items=${items} .active=${active} group-label=${label} ?data-area-tabs=${attr === 'sections'} ?data-tickets-sections=${attr === 'sections'} ?data-tickets-pages=${attr === 'pages'}></sw-tabs>`;
      const l1 = showL1 ? chip(sections, sec, areaLabel, 'sections') : nothing;
      const l2 = showL2 ? chip(pages, page, tr('עמודים'), 'pages') : nothing;
      if (showL1 && showL2) return html`<div class="tabpair" data-tab-pair data-tabs-mode="dropdown" data-tickets-row>${l1}${l2}</div>`;
      return html`<div class="subnav" data-tabstyle="dropdown" data-tickets-row>${l1}${l2}</div>`;
    }
    const l1 = showL1
      ? html`<sw-tabs .items=${sections} .active=${sec} .variant=${rowMode.variant} ?adaptive=${rowMode.adaptive} ?short-labels=${this.phone} dd-style=${rowMode.ddStyle} dd-size=${rowMode.ddSize} dd-ring=${rowMode.ddRing} dd-panel=${rowMode.ddPanel} group-label=${rowMode.adaptive ? areaLabel : nothing} data-area-tabs data-tickets-sections></sw-tabs>`
      : nothing;
    const l2 = showL2
      ? html`<sw-tabs .items=${pages} .active=${page} .variant=${pageStyle} ?adaptive=${rowMode.adaptive} dd-style=${rowMode.ddStyle} dd-size=${rowMode.ddSize} dd-ring=${rowMode.ddRing} dd-panel=${rowMode.ddPanel} group-label=${rowMode.adaptive ? tr('עמודים') : nothing} data-tickets-pages></sw-tabs>`
      : nothing;
    return html`<div class="subnav" data-tabstyle=${rowStyle} data-tickets-row>${l1}${l2}</div>`;
  }

  /** ENTRY-DIET-2610: whether the settings chrome's chunk (shell/settings-chrome.ts: the system-nav column) has landed; asking starts it
   * once (memoised) and re-renders when it settles. A failed load is not asked for again on every render - REVIEW-2610-LOWS: the failed
   * state's "נסו שוב" and the next route change into הגדרות ask again (settings-chrome-lazy.ts, until one retry failed), and after a failed press its "רענן את הדף". */
  private settingsChrome(): boolean {
    const st = loadSettingsChrome.state();
    if (st === 'idle') void loadSettingsChrome().then(() => this.requestUpdate());
    return st === 'ok';
  }

  /** REVIEW-2610-LOWS (review 2.61 L2): the same for the bridge-key notice line, a chunk of its own so a failed column does not hide it. */
  private bridgeKeyBanner(): boolean {
    const st = loadBridgeKeyBanner.state();
    if (st === 'idle') void loadBridgeKeyBanner().then(() => this.requestUpdate());
    return st === 'ok';
  }

  /** WXH-LEFTOVERS-2405 / REVIEW-2610-LOWS: the bridge-key notice line on a הגדרות page, only for the users it is for - a system
   * administrator on a local API session (the line's own rule; branch review 2620 L6: nobody else fetches its chunk, and the ready flag
   * waits for it only for them). Once its chunk failed, its own failed line with "נסו שוב" (branch review 2620 M1), independent of
   * the column. */
  private renderBridgeKeyNotice(area: ReturnType<typeof areaOf>, editor: boolean): TemplateResult | typeof nothing {
    if (area !== 'system' || editor || this.embedded() || this.gated || this.session.mode !== 'api') return nothing;
    if (!isApi() || onRemote() || !can('system.configure')) return nothing;
    if (bridgeKeyNoticeFailed()) return bridgeKeyNoticeFailedLine(() => this.requestUpdate());
    return this.bridgeKeyBanner() ? html`<sw-bridge-key-banner></sw-bridge-key-banner>` : nothing;
  }

  /** ENTRY-DIET-2610: the settings navigation column once its chunk landed, its failed state when it did not; REVIEW-2610-LOWS (review
   * 2.61 L1): an empty box of the column's size on the first load, so the page does not jump when it lands (data-shell-ready stays off
   * meanwhile); while a retry after a failure is in flight the failed state stays (branch review 2620 L2). */
  private renderSettingsNav(): TemplateResult {
    if (this.settingsChrome()) return html`<system-nav ?compact=${this.phone}></system-nav>`;
    return settingsNavFailed() ? settingsNavFailedPanel(() => this.requestUpdate()) : settingsNavSlot(this.phone);
  }

  /** SET-polish: the settings navigation column is drawn on every הגדרות page except the wizard (a guided flow) and, on a wide
   * screen, the notifications page (it has a section navigation of its own); the phone gets the search row everywhere else. */
  private settingsNav(area: ReturnType<typeof areaOf>, editor: boolean): boolean {
    if (area !== 'system' || editor || this.gated || (this.session.mode !== 'api' && this.session.mode !== 'demo')) return false;
    const s = this.route?.segments[1] ?? '';
    if (s === 'wizard' || (s === 'access' && this.route?.segments[2] === 'pages') || this.pageClosed()) return false; // PAGE-ACCESS-2770: the page access screen takes the whole width; a closed page has no settings around it
    if (s === 'notifications' && !this.phone) return false;
    return true;
  }

  /** 0.1.153: the `variant` / `adaptive` a row of an area's tab group gets - the row's own style when the mode is `tabs` (nothing changes). */
  private rowModeProps(area: ReturnType<typeof areaOf>, style: ReturnType<typeof tabStyleOf>): { variant: ReturnType<typeof tabStyleOf> | 'dropdown'; adaptive: boolean; label: string; ddStyle: DdStyle; ddSize: DdSize; ddRing: DdRing; ddPanel: DdPanel } {
    const group = tabGroupOf(area);
    const mode = group ? tabModeOf(group) : 'tabs';
    return { variant: mode === 'dropdown' ? 'dropdown' : style, adaptive: mode === 'hybrid', ddStyle: group ? ddStyleOf(group) : 'auto', ddSize: group ? ddSizeOf(group) : 'md', ddRing: group ? ddRingOf(group) : '2', ddPanel: group ? ddPanelOf(group) : '240', label: area === 'system' ? tr('הגדרות') : area === 'multimedia' ? tr('מולטימדיה') : tr('לשוניות') };
  }

  /** CR-010: the security area's sections (לייב | חקירה | אזעקה) as a segmented control - at the head of the page on a
   * wide screen (before the page's tab row; UI round 1: no top bar), and on the phone as a slim sticky row above the tab row: area (rail / bottom bar),
   * section (here), page (the tab row), each on its own level. `row` = the phone's copy inside the content. */
  private renderSections(active: ReturnType<typeof sectionOf>, row = false) {
    const sections = visibleSections(this.session.mode === 'api', canNav);
    if (sections.length < 2) return nothing;
    const style = tabStyleOf('security');
    if (style !== 'pill') {
      // the installation chose an underline look for the sections: the same items as a tab row (sw-tabs draws it)
      return html`<nav class=${row ? 'sectabs phone' : 'sectabs'} aria-label=${tr('אבטחה')} ?data-security-sections=${!row} ?data-security-row=${row}><sw-tabs .items=${sections.map((s) => ({ id: s.id, label: s.label, href: s.href }))} .active=${active ?? ''} .variant=${style} data-section-tabs></sw-tabs></nav>`;
    }
    return html`<nav class=${row ? 'sections secrow' : 'sections'} aria-label=${tr('אבטחה')} ?data-security-sections=${!row} ?data-security-row=${row}>${sections.map(
      (s) => html`<a href=${s.href} class=${classMap({ on: s.id === active })} aria-current=${s.id === active ? 'page' : 'false'} data-section=${s.id}><span class="pill">${row ? nothing : html`<sw-icon .name=${s.icon} size=${15}></sw-icon>`}<span>${s.label}</span></span></a>`,
    )}</nav>`;
  }

  private embedded(route = this.route): boolean {
    if (route?.params.get('embed') === '1') return true;
    try {
      return sessionStorage.getItem('sw-embed') === '1';
    } catch {
      return false;
    }
  }

  /** CR-030: an enabled wall user on a tablet-class device gets the wall display INSTEAD of the application (no rail, router or user menu);
   * on a desktop-class device only when the profile allows it (WALL-FOLLOWUPS-2390, "wall mode on desktop"). The classification is
   * presentation only; the server never looks at it. Phones get the normal limited application. Read on every render, so a fold /
   * unfold (watchDeviceClass above) swaps the two without a reload. WALL-ANSWERS-2400: an unfolded foldable follows the installation's
   * setting (`me.wall.foldable_open`: tablet = the wall, the default; phone = the application). */
  private wallMode(): boolean {
    const s = this.session;
    if (s.mode !== 'api' || !wallModeFor(s.me, classifyDevice(readDeviceEnv(), classifyOptionsFor(s.me)))) return false;
    void import('../wall/sw-wall');
    return true;
  }

  /** HOME-SIMPLE-2420: the home interface - its own shell (no rail, no tabs); its own full-screen call sheet (sw-home-call) replaces the banner there. */
  private renderHome(bar: unknown) {
    void import('../home/sw-home');
    const me = this.session.me;
    return html`${bar}<sw-home .path=${(this.route?.segments ?? []).slice(1).join('/')} .userName=${(me?.user.display_name || me?.user.username || '').split(' ')[0]}
      .userFull=${me?.user.display_name || me?.user.username || ''} .role=${this.userRole} .policy=${me?.interface ?? null}></sw-home>`;
  }

  render() {
    // 2.29.0: the red fire-alarm bar sits over every screen (the wall display, the kiosk and the embed included); it draws nothing unless the option `fire_ui` is on and an alarm is reported
    const bar = html`<sw-fire-bar .home=${this.route?.mode === 'devices'}></sw-fire-bar>`;
    // PAGE-ACCESS-2770: the wall display belongs to the camera wall, the home interface to its own page; a person without them gets his open pages
    if (addressOpen('#/live/wall') && this.wallMode()) return html`${bar}<sw-wall></sw-wall>`;
    const waits = this.session.mode === 'loading' && !this.session.retrying; // who he is decides what may be drawn
    if (this.route?.segments[0] === 'kiosk') return html`${bar}<main style="block-size:100dvh">${this.session.retrying ? this.renderRetry() : waits ? nothing : this.renderScreen()}</main>${waits || this.kioskWallDrawn ? nothing : html`<sw-incoming-call screen></sw-incoming-call>`}`; // CALL-ON-WALL-KIOSK-2830
    if (this.route?.segments[0] === 'home' && this.session.mode !== 'loading' && !this.pageClosed()) return this.renderHome(bar);
    if (this.embedded()) return html`${bar}<main class="embed" style="block-size:100dvh;overflow:auto">${this.session.retrying ? this.renderRetry() : waits ? nothing : this.renderScreen()}</main>`;
    return html`${bar}<sw-incoming-call></sw-incoming-call>${this.renderA()}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'sw-app': SwApp;
  }
}

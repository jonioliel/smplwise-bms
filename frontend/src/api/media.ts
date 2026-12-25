/** Media, settings and snapshots against the add-on backend. */
import { apiUrl, get, patch, path, post, query, resourceUrl } from './client';
import type { CameraEncoding } from './types';
import type * as CamWire from './generated/wire-cameras';
import type { NavSizeWire } from './me-prefs';
import { tr } from '../i18n/msg/api-media';

export type Transport = 'auto' | 'webrtc' | 'mse';

/** `ui.tabs` (2026-09-30, docs/architecture/TABS_CONFIG.md): per navigation section, the preferred order of its tab ids and
 * the hidden ones. Keyed by section id (`security`, `security.live`, ...; the registry is shell/nav.ts TAB_SECTIONS). The
 * whole object is replaced on every PATCH. */
export interface TabsSectionConfig {
  order: string[];
  hidden: string[];
  /** 0.1.148: this section's own bar style (absent = the default of its hierarchy level). */
  style?: TabStyle;
}
/** The sections of `ui.tabs`. The stored object also carries the reserved key `styles` (TabStyleDefaults), which
 * `normalizeTabsConfig` leaves out - nav.ts parses it apart (`normalizeTabStyles`). */
export type TabsConfig = Record<string, TabsSectionConfig>;
/** The look of a tab bar: the segmented pill, the underline row, or the compact underline row (sw-tabs `variant`). */
export type TabStyle = 'pill' | 'underline' | 'underline-compact';
/** `ui.tabs.styles`: the default style per hierarchy level (level1 = the first bar of an area, level2 = the sub-tabs). */
export interface TabStyleDefaults {
  level1?: TabStyle;
  level2?: TabStyle;
}

export interface ProductSettings {
  /** The installation's default size of the navigation rail / bottom bar (UI round 1; הגדרות › כללי › גודל הניווט). */
  'ui.nav_size'?: NavSizeWire;
  /** Installation-wide tab order and visibility per navigation section (הגדרות › כללי › לשוניות); `{}` = the built-in tabs. */
  'ui.tabs'?: Record<string, unknown>;
  /** SERVICEIA1-295: the service-management section row for a user who sees one section only - `hide_single` (default) | `always`. shell/nav.ts. */
  'ui.tickets_section_row'?: string;
  /** How the tab groups are presented on the phone (0.1.153; הגדרות › כללי › לשוניות): `tabs` (default) | `hybrid` | `dropdown`, and a per-group override. shell/tabs-mode.ts. */
  'ui.tabs_mode'?: string;
  'ui.tabs_mode_groups'?: Record<string, string>;
  'ui.dd_style'?: string;
  'ui.dd_style_groups'?: Record<string, string>;
  'ui.dd_phone'?: string;
  /** 2.0.2: from how many cameras a multi-select picker searches (always | 4 | 8 | never) and the camera comparison picker's look (dropdown | chips). */
  'ui.dd_search'?: string;
  'ui.dd_picker'?: string;
  'ui.dd_place'?: string;
  /** Unreleased: the size of a dropdown, `sm` | `md` (default) | `lg`, and a per-group override. shell/tabs-mode.ts. */
  'ui.dd_size'?: string;
  'ui.dd_size_groups'?: Record<string, string>;
  'ui.dd_ring'?: string;
  'ui.dd_ring_groups'?: Record<string, string>;
  'ui.dd_panel'?: string;
  'ui.dd_panel_groups'?: Record<string, string>;
  /** The phone UX guards (הגדרות › כללי › אפשרויות נייד, owner 2026-09-30): which kinds of management the phone UI hides - shell/phone.ts. */
  'ui.mobile'?: Record<string, boolean>;
  /** 2.29.0: the cross-section / synoptic map / fire-alarm-UI options (הגדרות › כללי › חתך הבניין), one object - xsection/xs-model.ts, backend services/xs_options.py. */
  'ui.xs'?: Record<string, unknown>;
  /** The colour of each thing the investigation timeline draws (owner 2026-10-01): option -> palette name | #rrggbb; api/timeline-colors.ts. */
  'timeline.colors'?: Record<string, string>;
  /** Who sees the timeline's helper line / the recording screen's diagnostics block (owner 2026-10-01): all | installers | hidden; api/playback-display.ts. */
  'playback.helper_line'?: 'all' | 'installers' | 'hidden';
  'playback.diagnostics'?: 'all' | 'installers' | 'hidden';
  /** The floor the map's floor tab opens first (an existing floor id); '' = the first floor the user may read. */
  'map.default_floor'?: string;
  'media.transport_default': Transport;
  'media.max_live_sessions': number;
  'media.wall_profile': 'sub' | 'main';
  /** CAMWALL-SCALE-2590: how the picture fills a wall / kiosk tile - cover (default: the whole tile, edges cropped) | contain (bands). */
  'media.wall_fit'?: 'cover' | 'contain';
  /** CAMWALL-SCALE-2590: 'true' (default) - on the wall and the kiosk an explicit WebRTC choice still moves to MSE when WebRTC gives no media. */
  'media.wall_mse_fallback'?: 'true' | 'false';
  /** CAMWALL-SCALE-2590: live tiles on one wall / kiosk page; a page of more tiles than wall_stills_above shows stills only (0 = never). */
  'media.wall_live_per_page'?: number | string;
  'media.wall_stills_above'?: number | string;
  /** Owner 2026-10-01: 'true' shows the live player's notes about how it plays (banner, remote-policy hint, "מנגן דרך" line); default 'false'. */
  'media.video_notices'?: 'true' | 'false';
  /** NMC-VIDEO-2632: seconds a live player waits for the answer to its WebRTC offer (3..30, default 10); its ICE bound starts at the answer. */
  'media.webrtc_answer_s'?: number | string;
  /** HEALTH-WARN-2620: the non-blocking (orange) health warnings in the top banner too - default off, administrators only */
  'health.banner_warnings'?: 'true' | 'false';
  /** HEALTH-GO2RTC-FOLLOWUP-2431 (owner 11.11): minutes the video service must stay unreachable before the administrators' notice - 1 | 5 | 15 | 30 | 60, default 15. */
  'media.video_notice_after_min'?: number;
  /** LIVE-H265-2341: an H.265 stream this device cannot decode - auto (the other profile, else transcoded) | sub | transcode | off. */
  'media.h265_policy'?: 'auto' | 'sub' | 'transcode' | 'off';
  /** LIVE-H265-2341: distinct transcoded streams at once (0 = never; default 4 since H265-FIRST-2640). */
  'media.h265_max_transcodes'?: number;
  /** H265-FIRST-2640: go2rtc's hardware acceleration on the H.264 transcode - auto (its own probe, software otherwise) | off. */
  'media.h265_transcode_hw'?: 'auto' | 'off';
  /** NVRMASK-295: privacy-mask preview / write to the NVR; off by default. */
  'nvr.privacy_mask_write'?: 'true' | 'false';
  /** CAM-H264-VERIFY-2361: a bulk encoding change whose stream the NVR refuses - skip it and continue (default) | stop the whole change. */
  'nvr.batch_on_refusal'?: 'skip' | 'stop';
  'snapshots.max_age_s': number;
  'plan.estimates'?: 'true' | 'false';
  /** Default levels view on every map (0.1.89): 'all' shows every level together, 'default' opens on the floor's
   * default level; the level chips still switch levels from there. */
  'plan.levels'?: 'all' | 'default';
  /** CR-009 (owner 2026-09-29): the shared room's home levels in the other floor's level bar. */
  'map.shared_levels'?: 'show' | 'hide';
  /** The view a floor map opens in (live map, history map, event page). */
  'map.default_view'?: '2d' | '3d';
  /** PLAN3D-R28-UI-2433 (round 28, the 3D map): the open questions as settings (routers/settings.py); PLAN3D-R32-ANSWERS-2438: at the
   * owner's round 32 answers (the room card camera live, a light lock of the spread backdrop). */
  'map.room_pills'?: 'room' | 'room_always' | 'device';
  'map.room_pill_tap'?: 'popover' | 'card';
  'map.room_pill_quiet'?: 'name' | 'hide' | 'bubble';
  'map.room_card_place'?: 'side' | 'float' | 'sheet_tablet';
  'map.room_card_confirm'?: 'system' | 'bulk';
  'map.room_card_camera'?: 'snapshot' | 'live' | 'none';
  'map.stack_backdrop'?: 'theme' | 'light' | 'dark';
  'map.stack_pick'?: 'two_tap' | 'one_tap';
  /** CR-006: the 3D quality level a browser opens with ('1' schematic, '2' shadows, materials and the cutaway); each
   * browser may override it (sw.plan3d.quality) and drops to 1 by itself when level 2 misses the frame budget. */
  'plan.quality'?: 'auto' | '1' | '2';
  /** CR-006 1b: the presence tint's fade after the last motion - 'off' (the tint only while a sensor is on) or the
   * window in minutes as a string (default '3'), per installation. */
  'plan.presence_fade'?: string;
  /** CAMSUGGEST138-295: defaults of "suggest the nearest camera" in the zone editor - max distance in % of the plan width (default '35'),
   * how strongly a known field of view that misses the zone counts against a camera in % (default '50'), suggestions offered 1-3 (default '3'). */
  'plan.camsuggest_distance'?: string;
  'plan.camsuggest_fov'?: string;
  'plan.camsuggest_count'?: string;
  /** K88 (owner 2026-10-04): where the live plan shows besides the map tab - 'devices' (a plan view in חשמל והתקנים),
   * 'area' (a card on the area page); [] = nowhere new. Default both. */
  'plan.surfaces'?: ('devices' | 'area')[];
  /** CR-029 S0 (Plan Studio 6): the installation's look dials of the realistic 3D (api/plan-view.ts PlanViewDials without
   * default_view; services/plan_view.py); read back whole, patched partially. */
  'plan.view'?: Partial<Omit<import('./plan-view').PlanViewDials, 'default_view'>>;
  /** CR-029 S3: what "prepare stills and lighting" bakes and the storage caps (services/plan_bakes.py); a PATCH sends a partial object. */
  'plan.bakes'?: Partial<import('../map/still-bake').BakeSetting>;
  /** CR-029 S2 (owner 2026-10-11): where the sun stands - 'home' (default; the home's own location) or 'manual' (the two
   * values below, an explicit override). The 3D view reads the resolved location from /plan-view/prefs, never these. */
  'site.location_source'?: 'home' | 'manual';
  /** The manual override in degrees: a number (or null when not set) read back, a string ('' clears) sent. */
  'site.latitude'?: number | string | null;
  'site.longitude'?: number | string | null;
  'time.zone'?: string;
  'playback.max_sessions'?: number;
  'playback.lease_s'?: number;
  /** 2.0.0: seconds without media progress before the recording player says "מתחבר מחדש" (2-30, default 5). */
  'playback.stall_s'?: number;
  /** 2.0.0: automatic "resume from here" attempts before "הניגון נעצר" (0-5, default 3; 0 = none). */
  'playback.auto_resume_attempts'?: number;
  /** CR-024: EXPERIMENTAL synchronized playback of cameras of different recorders ('true' | 'false', default 'false'). */
  'playback.cross_recorder_sync'?: string;
  /** ASYNCIO-DEFAULT-2342 / HARDEN-2660: "שרת: רכיב תקשורת מהיר" - the uvloop event loop instead of asyncio ('true' | 'false', default 'false'; applies after a restart). The HTTP parser is always the standard h11. */
  'server.fast_network'?: string;
  'server.startup_warmup'?: string; // WARMUP-POLISH-2421: the start-up warm-up (server caches + idle screen chunks), "true" by default
  'exports.max_mb'?: number;
  /** BACKUP-HASH-ENC: the minimum length of the backup password (8-64, default 12; 8 is the server's hard floor). */
  'backup.password_min'?: number;
  /** BACKUP-HONEST-REST-2830: how many days the last backup with the older measurements stays after "start from here" (7-365, default 30). */
  'backup.measurements_hold_days'?: number;
  /** OFFBOX-RESTORE-2300 (owner 2026-10-30): the initial scope of a restore from an off-box copy (default project+access). */
  'backup.offbox_restore_scope'?: 'project' | 'project+access';
  /** OFFBOX-RESTORE-2300 (owner 2026-10-30): a local restore writes the pre-restore safety backup first (default on). */
  'backup.safety_before_local_restore'?: 'on' | 'off';
  /** OFFBOX-RESTORE-2300 (owner answer 2026-10-30): the initial scope of a LOCAL restore (default project+access). */
  'backup.local_restore_scope'?: 'project' | 'project+access';
  'exports.retention_days'?: number;
  'events.retention_days'?: number;
  /** DEVHIST (CR-032): how long the device activity rows (the long-press popup) are kept, 7-365 days, default 90. */
  'device_activity.retention_days'?: number;
  /** T055: audit rows older than this are pruned by the janitor (was a fixed 365-day constant). */
  'audit.retention_days'?: number;
  /** T050: the largest evidence bundle accepted for verification / import, in MB (16-4096). */
  'cases.import_max_mb'?: number;
  /** DEPRECATED (0.1.148): the design switch is gone - SW A is the only design; the server still accepts these two keys, nothing reads them. */
  'ui.design'?: 'a' | 'b';
  'ui.design_names'?: string;
  /** Owner 2026-09-29: the summary tiles' shape (Live overview, devices screens) - api/tile-layout.ts. */
  'ui.tile_layout'?: 'auto' | 'cards' | 'compact';
  /** POLISH-CONTROL-297 / PAGING-SETTING-2439 (owner round 32, Q-SYS-5): the long lists of the control screens - `paged` (the default) or
   * `scroll` (every item drawn, the list's own panel scrolls; the page itself never does) - api/long-lists.ts. */
  'ui.long_lists'?: 'paged' | 'scroll';
  /** Owner-set defaults (0.1.61): wall tile count, kiosk page layout, hidden AI search tab. */
  'ui.wall_count'?: number | string;
  'ui.kiosk_cols'?: number | string;
  'ui.kiosk_rows'?: number | string;
  /** CAMWALL-SCALE-2590: the most tiles one wall page shows; the kiosk's seconds a page when its address carries no rotate (0 = none). */
  'ui.wall_layout_max'?: number | string;
  'ui.kiosk_rotate_s'?: number | string;
  /** CAMWALL-FILL-2620: "מילוי המסך באריחים" on the desktop wall - 'true' (default: the tiles take their cells, 4:3 to 21:9) | 'false' (16:9). */
  'ui.wall_fill_screen'?: 'true' | 'false' | boolean;
  /** WALL-PHONE-TOOLBAR-2401: the camera wall's toolbar on a phone - icons (default: one row of icon keys) | labels (two rows, full labels). */
  'ui.wall_phone_bar'?: 'icons' | 'labels';
  /** CAMWALL-REDESIGN-2630 (owner, 10.12): the wall's opening mode (grid | focus "מוקד" | floors, the operator wall), its side area tree on a
   * wide screen ('true' default), the minutes an event marks its tile (0 = off, 15 default) and the tiles' "how the video arrives" badge
   * (issue = only on a problem, the default | always). `ui.wall_count` 0 (the new default) = by the screen: 42 / 30 / 12. */
  'ui.wall_mode'?: 'grid' | 'focus' | 'floors';
  'ui.wall_tree'?: 'true' | 'false' | boolean;
  'ui.wall_event_marks'?: number | string;
  'ui.wall_arrival_badge'?: 'issue' | 'always';
  'ui.hide_search'?: string;
  /** TOPPILL-295: the pill's search: off (default) | admins | roles | all; `roles` reads ui.global_search_roles (comma-separated role ids). */
  'ui.global_search'?: 'off' | 'admins' | 'roles' | 'all';
  'ui.global_search_roles'?: string;
  /** Screen the UI opens on (0.1.68): explore | live | wall | events | playback. */
  'ui.start_route'?: string;
  /** 'true' hides the map area from the navigation for everyone (0.1.68). */
  'ui.hide_map'?: string;
  /** 'false' hides the security area's "תמונת מצב" (the live overview) from the navigation for everyone (2026-09-30); default 'true'. */
  'ui.security_snapshot'?: string;
  /** DOCS-ONBOARDING-2530: 'true' = the first-run getting-started checklist is on (a fresh installation; Settings › Support); default 'false'. */
  'onboarding.enabled'?: string;
  /** S2: 'true' lets the Home Assistant recorder fill entity states the local history does not know (marked as secondary). */
  'history.ha_secondary'?: string;
  /** CR-TIMESCRUB101: 'true' turns the historical map's time scrub on (layer legend, playback, per-layer lanes); default 'false'. */
  'history.timescrub'?: string;
  /** CR-TIMESCRUB101: the longest window one range request may cover, in days (default 7, 1..30). */
  'history.range_max_days'?: number;
  /** CR-TIMESCRUB101 section 7: how long presence sensor states are kept in the local history, in days (default 7, 1..30). */
  'history.presence_retention_days'?: number;
  /** הגדרות › מתגי מסכי כניסה (CR-005 recorded decision 2026-09-28): per SMPLWISE WisKey screen, 'wiskey' = WisKey's own
   * Home Assistant panel embedded as-is (the default), 'smplwise' = the screen built here. */
  'access.ui.overview'?: 'wiskey' | 'smplwise';
  'access.ui.events'?: 'wiskey' | 'smplwise';
  'access.ui.people'?: 'wiskey' | 'smplwise';
  /** CR-036 S6: "תחנות ודלתות" (route #/wiskey/devices). */
  'access.ui.stations'?: 'wiskey' | 'smplwise';
  /** CR-036 S9: "לוחות זמנים" (route #/wiskey/schedules, read only); 'wiskey' = no own tab (the embedded panel's tools keep them). */
  'access.ui.schedules'?: 'wiskey' | 'smplwise';
  /** CR-036 S6 (owner answers of 2026-10-12, every decision a setting): what the native stations screen shows - who sees the
   * incoming-call hint, the talk button, the announcement targets, the quick phrases (one per line). */
  'access.call_hint'?: 'everyone' | 'call';
  'access.talk_button'?: 'classic' | 'hidden';
  'access.announce_scope'?: 'scope' | 'station';
  'access.announce_phrases'?: string;
  /** CR-036 S18: the station drawer's own live video and push-to-talk - off (default) | video | video_talk. */
  'access.station_media'?: 'off' | 'video' | 'video_talk';
  /** W10CLIENT-295 / WKDIRECT-295: the longest talk through a station, seconds (1..86400, default 300). */
  'access.station_media_max_talk_s'?: number;
  /** STATION-CAPS-FIX-2600: a failed capability read with nothing verified before keeps today's buttons, with a note (on, default) or
   * hides what needs a capability until a read succeeds (off). A system administrator's switch, audited by the server. */
  'access.station_caps_only_when_read'?: 'on' | 'off';
  /** AKUVOX-READONLY-2610: `on` = write commands reach Akuvox stations (the owner's own tests); `off` (default) = read only. */
  'access.akuvox_writes_allowed'?: 'on' | 'off';
  /** 'true' hides the whole WisKey area from the navigation for everyone, regardless of role (T054 follow-up); the
   * access.ui.* choices above apply only while this is false. */
  'ui.hide_wiskey'?: string;
  /** Owner 2026-09-30: how much of the screen the embedded WisKey panel uses - 'normal' (the content area, default),
   * 'fit' (rendered larger and scaled down by ui.wiskey_scale percent) or 'full' (the whole viewport, small exit). */
  'ui.wiskey_size'?: 'normal' | 'fit' | 'full';
  'ui.wiskey_scale'?: '100' | '90' | '80' | '70';
  /** WisKey rc.37 installation defaults for the panel's `density` (overview cards) and `wall` (camera-wall streams)
   * parameters; 'auto' (default) leaves the parameter out. A user's own choice (החשבון שלי) wins. */
  'ui.wiskey_density'?: 'auto' | '4' | '6' | '8' | '9' | '12';
  'ui.wiskey_wall'?: 'auto' | '4' | '9' | '12';
  /** 'true' (experimental, default 'false') embeds WisKey inside the Home Assistant Companion app too, relaying the
   * app's sign-in bridge into the frame (wiskey/companion-bridge.ts). */
  'access.phone_embed'?: string;
  /** SETTINGS-INTERCOM-CARDS-2401: how the Settings tab "מתגי מסכי כניסה" is laid out - cards (a, the default) | tabs (b) | list (c).
   * access-control/settings-cards-logic.ts. */
  'access.settings_layout'?: 'cards' | 'accordion' | 'tabs' | 'list'; // SETTINGS-CARDS-ACCORDION-2402: accordion = the cards opened in place
  /** CR-006 phase 2 (AI-rendered floor skins, slice 2a): the image provider, its model, the privacy acknowledgement
   * (nothing is sent while it is 'false') and the render budgets. The API key is an add-on option, never a setting. */
  'skins.provider'?: 'openai';
  'skins.model'?: string;
  'skins.privacy_ack'?: 'true' | 'false';
  'skins.budget_renders_per_floor'?: number;
  'skins.budget_monthly'?: number;
  /** CR-007 slice 6a (הגדרות › חשמל והתקנים): the device-control screens' look, per installation - the style
   * ('smplwise' today's look, 'glass' the approved mockup's), the building screen's first view (a viewer's own toggle
   * wins), the sensors card / count, the climate strip, and the density. */
  'devices.style'?: 'smplwise' | 'glass';
  /** Design foundation (2026-10-01): the installation's skin (design/skins) and light / dark / auto choice (design/apply.ts). */
  'ui.skin'?: 'classic' | 'domus' | 'tesla' | 'bubble' | 'crystal' | 'infra' | 'soft';
  'ui.scheme'?: 'light' | 'dark' | 'auto';
  /** MOTIONSETTING-297: motion - auto (follow the OS reduction) | full (ignore it for non-essential motion) | reduced (zero durations); design/apply.ts. */
  'ui.motion'?: 'auto' | 'full' | 'reduced';
  /** SKINCOMP-297: the rail tone - `auto` (the skin's own rail) or `dark` (the skin's dark rail where it has one: Arx Infra = direction D). */
  'ui.rail_tone'?: 'auto' | 'dark';
  /** DOMUS-DEFAULT-2439 (owner round 33, Q-DES-3): the look of a selected chip (design/apply.ts CHIP_ON_MODES; default `strong`). */
  'ui.chip_selected'?: 'strong' | 'soft' | 'filled' | 'dark';
  /** 2.29.0: the panel entrance animation of the classic / domus skins (default on); design/apply.ts. */
  'ui.entry_animations'?: 'on' | 'off';
  /** 2.4.4: the accent colour and the switch-on colour - 'default' | a preset id | '#rrggbb' (design/brand.ts). */
  'ui.accent'?: string;
  'ui.toggle_on'?: string;
  /** CRY (2026-10-10): the background artwork behind the glass - the built-in day / night pair, none, or the installation's uploads
   * (design/background.ts). `ui.background_images` is read-only here: the version stamp of each uploaded slot, written by the upload routes. */
  'ui.background'?: 'builtin' | 'none' | 'custom';
  'ui.background_images'?: { day: string | null; night: string | null };
  /** Bubble foundation (2026-10-02): the installation's look dials (every dial present; shape in design/look.ts). A user's own partial `ui.look` (/me/prefs) wins per dial. */
  'ui.look'?: Record<string, unknown>;
  /** Release 0.1.155: the installation's custom colour palettes (design/palette.ts; the backend refuses a palette that fails the contrast checks). */
  'ui.palettes'?: Record<string, unknown>[];
  /** The palette of the style (styles/devices-themes.ts DEVICE_THEMES; 'default' today, no picker until 6b). */
  'devices.theme'?: string;
  'devices.default_view'?: 'cards' | 'tiles';
  'devices.show_sensors'?: 'true' | 'false';
  'devices.show_climate_strip'?: 'true' | 'false';
  'devices.density'?: 'comfortable' | 'compact';
  /** CR-007 6b: the device area's colour scheme - light (default), dark, or auto (the viewer's operating system). */
  'devices.scheme'?: 'light' | 'dark' | 'auto';
  /** 2.4.4: the glass screens' light / dark behaviour - follow the product's scheme (default) | always light | always dark. */
  'devices.glass_scheme'?: 'follow' | 'light' | 'dark';
  /** Owner 2026-09-30 (area redesign): the direction every area screen opens in - dense tiles | sequential sections. */
  'devices.area_design'?: 'tiles' | 'sections';
  /** AREA-PHONE-CAMS-FIRST-2600 (owner 09.12): on a phone, an area's generated layout puts the camera cards first (default true). */
  'devices.phone_cameras_first'?: 'true' | 'false';
  /** Release 0.1.149: what shows next to an area's name / in a floor's header (api/area-row.ts), read back as objects. */
  'devices.area_row'?: { items: string[]; climate: 'icon' | 'temp' | 'mode'; show_empty: boolean };
  'devices.floor_row'?: { items: string[] };
  /** CR-008 SmplWise Arx remote access (הגדרות › גישה מרחוק). */
  'remote.policy'?: 'flag' | 'any_role';
  /** CR-008 amendment (owner 2026-10-01): a system administrator signs in remotely without a per-user flag (default 'true'). */
  'remote.admins_default'?: 'true' | 'false';
  'remote.session'?: 'rolling_90d' | 'browser_session' | 'rolling_90d_idle_lock';
  'remote.idle_lock_minutes'?: number;
  'remote.default_profile'?: 'main' | 'sub';
  'remote.mse_fallback'?: 'true' | 'false';
  'remote.require_mfa_admin'?: 'true' | 'false';
  /** K11 (owner 2026-10-06): the TOTP second factor is optional (default); 'admins' refuses a remote sign-in of an administrator without one. */
  'security.second_factor_policy'?: 'optional' | 'admins';
  /** Security review 2.2.0 H1: 'enforce' (default) asks a new bearer sign-in (the phone app's own calls) for the factor too; 'off' = the pre-2.2.1 bearer path. */
  'security.second_factor_bearer'?: 'enforce' | 'off';
  /** MFA-STEPUP-TRAIN-2490: 'on' (default) = a change of settings, users or permissions needs a fresh code; 'off' = the code only at sign-in. */
  'security.step_up'?: 'on' | 'off';
  /** How long one confirmation counts, 0-30 minutes (default 5; 0 = every change). */
  'security.step_up_minutes'?: number;
  /** 'on' = the local channel (Ingress) asks too; 'off' (default) = the local network stays the way back in. */
  'security.step_up_local'?: 'on' | 'off';
  /** CR-008 P2: live streams one remote sign-in may hold open at once (default 16); the next one is refused (429). */
  'remote.max_live_streams'?: number;
  /** The stream the camera wall plays on the remote channel (default 'sub'; LAN / Ingress use media.wall_profile). */
  'remote.wall_profile'?: 'main' | 'sub';
  /** CR-008 P2: 'true' enforces the stricter CSP on the remote channel (default 'false': report-only). */
  'remote.csp_enforce'?: 'true' | 'false';
  /** 2026-10-06: the Android app download offer of the sign-in page (https address, optional version label and SHA-256); '' = the built-in default (ANDROID-DEFAULT-URL-2610). */
  'app.android_url'?: string;
  'app.android_version'?: string;
  'app.android_sha256'?: string;
  /** ANDROID-OFFER-SWITCH-2610 (owner 09.12): 'true' (default) | 'false' = the sign-in page offers no app at all (any source). */
  'app.android_offer'?: 'true' | 'false';
  /** 2.4.4: CR-021 self-update switch - 'true' (default) | 'false' (POST /system/update/apply is refused; Settings › Updates says so). */
  'update.apply_enabled'?: 'true' | 'false';
  /** CR-038: the optional tickets module - 'false' (default) hides its area and answers 404 on every tickets route; system.configure. */
  'tickets.enabled'?: 'true' | 'false';
}

/** `nvr_channels`: the recorder's channel capacity when known; `warnings`: advisory only, never blocks a save. */
export type SettingsResponse = { settings: ProductSettings; can_edit: boolean; /** TOPPILL-295: this caller may use the global search */ search_allowed?: boolean; nvr_channels?: number | null; warnings?: { key: string; message: string }[]; /** ANDROID-DEFAULT-URL-2610 (editors only) */ android_download?: AndroidDownloadStatus };
/** ANDROID-DEFAULT-URL-2610: which Android app the sign-in page offers ('off': switched off, ANDROID-OFFER-SWITCH-2610); `superseded`: a saved address lost (older or unlabelled version). */
export type AndroidDownloadStatus = { source: 'setting' | 'bundled' | 'builtin' | 'none' | 'off'; offered_version: string; saved_version: string; superseded: boolean };
export const getSettings = () => get<SettingsResponse>('settings');
export const patchSettings = (body: Partial<ProductSettings>) => patch<SettingsResponse>('settings', body);

interface LiveInfo {
  camera_id: string;
  profile: 'sub' | 'main';
  ws_path: string;
  transport_default: Transport;
  max_live_sessions: number;
  active_sessions: number;
  media_configured: boolean;
  /** LIVE-H265-2341: the codec family of each profile as the registry knows it */
  codecs?: { main: string | null; sub: string | null };
  h265?: { policy: 'auto' | 'sub' | 'transcode' | 'off'; max_transcodes: number; active_transcodes: number; transcode_hw?: 'auto' | 'off' };
}

// CR-FE-DEAD-CODE-2442 (O15 a): no caller yet - kept; built ahead by live video (go2rtc adapter, 0.1.x).
export const liveInfo = (cameraId: string, profile: 'sub' | 'main') => get<LiveInfo>(path`media/live/${cameraId}` + query({ profile }));
/** FIX-2632-REVIEW: a recorder whose streams the sync could not build - its saved name, the first error code, `streams` not built `of` how many. */
type SyncFailedRecorder = { recorder_id: string; name: string; code: string; streams: number; of: number };
type SyncStreamsResult = { created: number; updated: number; unchanged: number; skipped?: number; streams: string[]; foreign_streams_untouched: number; failed_recorders?: Record<string, string>; failed_recorder_details?: SyncFailedRecorder[]; forced?: boolean };
/** `force` (FIX-2632-REVIEW): write every recorder-channel stream again whatever the video server lists (viewers reconnect). */
export const syncStreams = (force = false) => post<SyncStreamsResult>('media/streams/sync' + query({ force: force || undefined }));
/** FIX-2632-REVIEW: the recorders a stream sync left unbuilt, as one line for its message ("חניון: 2 מתוך 32 זרמים (nvr_not_supported)"); '' when none. */
export function syncFailedText(r: Pick<SyncStreamsResult, 'failed_recorders' | 'failed_recorder_details'>): string {
  const details = r.failed_recorder_details?.length
    ? r.failed_recorder_details
    : Object.entries(r.failed_recorders ?? {}).map(([recorder_id, code]) => ({ recorder_id, name: recorder_id, code, streams: 0, of: 0 }));
  return details
    .map((f) => (f.of > 0 ? tr('{name}: {n} מתוך {m} זרמים ({code})', { name: f.name || f.recorder_id, n: f.streams, m: f.of, code: f.code }) : tr('{name} ({code})', { name: f.name || f.recorder_id, code: f.code })))
    .join(', ');
}
/** GO2RTC-STREAM-SYNC-2436: `online` = go2rtc pulls the stream right now. go2rtc connects a source on demand, so a stream nobody
 * watches is `idle` - ready, not down (lab 12.11: 41/41 idle between viewers, every one played in under a second). */
type MediaStreamState = 'active' | 'idle' | 'no_source';
export type MediaStream = { name: string; online: boolean; state?: MediaStreamState; consumers?: number; sources: string[] };
export const listStreams = () => get<{ go2rtc: Record<string, unknown>; streams: MediaStream[]; foreign_streams: number }>('media/streams');

/** The words a stream row shows (an older server without `state`: from `online`). */
export function streamStateLabel(st: Pick<MediaStream, 'online' | 'state' | 'consumers'>): { state: MediaStreamState; text: string } {
  const state: MediaStreamState = st.state ?? (st.online ? 'active' : 'idle');
  if (state === 'active') return { state, text: st.consumers ? tr('פעיל כעת · {consumers} {v}', { consumers: st.consumers, v: st.consumers === 1 ? tr('צופה') : tr('צופים') }) : tr('פעיל כעת') };
  if (state === 'no_source') return { state, text: tr('ללא מקור') };
  return { state, text: tr('מוכן (מתחבר בצפייה)') };
}
export const listSessions = () => get<{ sessions: { id: string; camera_id: string; stream: string; username: string; seconds: number; bytes_down: number }[]; max_live_sessions: number }>('media/sessions');

/** Snapshot URL; `bust` forces the browser past its cache (the server keeps its own max-age). */
export function snapshotUrl(cameraId: string, bust?: number): string {
  return apiUrl(path`cameras/${cameraId}/snapshot.jpg` + query({ t: bust || undefined }));
}

/** ws(s):// URL of the live relay for a camera, relative to the page (works under Ingress). */
/** `h265` (LIVE-H265-2341): whether this device decodes H.265 over the transport of this attempt (api/h265-support.ts);
 * '' = not said (the server plays the stream as it is). `fallback` (VIDEO-SUB-FALLBACK-2402): why this main socket replaces the sub stream
 * (sw-live-player; recorded on the session's audit rows). */
/** WEBRTC-REACH-2590: `transportFallback` (`ice_timeout` | `ice_remembered`) - this MSE socket replaces a WebRTC attempt whose ICE never
 * connected, for the session's audit rows (routers/media.py `transport_fallback`). */
export function liveWsUrl(cameraId: string, profile: 'sub' | 'main', h265: '' | '0' | '1' = '', fallback = '', transportFallback = ''): string {
  const u = new URL(apiUrl(path`media/live/${cameraId}/ws` + query({ profile, h265: h265 || undefined, fallback: fallback || undefined, transport_fallback: transportFallback || undefined })));
  u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:';
  return u.toString();
}

/** ws(s):// URL of a live relay path the server named (`live_path` of a resolved camera card: a standalone camera shown live).
 * Two server conventions exist: the camera card names a path under the API base (`media/live-ha/<id>/ws`), the station
 * live / listen / talk routes name it from the page dir (`api/v1/access-control/...`). STATION-WS-PATH-2381: the second
 * went through `apiUrl` and doubled the prefix (`api/v1/api/v1/...`, a 403 in the add-on), so no station socket ever opened. */
export function relayWsUrl(path: string, transportFallback = ''): string {
  const rel = path.replace(/^\/+/, '');
  const u = new URL(rel.startsWith('api/v1/') ? resourceUrl(rel) : apiUrl(rel));
  u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:';
  if (transportFallback) u.searchParams.set('transport_fallback', transportFallback); // WEBRTC-REACH-2590 (a standalone camera's live socket)
  return u.toString();
}

/* The camera's detection configuration (T075) and capability facts (T045 / T012) are the backend's response models
 * (smplwise_vms/backend/smplwise/wire/cameras.py, generated into ./generated/wire-cameras.ts; code review 07:F8 step 2). Coordinates
 * are in the device's own normalized frame; 'unknown' is an honest state. NVRMASK-295: a mask region's `enabled` is the parser's verdict
 * (master on + polygon), `device_enabled` the device's own flag. Narrowed on purpose: `video` (the stored encodings document) is typed
 * with the hand-written CameraEncoding. */
export type CameraZones = CamWire.CameraZones;
export const cameraZones = (cameraId: string, refresh = false) => get<CameraZones>(path`cameras/${cameraId}/zones` + query({ refresh: refresh || undefined }));

export type CameraCapabilities = Omit<CamWire.CameraCapabilities, 'video'> & {
  /** CR-008 D7: the stream encodings from the capability registry (the last discovery), with the settings hint. */
  video: CameraEncoding | null;
};
export const cameraCapabilities = (cameraId: string, refresh = false) => get<CameraCapabilities>(path`cameras/${cameraId}/capabilities` + query({ refresh: refresh || undefined }));


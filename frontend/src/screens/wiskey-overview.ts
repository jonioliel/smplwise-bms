import { uiLocale } from '../i18n/locale';
import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import '../components/sw-dropdown';
import type { DropdownChange } from '../components/sw-dropdown';
import '../components/sw-page';
import '../components/sw-card';
import '../components/sw-badge';
import '../components/sw-chip';
import '../components/sw-icon';
import '../components/sw-kpi';
import '../components/sw-button';
import '../components/sw-state-panel';
import '../components/sw-dialog';
import '../components/sw-field';
import '../components/sw-segmented';
import '../components/wk-station-picture';
import type { SegmentedChange } from '../components/sw-segmented';
import type { PanelState } from '../components/sw-state-panel';
import type { StateKind } from '../components/sw-badge';
import { can, canAnywhere, cap, isApi, session } from '../api/session';
import { holdsDoorPermission } from '../access-control/access';
import { ApiError, describeError } from '../api/client';
import {
  actionOutcome,
  getIntercomOverview,
  getIntercomTtsEngines,
  intercomSnapshotUrl,
  releaseIntercomDoor,
  signalIntercomCall,
  speakAtIntercom,
  subscribeIntercom,
  type IntercomCallCommand,
  type IntercomCallResult,
  type IntercomCameraAccess,
  type IntercomFeed,
  type IntercomFeedState,
  type IntercomLock,
  type IntercomOverview,
  type IntercomStation,
  type IntercomTtsEngines,
  type IntercomTtsStatus,
} from '../api/intercom';
import { formatLocalTime, t, UTC_ZONE } from './wiskey-format';
import { effectiveTransport, productSettings } from '../api/prefs';
import { wallProfileOf } from '../api/camera-card';
import type { ProductSettings } from '../api/media';
import { parseMediaMode, type StationMediaMode } from '../api/station-media';
import { smt } from '../i18n/wiskey-station-media';
// STATION-LIVE-TOGGLE-2770: the door card's camera as a picture or live video (the choice shared with the stations screen), its still's phases
import { cardLive, chooseAll, chooseOne, currentPicture, generalToggle, LIVE_RETRY_MS, lockFact, pictureOf, PICTURE_EVENT, savePicture, stationMediaFor, StillWatch, videoOf, type PictureChoice, type PictureMode } from '../wiskey/station-picture';
import { TTS_FIXED_NONE, languageFor, languageName, parseTtsFixed, resolveTtsPick, type TtsFixed } from '../api/tts-default';
import { fill as tfill, ttt } from '../i18n/tts-default';
import { timeText } from '../api/day-format';
import { tr } from '../i18n/msg/wiskey';
import { doorFailure, doorSuccess, type DoorOutcome } from '../api/door-result';
// STATION-CAPS-2600: a door is offered only when the station reports its relay (today's behaviour while not reported)
import { loadStationCaps } from '../api/station-capabilities';
import { askedDoor } from '../access-control/door-question';
import { can as capCan, canCall, canDoor, capsNoteAt, capsView, isReadOnly, LEGACY_VIEW, type CapsView } from '../access-control/station-caps-logic';
import { counted } from '../i18n/core';

/** WisKey's door filter (wiskey-v4-overview.ts `WiskeyDoorFilter`). */
type DoorFilter = 'all' | 'online' | 'attention';

const PAGE = 12; // WisKey's entry center never shows more than 12 doors a page (fitWall capacity ceiling)
const POLL_MS = 30000; // WisKey's own panel polls `overview` every 30 s; used here only while the notices are down
// Camera stills are refreshed on this codebase's own poster cadence: live-wall.ts re-busts its NVR posters every 60 s,
// which is also the server cache's default (`snapshots.max_age_s`). WisKey's own panel re-reads every 10 s (camera.ts),
// but a faster tick here would only be answered from the server's 60 s cache.
const POSTER_MS = 60_000;
/** Why a station camera's still cannot be had, in words (feed `camera_access`, and the station itself). */
const STILL_TEXT: Record<Exclude<IntercomCameraAccess, 'ready'> | 'offline', string> = {
  offline: tr('העמדה אינה מחוברת - אין תמונה עדכנית'),
  unavailable: tr('אין תמונה מהמצלמה כרגע'),
  // STATION-AKUVOX-NO-ACCOUNT-2780: the card that really holds the account (screens/system-setup.ts renderWiskeyCard), not the platform's options
  no_credentials: tr('לא הוגדר חשבון וידאו לעמדה. מגדירים בהגדרות ‹ חיבורים ‹ "מצלמות עמדות WisKey"'),
  no_host: tr('WisKey לא מסר את כתובת העמדה, ולכן אין ממנה תמונה'),
  no_media: tr('שרת המדיה לא הוגדר, ולכן אין תמונות מצלמה'),
  // AKUVOX-MEDIA-2700: the station's camera through the system's own camera (no host from WisKey)
  bridge_too_old: tr('רכיב החיבור ישן מדי להצגת מצלמת העמדה - יש לעדכן אותו לגרסה 0.3.1 ומעלה'),
  needs_admin: tr('מצלמת העמדה תוצג אחרי שמנהל יפתח אותה פעם אחת או יפעיל לה שידור חי בהגדרות המצלמות'),
};
const ARM_MS = 4000; // a call control's second tap must follow the first within this long ...
const ARM_MIN_MS = 500; // ... and not sooner: a double-click / double-tap is one gesture, not a confirmation
// After a release with an unknown outcome the relay's button waits as long as the backend holds that relay: its answer
// says how long (`details.retry_after_s`). Without it (the connection itself failed) the longest the backend can hold
// it: ha_client's 60 s call limit plus the 10 s hold after an unknown outcome.
const UNKNOWN_HOLD_FALLBACK_MS = 70_000;

function holdMs(err: unknown): number {
  const s = err instanceof ApiError ? Number(err.body?.details?.retry_after_s) : NaN;
  return Number.isFinite(s) && s >= 0 ? Math.ceil(s * 1000) : UNKNOWN_HOLD_FALLBACK_MS;
}
const TTS_MAX = 500; // WisKey's own limit (audio_tts.py), after collapsing whitespace

const CALL_LABELS: Record<IntercomCallCommand, string> = { answer: tr('מענה'), reject: tr('דחייה'), hangUp: tr('סיום שיחה') };

type Tone = 'ok' | 'info' | 'warn' | 'err'; // DOOR-RESULT-2630: info - a release only "received" (neutral)

/** A physical action that did not succeed, as the caller must read it. Only a structured "not sent" / "refused" from
 * the backend is a plain failure; everything else - including a dropped connection or a proxy error, which
 * describeError would show as a plain "no connection" - is "outcome unknown", in amber, never a reassurance that
 * nothing happened (T054 review S4). */
function failure(err: unknown): { tone: Tone; text: string; unknown: boolean } {
  const outcome = actionOutcome(err);
  if (outcome !== 'unknown') return { tone: 'err', text: describeError(err), unknown: false };
  // the backend's own "unknown" message already says what to do; any other failure gets that advice here
  const text =
    err instanceof ApiError && err.body?.details?.outcome === 'unknown'
      ? tr('לא ידוע אם הפקודה בוצעה: {message}', { message: err.message })
      : tr('לא ידוע אם הפקודה בוצעה: לא התקבלה תשובה ברורה מהשרת ({error}). בדקו במצלמה או במקום לפני שמנסים שוב.', { error: describeError(err) });
  return { tone: 'warn', text, unknown: true };
}

/** Only what WisKey's answer says: the device acknowledgement and the call state observed afterwards. */
function callText(c: IntercomCallResult): string {
  const ack = c.acknowledged === true ? tr('העמדה אישרה קבלה') : tr('לא התקבל אישור קבלה מהעמדה');
  const seen = c.observation === 'unavailable' || !c.observed_state ? tr('מצב השיחה אחרי הפקודה לא נקרא') : `${tr('מצב שנצפה אחרי הפקודה: {state}', { state: t(c.observed_state) })}${c.observation === 'unchanged' ? ` (${tr('לא השתנה')})` : ''}`;
  return `${tr('{command} נשלח', { command: CALL_LABELS[c.command as IntercomCallCommand] ?? c.command })} · ${ack} · ${seen}`;
}

const TTS_REASONS: Record<string, string> = {
  connection_lost: tr('החיבור לתשתית המערכת נותק'),
  tts_cancelled: tr('בוטלה'),
  tts_generation_timeout: tr('ההקראה לא הוכנה בזמן'),
  tts_generation_failed: tr('מנוע ההקראה נכשל'),
  tts_audio_too_long: tr('ההקראה ארוכה מדי'),
  tts_playback_failed: tr('ההשמעה בעמדה נכשלה'),
  audio_busy: tr('ערוץ השמע של העמדה תפוס'),
};

function ttsText(s: IntercomTtsStatus): string {
  switch (s.state) {
    case 'started':
      return tr('הכרזה: נשלחה ל־WisKey');
    case 'generating':
      return tr('הכרזה: מכינה את ההקראה…');
    case 'speaking':
      return tr('הכרזה: מושמעת בעמדה…');
    case 'completed':
      return tr('הכרזה: WisKey סיים להשמיע אותה. אין אישור שנשמעה בפועל.');
    default:
      return tr('הכרזה: נעצרה ({reason})', { reason: TTS_REASONS[s.reason ?? ''] ?? s.reason ?? tr('ללא סיבה') });
  }
}

function lockLabel(station: IntercomStation, lock: IntercomLock): string {
  return station.locks.length > 1 ? askedDoor(station.locks, lock.physical_index, (n) => tr('מנעול {n}', { n })) : '';
}

const DEMO: IntercomOverview = {
  version: 'demo',
  api_version: 1,
  default_zone: { kind: 'iana', name: 'Asia/Jerusalem' },
  // i18n-keep-start: WisKey demo data - the names of the demo installation (shown only in the demo mode, with no server), not interface text
  stations: [
    { id: 'd1', name: 'שער ראשי', online: true, call_state: 'ringing', sync_state: 'synced', lock_enabled: true, lock_count: 1, locks: [{ physical_index: 1, name: null }], has_camera: true, camera_entity: null, last_error: null, last_seen: '2026-09-27T08:00:00+03:00', zone: { kind: 'iana', name: 'Asia/Jerusalem' } },
    { id: 'd2', name: 'לובי', online: true, call_state: 'idle', sync_state: 'synced', lock_enabled: true, lock_count: 2, locks: [{ physical_index: 1, name: 'כניסה' }, { physical_index: 2, name: 'מחסום' }], has_camera: true, camera_entity: null, last_error: null, last_seen: '2026-09-27T08:00:00+03:00', zone: { kind: 'iana', name: 'Asia/Jerusalem' } },
    { id: 'd3', name: 'חניון', online: true, call_state: 'idle', sync_state: 'pending', lock_enabled: false, lock_count: 0, locks: [], has_camera: true, camera_entity: null, last_error: null, last_seen: '2026-09-27T08:00:00+03:00', zone: { kind: 'iana', name: 'Asia/Jerusalem' } },
    { id: 'd4', name: 'מחסן', online: false, call_state: 'unavailable', sync_state: 'offline', lock_enabled: true, lock_count: 1, locks: [{ physical_index: 1, name: null }], has_camera: false, camera_entity: null, last_error: null, last_seen: '2026-09-26T19:02:00+03:00', zone: null },
  ],
  // i18n-keep-end
};

/** The honest message for each feed state the entry center cannot show stations in (the activity log reuses it). */
const FEED_PANELS: Record<Exclude<IntercomFeedState, 'ready'>, { panel: PanelState; heading: string; hint: string }> = {
  ha_not_configured: {
    panel: 'stale',
    heading: tr('WisKey אינו מחובר בסביבה הזו'),
    hint: tr('ל־Arx אין כאן גישה לתשתית המערכת, ולכן אין נתוני אינטרקום להצגה. במערכת המותקנת המסך מתחבר לאינטגרציית WisKey (hikvision_intercom) מעצמו.'),
  },
  connecting: { panel: 'loading', heading: tr('מתחבר ל־WisKey…'), hint: tr('הנתונים יופיעו ברגע שתשתית המערכת תענה.') },
  ha_unavailable: { panel: 'stale', heading: tr('תשתית המערכת אינה זמינה כרגע'), hint: tr('אין חיבור לתשתית המערכת, ולכן אין נתוני אינטרקום עדכניים. החיבור מתחדש אוטומטית.') },
  not_installed: {
    panel: 'empty',
    heading: tr('אינטגרציית WisKey אינה מותקנת'),
    hint: tr('תשתית המערכת לא מכירה את הפקודות של WisKey (hikvision_intercom). אחרי התקנה המסך יתחבר אליה מעצמו תוך כמה דקות.'),
  },
  forbidden: { panel: 'forbidden', heading: tr('WisKey דחה את הגישה של Arx'), hint: tr('המשתמש של המערכת אינו מורשה בהרשאות של WisKey, ולכן אין נתונים להצגה.') },
  error: { panel: 'error', heading: tr('WisKey החזיר שגיאה'), hint: tr('הבקשה ל־WisKey לא הושלמה. הניסיון יחזור אוטומטית.') },
};

/** The feed badge in a WisKey page's header (kind and label per feed state), shared by the WisKey screens. */
function feedBadge(state: IntercomFeedState, version?: string | null): { kind: StateKind; label: string } {
  const kind: StateKind = state === 'ready' ? 'live' : state === 'connecting' ? 'unknown' : state === 'forbidden' ? 'forbidden' : state === 'error' ? 'error' : 'offline';
  const label = state === 'ready' ? `${tr('מחובר ל־WisKey')}${version ? ` ${version}` : ''}` : state === 'connecting' ? tr('מתחבר') : tr('לא מחובר');
  return { kind, label };
}

/**
 * WisKey tab: the entry center (CR-005 phase 1a, read-only). Ported from the owner's WisKey frontend - the WisKey 04
 * overview (`wiskeyOverview()`, wiskey-v4-overview.ts: stats, search, door filter, door grid, recent activity,
 * attention) and the station last-access block (panel.ts `lastAccess()`) - with WisKey's `hass.callWS` replaced by the
 * SMPLWISE API and WisKey's styles replaced by SMPLWISE's own components.
 *
 * Phase 3 (owner-approved, `access.release` only): per-door physical actions - release (behind a confirmation dialog,
 * which WisKey's own panel does not have), call answer / reject / hang up (two taps: the first arms, the second sends;
 * shown only while the station is ringing or in a call), and a spoken announcement composed in a dialog. Each result is
 * shown as exactly what WisKey said - a release is "accepted", never "the door opened". No edit controls.
 *
 * Each door card with a camera shows a still of it, as WisKey's own overview does (`hikvision-intercom-camera`,
 * `.live=${false}`): the backend grabs one frame of the station's stream through go2rtc, re-read every POSTER_MS.
 * No live video here.
 */
@customElement('wiskey-overview')
export class WiskeyOverview extends LitElement {
  @state() private feed: IntercomFeed | null = null;
  @state() private caps: CapsView = LEGACY_VIEW;
  @state() private error = '';
  @state() private forbidden = false;
  @state() private query = '';
  @state() private filter: DoorFilter = 'all';
  @state() private page = 0;
  // physical actions
  @state() private confirmRelease: { station: IntercomStation; lock: IntercomLock } | null = null;
  @state() private releasing = new Set<string>(); // `${station}/${lock}` releases waiting for WisKey
  @state() private results: Record<string, { tone: Tone; text: string; door?: DoorOutcome }> = {}; // per station: the last action's outcome (DOOR-RESULT-2630: door for a release)
  @state() private held: Record<string, number> = {}; // `${station}/${lock}` -> until when a release stays blocked (unknown outcome)
  @state() private callBusy = new Set<string>();
  /** The armed call control: which station and command, when (performance.now) and in which call state it was armed. */
  @state() private armed: { id: string; command: IntercomCallCommand; at: number; callState: string } | null = null;
  private holdTimer = 0;
  @state() private speakFor: IntercomStation | null = null;
  @state() private engines: IntercomTtsEngines | null = null;
  @state() private enginesNote = '';
  @state() private ttsEngine = '';
  @state() private ttsLanguage = '';
  @state() private ttsMessage = '';
  @state() private ttsBusy = false;
  @state() private ttsError = '';
  @state() private ttsStatus: Record<string, IntercomTtsStatus> = {};
  /** TTS-DEFAULT-ENGINE-2400: the installation's fixed choice, what it preselected, and what of it is missing right now. */
  @state() private ttsFixed: TtsFixed = TTS_FIXED_NONE;
  @state() private ttsPreselected = '';
  @state() private ttsMissingEngine: string | null = null;
  @state() private ttsMissingLanguage: string | null = null;
  private enginesAt = 0;
  private armTimer = 0;
  /** Cache-buster of the camera stills (media.ts snapshotUrl convention); bumped every POSTER_MS. */
  @state() private posterBust = Date.now();
  /** STATION-LIVE-TOGGLE-2770 (owner 21.12: a grey square labelled "צילום" and no picture): which still of each station loaded or failed,
   * and its own retries - loading shows a shimmer and a word, a failure says so with "נסה שוב" and is asked again by itself. */
  private stills = new StillWatch(
    () => this.requestUpdate(),
    (id, bust) => intercomSnapshotUrl(id, bust),
  );
  private posterTimer = 0;
  /** STATION-LIVE-TOGGLE-2770: the administrator setting `access.station_media`, the user's picture / live choice (shared with the stations
   * screen) and when a card's stream last failed. */
  @state() private mediaMode: StationMediaMode = 'off';
  @state() private picture: PictureChoice = currentPicture(session.me?.user?.id);
  @state() private liveFailed: Record<string, number> = {};
  private liveTimer = 0;
  private settings: ProductSettings | null = null;
  /** The rendered feed's `camera_access` (set by renderPage for its children). */
  private cameraAccess: Record<string, IntercomCameraAccess> = {};
  private stop: (() => void) | null = null;
  private poll = 0;
  private loading = false;
  private loadAgain = false;

  connectedCallback() {
    super.connectedCallback();
    if (!isApi()) return;
    if (!can('access.read')) {
      this.forbidden = true;
      return;
    }
    void this.load();
    void this.readMedia();
    window.addEventListener(PICTURE_EVENT, this.onPicture);
    this.picture = currentPicture(session.me?.user?.id); // the signed-in user is known by now (the shell draws a screen after `me`)
    // as live-wall.ts: a new cache-buster on a fixed cadence (skipped while the tab is hidden - nobody sees it)
    this.posterTimer = window.setInterval(() => {
      if (!document.hidden) this.posterBust = Date.now();
    }, POSTER_MS);
    this.stop = subscribeIntercom(
      (m) => {
        if (m.type === 'intercom_tts') this.ttsStatus = { ...this.ttsStatus, [m.status.station_id]: m.status };
        else if (m.type !== 'heartbeat') void this.load();
      },
      (connected) => {
        this.setPolling(!connected);
        if (connected) void this.load(); // notices sent while the socket was down are gone: catch up now
      },
    );
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.stop?.();
    this.stop = null;
    this.setPolling(false);
    window.clearInterval(this.posterTimer);
    window.clearTimeout(this.armTimer);
    window.clearTimeout(this.holdTimer);
    window.removeEventListener(PICTURE_EVENT, this.onPicture);
    window.clearTimeout(this.liveTimer);
    this.stills.dispose();
  }

  // ------------------------------------------------------------------ STATION-LIVE-TOGGLE-2770: picture or live video on the door cards

  private async readMedia() {
    try {
      this.settings = await productSettings();
      this.mediaMode = parseMediaMode(this.settings as unknown as Record<string, unknown>);
    } catch {
      /* the setting stays off: the stills, as before */
    }
  }

  private onPicture = () => {
    this.picture = currentPicture(session.me?.user?.id);
    this.requestUpdate();
  };

  private setPicture(next: PictureChoice) {
    this.picture = next;
    this.liveFailed = {};
    savePicture(session.me?.user?.id, next);
  }

  private canLive(): boolean {
    return isApi() && canAnywhere('video.live') && cap('go2rtc');
  }

  /** The door card's camera: its own key and what it shows; null without a camera (the card as before). */
  private cardPicture(s: IntercomStation) {
    if (!s.camera_entity || !isApi()) return null;
    const mode: PictureMode = pictureOf(this.picture, s.id);
    const read = this.mediaMode === 'off' || mode !== 'live' ? undefined : stationMediaFor(s.id);
    const r = cardLive(mode, {
      mediaMode: this.mediaMode,
      canLive: this.canLive(),
      hasCamera: true,
      online: s.online,
      capsVideo: capCan(this.caps, s.id, 'video').allowed,
      video: read === undefined ? undefined : videoOf(read, wallProfileOf(this.settings), effectiveTransport(this.settings)),
      drawer: false, // the entry center has no drawer of its own
      failedAt: this.liveFailed[s.id] ?? 0,
      now: Date.now(),
    });
    return { ...r, mode };
  }

  private onPictureToggle = (e: Event) => {
    const d = (e as CustomEvent<{ stationId: string; mode: PictureMode }>).detail;
    if (d?.stationId) this.setPicture(chooseOne(this.picture, d.stationId, d.mode));
  };

  private onPictureFailed = (e: Event) => {
    const id = (e as CustomEvent<{ stationId: string }>).detail?.stationId;
    if (!id || this.liveFailed[id]) return;
    this.liveFailed = { ...this.liveFailed, [id]: Date.now() };
    this.armLiveRetry();
  };

  /** A failed stream is tried again after LIVE_RETRY_MS (one re-render when the earliest wait ends, then the next). */
  private armLiveRetry() {
    window.clearTimeout(this.liveTimer);
    const at = Object.values(this.liveFailed);
    if (!at.length) return;
    this.liveTimer = window.setTimeout(() => {
      const now = Date.now();
      this.liveFailed = Object.fromEntries(Object.entries(this.liveFailed).filter(([, t]) => now - t < LIVE_RETRY_MS));
      this.armLiveRetry();
    }, Math.max(0, Math.min(...at) + LIVE_RETRY_MS - Date.now()) + 50);
  }

  /** The toolbar's common choice: a picture or live video for every door. */
  private renderPictureChoice(all: readonly IntercomStation[]) {
    const g = generalToggle({ mediaMode: this.mediaMode, canLive: this.canLive(), cameras: all.filter((s) => s.camera_entity).length });
    if (g.kind === 'hidden') return nothing;
    const t = smt().picture;
    const off = g.kind === 'off';
    return html`<span class="picture" data-wiskey-picture-choice=${off ? 'off' : 'on'}>
      <sw-segmented
        data-wiskey-picture-all
        label=${t.group}
        ?disabled=${off}
        value=${off ? 'still' : this.picture.all}
        .options=${[
          { value: 'still', label: t.still, icon: html`<sw-icon name="image" size=${15}></sw-icon>`, attrs: { 'data-picture': 'still' }, ...(off ? { title: t.offHint } : {}) },
          { value: 'live', label: t.live, icon: html`<sw-icon name="live" size=${15}></sw-icon>`, attrs: { 'data-picture': 'live' }, ...(off ? { title: t.offHint } : {}) },
        ]}
        @change=${(e: CustomEvent<SegmentedChange>) => this.setPicture(chooseAll(this.picture, e.detail.value as PictureMode))}
      ></sw-segmented>
      ${off ? html`<span class="why" data-wiskey-picture-off title=${t.offHint}>${t.off}</span>` : nothing}
    </span>`;
  }

  private setPolling(on: boolean) {
    window.clearInterval(this.poll);
    this.poll = on ? window.setInterval(() => void this.load(), POLL_MS) : 0;
  }

  /** Single-flight refetch with coalescing, as WisKey's own `refresh()` (`_refreshAgain`). */
  private async load() {
    if (this.loading) {
      this.loadAgain = true;
      return;
    }
    this.loading = true;
    try {
      do {
        this.loadAgain = false;
        try {
          this.feed = await getIntercomOverview();
          void loadStationCaps().then((r) => (this.caps = capsView(r)));
          this.error = '';
          this.dropStaleArm();
        } catch (err) {
          if (err instanceof ApiError && err.status === 403) this.forbidden = true;
          else this.error = describeError(err);
        }
      } while (this.loadAgain);
    } finally {
      this.loading = false;
    }
  }

  // ------------------------------------------------------------------ physical actions (access.release / access.call)

  /** Calls and announcements (2.4.9, owner decision 2026-10-13): `access.call` anywhere a station can be; the server's call /
   * announcement routes decide again per station. `access.read` alone only shows the stations. */
  private canAct(): boolean {
    return isApi() && canAnywhere('access.call');
  }

  /** CR-033 D3: the open button follows the one door rule per station (`door_access`, from the server: `access.doors.open` -
   * legacy name `access.release` - on the station or `door.unlock` on its mapped lock); the release route decides again. */
  private canOpen(s: IntercomStation): boolean {
    const access = this.feed?.door_access;
    return isApi() && (access ? !!access[s.id] : holdsDoorPermission((p) => can(p)));
  }

  private setResult(stationId: string, tone: Tone, text: string, door?: DoorOutcome) {
    this.results = { ...this.results, [stationId]: door ? { tone, text, door } : { tone, text } };
  }

  private isHeld(key: string): boolean {
    return (this.held[key] ?? 0) > Date.now();
  }

  /** After an unknown outcome the relay's button waits (the backend holds the relay too): nobody fires a second release
   * straight into an ambiguous state. */
  private hold(key: string, ms: number) {
    const until = Date.now() + ms;
    this.held = { ...this.held, [key]: Math.max(this.held[key] ?? 0, until) };
    window.clearTimeout(this.holdTimer);
    const next = Math.min(...Object.values(this.held).filter((t) => t > Date.now()));
    if (Number.isFinite(next)) this.holdTimer = window.setTimeout(() => (this.held = { ...this.held }), next - Date.now() + 50); // re-render when one ends
  }

  private askRelease(station: IntercomStation, lock: IntercomLock) {
    const key = `${station.id}/${lock.physical_index}`;
    if (this.releasing.has(key) || this.isHeld(key)) return;
    this.confirmRelease = { station, lock };
  }

  /** Runs only from the confirmation dialog's own button: the release is never one click away. */
  private async doRelease() {
    const c = this.confirmRelease;
    if (!c) return;
    const key = `${c.station.id}/${c.lock.physical_index}`;
    if (this.releasing.has(key) || this.isHeld(key)) return;
    this.releasing = new Set([...this.releasing, key]);
    try {
      // a success reply always means `accepted: true` (anything else is raised as "outcome unknown" by the backend); DOOR-RESULT-2630: worded
      // by what the answer says - accepted / completed / received (api/door-result.ts, the stations screen's words), never "opened"
      const r = doorSuccess(await releaseIntercomDoor(c.station.id, c.lock.physical_index));
      const at = timeText(new Date(), { seconds: true });
      this.setResult(c.station.id, r.tone, `${r.text} · ${at}`, r.outcome); // review 2630 M1: `warn` when the relay did not read back at rest
    } catch (err) {
      const f = failure(err);
      this.setResult(c.station.id, f.tone, f.text, doorFailure(err).outcome);
      // an unknown outcome, or the backend saying an earlier release of this relay is still unresolved: wait it out
      if (f.unknown || (err instanceof ApiError && err.code === 'intercom_release_in_progress')) this.hold(key, holdMs(err));
    } finally {
      const next = new Set(this.releasing);
      next.delete(key);
      this.releasing = next;
      if (this.confirmRelease === c) this.confirmRelease = null;
    }
  }

  /** Call controls take two taps: the first arms the button for ARM_MS, the second sends. Lighter than the release
   * dialog - the operator is already dealing with a ringing call - but never a single stray gesture: the second click
   * of a double-click (`detail > 1`) and any tap sooner than ARM_MIN_MS after arming are ignored, and an arm is only
   * good for the call state it was made in (see dropStaleArm). */
  private onCall(e: MouseEvent, station: IntercomStation, command: IntercomCallCommand) {
    if (this.callBusy.has(station.id) || this.feed?.state !== 'ready') return;
    if (e.detail > 1) return; // the 2nd (3rd ...) click of one multi-click: the same gesture as the arming click
    const a = this.armed;
    if (a && a.id === station.id && a.command === command && a.callState === station.call_state) {
      if (performance.now() - a.at < ARM_MIN_MS) return; // too quick to be a deliberate second tap
      window.clearTimeout(this.armTimer);
      this.armed = null;
      void this.sendCall(station, command);
      return;
    }
    window.clearTimeout(this.armTimer);
    this.armed = { id: station.id, command, at: performance.now(), callState: station.call_state };
    this.armTimer = window.setTimeout(() => (this.armed = null), ARM_MS);
  }

  /** An arm belongs to the call it was made for: when that station's call state changed (answered elsewhere, ended,
   * went offline), the arm is dropped - never left to fire against a call that no longer exists. */
  private dropStaleArm() {
    const a = this.armed;
    if (!a) return;
    const s = this.feed?.overview?.stations.find((x) => x.id === a.id);
    if (this.feed?.state !== 'ready' || !s || !s.online || s.call_state !== a.callState) {
      window.clearTimeout(this.armTimer);
      this.armed = null;
    }
  }

  private async sendCall(station: IntercomStation, command: IntercomCallCommand) {
    this.callBusy = new Set([...this.callBusy, station.id]);
    try {
      const r = await signalIntercomCall(station.id, command);
      if (r.call) this.setResult(station.id, r.call.acknowledged === true ? 'ok' : 'warn', callText(r.call));
    } catch (err) {
      const f = failure(err);
      this.setResult(station.id, f.tone, f.text);
    } finally {
      const next = new Set(this.callBusy);
      next.delete(station.id);
      this.callBusy = next;
      void this.load(); // the call state changed (or should have): WisKey's own panel refetches too
    }
  }

  private openSpeak(station: IntercomStation) {
    this.speakFor = station;
    this.ttsMessage = '';
    this.ttsError = '';
    // TTS-DEFAULT-ENGINE-2400: every opening starts from the fixed engine / language again (the last opening's pick was for that one)
    if (!this.engines || Date.now() - this.enginesAt > 60_000) void this.loadEngines();
    else void this.applyFixed();
  }

  private async loadEngines() {
    this.enginesNote = '';
    this.enginesAt = Date.now();
    try {
      const r = await getIntercomTtsEngines();
      if (r.tts) {
        this.engines = r.tts;
        await this.applyFixed();
        if (!r.tts.engines.length) this.enginesNote = tr('אין בתשתית המערכת מנוע הקראה (TTS) ש־WisKey יכול להשתמש בו.');
      } else {
        this.enginesNote = r.state === 'unsupported' ? tr('גרסת WisKey המותקנת אינה תומכת בהכרזות.') : tr('רשימת מנועי ההקראה אינה זמינה כרגע ({reason}).', { reason: r.last_error ?? r.state });
      }
    } catch (err) {
      this.enginesNote = describeError(err);
    }
  }

  /** TTS-DEFAULT-ENGINE-2400: the preselection - the installation's fixed engine and language (api/tts-default.ts); a fixed engine WisKey
   * does not list right now selects nothing and is named in the dialog, never replaced by another engine. */
  private async applyFixed() {
    try {
      this.ttsFixed = parseTtsFixed((await productSettings()) as unknown as Record<string, unknown>);
    } catch {
      this.ttsFixed = TTS_FIXED_NONE;
    }
    const pick = resolveTtsPick(this.engines, this.ttsFixed);
    this.ttsEngine = pick.engine;
    this.ttsLanguage = pick.language;
    this.ttsPreselected = pick.engine;
    this.ttsMissingEngine = pick.missingEngine;
    this.ttsMissingLanguage = pick.missingLanguage;
  }

  /** The sender's pick for this announcement only: the fixed language when the engine supports it, else WisKey's own choice
   * (tts-controls.ts:354-366): Hebrew when the engine has it, else its default. */
  private pickEngine(engineId: string) {
    this.ttsEngine = engineId;
    this.ttsLanguage = languageFor(this.engines, engineId, this.ttsFixed);
    this.ttsMissingLanguage = null;
  }

  private async speak() {
    const station = this.speakFor;
    const message = this.ttsMessage.split(/\s+/).filter(Boolean).join(' ');
    if (!station || this.ttsBusy || !this.ttsEngine || !message || message.length > TTS_MAX) return;
    this.ttsBusy = true;
    this.ttsError = '';
    try {
      const r = await speakAtIntercom(station.id, { engine_id: this.ttsEngine, language: this.ttsLanguage || null, message });
      // the notice socket can deliver later progress before this reply: never step back from it
      const seen = this.ttsStatus[station.id];
      const rank = (s: IntercomTtsStatus) => ['started', 'generating', 'speaking', 'completed', 'closed'].indexOf(s.state);
      if (r.tts && !(seen && seen.at >= r.tts.at && rank(seen) > rank(r.tts))) this.ttsStatus = { ...this.ttsStatus, [station.id]: r.tts };
      this.speakFor = null;
    } catch (err) {
      const f = failure(err);
      if (f.unknown) {
        // it may be playing right now: close the composer (no one-click resend) and say so on the door's card
        this.speakFor = null;
        this.setResult(station.id, f.tone, f.text);
      } else {
        this.ttsError = f.text;
      }
    } finally {
      this.ttsBusy = false;
    }
  }

  // ------------------------------------------------------------------ render

  render() {
    if (!isApi()) return this.renderPage({ state: 'ready', configured: true, fresh: true, fetched_at: null, last_error: null, overview: DEMO }, true);
    if (this.forbidden) {
      return html`<sw-page heading=${t('wk4_entry_center')}><sw-state-panel data-wiskey-state="no_permission" state="forbidden" heading=${tr('אין לך הרשאת צפייה בבקרת הכניסה')} hint=${tr('נדרשת ההרשאה צפייה בבקרת כניסה (WisKey). פנה למנהל המערכת.')}></sw-state-panel></sw-page>`;
    }
    if (!this.feed) {
      return html`<sw-page heading=${t('wk4_entry_center')}>${this.error
        ? html`<sw-state-panel data-wiskey-state="load_error" state="error" heading=${tr('לא ניתן לטעון את מרכז הכניסה')} hint=${this.error}></sw-state-panel>`
        : html`<sw-state-panel state="loading"></sw-state-panel>`}</sw-page>`;
    }
    return this.renderPage(this.feed, false);
  }

  private renderPage(feed: IntercomFeed, demo: boolean) {
    const ov = feed.overview;
    this.cameraAccess = feed.camera_access ?? {};
    const sub = `${t('wk4_entry_intro')}${this.canAct() || Object.values(this.feed?.door_access ?? {}).some(Boolean) ? '' : ` · ${tr('צפייה בלבד')}`}${demo ? ` · ${tr('נתוני הדגמה')}` : ''}`;
    return html`<sw-page heading=${t('wk4_entry_center')} subheading=${sub} wide>
      ${this.renderFeedBadge(feed, demo)}
      ${ov && feed.state !== 'ready' ? this.renderStaleNote(feed) : nothing}
      ${this.error ? html`<div class="note err" role="status">${this.error}</div>` : nothing}
      ${ov ? this.renderOverview(ov) : this.renderFeedPanel(feed)}
      ${this.confirmRelease ? this.renderReleaseConfirm() : nothing}
      ${this.speakFor ? this.renderSpeak() : nothing}
    </sw-page>`;
  }

  private renderReleaseConfirm() {
    const { station, lock } = this.confirmRelease!;
    const name = lockLabel(station, lock);
    const busy = this.releasing.has(`${station.id}/${lock.physical_index}`);
    return html`<sw-dialog open heading=${tr('שחרור דלת')} subheading=${name ? `${station.name} · ${name}` : station.name} data-wiskey-release-dialog @close=${() => (this.confirmRelease = null)}>
      <p>${tr('פקודת שחרור תישלח עכשיו לעמדה')} <b>${station.name}</b>${name ? html` (${name})` : nothing}. ${tr('המנעול ישתחרר לזמן שמוגדר בעמדה עצמה, וכל מי שנמצא ליד הדלת יוכל להיכנס.')}</p>
      <p class="muted">${tr('הפעולה נרשמת ביומן הביקורת של Arx בשמך. תשובת WisKey מאשרת רק שהפקודה התקבלה - לא שהדלת נפתחה בפועל.')}</p>
      <div slot="footer">
        <sw-button variant="ghost" data-wiskey-release-cancel @click=${() => (this.confirmRelease = null)}>${tr('ביטול')}</sw-button>
        <sw-button variant="danger" icon="unlock" data-wiskey-release-confirm ?disabled=${busy} @click=${() => void this.doRelease()}>${busy ? tr('שולח…') : tr('שחרר את הדלת')}</sw-button>
      </div>
    </sw-dialog>`;
  }

  private renderSpeak() {
    const station = this.speakFor!;
    const engine = this.engines?.engines.find((e) => e.engine_id === this.ttsEngine);
    const langs = engine?.supported_languages ?? [];
    const length = this.ttsMessage.split(/\s+/).filter(Boolean).join(' ').length;
    const ready = !!engine && length > 0 && length <= TTS_MAX && !this.ttsBusy;
    const tt = ttt().dialog;
    return html`<sw-dialog open heading=${tr('הכרזה בעמדה')} subheading=${station.name} data-wiskey-tts-dialog @close=${() => (this.speakFor = null)}>
      <div class="form">
        ${this.ttsMissingEngine ? html`<div class="note warn" role="status" data-wiskey-tts-engine-missing>${tfill(tt.missingEngine, { engine: this.ttsMissingEngine })}</div>` : nothing}
        ${this.ttsMissingLanguage && this.ttsLanguage
          ? html`<div class="note warn" role="status" data-wiskey-tts-language-missing>${tfill(tt.missingLanguage, { language: languageName(this.ttsMissingLanguage), auto: languageName(this.ttsLanguage) })}</div>`
          : nothing}
        ${this.engines?.engines.length
          ? html`<sw-field label=${tr('מנוע הקראה (תשתית המערכת)')} hint=${this.ttsEngine && this.ttsPreselected && this.ttsEngine !== this.ttsPreselected ? tt.overridden : ''}>
                <sw-dropdown block data-wiskey-tts-engine label=${tr('מנוע הקראה')} placeholder=${tt.pickEngine} .value=${this.ttsEngine}
                  .items=${this.engines.engines.map((x) => ({ id: x.engine_id, label: x.engine_id === this.ttsFixed.engine ? `${x.name} · ${tt.fixedTag}` : x.name }))}
                  @change=${(e: CustomEvent<DropdownChange>) => this.pickEngine(e.detail.id)}></sw-dropdown>
              </sw-field>
              ${langs.length
                ? html`<sw-field label=${tr('שפה')}>
                    <sw-dropdown block data-wiskey-tts-language label=${tr('שפה')} .value=${this.ttsLanguage}
                      .items=${langs.map((l) => ({ id: l, label: l }))}
                      @change=${(e: CustomEvent<DropdownChange>) => (this.ttsLanguage = e.detail.id)}></sw-dropdown>
                  </sw-field>`
                : nothing}
              <sw-field label=${tr('ההודעה')} hint=${`${length}/${TTS_MAX}`}>
                <textarea data-wiskey-tts-message rows="3" maxlength=${TTS_MAX} .value=${this.ttsMessage} @input=${(e: Event) => (this.ttsMessage = (e.target as HTMLTextAreaElement).value)}></textarea>
              </sw-field>`
          : html`<div class="muted" data-wiskey-tts-engines-state>${this.enginesNote || tr('טוען את מנועי ההקראה…')}</div>`}
        <div class="note info" data-wiskey-tts-external>${tr('ההודעה תושמע ברמקול של העמדה {station}. הטקסט נשלח למנוע ההקראה שנבחר בתשתית המערכת - אם זהו שירות ענן, הטקסט יוצא מהמבנה. ההכרזה נרשמת ביומן הביקורת בשמך, בלי הטקסט.', { station: station.name })}</div>
        ${this.ttsError ? html`<div class="note err" role="alert" data-wiskey-tts-error>${this.ttsError}</div>` : nothing}
      </div>
      <div slot="footer">
        <sw-button variant="ghost" @click=${() => (this.speakFor = null)}>${tr('ביטול')}</sw-button>
        <sw-button variant="primary" icon="volume" data-wiskey-tts-send ?disabled=${!ready} @click=${() => void this.speak()}>${this.ttsBusy ? tr('שולח…') : tr('השמע בעמדה')}</sw-button>
      </div>
    </sw-dialog>`;
  }

  private renderFeedBadge(feed: IntercomFeed, demo: boolean) {
    if (demo) return html`<sw-badge slot="actions" kind="neutral" label=${tr('נתוני הדגמה')}></sw-badge>`;
    const { kind, label } = feedBadge(feed.state, feed.overview?.version);
    return html`<sw-badge slot="actions" data-wiskey-feed=${feed.state} kind=${kind} label=${label}></sw-badge>`;
  }

  private renderFeedPanel(feed: IntercomFeed) {
    const p = FEED_PANELS[feed.state === 'ready' ? 'error' : feed.state];
    return html`<sw-state-panel icon="door" data-wiskey-state=${feed.state} state=${p.panel} heading=${p.heading} hint=${p.hint}></sw-state-panel>`;
  }

  private renderStaleNote(feed: IntercomFeed) {
    return html`<div class="note stale" role="status" data-wiskey-stale>
      <sw-icon name="offline" size=${16}></sw-icon>
      <span>${FEED_PANELS[feed.state === 'ready' ? 'error' : feed.state].heading}. ${tr('מוצג המידע האחרון שהתקבל')}${feed.fetched_at ? html` (<bdi>${formatLocalTime(feed.fetched_at, uiLocale(), feed.overview?.default_zone ?? UTC_ZONE)}</bdi>)` : nothing} - ${tr('ייתכן שאינו עדכני.')}</span>
    </div>`;
  }

  private renderOverview(o: IntercomOverview) {
    // --- ported from wiskeyOverview() (wiskey-v4-overview.ts:41-68)
    const all = o.stations;
    const ringing = all.filter((s) => s.call_state === 'ringing' && s.online);
    const attention = all.filter((s) => !s.online || !!s.last_error || s.sync_state === 'pending');
    const q = this.query.trim().toLocaleLowerCase();
    const matches = all.filter((s) => {
      if (!s.name.toLocaleLowerCase().includes(q)) return false;
      return this.filter === 'all' || (this.filter === 'online' && s.online) || (this.filter === 'attention' && attention.includes(s));
    });
    const pages = Math.max(1, Math.ceil(matches.length / PAGE));
    const page = Math.min(this.page, pages - 1);
    const visible = matches.slice(page * PAGE, (page + 1) * PAGE);
    const zone = o.default_zone ?? UTC_ZONE;
    // panel.ts sorts the legacy grid ringing-first; the WisKey 04 grid keeps WisKey's own order
    return html`
      <!-- AUDIT30-H (finding 7): the two summary tiles are the shared compact <sw-kpi> (60 px, DESIGN.md "KPI tile"), not the tall cards tile -->
      <div class="stats" data-wiskey-stats aria-label=${tr('סיכום')}>
        <sw-kpi layout="compact" icon="door" tone=${all.length && all.every((s) => s.online) ? 'live' : all.some((s) => !s.online) ? 'offline' : 'neutral'} label=${t('online_stations')} value=${`⁦${all.filter((s) => s.online).length} / ${all.length}⁩`}></sw-kpi>
        <sw-kpi layout="compact" icon="bell" tone=${ringing.length ? 'stale' : 'neutral'} label=${t('ringing_now')} value=${String(ringing.length)}></sw-kpi>
      </div>
      <div class=${attention.length ? 'layout with-side' : 'layout'}>
        <div class="main">
          <div class="toolbar">
            <label class="search"><sw-icon name="search" size=${16}></sw-icon><input type="search" data-wiskey-search aria-label=${t('wall_search')} placeholder=${t('wall_search')} .value=${this.query} @input=${(e: Event) => { this.query = (e.target as HTMLInputElement).value; this.page = 0; }} /></label>
            <div class="filters" role="group" aria-label=${t('wk4_door_filter')}>
              ${(['all', 'online', 'attention'] as const).map((f) => html`<sw-chip data-wiskey-filter=${f} ?selected=${this.filter === f} aria-pressed=${this.filter === f} @click=${() => { this.filter = f; this.page = 0; }}>${t('wk4_filter_' + f)}</sw-chip>`)}
            </div>
            <span class="count" data-wiskey-count>${counted(matches.length, t('devices'))}</span>
            ${this.renderPictureChoice(all)}
          </div>
          ${matches.length
            ? html`<div class="grid" @picture-toggle=${this.onPictureToggle} @picture-failed=${this.onPictureFailed}>${repeat(visible, (s) => s.id, (s) => this.renderDoor(s, zone))}</div>`
            : html`<sw-state-panel icon="door" compact state="empty" data-wiskey-empty heading=${all.length ? tr('לא נמצאו דלתות תואמות') : t('no_stations')}></sw-state-panel>`}
          ${pages > 1
            ? html`<div class="pager">
                <sw-button size="sm" variant="ghost" ?disabled=${page === 0} @click=${() => (this.page = page - 1)}>${t('wall_previous')}</sw-button>
                <span role="status"><bdi>${page + 1} / ${pages}</bdi></span>
                <sw-button size="sm" variant="ghost" ?disabled=${page + 1 >= pages} @click=${() => (this.page = page + 1)}>${t('wall_next')}</sw-button>
              </div>`
            : nothing}
        </div>
        ${attention.length
          ? html`<aside class="side">
              <sw-card heading=${t('access_attention')} data-wiskey-attention>
                <!-- AUDIT30-H2 (owner/lead: like "מצלצל"): the count is a filled amber field, solid edge, not the dashed stale-data look (i18n-keep: an HTML comment of the template, never shown) -->
                <sw-badge slot="actions" kind="stale" filled data-wiskey-attention-count label=${String(attention.length)}></sw-badge>
                ${attention.slice(0, 5).map((s) => html`<div class="attn"><strong>${s.name}</strong><small>${!s.online ? t('offline') : s.last_error || t('pending_sync')}</small></div>`)}
              </sw-card>
            </aside>`
          : nothing}
      </div>
    `;
  }

  private renderDoor(s: IntercomStation, zone: typeof UTC_ZONE) {
    const status = !s.online ? 'offline' : s.call_state === 'ringing' ? 'ringing' : 'online';
    // AUDIT30-H (finding 12): ringing is a FILLED amber field (sw-badge has no 'warning' kind; 'stale' is its amber), so the dashed
    // edge - reserved for "unknown" / stale data - is never on a ringing door
    const kind: StateKind = status === 'offline' ? 'offline' : status === 'ringing' ? 'stale' : 'live';
    return html`<article class="door ${status}" data-wiskey-door=${s.id} data-status=${status}>
      <div class="door-head">
        <span class="ic"><sw-icon name=${s.online ? 'door' : 'offline'} size=${18}></sw-icon></span>
        <div class="title">
          <b title=${s.name}>${s.name}</b>
          <div class="sub">
            <sw-badge kind=${kind} ?filled=${status === 'ringing'} data-wiskey-door-badge=${status} label=${t(status)}></sw-badge>
            <small>${!s.online && s.last_seen
              ? html`${t('last_seen')}: <bdi>${formatLocalTime(s.last_seen, uiLocale(), zone)}</bdi>`
              : t('access_by_permissions')}</small>
          </div>
        </div>
      </div>
      ${status === 'ringing' ? html`<div class="ring" role="status"><sw-icon name="bell" size=${14}></sw-icon>${t('ringing')}</div>` : nothing}
      ${this.renderStill(s)}
      <div class="facts">
        ${this.renderLockFact(s)}
        <span>${tr('סנכרון: {state}', { state: t(s.sync_state) })}</span>
        ${s.online && s.call_state !== 'ringing' ? html`<span>${tr('שיחה: {state}', { state: t(s.call_state) })}</span>` : nothing}
      </div>
      ${this.canAct() || this.canOpen(s) ? this.renderActions(s) : nothing}
    </article>`;
  }

  /** STATION-LIVE-TOGGLE-2770: the lock line - "מצלמה בלבד" only for a station that has a camera (it showed for any station without a lock). */
  private renderLockFact(s: IntercomStation) {
    const f = lockFact(s);
    const text = f.key === 'lock_enabled' ? (f.count > 1 ? `${t('lock_enabled')} · ${f.count}` : t('lock_enabled')) : f.key === 'camera_only' ? t('camera_only') : tr('ללא דלת מנוהלת');
    return html`<span data-wiskey-lock-fact=${f.key}>${text}</span>`;
  }

  /** The station camera's still (WisKey's overview `camera(station)`, non-live). No camera entity: nothing - the card
   * keeps its door icon, as before. An offline station, a missing setting, or a still that did not load says so in
   * words - never a broken image. STATION-LIVE-TOGGLE-2770 (owner 21.12: a grey square labelled "צילום" and no picture): until the
   * first picture is here the box shimmers with a word (the tag "צילום" only over a picture); a failed picture says so with "נסה שוב"
   * and is asked again by itself (wiskey/station-picture.ts StillWatch); the refresh round every POSTER_MS starts over. Over it the
   * live layer (wk-station-picture): live video when chosen, and the card's own picture / live key. */
  private renderStill(s: IntercomStation) {
    if (!s.camera_entity) return nothing;
    const bust = this.stills.bust(s.id, this.posterBust);
    const access = !cap('go2rtc') ? 'no_media' : (this.cameraAccess[s.id] ?? 'ready'); // NN1: station video needs the media server
    const phase = this.stills.phase(s.id, this.posterBust);
    const state = !s.online ? 'offline' : access !== 'ready' ? access : phase === 'failed' ? 'unavailable' : 'image';
    const pic = state === 'image' || state === 'unavailable' ? this.cardPicture(s) : null;
    const layer = !!pic && pic.show !== 'none';
    const ownTag = !layer || (pic.show === 'still' && !pic.mark);
    const loading = state === 'image' && phase === 'loading';
    return html`<div class="still ${loading ? 'loading' : ''}" data-wiskey-camera=${s.id} data-camera-state=${state} data-still-phase=${state === 'image' ? phase : nothing} data-picture-mode=${pic ? pic.mode : nothing}>
      ${state === 'image'
        ? html`<img
              src=${intercomSnapshotUrl(s.id, bust)}
              alt=${`${tr('מצלמה')} · ${s.name}`}
              decoding="async"
              @load=${() => this.stills.loaded(s.id, bust)}
              @error=${() => this.stills.failed(s.id, bust)}
            />${loading ? html`<span class="loadword" role="status">${tr('טוען תמונה…')}</span>` : ownTag ? html`<span class="tag">${tr('צילום')}</span>` : nothing}`
        : html`<div class="none" role="status">
            <sw-icon name=${state === 'offline' ? 'offline' : 'camera'} size=${20}></sw-icon>
            <span>${STILL_TEXT[state]}</span>
            ${state === 'unavailable' ? html`<sw-button size="sm" variant="ghost" icon="refresh" data-wiskey-still-retry @click=${() => this.stills.retryNow(s.id)}>${tr('נסה שוב')}</sw-button>` : nothing}
          </div>`}
      ${layer && state === 'image'
        ? html`<wk-station-picture corner="end" .stationId=${s.id} .stationName=${s.name} .poster=${intercomSnapshotUrl(s.id, bust)} ?on=${pic.show === 'live'} ?button=${pic.button} .mode=${pic.mode} .mark=${pic.mark}></wk-station-picture>`
        : nothing}
    </div>`;
  }

  /** The door's physical controls, for `access.release` holders only. Everything is disabled unless the feed is live
   * (`ready`): a last-known copy is no basis for opening a door. Call controls exist only while the station is ringing
   * (answer / reject) or in a call (hang up), as in WisKey's compact call controls. */
  private renderActions(s: IntercomStation) {
    const live = this.feed?.state === 'ready';
    const locks = s.lock_enabled ? s.locks.filter((l) => canDoor(this.caps, s.id, l.physical_index).allowed) : [];
    const ringing = s.online && s.call_state === 'ringing';
    const inCall = s.online && s.call_state === 'in_call';
    const result = this.results[s.id];
    const tts = this.ttsStatus[s.id];
    const ttsTone: Tone = tts?.state === 'closed' ? 'warn' : 'ok';
    // STATION-CAPS-2600 review fixes (Fable 09.12, finding 2): the capabilities could not be read - say so where the doors are decided
    const capsUnread = s.lock_enabled && s.locks.length && this.canOpen(s) ? capsNoteAt(this.caps, s.id) : '';
    // AKUVOX-READONLY-2610: no call control and no announcement at a station Arx connects read only (its doors are gated above)
    const calls = this.canAct() && canCall(this.caps, s.id).allowed;
    const doors = this.canOpen(s) ? locks : [];
    // STATION-AKUVOX-NO-ACCOUNT-2780: such a station offers nothing here - no divider with an empty row under it
    if (isReadOnly(this.caps, s.id) && !doors.length && !result && !tts) return nothing;
    return html`<div class="actions" data-wiskey-actions=${s.id}>
      ${capsUnread ? html`<p class="muted" role="note" data-wiskey-caps-unread=${this.caps.fallback ? 'fallback' : 'strict'}>${capsUnread}</p>` : nothing}
      ${(ringing || inCall) && calls
        ? html`<div class="row call" role="group" aria-label=${tr('שליטה בשיחה')} data-wiskey-call>
            ${(ringing ? (['answer', 'reject'] as const) : (['hangUp'] as const)).map((command) => {
              const armed = this.armed?.id === s.id && this.armed.command === command && this.armed.callState === s.call_state;
              return html`<sw-button
                size="sm"
                variant=${command === 'answer' ? 'primary' : 'danger'}
                icon=${command === 'answer' ? 'check' : 'close'}
                data-wiskey-call-command=${command}
                data-armed=${armed ? 'true' : 'false'}
                ?disabled=${!live || this.callBusy.has(s.id)}
                @click=${(e: MouseEvent) => this.onCall(e, s, command)}
                >${armed ? tr('לחצו שוב ל{action}', { action: CALL_LABELS[command] }) : CALL_LABELS[command]}</sw-button
              >`;
            })}
          </div>`
        : nothing}
      <div class="row">
        ${repeat(doors, (l) => l.physical_index, (l) => {
          const name = lockLabel(s, l);
          const key = `${s.id}/${l.physical_index}`;
          const held = this.isHeld(key);
          return html`<sw-button
            size="sm"
            icon="unlock"
            data-wiskey-release=${l.physical_index}
            data-held=${held ? 'true' : 'false'}
            ?disabled=${!live || !s.online || this.releasing.has(key) || held}
            @click=${() => this.askRelease(s, l)}
            >${held ? tr('ממתין לבירור…') : name ? tr('שחרור {name}', { name }) : tr('שחרור דלת')}</sw-button
          >`;
        })}
        ${s.online && calls ? html`<sw-button size="sm" variant="ghost" icon="volume" data-wiskey-speak ?disabled=${!live} @click=${() => this.openSpeak(s)}>${tr('הכרזה')}</sw-button>` : nothing}
      </div>
      ${result ? html`<div class="result ${result.tone}" role="status" data-wiskey-result data-door-outcome=${result.door ?? nothing}>${result.text}</div>` : nothing}
      ${tts ? html`<div class="result ${ttsTone}" role="status" data-wiskey-tts-status=${tts.state}>${ttsText(tts)}</div>` : nothing}
    </div>`;
  }

  static styles = css`
    .stats {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(var(--sw-kpi-compact-col-min, 168px), 240px));
      gap: var(--sw-s-3);
    }
    @media (max-width: 600px) {
      .stats {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 14px;
      align-items: start;
    }
    @media (min-width: 1001px) {
      .layout.with-side {
        grid-template-columns: minmax(0, 1fr) 300px;
      }
    }
    .main,
    .side {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-3);
      min-inline-size: 0;
    }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 12px;
    }
    .search {
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-1h);
      padding-inline: 10px;
      min-block-size: 34px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface);
      color: var(--sw-text-3);
      flex: 1 1 220px;
      max-inline-size: 360px;
      transition: border-color var(--sw-t-fast) var(--sw-ease), box-shadow var(--sw-t-fast) var(--sw-ease);
    }
    /* ROUND4-LEFTOVERS-2390 (WP9): the search field states as on the stations screen (WKWATER) - a hover edge only under a
       fine hovering pointer, a focus ring on the field (the input itself has no outline), 44 px on a touch screen */
    @media (hover: hover) and (pointer: fine) {
      .search:hover {
        border-color: var(--sw-text-3);
      }
    }
    .search:focus-within {
      border-color: var(--sw-accent);
      box-shadow: 0 0 0 3px var(--sw-accent-soft);
    }
    @media (pointer: coarse) {
      .search {
        min-block-size: 44px;
      }
    }
    .search input {
      border: 0;
      outline: 0;
      background: transparent;
      font: inherit;
      color: var(--sw-text);
      inline-size: 100%;
    }
    .filters {
      display: flex;
      gap: var(--sw-s-1h);
      flex-wrap: wrap;
    }
    .count {
      margin-inline-start: auto;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-sm);
      font-variant-numeric: tabular-nums;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
      gap: var(--sw-s-3);
    }
    /* R5-SECURITY: a station card is the hero step of this screen (radius lg, shadow 2); a ringing one is a FILLED warning field,
       an offline one steps down a tone */
    .door {
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding: 14px 16px;
      background: var(--sw-surface);
      border: 1px solid transparent;
      border-radius: var(--sw-r-lg);
      box-shadow: var(--sw-shadow-2), inset 0 1px 0 var(--sw-highlight);
      min-inline-size: 0;
      transition: box-shadow var(--sw-t-fast) var(--sw-ease), background var(--sw-t-state) var(--sw-ease);
    }
    .door.ringing {
      border-color: color-mix(in srgb, var(--sw-warning) 55%, transparent);
      background: var(--sw-warning-soft);
      box-shadow: var(--sw-shadow-2), 0 0 0 3px color-mix(in srgb, var(--sw-warning) 30%, transparent);
    }
    .door.offline {
      background: var(--sw-surface-2);
      box-shadow: var(--sw-shadow-1);
    }
    .door-head {
      display: flex;
      align-items: flex-start;
      gap: 10px;
    }
    .ic {
      display: grid;
      place-items: center;
      inline-size: 44px;
      block-size: 44px;
      border-radius: var(--sw-r-md);
      background: var(--sw-live-soft);
      color: var(--sw-success);
      box-shadow: inset 0 0 0 1px color-mix(in srgb, currentColor 28%, transparent);
      flex: none;
    }
    .door.offline .ic {
      background: var(--sw-offline-soft);
      color: var(--sw-offline);
    }
    .door.ringing .ic {
      background: var(--sw-warning-soft);
      color: var(--sw-warning);
    }
    .title {
      display: flex;
      flex-direction: column;
      gap: 2px;
      flex: 1;
      min-inline-size: 0;
    }
    .title b {
      /* R5-SECURITY: the station's name is the card's display line - 17/800 in the heading ink. STATION-AKUVOX-NO-ACCOUNT-2780: it has the
         head's whole width (the state badge sits on the small text's line under it, so a wrapped name gets shorter and the card does not
         grow by a line); three lines hold any real name, and the whole name is its tooltip */
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 3;
      line-clamp: 3;
      overflow: hidden;
      overflow-wrap: anywhere;
      font-size: var(--sw-fs-2xl);
      font-weight: 800;
      letter-spacing: -0.02em;
      color: var(--sw-heading, var(--sw-text));
      line-height: 1.15;
    }
    .title small {
      font-size: var(--sw-fs-sm);
    }
    .title .sub {
      /* running text, not a flex row: a text that does not fit beside the badge (the last contact of an offline station) starts beside it and
         wraps under it, instead of moving whole to a line of its own and making the card a line taller.
         The badge is 5 px taller than the text line it joined: that much goes into the space under the head, so the card keeps its height */
      margin-block-end: -5px;
    }
    .title .sub sw-badge {
      margin-inline-end: var(--sw-s-2);
      vertical-align: middle;
    }
    small,
    .muted {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .ring {
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-1h);
      align-self: flex-start;
      padding: 4px 12px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-warning);
      /* ROUND4-LEFTOVERS-2390 (WP9): white on the amber fill read 2.2:1 (classic) - the ink for a warning fill */
      color: var(--sw-on-warning);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-bold);
      box-shadow: var(--sw-shadow-1);
    }
    .facts {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 12px;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .facts b {
      color: var(--sw-heading, var(--sw-text));
    }
    /* R5-SECURITY: the badges of this screen read as fields - 12.5/700 on 22 px */
    sw-badge {
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-bold);
      line-height: 18px;
      padding-block: 2px;
    }
    .attn strong {
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading, var(--sw-text));
    }
    .attn small {
      font-size: var(--sw-fs-sm);
    }
    .still {
      position: relative;
      /* STATION-LIVE-TOGGLE-2770: the live layer and its key stack inside the picture, never over the toolbar or a drawer */
      isolation: isolate;
      aspect-ratio: 16 / 9;
      border-radius: var(--sw-r-md);
      overflow: hidden;
      background: var(--sw-surface-3);
    }
    .still img {
      display: block;
      inline-size: 100%;
      block-size: 100%;
      object-fit: cover;
    }
    /* STATION-LIVE-TOGGLE-2770: the first picture on its way - a calm shimmer and a word, never an empty box with a "צילום" tag */
    .still.loading {
      background: linear-gradient(100deg, var(--sw-surface-3) 30%, var(--sw-surface-2) 50%, var(--sw-surface-3) 70%) 0 0 / 200% 100%;
      animation: ov-shimmer 1.6s linear infinite;
    }
    .still.loading img {
      opacity: 0;
    }
    .still .loadword {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      pointer-events: none;
    }
    @keyframes ov-shimmer {
      to {
        background-position: -200% 0;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .still.loading {
        animation: none;
      }
    }
    /* STATION-LIVE-TOGGLE-2770: the common picture / live choice at the end of the toolbar, and why it is off */
    .picture {
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-2);
      min-inline-size: 0;
    }
    .picture .why {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      white-space: nowrap;
    }
    .still .tag {
      /* sw-camera-tile's own "צילום" (still) tag */
      position: absolute;
      inset-inline-end: 8px;
      inset-block-start: 8px;
      font-size: var(--sw-fs-2xs);
      letter-spacing: 0.04em;
      background: var(--sw-video-scrim);
      color: var(--sw-on-video);
      border-radius: var(--sw-r-2xs);
      padding: 1px 6px;
    }
    .still .none {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: var(--sw-s-1h);
      block-size: 100%;
      padding: 8px;
      text-align: center;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .pager {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      font-variant-numeric: tabular-nums;
    }
    .attn {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding-block: 8px;
      border-block-end: 1px solid var(--sw-border);
    }
    .attn:last-child {
      border-block-end: 0;
    }
    .note {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      padding: 8px 12px;
      border-radius: var(--sw-r-md);
      font-size: var(--sw-fs-sm);
    }
    .note.stale {
      background: var(--sw-stale-soft);
      color: var(--sw-text);
    }
    .note.err {
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
    }
    .note.warn {
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
    }
    .note.info {
      background: var(--sw-surface-2);
      color: var(--sw-text-2);
      align-items: flex-start;
    }
    .actions {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-2);
      padding-block-start: 8px;
      border-block-start: 1px solid var(--sw-border);
    }
    .actions .row {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-1h);
    }
    .result {
      padding: 6px 10px;
      border-radius: var(--sw-r-md);
      font-size: var(--sw-fs-xs);
      line-height: 1.4;
    }
    .result.ok {
      background: var(--sw-live-soft);
      color: var(--sw-text);
    }
    .result.info {
      background: var(--sw-surface-2);
      color: var(--sw-text-2);
    }
    .result.warn {
      background: var(--sw-warning-soft);
      color: var(--sw-text);
    }
    .result.err {
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
    }
    .form {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    textarea {
      resize: vertical;
      min-block-size: 72px;
    }
  `;
}

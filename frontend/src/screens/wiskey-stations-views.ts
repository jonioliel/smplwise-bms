/**
 * The templates of the native stations screen (CR-036 slice S6): the card, the list row, the table, the call row, the door
 * buttons, the still, and the drawer's sections. Plain functions of a `ViewCtx` (the screen's state and callbacks), rendered into the
 * screen's own shadow root so its stylesheet (wiskey-stations-css.ts) applies - except the table's cells, which sw-table renders in
 * its own shadow root and which therefore use only components with styles of their own (wk-action-button, sw-badge) and tokens.
 * Absence, not greying: a control the caller may not use is not rendered; a field the server did not send is not drawn.
 */
import { html, nothing, type TemplateResult } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import '../components/sw-badge';
import '../components/wk-door-tech'; // WISKEY-DOOR-TECH-2390: the door technical writes in the door settings section (its own component)
import '../components/sw-card';
import '../components/sw-icon';
import '../components/wk-action-button';
import '../components/wk-deep-links';
import '../components/wk-station-maintenance'; // WISKEY-STATION-OPS-2390: the drawer's maintenance block (its own component)
import '../components/wk-station-picture'; // STATION-LIVE-TOGGLE-2770: a card's live picture and its own picture / live key
import type { PictureMode } from '../wiskey/station-picture';
import type { TableColumn } from '../components/sw-table';
import type { AccessStation, StationCodes, StationPrograms } from '../api/access-stations';
import { callLogSection } from '../components/wk-call-history'; // WISKEY-INBOUND-CALLS-2382: the station's recent calls
import { intercomSnapshotUrl, type DisplayZone, type IntercomCallCommand } from '../api/intercom';
import { fill, type StationsText } from '../i18n/wiskey-stations';
import { liveValidationRow } from '../wiskey/live-validation-link'; // WISKEY-LIVE-VALIDATION-2390: one line in the technical section
import type { StationActions } from './wiskey-stations-actions';
import {
  CallClock,
  callWord,
  classicPanelHref,
  clockText,
  codesSummary,
  doorName,
  doorOf,
  isActiveCall,
  NO_RIGHTS,
  placeLabelOf,
  programViews,
  seenText,
  shortStamp,
  showCallHint,
  statusOf,
  stationDoors,
  stationEventsHref,
  stationSchedulesHref,
  nameParts,
  stillTime,
  syncKind,
  syncWord,
  ttsStateText,
  type PlaceMap,
  type Rights,
  type StationsPolicy,
  type TableTier,
} from './wiskey-stations-logic';
import { wkIcon } from './wiskey-stations-icons';
import { canAnywhere } from '../api/session';
import { WISKEY_UI } from '../shell/nav';
import { pt } from '../i18n/access-parity';
// STATION-CAPS-2600: only what the station supports is offered (the gate; `not_reported` keeps today's behaviour)
import { blockedText, can, canDoor, canStill, capsRow, explains, isReadOnly, LEGACY_VIEW, type ActionWord, type CapsView, type Gate } from '../access-control/station-caps-logic';
import { sct } from '../i18n/station-caps';

export interface Fetch<T> {
  state: 'idle' | 'loading' | 'ready' | 'unsupported' | 'busy' | 'error';
  data: T | null;
}
export interface StationDetail {
  programs: Fetch<StationPrograms>;
  codes: Fetch<StationCodes>;
}

/** The screen's state and callbacks, as the templates need them. */
export interface ViewCtx {
  text: StationsText;
  now: number;
  defaultZone: DisplayZone | null;
  /** The feed is live and fresh: nothing physical is offered on a last-known copy. */
  live: boolean;
  /** The server would open a door now: the feed is live, also while its copy waits to be read again. */
  opens: boolean;
  rights: Rights;
  policy: StationsPolicy;
  places: PlaceMap | null;
  actions: StationActions;
  clock: CallClock;
  /** How much of the table fits: `full` (a wide desktop), `medium` (a laptop: no door names, no model), `compact` (a tablet: also
   * no place, call and last-seen columns - they move under the state), `none` (a narrow window: no table, the list does its job).
   * The buttons and the state never go. */
  table: TableTier;
  /** The installation has the media server stills need (a station without it shows "no picture"). */
  media: boolean;
  /** Cache-buster of the stills (bumped every minute). */
  poster: number;
  failed: Readonly<Record<string, number>>;
  /** STATION-LIVE-TOGGLE-2770: the station's still cache-buster now (the screen's round, or a newer one a retry proved), and whether its
   * picture of that round is still on the way (a calm shimmer, never an empty box with a "still" tag). */
  stillBust?(id: string): number;
  stillLoading?(id: string): boolean;
  stillLoad?(id: string, bust: number): void;
  /** STATION-LIVE-TOGGLE-2770: the card's camera as a picture or live video (absent: the card as before). */
  picture?(s: AccessStation): { button: boolean; show: 'live' | 'still' | 'none'; mark: '' | 'failed'; mode: PictureMode } | null;
  selected: string | null;
  detail: Readonly<Record<string, StationDetail>>;
  detailOpen: boolean;
  /** Per feature: whether the installed WisKey offers it (null = not known yet, treated as available). */
  features: Readonly<Record<string, boolean | null>>;
  /** STATION-CAPS-2600: the stations' capabilities as WisKey reports them (absent = not reported: today's behaviour). */
  caps?: CapsView;
  open(id: string): void;
  door(s: AccessStation, lock: number): void;
  call(s: AccessStation, command: IntercomCallCommand, ev: MouseEvent): void;
  announce(id: string): void;
  stillError(id: string, bust: number): void;
  toggleDetail(): void;
  retryDetail(): void;
  /** CR-036 S18: the drawer's own live view and talk; null / absent = the still and the classic panel, as before. */
  liveArea?(s: AccessStation): TemplateResult | null;
  /** CR-036 S18: the talk control where the classic-panel link would be; undefined = the link (when the policy offers it). */
  talkControl?(s: AccessStation, large: boolean): TemplateResult | typeof nothing | undefined;
  /** WISKEY-TALK-DIAL-2382: "dial the station" in the drawer's call section - Arx's own talk (the talk button) or why not with the classic
   * panel beside it; undefined = the classic-panel dial link, exactly as before (the setting off, or the station's media not read yet). */
  dialControl?(s: AccessStation, active: boolean): TemplateResult | undefined;
}

const zoneOf = (v: ViewCtx, s: AccessStation): DisplayZone | null => s.zone ?? v.defaultZone;
const capsOf = (v: ViewCtx): CapsView => v.caps ?? LEGACY_VIEW;
/** STATION-CAPS-2600: the doors of a station the gate offers (a relay the station does not report is not offered). */
const offeredDoors = (v: ViewCtx, s: AccessStation) => stationDoors(s).filter((l) => canDoor(capsOf(v), s.id, l.physical_index).allowed);
/** A muted line saying why an action is not offered at this station (the drawer only: a card or a row just leaves it out). A read-only
 * station's later-phase control has no line at all (AKUVOX-READONLY-2610: hidden, not explained). */
function blockedLine(action: ActionWord, gate: Gate, data: string): TemplateResult | typeof nothing {
  if (!explains(gate)) return nothing;
  return html`<span class="muted" role="note" data-wk-cap-blocked=${data} data-reason=${gate.reason ?? ''}>${blockedText(action, gate)}</span>`;
}
/** AKUVOX-READONLY-2610: the context of one station - at a station Arx connects read only nobody holds a door, call, announce or talk
 * right, so every such control (card, list row, table cell, drawer) is simply absent; the call hint (a ring is information) stays. */
const scoped = (v: ViewCtx, s: AccessStation): ViewCtx => (isReadOnly(capsOf(v), s.id) ? { ...v, rights: NO_RIGHTS } : v);
const readOnly = (v: ViewCtx, s: AccessStation): boolean => isReadOnly(capsOf(v), s.id);
const seenOf = (v: ViewCtx, s: AccessStation): string => seenText(s.last_seen, v.now, zoneOf(v, s), v.text);
const stop = (fn: () => void) => (e: Event) => {
  e.stopPropagation();
  fn();
};

// ---------------------------------------------------------------- the still

type StillState = 'nocam' | 'none' | 'image' | 'failed' | 'nocap';

const bustOf = (v: ViewCtx, s: AccessStation): number => v.stillBust?.(s.id) ?? v.poster;

function stillStateOf(v: ViewCtx, s: AccessStation): StillState {
  if (!s.camera_entity) return s.has_camera ? 'none' : 'nocam';
  if (!canStill(capsOf(v), s.id).allowed) return 'nocap'; // STATION-CAPS-2600: no picture is asked of a station that does not report one
  if (!v.media) return 'none';
  return v.failed[s.id] === bustOf(v, s) ? 'failed' : 'image';
}

const stillSrc = (v: ViewCtx, s: AccessStation): string => intercomSnapshotUrl(s.id, bustOf(v, s));

function noPicture(v: ViewCtx, s: AccessStation, st: StillState): TemplateResult {
  const t = v.text.still;
  if (st === 'nocap') {
    const gate = canStill(capsOf(v), s.id);
    return html`<div class="none" role="status" data-wk-cap-blocked="snapshot" data-reason=${gate.reason ?? ''} title=${blockedText('snapshot', gate)}><sw-icon name="camera" size=${20}></sw-icon><span>${t.none}</span></div>`;
  }
  const word = st === 'nocam' ? t.none : st === 'failed' ? t.failed : t.offline;
  return html`<div class="none" role="status"><sw-icon name=${st === 'nocam' ? 'camera' : 'offline'} size=${20}></sw-icon><span>${s.online || st === 'nocam' ? word : t.offline}</span></div>`;
}

function callBadge(v: ViewCtx, s: AccessStation): TemplateResult | typeof nothing {
  if (!isActiveCall(s) && !(s.online && s.call_state === 'ending')) return nothing;
  if (!showCallHint(v.policy, v.rights)) return nothing;
  const ringing = s.call_state === 'ringing';
  return html`<span class="callbadge ${s.call_state}" data-wk-call-badge=${s.call_state}>${ringing ? html`<sw-icon name="bell" size=${14}></sw-icon>` : html`<span class="ic">${wkIcon('phone', 14)}</span>`}${callWord(s.call_state, v.text)}</span>`;
}

function media(v: ViewCtx, s: AccessStation): TemplateResult {
  const t = v.text;
  const st = stillStateOf(v, s);
  const label = placeLabelOf(s.id, v.places);
  const named = nameParts(s.name);
  const bust = bustOf(v, s);
  const stamp = s.online ? `${t.still.tag} · ${stillTime(bust)}` : seenOf(v, s);
  // STATION-LIVE-TOGGLE-2770: the still shimmers (with a word) until its first picture is here; the live layer draws its own tag
  const loading = st === 'image' && !!v.stillLoading?.(s.id);
  const pic = v.picture?.(s) ?? null;
  const layer = !!pic && pic.show !== 'none';
  const ownTag = !layer || (pic.show === 'still' && !pic.mark);
  return html`<div class="media ${s.online ? '' : 'off'} ${loading ? 'loading' : ''} ${pic?.button ? 'has-key' : ''}" data-wk-still=${s.id} data-still-state=${st} data-picture-mode=${pic ? pic.mode : nothing} data-picture-show=${pic ? pic.show : nothing}>
    ${st === 'image'
      ? html`<img src=${stillSrc(v, s)} alt=${fill(t.still.alt, { name: s.name })} decoding="async" @load=${() => v.stillLoad?.(s.id, bust)} @error=${() => v.stillError(s.id, bust)} />${loading
          ? html`<span class="loadword" role="status">${t.still.loading}</span>`
          : ownTag
            ? html`<span class="stamp"><bdi>${stamp}</bdi></span>`
            : nothing}`
      : noPicture(v, s, st)}
    ${layer
      ? html`<wk-station-picture .stationId=${s.id} .stationName=${s.name} .poster=${st === 'image' ? stillSrc(v, s) : ''} ?on=${pic.show === 'live'} ?button=${pic.button} .mode=${pic.mode} .mark=${pic.mark}></wk-station-picture>`
      : nothing}
    ${callBadge(v, s)}
    <button type="button" class="open" data-wk-open=${s.id} aria-label=${s.name} title=${s.name} @click=${() => v.open(s.id)}></button>
    <div class="scrim"><span class="name">${named.own}${named.building ? html`<small data-wk-building>${named.building}</small>` : nothing}</span>${label ? html`<span class="place">${label}</span>` : nothing}</div>
  </div>`;
}

function thumb(v: ViewCtx, s: AccessStation): TemplateResult {
  const st = stillStateOf(v, s);
  const bust = bustOf(v, s);
  return html`<span class="thumb ${s.online ? '' : 'off'}" data-wk-thumb=${s.id}>${st === 'image' ? html`<img src=${stillSrc(v, s)} alt="" decoding="async" @load=${() => v.stillLoad?.(s.id, bust)} @error=${() => v.stillError(s.id, bust)} />` : html`<sw-icon name="camera" size=${18}></sw-icon>`}</span>`;
}

// ---------------------------------------------------------------- the call row, the door buttons, the outcome line

/** One call control: first tap arms (the label says so), the second sends. Disabled on a last-known copy and while a command is out. */
function callButton(v: ViewCtx, s: AccessStation, command: IntercomCallCommand, tone: 'ok' | 'danger', icon: string, label: string): TemplateResult {
  const a = v.actions.armed;
  const armed = !!a && a.id === s.id && a.command === command && a.callState === s.call_state;
  return html`<wk-action-button
    tone=${tone}
    icon=${icon}
    data-wk-call=${command}
    ?armed=${armed}
    ?disabled=${!v.live || v.actions.callBusy.has(s.id)}
    label=${armed ? fill(v.text.call.armedAria, { label }) : label}
    @click=${(e: MouseEvent) => {
      e.stopPropagation();
      v.call(s, command, e);
    }}
    >${armed ? v.text.call.armed : label}</wk-action-button
  >`;
}

function talkLink(v: ViewCtx, large = false): TemplateResult {
  const t = v.text.talk;
  return html`<wk-action-button tone="dashed" icon="window" href=${classicPanelHref()} data-wk-talk="classic" label=${t.hint} ?block=${large} size=${large ? 'lg' : 'md'} @click=${(e: Event) => e.stopPropagation()}
    >${large ? t.classic : t.classicShort}</wk-action-button
  >`;
}

/** The talk control of a place: the screen's native one when it has one (CR-036 S18), else the classic-panel link. */
function talkSlot(v: ViewCtx, s: AccessStation, large: boolean): TemplateResult | typeof nothing {
  if (!can(capsOf(v), s.id, 'talk').allowed) return nothing; // STATION-CAPS-2600: no talk is offered at a station that does not report it
  const own = v.talkControl?.(s, large);
  if (own !== undefined) return own;
  return v.rights.talk ? talkLink(v, large) : nothing;
}

/** The call row: the call hint (no caller name) for everyone who sees the station, the controls for who may act on calls. */
function callRow(v: ViewCtx, s: AccessStation, big = false): TemplateResult | typeof nothing {
  const t = v.text;
  const phase = s.online ? s.call_state : 'unavailable';
  if (phase !== 'ringing' && phase !== 'in_call' && phase !== 'ending') return nothing;
  if (!showCallHint(v.policy, v.rights)) return nothing;
  const sec = v.clock.seconds(s.id, v.now);
  const icon = phase === 'ringing' ? html`<sw-icon name="bell" size=${15}></sw-icon>` : wkIcon('phone', 15);
  const controls = v.rights.call && phase !== 'ending';
  return html`<div class="callrow ${phase} ${big ? 'big' : ''}" data-wk-call-row=${s.id} data-call=${phase} role="group" aria-label=${t.call.group}>
    <span class="cs">${icon}<span>${callWord(phase, t)}</span>${sec !== null ? html`<span class="dur" data-wk-call-clock>${clockText(sec)}</span>` : nothing}</span>
    ${controls
      ? html`<span class="ctl">${phase === 'ringing'
          ? html`${callButton(v, s, 'answer', 'ok', 'phone', t.call.answer)}${callButton(v, s, 'reject', 'danger', 'close', t.call.reject)}`
          : html`${!big ? talkSlot(v, s, false) : nothing}${callButton(v, s, 'hangUp', 'danger', 'hangup', t.call.hangUp)}`}</span>`
      : nothing}
  </div>`;
}

export function doorButtons(v: ViewCtx, s: AccessStation): TemplateResult | typeof nothing {
  if (!v.rights.door) return nothing;
  const t = v.text.door;
  // by the door, not by its place in the row: a button never becomes another door's (ANNOUNCE-TARGET-2790)
  return html`${repeat(offeredDoors(v, s), (lock) => lock.physical_index, (lock) => {
    const key = `${s.id}/${lock.physical_index}`;
    const held = v.actions.isHeld(key);
    const sending = v.actions.releasing.has(key);
    const state = held ? 'held' : sending ? 'sending' : 'idle';
    const label = held ? t.held : sending ? t.sending : s.locks.length > 1 ? fill(t.openNamed, { name: doorOf(s.locks, lock.physical_index, v.text) }) : t.open;
    return html`<wk-action-button
      class="grow"
      icon="unlock"
      data-wk-door=${key}
      title=${label}
      data-state=${state}
      ?busy=${sending}
      ?disabled=${!v.opens || !s.online || sending || held}
      @click=${stop(() => v.door(s, lock.physical_index))}
      >${label}</wk-action-button
    >`;
  })}`;
}

function announceIcon(v: ViewCtx, s: AccessStation): TemplateResult | typeof nothing {
  if (!v.rights.announce || !s.online) return nothing;
  return html`<wk-action-button icon="volume" icon-only data-wk-announce-at=${s.id} label=${v.text.announce} ?disabled=${!v.live} @click=${stop(() => v.announce(s.id))}></wk-action-button>`;
}

/** The outcome of the last physical action at a station. In the drawer it sticks to the top of the scrolling body, so the answer to a
 * press far down the sheet is never off-screen. */
export function resultLine(v: ViewCtx, s: AccessStation, sticky = false): TemplateResult | typeof nothing {
  const r = v.actions.results[s.id];
  return r ? html`<div class="result ${r.tone} ${sticky ? 'sticky' : ''}" role="status" data-wk-result=${s.id} data-tone=${r.tone}>${r.text}</div>` : nothing;
}

// ---------------------------------------------------------------- cards

function cardClick(v: ViewCtx, e: Event, id: string): void {
  const hit = e.composedPath().some((n) => n instanceof HTMLElement && n.matches('button, a, wk-action-button, select, input, textarea, summary'));
  if (!hit) v.open(id);
}

function techRow(v: ViewCtx, s: AccessStation): TemplateResult | typeof nothing {
  const tc = s.technical;
  if (!tc) return nothing;
  return html`<div class="tech" data-wk-tech-row>
    <sw-badge kind=${syncKind(s.sync_state)} label=${syncWord(s.sync_state, v.text)} data-wk-sync=${s.sync_state}></sw-badge>
    <span class="sp"></span>
    ${tc.model ? html`<code>${tc.model}</code>` : nothing}
  </div>`;
}

export function card(v0: ViewCtx, s: AccessStation): TemplateResult {
  const v = scoped(v0, s);
  const t = v.text;
  const status = statusOf(s);
  const hasActions = (v.rights.door && offeredDoors(v, s).length > 0) || (v.rights.announce && s.online);
  return html`<sw-card flush interactive class="card ${status === 'ringing' ? 'ringing' : ''}" data-wk-station=${s.id} data-status=${status} @click=${(e: Event) => cardClick(v, e, s.id)}>
    ${media(v, s)}
    <div class="cb">
      <div class="hd">
        <sw-badge kind=${s.online ? 'live' : 'offline'} label=${s.online ? t.status.online : t.status.offline}></sw-badge>
        <span>${t.seen.prefix} <b><bdi>${seenOf(v, s)}</bdi></b></span>
      </div>
      ${callRow(v, s)}
      ${hasActions ? html`<div class="acts">${doorButtons(v, s)}${announceIcon(v, s)}</div>` : nothing}
      ${resultLine(v, s)} ${techRow(v, s)}
    </div>
  </sw-card>`;
}

// ---------------------------------------------------------------- list rows

/** The call state as a pill: in a list row (styled here) or, with `badge`, a sw-badge for a table cell (rendered in sw-table's own shadow root). */
function callPill(v: ViewCtx, s: AccessStation, badge = false): TemplateResult | typeof nothing {
  const phase = s.online ? s.call_state : '';
  if (phase !== 'ringing' && phase !== 'in_call' && phase !== 'ending') return nothing;
  if (!showCallHint(v.policy, v.rights)) return nothing;
  const sec = v.clock.seconds(s.id, v.now);
  const label = `${callWord(phase, v.text)}${sec !== null ? ` · ${clockText(sec)}` : ''}`;
  if (badge) return html`<sw-badge kind=${phase === 'ringing' ? 'stale' : 'recorded'} label=${label} data-wk-call-pill=${phase}></sw-badge>`;
  return html`<span class="pillcall ${phase}" data-wk-call-pill=${phase}>${callWord(phase, v.text)}${sec !== null ? html` · <span class="dur">${clockText(sec)}</span>` : nothing}</span>`;
}

export function row(v0: ViewCtx, s: AccessStation): TemplateResult {
  const v = scoped(v0, s);
  const t = v.text;
  const place = placeLabelOf(s.id, v.places);
  const named = nameParts(s.name);
  const sub = [named.building, place, s.technical ? syncWord(s.sync_state, t) : ''].filter(Boolean).join(' · ');
  const answer = v.rights.call && s.online && s.call_state === 'ringing' && showCallHint(v.policy, v.rights);
  return html`<div class="row" data-wk-station=${s.id} data-status=${statusOf(s)}>
    <button type="button" class="rowmain" data-wk-open=${s.id} title=${s.name} @click=${() => v.open(s.id)}>
      ${thumb(v, s)}
      <span class="rowtext"><span class="t"><span class="sdot ${s.online ? '' : 'off'}" aria-hidden="true"></span><b>${named.own}</b></span>${sub ? html`<span class="s">${sub}</span>` : nothing}</span>
    </button>
    <div class="rowside">
      ${callPill(v, s)}
      <span class="seen">${t.seen.prefix} <bdi>${seenOf(v, s)}</bdi></span>
      <div class="rowacts">
        ${answer ? callButton(v, s, 'answer', 'ok', 'phone', t.call.answer) : nothing}${doorButtons(v, s)}
      </div>
      <sw-icon name="chevron" size=${16} aria-hidden="true"></sw-icon>
    </div>
  </div>`;
}

export function rows(v: ViewCtx, list: readonly AccessStation[]): TemplateResult {
  return html`<sw-card flush class="rows-card"><div class="rows" data-wk-rows>${repeat(list, (s) => s.id, (s) => row(v, s))}</div></sw-card>`;
}

export function grid(v: ViewCtx, list: readonly AccessStation[]): TemplateResult {
  return html`<div class="grid" data-wk-grid>${repeat(list, (s) => s.id, (s) => card(v, s))}</div>`;
}

// ---------------------------------------------------------------- the table

export function tableColumns(v: ViewCtx, list: readonly AccessStation[]): TableColumn[] {
  const t = v.text;
  const as = (r: Record<string, unknown>) => r as unknown as AccessStation;
  const tech = list.some((s) => s.technical);
  // The cells render inside sw-table's own shadow root (this screen's stylesheet does not reach them), so they carry inline,
  // token-only styles. The order is by what an operator reads and does: who, is it up, a call, the buttons - and only then the
  // place, the last sighting, the door names and the technical columns. A wide table scrolls inside its host, so what is cut off
  // at a narrow width is always the least needed column, never the buttons.
  const none = html`<span style="color:var(--sw-text-3)">—</span>`;
  const compact = v.table === 'compact' || v.table === 'none'; // 'none' is never rendered (the list takes over); the narrowest columns anyway
  const cols: TableColumn[] = [
    { key: 'name', label: t.table.station, render: (r) => html`<wk-action-button tone="quiet" data-wk-open=${as(r).id} title=${as(r).name} @click=${() => v.open(as(r).id)}>${as(r).name}</wk-action-button>` },
    {
      key: 'status',
      label: t.table.status,
      render: (r) => {
        const s = as(r);
        const badge = html`<sw-badge kind=${s.online ? 'live' : 'offline'} label=${s.online ? t.status.online : t.status.offline}></sw-badge>`;
        if (!compact) return badge;
        // a compact table has no call and no "last seen" column: the state cell carries a call that is on, and an offline
        // station's last sighting, under the state
        const pill = callPill(v, s, true);
        const seen = s.online ? nothing : html`<small style="color:var(--sw-text-3);font-size:var(--sw-fs-xs)"><bdi>${seenOf(v, s)}</bdi></small>`;
        return pill === nothing && seen === nothing ? badge : html`<span style="display:inline-flex;flex-direction:column;align-items:flex-start;gap:var(--sw-s-1)">${badge}${pill}${seen}</span>`;
      },
    },
  ];
  if (!compact) cols.push({ key: 'call', label: t.table.call, render: (r) => callPill(v, as(r), true) });
  cols.push({
    key: 'actions',
    label: t.table.actions,
    render: (r) => {
      const s = as(r);
      const vs = scoped(v, s);
      const answer = vs.rights.call && s.online && s.call_state === 'ringing' && showCallHint(vs.policy, vs.rights);
      // two buttons per line at most: a station with several doors stacks its buttons instead of widening the column
      return html`<span style="display:inline-flex;flex-wrap:wrap;align-items:center;gap:var(--sw-s-2);max-inline-size:190px">${answer ? callButton(vs, s, 'answer', 'ok', 'phone', t.call.answer) : nothing}${doorButtons(vs, s)}</span>`;
    },
  });
  // what a narrower table gives up waits in the drawer: the place (compact), the door names - the buttons carry them - and the
  // model (medium and compact); the last sighting and a call that is on move into the state cell (compact)
  if (!compact) {
    cols.push(
      { key: 'place', label: t.table.place, render: (r) => html`<span style="display:inline-block;white-space:normal;max-inline-size:130px;vertical-align:middle">${placeLabelOf(as(r).id, v.places) || '—'}</span>` },
      { key: 'seen', label: t.table.seen, render: (r) => html`<bdi>${seenOf(v, as(r))}</bdi>` },
    );
  }
  if (v.table === 'full') cols.push({ key: 'doors', label: t.table.doors, render: (r) => html`<span style="display:inline-block;white-space:normal;max-inline-size:120px;vertical-align:middle">${stationDoors(as(r)).map((l) => doorName(l, t)).join(', ') || '—'}</span>` });
  if (tech) {
    cols.push({ key: 'sync', label: t.table.sync, render: (r) => (as(r).technical ? html`<sw-badge kind=${syncKind(as(r).sync_state)} label=${syncWord(as(r).sync_state, t)}></sw-badge>` : none) });
    if (v.table === 'full') {
      cols.push({
        key: 'model',
        label: t.table.model,
        ltr: true,
        render: (r) => {
          const tc = as(r).technical;
          return tc?.model || tc?.firmware ? html`<span style="display:inline-block;vertical-align:middle">${tc.model ? html`<span style="display:block">${tc.model}</span>` : nothing}${tc.firmware ? html`<span style="display:block;color:var(--sw-text-3)">${tc.firmware}</span>` : nothing}</span>` : none;
        },
      });
    }
  }
  return cols;
}

// ---------------------------------------------------------------- the drawer

function technical(v: ViewCtx, s: AccessStation): TemplateResult | typeof nothing {
  const tc = s.technical;
  if (!tc) return nothing;
  const t = v.text;
  const rec = tc.reconciled_at && /(Z|[+-]\d\d:\d\d)$/.test(tc.reconciled_at) ? shortStamp(Date.parse(tc.reconciled_at), v.now, zoneOf(v, s) ?? undefined, t) : '';
  const skew = tc.clock?.skew_seconds;
  const clock = skew === null || skew === undefined ? '' : Math.abs(skew) <= 2 ? t.tech.clockOk : fill(t.tech.clockDrift, { n: Math.round(skew) });
  const stream = tc.event_status?.stream;
  const streamText = !stream ? '' : stream === 'connected' ? t.tech.streamOk : ['disconnected', 'unavailable', 'stopped', 'authentication_failed'].includes(stream) ? t.tech.streamDown : t.tech.streamUnknown;
  return html`<section class="dsec" data-wk-dsec="technical">
    <h4><sw-icon name="cpu" size=${14}></sw-icon>${t.drawer.technical}</h4>
    <dl class="kv">
      <dt>${t.tech.sync}</dt>
      <dd><sw-badge kind=${syncKind(s.sync_state)} label=${syncWord(s.sync_state, t)}></sw-badge>${rec ? html` · <bdi>${rec}</bdi>` : nothing}</dd>
      ${tc.model ? html`<dt>${t.tech.model}</dt><dd><code>${tc.model}</code></dd>` : nothing}
      ${tc.firmware ? html`<dt>${t.tech.firmware}</dt><dd><code>${tc.firmware}</code></dd>` : nothing}
      <dt>${t.tech.relays}</dt>
      <dd>${fill(t.tech.relaysValue, { n: s.locks.length, mode: s.lock_enabled ? t.tech.relayOn : t.tech.relayOff })}</dd>
      ${liveValidationRow(s.id)}
      ${clock ? html`<dt>${t.tech.clock}</dt><dd>${clock}</dd>` : nothing} ${streamText ? html`<dt>${t.tech.stream}</dt><dd>${streamText}</dd>` : nothing}
      ${s.errors ? html`<dt>${t.tech.lastError}</dt><dd>${s.errors.last_error ? html`<code data-wk-last-error>${s.errors.last_error}</code>` : html`<span class="muted">${t.tech.none}</span>`}</dd>` : nothing}
      ${s.errors?.scan_error ? html`<dt>${t.tech.scanError}</dt><dd><code>${s.errors.scan_error}</code></dd>` : nothing}
    </dl>
    <wk-deep-links place="station"></wk-deep-links>
    ${readOnly(v, s) ? nothing : html`<wk-station-maintenance .station=${s} ?live=${v.live}></wk-station-maintenance>`}
  </section>`;
}

function fetchNote(v: ViewCtx, f: Fetch<unknown>): TemplateResult | typeof nothing {
  const p = v.text.prog;
  if (f.state === 'ready') return nothing;
  const text = f.state === 'unsupported' ? p.unsupported : f.state === 'busy' ? p.busy : f.state === 'error' ? p.unavailable : p.loading;
  return html`<div class="muted" role="status" data-wk-fetch=${f.state}>${text}${f.state === 'error' || f.state === 'busy' ? html` · <wk-action-button tone="quiet" @click=${() => v.retryDetail()}>${v.text.retry}</wk-action-button>` : nothing}</div>`;
}

function programRows(v: ViewCtx, s: AccessStation, d: StationDetail | undefined): TemplateResult | typeof nothing {
  const t = v.text;
  if (!d || d.programs.state !== 'ready') return d ? fetchNote(v, d.programs) : html`<div class="muted" role="status" data-wk-fetch="loading">${t.prog.loading}</div>`;
  const views = programViews(d.programs.data, s, t);
  if (!views.length) return nothing;
  return html`${views.map(
    (p) => html`<div class="prog" data-wk-program=${p.door}>
      <div class="ph">
        <span>${p.name}</span>
        ${p.none
          ? html`<sw-badge kind="neutral" label=${t.prog.none}></sw-badge>`
          : html`<sw-badge kind=${p.removing ? 'stale' : p.enabled ? 'live' : 'offline'} label=${p.removing ? t.prog.removing : p.enabled ? t.prog.on : t.prog.off}></sw-badge>${p.status && p.enabled && !p.removing ? html`<sw-badge kind="recorded" label=${p.status}></sw-badge>` : nothing}`}
      </div>
      ${p.hours.map((h) => html`<div class="line">${t.prog.hours}: <bdi>${h}</bdi></div>`)}
      ${p.holidays ? html`<div class="line muted">${fill(t.prog.holidays, { n: p.holidays })}</div>` : nothing}
      ${p.error ? html`<div class="line"><sw-badge kind="error" label=${t.prog.error}></sw-badge></div>` : nothing}
      ${!p.none && p.unreadable ? html`<div class="line muted">${t.prog.unknownShape}</div>` : nothing}
    </div>`,
  )}`;
}

function codesRows(v: ViewCtx, d: StationDetail | undefined): TemplateResult | typeof nothing {
  const t = v.text;
  if (!d) return nothing;
  if (d.codes.state !== 'ready') return html`<div class="prog">${fetchNote(v, d.codes)}</div>`;
  const c = codesSummary(d.codes.data, t);
  return html`<div class="prog" data-wk-codes=${c.state}>
    <div class="ph"><span>${t.prog.codes}</span><sw-badge kind=${c.state === 'set' ? 'live' : c.state === 'unset' ? 'offline' : 'unknown'} label=${c.label}></sw-badge></div>
    ${c.slots.length > 1 ? c.slots.map((sl) => html`<div class="line">${sl.label}: ${sl.state === 'set' ? t.prog.codeConfigured : sl.state === 'unset' ? t.prog.codeNotConfigured : t.prog.codeUnknown}</div>`) : nothing}
  </div>`;
}

function doorSettings(v: ViewCtx, s: AccessStation): TemplateResult | typeof nothing {
  if (!s.technical || readOnly(v, s)) return nothing; // AKUVOX-READONLY-2610: door programs, codes and their writes are later phases
  const programs = v.features.door_programs !== false;
  const codes = v.features.public_codes !== false;
  if (!programs && !codes) return nothing;
  const t = v.text;
  const d = v.detail[s.id];
  return html`<section class="dsec" data-wk-dsec="settings">
    <button type="button" class="toggle" aria-expanded=${String(v.detailOpen)} data-wk-settings-toggle @click=${() => v.toggleDetail()}>
      <sw-icon name="chevronDown" size=${14}></sw-icon><span>${t.drawer.doorSettings}</span>
    </button>
    ${v.detailOpen ? html`${programs && stationDoors(s).length ? programRows(v, s, d) : nothing}${codes ? codesRows(v, d) : nothing}` : nothing}
    ${v.detailOpen ? doorTech(v, s) : nothing}
  </section>`;
}

/** STATION-CAPS-2600: the door technical writes (hold-open schedules, programs, door codes) only where the station reports schedules. */
function doorTech(v: ViewCtx, s: AccessStation): TemplateResult {
  const gate = can(capsOf(v), s.id, 'writes_schedules');
  if (!gate.allowed) return html`<div class="prog">${blockedLine('schedules', gate, 'schedules')}</div>`;
  return html`<wk-door-tech .station=${s} ?live=${v.live} @door-tech-changed=${() => v.retryDetail()}></wk-door-tech>`;
}

/** STATION-CAPS-2600: the station's capabilities as WisKey reports them - the manufacturer, when they were checked, one chip each.
 * Nothing at all while they are not reported (an older WisKey): the drawer is then exactly what it was. */
function capsSection(v: ViewCtx, s: AccessStation): TemplateResult | typeof nothing {
  const t = sct().row;
  const r = capsRow(capsOf(v), s.id);
  if (r.status === 'not_reported') return nothing;
  const checked = r.checkedAt && /Z$/.test(r.checkedAt) ? shortStamp(Date.parse(r.checkedAt), v.now, zoneOf(v, s) ?? undefined, v.text) : '';
  // AKUVOX-READONLY-2610: what the report says of the station itself - a field it leaves out reads "unknown", never an error - and its
  // health with where that comes from
  const health = r.healthSource ? fill(t.healthFrom, { state: s.online ? v.text.status.online : v.text.status.offline, source: r.healthSource }) : '';
  return html`<section class="dsec" data-wk-dsec="caps" data-caps-status=${r.status} data-caps-read-only=${r.readOnly ? 'true' : 'false'}>
    <h4><sw-icon name="cpu" size=${14}></sw-icon>${t.title}</h4>
    ${r.status !== 'chips'
      ? html`<span class="muted" data-wk-caps-note>${r.note}</span>`
      : html`<dl class="kv">
            <dt>${t.provider}</dt><dd data-wk-caps-provider><bdi>${r.provider}</bdi></dd>
            <dt>${t.model}</dt><dd data-wk-caps-model><bdi>${r.model}</bdi></dd>
            <dt>${t.firmware}</dt><dd data-wk-caps-firmware><bdi>${r.firmware}</bdi></dd>
            <dt>${t.checked}</dt><dd data-wk-caps-checked><bdi>${checked || t.unknown}</bdi></dd>
            ${health ? html`<dt>${t.health}</dt><dd data-wk-caps-health=${s.online ? 'online' : 'offline'}>${health}</dd>` : nothing}
            ${r.relays !== null ? html`<dt>${t.relays}</dt><dd data-wk-caps-relays>${r.relays}</dd>` : nothing}
          </dl>
          ${r.readOnly ? html`<span class="muted" role="note" data-wk-caps-read-only>${t.readOnly}</span>` : nothing}
          <div class="capchips" data-wk-caps-chips>${r.chips.map(
            (c) => html`<sw-badge kind=${c.kind === 'supported' ? 'live' : c.kind === 'unsupported' ? 'offline' : 'unknown'} label=${`${c.label} · ${c.state}`} data-wk-cap=${c.cap} data-cap-state=${c.kind}></sw-badge>`,
          )}</div>
          ${r.note ? html`<span class="muted" data-wk-caps-stale>${r.note}</span>` : nothing}`}
  </section>`;
}

/** The drawer's quiet ways on: CR-036 S12 - the entry log of this station (only while the entry log is the native screen and readable);
 * WXSCH - the schedules of its doors (only while that screen is the native one, the caller may view schedules and the server sent the
 * station with its technical part). A link or two on one line: no badge, no paragraph. Nothing is drawn when neither is offered. */
function drawerLinks(v: ViewCtx, s: AccessStation): TemplateResult | typeof nothing {
  const events = stationEventsHref(s.id, WISKEY_UI.events === 'smplwise', canAnywhere('access.events.read'));
  const schedules = stationSchedulesHref(s, WISKEY_UI.schedules === 'smplwise', canAnywhere('access.stations.read'));
  if (!events && !schedules) return nothing;
  return html`<div class="evlink">
    ${events ? html`<wk-action-button tone="quiet" icon="history" href=${events} data-wk-station-events=${s.id}>${pt('stationEvents')}</wk-action-button>` : nothing}
    ${schedules ? html`<wk-action-button tone="quiet" icon="calendar" href=${schedules} data-wk-station-schedules=${s.id}>${v.text.drawer.schedules}</wk-action-button>` : nothing}
  </div>`;
}

/** The drawer's content for a station the caller sees: the still (live video stays in the classic panel), the place, the sections. */
export function drawerBody(v0: ViewCtx, s: AccessStation): TemplateResult {
  const v = scoped(v0, s);
  const t = v.text;
  const st = stillStateOf(v, s);
  const place = placeLabelOf(s.id, v.places);
  const doors = readOnly(v, s) ? [] : stationDoors(s); // AKUVOX-READONLY-2610: no door section at a read-only station
  const showCall = v.rights.call || (showCallHint(v.policy, v.rights) && (s.online ? ['ringing', 'in_call', 'ending'].includes(s.call_state) : false));
  const active = s.online && ['ringing', 'in_call', 'ending'].includes(s.call_state);
  const tts = v.actions.tts[s.id];
  const ttsState = tts ? ttsStateText(tts, t) : '';
  const own = v.liveArea?.(s) ?? null;
  // WISKEY-TALK-DIAL-2382: one position in the call section whatever the call state, so an open talk survives a ringing / in-call change
  const talkGate = can(capsOf(v), s.id, 'talk');
  const dial = v.rights.call && s.online && talkGate.allowed ? v.dialControl?.(s, active) : undefined;
  return html`
    ${own ?? html`<div class="live ${s.online ? '' : 'off'}" data-wk-live data-still-state=${st}>
      ${st === 'image' ? html`<img src=${stillSrc(v, s)} alt=${fill(t.still.alt, { name: s.name })} decoding="async" @load=${() => v.stillLoad?.(s.id, bustOf(v, s))} @error=${() => v.stillError(s.id, bustOf(v, s))} />` : noPicture(v, s, st)}
      ${st === 'image' ? html`<span class="stamp"><bdi>${t.drawer.lastStill} · ${s.online ? stillTime(v.poster) : seenOf(v, s)}</bdi></span>` : nothing}
      <div class="ov"><span class="t"><sw-icon name="play" size=${16}></sw-icon>${t.drawer.liveClassic}</span><wk-action-button icon="window" href=${classicPanelHref()} data-wk-classic-link>${t.drawer.openClassic}</wk-action-button></div>
    </div>`}
    <div class="meta">${place ? html`<span>${place}</span>` : nothing}<span>${t.seen.prefix} <bdi>${seenOf(v, s)}</bdi></span></div>
    ${drawerLinks(v, s)}
    ${resultLine(v, s, true)}
    ${showCall
      ? html`<section class="dsec" data-wk-dsec="call">
          <h4>${wkIcon('phone', 14)}${t.drawer.call}</h4>
          ${active
            ? html`${callRow(v, s, true)}${s.call_state === 'in_call' ? talkSlot(v, s, true) : nothing}`
            : html`<div class="callrow"><span class="cs muted">${t.call.none}</span>${v.rights.call && s.online && dial === undefined && talkGate.allowed ? html`<wk-action-button tone="dashed" icon="phone" href=${classicPanelHref()} data-wk-dial>${t.call.dial}</wk-action-button>` : nothing}</div>`}
          ${v.rights.call && s.online && !talkGate.allowed ? blockedLine('talk', talkGate, 'talk') : nothing}
          ${dial ?? nothing}
        </section>`
      : nothing}
    ${doors.length || v.rights.door
      ? html`<section class="dsec" data-wk-dsec="doors">
          <h4><sw-icon name="door" size=${14}></sw-icon>${t.drawer.doors}</h4>
          ${doors.length
            ? doors.map((lock) => {
                const held = v.detail[s.id]?.programs.data?.programs.find((p) => p.door === lock.physical_index);
                const holding = held?.execution?.status === 'held_acknowledged';
                return html`<div class="doorrow" data-wk-doorrow=${lock.physical_index}>
                  <span class="dn">${doorName(lock, t)}</span>
                  <span class="ds">${holding ? html`<sw-icon name="clock" size=${12}></sw-icon>${t.prog.state.held_acknowledged}` : nothing}</span>
                  ${v.rights.door && !canDoor(capsOf(v), s.id, lock.physical_index).allowed
                    ? blockedLine(lock.physical_index === 2 ? 'relay2' : 'door', canDoor(capsOf(v), s.id, lock.physical_index), `door-${lock.physical_index}`)
                    : v.rights.door
                    ? html`<wk-action-button
                        icon="unlock"
                        data-wk-door=${`${s.id}/${lock.physical_index}`}
                        data-state=${v.actions.isHeld(`${s.id}/${lock.physical_index}`) ? 'held' : v.actions.releasing.has(`${s.id}/${lock.physical_index}`) ? 'sending' : 'idle'}
                        ?busy=${v.actions.releasing.has(`${s.id}/${lock.physical_index}`)}
                        ?disabled=${!v.opens || !s.online || v.actions.releasing.has(`${s.id}/${lock.physical_index}`) || v.actions.isHeld(`${s.id}/${lock.physical_index}`)}
                        @click=${stop(() => v.door(s, lock.physical_index))}
                        >${v.actions.isHeld(`${s.id}/${lock.physical_index}`) ? t.door.held : v.actions.releasing.has(`${s.id}/${lock.physical_index}`) ? t.door.sending : t.door.open}</wk-action-button
                      >`
                    : nothing}
                </div>`;
              })
            : html`<span class="muted">${t.door.none}</span>`}
        </section>`
      : nothing}
    ${capsSection(v, s)}
    ${v.rights.announce
      ? html`<section class="dsec" data-wk-dsec="announce">
          <h4><sw-icon name="volume" size=${14}></sw-icon>${t.drawer.announce}</h4>
          <div class="callrow"><span class="cs muted" data-wk-announce-state>${ttsState || t.drawer.announceHint}</span><wk-action-button icon="volume" data-wk-announce-at=${s.id} ?disabled=${!v.live || !s.online} @click=${stop(() => v.announce(s.id))}>${t.announce}</wk-action-button></div>
        </section>`
      : nothing}
    ${callLogSection(s.id, s.zone as { kind: string; name: string } | null)}
    ${technical(v, s)} ${doorSettings(v, s)}
  `;
}

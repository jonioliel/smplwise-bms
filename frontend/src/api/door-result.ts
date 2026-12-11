/**
 * DOOR-RESULT-2630: how every place that opens a door says what came back - the stations screen's wording and tones
 * (screens/wiskey-stations-actions.ts `releaseLevel` / `failure`, i18n/wiskey-stations.ts `door.*`), shared by the door tile and
 * the tiles panel (screens/devices-controls.ts), the floor map's entity card and room card (screens/explore-floor-map.ts,
 * components/sw-room-card.ts), the home door (home/sw-home.ts), the old entry centre (screens/wiskey-overview.ts), the incoming-call
 * banner and its home sheet (components/sw-incoming-call.ts, home/sw-home-call.ts) and a notification's door dialog
 * (api/notifications.ts, components/notify-center.ts). No DOM.
 *
 * The answer is the backend's: `release` of POST /intercom/stations/{id}/release, and (DOOR-RESULT-2630) the same `release` on the
 * door tile's answer of POST /ha/entities/{id}/actions (routers/access_control_door.py open_from_tile). A success always means
 * `accepted: true` - anything short of it is an error answer whose `details.outcome` says not sent / refused / unknown.
 *
 *   completed - the backend read `outcome: completed` AND the facts it carries agree (the station acknowledged, the relay read back
 *               in its initial state): "the station accepted the command and it completed". A relay read back is not a door that
 *               moved, so not even this says "the door opened" - nothing here ever does.
 *   accepted  - the station accepted the command (every Hikvision station; an Akuvox answer whose facts show no more).
 *   received  - relay facts without the station's acknowledgement (AKUVOX-UNLOCK-2621 review H1), or a success that carries no
 *               `release` at all (an older add-on, a repeated tile click answered from its record): only "the command was received",
 *               in a neutral tone (never the success colour).
 *   refused / not_sent - nothing was sent, or the station refused it: the backend's own sentence (the mapped reason), red.
 *   unknown   - anything else (a 504 "outcome unknown", a dropped connection, a proxy error): amber, never green, "check on site
 *               before sending again"; the backend holds the relay for `retry_after_s`.
 *
 * Each level never claims more than the stations screen's `releaseLevel` for the same answer: `completed` also needs the facts on the
 * answer (the backend never sends it without them - an answer that did would read `accepted`).
 */
import { ApiError, describeError } from './client';
import { actionOutcome } from './intercom';
import { physicalOutcome } from './physical-outcome';
import { tr } from '../i18n/msg/api-devices';

export type DoorLevel = 'completed' | 'accepted' | 'received';
export type DoorOutcome = DoorLevel | 'refused' | 'not_sent' | 'unknown';
/** The stations screen's tones: `ok` (a success line: accepted / completed), `info` (neutral, never the success colour: `received` -
 * AKUVOX-UNLOCK-2621 review H1, "the command was received" only), `warn` (amber: unknown), `err` (red: refused / not sent). */
export type DoorTone = 'ok' | 'info' | 'warn' | 'err';

export interface DoorResult {
  outcome: DoorOutcome;
  tone: DoorTone;
  text: string;
  /** How long the door's button should wait (ms): the backend's `retry_after_s` after an unknown outcome or "still in progress"; 0 otherwise. */
  holdMs: number;
}

/** The longest the backend can hold a relay when an answer did not say (the stations screen's UNKNOWN_HOLD_FALLBACK_MS). */
export const DOOR_HOLD_FALLBACK_MS = 70_000;

const obj = (v: unknown): Record<string, unknown> | null => (v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null);

/** The level of a success answer's `release` (absent / not an object: `received`). */
export function doorLevel(release: unknown): DoorLevel {
  const r = obj(release);
  if (!r || r.accepted !== true) return 'received';
  const facts = obj(r.verification);
  if (facts) {
    if (facts.station_acknowledged !== true) return 'received';
    if (r.outcome === 'completed' && facts.relay_returned_to_initial_state === true) return 'completed';
    return 'accepted';
  }
  return 'accepted'; // `{accepted: true}` (Hikvision, the signed transport); a `completed` without its facts is not shown as completed
}

const LEVEL_TEXT: Record<DoorLevel, () => string> = {
  completed: () => tr('פתיחה נשלחה · הפקודה התקבלה בעמדה והושלמה: הממסר נקרא שוב במצבו ההתחלתי'),
  accepted: () => tr('פתיחה נשלחה · הפקודה התקבלה בעמדה'),
  received: () => tr('פתיחה נשלחה · הפקודה התקבלה'),
};

/** The unknown line (the stations screen's `door.unknown`). */
export const doorUnknownText = (): string => tr('לא ידוע אם הפתיחה בוצעה · בדקו במקום לפני שליחה חוזרת');

/** A success answer (`{release, ...}` of either route), as the line to show. */
export function doorSuccess(reply: unknown): DoorResult {
  const level = doorLevel(obj(reply)?.release);
  return { outcome: level, tone: level === 'received' ? 'info' : 'ok', text: LEVEL_TEXT[level](), holdMs: 0 };
}

function holdOf(err: unknown): number {
  const s = err instanceof ApiError ? Number(err.body?.details?.retry_after_s) : NaN;
  return Number.isFinite(s) && s >= 0 ? Math.ceil(s * 1000) : DOOR_HOLD_FALLBACK_MS;
}

/** A tile / map answer (an `ha_actions` record of POST /ha/entities/{id}/actions) of a WisKey door opened through the door path - the
 * row the door path settled (`via: trusted_door`) or one carrying the release: its result. Null for every other action (a plain lock's
 * unlock is confirmed by the state it reports, and keeps that wording). */
export function doorOfRecord(actionId: string, a: { status?: string; via?: string | null; release?: unknown } | null | undefined): DoorResult | null {
  if (actionId !== 'lock.unlock' || !a || a.status !== 'confirmed') return null;
  if (a.via !== 'trusted_door' && (a.release === undefined || a.release === null)) return null;
  return doorSuccess(a);
}

/** How a failure reads on each route. `release` (POST /intercom/stations/{id}/release - the stations screen's rule, api/intercom.ts
 * actionOutcome): only a structured "not sent" / "refused" (or no permission / step-up) is a refusal. `tile` (POST /ha/entities/{id}/actions,
 * the tiles' existing rule, api/physical-outcome.ts physicalOutcome): any other 4xx is one too - the tile route answers a refusal before
 * anything is sent (validation, permission, the bridge not paired) without `details.outcome`. */
export type DoorRoute = 'release' | 'tile';

function failureOutcome(err: unknown, route: DoorRoute): 'not_sent' | 'refused' | 'unknown' {
  if (route === 'release') return actionOutcome(err);
  const marked = err instanceof ApiError ? err.body?.details?.outcome : undefined;
  if (marked === 'not_sent' || marked === 'refused') return marked;
  return physicalOutcome(err);
}

/** A failed opening, as the line to show. A refusal (see DoorRoute) is a plain (red) failure with the backend's own sentence; everything
 * else is unknown (amber). "An earlier release of this door is still unresolved" holds the button too. */
export function doorFailure(err: unknown, route: DoorRoute = 'release'): DoorResult {
  const outcome = failureOutcome(err, route);
  if (outcome === 'unknown') return { outcome, tone: 'warn', text: doorUnknownText(), holdMs: holdOf(err) };
  const inProgress = err instanceof ApiError && err.code === 'intercom_release_in_progress';
  return { outcome, tone: 'err', text: describeError(err), holdMs: inProgress ? holdOf(err) : 0 };
}

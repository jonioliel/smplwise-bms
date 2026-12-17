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
 *   accepted  - the station accepted the command: an answer without an outcome or facts (every Hikvision station). AKUVOX-CONTRACT-2631:
 *               never an Akuvox answer - one short of `completed` is `received`.
 *   received  - an Akuvox answer without the station's acknowledgement - relay facts with it null (AKUVOX-UNLOCK-2621 review H1), or an
 *               `outcome` with no facts at all (review 2630 L3) - the signed transport's answer (`signed: true`: the bridge says WisKey
 *               received it, review 2630 L3), or a success that carries no `release` at all (an older add-on, a repeated tile click
 *               answered from its record); AKUVOX-CONTRACT-2631 (WisKey's contract of 12.12): an acknowledged Akuvox answer short of
 *               `completed` - a relay sample missing (`relay_returned_to_initial_state` null), WisKey's own `accepted` (verification
 *               inconclusive), `completed` beside a missing sample: only "the command was received", in a neutral tone (never the success
 *               colour).
 *   relay_not_restored - (review 2630 M1) the station acknowledged it, but the relay did not read back at rest (WisKey says it did not
 *               return to its initial state, or both samples are known and differ): "accepted, but the relay did not read back at rest -
 *               check that the door is locked", amber (`warn`) - a success of the request, never the success colour.
 *   refused / not_sent - nothing was sent, or the station refused it: the backend's own sentence (the mapped reason), red.
 *   unknown   - anything else (a 504 "outcome unknown", a dropped connection, a proxy error): amber, never green, "check on site
 *               before sending again"; the backend holds the relay for `retry_after_s`.
 *
 * The stations screen's `releaseLevel` is this `doorLevel` (REVIEW-FIXES-2631): `completed` also needs the facts on the answer (the
 * backend never sends it without them - an answer that did would read `accepted`).
 */
import { ApiError, describeError } from './client';
import { actionOutcome } from './intercom';
import { physicalOutcome } from './physical-outcome';
import { wiskeyRefusalTechnical } from './wiskey-refusal';
import { tr } from '../i18n/msg/api-devices';

export type DoorLevel = 'completed' | 'accepted' | 'received' | 'relay_not_restored';
export type DoorOutcome = DoorLevel | 'refused' | 'not_sent' | 'unknown';
/** The stations screen's tones: `ok` (a success line: accepted / completed), `info` (neutral, never the success colour: `received` -
 * AKUVOX-UNLOCK-2621 review H1, "the command was received" only), `warn` (amber: unknown, and a success whose relay did not read back at
 * rest - `relay_not_restored`, review 2630 M1), `err` (red: refused / not sent). */
export type DoorTone = 'ok' | 'info' | 'warn' | 'err';

export interface DoorResult {
  outcome: DoorOutcome;
  tone: DoorTone;
  text: string;
  /** How long the door's button should wait (ms): the backend's `retry_after_s` after an unknown outcome or "still in progress"; 0 otherwise. */
  holdMs: number;
  /** WISKEY-REFUSAL-HE: the WisKey code of a refusal whose sentence carried it - for a folded "technical details" block, never the line itself. */
  technical?: string;
}

/** The longest the backend can hold a relay when an answer did not say (the stations screen's UNKNOWN_HOLD_FALLBACK_MS). */
export const DOOR_HOLD_FALLBACK_MS = 70_000;

const obj = (v: unknown): Record<string, unknown> | null => (v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null);

/** A relay state as WisKey reports it: the station's raw status 0 or 1 (services/intercom_sync.py _relay_state). */
const relayState = (v: unknown): number | null => (v === 0 || v === 1 ? v : null);

/** AKUVOX-CONTRACT-2631 (services/intercom_sync.py relay_agrees): the facts behind a `completed` - acknowledged, both relay samples known and
 * equal, WisKey says the relay returned to its initial state. The relay at two moments, never a door that moved. */
function relayAgrees(facts: Record<string, unknown>): boolean {
  const before = relayState(facts.relay_state_before);
  return facts.station_acknowledged === true && facts.relay_returned_to_initial_state === true && before !== null && before === relayState(facts.relay_state_after);
}

/** Review 2630 M1 (services/intercom_sync.py relay_not_restored): the station acknowledged, but the relay did not read back at rest. */
function relayNotRestored(facts: Record<string, unknown>): boolean {
  if (facts.station_acknowledged !== true) return false;
  const before = relayState(facts.relay_state_before);
  const after = relayState(facts.relay_state_after);
  return facts.relay_returned_to_initial_state === false || (before !== null && after !== null && before !== after);
}

/** The level of a success answer's `release` (absent / not an object: `received`). */
export function doorLevel(release: unknown): DoorLevel {
  const r = obj(release);
  if (!r || r.accepted !== true) return 'received';
  // review 2630 L3: the signed transport's answer (`signed: true`) says only that the bridge - WisKey - received the command;
  // AKUVOX-CONTRACT-2631 (lead, 12.12 - never green without facts): an Akuvox station's `{accepted: true}` without facts is `unverified`
  if (r.signed === true || r.unverified === true) return 'received';
  // review 2630 L2: the backend answers a `verification` that is not an object as "outcome unknown"; should one ever reach here, it is
  // never read as more than "received"
  if (r.verification !== undefined && r.verification !== null && !obj(r.verification)) return 'received';
  const facts = obj(r.verification);
  if (facts) {
    if (facts.station_acknowledged !== true) return 'received';
    if (relayNotRestored(facts)) return 'relay_not_restored';
    if (r.outcome === 'completed' && relayAgrees(facts)) return 'completed';
    // AKUVOX-CONTRACT-2631: an Akuvox answer short of `completed` (a sample missing, WisKey's own `accepted`) is neutral, never green
    return 'received';
  }
  // review 2630 L3: an Akuvox answer (an `outcome`) without facts did not report the station's acknowledgement - "received", like the
  // same answer with `station_acknowledged: null`
  if (r.outcome !== undefined && r.outcome !== null) return 'received';
  return 'accepted'; // `{accepted: true}`: a Hikvision station (an older WisKey)
}

const LEVEL_TEXT: Record<DoorLevel, () => string> = {
  completed: () => tr('פתיחה נשלחה · הפקודה התקבלה בעמדה והושלמה: הממסר נקרא שוב במצבו ההתחלתי'),
  accepted: () => tr('פתיחה נשלחה · הפקודה התקבלה בעמדה'),
  received: () => tr('פתיחה נשלחה · הפקודה התקבלה'),
  relay_not_restored: () => tr('פתיחה נשלחה · הפקודה התקבלה בעמדה, אך הממסר לא נקרא שוב במצב מנוחה · בדקו שהדלת נעולה'),
};

const LEVEL_TONE: Record<DoorLevel, DoorTone> = { completed: 'ok', accepted: 'ok', received: 'info', relay_not_restored: 'warn' };

/** The unknown line (the stations screen's `door.unknown`). */
export const doorUnknownText = (): string => tr('לא ידוע אם הפתיחה בוצעה · בדקו במקום לפני שליחה חוזרת');

/** A success answer (`{release, ...}` of either route), as the line to show. */
export function doorSuccess(reply: unknown): DoorResult {
  const level = doorLevel(obj(reply)?.release);
  return { outcome: level, tone: LEVEL_TONE[level], text: LEVEL_TEXT[level](), holdMs: 0 };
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
 * the tiles' existing rule, api/physical-outcome.ts physicalOutcome): any other 4xx OF THE SERVER is one too - the tile route answers a
 * refusal before anything is sent (validation, permission, the bridge not paired) without `details.outcome`. Review 2630 L4: a 4xx
 * without the server's error body (`http_<status>`: a proxy's page, an empty answer) is not the server refusing - the command may have
 * been sent, so it is unknown (amber, held), never "refused / not sent". */
type DoorRoute = 'release' | 'tile';

function failureOutcome(err: unknown, route: DoorRoute): 'not_sent' | 'refused' | 'unknown' {
  if (route === 'release') return actionOutcome(err);
  const marked = err instanceof ApiError ? err.body?.details?.outcome : undefined;
  if (marked === 'not_sent' || marked === 'refused') return marked;
  if (err instanceof ApiError && err.code.startsWith('http_')) return 'unknown';
  return physicalOutcome(err);
}

/** A failed opening, as the line to show. A refusal (see DoorRoute) is a plain (red) failure with the backend's own sentence; everything
 * else is unknown (amber). "An earlier release of this door is still unresolved" holds the button too. */
export function doorFailure(err: unknown, route: DoorRoute = 'release'): DoorResult {
  const outcome = failureOutcome(err, route);
  if (outcome === 'unknown') return { outcome, tone: 'warn', text: doorUnknownText(), holdMs: holdOf(err) };
  const inProgress = err instanceof ApiError && err.code === 'intercom_release_in_progress';
  const technical = wiskeyRefusalTechnical(err);
  return { outcome, tone: 'err', text: describeError(err), holdMs: inProgress ? holdOf(err) : 0, ...(technical ? { technical } : {}) };
}

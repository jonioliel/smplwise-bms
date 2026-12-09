/**
 * STATION-CAPS-2600: the per-station capabilities WisKey reports, as the door / intercom screens read them.
 *
 *   GET access-control/station-capabilities   `{mode, reason, fetched_at, stale, fallback, stations}` (routers/access_control_station_caps.py)
 *
 * `access.read` somewhere; the stations the caller sees only. The backend caches WisKey's document (TTL, invalidated on a station
 * change); this module keeps the last answer for a short while too, so several screens on one page ask once. A failed request (an
 * older backend without the route, a dropped connection) is read as "not reported": the screens keep today's behaviour - exactly what
 * the backend answers for an older WisKey. The gate itself is access-control/station-caps-logic.ts.
 */
import { get } from './client';
import type { AccessControlStationCaps, StationCapabilities, StationCapability, StationCapabilitySet } from './generated/wire-access-control-station-caps';

export type { StationCapabilities, StationCapability, StationCapabilitySet };
export type StationCapsReply = AccessControlStationCaps;
export type CapsMode = AccessControlStationCaps['mode'];

const getStationCapabilities = () => get<StationCapsReply>('access-control/station-capabilities');

/** How long one answer serves every screen of the page (the backend's own cache is longer). */
export const CAPS_CLIENT_TTL_MS = 30_000;

/** What a screen is told when the route could not be asked: today's behaviour. */
export const NOT_REPORTED_REPLY: StationCapsReply = { mode: 'not_reported', reason: 'request_failed', fetched_at: null, stale: false, fallback: false, stations: [] };

let last: { at: number; reply: StationCapsReply } | null = null;
let pending: Promise<StationCapsReply> | null = null;

/** The capabilities, from this page's short cache or one request. Never rejects. `force` skips the cache (a station changed). */
export function loadStationCaps(force = false, now: () => number = Date.now, fetcher: () => Promise<StationCapsReply> = getStationCapabilities): Promise<StationCapsReply> {
  if (!force && last && now() - last.at < CAPS_CLIENT_TTL_MS) return Promise.resolve(last.reply);
  if (pending) return pending;
  pending = fetcher()
    .catch(() => NOT_REPORTED_REPLY)
    .then((reply) => {
      last = { at: now(), reply };
      pending = null;
      return reply;
    });
  return pending;
}

/** Forget the page's copy (tests; a screen that knows the stations changed). */
export function forgetStationCaps(): void {
  last = null;
  pending = null;
}

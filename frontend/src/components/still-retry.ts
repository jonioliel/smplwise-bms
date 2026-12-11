/**
 * CAMWALL-REDESIGN-2630 step 4 (the plan's performance item): a still the server could not fetch because the recorder's snapshot slots
 * were all taken is answered `503 snapshot_busy` with `Retry-After` (routers/cameras.py `busy_answer`, SEC-2590-FIXES finding 4; the
 * Home Assistant camera card's still answers the same way). On a wall page of up to 100 tiles the first paint asks for many stills at
 * once and a recorder serves four at a time, so tiles with no stored picture yet got that answer and stayed empty until the wall's
 * next refresh. The tile now asks again by itself: after the server's Retry-After, doubling each time, a few times at most - and only
 * while it is on screen in a visible tab. Any other failure (not found, forbidden, the recorder refused) is NOT retried.
 *
 * Pure rules; the tile (sw-camera-tile) owns the timer and the request.
 */

/** how many times one picture is asked again after a busy answer */
export const STILL_RETRY_MAX = 4;
/** the longest wait between two tries */
export const STILL_RETRY_CAP_MS = 30_000;

/** A stable 0 ..< 1 number from an id (FNV-1a): the tiles of one wall spread their retries instead of asking again together. */
export function idFraction(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i += 1) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return ((h >>> 0) % 1000) / 1000;
}

/** `Retry-After` as seconds (the header's delta-seconds form); null when absent or not a number. */
export function retryAfterSeconds(header: string | null | undefined): number | null {
  if (header == null || header.trim() === '') return null;
  const n = Number(header);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** The server said "busy, ask again": 503 (or 429) WITH Retry-After. A 503 without it is a real failure and is not retried. */
export function isBusyAnswer(status: number, retryAfter: string | null | undefined): boolean {
  return (status === 503 || status === 429) && retryAfterSeconds(retryAfter) !== null;
}

/** The wait before try number `attempt` (0 = the first try after the failure): the server's Retry-After (2 s when unknown, 1 - 30 s),
 * doubled each attempt, at most STILL_RETRY_CAP_MS, plus up to a quarter of it by the tile's id so a wall does not retry in one burst. */
export function stillRetryMs(attempt: number, retryAfterS: number | null, id: string): number {
  const base = Math.min(30, Math.max(1, retryAfterS ?? 2)) * 1000;
  const wait = Math.min(STILL_RETRY_CAP_MS, base * 2 ** Math.max(0, Math.min(8, attempt)));
  return Math.round(wait * (1 + idFraction(id) / 4));
}

/** Whether a failed picture is asked again now: only a tile on screen in a visible tab, a limited number of times, and never after
 * the server gave a real refusal for it (`dead`: cleared when a picture loads). */
export function stillRetryDue(s: { attempt: number; hidden: boolean; onScreen: boolean; dead: boolean }): boolean {
  return !s.dead && !s.hidden && s.onScreen && s.attempt < STILL_RETRY_MAX;
}

/** The ids whose stills the wall refreshes on a tick: the tiles on screen (every tile of the page where the browser cannot tell). */
export function stillTickIds(pageIds: readonly string[], inView: ReadonlySet<string>, canObserve: boolean): string[] {
  return canObserve ? pageIds.filter((id) => inView.has(id)) : [...pageIds];
}

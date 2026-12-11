/**
 * CAMWALL-REDESIGN-2630 (owner decisions 14 and 18, 10.12): where a camera screen was opened from. The wall (or a saved view, or the map's
 * selection) writes its address, its page and the order of its cameras when a tile opens a camera; the camera screen's back button returns
 * there (the same page and filter) and its previous / next keys step through that order. Kept in this tab only (sessionStorage) - another
 * tab or a camera opened by its address has no origin and falls back to the whole wall in its own order.
 */

const KEY = 'sw.wall.origin';
/** An origin older than this is forgotten (a camera screen left open overnight goes back to the plain wall). */
const ORIGIN_TTL_MS = 12 * 3_600_000;

export interface WallOrigin {
  /** the hash route to go back to, e.g. `#/live/wall?view=v1` */
  href: string;
  /** the wall's page when the camera was opened (0-based) */
  page: number;
  /** the cameras of the wall in its order (the filter and the search applied) */
  ids: string[];
  /** what the back button says: the wall's title, the saved view's name, or the map */
  label: string;
  at: number;
}

export function rememberOrigin(o: Omit<WallOrigin, 'at'>, now = Date.now()): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...o, ids: o.ids.slice(0, 2000), at: now }));
  } catch {
    /* private mode: the camera screen falls back to the wall */
  }
}

/** The wall a camera screen was opened from (this tab only); none when the camera was opened by its address or the origin is stale. */
export function readOrigin(now = Date.now()): WallOrigin | null {
  try {
    return parseOrigin(sessionStorage.getItem(KEY), now);
  } catch {
    return null;
  }
}

/** A stored origin, checked field by field; anything malformed or stale is none. */
export function parseOrigin(raw: string | null, now: number): WallOrigin | null {
  if (!raw) return null;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!v || typeof v !== 'object') return null;
  const o = v as Partial<WallOrigin>;
  if (typeof o.href !== 'string' || !o.href.startsWith('#/') || !Array.isArray(o.ids) || typeof o.at !== 'number') return null;
  if (now - o.at > ORIGIN_TTL_MS || o.at > now + 60_000) return null;
  return {
    href: o.href,
    page: Number.isInteger(o.page) && (o.page as number) >= 0 ? (o.page as number) : 0,
    ids: o.ids.filter((x): x is string => typeof x === 'string'),
    label: typeof o.label === 'string' ? o.label : '',
    at: o.at,
  };
}

/** The camera's place in the origin's order: its previous and next camera (wrapping), its 1-based index and the count. A camera not in the
 * order (opened from elsewhere) has none. */
export function neighbours(ids: readonly string[], id: string): { prev: string; next: string; index: number; total: number } | null {
  const i = ids.indexOf(id);
  if (i < 0 || ids.length < 2) return i < 0 ? null : { prev: '', next: '', index: 1, total: 1 };
  return { prev: ids[(i - 1 + ids.length) % ids.length], next: ids[(i + 1) % ids.length], index: i + 1, total: ids.length };
}

/** The page the wall at `href` should open on when it is the origin a camera screen returns to; 0 otherwise. */
export function returnPage(href: string, now = Date.now()): number {
  const o = readOrigin(now);
  return o && o.href === href ? o.page : 0;
}

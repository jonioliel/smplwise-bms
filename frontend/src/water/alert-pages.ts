/**
 * UTIL-FOLLOWUPS-2580 (review CU2-27 b): the water alert log in server pages. The server answers newest first in a keyset order
 * (opened_at, then id, both descending) with `next_cursor` for the next, older page. Pure helpers of the alerts page
 * (screens/water/page-alerts.ts): appending an older page, and folding a poll's re-read into what is already loaded.
 */
export interface LogRow {
  id: string;
  opened_at: string;
}

/** `e` comes after `k` in the server's order (it is older). ISO UTC instants of one format compare as text. */
export const olderThan = (e: LogRow, k: LogRow): boolean => e.opened_at < k.opened_at || (e.opened_at === k.opened_at && e.id < k.id);

/** "Older alerts": the next page appended (a row already loaded - it moved while paging - is not drawn twice). */
export function appendPage<T extends LogRow>(loaded: readonly T[], page: readonly T[]): T[] {
  const have = new Set(loaded.map((e) => e.id));
  return [...loaded, ...page.filter((e) => !have.has(e.id))];
}

/**
 * A poll re-read the head of the log (as many rows as were loaded, up to the server's maximum). When fewer rows came back than were
 * loaded and the server has more, the older rows already loaded stay after the fresh head and the cursor stays theirs; otherwise the
 * fresh read replaces everything, with its own cursor.
 */
export function foldRefresh<T extends LogRow>(loaded: readonly T[], keptCursor: string | null, fresh: readonly T[], freshCursor: string | null): { items: T[]; cursor: string | null } {
  const last = fresh[fresh.length - 1];
  if (freshCursor && last && loaded.length > fresh.length) {
    const ids = new Set(fresh.map((e) => e.id));
    return { items: [...fresh, ...loaded.filter((e) => !ids.has(e.id) && olderThan(e, last))], cursor: keptCursor };
  }
  return { items: [...fresh], cursor: freshCursor };
}

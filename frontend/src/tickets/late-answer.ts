// FIX-TICKETS2-2570 (TK2-02 / TK2-03 / TK2-04): small pure helpers so a screen never lets an answer that arrived late overwrite what the
// viewer looks at now (another ticket, another department, a newer list read). No DOM, no network: the screens pass their own reads.

/** True while the scope an answer was asked for (a ticket id, a department key) is still the scope on screen. */
export function stillOn<T>(asked: T, shown: T): boolean {
  return asked === shown;
}

/** A sequence counter: `begin()` for each read; only the answer of the newest read is `current`. */
export class Latest {
  private n = 0;
  begin(): number {
    this.n += 1;
    return this.n;
  }
  current(token: number): boolean {
    return token === this.n;
  }
}

interface CursorPage<T> {
  items: T[];
  next_cursor: string | null;
}

/**
 * Read `pages` pages in order (the first without a cursor, each next with the cursor of the one before) and stop early when the
 * list ends. A quiet refresh of a list the viewer paged through with "load more" reads as many pages as are on screen, so the
 * refresh keeps them instead of falling back to page 1. `alive()` is checked after every page: a stale read stops and returns null.
 */
export async function readPages<T>(
  fetchPage: (cursor: string | null) => Promise<CursorPage<T>>,
  pages: number,
  alive: () => boolean = () => true,
): Promise<{ items: T[]; next: string | null; pages: number } | null> {
  const items: T[] = [];
  let cursor: string | null = null;
  let got = 0;
  const want = Math.max(1, Math.floor(pages));
  while (got < want) {
    const page: CursorPage<T> = await fetchPage(cursor);
    if (!alive()) return null;
    items.push(...page.items);
    got += 1;
    cursor = page.next_cursor;
    if (!cursor) break;
  }
  return { items, next: cursor, pages: got };
}

/**
 * FIX-TK3-2571 (deep review 2.57.1, TK2-02 residual): how many list pages the viewer has (`loaded`) and wants (`wanted`). "Load more"
 * raises `wanted` BEFORE its read starts, so a quiet refresh that starts while that read is still on its way (and makes it stale) reads
 * the new page too instead of dropping it without a word. A finished read sets both; a failed "load more" gives its page up.
 */
export class PageCount {
  loaded = 0;
  wanted = 0;
  /** "Load more" pressed: one page more than is on screen. */
  more(): void {
    this.wanted = Math.max(this.wanted, this.loaded) + 1;
  }
  /** The number of pages a quiet refresh re-reads (at least 1). */
  refreshPages(): number {
    return Math.max(1, this.loaded, this.wanted);
  }
  /** A read finished with `pages` pages on screen. */
  settled(pages: number): void {
    this.loaded = pages;
    this.wanted = pages;
  }
  /** "Load more" failed (not made stale by a refresh): nothing more is wanted than is on screen. */
  moreFailed(): void {
    this.wanted = this.loaded;
  }
}

/**
 * FIX-TK3-2571 (deep review TK3-05): a write followed by a re-read. `sent` says whether the WRITE was stored - a failed re-read after a
 * stored write is not a failed write (the screen catches up on its next read; it must never ask the person to write it again).
 */
export async function postThenReread<T>(post: () => Promise<unknown>, reread: () => Promise<T>): Promise<{ sent: boolean; next: T | null }> {
  try {
    await post();
  } catch {
    return { sent: false, next: null };
  }
  try {
    return { sent: true, next: await reread() };
  } catch {
    return { sent: true, next: null };
  }
}

/**
 * FIX-TK4-2572 (deep review TK4-05): the same rule for a screen whose action runner shows the server's refusal itself - the WRITE's own
 * failure still throws (the runner says what the server said, and a press again is right), but a failed re-read after a STORED write
 * answers `fallback()` (the screen keeps what it shows and catches up on its next read). A vendor message is never reported "failed"
 * after it was stored, so the manager is never led to send it - and its WhatsApp notice - a second time.
 */
export async function writeThenRead<T>(post: () => Promise<unknown>, reread: () => Promise<T>, fallback: () => T): Promise<T> {
  await post();
  try {
    return await reread();
  } catch {
    return fallback();
  }
}

// LOAD-FAILED-2820: one read has three ends - it came, it came and holds nothing, it did not come. A screen that kept only a list turned a
// failed read into an empty one, and an empty list reads as "all is well". The three are kept apart here (no element in this file, so a
// store or a node test may use it); the picture is load-state.ts.

export type Load<T> = { at: 'loading' } | { at: 'ready'; value: T } | { at: 'failed'; error: unknown; value?: T };

export const LOADING: { at: 'loading' } = { at: 'loading' };

/** The last value that did come (`undefined`: none yet). */
export const valueOf = <T>(l?: Load<T>): T | undefined => (l && l.at !== 'loading' ? l.value : undefined);

/** Runs a read and says how it ended; it never throws. A failed read keeps the last value of `before`, so a list on the screen does not vanish.
 * The caller drops the answer of an older read (a sequence number), as with any read. */
export async function readLoad<T>(run: () => Promise<T>, before?: Load<T>): Promise<Load<T>> {
  try {
    return { at: 'ready', value: await run() };
  } catch (error) {
    const value = valueOf(before);
    return value === undefined ? { at: 'failed', error } : { at: 'failed', error, value };
  }
}

export const noItems = (v: unknown): boolean => Array.isArray(v) && v.length === 0;

/** What a screen shows of a read. 'empty' only after a read that came; 'stale': the read failed, and what came before stays under the row. */
export function shownOf<T>(l: Load<T>, isEmpty: (value: T) => boolean = noItems): 'loading' | 'empty' | 'ready' | 'failed' | 'stale' {
  const value = valueOf(l);
  if (l.at === 'loading') return 'loading';
  if (l.at === 'failed') return value === undefined || isEmpty(value) ? 'failed' : 'stale';
  return isEmpty(l.value) ? 'empty' : 'ready';
}

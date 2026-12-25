/** The most rows that a list of the server gives in one answer. */
export const MOST = 500;

/** WATER-BILLS-200-2820: every row of a list that the server gives page by page. */
export async function everyPage<T>(ask: (o: { limit: number; offset: number }) => Promise<{ items: T[]; total: number }>): Promise<T[]> {
  const out: T[] = [];
  for (;;) {
    const { items, total } = await ask({ limit: MOST, offset: out.length });
    out.push(...items);
    if (items.length < MOST || out.length >= total) return out;
  }
}

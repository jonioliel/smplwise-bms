/** The most rows that a list of the server gives in one answer. */
export const MOST = 500;

/** WATER-BILLS-200-2820: every row of a list. The server says where the next answer begins, so a row that comes or goes meanwhile moves no other. */
export async function everyPage<T>(ask: (o: { limit: number; after?: string }) => Promise<{ items: T[]; next?: string | null }>): Promise<T[]> {
  const out: T[] = [];
  let after: string | undefined;
  do {
    const { items, next } = await ask({ limit: MOST, after });
    out.push(...items);
    after = next ?? undefined;
  } while (after);
  return out;
}

// LOST-EDITS-REST-2830: `PATCH { changes, was }` of a mocked backend, as services/shared_edit.py answers it: a field that moved since the form was
// opened is refused (409 `changed_meanwhile`), and a list of ids keeps what both people added and took off.
type Doc = Record<string, unknown>;
const same = (a: unknown, b: unknown): boolean => (Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((x) => b.includes(x)) : JSON.stringify(a ?? null) === JSON.stringify(b ?? null));

export const MOVED = { code: 'changed_meanwhile', user_message: 'מישהו אחר שינה את זה בינתיים. הנתונים נטענו מחדש, בדקו ושמרו שוב.', retryable: false, correlation_id: 'mock' };

export function sharedSave(stored: Doc, body: { changes: Doc; was: Doc }, lists: readonly string[] = []): { save: Doc; refused: string[] } {
  const save: Doc = {};
  const refused: string[] = [];
  for (const [k, mine] of Object.entries(body.changes)) {
    const [was, now] = [body.was[k], stored[k]];
    if (same(now, was) || same(now, mine)) save[k] = mine;
    else if (lists.includes(k) && [was, now, mine].every(Array.isArray)) {
      const [w, n, m] = [was, now, mine] as string[][];
      save[k] = [...n.filter((x) => m.includes(x) || !w.includes(x)), ...m.filter((x) => !w.includes(x) && !n.includes(x))];
    } else refused.push(k);
  }
  return { save: refused.length ? {} : save, refused };
}

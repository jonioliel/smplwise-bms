// LOST-EDITS-REST-B-2830: `PATCH { changes, was }` of a mocked backend for a form that has lists of rows, as services/shared_rows.py answers it: every row is
// a field of its own, so rows that different people changed, added or took off are all kept. A field of a group is named with the group ("people.stale_minutes").
import type { Page } from '@playwright/test';
import { MOVED, sharedSave } from './shared-edit-mock';

export type Doc = Record<string, unknown>;

/** `doc` with the dotted fields in their groups. */
export function groupDoc<T extends object>(doc: T, fields: Doc): T {
  const out = structuredClone(doc) as Doc;
  for (const [k, v] of Object.entries(fields)) {
    const [group, name] = k.split('.', 2);
    if (name === undefined) out[k] = v;
    else (out[group!] as Doc)[name] = v;
  }
  return out as T;
}

export interface SharedForm {
  /** What is saved, under the names of the fields. */
  now: Doc;
  /** The lists of rows, with the key of a row. */
  rows?: Record<string, string>;
  /** The lists of ids. */
  lists?: readonly string[];
  view: (now: Doc) => unknown;
  /** The changes of every save that was not refused. */
  saves: Doc[];
}

const written = (row: unknown): Doc => Object.fromEntries(Object.entries(row as Doc).sort(([a], [b]) => (a < b ? -1 : 1)));

function save(f: SharedForm, body: { changes: Doc; was: Doc }): string[] {
  const rows = f.rows ?? {};
  const spread = (d: Doc): Doc => Object.fromEntries(Object.entries(d).flatMap(([k, v]) => (k in rows ? (v as Doc[]).map((r, i) => [`${k}:${String(r[rows[k]!] ?? `new${f.saves.length}${i}`)}`, written(r)]) : [[k, v]])));
  const [now, was, mine] = [spread(f.now), spread(body.was), spread(body.changes)];
  const which = [...new Set([...Object.keys(was), ...Object.keys(mine)])].filter((k) => JSON.stringify(was[k]) !== JSON.stringify(mine[k]));
  const only = (d: Doc): Doc => Object.fromEntries(which.map((k) => [k, d[k]]));
  const r = sharedSave(now, { changes: only(mine), was: only(was) }, f.lists);
  if (r.refused.length) return r.refused;
  const all = { ...now, ...r.save };
  f.now = Object.fromEntries(Object.keys(f.now).map((k) => {
    if (!(k in rows)) return [k, all[k]];
    const ids = [...new Set([...Object.keys(mine), ...Object.keys(all)])].filter((x) => x.startsWith(`${k}:`) && all[x] !== undefined);
    return [k, ids.map((x) => ({ [rows[k]!]: x.slice(k.length + 1), ...(all[x] as Doc) }))];
  }));
  f.saves.push(body.changes);
  return [];
}

/** Serves one form on one path. It is registered after the page's own mock, so it answers first. */
export async function serveShared(page: Page, path: string, form: Omit<SharedForm, 'saves'>): Promise<SharedForm> {
  const f: SharedForm = { ...form, saves: [] };
  await page.route((u) => u.pathname.endsWith(`/api/v1/${path}`), (route) => {
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    const req = route.request();
    if (req.method() === 'GET') return json(f.view(f.now));
    if (req.method() !== 'PATCH') return json({ code: 'method', user_message: 'x', retryable: false, correlation_id: 'mock' }, 405);
    const fields = save(f, req.postDataJSON() as { changes: Doc; was: Doc });
    return fields.length ? json({ ...MOVED, details: { fields } }, 409) : json(f.view(f.now));
  });
  return f;
}

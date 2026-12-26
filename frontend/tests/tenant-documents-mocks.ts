import type { Page, Route } from '@playwright/test';
import type { DocumentCompose, DocumentMissingPerson, DocumentPreview, DocumentRemindPreview, TenantDocument, TenantDocumentDetail, TenantDocumentVersion } from '../src/api/tenants-documents';
import { installGeneratorMock } from './generator-mocks';
import { named } from './helpers/unit-types';

// DOCUMENTS-OFFICE-2820: a management server of documents, by the contract of docs/changes/TENANT-DOCUMENTS-2820.md, that keeps its state
// for one test: revisions, one-time tokens, the uniform 404. Invented buildings and names; no phone number.
export const NOW = '2026-12-24T08:00:00Z';
export const SEND = ['tenants.view', 'tenants.manage', 'tenants.messages.send', 'tenants.receipts'];
const FIRST = ['נועה', 'אורי', 'מאיה', 'יואב', 'שירה', 'עידו', 'תמר', 'רועי', 'ליאור', 'הדס', 'גיל'];

type Audience = { rule: string; floors: string[]; units: string[]; roles?: string[] };
export type Row = { doc: TenantDocument; versions: TenantDocumentVersion[]; missing: DocumentMissingPerson[] };
export interface DocsMock {
  rows: Row[];
  calls: { method: string; path: string; body: Record<string, unknown> | null }[];
  /** the next answer of a route, instead of its own: `POST tenants/documents/files` -> [422, 'pdf_refused'] */
  refuse: Map<string, { status: number; code: string; details?: Record<string, unknown> } | 'offline' | 'hang'>;
}
export interface DocsMockOptions {
  rows?: Row[];
  perms?: string[];
  kind?: 'residential' | 'commercial' | 'mixed';
  mayPublish?: boolean;
  off?: boolean;
  author?: DocumentCompose['author'];
  /** the setting documents.delete_scope is `document` */
  wholeOnly?: boolean;
  buildings?: DocumentCompose['buildings'];
  lang?: 'en';
  askRead?: boolean;
}

export const people = (n: number, from = 0): DocumentMissingPerson[] => Array.from({ length: n }, (_, i) => ({
  card_id: `c${from + i}`, name: `${FIRST[(from + i) % FIRST.length]} לדוגמה`, unit: String(from + i + 1), unit_name: null, state: (['not_opened', 'opened', 'no_app'] as const)[(from + i) % 3] }));

export function row(id: string, over: Partial<TenantDocument> = {}, o: { missing?: DocumentMissingPerson[]; versions?: Partial<TenantDocumentVersion>[] } = {}): Row {
  const doc: TenantDocument = { id, building_id: 'b1', title: 'תקנון הבית המשותף', kind: 'rules', audience: { rule: 'all', floors: [], units: [], roles: [] }, floor_names: [], unit_labels: [], state: 'published', version: 1, pages: 12,
    counted_from: over.version ?? 1, audience_gone: 0, published_at: '2026-12-20T09:00:00Z', ask_read: true, author: 'management', receipts: 'names', people: 52, opened: 46, read: 41, counted: 'read', done: 41, reminders: 0, reminded_at: null, deleted_at: null, purge_at: null, may_change: true, revision: 1, ...over };
  const versions = (o.versions ?? Array.from({ length: doc.version }, (_, i) => ({ n: doc.version - i, what_changed: doc.version - i > 1 ? 'עודכנו שעות המנוחה' : '' })))
    .map((v, i) => ({ n: doc.version - i, published_at: `2026-12-${String(20 - i * 3).padStart(2, '0')}T09:00:00Z`, what_changed: '', ask_again: true, pages: doc.pages, file_name: 'rules.pdf', bytes: 1_250_000, state: 'ready' as const, deleted_at: null, purge_at: null, ...v }));
  return { doc, versions, missing: o.missing ?? (doc.done === null ? [] : people(Math.max(0, doc.people - doc.done))) };
}

export const DEFAULT_ROWS = (): Row[] => [
  row('d1', { version: 2, revision: 3 }),
  row('d2', { title: 'פרוטוקול אסיפת דיירים, דצמבר', kind: 'minutes', ask_read: false, counted: 'opened', done: 30, read: 0, opened: 30, pages: 3 }),
  row('d3', { title: 'איך משתמשים בדוד המשותף', kind: 'guide', floor_names: ['1', '2'], audience: { rule: 'all', floors: ['f1', 'f2'], units: [], roles: [] }, people: 14, opened: 14, read: 14, done: 14, pages: 2 }),
  row('d4', { title: 'הנחיות לשימוש בחדר הכושר', kind: 'guide', state: 'hidden', done: 5, read: 5, opened: 9, people: 52, pages: 4 }),
  row('d5', { title: 'פרוטוקול ועד, נובמבר', kind: 'minutes', receipts: 'small', people: 2, done: null, read: null, opened: null, pages: 1, audience: { rule: 'committee', floors: [], units: [], roles: [] } }),
];

const unit = (id: string, label: string) => ({ id, label, kind: 'apartment', cards: 1 });
export const composeOf = (o: DocsMockOptions): DocumentCompose => ({
  buildings: o.buildings ?? [{ id: 'b1', name: 'בניין הדקל', site_name: 'אתר לדוגמה' }, { id: 'b2', name: 'בניין התמר', site_name: 'אתר לדוגמה' }], building_id: 'b1',
  rules: ['all', 'owners', 'tenants', 'committee', 'business'], kinds: ['rules', 'minutes', 'guide'],
  floors: Array.from({ length: 9 }, (_, f) => ({ id: `f${8 - f}`, name: String(8 - f), level: 8 - f, units: Array.from({ length: 4 }, (_u, i) => unit(`u${8 - f}${i}`, String((8 - f) * 4 + i + 1))) })),
  limits: { title: 80, what_changed: 160, max_bytes: 10 * 1048576, max_pages: 40, types: ['application/pdf', 'image/jpeg', 'image/png'] },
  defaults: { ask_read: o.askRead ?? true, notify: true }, author: o.author ?? 'management', may_publish: o.mayPublish ?? true, may_delete_version: !o.wholeOnly && o.author !== 'committee' });

const pagePicture = (n: number, v: number) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 595 842" width="595" height="842"><rect width="595" height="842" fill="#fff"/><text x="540" y="90" font-size="26" text-anchor="end" font-family="sans-serif">תקנון, עמוד ${n}, גרסה ${v}</text>${Array.from({ length: 18 }, (_, i) => `<rect x="${60 + (i % 4) * 20}" y="${140 + i * 34}" width="${480 - (i % 4) * 20}" height="9" fill="#c9ced6"/>`).join('')}</svg>`;

export async function installDocuments(page: Page, o: DocsMockOptions = {}): Promise<DocsMock> {
  const m: DocsMock = { rows: o.rows ?? DEFAULT_ROWS(), calls: [], refuse: new Map() };
  const compose = composeOf(o);
  let made = 0;
  let token = 0;
  let live = '';
  await page.clock.setFixedTime(new Date(NOW));
  if (o.lang) await page.addInitScript(() => localStorage.setItem('sw.ui.lang', 'en'));
  await installGeneratorMock(page, { perms: o.perms ?? SEND, count: 0, modules: { tickets: false, notices: true, tenants: true, tenants_kind: o.kind ?? 'residential' } as unknown as { tickets: boolean } });
  if (o.lang) await page.route('**/api/v1/me/prefs', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ prefs: { 'nav.order': [], 'ui.lang': 'en' }, stored: ['ui.lang'], updated_at: null }) }));
  const send = (r: Route, body: unknown, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(named(body)) });
  const no = (r: Route, status: number, code: string, details: Record<string, unknown> = {}) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ code, user_message: `server ${code}`, retryable: false, correlation_id: 'mock', details }) });
  const detail = ({ doc, versions, missing }: Row): TenantDocumentDetail => ({ document: doc, versions, reminders_left: 3 - doc.reminders,
    may_remind: doc.state === 'published' && missing.length > 0 && doc.done !== null && doc.reminders < 3 && doc.may_change });
  // the server counts by the rule; floors and units narrow it, but the numbers of this building stay invented
  const count = (a?: Audience): number => ({ owners: 18, tenants: 34, committee: 5, business: 6 } as Record<string, number>)[a?.rule ?? 'all'] ?? 52;
  const names = (a: Audience): string[] => a.floors.flatMap((f) => compose.floors.filter((x) => x.id === f).map((x) => x.name));
  const places = new Set(compose.floors.flatMap((f) => [f.id, ...f.units.map((x) => x.id)]));
  /** a place the building does not have, unless the document already carries it */
  const unknown = (a: Audience | undefined, had: string[] = []): boolean => !!a && [...a.floors, ...a.units].some((x) => !places.has(x) && !had.includes(x));
  /** a token that already made something answers with it again, and makes nothing */
  const used = new Map<string, string>();
  const preview = (notify: boolean, a?: Audience): DocumentPreview => {
    live = `t${++token}`;
    return { building_id: 'b1', people: count(a), units: 36, in_app: Math.min(44, count(a)), token: live, message: notify ? { title: 'מסמך חדש', body: 'x', in_app: 44, by_whatsapp: 6, not_reached: [{ reason: 'no_phone', n: 2 }], whatsapp: { count: 6, mapped: true, minutes: 3, share_pct: 50, urgent: false, late: false } } : null };
  };
  await page.route('**/api/v1/tenants/documents**', async (r) => {
    const req = r.request();
    const u = new URL(req.url());
    const p = u.pathname.replace(/^.*\/api\/v1\//, '');
    const method = req.method();
    const body = (method === 'GET' || method === 'DELETE' || p.endsWith('/files') ? null : (() => { try { return req.postDataJSON(); } catch { return null; } })()) as Record<string, unknown> | null;
    m.calls.push({ method, path: p + u.search, body });
    const key = `${method} ${p}`;
    const refused = m.refuse.get(key);
    if (refused === 'offline') return r.abort('failed');
    if (refused === 'hang') return; // no answer
    if (refused) {
      m.refuse.delete(key);
      return no(r, refused.status, refused.code, refused.details);
    }
    if (o.off) return no(r, 404, 'not_found');
    if (p === 'tenants/documents/compose') return send(r, { ...compose, building_id: compose.buildings.length ? u.searchParams.get('building_id') ?? 'b1' : null });
    if (p === 'tenants/documents/files') return send(r, { file: { id: `file${++made}`, name: 'garden_rules-v3.pdf', kind: 'pdf', bytes: 2_400_000, pages: 14, expires_at: '2026-12-25T08:00:00Z' } }, 201);
    if (p === 'tenants/documents/preview') {
      const own = m.rows.find((y) => y.doc.id === body?.['document_id']);
      const asked = (body?.['audience'] ?? own?.doc.audience) as Audience | undefined;
      if (!own && unknown(asked, m.rows.flatMap((y) => [...y.doc.audience.floors, ...y.doc.audience.units]))) return no(r, 422, 'tenants_audience_gone');
      return send(r, preview(!!body?.['notify'] && own?.doc.state !== 'hidden', asked));
    }
    if (p === 'tenants/documents' && method === 'GET') {
      const [kind, state, offset, limit] = [u.searchParams.get('kind'), u.searchParams.get('state'), Number(u.searchParams.get('offset')), Number(u.searchParams.get('limit'))];
      const all = m.rows.map((x) => x.doc).filter((d) => d.building_id === u.searchParams.get('building_id') && (state === 'deleted') === (d.state === 'deleted') && (!kind || d.kind === kind));
      return send(r, { documents: all.slice(offset, offset + limit), total: all.length, offset, limit, kinds: { rules: 0, minutes: 0, guide: 0 } });
    }
    if (p === 'tenants/documents' && method === 'POST') {
      const first = m.rows.find((y) => y.doc.id === used.get(String(body?.['token'])));
      if (first) return send(r, detail(first), 201);
      const a = body?.['audience'] as Audience;
      if (unknown(a)) return no(r, 422, 'tenants_audience_gone');
      if (body?.['token'] !== live) return no(r, 409, 'tenants_preview_changed', { preview: preview(true, a) });
      const made_ = row(`n${made}`, { audience: { roles: [], ...a }, floor_names: names(a), people: count(a), title: String(body['title']), kind: body['kind'] as TenantDocument['kind'], ask_read: !!body['ask_read'], counted: body['ask_read'] ? 'read' : 'opened', done: 0, read: 0, opened: 0, published_at: NOW, pages: 14 });
      m.rows.unshift(made_);
      used.set(String(body['token']), made_.doc.id);
      return send(r, detail(made_), 201);
    }
    const [, , id, what, n, , pg] = p.split('/');
    const x = m.rows.find((y) => y.doc.id === id);
    if (!x) return no(r, 404, 'not_found');
    if (what === 'missing') {
      const [offset, limit] = [Number(u.searchParams.get('offset')), Number(u.searchParams.get('limit'))];
      return send(r, { people: x.missing.slice(offset, offset + limit), total: x.missing.length, offset, limit, receipts: x.doc.receipts });
    }
    if (what === 'versions' && !n && used.get(String(body?.['token'])) === id) return send(r, detail(x));
    const rev = Number(body?.['revision'] ?? u.searchParams.get('revision'));
    if (what === 'versions' && n && method !== 'GET') {
      if (rev !== x.doc.revision) return no(r, 409, 'tenants_document_moved');
      if (Number(n) === x.doc.version) return no(r, 409, 'tenants_document_current_version');
      if (method === 'DELETE' && u.searchParams.get('confirm') !== n) return no(r, 422, 'validation');
      const gone = method === 'DELETE' ? { deleted_at: NOW, purge_at: '2027-01-23T08:00:00Z' } : { deleted_at: null, purge_at: null };
      x.versions = x.versions.map((v) => (v.n === Number(n) ? { ...v, ...gone } : v));
      x.doc = { ...x.doc, revision: x.doc.revision + 1 };
      return send(r, detail(x));
    }
    if (what === 'versions' && n) return pg ? r.fulfill({ status: 200, contentType: 'image/svg+xml', body: pagePicture(Number(pg), Number(n)) })
      : r.fulfill({ status: 200, contentType: 'application/pdf', headers: { 'Content-Disposition': 'attachment; filename="rules.pdf"' }, body: '%PDF-1.4' });
    if (!what && method === 'GET') return send(r, detail(x));
    if (what === 'remind' && n === 'preview') {
      live = `t${++token}`;
      return send(r, { missing: x.missing.length, in_app: 7, by_whatsapp: 2, not_reached: [{ reason: 'no_phone', n: 2 }], whatsapp: { count: 2, mapped: true, minutes: 1, share_pct: 50, urgent: false, late: false }, reminders_left: 3 - x.doc.reminders, token: live } satisfies DocumentRemindPreview);
    }
    if (rev !== x.doc.revision) return no(r, 409, 'tenants_document_moved');
    const set = (part: Partial<TenantDocument>) => { x.doc = { ...x.doc, ...part, revision: x.doc.revision + 1 }; };
    if (what === 'hide') set({ state: 'hidden' });
    else if (what === 'show') set({ state: 'published' });
    else if (what === 'restore') set({ state: 'hidden', deleted_at: null, purge_at: null });
    else if (method === 'DELETE') set({ state: 'deleted', deleted_at: NOW, purge_at: '2027-01-23T08:00:00Z' });
    else if (method === 'PATCH') {
      const a = body?.['audience'] as Audience | undefined;
      const had = [...x.doc.audience.floors, ...x.doc.audience.units];
      if (unknown(a, had)) return no(r, 422, 'tenants_audience_gone');
      if (a && had.some((y) => !places.has(y)) && !a.floors.length && !a.units.length && body?.['whole_building'] !== true) return no(r, 409, 'tenants_audience_widens');
      const ask = (body?.['ask_read'] as boolean | undefined) ?? x.doc.ask_read;
      set({ title: String(body?.['title'] ?? x.doc.title), kind: (body?.['kind'] as TenantDocument['kind']) ?? x.doc.kind, ask_read: ask, counted: ask ? 'read' : 'opened' });
      if (a) {
        x.doc = { ...x.doc, audience: { roles: [], ...a }, floor_names: names(a), people: count(a), audience_gone: [...a.floors, ...a.units].filter((y) => !places.has(y)).length };
        // whoever may see numbers only does not see them after the audience changed: the difference would tell who read
        if (x.doc.receipts === 'counts') x.doc = { ...x.doc, receipts: 'small', done: null, read: null, opened: null };
        else if (x.doc.done !== null) x.doc = { ...x.doc, done: Math.min(x.doc.done, x.doc.people) };
      }
    }
    else if (what === 'remind') {
      if (body?.['token'] !== live) return no(r, 409, 'tenants_preview_changed');
      set({ reminders: x.doc.reminders + 1, reminded_at: NOW });
    } else if (what === 'versions') {
      if (body?.['token'] !== live) return no(r, 409, 'tenants_preview_changed', { preview: preview(true, x.doc.audience) });
      used.set(String(body['token']), id);
      const v = x.doc.version + 1;
      x.versions = [{ n: v, published_at: NOW, what_changed: String(body['what_changed']), ask_again: !!body['ask_again'], pages: 14, file_name: 'garden_rules-v3.pdf', bytes: 2_400_000, state: 'ready', deleted_at: null, purge_at: null }, ...x.versions];
      // the openings are of the version of today; the confirmations go on from the last version that asked to read again
      const anew = !!body['ask_again'] || x.doc.counted === 'opened';
      if (anew) x.missing = people(x.doc.people);
      set({ version: v, pages: 14, opened: 0, ...(anew ? { done: 0, counted_from: v, reminders: 0, reminded_at: null } : {}), ...(body['ask_again'] ? { read: 0 } : {}) });
    }
    return send(r, detail(x));
  });
  return m;
}

import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ResidentDocumentRow, ResidentDocuments as WireList } from '../src/api/generated/wire-tenants-resident';
import type { ResidentDocument, ResidentDocuments } from '../src/resident/documents';
import type { Section, SectionCtx } from '../src/resident/registry';
import { installMiniDom, type MiniElement } from './helpers/mini-dom';
import { leavesNoGlobals } from './helpers/page-globals';

// DOCUMENTS-APP-2820: the building's documents in the residents' page (docs/changes/DOCUMENTS-APP-2820.md). Node only: home is drawn into a
// small document (tests/helpers/mini-dom.ts) and the gate answers from memory, by the contract of TENANT-DOCUMENTS-2820. Invented data.
//   npx playwright test -c playwright.unit.config.ts tests/unit-resident-documents-2820.spec.ts
// the page keeps its own types (it imports nothing outside src/resident): they are the gate's, both ways, or this file does not compile
export const sameAsTheGate: [(d: ResidentDocumentRow) => ResidentDocument, (d: ResidentDocument) => ResidentDocumentRow, (l: WireList) => ResidentDocuments] = [(d) => d, (d) => d, (l) => l];

const RES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/resident');
const code = (name: string): string => readFileSync(path.join(RES, name), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');

type Answer = { ok: true; value: unknown } | { ok: false; failure: { status: number; code: string; retryAfter: number; attemptsLeft: null; limit: null; offline: boolean } };
const ok = (value: unknown): Answer => ({ ok: true, value });
const no = (status: number, why = 'not_found'): Answer => ({ ok: false, failure: { status, code: why, retryAfter: 0, attemptsLeft: null, limit: null, offline: status === 0 } });
const picture = () => ok(new Blob(['x'], { type: 'image/jpeg' }));
const doc = (id: string, over: Partial<ResidentDocument> = {}): ResidentDocument => ({ unseen: over.state === 'new', id, title: 'תקנון הבית', kind: 'rules', building: 'מגדל האלה', version: 1, published_at: '2026-12-20T09:00:00Z', pages: 3, what_changed: '', ask_read: false, state: 'opened', read_at: null, waiting: false, reminded_at: null, ...over });
const ASKED = doc('d1', { version: 3, ask_read: true, state: 'new', waiting: true, what_changed: 'שעות המנוחה' });
const listOf = (...documents: ResidentDocument[]) => ok({ enabled: true, waiting: documents.filter((d) => d.waiting).length, documents });
const gateOf = (d: ResidentDocument = ASKED): Record<string, Answer> => ({ documents: listOf(d, doc('d2', { title: 'פרוטוקול', kind: 'minutes' })), [`documents/${d.id}`]: ok({ document: { ...d, state: 'opened', unseen: false } }),
  ...Object.fromEntries([1, 2, 3].map((n) => [`documents/${d.id}/versions/${d.version}/pages/${n}`, picture()])),
  [`POST documents/${d.id}/read`]: ok({ ok: true, id: d.id, version: d.version, read_at: '2026-12-24T12:05:00Z' }) });

let generation = 9000;

async function world(gate: Record<string, Answer>, over: { online?: boolean; features?: string[]; slow?: boolean } = {}) {
  const dom = installMiniDom();
  await import('../src/resident/sections');
  const reg = await import('../src/resident/registry');
  const home = reg.sections().find((s) => s.id === 'home') as Section;
  const asked: string[] = [];
  const sent: Record<string, unknown>[] = [];
  const open = new Set<string>();
  let made = 0;
  const before = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };
  URL.createObjectURL = (() => { const u = `blob:test/${++made}`; open.add(u); return u; }) as typeof URL.createObjectURL;
  URL.revokeObjectURL = ((u: string) => { open.delete(u); }) as typeof URL.revokeObjectURL;
  const held: (() => void)[] = [];
  let hold = over.slow ?? false;
  const answer = (name: string): Promise<Answer> => {
    asked.push(name);
    const a = gate[name] ?? no(404);
    return hold ? new Promise((r) => held.push(() => r(a))) : Promise.resolve(a);
  };
  const ctx = {
    lang: 'he', online: over.online ?? true, generation: ++generation, appVersion: null, update: null,
    me: { device: { id: 'd1', kind: 'browser', label: 'Chrome', paired_at: '2026-06-12T10:00:00Z' }, cards: [], consent: { asked: false, answer: 'yes' }, new_devices: 0, features: over.features ?? ['documents'] },
    api: { get: answer, image: answer, send: (m: string, p: string, body: Record<string, unknown>) => { sent.push(body); return answer(`${m} ${p}`); } },
    saved: { read: () => null, write: () => { throw new Error('nothing of a document is saved'); } },
    t: (w: { he: string }) => w.he, go: () => draw(), rerender: () => draw(),
  } as unknown as SectionCtx & { online: boolean; generation: number };
  const draw = (): void => { dom.doc.body.replaceChildren(home.render(ctx) as unknown as MiniElement); };
  const settle = async (): Promise<void> => { for (let i = 0; i < 12; i++) await new Promise((r) => setTimeout(r, 0)); };
  const all = (sel: string): MiniElement[] => dom.doc.body.querySelectorAll(sel);
  draw();
  await settle();
  return {
    ctx, asked, sent, open, gate, home, all, draw, settle,
    words: () => dom.doc.body.textContent,
    press: async (sel: string) => { const el = all(sel)[0]; expect(el, sel).toBeTruthy(); el.click(); await settle(); },
    holdAnswers: () => { hold = true; },
    letGo: async () => { hold = false; for (const f of held.splice(0)) f(); await settle(); },
    end: () => { home.leave!(true); URL.createObjectURL = before.create; URL.revokeObjectURL = before.revoke; dom.restore(); },
  };
}

test.describe('DOCUMENTS-APP-2820 the building\'s documents on the residents\' page', () => {
  test('home: a card for the one that waits, a row to all; an installation without documents asks nothing', async () => {
    let w = await world(gateOf());
    expect(w.all('[data-card="to-read"]')).toHaveLength(1);
    expect(w.words()).toContain('תקנון הבית');
    expect(w.words()).toContain('2 מסמכים');
    expect(w.asked).toEqual(['documents']);
    w.draw();
    await w.settle();
    expect(w.asked).toEqual(['documents']); // a drawing does not ask again
    w.end();
    w = await world(gateOf(), { features: [] });
    expect(w.asked).toEqual([]);
    expect(w.all('.doc-row')).toHaveLength(0);
    w.end();
    w = await world({ documents: no(0, 'offline') });
    w.gate['documents'] = gateOf()['documents'];
    w.draw(); // the first asking failed: the next drawing asks again
    await w.settle();
    expect(w.all('.doc-row')).toHaveLength(1);
    w.end();
    w = await world({ documents: listOf() });
    expect(w.all('.doc-row, [data-card="to-read"]')).toHaveLength(0);
    w.end();
  });

  test('a slow connection does not hold home: it is drawn at once, one request goes out, and the documents join when they come', async () => {
    const w = await world(gateOf(), { slow: true });
    expect(w.all('.doc-row, [data-card="to-read"]')).toHaveLength(0);
    expect(w.all('[data-screen="home"]'), 'home itself is there').toHaveLength(1);
    w.draw();
    w.draw();
    await w.settle();
    expect(w.asked).toEqual(['documents']);
    await w.letGo();
    expect(w.all('[data-card="to-read"]')).toHaveLength(1);
    expect(w.asked).toEqual(['documents']);
    w.end();
  });

  test('opening is not reading, and "I read it" is said only after the gate has answered', async () => {
    const w = await world(gateOf());
    await w.press('[data-action="doc-open"]');
    expect(w.asked.slice(1)).toEqual(['documents/d1', 'documents/d1/versions/3/pages/1']); // one page at a time
    expect(w.sent).toEqual([]);
    w.holdAnswers();
    await w.press('[data-action="doc-read"]');
    expect(w.all('[data-read]')).toHaveLength(0);
    await w.press('[data-action="doc-read"]'); // pressed twice: one request
    expect(w.sent).toHaveLength(1);
    await w.letGo();
    expect(w.all('[data-read]')).toHaveLength(1);
    expect(w.sent[0]['version']).toBe(3);
    w.end();
  });

  test('a lost answer: a refusal in words, and the next press carries the same request id', async () => {
    const w = await world(gateOf());
    await w.press('[data-action="doc-open"]');
    const good = w.gate['POST documents/d1/read'];
    w.gate['POST documents/d1/read'] = no(0, 'offline');
    await w.press('[data-action="doc-read"]');
    expect(w.all('[data-read]')).toHaveLength(0);
    expect(w.all('.confirm-bar .refusal')).toHaveLength(1);
    w.gate['POST documents/d1/read'] = good;
    await w.press('[data-action="doc-read"]');
    expect(w.all('[data-read]')).toHaveLength(1);
    expect(w.sent[0]['client_request_id']).toBe(w.sent[1]['client_request_id']);
    w.end();
  });

  test('a new version meanwhile is shown and said, not marked read; a deleted document says it is gone', async () => {
    const w = await world(gateOf());
    await w.press('[data-action="doc-open"]');
    w.gate['POST documents/d1/read'] = no(409, 'document_changed');
    w.gate['documents/d1'] = ok({ document: { ...ASKED, version: 4, what_changed: 'הבריכה' } });
    w.gate['documents/d1/versions/4/pages/1'] = picture();
    await w.press('[data-action="doc-read"]');
    expect(w.all('[data-note="changed"]')).toHaveLength(1);
    expect(w.words()).toContain('הבריכה');
    expect(w.all('[data-read]')).toHaveLength(0);
    // replaced once more while its next page is turned: the newest one, never "removed"
    w.gate['documents/d1'] = ok({ document: { ...ASKED, version: 5, what_changed: 'החניון' } });
    w.gate['documents/d1/versions/5/pages/1'] = picture();
    await w.press('[data-action="doc-next"]');
    expect(w.all('[data-gone]')).toHaveLength(0);
    expect(w.words()).toContain('החניון');
    // its next page is gone, and so is the document
    w.gate['documents/d1'] = no(404);
    await w.press('[data-action="doc-next"]');
    expect(w.all('[data-gone]')).toHaveLength(1);
    expect(w.words()).toContain('ייתכן שהוסר, או שהוא כבר לא מיועד לכם.'); // the page does not know which
    expect(w.open.size).toBe(0);
    await w.press('[data-action="doc-back"]');
    expect(w.all('[data-doc]')).toHaveLength(1);
    w.end();
  });

  test('the list that comes after the document was opened: what is confirmed is the version on the screen, and two versions never mix', async () => {
    const { take } = await import('../src/resident/documents');
    const NEXT = { ...ASKED, version: 4, what_changed: 'הבריכה' };
    for (const press of ['doc-read', 'doc-next']) {
      const w = await world(gateOf());
      await w.press('[data-action="doc-open"]');
      take(`${w.ctx.generation}:d1`, [NEXT]);
      w.draw();
      w.gate['POST documents/d1/read'] = no(409, 'document_changed');
      w.gate['documents/d1'] = ok({ document: NEXT });
      for (const n of [1, 2]) w.gate[`documents/d1/versions/4/pages/${n}`] = picture();
      await w.press(`[data-action="${press}"]`);
      expect(w.sent.map((x) => x['version']), press).toEqual(press === 'doc-read' ? [3] : []);
      expect(w.all('[data-note="changed"]'), press).toHaveLength(1);
      expect(w.all('[data-read]'), press).toHaveLength(0);
      expect(w.asked.at(-1), press).toBe('documents/d1/versions/4/pages/1'); // the new one from its first page
      w.gate['POST documents/d1/read'] = ok({ ok: true, id: 'd1', version: 4, read_at: '2026-12-24T12:05:00Z' });
      await w.press('[data-action="doc-read"]');
      expect(w.sent.at(-1)!['version'], press).toBe(4);
      expect(w.all('[data-read]'), press).toHaveLength(1);
      w.end();
    }
  });

  test('a new version that asks for nothing is marked new, also for whoever confirmed an earlier one, until it is opened', async () => {
    const read = doc('d1', { version: 2, ask_read: true, state: 'read', read_at: '2026-12-21T09:00:00Z', unseen: true });
    const w = await world({ ...gateOf(read), 'documents/d1': ok({ document: { ...read, unseen: false } }) });
    expect(w.all('[data-card="to-read"]')).toHaveLength(0); // nobody asks for anything
    await w.press('[data-action="docs-all"]');
    expect(w.all('[data-doc="d1"]')[0]!.textContent).toContain('חדש');
    await w.press('[data-doc="d1"]');
    expect(w.all('[data-read]')).toHaveLength(1);
    expect(w.all('[data-action="doc-read"]')).toHaveLength(0);
    await w.press('[data-action="doc-back"]');
    expect(w.all('[data-doc="d1"]')[0]!.textContent).not.toContain('חדש');
    w.end();
  });

  test('a heavy page on a slow phone is waited for as long as an upload may take; any other answer is not', async () => {
    const { GateClient } = await import('../src/resident/api');
    const waits: number[] = [];
    const real = globalThis.setTimeout;
    globalThis.setTimeout = ((run: () => void, ms?: number) => { waits.push(ms ?? 0); return real(run, ms); }) as typeof setTimeout;
    try {
      const paths: string[] = [];
      const fetch = (async (url: string) => {
        paths.push(url);
        return url.includes('/pages/') ? new Response('x', { status: 200, headers: { 'content-type': 'image/jpeg' } })
          : new Response(JSON.stringify(url.endsWith('/session') ? { session: 's'.repeat(43), expires_in: 600, device_id: 'd1' } : {}), { status: 200 });
      }) as unknown as typeof globalThis.fetch;
      const api = new GateClient({ prefix: 'r', fetch, link: () => null });
      await api.get('documents/d1');
      expect(Math.max(...waits)).toBe(13_000);
      waits.length = 0;
      expect((await api.image('documents/d1/versions/1/pages/1')).ok).toBe(true);
      expect(waits.at(-1)).toBe(30_000);
      expect(paths.at(-1)).toContain('/pages/1');
    } finally {
      globalThis.setTimeout = real;
    }
  });

  test('the office stopped asking for a confirmation meanwhile: the screen says so, and nothing is said to be read', async () => {
    const w = await world(gateOf());
    await w.press('[data-action="doc-open"]');
    w.gate['POST documents/d1/read'] = no(409, 'not_asked');
    w.gate['documents/d1'] = ok({ document: { ...ASKED, ask_read: false, waiting: false, state: 'opened', unseen: false } });
    await w.press('[data-action="doc-read"]');
    expect(w.all('[data-note="not-asked"]')).toHaveLength(1);
    expect(w.words()).toContain('כבר לא מבקשים אישור');
    expect(w.all('[data-action="doc-read"], [data-read]')).toHaveLength(0);
    w.end();
  });

  test('a list that did not come is asked for again in a minute, while home is on the screen', async () => {
    const real = globalThis.setTimeout;
    const minute: (() => void)[] = [];
    globalThis.setTimeout = ((run: () => void, ms?: number, ...rest: unknown[]) => (ms === 60_000 ? (minute.push(run), 0) : real(run, ms, ...rest))) as unknown as typeof setTimeout;
    try {
      const w = await world({ documents: no(503, 'unavailable') });
      expect(w.asked).toEqual(['documents']);
      expect(minute).toHaveLength(1);
      w.gate['documents'] = gateOf()['documents'];
      minute[0]();
      await w.settle();
      expect(w.asked).toEqual(['documents', 'documents']);
      expect(w.all('[data-card="to-read"]')).toHaveLength(1);
      w.end();
    } finally {
      globalThis.setTimeout = real;
    }
  });

  test('one picture is held at a time, and none once the screen is left or the person is gone', async () => {
    const w = await world(gateOf());
    await w.press('[data-action="doc-open"]');
    await w.press('[data-action="doc-next"]');
    await w.press('[data-action="doc-next"]');
    expect(w.open.size).toBe(1);
    w.home.leave!(false);
    expect(w.open.size).toBe(0);
    w.draw();
    await w.press('[data-action="doc-open"]');
    w.holdAnswers();
    await w.press('[data-action="doc-next"]');
    w.home.leave!(true);
    w.ctx.generation += 1; // another person on the page
    w.gate['documents'] = listOf();
    w.draw();
    await w.letGo();
    expect(w.words()).not.toContain('תקנון');
    expect(w.open.size).toBe(0);
    w.end();
  });

  test('pages that are not ready, and no connection', async () => {
    const w = await world({ ...gateOf(), 'documents/d1/versions/3/pages/1': no(409, 'document_preparing') });
    await w.press('[data-action="doc-open"]');
    expect(w.all('[data-page-trouble="preparing"]')).toHaveLength(1);
    w.gate['documents/d1/versions/3/pages/1'] = picture();
    await w.press('[data-action="retry"]');
    expect(w.all('.paper img')).toHaveLength(1);
    w.gate['documents/d1/versions/3/pages/2'] = no(409, 'document_unreadable'); // it cannot be shown at all: nothing to try, nothing to confirm
    await w.press('[data-action="doc-next"]');
    expect(w.all('[data-page-trouble="unreadable"]')).toHaveLength(1);
    expect(w.all('[data-action="retry"]')).toHaveLength(0);
    expect(w.all('[data-action="doc-read"]')[0].getAttribute('disabled')).not.toBeNull();
    await w.press('[data-action="doc-prev"]');
    w.ctx.online = false;
    w.draw();
    expect(w.all('.paper img')).toHaveLength(1);
    expect(w.all('[data-action="doc-read"]')[0].getAttribute('disabled')).not.toBeNull();
    w.end();
  });

  test('the drawing is a part of its own; a picture comes only from bytes the page read, never from an address; nothing is saved', () => {
    expect(code('section-documents.ts')).toMatch(/await import\('\.\/documents'\)/);
    const c = code('documents.ts');
    expect([...c.matchAll(/\bimg\.src\s*=\s*([^;\n]+)/g)].map((m) => m[1].trim())).toEqual(['s.src']);
    expect([...c.matchAll(/\bs\.src\s*=\s*([^;\n]+)/g)].map((m) => m[1].trim())).toEqual(['URL.createObjectURL(r.value)']);
    for (const f of ['documents.ts', 'section-documents.ts']) expect(code(f), f).not.toMatch(/\.saved\b|localStorage|sessionStorage|indexedDB|caches\.|\?building|registerSection/);
  });
});

leavesNoGlobals();

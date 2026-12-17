import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  OUTBOX_MAX, SUBJECT_MAX, TEXT_MAX, W, addresseesOf, afterTry, authorLine, createBody, draftProblems, enqueue, freshDraft, outboxOf, requestId, say, sendBody, stateLine,
  type InquiryList, type OutboxItem,
} from '../src/resident/inquiries-logic';
import { GateClient } from '../src/resident/api';
import { TENANTS_SCREENS } from '../src/tenants/shell';

// TENANTS-INBOX-2690: residents' inquiries - the pure logic of the residents' tab (src/resident/inquiries-logic.ts: words, the checks of
// a new inquiry, the outbox that sends an item written offline once) and the operator side's registrations (the inquiries tab, its
// words in both languages). Node only:
//   npx playwright test -c playwright.unit.config.ts tests/unit-tenants-inbox-2690.spec.ts

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(HERE, '..', 'src');

const ONE: InquiryList = { inquiries: [], options: [{ card_id: 'c1', building: 'A', unit: '5', to: ['committee', 'management'] }], photo: true, unread: 0 };
const TWO: InquiryList = { ...ONE, options: [...ONE.options, { card_id: 'c2', building: 'B', unit: '1', to: ['management'] }] };
const item = (id: string, extra: Partial<OutboxItem> = {}): OutboxItem => ({ id, kind: 'create', path: 'inquiries', body: { to: 'committee', subject: 's' }, at: '2026-12-15T10:00:00Z', ...extra });

test('every word of the residents\' tab exists in Hebrew and in English with the same placeholders', () => {
  for (const [key, w] of Object.entries(W)) {
    expect(w.he.trim(), key).not.toBe('');
    expect(w.en.trim(), key).not.toBe('');
    const places = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    expect(places(w.he), key).toEqual(places(w.en));
  }
  expect(say('en', 'st.in_handling', { n: 42 })).toBe('In handling · ticket 42');
  expect(say('he', 'st.in_handling', { n: '{n}' })).toContain('{n}'); // a value is inserted as text, never read again for places
});

test('the status line: sent, read, answered, in handling with the ticket number, closed', () => {
  expect(stateLine('he', { state: 'sent', ticket: null })).toBe('נשלחה');
  expect(stateLine('en', { state: 'seen', ticket: null })).toBe('Read');
  expect(stateLine('en', { state: 'answered', ticket: null })).toBe('Answered');
  expect(stateLine('he', { state: 'in_handling', ticket: { number: 1207 } })).toBe('בטיפול · קריאה 1207');
  expect(stateLine('en', { state: 'closed', ticket: { number: 3 } })).toBe('Closed');
});

test('answers are signed by the committee or the management, never by a person', () => {
  expect(authorLine('he', 'resident')).toBe('אתם');
  expect(authorLine('he', 'committee')).toBe('ועד הבית');
  expect(authorLine('en', 'management')).toBe('Management');
});

test('a new inquiry: the only card and its first addressee; the building\'s setting limits whom a card may address', () => {
  expect(freshDraft(ONE)).toEqual({ card_id: 'c1', to: 'committee', subject: '', text: '' });
  expect(addresseesOf(TWO, 'c2')).toEqual(['management']);
  expect(addresseesOf(TWO, 'nope')).toEqual([]);
  expect(freshDraft(null)).toEqual({ card_id: '', to: '', subject: '', text: '' });
  expect(draftProblems({ card_id: 'c2', to: 'committee', subject: 'x', text: '' }, TWO)).toEqual({ to: 'noAddressee' });
  expect(draftProblems({ card_id: 'c1', to: 'committee', subject: '  ', text: '' }, ONE)).toEqual({ subject: 'subjectMissing' });
  expect(draftProblems({ card_id: 'c1', to: 'committee', subject: 'x'.repeat(SUBJECT_MAX + 1), text: 'y'.repeat(TEXT_MAX + 1) }, ONE)).toEqual({ subject: 'tooLong', text: 'tooLong' });
  expect(draftProblems({ card_id: 'c1', to: 'management', subject: 'נזילה', text: '' }, ONE)).toEqual({});
});

test('the body: trimmed, the text only when written, the card only when the resident has more than one', () => {
  expect(createBody({ card_id: 'c1', to: 'committee', subject: ' נזילה ', text: '  ' }, ONE)).toEqual({ to: 'committee', subject: 'נזילה' });
  expect(createBody({ card_id: 'c2', to: 'management', subject: 's', text: ' t ' }, TWO)).toEqual({ to: 'management', subject: 's', text: 't', card_id: 'c2' });
});

test('the outbox: an item keeps its own request id on every try, so the gate stores it once', () => {
  const id = requestId(() => new Uint8Array(16).fill(171));
  expect(id).toMatch(/^[A-Za-z0-9-]{8,64}$/); // the gate's request id shape
  expect(requestId()).not.toBe(requestId());
  const it = item(id);
  expect(sendBody(it)).toEqual({ to: 'committee', subject: 's', client_request_id: id });
  expect(sendBody(it)).toEqual(sendBody(it)); // a retry sends the same id
  const box = enqueue([], it)!;
  expect(enqueue(box, it)).toHaveLength(1); // the same item never waits twice
});

test('the client keeps a section\'s request id: a lost answer and the retry carry the same id, so the gate stores one inquiry', async () => {
  // review M1: GateClient.send gave every try a fresh id, so an inquiry whose answer was lost on the way back was stored twice
  const posts: Array<Record<string, unknown>> = [];
  const stored = new Map<string, string>();
  let lose = 1;
  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  const fetchFn = (async (url: string, init: RequestInit = {}) => {
    if (url === '/home/api/session') return reply(200, { session: 's1', expires_in: 900, device_id: 'd1' });
    const body = JSON.parse(String(init.body ?? '{}')) as Record<string, unknown>;
    posts.push(body);
    const rid = String(body.client_request_id);
    if (!stored.has(rid)) stored.set(rid, `q${stored.size + 1}`);
    if (lose > 0) {
      lose -= 1;
      throw new TypeError('Failed to fetch'); // stored by the gate, the answer lost on the way back
    }
    return reply(201, { inquiry: { id: stored.get(rid) } });
  }) as unknown as typeof fetch;
  let n = 0;
  const api = new GateClient({ prefix: 'home', fetch: fetchFn, link: () => null, newId: () => `req-${(n += 1).toString().padStart(6, '0')}` });
  const it = item(requestId());
  const first = await api.send('POST', it.path, sendBody(it));
  expect(!first.ok && first.failure.offline).toBe(true);
  expect(afterTry(first.ok ? { ok: true } : { ok: false, status: first.failure.status, offline: first.failure.offline })).toBe('keep');
  const again = await api.send('POST', it.path, sendBody(it));
  expect(again.ok).toBe(true);
  expect(posts.map((p) => p.client_request_id)).toEqual([it.id, it.id]);
  expect(stored.size).toBe(1);
  // a write without an id of its own, or with one the gate would refuse, gets the client's fresh id
  await api.send('POST', it.path, { to: 'committee', subject: 's' });
  await api.send('POST', it.path, { to: 'committee', subject: 's', client_request_id: 'short' });
  await api.send('POST', it.path, { to: 'committee', subject: 's', client_request_id: 'has a space in it' });
  await api.send('POST', it.path, { to: 'committee', subject: 's', client_request_id: 12345678 });
  expect(posts.slice(2).map((p) => p.client_request_id)).toEqual(['req-000001', 'req-000002', 'req-000003', 'req-000004']); // a kept id takes none
});

test('the outbox: full at its cap (nothing dropped silently); a broken saved record reads as empty, a foreign path is never sent', () => {
  let box: OutboxItem[] = [];
  for (let i = 0; i < OUTBOX_MAX; i += 1) box = enqueue(box, item(`id-${String(i).padStart(8, '0')}`))!;
  expect(enqueue(box, item('one-more-0'))).toBeNull();
  expect(outboxOf('x')).toEqual([]);
  expect(outboxOf([{ id: 1 }, null, item('ok-000000'), item('bad-00000', { path: 'devices/x' }), item('bad-00001', { path: '../api/v1/x' })]).map((x) => x.id)).toEqual(['ok-000000']);
  expect(outboxOf([item('reply-0000', { kind: 'reply', path: 'inquiries/abc123/reply' })])).toHaveLength(1);
});

test('after a try: kept while there is no connection, the server is busy or the session must be renewed; dropped once stored or refused for good', () => {
  expect(afterTry({ ok: true })).toBe('drop');
  expect(afterTry({ ok: false, status: 0, offline: true })).toBe('keep');
  expect(afterTry({ ok: false, status: 503, offline: false })).toBe('keep');
  expect(afterTry({ ok: false, status: 429, offline: false })).toBe('keep');
  expect(afterTry({ ok: false, status: 401, offline: false })).toBe('keep');
  expect(afterTry({ ok: false, status: 409, offline: false })).toBe('drop'); // closed meanwhile / the id reused with another body
  expect(afterTry({ ok: false, status: 422, offline: false })).toBe('drop');
  expect(afterTry({ ok: false, status: 404, offline: false })).toBe('drop');
});

test('the residents\' tab registers through the page\'s section registry (one import line), feature "inquiries"', async () => {
  const reg = await import('../src/resident/registry');
  await import('../src/resident/sections');
  const s = reg.sections().find((x) => x.id === 'inquiries');
  expect(s?.feature).toBe('inquiries');
  expect(s?.label).toEqual(W.tab);
  const me = (features: string[]) => ({ device: { id: 'd', kind: 'browser' as const, label: '', paired_at: '' }, cards: [], consent: { asked: true, answer: null }, new_devices: 0, features });
  expect(reg.tabsFor(me(['inquiries'])).map((x) => x.id)).toContain('inquiries');
  expect(reg.tabsFor(me([])).map((x) => x.id)).not.toContain('inquiries');
  expect(readFileSync(path.join(SRC, 'resident', 'sections.ts'), 'utf8')).toContain("import './section-inquiries';");
});

test('the operator side: the inquiries tab is registered, its words exist in both languages', async () => {
  expect(TENANTS_SCREENS.inquiries?.tag).toBe('tenants-inbox');
  const he = readFileSync(path.join(SRC, 'i18n', 'tenants-inbox.ts'), 'utf8');
  const { en } = await import('../src/i18n/lang/en/i18n/tenants-inbox');
  const heKeys = [...he.slice(he.indexOf('const he = {'), he.indexOf('} as const;')).matchAll(/^\s+'?([\w.]+)'?:/gm)].map((m) => m[1]);
  expect(heKeys.length).toBeGreaterThan(30);
  expect(Object.keys(en).sort()).toEqual([...heKeys].sort());
  expect(readFileSync(path.join(SRC, 'i18n', 'lang', 'en.ts'), 'utf8')).toContain("'i18n/tenants-inbox'");
});

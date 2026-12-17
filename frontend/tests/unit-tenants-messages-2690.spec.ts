import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FeedState, feedPath, readPath, whenText, type MessagesCtx, type ResidentMessage } from '../src/resident/section-messages-feed';
import { authorText, rm, type MessagesKey } from '../src/resident/section-messages-text';

// TENANTS-MSG-2690: the residents' messages feed in Node - its words (Hebrew and English side by side), the gate paths (no query string),
// the feed state against a fake gate (newest page, older page, open = read once with one request id, a retry reuses it, offline), and the
// contract the residents' page (row PAGE) registers: the home part's shape and the page's rules for its files (imports inside
// src/resident only, no HTML string, no inline style, no operator path).
//   npx playwright test -c playwright.unit.config.ts tests/unit-tenants-messages-2690.spec.ts

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RES = path.resolve(HERE, '../src/resident');
const FILES = ['section-messages.ts', 'section-messages-feed.ts', 'section-messages-text.ts'];
const code = (f: string) => readFileSync(path.join(RES, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

const msg = (id: string, over: Partial<ResidentMessage> = {}): ResidentMessage => ({
  id, title: `כותרת ${id}`, body: 'גוף', urgent: false, author: 'management', building: 'בניין לדוגמה', sent_at: '2026-12-15T08:00:00Z',
  read: false, read_at: null, reminded_at: null, ...over,
});

type Call = { method: string; path: string; body?: Record<string, unknown> };
function fakeGate(pages: Record<string, { messages: ResidentMessage[]; next: string | null }>, o: { online?: boolean; failRead?: number; offline?: boolean } = {}) {
  const calls: Call[] = [];
  let failRead = o.failRead ?? 0;
  const ctx: MessagesCtx = {
    lang: 'he',
    online: o.online ?? true,
    api: {
      get: async <T>(p: string) => {
        calls.push({ method: 'GET', path: p });
        if (o.offline) return { ok: false as const, failure: { offline: true } };
        const page = pages[p];
        return page ? { ok: true as const, value: page as T } : { ok: false as const, failure: {} };
      },
      send: async <T>(method: 'POST' | 'PUT' | 'DELETE', p: string, body?: Record<string, unknown>) => {
        calls.push({ method, path: p, body });
        if (failRead > 0) {
          failRead -= 1;
          return { ok: false as const, failure: {} };
        }
        return { ok: true as const, value: { ok: true, id: p.split('/')[1], read_at: '2026-12-15T09:00:00Z' } as T };
      },
    },
  };
  return { ctx, calls };
}

test('the words: every key in Hebrew and in English, the same places, the author in words', () => {
  const keys: MessagesKey[] = ['title', 'empty', 'emptyHint', 'loadError', 'offline', 'loading', 'retry', 'unread', 'urgent', 'reminded',
    'from.management', 'from.committee', 'read', 'older', 'readError', 'unreadCount'];
  for (const k of keys) {
    const he = rm('he', k);
    const en = rm('en', k);
    expect(he, k).toMatch(/[֐-׿]/);
    expect(en, k).not.toMatch(/[֐-׿]/);
    expect(en.match(/\{\w+\}/g) ?? [], k).toEqual(he.match(/\{\w+\}/g) ?? []);
  }
  expect(rm('he', 'unreadCount', { n: 3 })).toBe('3 הודעות חדשות');
  expect(rm('en', 'unreadCount', { n: 3 })).toBe('3 new messages');
  expect(authorText('he', 'committee')).toBe('הוועד');
  expect(authorText('en', 'management')).toBe('Building management');
  expect(authorText('en', 'anything')).toBe('Building management');
});

test('the gate paths: relative, the cursor in a path segment, never a query string', () => {
  expect(feedPath(null)).toBe('messages');
  expect(feedPath('m 1/x')).toBe('messages/before/m%201%2Fx');
  expect(readPath('m1')).toBe('messages/m1/read');
  for (const p of [feedPath(null), feedPath('a?b'), readPath('a?b')]) expect(p).not.toContain('?');
  expect(whenText('en', 'not a date')).toBe('');
  expect(whenText('he', null)).toBe('');
  expect(whenText('en', '2026-12-15T08:00:00Z')).toMatch(/15\/12/);
});

test('the feed: the newest page, then the older page under it (no message twice)', async () => {
  const { ctx, calls } = fakeGate({
    messages: { messages: [msg('m3'), msg('m2')], next: 'm2' },
    'messages/before/m2': { messages: [msg('m2'), msg('m1', { read: true, read_at: '2026-12-14T08:00:00Z' })], next: null },
  });
  let draws = 0;
  const feed = new FeedState(ctx, () => { draws += 1; });
  await feed.load(null);
  expect(feed.items.map((m) => m.id)).toEqual(['m3', 'm2']);
  expect(feed.next).toBe('m2');
  expect(feed.unread).toBe(2);
  await feed.load(feed.next);
  expect(feed.items.map((m) => m.id)).toEqual(['m3', 'm2', 'm1']);
  expect(feed.next).toBeNull();
  expect(calls.map((c) => c.path)).toEqual(['messages', 'messages/before/m2']);
  expect(draws).toBeGreaterThanOrEqual(4); // loading and loaded, twice
});

test('opening an unread message marks it read once; a failed mark is retried with the same request id', async () => {
  const { ctx, calls } = fakeGate({ messages: { messages: [msg('m1', { reminded_at: '2026-12-15T08:30:00Z' }), msg('m2')], next: null } }, { failRead: 1 });
  const feed = new FeedState(ctx);
  await feed.load(null);
  await feed.toggle('m1');
  expect(feed.open).toBe('m1');
  expect(feed.readFailed).toBe('m1');
  expect(feed.items[0].read).toBe(false);
  await feed.markRead(feed.items[0]);
  expect(feed.readFailed).toBe('');
  expect(feed.items[0]).toMatchObject({ read: true, read_at: '2026-12-15T09:00:00Z', reminded_at: null });
  const posts = calls.filter((c) => c.method === 'POST');
  expect(posts.map((c) => c.path)).toEqual(['messages/m1/read', 'messages/m1/read']);
  expect(typeof posts[0].body?.client_request_id).toBe('string');
  expect(posts[1].body?.client_request_id).toBe(posts[0].body?.client_request_id);
  expect(Object.keys(posts[0].body ?? {})).toEqual(['client_request_id']);
  // closing and opening again a read message asks nothing
  await feed.toggle('m1');
  await feed.toggle('m1');
  expect(calls.filter((c) => c.method === 'POST')).toHaveLength(2);
  expect(feed.unread).toBe(1);
});

test('offline: the feed says so, and opening a message does not try to mark it', async () => {
  const off = fakeGate({}, { offline: true });
  const feed = new FeedState(off.ctx);
  await feed.load(null);
  expect(feed.error).toBe('offline');
  expect(feed.items).toEqual([]);
  const quiet = fakeGate({ messages: { messages: [msg('m1')], next: null } }, { online: false });
  const f2 = new FeedState(quiet.ctx);
  await f2.load(null);
  await f2.toggle('m1');
  expect(f2.open).toBe('m1');
  expect(quiet.calls.filter((c) => c.method === 'POST')).toEqual([]);
  const broken = fakeGate({});
  const f3 = new FeedState(broken.ctx);
  await f3.load(null);
  expect(f3.error).toBe('load');
});

test('the contract with the residents\' page: a home part named messages, order 10, feature messages, one registration call', () => {
  const src = code('section-messages.ts');
  expect(src).toMatch(/export const MESSAGES_HOME_PART: MessagesHomePart = \{ id: 'messages', order: 10, feature: 'messages', render: renderMessages \};/);
  expect(src).toMatch(/export function registerMessagesSection\(register: \(part: MessagesHomePart\) => void\): void \{\s*register\(MESSAGES_HOME_PART\);/);
  expect(src).toMatch(/render\(ctx: MessagesCtx\): Node \| null;/);
});

test('the page\'s rules for these files: imports inside src/resident only, text nodes only, no inline style, no operator path', () => {
  for (const f of FILES) {
    const src = code(f);
    const imports = [...src.matchAll(/(?:^|\n)\s*import\s(?:[^'"]*?from\s*)?['"]([^'"]+)['"]/g)].map((m) => m[1]);
    for (const spec of imports) expect(spec.startsWith('./'), `${f} imports ${spec}`).toBe(true);
    expect(src, f).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|document\.write|unsafeHTML|new Function|eval\(/);
    expect(src, f).not.toMatch(/setAttribute\(\s*['"]style['"]|\.style\.cssText|createElement\(['"]style['"]\)|\.style\./);
    expect(src, f).not.toMatch(/api\/v1|\/auth\/|WebSocket|EventSource|XMLHttpRequest|\bfetch\(|localStorage|sessionStorage|document\.cookie/);
    expect(src, f).not.toMatch(/['"`]he-IL['"`]/);
    expect(src, f).not.toMatch(/createElement\(['"]a['"]\)|\.href\s*=/);
  }
  const css = readFileSync(path.join(RES, 'section-messages.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  expect(css).not.toMatch(/@import|@font-face|url\(|#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/);
  // nothing of the operator app reaches the residents' feed
  const operator = readFileSync(path.resolve(HERE, '../src/tenants/tenants-messages.ts'), 'utf8');
  expect(operator).not.toMatch(/from ['"][^'"]*resident\//);
});

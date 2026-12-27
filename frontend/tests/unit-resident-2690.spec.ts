import { test, expect } from '@playwright/test';
import { createRequire } from 'node:module';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { LANGS, RTL, WORDS, fill, pick, text, type Key, type Lang } from '../src/resident/text';
import { LINK_RE, apiBase, linkOf, placeOf } from '../src/resident/base';
import {
  bootPlan, chooseLang, codeReady, consentMode, digitsOf, exchangeOutcome, managedByRefusal, pairRefusal, phoneLooksValid, writeRefusal,
} from '../src/resident/flow';
import { GateClient, failureOf, type Failure, type Me } from '../src/resident/api';
import { MAX_AGE_DAYS, PART_MAX_CHARS, SavedState, STORE_KEY, STORE_PREFIX, emptySaved } from '../src/resident/store';
import { MAX_TABS, partsFor, tabsFor, type EntryCtx, type EntryPage, type HomePart, type Section, type SectionApi } from '../src/resident/registry';
import { appBridge, appVersionOf, bridgeAnswer, updateOfferOf, type AppBridge } from '../src/resident/bridge';
import { attrAllowed } from '../src/resident/dom';

// TENANTS-PAGE-2690: the residents' page - its own bundle (frontend/resident.html -> src/resident/), served only by the residents' gate
// (docs/changes/CR-TENANTS-2690.md 10.1, docs/security/TENANTS_RESIDENT_GATE.md T9 / T15 / T17 / section 8). Node only: the pure logic of the
// page (texts, the gate client against a fake fetch, the saved state, the section registry, the app bridge contract) and the repository
// guards that keep the two bundles apart.
//   npx playwright test -c playwright.unit.config.ts tests/unit-resident-2690.spec.ts

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND = path.resolve(HERE, '..');
const SRC = path.join(FRONTEND, 'src');
const RES = path.join(SRC, 'resident');
const REPO = path.resolve(FRONTEND, '..');
const LINK = 'AbCdEfGhIjKlMnOpQrStUvWxYz012345'; // 32 base64url characters: the gate's building link shape
const ATTEMPT = 'a'.repeat(43);

function walk(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    const p = path.join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.ts$/.test(n) && !n.endsWith('.d.ts')) out.push(p);
  }
  return out;
}
/** A source without its comments (the guards read the code, not the words that explain it). */
const code = (file: string): string =>
  readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '');
const importsOf = (src: string): string[] =>
  [...src.matchAll(/(?:^|[\s;])(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)|^\s*import\s+['"]([^'"]+)['"]/gm)].map((m) => m[1] ?? m[2] ?? m[3]);

const me = (over: Partial<Me> = {}): Me => ({
  device: { id: 'd1', kind: 'browser', label: 'Chrome', paired_at: '2026-12-15T10:00:00Z' },
  cards: [{ id: 'c1', name: 'דנה לוי', role: 'tenant', building: 'מגדל האלה', unit: '23', lang: 'he' }],
  consent: { asked: false, answer: 'yes' },
  new_devices: 0,
  features: [],
  ...over,
});

// ---------------------------------------------------------------- texts: Hebrew and English, the same placeholders

test('every text exists in Hebrew and in English, with the same placeholders, and a value stays text', () => {
  // TENANTS-RESIDENT-LANG-AR-RU-2750: Arabic and Russian beside them, as packs loaded on demand (tests/unit-resident-lang-2750.spec.ts); the
  // page's own tables keep the Hebrew and English pair
  expect(LANGS).toEqual(['he', 'en', 'ar', 'ru']);
  expect(RTL).toEqual({ he: true, en: false, ar: true, ru: false });
  const keys = Object.keys(WORDS) as Key[];
  expect(keys.length).toBeGreaterThan(40);
  const holes = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  for (const k of keys) {
    const w = WORDS[k];
    expect(w.he.trim(), `${k} he`).not.toBe('');
    expect(w.en.trim(), `${k} en`).not.toBe('');
    expect(holes(w.he), k).toEqual(holes(w.en));
    expect(/[֐-׿]/.test(w.en), `${k}: Hebrew letters in the English text`).toBe(false);
  }
  expect(text('he', 'codeWrong', { n: 3 })).toContain('3');
  expect(text('en', 'codeWrong', { n: '{n}<b>' })).toContain('{n}<b>');
  expect(pick('en', { he: 'בית', en: 'Home' })).toBe('Home');
  expect(pick('he', { he: 'בית', en: 'Home' })).toBe('בית');
});

test('no text tells whether a phone number is known (T1): the words of every refusal are neutral', () => {
  const banned = /לא רשום|לא מוכר|אינו רשום|לא נמצא במערכת|מספר לא קיים|not registered|unknown number|not found in|no such (number|resident)|isn't registered|is not on/i;
  for (const [k, w] of Object.entries(WORDS)) {
    for (const lang of ['he', 'en'] as const) expect(banned.test(w[lang]), `${k} (${lang})`).toBe(false); // ar / ru: unit-resident-lang-2750
  }
  // after "send the code" the page says the same for every number: "if this number is on the building's list"
  expect(text('he', 'codeSentTo', { phone: '050' })).toMatch(/אם/);
  expect(text('en', 'codeSentTo', { phone: '050' })).toMatch(/\bif\b/i);
});

// ---------------------------------------------------------------- where the page is: prefix, page, building link (T15)

test('the place: the gate prefix from the first path segment, the download address, the link from the fragment only', () => {
  expect(placeOf('/home/', `#${LINK}`)).toEqual({ prefix: 'home', page: 'app', link: LINK });
  expect(placeOf('/home/d', `#${LINK}`)).toEqual({ prefix: 'home', page: 'd', link: LINK });
  expect(placeOf('/my-building/', '')).toEqual({ prefix: 'my-building', page: 'app', link: null });
  for (const bad of ['/home', '/', '//x/', '/home/x/y', '/home/assets/a.js', '/HOME/../x/', '/home/d/']) expect(placeOf(bad, ''), bad).toBeNull();
  for (const bad of ['', '#', '#short', `#${LINK}x`, `#${LINK.slice(0, 31)}=`, '#<script>', `#/${LINK}`]) expect(linkOf(bad), bad).toBeNull();
  expect(linkOf(`#${LINK}`)).toBe(LINK);
  expect(LINK_RE.test(LINK)).toBe(true);
  expect(apiBase('home')).toBe('/home/api/');
});

// ---------------------------------------------------------------- the code screen: six digits, paste, autofill (owner: the code comes by WhatsApp)

test('the code: digits are taken from whatever was pasted (spaces, dashes, words, Arabic-Indic digits), six at most', () => {
  expect(digitsOf('123456')).toBe('123456');
  expect(digitsOf('הקוד שלך: 482-913')).toBe('482913');
  expect(digitsOf('Your code is 482 913. Do not share it.')).toBe('482913');
  expect(digitsOf('٤٨٢٩١٣')).toBe('482913');
  expect(digitsOf('۴۸۲۹۱۳')).toBe('482913');
  expect(digitsOf('1234567890')).toBe('123456');
  expect(digitsOf('‏12‎34')).toBe('1234');
  expect(codeReady('482913')).toBe(true);
  for (const bad of ['48291', '4829134', '48291a', '']) expect(codeReady(bad), bad).toBe(false);
});

test('the phone field: what people type is accepted, the server stays the judge', () => {
  for (const ok of ['050-123-4567', '0501234567', '+972 50 123 4567', '00972501234567', '(050) 123.4567']) expect(phoneLooksValid(ok), ok).toBe(true);
  for (const bad of ['', '123', 'abc', '050-12a-4567', '+'.padEnd(20, '1')]) expect(phoneLooksValid(bad), bad).toBe(false);
});

test('a refusal of the code says the same for a decoy and for a real attempt (T1), and never reveals the number', () => {
  const wrong = (n: number): Failure => ({ status: 422, code: 'code_invalid', retryAfter: 0, attemptsLeft: n, limit: null, offline: false });
  expect(pairRefusal(wrong(4))).toEqual({ key: 'codeWrong', vars: { n: 4 } });
  expect(pairRefusal(wrong(0))).toEqual({ key: 'codeEnded' });
  expect(pairRefusal({ ...wrong(0), status: 409, code: 'attempt_ended', attemptsLeft: null })).toEqual({ key: 'codeEnded' });
  expect(pairRefusal({ ...wrong(0), status: 429, code: 'rate_limited', retryAfter: 120, attemptsLeft: null })).toEqual({ key: 'slowDown', vars: { min: 2 } });
  expect(pairRefusal({ ...wrong(0), status: 0, code: 'offline', offline: true, attemptsLeft: null })).toEqual({ key: 'noConnection' });
  expect(pairRefusal({ ...wrong(0), status: 422, code: 'invalid', attemptsLeft: null })).toEqual({ key: 'phoneInvalid' });
  expect(pairRefusal({ ...wrong(0), status: 404, code: 'not_found', attemptsLeft: null })).toEqual({ key: 'linkDead' });
  expect(pairRefusal({ ...wrong(0), status: 409, code: 'device_limit', limit: 2, attemptsLeft: null })).toEqual({ key: 'deviceLimit', vars: { n: 2 } });
  expect(pairRefusal({ ...wrong(0), status: 403, code: 'browser_off', attemptsLeft: null })).toEqual({ key: 'browserOff' });
  expect(pairRefusal({ ...wrong(0), status: 500, code: 'server_error', attemptsLeft: null })).toEqual({ key: 'tryLater' });
});

// ---------------------------------------------------------------- the first screen the page shows

test('boot: the credential decides, the link only opens the first screen; offline shows what was saved', () => {
  const f = (status: number, c: string, offline = false): Failure => ({ status, code: c, retryAfter: 0, attemptsLeft: null, limit: null, offline });
  expect(exchangeOutcome(null)).toBe('ok');
  for (const c of ['credential_invalid', 'device_ended', 'signature_invalid', 'stale_request']) expect(exchangeOutcome(f(401, c))).toBe('signedOut');
  expect(exchangeOutcome(f(422, 'invalid_body'))).toBe('signedOut');
  expect(exchangeOutcome(f(403, 'pending_approval'))).toBe('pending');
  expect(exchangeOutcome(f(403, 'not_yet'))).toBe('early');
  expect(exchangeOutcome(f(0, 'offline', true))).toBe('offline');
  expect(exchangeOutcome(f(503, 'busy'))).toBe('down');
  expect(exchangeOutcome(f(500, 'server_error'))).toBe('down');
  expect(exchangeOutcome(f(429, 'rate_limited'))).toBe('down');
  expect(exchangeOutcome(f(404, 'not_found'))).toBe('gone');

  expect(bootPlan({ exchange: 'ok', link: null, saved: false })).toBe('home');
  expect(bootPlan({ exchange: 'signedOut', link: LINK, saved: true })).toBe('first');
  expect(bootPlan({ exchange: 'signedOut', link: null, saved: false })).toBe('needLink');
  expect(bootPlan({ exchange: 'pending', link: null, saved: false })).toBe('approval');
  expect(bootPlan({ exchange: 'offline', link: LINK, saved: true })).toBe('savedOffline');
  expect(bootPlan({ exchange: 'offline', link: LINK, saved: false })).toBe('offline');
  expect(bootPlan({ exchange: 'down', link: LINK, saved: true })).toBe('savedUpdating');
  expect(bootPlan({ exchange: 'down', link: LINK, saved: false })).toBe('unavailable');
  expect(bootPlan({ exchange: 'gone', link: LINK, saved: true })).toBe('unavailable');
});

test('the language: the resident\'s choice, else the card\'s, else the building\'s, else the phone\'s', () => {
  const face = { building: 'B', organization: 'O', kind: 'residential', lang: 'he' };
  expect(chooseLang('en', me(), face, ['he-IL'])).toBe('en');
  expect(chooseLang(null, me({ cards: [{ ...me().cards[0], lang: 'en' }] }), face, ['he'])).toBe('en');
  expect(chooseLang(null, null, { ...face, lang: 'en' }, ['he'])).toBe('en');
  expect(chooseLang(null, null, null, ['en-US', 'he'])).toBe('en');
  expect(chooseLang(null, null, null, ['fr-FR'])).toBe('he');
  expect(chooseLang('xx' as Lang, null, null, [])).toBe('he');
});

// ---------------------------------------------------------------- the gate client (fake fetch): only gate routes, the session header, request ids

interface Call { url: string; method: string; headers: Record<string, string>; body: unknown; credentials?: string }
function fakeGate(answers: Record<string, Array<{ status: number; body?: unknown; headers?: Record<string, string> } | 'offline'>>) {
  const calls: Call[] = [];
  const fetchFn = (async (url: string, init: RequestInit = {}) => {
    const headers = Object.fromEntries(Object.entries((init.headers ?? {}) as Record<string, string>).map(([k, v]) => [k.toLowerCase(), v]));
    calls.push({ url, method: init.method ?? 'GET', headers, body: init.body ? JSON.parse(String(init.body)) : undefined, credentials: init.credentials });
    const key = `${init.method ?? 'GET'} ${url}`;
    const queue = answers[key] ?? [];
    const next = queue.length > 1 ? queue.shift()! : queue[0];
    if (!next) return new Response(JSON.stringify({ code: 'not_found' }), { status: 404 });
    if (next === 'offline') throw new TypeError('Failed to fetch');
    return new Response(next.body === undefined ? '' : JSON.stringify(next.body), { status: next.status, headers: { 'content-type': 'application/json', ...next.headers } });
  }) as unknown as typeof fetch;
  return { calls, fetchFn };
}

test('the client: pairing carries the building link in its header, the code goes with the attempt, nothing reaches an operator route', async () => {
  const g = fakeGate({
    'GET /home/api/building': [{ status: 200, body: { building: 'מגדל האלה', organization: 'ניהול', kind: 'residential', lang: 'he' } }],
    'POST /home/api/pair/start': [{ status: 200, body: { attempt: ATTEMPT, expires_in: 300, resend_in: 60 } }],
    'POST /home/api/pair/verify': [{ status: 422, body: { code: 'code_invalid', attempts_left: 4 } }, { status: 200, body: { device_id: 'd1', state: 'active', kind: 'browser' } }],
  });
  let n = 0;
  const api = new GateClient({ prefix: 'home', fetch: g.fetchFn, link: () => LINK, newId: () => `req-${(n += 1).toString().padStart(6, '0')}` });
  const face = await api.building();
  expect(face.ok && face.value.building).toBe('מגדל האלה');
  const start = await api.pairStart('050-1234567');
  expect(start.ok && start.value.attempt).toBe(ATTEMPT);
  const wrong = await api.pairVerify(ATTEMPT, '111111');
  expect(wrong.ok).toBe(false);
  expect(!wrong.ok && wrong.failure).toMatchObject({ status: 422, code: 'code_invalid', attemptsLeft: 4 });
  const right = await api.pairVerify(ATTEMPT, '482913');
  expect(right.ok && right.value.state).toBe('active');
  expect(g.calls.map((c) => `${c.method} ${c.url}`)).toEqual([
    'GET /home/api/building', 'POST /home/api/pair/start', 'POST /home/api/pair/verify', 'POST /home/api/pair/verify',
  ]);
  expect(g.calls[0].headers['x-gate-building']).toBe(LINK);
  expect(g.calls[1].headers['x-gate-building']).toBe(LINK);
  expect(g.calls[1].body).toEqual({ phone: '050-1234567', client: 'browser' });
  expect(g.calls[2].body).toEqual({ attempt: ATTEMPT, code: '111111', device: { kind: 'browser', label: expect.any(String) } });
  for (const c of g.calls) {
    expect(c.url.startsWith('/home/api/')).toBe(true);
    expect(c.url).not.toMatch(/\/api\/v1|\?/);
    expect(c.credentials).toBe('same-origin');
    expect(c.headers['x-gate-session']).toBeUndefined();
  }
});

test('the client: a session is opened from the cookie, sent in its header, renewed once on 401, and every write has a request id', async () => {
  const g = fakeGate({
    'POST /home/api/session': [{ status: 200, body: { session: 's1', expires_in: 900, device_id: 'd1' } }, { status: 200, body: { session: 's2', expires_in: 900, device_id: 'd1' } }],
    'GET /home/api/me': [{ status: 401, body: { code: 'session_required' } }, { status: 200, body: me() }],
    'POST /home/api/consent': [{ status: 200, body: { consent: { asked: false, answer: 'no' } } }],
    'DELETE /home/api/devices/d2': [{ status: 200, body: { ok: true, id: 'd2' } }],
  });
  let n = 0;
  const api = new GateClient({ prefix: 'home', fetch: g.fetchFn, link: () => null, newId: () => `req-${(n += 1).toString().padStart(6, '0')}` });
  const opened = await api.openSession();
  expect(opened.ok).toBe(true);
  const who = await api.me();
  expect(who.ok && who.value.cards[0].unit).toBe('23');
  await api.consent('no');
  await api.endDevice('d2');
  const lines = g.calls.map((c) => `${c.method} ${c.url} ${c.headers['x-gate-session'] ?? '-'}`);
  expect(lines).toEqual([
    'POST /home/api/session -', 'GET /home/api/me s1', 'POST /home/api/session -', 'GET /home/api/me s2', 'POST /home/api/consent s2', 'DELETE /home/api/devices/d2 s2',
  ]);
  expect(g.calls[0].body).toEqual({});
  expect(g.calls[4].body).toEqual({ answer: 'no', client_request_id: 'req-000001' });
  expect(g.calls[5].body).toEqual({ client_request_id: 'req-000002' });
  // a section's own route goes through the same door: relative to the gate api, never an absolute or operator path
  await expect(api.get('../v1/tenants')).rejects.toThrow();
  await expect(api.get('/api/v1/x')).rejects.toThrow();
  await expect(api.get('messages?since=1')).rejects.toThrow();
});

test('the client keeps a section\'s own request id, so a write whose answer was lost is stored once; a malformed id is replaced', async () => {
  const g = fakeGate({
    'POST /home/api/session': [{ status: 200, body: { session: 's1', expires_in: 900 } }, { status: 200, body: { session: 's2', expires_in: 900 } }],
    'POST /home/api/inquiries': [{ status: 200, body: { ok: true } }],
    'POST /home/api/payments/claim': [{ status: 401, body: { code: 'session_required' } }, { status: 200, body: { ok: true } }],
  });
  let n = 0;
  const api = new GateClient({ prefix: 'home', fetch: g.fetchFn, link: () => null, newId: () => `req-${(n += 1).toString().padStart(6, '0')}` });
  // the same item sent twice (the first answer was lost on a weak line): the gate sees the same id both times
  await api.send('POST', 'inquiries', { text: 'a', client_request_id: 'keep-me-0001' });
  await api.send('POST', 'inquiries', { text: 'a', client_request_id: 'keep-me-0001' });
  // an id the gate would refuse (not 8-64 letters, digits or dashes) is replaced by a fresh one, so is a missing one
  for (const bad of ['bad id!', 'short', 'x'.repeat(65), 12345678, null]) await api.send('POST', 'inquiries', { text: 'a', client_request_id: bad });
  await api.send('POST', 'inquiries', { text: 'a' });
  const ids = g.calls.filter((c) => c.url === '/home/api/inquiries').map((c) => (c.body as { client_request_id: unknown }).client_request_id);
  expect(ids).toEqual(['keep-me-0001', 'keep-me-0001', 'req-000001', 'req-000002', 'req-000003', 'req-000004', 'req-000005', 'req-000006']);
  // the renewal after a 401 sends the same body with the same id
  await api.send('POST', 'payments/claim', { client_request_id: 'pay-claim-0001', amount: 1 });
  const claims = g.calls.filter((c) => c.url === '/home/api/payments/claim');
  expect(claims.map((c) => c.headers['x-gate-session'])).toEqual(['s1', 's2']);
  expect(claims.map((c) => c.body)).toEqual([{ client_request_id: 'pay-claim-0001', amount: 1 }, { client_request_id: 'pay-claim-0001', amount: 1 }]);
  // the page's own writes still get a fresh id each time
  const own = await api.consent('yes');
  expect(own.ok).toBe(false);
  expect((g.calls.at(-1)!.body as { client_request_id: string }).client_request_id).toBe('req-000007');
});

test('the client opens one session at a time: parallel reads share one exchange, parallel 401 answers lead to one renewal', async () => {
  const sessions = [1, 2, 3, 4].map((i) => ({ status: 200, body: { session: `s${i}`, expires_in: 900 } }));
  const g = fakeGate({ 'POST /home/api/session': [...sessions], 'GET /home/api/me': [{ status: 200, body: me() }] });
  const api = new GateClient({ prefix: 'home', fetch: g.fetchFn, link: () => null });
  const first = await Promise.all([api.me(), api.me(), api.me()]);
  expect(first.every((r) => r.ok)).toBe(true);
  expect(g.calls.filter((c) => c.url === '/home/api/session')).toHaveLength(1); // the gate rotates the credential on every exchange
  expect(g.calls.filter((c) => c.url === '/home/api/me').map((c) => c.headers['x-gate-session'])).toEqual(['s1', 's1', 's1']);

  // the add-on restarted: every session is refused at once; one renewal serves all three, a late 401 never drops the newer session
  const g2 = fakeGate({
    'POST /home/api/session': [...sessions],
    'GET /home/api/me': [{ status: 401, body: { code: 'session_required' } }, { status: 401, body: { code: 'session_required' } },
      { status: 401, body: { code: 'session_required' } }, { status: 200, body: me() }],
  });
  const api2 = new GateClient({ prefix: 'home', fetch: g2.fetchFn, link: () => null });
  expect((await api2.openSession()).ok).toBe(true);
  const again = await Promise.all([api2.me(), api2.me(), api2.me()]);
  expect(again.every((r) => r.ok)).toBe(true);
  expect(g2.calls.filter((c) => c.url === '/home/api/session')).toHaveLength(2);
  expect(g2.calls.filter((c) => c.url === '/home/api/me').map((c) => c.headers['x-gate-session'])).toEqual(['s1', 's1', 's1', 's2', 's2', 's2']);
  // an explicit exchange while reads are waiting for one joins it too (the boot and a section's read at the same moment)
  const g3 = fakeGate({ 'POST /home/api/session': [...sessions], 'GET /home/api/me': [{ status: 200, body: me() }] });
  const api3 = new GateClient({ prefix: 'home', fetch: g3.fetchFn, link: () => null });
  const [opened] = await Promise.all([api3.openSession(), api3.me(), api3.openSession()]);
  expect(opened.ok).toBe(true);
  expect(g3.calls.filter((c) => c.url === '/home/api/session')).toHaveLength(1);
});

test('the client: a 429 that asks for a short wait (two requests of one device at once) is sent once more after it; anything else is not', async () => {
  const waits: number[] = [];
  const sleep = async (ms: number): Promise<void> => { waits.push(ms); };
  const limited = (s: number | null, header = true) => ({
    status: 429, body: { code: 'rate_limited', ...(s === null ? {} : { retry_after_s: s }) }, ...(header && s !== null ? { headers: { 'retry-after': String(s) } } : {}),
  });
  const g = fakeGate({
    'POST /home/api/session': [{ status: 200, body: { session: 's1', expires_in: 900 } }],
    'GET /home/api/me': [limited(1), { status: 200, body: me() }],
    'POST /home/api/inquiries': [limited(2), { status: 200, body: { ok: true } }],
    'POST /home/api/consent': [limited(1), limited(1), { status: 200, body: { consent: { asked: false, answer: 'no' } } }],
    'GET /home/api/devices': [limited(60), { status: 200, body: { devices: [] } }],
    'GET /home/api/messages': [limited(null), { status: 200, body: { items: [] } }],
    'GET /home/api/payments': [limited(1, false), { status: 200, body: { items: [] } }],
  });
  const api = new GateClient({ prefix: 'home', fetch: g.fetchFn, link: () => null, sleep });
  const count = (url: string) => g.calls.filter((c) => c.url === url).length;
  // a read: waited for, sent once more, answered
  const who = await api.me();
  expect(who.ok).toBe(true);
  expect(count('/home/api/me')).toBe(2);
  expect(waits).toEqual([1000]);
  // a write: the same body with the same request id once more (the gate refused it before reading it)
  const sent = await api.send('POST', 'inquiries', { text: 'a', client_request_id: 'keep-me-0001' });
  expect(sent.ok).toBe(true);
  const bodies = g.calls.filter((c) => c.url === '/home/api/inquiries').map((c) => c.body);
  expect(bodies).toEqual([{ text: 'a', client_request_id: 'keep-me-0001' }, { text: 'a', client_request_id: 'keep-me-0001' }]);
  expect(waits).toEqual([1000, 2000]);
  // only once: a second 429 is the answer, said as before
  const twice = await api.consent('no');
  expect(!twice.ok && twice.failure).toMatchObject({ status: 429, code: 'rate_limited', retryAfter: 1 });
  expect(count('/home/api/consent')).toBe(2);
  // a long wait, or a 429 without a wait: no second try
  const long = await api.devices();
  expect(!long.ok && long.failure.status).toBe(429);
  expect(count('/home/api/devices')).toBe(1);
  const none = await api.get('messages');
  expect(!none.ok && none.failure.status).toBe(429);
  expect(count('/home/api/messages')).toBe(1);
  // the body's `retry_after_s` counts when the header is missing
  expect((await api.get('payments')).ok).toBe(true);
  expect(count('/home/api/payments')).toBe(2);
  expect(waits).toEqual([1000, 2000, 1000, 1000]);
});

test('the client: offline, the server down, a refusal - each is a failure the page can word', async () => {
  const g = fakeGate({ 'POST /home/api/session': ['offline'], 'GET /home/api/building': [{ status: 503, body: { code: 'busy', retry_after_s: 1 } }] });
  const api = new GateClient({ prefix: 'home', fetch: g.fetchFn, link: () => LINK });
  const s = await api.openSession();
  expect(!s.ok && s.failure).toMatchObject({ offline: true, status: 0 });
  const b = await api.building();
  expect(!b.ok && b.failure).toMatchObject({ status: 503, code: 'busy', offline: false });
  expect(failureOf(429, { code: 'rate_limited', retry_after_s: 90 })).toMatchObject({ retryAfter: 90 });
  expect(failureOf(500, 'not json')).toMatchObject({ code: 'server_error' });
  const noLink = new GateClient({ prefix: 'home', fetch: g.fetchFn, link: () => null });
  const r = await noLink.pairStart('0501234567');
  expect(!r.ok && r.failure.code).toBe('no_link');
});

// ---------------------------------------------------------------- the app bridge (row ANDROID implements it): the page never holds the credential

test('the app bridge: only a complete object counts; with it the code and the session go through the app, never fetch', async () => {
  expect(appBridge(undefined)).toBeNull();
  expect(appBridge({ version: () => '1' })).toBeNull();
  const seen: string[] = [];
  const bridge: AppBridge = {
    version: () => '1.0.3',
    verify: (a, c) => (seen.push(`verify ${a.length} ${c}`), JSON.stringify({ status: 200, device_id: 'd9', state: 'active', kind: 'android' })),
    session: () => (seen.push('session'), JSON.stringify({ status: 200, session: 'app-s', expires_in: 900 })),
    forget: () => seen.push('forget'),
    update: () => JSON.stringify({ version: '1.1.0', required: false }),
  };
  expect(appBridge({ ArxResidentApp: bridge })).toBe(bridge);
  expect(updateOfferOf(bridge)).toEqual({ version: '1.1.0', required: false });
  expect(updateOfferOf({ ...bridge, update: () => '' })).toBeNull();
  expect(updateOfferOf({ ...bridge, update: () => '{bad' })).toBeNull();
  expect(bridgeAnswer('{"status":422,"code":"code_invalid","attempts_left":2}')).toEqual({ status: 422, body: { code: 'code_invalid', attempts_left: 2 } });
  expect(bridgeAnswer('nonsense')).toEqual({ status: 0, body: { code: 'offline' } });
  const g = fakeGate({ 'POST /home/api/pair/start': [{ status: 200, body: { attempt: ATTEMPT, expires_in: 300, resend_in: 60 } }], 'GET /home/api/me': [{ status: 200, body: me() }] });
  const api = new GateClient({ prefix: 'home', fetch: g.fetchFn, link: () => LINK, bridge });
  await api.pairStart('0501234567');
  expect(g.calls[0].body).toEqual({ phone: '0501234567', client: 'android' });
  const v = await api.pairVerify(ATTEMPT, '482913');
  expect(v.ok && v.value.device_id).toBe('d9');
  await api.me();
  expect(seen).toEqual(['verify 43 482913', 'session']);
  expect(g.calls.map((c) => c.url)).toEqual(['/home/api/pair/start', '/home/api/me']);
  expect(g.calls[1].headers['x-gate-session']).toBe('app-s');
  // the app's version is shown as text only when it has the shape of a version (like the update offer's)
  expect(appVersionOf(bridge)).toBe('1.0.3');
  expect(appVersionOf(null)).toBeNull();
  for (const bad of ['', 'x'.repeat(33), '<b>1</b>', '1.0 beta', 7 as unknown as string]) expect(appVersionOf({ ...bridge, version: () => bad }), String(bad)).toBeNull();
  expect(appVersionOf({ ...bridge, version: () => { throw new Error('gone'); } })).toBeNull();
});

// ---------------------------------------------------------------- what is saved in the browser (offline - showing what was saved)

class FakeStorage {
  map = new Map<string, string>();
  full = false;
  getItem(k: string) { return this.map.get(k) ?? null; }
  setItem(k: string, v: string) { if (this.full) throw new DOMException('quota', 'QuotaExceededError'); this.map.set(k, v); }
  removeItem(k: string) { this.map.delete(k); }
}

test('the saved state: one namespaced record; sign-out keeps the building and the language and forgets the person', () => {
  const st = new FakeStorage();
  const s = new SavedState(st);
  expect(s.read()).toEqual(emptySaved());
  s.patch({ link: LINK, face: { building: 'B', organization: 'O', kind: 'residential', lang: 'he' }, lang: 'en', paired: true, me: me() });
  s.writePart('messages', [{ id: 'm1' }]);
  expect([...st.map.keys()]).toEqual([STORE_KEY]);
  const again = new SavedState(st).read();
  expect(again.me?.cards[0].name).toBe('דנה לוי');
  expect(again.savedAt).not.toBeNull();
  expect(new SavedState(st).readPart('messages')).toEqual([{ id: 'm1' }]);
  s.forgetPersonal();
  const after = new SavedState(st).read();
  expect(after).toMatchObject({ link: LINK, lang: 'en', paired: false, me: null, parts: {} });
  expect(after.face?.building).toBe('B');
  expect(JSON.stringify([...st.map.values()])).not.toContain('דנה');
});

test('the saved state survives a broken record, a full or missing storage, and never grows past its cap', () => {
  const st = new FakeStorage();
  st.map.set(STORE_KEY, '{not json');
  expect(new SavedState(st).read()).toEqual(emptySaved());
  st.map.set(STORE_KEY, JSON.stringify({ link: '<script>', lang: 'xx', paired: 'yes', parts: 5 }));
  expect(new SavedState(st).read()).toEqual(emptySaved());
  st.full = true;
  expect(() => new SavedState(st).patch({ lang: 'en' })).not.toThrow();
  expect(() => new SavedState(null).patch({ lang: 'en' })).not.toThrow();
  expect(new SavedState(null).read()).toEqual(emptySaved());
  st.full = false;
  const s = new SavedState(st);
  s.writePart('huge', 'x'.repeat(400_000));
  expect((st.map.get(STORE_KEY) ?? '').length).toBeLessThan(300_000);
});

test('the saved state: its own key prefix (never the public ticket pages\' keys), a per-part cap, and a sign-out still to be sent survives', () => {
  expect(STORE_PREFIX).toBe('arx-resident:');
  expect(STORE_KEY.startsWith(STORE_PREFIX)).toBe(true);
  const st = new FakeStorage();
  st.map.set('arx.t.lang', 'he'); // a public ticket page's own key on the same origin: never read, never removed
  const s = new SavedState(st);
  s.patch({ link: LINK, paired: true, me: me() });
  s.writePart('messages', [{ id: 'm1' }]);
  expect([...st.map.keys()].filter((k) => k !== 'arx.t.lang').every((k) => k.startsWith(STORE_PREFIX))).toBe(true);
  s.forgetPersonal();
  expect(st.map.get('arx.t.lang')).toBe('he');
  // no other part of the frontend uses the prefix (the public pages keep their `arx.t.` / `sw-` keys)
  for (const f of walk(SRC).filter((x) => !x.startsWith(RES + path.sep))) expect(readFileSync(f, 'utf8').includes(STORE_PREFIX), path.relative(SRC, f)).toBe(false);
  // one part of a section is kept only below its cap (a later row's photo or a whole thread never fills the record)
  expect(PART_MAX_CHARS).toBeLessThanOrEqual(64_000);
  s.writePart('small', { a: 1 });
  s.writePart('big', 'x'.repeat(PART_MAX_CHARS + 1));
  expect(s.readPart('small')).toEqual({ a: 1 });
  expect(s.readPart('big')).toBeNull();
  s.writePart('small', 'y'.repeat(PART_MAX_CHARS + 1)); // too big now: the old copy goes too, never a stale one
  expect(s.readPart('small')).toBeNull();
  // a sign-out made without a connection is remembered until the gate has heard it (forgetting the person keeps that mark)
  s.patch({ me: me(), paired: true, signoutPending: true });
  s.forgetPersonal();
  expect(new SavedState(st).read()).toMatchObject({ signoutPending: true, me: null, paired: false, link: LINK });
  s.patch({ signoutPending: false });
  expect(new SavedState(st).read().signoutPending).toBe(false);
});

test('expired saved data leaves the storage at the read that finds it expired, not only at the next write', () => {
  const st = new FakeStorage();
  let now = new Date('2026-12-01T10:00:00Z');
  const s = new SavedState(st, () => now);
  s.patch({ link: LINK, lang: 'en', paired: true, me: me() });
  s.writePart('messages', [{ id: 'm1', text: 'a message to the resident' }]);
  const fresh = st.map.get(STORE_KEY) ?? '';
  expect(fresh).toContain('דנה');
  now = new Date(now.getTime() + (MAX_AGE_DAYS + 1) * 86_400_000);
  expect(new SavedState(st, () => now).read().me).toBeNull();
  const stored = st.map.get(STORE_KEY) ?? '';
  expect(stored).not.toContain('דנה');
  expect(stored).not.toContain('a message to the resident');
  expect(JSON.parse(stored)).toMatchObject({ link: LINK, lang: 'en', me: null, parts: {} });
  // nothing expired: a read writes nothing
  let writes = 0;
  const counting = { getItem: (k: string) => st.getItem(k), setItem: (k: string, v: string) => { writes += 1; st.setItem(k, v); }, removeItem: (k: string) => st.removeItem(k) };
  new SavedState(counting, () => now).read();
  expect(writes).toBe(0);
  // a storage that refuses the write: the read still answers without the person
  st.map.set(STORE_KEY, fresh);
  st.full = true;
  expect(new SavedState(st, () => now).read().me).toBeNull();
});

test('the saved state: what was saved for offline reading expires after its age limit; the record is checked field by field', () => {
  const st = new FakeStorage();
  let now = new Date('2026-12-01T10:00:00Z');
  const s = new SavedState(st, () => now);
  s.patch({ link: LINK, lang: 'en', paired: true, me: me() });
  s.writePart('messages', [{ id: 'm1' }]);
  expect(MAX_AGE_DAYS).toBe(30);
  now = new Date(now.getTime() + (MAX_AGE_DAYS - 1) * 86_400_000);
  expect(s.read().me?.cards[0].name).toBe('דנה לוי');
  now = new Date(now.getTime() + 2 * 86_400_000);
  const old = s.read();
  expect(old).toMatchObject({ link: LINK, lang: 'en', me: null, parts: {} }); // the building and the language stay, the person goes
  expect(old.savedAt).toBeNull();
  // a damaged or foreign `me` never reaches the page: each field is checked and anything unknown is dropped
  const put = (m: unknown) => st.map.set(STORE_KEY, JSON.stringify({ link: LINK, paired: true, me: m, savedAt: now.toISOString() }));
  for (const bad of [{ ...me(), cards: [null] }, { ...me(), cards: [] }, { ...me(), device: { id: 5 } }, { ...me(), cards: 'x' }, { ...me(), consent: null }]) {
    put(bad);
    expect(new SavedState(st, () => now).read().me, JSON.stringify(bad).slice(0, 60)).toBeNull();
  }
  put({ ...me(), extra: 'x'.repeat(10), new_devices: -3, features: ['messages', 7, 'x'.repeat(100)], consent: { asked: 'yes', answer: 'maybe' }, consent_editable: 'yes' });
  const m = new SavedState(st, () => now).read().me!;
  expect(m).not.toHaveProperty('extra');
  expect(m.new_devices).toBe(0);
  expect(m.features).toEqual(['messages']);
  expect(m.consent).toEqual({ asked: false, answer: null });
  expect(m).not.toHaveProperty('consent_editable');
  put({ ...me(), consent_editable: false });
  expect(new SavedState(st, () => now).read().me?.consent_editable).toBe(false);
});

// ---------------------------------------------------------------- WhatsApp consent: the switch only where it can work (owner decision: option a)

test('consent: the gate\'s `consent_editable` decides; an older gate keeps the old way; "not chosen" and mixed answers are a choice, never an off switch', () => {
  const f = (status: number, c = 'x', offline = false, retry = 0): Failure => ({ status, code: c, retryAfter: retry, attemptsLeft: null, limit: null, offline });
  const unset = { asked: false, answer: null };
  expect(consentMode(me({ consent_editable: false }), false)).toBe('managed');
  expect(consentMode(me({ consent_editable: false, consent: unset }), false)).toBe('managed');
  expect(consentMode(me({ consent_editable: true }), true)).toBe('switch'); // the gate's answer wins over an older guess
  expect(consentMode(me({ consent_editable: true, consent: unset }), false)).toBe('choose');
  // an older gate (no field): as before - the switch, until its refusal says the management records consent
  expect(consentMode(me(), false)).toBe('switch');
  expect(consentMode(me(), true)).toBe('managed');
  expect(consentMode(me({ consent: unset }), false)).toBe('choose');
  // only an older gate's refusal is read as "managed by the building", and only its 404 (the gate has no other answer for it)
  expect(managedByRefusal(me(), f(404, 'not_found'))).toBe(true);
  expect(managedByRefusal(me({ consent_editable: true }), f(404, 'not_found'))).toBe(false);
  for (const other of [f(0, 'offline', true), f(429, 'rate_limited'), f(500, 'server_error'), f(403, 'x')]) expect(managedByRefusal(me(), other)).toBe(false);
  // every other refusal is said in words
  expect(writeRefusal(f(0, 'offline', true))).toEqual({ key: 'noConnection' });
  expect(writeRefusal(f(429, 'rate_limited', false, 300))).toEqual({ key: 'slowDown', vars: { min: 5 } });
  expect(writeRefusal(f(503, 'busy'))).toEqual({ key: 'tryLater' });
  expect(writeRefusal(f(500, 'server_error'))).toEqual({ key: 'tryLater' });
  expect(writeRefusal(f(409, 'request_reused'))).toEqual({ key: 'failedAction' });
  for (const k of ['consentNotSavedNo', 'consentNotSavedYes', 'consentChoose', 'consentAllUnits'] as Key[]) expect(WORDS[k], k).toBeTruthy();
});

test('dom.h() sets only attributes of an allow list (nothing that navigates, loads or runs code, in any case of letters)', () => {
  for (const ok of ['type', 'id', 'for', 'role', 'dir', 'lang', 'tabindex', 'inputmode', 'autocomplete', 'maxlength', 'pattern', 'required', 'disabled',
    'readonly', 'novalidate', 'aria-label', 'aria-describedby', 'data-action', 'data-small-ok',
    'value', 'selected', 'rows']) expect(attrAllowed(ok), ok).toBe(true);  // RELEASE-2690-TRAIN: the inquiries tab's picker and text boxes
  for (const bad of ['href', 'src', 'style', 'onclick', 'ONCLICK', 'Onload', 'srcdoc', 'action', 'formaction', 'xlink:href', 'srcset', 'poster', 'data',
    'data-', 'aria-', 'DATA-X', 'class', 'background']) expect(attrAllowed(bad), bad).toBe(false);
  // every attribute the page itself sets passes
  for (const f of walk(RES)) {
    for (const m of code(f).matchAll(/attrs:\s*\{([^}]*)\}/g)) {
      for (const k of `,${m[1]}`.matchAll(/,\s*'?([A-Za-z][A-Za-z0-9:-]*)'?\s*:/g)) expect(attrAllowed(k[1]), `${path.relative(RES, f)}: ${k[1]}`).toBe(true);
    }
  }
});

// ---------------------------------------------------------------- the section registry: messages / inquiries / payments add their screens

const sec = (id: string, order: number, feature: string | null, available?: (m: Me) => boolean): Section => ({
  id, order, feature, label: { he: id, en: id }, icon: 'M0 0', ...(available ? { available } : {}), render: () => null as unknown as Node,
});

test('tabs: a switched-off feature has no tab, a section may switch itself off for the building, at most five, settings last', () => {
  const home = sec('home', 0, null);
  const settings = sec('settings', 1000, null);
  expect(MAX_TABS).toBe(5);
  expect(tabsFor(me(), [settings, home]).map((s) => s.id)).toEqual(['home', 'settings']);
  const inq = sec('inquiries', 20, 'inquiries');
  const pay = sec('payments', 30, 'payments', (m) => m.cards.some((c) => c.role !== 'business'));
  expect(tabsFor(me({ features: [] }), [home, inq, pay, settings]).map((s) => s.id)).toEqual(['home', 'settings']);
  expect(tabsFor(me({ features: ['inquiries', 'payments'] }), [home, inq, pay, settings]).map((s) => s.id)).toEqual(['home', 'inquiries', 'payments', 'settings']);
  expect(tabsFor(me({ features: ['inquiries', 'payments'], cards: [{ ...me().cards[0], role: 'business' }] }), [home, inq, pay, settings]).map((s) => s.id))
    .toEqual(['home', 'inquiries', 'settings']);
  const many = [home, settings, ...[10, 20, 30, 40, 50, 60].map((o) => sec(`s${o}`, o, null))];
  const tabs = tabsFor(me(), many).map((s) => s.id);
  expect(tabs).toEqual(['home', 's10', 's20', 's30', 'settings']);
  expect(tabsFor(null, [home, inq, settings]).map((s) => s.id)).toEqual(['home', 'settings']);
  // a broken `available` never breaks the bar: that section is simply absent
  expect(tabsFor(me(), [home, sec('bad', 5, null, () => { throw new Error('x'); }), settings]).map((s) => s.id)).toEqual(['home', 'settings']);
});

test('home parts follow the same rule (the messages feed of row MSG is a home part)', () => {
  const part = (id: string, order: number, feature: string | null): HomePart => ({ id, order, feature, render: () => null });
  expect(partsFor(me({ features: ['messages'] }), [part('pay', 20, 'payments'), part('feed', 10, 'messages')]).map((p) => p.id)).toEqual(['feed']);
  expect(partsFor(null, [part('feed', 10, 'messages')])).toEqual([]);
});

test('the page registers its own two sections, home and settings, through the registry like every later row', async () => {
  const reg = await import('../src/resident/registry');
  await import('../src/resident/sections');
  const ids = reg.sections().map((s) => s.id);
  expect(ids).toContain('home');
  expect(ids).toContain('settings');
  expect(new Set(ids).size).toBe(ids.length);
  const list = readFileSync(path.join(RES, 'sections.ts'), 'utf8');
  expect(code(path.join(RES, 'sections.ts')).trim().split('\n').every((l) => /^import '\.\/[a-z-]+';$/.test(l.trim()))).toBe(true);
  expect(list).toContain("import './section-home';");
  // the page's own home cards are home parts too, before any content part (a feed of a later row starts at order 10)
  // RELEASE-2690-TRAIN: row MSG's messages feed is the first content part
  // TENANTS-PRIVACY-ON-BEHALF (owner M1): the page's own notice of a request the management recorded on the resident's behalf
  // RESIDENT-BILLS-UI-2800: the electricity and water bills, drawn before the messages (the list is in the order the parts were registered)
  // DOCUMENTS-APP-2820: the building's documents, a part of home (section-home.ts imports them: an open document stands in home's place)
  expect(reg.homeParts().map((p) => [p.id, p.order])).toEqual([['documents-new', 6], ['documents-all', 30], ['update', 1], ['new-device', 2], ['consent', 3], ['privacy-behalf', 4], ['messages', 10], ['bills', 5]]);
  expect(partsFor(me({ features: ['bills', 'messages'] }), reg.homeParts().filter((p) => p.order >= 5)).map((p) => p.id)).toEqual(['bills', 'messages']);
  // RELEASE-2690-TRAIN: row LINK's download page is the entry page of /<prefix>/d - it registers itself through the same list
  // (RESIDENT-BILLS-UI-2800: the registration alone is in the page's first load; the download page is a part of its own)
  expect(list).toContain("import './section-download';");
  expect(reg.entryPage('d')).not.toBeNull();
});

test('an entry page answers /<prefix>/d (row LINK: the download page); a later registration of the same route replaces it', async () => {
  const reg = await import('../src/resident/registry');
  const seen: EntryCtx[] = [];
  const page = (tag: string): EntryPage => ({ route: 'd', render: (ctx) => { seen.push(ctx); return tag as unknown as Node; } });
  reg.registerEntryPage(page('first'));
  reg.registerEntryPage(page('second'));
  const ctx: EntryCtx = { lang: 'he', link: LINK, face: null, continueToApp: () => undefined };
  expect(reg.entryPage('d')?.render(ctx)).toBe('second');
  expect(seen).toEqual([ctx]);
  // the sections reach the network through the gate client only: it is the sections' API as it stands
  const api: SectionApi = new GateClient({ prefix: 'home', fetch: (() => Promise.reject(new Error('unused'))) as typeof fetch, link: () => LINK });
  await expect(api.get('../v1/x')).rejects.toThrow();
});

// ---------------------------------------------------------------- repository guards: two bundles, no shared module (T9, security design section 8)

test('the residents\' page imports nothing outside src/resident, and nothing outside it imports the page', () => {
  const files = walk(RES);
  expect(files.length).toBeGreaterThan(8);
  // RELEASE-2690-TRAIN (the lead's decision): the one exception is a TYPE import of the gate's generated answers, so tsc compares the page
  // with the gate (FE2-14: a generated family is imported by its client). A type import is erased at build - the bundle test below still
  // proves the page's bundle holds src/resident files alone. Only `import type`, only that module, only in api.ts.
  const GATE_TYPES = '../api/generated/wire-tenants-resident';
  for (const f of files) {
    const text = readFileSync(f, 'utf8');
    const typeOnly = [...text.matchAll(/^import type \{[^}]*\} from '([^']+)';$/gm)].map((m) => m[1]);
    for (const spec of importsOf(text)) {
      if (spec === GATE_TYPES) {
        expect(path.basename(f), `${path.relative(SRC, f)} imports ${spec}`).toBe('api.ts');
        expect(typeOnly, `${path.relative(SRC, f)}: ${spec} only as \`import type\``).toContain(spec);
        expect(importsOf(text).filter((s) => s === spec).length, `${path.relative(SRC, f)}: one import of ${spec}`).toBe(1);
        continue;
      }
      expect(spec.startsWith('./'), `${path.relative(SRC, f)} imports ${spec}`).toBe(true);
      const target = path.resolve(path.dirname(f), spec);
      expect(target.startsWith(RES + path.sep), `${path.relative(SRC, f)} imports ${spec}`).toBe(true);
    }
  }
  // an import is resolved from its file (a module of another area may well be called `resident`, e.g. calendars/resident.ts)
  const reaches = (from: string, spec: string): boolean => {
    if (!spec.startsWith('.')) return false; // a package
    const target = path.resolve(path.dirname(from), spec);
    return target === RES || target.startsWith(RES + path.sep);
  };
  const outside = walk(SRC).filter((f) => !f.startsWith(RES + path.sep));
  for (const f of outside) {
    const src = readFileSync(f, 'utf8');
    const bad = importsOf(src).filter((s) => reaches(f, s));
    expect(bad, path.relative(SRC, f)).toEqual([]);
    for (const m of src.matchAll(/import\.meta\.glob\(([^)]*)\)/g)) expect(m[1], path.relative(SRC, f)).not.toMatch(/(^|[/'"`])resident\//);
  }
});

test('the resident bundle, built by esbuild from its entry, reaches only src/resident files (and the operator entry never reaches them)', async () => {
  // TEST-LOAD-SENSITIVE-2820: no page and nothing to wait for - two builds, one of them of the whole operator app. That is the work of a processor,
  // and on a loaded machine it took more than the 30 s of a test. The packages are out of the operator's graph (below), and the rest has its own time.
  test.setTimeout(180_000);
  const esbuild = createRequire(path.join(FRONTEND, 'package.json'))('esbuild') as typeof import('esbuild');
  const build = async (entry: string, packages: 'bundle' | 'external') => (await esbuild.build({
    packages,
    entryPoints: [entry], bundle: true, write: false, metafile: true, format: 'esm', splitting: true, outdir: path.join(HERE, '.esbuild-resident'),
    logLevel: 'silent', loader: { '.css': 'text', '.svg': 'text', '.png': 'dataurl', '.txt': 'text', '.json': 'json' },
    // Vite-only imports (`x.css?url`, `y.txt?raw`) and binary files are not modules of either bundle: left out of the graph
    plugins: [{ name: 'vite-only', setup(b) { b.onResolve({ filter: /\?|\.(woff2?|ttf|glb|jpe?g|webp)$/ }, (a) => ({ path: a.path, external: true })); } }],
  })).metafile;
  const res = await build(path.join(RES, 'main.ts'), 'bundle'); // with the packages: the residents' page may not reach one of them either
  const inputs = Object.keys(res.inputs).map((p) => path.resolve(FRONTEND, p));
  expect(inputs.length).toBeGreaterThan(5);
  for (const p of inputs) expect(p.startsWith(RES + path.sep), path.relative(FRONTEND, p)).toBe(true);
  const html = readFileSync(path.join(FRONTEND, 'index.html'), 'utf8');
  const entry = /<script[^>]+type="module"[^>]+src="\.?\/?([^"]+)"/.exec(html)?.[1];
  expect(entry, 'the operator entry of index.html').toBeTruthy();
  const op = await build(path.join(FRONTEND, entry!), 'external'); // a package never imports a file of ours, so the graph of our files is the whole answer
  const reached = Object.keys(op.inputs).filter((p) => p.replace(/\\/g, '/').includes('src/resident/'));
  expect(Object.keys(op.inputs).length, 'the graph of the operator app was read').toBeGreaterThan(500);
  expect(reached).toEqual([]);
});

test('the page speaks only to the gate: no operator path, one fetch door, no cookie, no stored credential, no worker, no push, no raw HTML', () => {
  for (const f of walk(RES)) {
    const rel = path.relative(RES, f);
    const src = code(f);
    expect(src, rel).not.toMatch(/api\/v1|\/auth\/|hassio|ingress|WebSocket|EventSource|XMLHttpRequest|sendBeacon/);
    expect(src, rel).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|document\.write|unsafeHTML|new Function|eval\(/);
    expect(src, rel).not.toMatch(/setAttribute\(\s*['"]style['"]|\.style\.cssText|createElement\(['"]style['"]\)/);
    expect(src, rel).not.toMatch(/document\.cookie|serviceWorker|PushManager|Notification\b|indexedDB|caches\./);
    expect(src, rel).not.toMatch(/['"`]he-IL['"`]/);
    if (rel !== 'api.ts') expect(src, rel).not.toMatch(/\bfetch\(/);
    if (rel !== 'store.ts' && rel !== 'main.ts') expect(src, rel).not.toMatch(/localStorage|sessionStorage/);
    // no link is built from anything a person wrote - except the management's privacy notice, in dom.ts `noticeLink` alone, from a checked
    // https address (TENANTS-PRIVACY-NOTICE-LINK-2730; tests/unit-resident-notice-link-2730.spec.ts)
    if (rel !== 'dom.ts') expect(src, rel).not.toMatch(/createElement\(['"]a['"]\)|h\(['"]a['"]|\.href\s*=/);
    // the device credential is the gate's HttpOnly cookie (browser) or stays in the app (Android) - never here; the only uses of the word
    // are fetch's own `credentials` option, in api.ts alone: 'same-origin' for the gate client, 'omit' for the public door of the
    // download page (RELEASE-2690-TRAIN, the lead's decision)
    const words = rel === 'api.ts' ? src.replace(/credentials: '(?:same-origin|omit)'/g, '') : src;
    expect(words, rel).not.toMatch(/credential/i);
  }
});

// The page's Hebrew (RELEASE-2690-TRAIN, the lead's decision). Why a guard at all: the English report skips src/resident as a public page,
// so this test is what keeps every Hebrew word of the page with its English twin. The rule: a Hebrew word lives in text.ts, or in a
// `{ he: '...', en: '...' }` pair (single or double quotes) whose English side is not empty and holds no Hebrew - the sections that
// register themselves (inquiries, messages, payments, the download page) keep their words next to their code, each pair checked here.
// Hebrew anywhere else fails: in a template, an innerHTML, a template literal, a lone string or a pair that misses its English.
const HEBREW = /[֐-׿]/;
const QUOTED = String.raw`'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"`;
const HE_EN_PAIR = new RegExp(String.raw`\{\s*he:\s*(${QUOTED})\s*,\s*en:\s*(${QUOTED})\s*\}`, 'g');

test('every Hebrew word of the page lives in text.ts or in a { he, en } pair with its English (the English report skips src/resident)', () => {
  let pairs = 0;
  for (const f of walk(RES).filter((x) => path.basename(x) !== 'text.ts')) {
    const rel = path.relative(RES, f);
    const src = code(f);
    for (const m of src.matchAll(HE_EN_PAIR)) {
      if (!HEBREW.test(m[1])) continue;
      pairs++;
      const en = m[2].slice(1, -1);
      expect(en.trim(), `${rel}: ${m[1]} has no English`).not.toBe('');
      expect(HEBREW.test(en), `${rel}: the English of ${m[1]} holds Hebrew`).toBe(false);
    }
    const left = src.replace(HE_EN_PAIR, '{}').split('\n').filter((l) => HEBREW.test(l)).map((l) => l.trim().slice(0, 100));
    expect(left, rel).toEqual([]);
  }
  expect(pairs, 'the sections\' words are read as pairs').toBeGreaterThan(100);
  // the checker itself: a pair passes; a template literal, a lone string, an empty or Hebrew English side do not
  const probe = (s: string) => s.replace(HE_EN_PAIR, (m: string, _he: string, en: string) => (en.slice(1, -1).trim() && !HEBREW.test(en) ? '{}' : m));
  expect(HEBREW.test(probe(`x = { he: 'שלום', en: 'Hello' }; y = { he: "צ'ק", en: 'Cheque' };`))).toBe(false);
  for (const bad of ['x = `שלום`;', "x = 'שלום';", "x = { he: 'שלום', en: '' };", "x = { he: 'שלום', en: 'שלום' };", 'el.innerHTML = "<b>שלום</b>";'])
    expect(HEBREW.test(probe(bad)), bad).toBe(true);
});

test('the resident build writes only where its command says (--outDir), never to a folder named by an environment variable', () => {
  const cfg = code(path.join(FRONTEND, 'vite.resident.config.ts'));
  expect(cfg).not.toMatch(/process\.env/);
  expect(cfg).toMatch(/outDir:\s*'dist-resident'/);
});

test('resident.html: phone-sized (safe areas), no inline script or style, no manifest, no referrer; styles have safe areas and declared tokens (tokens.css)', () => {
  const html = readFileSync(path.join(FRONTEND, 'resident.html'), 'utf8');
  expect(html).toMatch(/<meta name="viewport" content="[^"]*viewport-fit=cover/);
  expect(html).toContain('<meta name="referrer" content="no-referrer" />');
  expect(html).not.toMatch(/<style|\sstyle=|\son[a-z]+=|<script>(?!<\/script>)|rel="manifest"|apple-mobile-web-app-capable/i);
  expect(html).toMatch(/<script type="module" src="\.\/src\/resident\/main\.ts"><\/script>/);
  expect(html).toContain('id="arx-resident-root"');
  const css = readFileSync(path.join(RES, 'styles.css'), 'utf8');
  const tokens = readFileSync(path.join(RES, 'tokens.css'), 'utf8');
  for (const edge of ['top', 'bottom', 'left', 'right']) expect(css, edge).toContain(`env(safe-area-inset-${edge}`);
  expect(css).toMatch(/100dvh/);
  for (const sheet of [css, tokens]) expect(sheet).not.toMatch(/@import|@font-face|url\(\s*['"]?(https?:|\/\/|data:)/i);
  // the token file only defines (one :root and its dark twin); the stylesheet reads every colour through a token
  expect(tokens.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media \(prefers-color-scheme: dark\)/g, '').match(/[^{}]+\{/g)?.map((x) => x.trim())).toEqual([':root {', '{', ':root {']);
  expect(css.replace(/\/\*[\s\S]*?\*\//g, '')).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/);
  const declared = new Set([...`${tokens}\n${css}`.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
  const used = [...css.matchAll(/var\((--[a-z0-9-]+)/g)].map((m) => m[1]);
  expect(used.filter((v) => !declared.has(v))).toEqual([]);
  for (const f of walk(RES)) for (const m of code(f).matchAll(/var\((--[a-z0-9-]+)/g)) expect(declared.has(m[1]), `${path.relative(RES, f)}: ${m[1]}`).toBe(true);
});

test('the build: its own entry and its own output folder; the operator build never takes resident.html; the add-on image carries it', () => {
  const cfg = readFileSync(path.join(FRONTEND, 'vite.resident.config.ts'), 'utf8');
  expect(cfg).toMatch(/base:\s*'\.\/'/);
  expect(cfg).toMatch(/'resident\.html'/);
  expect(cfg).toMatch(/dist-resident/);
  expect(cfg).toMatch(/assetsInlineLimit:\s*0/);
  expect(cfg).toMatch(/modulePreload:\s*false/);
  expect(cfg).not.toMatch(/['"]index\.html['"]\s*[,}]|['"]public-ticket\.html['"]/);
  expect(readFileSync(path.join(FRONTEND, 'vite.config.ts'), 'utf8')).not.toMatch(/resident/);
  expect(readFileSync(path.join(FRONTEND, 'vite.public.config.ts'), 'utf8')).not.toMatch(/resident/);
  const pkg = JSON.parse(readFileSync(path.join(FRONTEND, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
  expect(pkg.scripts['build:resident']).toBe('vite build -c vite.resident.config.ts');
  expect(pkg.scripts['build:resident:addon']).toBe('vite build -c vite.resident.config.ts --outDir ../smplwise_vms/www-resident --emptyOutDir');
  expect(pkg.scripts['build:addon']).toContain('vite build -c vite.resident.config.ts --outDir ../smplwise_vms/www-resident --emptyOutDir');
  const docker = readFileSync(path.join(REPO, 'smplwise_vms', 'Dockerfile'), 'utf8');
  expect(docker).toMatch(/^COPY www-resident \/app\/www-resident$/m);
  expect(existsSync(path.join(REPO, 'smplwise_vms', 'www', 'resident.html'))).toBe(false);
  expect(existsSync(path.join(REPO, 'smplwise_vms', 'www-resident'))).toBe(true); // tracked, so the image's COPY always finds it
  expect(readFileSync(path.join(REPO, '.gitignore'), 'utf8')).toMatch(/^dist-resident\/$/m);
});

/** The gate's asset name rule (services/tenants/gate_app.py `_ASSET`). */
const GATE_ASSET = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,110}[-.][A-Za-z0-9_-]{8,}\.[a-z0-9]{1,8}$/;

test('a built resident bundle: index.html names only its own assets, every name passes the gate, no operator module, the entry within 45 KiB gzip', () => {
  const dir = [process.env.SW_RESIDENT_BUNDLE, path.join(REPO, 'smplwise_vms', 'www-resident'), path.join(FRONTEND, 'dist-resident')]
    .find((d) => d && existsSync(path.join(d, 'index.html')));
  test.skip(!dir, 'not built here (npm run build:resident)');
  const html = readFileSync(path.join(dir!, 'index.html'), 'utf8');
  expect(html).not.toMatch(/<style|style=|<script>(?!<\/script>)|<script(?![^>]*src=)/i);
  for (const m of html.matchAll(/(?:src|href)="([^"]+)"/g)) expect(m[1], m[1]).toMatch(/^\.\/assets\/[^/]+$/);
  const named = new Set([...html.matchAll(/(?:src|href)="\.\/assets\/([^"]+)"/g)].map((m) => m[1]));
  const gz: Record<string, number> = {};
  for (const f of readdirSync(path.join(dir!, 'assets'))) {
    expect(f, f).toMatch(GATE_ASSET);
    const body = readFileSync(path.join(dir!, 'assets', f));
    if (/\.(js|css)$/.test(f)) gz[f] = gzipSync(body).length;
    const s = body.toString('utf8');
    expect(s, f).not.toMatch(/customElements\.define\(\s*["']sw-|\/api\/v1\/|sourceMappingURL/);
  }
  // TENANTS-COMMITTEE-MODE-2740 (owner question 4, decision a): what index.html loads - the page's entry - keeps the page's cap; committee
  // mode is a part of its own (src/resident/committee-mode.ts), loaded only on a member's phone: one part at most 12 KiB, all committee
  // parts together at most 16 KiB (CR-TENANTS-1B-2740 section 8). TENANTS-RESIDENT-LANG-AR-RU-2750: the Arabic and the Russian pack are
  // parts of their own too, loaded only when the resident picks the language (their ceiling: unit-resident-lang-2750); nothing else
  const entry = Object.entries(gz).filter(([f]) => named.has(f)).reduce((n, [, b]) => n + b, 0);
  // RELEASE-2750-TRAIN (its question 6, a): 44 KiB (45,056 B). The 2.75 committee rows' page side (the picked building and the photo's
  // bytes in the gate client, the frame's header and the tab's leave) and REDRAW's listener relay in dom.ts (every part's `h` uses it, so
  // it is in the entry): 43,024 at the dry run's a65a084e5, 16 over 42 KiB - small and needed; the margin is for 2.76. Before: 42 KiB
  // (RELEASE-2690-TRAIN: join codes, privacy and the paid note, 41,280 at c1785102f).
  // RELEASE-2790-TRAIN: 45 KiB (46,080 B). UNIT-TYPES-2780 lets the administrator name what a unit is, and the page says that word instead of
  // a fixed one: 45,072 at bd6af01dc, 16 over 44 KiB - small and needed. The bills of 2.80 come as a part of their own.
  expect(entry).toBeLessThanOrEqual(45 * 1024);
  const packs = Object.keys(gz).filter((f) => !named.has(f) && /^lang-(ar|ru)-[A-Za-z0-9_-]{8,}\.js$/.test(f));
  // RESIDENT-BILLS-UI-2800: the bills (loaded only for a person who has some) and the download page (loaded only at /<prefix>/d) are parts
  // of their own as well, each with its own ceiling; what the download page left behind in the entry is room for the page's own screens
  // DOCUMENTS-APP-2820: the documents' screens, loaded only for a person who has some
  // BILL-PAID-AMOUNT-2830, BILL-CREDIT-NEXT-2830, RESIDENT-VIEW-SUMS-2830: the bills say a part that was received, a credit and a payment that was taken back: 10,482 B at
  // 9c1e58e3c2, 242 over 10 KiB, and about 135 more for the rule of these lines as a function of its own. No word and no rule of the part is unused.
  const OWN: Record<string, number> = { bills: 11 * 1024, 'download-page': 8 * 1024, documents: 5 * 1024 };
  const ownOf = (f: string) => Object.keys(OWN).find((n) => new RegExp(`^${n}-[A-Za-z0-9_-]{8}\\.js$`).test(f));
  const own = Object.keys(gz).filter((f) => !named.has(f) && ownOf(f));
  expect(new Set(own.map(ownOf)).size, 'one file for each').toBe(own.length);
  for (const f of own) expect(gz[f], f).toBeLessThanOrEqual(OWN[ownOf(f)!]);
  const parts = Object.keys(gz).filter((f) => !named.has(f) && !packs.includes(f) && !own.includes(f));
  for (const f of parts) {
    expect(f, 'a part outside the entry is a committee part or a language pack').toMatch(/^committee-[a-z-]+-[A-Za-z0-9_-]{8,}\.js$/);
    expect(gz[f], f).toBeLessThanOrEqual(12 * 1024);
  }
  // Owner decision 2026-12-20 (RELEASE-2750-TRAIN question 10, a): all committee parts together at most 18 KiB (18,432 B), one part still
  // 12 KiB. Measured in the 2.75 train: committee-mode 10,708 + committee-schedules 6,475 = 17,183 B gzip (PICKER, PHOTOS and REDRAW grow
  // committee-mode; SCHEDULES-UI adds a part of its own). Before: 16 KiB (CR-TENANTS-1B-2740 section 8, where the decision is recorded).
  expect(parts.reduce((n, f) => n + gz[f], 0)).toBeLessThanOrEqual(18 * 1024);
  expect(readdirSync(dir!).sort()).toEqual(['assets', 'index.html']);
});

test('a built operator bundle (when present) carries nothing of the residents\' page', () => {
  const dir = [path.join(REPO, 'smplwise_vms', 'www'), path.join(FRONTEND, 'dist')].find((d) => existsSync(path.join(d, 'index.html')));
  test.skip(!dir, 'no operator build here');
  expect(existsSync(path.join(dir!, 'resident.html'))).toBe(false);
  for (const f of readdirSync(path.join(dir!, 'assets')).filter((x) => x.endsWith('.js'))) {
    expect(readFileSync(path.join(dir!, 'assets', f), 'utf8').includes('arx-resident-root'), f).toBe(false);
  }
});

// ---------------------------------------------------------------- the place rule (2.72 train review: own keys only)
test('fill puts a value only into a place of its own key; an inherited name such as constructor stays a place', () => {
  expect(fill('{a} and {b}', { a: 1 })).toBe('1 and {b}');
  expect(fill('{constructor} {toString} {__proto__}', {})).toBe('{constructor} {toString} {__proto__}');
  expect(fill('{n}', { n: '{n}' })).toBe('{n}');
});

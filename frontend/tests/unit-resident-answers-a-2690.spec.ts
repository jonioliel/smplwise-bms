import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ANSWER_GRACE_MS, DEFAULT_TIMEOUTS, GateClient, failureOf, timeoutsOf } from '../src/resident/api';
import { LOGO_NAME_RE, logoAddress } from '../src/resident/base';
import { pairRefusal, tooSlow, writeRefusal } from '../src/resident/flow';
import { SW_SYMBOL_D, SW_WORDMARK_D } from '../src/resident/logo';
import { SavedState } from '../src/resident/store';
import { WORDS } from '../src/resident/text';
import { text as downloadText } from '../src/resident/download-page';

// TENANTS-ANSWERS-A-2690 (the owner's answers of 16.12): the residents' page side - the gate's timeouts (Q57), the first screen's name
// and logos (Q34 / Q35) and the app's name (Q61). Node only.
//   npx playwright test -c playwright.unit.config.ts tests/unit-resident-answers-a-2690.spec.ts

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND = path.resolve(HERE, '..');
const REPO = path.resolve(FRONTEND, '..');
const LINK = 'AbCdEfGhIjKlMnOpQrStUvWxYz012345';

test('Q57: the timeouts the gate sends are read within the settings ranges, else the page keeps its own', () => {
  expect(DEFAULT_TIMEOUTS).toEqual({ request_ms: 3000, slow_ms: 1500, upload_ms: 30000 });
  expect(timeoutsOf({ request_ms: 6000, slow_ms: 3000, upload_ms: 60000 })).toEqual({ request_ms: 6000, slow_ms: 3000, upload_ms: 60000 });
  expect(timeoutsOf({ request_ms: 999, slow_ms: 1500, upload_ms: 30000 })).toBeNull();
  expect(timeoutsOf({ request_ms: 3000, slow_ms: 1500, upload_ms: 121000 })).toBeNull();
  expect(timeoutsOf({ request_ms: 3000.5, slow_ms: 1500, upload_ms: 30000 })).toBeNull();
  expect(timeoutsOf({ request_ms: 3000 })).toBeNull();
  expect(timeoutsOf(null)).toBeNull();
  const api = new GateClient({ prefix: 'home', fetch: (async () => new Response('{}')) as unknown as typeof fetch, link: () => LINK });
  expect(api.answerWaitMs).toBe(3000 + ANSWER_GRACE_MS);
  api.useTimeouts({ request_ms: 6000, slow_ms: 3000, upload_ms: 60000 });
  expect(api.answerWaitMs).toBe(6000 + ANSWER_GRACE_MS);
  api.useTimeouts({ request_ms: 'x' });
  expect(api.answerWaitMs).toBe(6000 + ANSWER_GRACE_MS);
});

test('Q57: a request the gate does not answer in time stops, and the page says the network is slow (not "offline")', async () => {
  let aborted = false;
  const hang = ((_url: string, init: RequestInit = {}) => new Promise<Response>((_resolve, reject) => {
    init.signal?.addEventListener('abort', () => { aborted = true; reject(new DOMException('aborted', 'AbortError')); });
  })) as unknown as typeof fetch;
  const api = new GateClient({ prefix: 'home', fetch: hang, link: () => LINK, answerGraceMs: 0 });
  api.useTimeouts({ request_ms: 1000, slow_ms: 1000, upload_ms: 10000 });
  const started = Date.now();
  const r = await api.building();
  expect(aborted).toBe(true);
  expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  expect(r.ok).toBe(false);
  expect(!r.ok && r.failure).toMatchObject({ status: 0, code: 'timeout', offline: false });
  expect(!r.ok && pairRefusal(r.failure)).toEqual({ key: 'tooSlow' });
  expect(!r.ok && writeRefusal(r.failure)).toEqual({ key: 'tooSlow' });
  // the gate's own 408 (it stopped waiting for the body) is worded the same
  expect(tooSlow(failureOf(408, { code: 'request_timeout' }))).toBe(true);
  expect(writeRefusal(failureOf(408, { code: 'request_timeout' }))).toEqual({ key: 'tooSlow' });
  expect(WORDS.tooSlow.he).toMatch(/איטית/);
  expect(WORDS.tooSlow.en).toMatch(/slow/);
});

test('Q57: an answer in time is read as before (the wait is cleared, no abort)', async () => {
  let signal: AbortSignal | undefined;
  const fast = (async (_url: string, init: RequestInit = {}) => {
    signal = init.signal ?? undefined;
    return new Response(JSON.stringify({ building: 'B', organization: '', kind: 'residential', lang: 'he' }), { status: 200 });
  }) as unknown as typeof fetch;
  const api = new GateClient({ prefix: 'home', fetch: fast, link: () => LINK, answerGraceMs: 0 });
  const r = await api.building();
  expect(r.ok && r.value.building).toBe('B');
  expect(signal?.aborted).toBe(false);
});

test('Q35: the developer logo is loaded only from the gate\'s own logo route, by a stamped file name', () => {
  expect(logoAddress('home', '0123456789abcdef.png')).toBe('/home/logo/0123456789abcdef.png');
  expect(logoAddress('home', '0123456789abcdef.svg')).toBe('/home/logo/0123456789abcdef.svg');
  for (const bad of ['../x.png', '0123456789abcdef.gif', 'https://evil.example/x.png', '0123456789ABCDEF.png', '', null, undefined]) {
    expect(logoAddress('home', bad as string | null)).toBeNull();
  }
  expect(logoAddress('../x', '0123456789abcdef.png')).toBeNull();
  expect(LOGO_NAME_RE.test('0123456789abcdef.png')).toBe(true);
  const dom = readFileSync(path.join(FRONTEND, 'src', 'resident', 'dom.ts'), 'utf8');
  expect(dom).toMatch(/LOGO_ADDRESS_RE\.test\(address\)/);
});

test('Q35: our logo on the page is the approved artwork (the copy in src/resident equals design/sw-logo-art.ts)', () => {
  const art = readFileSync(path.join(FRONTEND, 'src', 'design', 'sw-logo-art.ts'), 'utf8');
  expect(art).toContain(`const SYMBOL_D = '${SW_SYMBOL_D}';`);
  expect(art).toContain(`const WORDMARK_D = '${SW_WORDMARK_D}';`);
  expect(art).toMatch(/horizontal: \{ w: 1369, h: 217, symbol: \[0, 0, 1\], wordmark: \[514, 11, 1\] \}/);
});

test('Q34 / Q35 / Q57: a saved face keeps the page name, the logos and the timeouts only in the gate\'s own shapes', () => {
  const map = new Map<string, string>();
  const st = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k) };
  const s = new SavedState(st);
  s.patch({
    link: LINK,
    face: {
      building: 'B', organization: 'O', kind: 'residential', lang: 'he', page_name: 'הבית שלנו', show_site_name: true,
      logos: { ours: false, developer: '0123456789abcdef.png' }, timeouts: { request_ms: 4000, slow_ms: 2000, upload_ms: 40000 },
    },
  });
  expect(new SavedState(st).read().face).toEqual({
    building: 'B', organization: 'O', kind: 'residential', lang: 'he', page_name: 'הבית שלנו', show_site_name: true,
    logos: { ours: false, developer: '0123456789abcdef.png' }, timeouts: { request_ms: 4000, slow_ms: 2000, upload_ms: 40000 },
  });
  const raw = JSON.parse([...map.values()][0]) as { face: Record<string, unknown> };
  raw.face.logos = { ours: true, developer: 'https://evil.example/x.png' };
  raw.face.timeouts = { request_ms: 1 };
  map.set([...map.keys()][0], JSON.stringify(raw));
  const face = new SavedState(st).read().face;
  expect(face?.logos).toEqual({ ours: true, developer: null });
  expect(face?.timeouts).toBeUndefined();
});

test('Q34: the page name falls back to "הבניין שלי"; Q61: the app is "SmplWise Resident" in both languages', () => {
  expect(WORDS.appName).toEqual({ he: 'הבניין שלי', en: 'My Building' });
  expect(downloadText('he', 'title')).toBe('SmplWise Resident');
  expect(downloadText('en', 'title')).toBe('SmplWise Resident');
  const res = path.join(REPO, 'mobile', 'android-shell', 'app', 'src', 'resident', 'res');
  expect(readFileSync(path.join(res, 'values', 'strings.xml'), 'utf8')).toMatch(/<string name="resident_app_name" translatable="false">SmplWise Resident<\/string>/);
  expect(readFileSync(path.join(res, 'values-en', 'strings.xml'), 'utf8')).not.toMatch(/resident_app_name/);
  const gradle = readFileSync(path.join(REPO, 'mobile', 'android-shell', 'app', 'build.gradle.kts'), 'utf8');
  expect(gradle).toMatch(/applicationId = "com\.smplwise\.resident"/); // the package id is untouched (Q61: the name only)
});

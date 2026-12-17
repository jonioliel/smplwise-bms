import { test, expect } from '@playwright/test';
import { audienceBody, cardBody, cardInviteState, formatBytes, linkInUrl, pageOf, qrPath, readPreview, REASON_ORDER, shaGroups, siteOf, type PreviewLike } from '../src/tenants/invite-logic';
import {
  chooseLang, detectPlatform, gateBase, handoffUrl, linkFromHash, offerOf, offerStale, OFFER_REFRESH_MS, probeFile, residentsPageUrl, siteHost, text, textTable,
  TEXT_KEYS, APP_PACKAGE,
} from '../src/resident/download-page';
import { publicFetch } from '../src/resident/api';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// TENANTS-LINK-2690: the pure rules of the app-link screens (src/tenants/invite-logic.ts) and of the residents' download page
// (src/resident/download-page.ts).
//   npx playwright test -c playwright.unit.config.ts tests/unit-tenants-link-2690.spec.ts
// Invented sample data only (the link values are made up; no real site).

const HERE = path.dirname(fileURLToPath(import.meta.url));
const LINK = 'AbCdEfGhIjKlMnOpQrStUvWxYz012345';
const SHA = 'a'.repeat(64);

test('the audience body: a building, one floor, one apartment, one card', () => {
  expect(audienceBody({ scope: 'building', buildingId: 'b1', floorId: 'f1', unitId: 'u1', again: true })).toEqual({ building_id: 'b1', again: true });
  expect(audienceBody({ scope: 'floor', buildingId: 'b1', floorId: 'f1', again: false })).toEqual({ building_id: 'b1', floor_ids: ['f1'], again: false });
  expect(audienceBody({ scope: 'unit', buildingId: 'b1', floorId: 'f1', unitId: 'u1', again: true })).toEqual({ building_id: 'b1', unit_ids: ['u1'], again: true });
  expect(audienceBody({ scope: 'unit', buildingId: 'b1', again: true })).toEqual({ building_id: 'b1', again: true });
  expect(cardBody('c1')).toEqual({ card_id: 'c1', again: true });
});

const P = (over: Partial<PreviewLike> = {}): PreviewLike => ({
  gets: [{ card_id: 'c1', name: 'דנה', unit: '5' }],
  again: [{ card_id: 'c2', name: 'אלי', unit: '9' }],
  cannot: [
    { reason: 'sent_recently', n: 1, people: [{ card_id: 'c4', name: 'רון', unit: '2' }] },
    { reason: 'no_phone', n: 2, people: [{ card_id: 'c3', name: 'נועם', unit: '9' }, { card_id: 'c5', name: 'גל', unit: '1' }] },
  ],
  paired: 3,
  recipients: 2,
  whatsapp: { count: 2, mapped: true, minutes: 2 },
  blockers: [],
  plan: 'p'.repeat(32),
  ...over,
});

test('the preview: three groups, the reasons in a fixed order, a second confirmation for more than one person', () => {
  const r = readPreview(P());
  expect([r.gets, r.again, r.cannot, r.paired, r.recipients]).toEqual([1, 1, 3, 3, 2]);
  expect(r.reasons.map((x) => x.reason)).toEqual(['no_phone', 'sent_recently']);
  expect(r.canSend).toBe(true);
  expect(r.confirm).toBe(true);
  expect(readPreview(P({ recipients: 1, again: [] })).confirm).toBe(false);
  expect(readPreview(P({ blockers: ['gate_off'] })).canSend).toBe(false);
  expect(readPreview(P({ recipients: 0, gets: [], again: [] })).canSend).toBe(false);
});

test('a long group pages inside the dialog', () => {
  const xs = Array.from({ length: 12 }, (_, i) => i);
  expect(pageOf(xs, 1, 5)).toEqual({ items: [0, 1, 2, 3, 4], page: 1, pages: 3 });
  expect(pageOf(xs, 9, 5)).toEqual({ items: [10, 11], page: 3, pages: 3 });
  expect(pageOf([], 1, 5)).toEqual({ items: [], page: 1, pages: 1 });
});

test('the card key: send, send again, paired, no phone', () => {
  const app = (state: string, at: string | null) => ({ app: { state, link_sent_at: at } });
  expect(cardInviteState(app('none', null), true)).toBe('send');
  expect(cardInviteState(app('link_sent', '2026-12-01T10:00:00Z'), true)).toBe('again');
  expect(cardInviteState(app('paired', null), true)).toBe('paired');
  expect(cardInviteState(app('none', null), false)).toBe('no_phone');
});

test('the release line: size and the SHA-256 in groups of eight', () => {
  expect(formatBytes(15 * 1024 * 1024, 'en')).toBe('15.0 MB');
  expect(formatBytes(2048, 'en')).toBe('2 KB');
  expect(shaGroups('0123456789abcdef0123')).toBe('01234567 89abcdef 0123');
});

test('the QR path holds the whole page address and the link stays in the fragment', () => {
  const url = `https://res.example.test/home/d#${LINK}`;
  const q = qrPath(url);
  expect(q.size).toBeGreaterThan(29);
  expect(q.d.startsWith('M')).toBe(true);
  expect(q.d).not.toContain(LINK);
  expect(linkInUrl(url)).toBe(LINK);
  expect(linkInUrl(null)).toBeNull();
});

// ------------------------------------------------------------------------------------------------ the download page

test('the phone is detected from the browser: Android, iPhone, iPad as a Mac with touch, a computer', () => {
  expect(detectPlatform('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36')).toBe('android');
  expect(detectPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1')).toBe('ios');
  expect(detectPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15', 5)).toBe('ios');
  expect(detectPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15', 0)).toBe('other');
  expect(detectPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0')).toBe('other');
  expect(detectPlatform('')).toBe('other');
});

test('the link comes only from the fragment and only in the gate shape', () => {
  expect(linkFromHash(`#${LINK}`)).toBe(LINK);
  expect(linkFromHash(LINK)).toBe(LINK);
  expect(linkFromHash('#short')).toBeNull();
  expect(linkFromHash(`#${LINK}x`)).toBeNull();
  expect(linkFromHash('#' + 'a'.repeat(31) + '<')).toBeNull();
  expect(gateBase('/home/d')).toBe('/home');
  expect(gateBase('/home/d/')).toBe('/home');
  expect(residentsPageUrl('/home', LINK)).toBe(`/home/#${LINK}`);
});

test('"open the app" hands the site and the link to the residents\' app; without it the browser comes back here', () => {
  const u = handoffUrl('https://res.example.test', '/home', LINK);
  expect(u.startsWith('intent://open#Intent;')).toBe(true);
  expect(u).toContain(`package=${APP_PACKAGE};`);
  expect(u).toContain(`S.building=${LINK};`);
  expect(u).toContain(`S.browser_fallback_url=${encodeURIComponent(`https://res.example.test/home/d#${LINK}`)}`);
  expect(u.endsWith(';end')).toBe(true);
});

test('the offer is used only in the exact shape, with a file address on this gate', () => {
  const ok = { available: true, version_code: 3, version_name: '1.0.2', size: 1234, sha256: SHA, filename: 'SmplWiseResident-1.0.2.apk', file: '/home/app/file/Tk_abc-123' };
  expect(offerOf(ok, '/home')).toEqual(ok);
  expect(offerOf({ available: false }, '/home')).toBeNull();
  expect(offerOf({ ...ok, file: 'https://elsewhere.example/x.apk' }, '/home')).toBeNull();
  expect(offerOf({ ...ok, file: '/home/app/file/x?y=1' }, '/home')).toBeNull();
  expect(offerOf({ ...ok, sha256: 'xyz' }, '/home')).toBeNull();
  expect(offerOf({ ...ok, filename: 'evil.exe' }, '/home')).toBeNull();
  expect(offerOf({ ...ok, version_code: 0 }, '/home')).toBeNull();
  expect(offerOf(null, '/home')).toBeNull();
});

test('the page speaks Hebrew and English, the honest first-install steps in both', () => {
  expect(chooseLang('he-IL', undefined)).toBe('he');
  expect(chooseLang('en-US', 'he')).toBe('en');
  expect(chooseLang('fr-FR', 'en')).toBe('en');
  expect(chooseLang(undefined, undefined)).toBe('he');
  for (const l of ['he', 'en'] as const) {
    const t = textTable(l);
    for (const k of TEXT_KEYS) expect(t[k], `${l}.${k}`).toBeTruthy();
  }
  expect(text('en', 'step1')).toContain('harm your device');
  expect(text('en', 'step2')).toContain('only once');
  expect(text('en', 'step3')).toContain('Play Protect');
  // RELEASE-2690-TRAIN (approved): a "slow down" answer reads as a wait in both languages, never as a missing app
  expect([text('he', 'slow_down'), text('en', 'slow_down')]).toEqual(['נסו שוב בעוד רגע.', 'Try again in a moment.']);
  expect(text('he', 'step3')).toContain('Play Protect');
  expect(text('en', 'version', { v: '1.0.2', size: '15.0 MB' })).toBe('Version 1.0.2 · 15.0 MB');
});

test('review L5: the page asks for a fresh file address before the old one ends (30 minutes on the gate)', () => {
  expect(OFFER_REFRESH_MS).toBeLessThan(30 * 60 * 1000);
  expect(offerStale(0, OFFER_REFRESH_MS - 1)).toBe(false);
  expect(offerStale(0, OFFER_REFRESH_MS)).toBe(true);
});

test('RELEASE-2690-TRAIN: the press asks the file address with HEAD first; only "slow down" or "busy" holds the download', async () => {
  const asked: { url: string; method?: string; credentials?: string }[] = [];
  // RELEASE-2690-TRAIN: the page asks through api.ts's public door; the browser's function below is what the door calls
  const answer = (status: number | Error) => publicFetch(async (url, init) => {
    asked.push({ url, method: init.method, credentials: init.credentials });
    if (status instanceof Error) throw status;
    return { status, json: async () => ({}) };
  });
  const file = '/home/app/file/Tk_abc-123';
  expect(await probeFile(answer(429), file)).toBe('slow');
  expect(await probeFile(answer(503), file)).toBe('slow');
  expect(await probeFile(answer(200), file)).toBe('go');
  expect(await probeFile(answer(404), file)).toBe('go'); // the download itself answers (a fresh offer follows the press)
  expect(await probeFile(answer(new Error('offline')), file)).toBe('go');
  expect(asked.every((x) => x.url === file && x.method === 'HEAD' && x.credentials === 'omit')).toBe(true);
});

test('RELEASE-2690-TRAIN: every request of the download page goes through the public door, which never sends a cookie of the site', async () => {
  const seen: { url: string; init: Record<string, unknown> }[] = [];
  const door = publicFetch(async (url, init) => { seen.push({ url, init: { ...init } }); return { status: 200, json: async () => ({}) }; });
  await door('/home/api/building', { headers: { 'x-gate-building': LINK } });
  await door('/home/app/file/Tk_abc-123', { method: 'HEAD' });
  expect(seen).toEqual([
    { url: '/home/api/building', init: { method: 'GET', headers: { 'x-gate-building': LINK }, credentials: 'omit' } },
    { url: '/home/app/file/Tk_abc-123', init: { method: 'HEAD', headers: undefined, credentials: 'omit' } },
  ]);
  // the page itself names no credentials option and calls nothing but its door; its entry page hands it the door over the browser's fetch
  const src = readFileSync(path.join(HERE, '..', 'src', 'resident', 'download-page.ts'), 'utf8');
  expect(src).not.toMatch(/credentials/);
  expect(src).not.toMatch(/\bfetch\(/);
  expect(src).toContain('request: publicFetch(window.fetch.bind(window))');
  expect(src.match(/env\.request\(/g)?.length).toBe(3);
});

test('review L7: the printed sheet names the site under the code; the page asks to compare the address', () => {
  expect(siteOf(`https://arx.example.test/home/d#${LINK}`)).toBe('arx.example.test');
  expect(siteOf('http://arx.example.test/home/d')).toBe('');
  expect(siteOf(null)).toBe('');
  expect(siteOf('not a url')).toBe('');
  expect(siteHost('https://arx.example.test')).toBe('arx.example.test');
  expect(text('he', 'honest', { site: 'arx.example.test' })).toContain('arx.example.test');
  expect(text('en', 'honest', { site: 'arx.example.test' })).toContain('printed sheet');
  expect(text('en', 'honest', { site: 'arx.example.test' })).not.toContain('always comes from');
});

test('review L6 and M5: the new reason and blocker have their place', () => {
  expect(REASON_ORDER.at(-1)).toBe('sent_enough');
  const read = readPreview({ gets: [], again: [], cannot: [{ reason: 'sent_enough', n: 1, people: [] }], paired: 0, recipients: 0,
    whatsapp: { count: 0, mapped: true, minutes: 0 }, blockers: ['no_page'], plan: 'p'.repeat(32) });
  expect(read.canSend).toBe(false);
  expect(read.reasons.map((r) => r.reason)).toEqual(['sent_enough']);
});

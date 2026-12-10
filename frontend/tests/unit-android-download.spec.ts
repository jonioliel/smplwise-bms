import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BUNDLED_PATH, NEW_SIGNATURE_SINCE, formatSize, isAndroidUserAgent, loadAndroidOffer, needsReinstallNote, offerText, parseOffer, showReinstallNote, supersededNotice } from '../src/arx/android-download';

// Owner request 2026-10-06: the sign-in page's "download the Android app" offer. The user-agent decision over a table of real
// strings, the parsing of the public answer (an https address, or the add-on's own bundled APK route) and the "no request off Android"
// rule. Node only.

const ANDROID = [
  ['Pixel 7, Chrome', 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36'],
  ['Galaxy tablet, Chrome', 'Mozilla/5.0 (Linux; Android 13; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36'],
  ['Galaxy S23, Samsung Internet', 'Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/24.0 Chrome/117.0.0.0 Mobile Safari/537.36'],
  ['Firefox for Android', 'Mozilla/5.0 (Android 14; Mobile; rv:127.0) Gecko/127.0 Firefox/127.0'],
  ['Android WebView', 'Mozilla/5.0 (Linux; Android 12; Pixel 5 Build/SQ3A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/110.0.0.0 Mobile Safari/537.36'],
  ['Kindle Fire (Silk)', 'Mozilla/5.0 (Linux; Android 9; KFMAWI) AppleWebKit/537.36 (KHTML, like Gecko) Silk/120.4.1 like Chrome/120.0.6099.144 Safari/537.36'],
  ['Chrome Android emulation in devtools', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36'],
] as const;

const NOT_ANDROID = [
  ['iPhone, Safari', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'],
  ['iPhone, Chrome', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.153 Mobile/15E148 Safari/604.1'],
  ['iPad, old Safari', 'Mozilla/5.0 (iPad; CPU OS 15_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6 Mobile/15E148 Safari/604.1'],
  ['iPadOS 13+ posing as a Mac', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15'],
  ['Mac, Chrome', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'],
  ['Windows, Chrome', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'],
  ['Windows, Edge', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0'],
  ['Linux desktop, Firefox', 'Mozilla/5.0 (X11; Linux x86_64; rv:127.0) Gecko/20100101 Firefox/127.0'],
  ['Android "desktop site" mode (X11 Linux)', 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'],
  ['ChromeOS', 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'],
  ['spoof: Android token inside a Mac string', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7; Android 14) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36'],
  ['spoof: Android token inside a Windows string', 'Mozilla/5.0 (Windows NT 10.0; Android 14) AppleWebKit/537.36 Chrome/126.0.0.0'],
  ['empty', ''],
] as const;

for (const [name, ua] of ANDROID) test(`Android: ${name}`, () => expect(isAndroidUserAgent(ua)).toBe(true));
for (const [name, ua] of NOT_ANDROID) test(`not Android: ${name}`, () => expect(isAndroidUserAgent(ua)).toBe(false));
test('not Android: null / undefined / a non-string', () => {
  expect(isAndroidUserAgent(null)).toBe(false);
  expect(isAndroidUserAgent(undefined)).toBe(false);
  expect(isAndroidUserAgent(42 as unknown as string)).toBe(false);
});

const SHA = 'ab'.repeat(32);

test('parseOffer keeps only a plain https address plus a valid version and hash', () => {
  expect(parseOffer({ android: { url: 'https://example.com/arx.apk', version: '0.9.1', sha256: SHA } })).toEqual({ url: 'https://example.com/arx.apk', version: '0.9.1', sha256: SHA, size: 0, bundled: false });
  expect(parseOffer({ android: { url: 'https://example.com/arx.apk', version: '<b>', sha256: 'nothex' } })).toEqual({ url: 'https://example.com/arx.apk', version: '', sha256: '', size: 0, bundled: false });
  for (const bad of [null, undefined, {}, { android: null }, { android: {} }, { android: { url: 5 } }, { android: { url: 'http://example.com/a.apk' } },
    { android: { url: 'javascript:alert(1)' } }, { android: { url: 'https://u:p@example.com/a.apk' } }, { android: { url: 'not a url' } }, 'x']) {
    expect(parseOffer(bad), JSON.stringify(bad)).toBeNull();
  }
});

test('parseOffer accepts the add-on own bundled route (relative, with its size) and nothing else relative', () => {
  // Node has no document: the relative route resolves against a placeholder origin; in the page it resolves against document.baseURI
  const b = parseOffer({ android: { url: BUNDLED_PATH, bundled: true, version: '1.0.0', sha256: SHA, size: 12_345_678 } });
  expect(b).not.toBeNull();
  expect(b!.bundled).toBe(true);
  expect(b!.url.endsWith('/' + BUNDLED_PATH)).toBe(true);
  expect([b!.version, b!.sha256, b!.size]).toEqual(['1.0.0', SHA, 12_345_678]);
  expect(parseOffer({ android: { url: BUNDLED_PATH, bundled: true, size: -1 } })!.size).toBe(0);
  expect(parseOffer({ android: { url: BUNDLED_PATH, bundled: true, size: 2 ** 40 } })!.size).toBe(0);
  expect(parseOffer({ android: { url: 'https://example.com/arx.apk', size: 99 } })!.size).toBe(0);
  for (const bad of [{ url: BUNDLED_PATH }, { url: 'api/v1/other', bundled: true }, { url: '../' + BUNDLED_PATH, bundled: true }, { url: '/etc/passwd', bundled: true }]) {
    expect(parseOffer({ android: bad }), JSON.stringify(bad)).toBeNull();
  }
  expect(formatSize(12_345_678)).toBe('11.8 MB');
  expect(formatSize(0)).toBe('');
});

test('offerText: Hebrew by default, English for an English browser', () => {
  expect(offerText('he-IL').link).toBe('הורדת אפליקציית Android');
  expect(offerText(undefined).link).toBe('הורדת אפליקציית Android');
  expect(offerText('en-US').link).toBe('Download the Android app');
  expect(offerText('en').sha).toContain('SHA-256');
});

test('ANDROID-STAGE-2610: the new-signature note from 2.1.1 on, in Hebrew and English', () => {
  expect(NEW_SIGNATURE_SINCE).toEqual([2, 1, 1]);
  // branch review 2620 L5: x.y reads as x.y.0, the way the server reads a label (app_download.version_key)
  for (const v of ['2.1.1', '2.1.2', '2.2.0', '3.0.0', '2.10.0', '2.1.10', ' 2.1.1 ', '2.1.1-rc1', '2.1.1 beta', '2.2', '3.0', '21.1x']) {
    expect(needsReinstallNote(v), v).toBe(true);
  }
  for (const v of ['2.1.0', '2.0.2', '1.9.9', '0.9.1', '1.4.2', '', '2.1', '2.0', 'abc', 'v2.2', null, undefined]) {
    expect(needsReinstallNote(v), String(v)).toBe(false);
  }
  // review M1 (ANDROID-DEFAULT-URL-2610): the note names the affected versions and tells 2.1.1+ users NOT to uninstall
  expect(offerText('he-IL').reinstall).toBe('בטלפון עם אפליקציה בגרסה 2.0 ומטה (חתימה ישנה) יש להסיר אותה לפני ההתקנה. מגרסה 2.1.1 ומעלה מעדכנים רגיל, בלי להסיר.');
  expect(offerText('en-US').reinstall).toBe('On a phone with app version 2.0 or older (old signature), uninstall it before installing. From version 2.1.1 on, update normally without uninstalling.');
  for (const lang of ['he-IL', 'en-US']) {
    expect(offerText(lang).reinstall).toContain('2.0');
    expect(offerText(lang).reinstall).toContain('2.1.1');
    expect(offerText(lang).reinstall).not.toMatch(/old app|האפליקציה הישנה/);
  }
});

test('REVIEW-2610-LOWS (review 2.61 L5): an administrator address without a version label still shows the signature note', () => {
  const url = 'https://files.example.test/SmplWiseArx.apk';
  // an admin address saved without a version: parsed with version '' and not bundled -> the note (it names the affected versions)
  const unlabelled = parseOffer({ android: { url } })!;
  expect(unlabelled).toMatchObject({ version: '', bundled: false });
  expect(showReinstallNote(unlabelled)).toBe(true);
  // a label that is not x.y.z (kept by parseOffer) counts as unlabelled
  expect(showReinstallNote(parseOffer({ android: { url, version: 'latest' } })!)).toBe(true);
  // a labelled version still decides by needsReinstallNote
  expect(showReinstallNote({ version: '2.1.2', bundled: false })).toBe(true);
  expect(showReinstallNote({ version: '2.0.2', bundled: false })).toBe(false);
  // a bundled file without a version label stays without the note (stage_apk always writes the version)
  expect(showReinstallNote({ version: '', bundled: true })).toBe(false);
  // branch review 2620 L5: a two-part label is a version (as on the server), bundled or not
  expect(showReinstallNote({ version: '2.2', bundled: true })).toBe(true);
  expect(showReinstallNote({ version: '2.2', bundled: false })).toBe(true);
  expect(showReinstallNote({ version: '2.0', bundled: false })).toBe(false);
  // the sign-in page reads the offer through showReinstallNote
  const login = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/arx/arx-login.ts'), 'utf8');
  expect(login).toContain('${showReinstallNote(o) ? html`<p class="reinstall"');
});

test('ANDROID-DEFAULT-URL-2610: the built-in default (https GitHub asset) keeps its size; an admin address never gets one', () => {
  const url = 'https://github.com/jonioliel/smplwise-bms/releases/download/android-2.1.2/SmplWiseArx-2.1.2.apk';
  const sha = '36f551b8221c22d9772e36b8533d2430514856203f0291388c71a1993d12534b';
  expect(parseOffer({ android: { url, version: '2.1.2', sha256: sha, size: 1997218, builtin: true } })).toEqual({ url, version: '2.1.2', sha256: sha, size: 1997218, bundled: false });
  expect(formatSize(1997218)).toBe('1.9 MB');
  expect(needsReinstallNote('2.1.2')).toBe(true);
  expect(parseOffer({ android: { url, version: '2.1.2', sha256: sha, size: 1997218 } })!.size).toBe(0);
  expect(parseOffer({ android: { url: 'http://github.com/a.apk', size: 5, builtin: true } })).toBeNull();
  expect(parseOffer({ android: { url, size: -1, builtin: true } })!.size).toBe(0);
});

test('ANDROID-DEFAULT-URL-2610: the Settings notice when a saved address lost to a newer offer (review M2)', () => {
  expect(supersededNotice(null)).toBeNull();
  expect(supersededNotice({ superseded: false, saved_version: '2.1.1', offered_version: '2.1.1' })).toBeNull();
  expect(supersededNotice({ superseded: true, saved_version: '2.0.2', offered_version: '2.1.1' })).toEqual({ unlabelled: false, version: '2.1.1' });
  expect(supersededNotice({ superseded: true, saved_version: '', offered_version: '2.1.1' })).toEqual({ unlabelled: true, version: '2.1.1' });
  expect(supersededNotice({ superseded: true, saved_version: '2.0.2', offered_version: '' })).toBeNull();
});

test('loadAndroidOffer makes no request off Android or inside the app, and answers null on any failure', async () => {
  let calls = 0;
  const ok = (async () => {
    calls++;
    return { ok: true, json: async () => ({ android: { url: 'https://example.com/arx.apk', version: '', sha256: '' } }) } as Response;
  }) as typeof fetch;
  const android = ANDROID[0][1];
  expect(await loadAndroidOffer(NOT_ANDROID[0][1], false, ok)).toBeNull();
  expect(await loadAndroidOffer(NOT_ANDROID[5][1], false, ok)).toBeNull();
  expect(await loadAndroidOffer(android, true, ok)).toBeNull();
  expect(calls).toBe(0);
  expect(await loadAndroidOffer(android, false, ok)).toEqual({ url: 'https://example.com/arx.apk', version: '', sha256: '', size: 0, bundled: false });
  expect(calls).toBe(1);
  expect(await loadAndroidOffer(android, false, (async () => ({ ok: false }) as Response) as typeof fetch)).toBeNull();
  expect(await loadAndroidOffer(android, false, (async () => { throw new Error('offline'); }) as typeof fetch)).toBeNull();
});

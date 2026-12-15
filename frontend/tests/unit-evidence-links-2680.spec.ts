import { test, expect } from '@playwright/test';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EVIDENCE_LINKS_SETTINGS_HREF, INSTALLATION_ONLY_HREFS, SECURITY_SETTINGS_TABS, TAB_PERMISSIONS, visibleTabs } from '../src/shell/nav';
import { EL_KEYS, EL_TABLES } from '../src/i18n/evidence-links';
import { canPreserve, deviceText, endedText, eventText, formReady, groupCode, isLive, missingText, missingWords, ordered, pageOf, pickable, preselected, shortSha, STATE_KIND } from '../src/evidence-links/logic';
import { cleanCode, cleanName, hexOrNull, outcomeOf, safeName, Sha256, sha256Hex, sizeText } from '../src/public-ticket/evidence/evidence-logic';
import { DEV_MARKED, EVIDENCE_TEXT, et } from '../src/public-ticket/evidence/evidence-text';
import { pickMode } from '../src/public-ticket/state';
import { LANGS } from '../src/public-ticket/strings';

// EVIDENCE-LINK-2680 stage 3 (node-only): the settings tab, the pure rules of the sender's card, the words (he / en; the public page in
// four languages), the evidence page's answer mapping, code / name / file-name checks and its SHA-256, the `#e.` boot, and the guards of
// the public chunk (negative first). Fake data only.
//   npx playwright test -c playwright.unit.config.ts tests/unit-evidence-links-2680.spec.ts

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(HERE, '../src');
const EVI = path.join(SRC, 'public-ticket', 'evidence');
const TOKEN = 'B'.repeat(31) + '-';
const ALL = () => true;
const only = (...p: string[]) => (perm: string) => p.includes(perm);

function code(file: string): string {
  return readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '');
}
const holes = (s: string) => (s.match(/\{[a-z]+\}/g) ?? []).sort().join(',');

// ---------------------------------------------------------------- the public chunk's guards (negative first)

test('the evidence chunk builds DOM from text nodes only, never stores the token or the session, never sends a cookie', () => {
  for (const f of readdirSync(EVI).filter((x) => x.endsWith('.ts'))) {
    const src = code(path.join(EVI, f));
    expect(src, f).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|document\.write|unsafeHTML|new Function|eval\(/);
    expect(src, f).not.toMatch(/document\.cookie|localStorage|sessionStorage|indexedDB|serviceWorker|setItem/);
    expect(src, f).not.toMatch(/h\(['"]a['"]|\.href\s*=|window\.open|location\.(assign|replace|href)|navigator\.sendBeacon/);
    expect(src, f).not.toMatch(/from '\.\.\/\.\.\/(shell|api|components|screens|design|arx|pwa|i18n|tickets|evidence-links)\//);
  }
  const page = code(path.join(EVI, 'evidence-page.ts'));
  expect(page).toContain("credentials: 'omit'");
  expect(page).toContain("redirect: 'error'");
  expect(page).toContain("referrerPolicy: 'no-referrer'");
  expect(page).toContain("cache: 'no-store'");
  expect(page).toContain("'X-Ticket-Token': token");
  expect(page).toContain("headers['X-Ticket-Session'] = session");
  expect(page).not.toMatch(/\?token=|token=\$\{|session=\$\{/);
  // the only anchor: created once, its href the object URL of an octet-stream blob, its name the checked server name
  expect(page.match(/createElement\('a'\)/g)?.length).toBe(1);
  expect(page).toContain("a.setAttribute('href', url)");
  expect(page).toContain("new Blob(parts, { type: 'application/octet-stream' })");
  expect(page).toContain('safeName(st.name, f.kind)');
  // a file that does not match is never saved: the receipt first, then the early return
  const mismatch = page.indexOf("if (!match) return this.set(f.file, { state: 'mismatch' })");
  expect(mismatch).toBeGreaterThan(page.indexOf('PATH.receipt'));
  expect(mismatch).toBeLessThan(page.indexOf('URL.createObjectURL(blob)'));
  // a video / picture shows a blob: URL only
  expect(page).toContain("if (url.startsWith('blob:')) v.src = url");
});

test('main.ts hands an evidence link to the lazy chunk and never keeps its token in the tab', () => {
  const main = code(path.join(SRC, 'public-ticket', 'main.ts'));
  expect(main).toContain("import('./evidence/evidence-page')");
  expect(main).toMatch(/boot\.mode === 'evidence' && boot\.token/);
  const branch = main.slice(main.indexOf("boot.mode === 'evidence'"), main.indexOf("boot.mode === 'rfq'"));
  expect(branch).not.toMatch(/store\(STORE\.(token|rfq|session)/);
  expect(branch).not.toContain('setToken');
});

test('an evidence fragment is `#e.<token>` exactly; it never reads as a ticket, RFQ, consent or document link', () => {
  expect(pickMode(`#e.${TOKEN}`, '/t/', null, null)).toEqual({ mode: 'evidence', token: TOKEN, rid: null, fromFragment: true });
  expect(pickMode(`#e.${TOKEN}`, '/t/', 'C'.repeat(32), 'D'.repeat(32)).mode).toBe('evidence');
  for (const bad of [`#e.${TOKEN}x`, `#e.${TOKEN.slice(1)}`, `#e.${TOKEN.slice(0, -1)}!`, `#E.${TOKEN}`, `e.${TOKEN}#`]) expect(pickMode(bad, '/t/', null, null).mode, bad).not.toBe('evidence');
  expect(pickMode(`#d.${TOKEN}`, '/t/', null, null).mode).toBe('document');
  expect(pickMode(`#c.${TOKEN}`, '/t/', null, null).mode).toBe('consent');
});

// ---------------------------------------------------------------- the evidence page's pure rules

test('the answer mapping: 404 is always unavailable; each refusal has its own outcome; offline and 429 keep the page', () => {
  expect(outcomeOf(404, 'link_unavailable')).toBe('unavailable');
  expect(outcomeOf(404, null)).toBe('unavailable');
  expect(outcomeOf(403, 'evidence_code_wrong')).toBe('wrong');
  expect(outcomeOf(403, 'evidence_session')).toBe('session');
  expect(outcomeOf(403, 'something')).toBe('error');
  expect(outcomeOf(409, 'evidence_code_blocked')).toBe('blocked');
  expect(outcomeOf(409, 'evidence_code_used')).toBe('used');
  expect(outcomeOf(409, 'evidence_downloads_used')).toBe('usedUp');
  expect(outcomeOf(409, 'evidence_transfer_spent')).toBe('spent');
  expect(outcomeOf(422, 'invalid')).toBe('invalid');
  expect(outcomeOf(429, 'busy')).toBe('busy');
  expect(outcomeOf(429, 'rate_limited')).toBe('rateLimited');
  expect(outcomeOf(0)).toBe('offline');
  expect(outcomeOf(500)).toBe('error');
  expect(outcomeOf(200)).toBe('ok');
});

test('the access code: eight digits after spaces and dashes go, Arabic-Indic digits read as digits; anything else sends nothing', () => {
  expect(cleanCode('1234 5678')).toBe('12345678');
  expect(cleanCode(' 1234-5678 ')).toBe('12345678');
  expect(cleanCode('١٢٣٤٥٦٧٨')).toBe('12345678');
  expect(cleanCode('۱۲۳۴۵۶۷۸')).toBe('12345678');
  for (const bad of ['', '1234567', '123456789', '1234567a', '12345678\n9', '１２３４５６７８']) expect(cleanCode(bad), bad).toBeNull();
  expect(cleanName('  רס"ל   כהן  ')).toBe('רס"ל כהן');
  expect(cleanName('a')).toBeNull();
  expect(cleanName('x'.repeat(81))).toBeNull();
  expect(cleanName('x'.repeat(80))).toBe('x'.repeat(80));
});

test('a download is named by the server only with a plain name and a known extension; sizes and hashes read safely', () => {
  expect(safeName('evidence-20261215-1010.zip', 'package')).toBe('evidence-20261215-1010.zip');
  expect(safeName('01-clip-20261215-101010.mp4', 'clip')).toBe('01-clip-20261215-101010.mp4');
  expect(safeName('notes.txt', 'notes')).toBe('notes.txt');
  for (const [bad, kind, want] of [['../x.zip', 'package', 'evidence.zip'], ['a/b.mp4', 'clip', 'clip.mp4'], ['x.html', 'snapshot', 'picture.jpg'], ['.zip', 'package', 'evidence.zip'],
    ['a..b.mp4', 'clip', 'clip.mp4'], ['שם.mp4', 'clip', 'clip.mp4'], [42, 'notes', 'notes.txt'], ['x.exe', 'other', 'file.bin']] as const) {
    expect(safeName(bad, kind), String(bad)).toBe(want);
  }
  expect(sizeText(512)).toBe('512 B');
  expect(sizeText(4 * 1024 * 1024)).toBe('4.0 MB');
  expect(sizeText(-1)).toBe('');
  expect(hexOrNull('a'.repeat(64))).toBe('a'.repeat(64));
  expect(hexOrNull('A'.repeat(64))).toBeNull();
  expect(hexOrNull('a'.repeat(63))).toBeNull();
  expect(hexOrNull(null)).toBeNull();
});

test('the page\'s SHA-256 equals node\'s for any size and any split of the parts', () => {
  const sizes = [0, 1, 55, 56, 63, 64, 65, 119, 120, 128, 1000, 70_000];
  for (const n of sizes) {
    const data = new Uint8Array(n).map((_, i) => (i * 31 + 7) & 0xff);
    const want = createHash('sha256').update(data).digest('hex');
    expect(sha256Hex(data), `size ${n}`).toBe(want);
    for (const cut of [1, 3, 64, 100, 4096]) {
      const h = new Sha256();
      for (let i = 0; i < n; i += cut) h.update(data.subarray(i, i + cut));
      expect(h.hex(), `size ${n} cut ${cut}`).toBe(want);
    }
  }
  const h = new Sha256().update(new Uint8Array([1]));
  expect(h.hex()).toBe(h.hex()); // asking twice gives the same value
  expect(() => h.update(new Uint8Array([2]))).toThrow();
});

test('every public language has every key and the same placeholders; ar / ru are dev-marked; a value is never read as a placeholder', () => {
  const he = EVIDENCE_TEXT.he as Record<string, string>;
  for (const lang of LANGS) {
    const t = EVIDENCE_TEXT[lang] as Record<string, string>;
    expect(Object.keys(t).sort(), lang).toEqual(Object.keys(he).sort());
    for (const k of Object.keys(he)) {
      expect(t[k].trim(), `${lang}.${k}`).not.toBe('');
      expect(holes(t[k]), `${lang}.${k}`).toBe(holes(he[k]));
    }
  }
  expect([...DEV_MARKED].sort()).toEqual(['ar', 'ru']);
  expect(et('en', 'wrong', { n: '{n}' })).toBe('Wrong code. {n} attempts left.');
  expect(et('he', 'sharedWith', { name: '{until}' })).toBe('נפתח עבור: {until}');
  // honest wording: a match proves integrity and origin, never what happened
  expect(et('en', 'proves')).toMatch(/does not prove what happened/);
  expect(et('he', 'proves')).toContain('אינה מוכיחה מה קרה');
});

// ---------------------------------------------------------------- the settings tab and the sender's card

test('the settings tab lives under settings › security, needs system.configure and is installation-only', () => {
  const tab = SECURITY_SETTINGS_TABS.find((t) => t.id === 'evidence-links');
  expect(tab?.href).toBe(EVIDENCE_LINKS_SETTINGS_HREF);
  expect(EVIDENCE_LINKS_SETTINGS_HREF).toBe('#/system/security/evidence-links');
  expect(TAB_PERMISSIONS[EVIDENCE_LINKS_SETTINGS_HREF]).toEqual(['system.configure']);
  expect(INSTALLATION_ONLY_HREFS.has(EVIDENCE_LINKS_SETTINGS_HREF)).toBe(true);
  const ids = (can: (p: string) => boolean) => visibleTabs(SECURITY_SETTINGS_TABS, true, can).map((t) => t.id);
  expect(ids(only('cases.share', 'cases.manage', 'video.export'))).not.toContain('evidence-links');
  expect(ids(ALL)).toContain('evidence-links');
});

test('what may go into a package and what is ticked: preserved media yes, notes only by choice, never an unpreserved recording', () => {
  expect(pickable({ kind: 'clip', preservation: 'preserved' })).toBe(true);
  expect(pickable({ kind: 'clip', preservation: 'nvr_only' })).toBe(false);
  expect(pickable({ kind: 'event', preservation: 'preserving' })).toBe(false);
  expect(pickable({ kind: 'note', preservation: 'none' })).toBe(true);
  expect(preselected({ kind: 'snapshot', preservation: 'preserved' })).toBe(true);
  expect(preselected({ kind: 'note', preservation: 'none' })).toBe(false);
  expect(canPreserve({ kind: 'clip', preservation: 'nvr_only' })).toBe(true);
  expect(canPreserve({ kind: 'clip', preservation: 'nvr_only', imported: true })).toBe(false);
  expect(canPreserve({ kind: 'note', preservation: 'none' })).toBe(false);
  expect(canPreserve({ kind: 'clip', preservation: 'preserved' })).toBe(false);
});

test('links: open ones first, newest first; the badge kind and the words of each state, reason and event', () => {
  const l = (id: string, state: 'waiting' | 'opened' | 'blocked' | 'ended' | 'expired', at: string) => ({ id, state, created_at: at });
  const got = ordered([l('a', 'ended', '2026-12-15T10:00:00Z'), l('b', 'waiting', '2026-12-14T10:00:00Z'), l('c', 'opened', '2026-12-15T09:00:00Z'), l('d', 'expired', '2026-12-15T11:00:00Z')]);
  expect(got.map((x) => x.id)).toEqual(['c', 'b', 'd', 'a']);
  expect(isLive({ state: 'blocked' })).toBe(true);
  expect(isLive({ state: 'expired' })).toBe(false);
  expect(STATE_KIND.blocked).toBe('error');
  expect(endedText('manual')).toBe(EL_TABLES.he.whyManual);
  expect(endedText(null)).toBe('');
  // an active sender who lost a right is told apart from an account that is no longer active
  expect(endedText('rights_changed')).toBe(EL_TABLES.he.whyRights);
  expect(endedText('user_inactive')).toBe(EL_TABLES.he.whyUser);
  expect(EL_TABLES.he.whyRights).not.toBe(EL_TABLES.he.whyUser);
  expect(missingText([])).toBe('');
  expect(missingText(['listener', 'address'])).toBe(EL_TABLES.he.mListener);
  expect(missingWords(['module', 'key'])).toEqual([EL_TABLES.he.mModule, EL_TABLES.he.mKey]);
  expect(eventText({ kind: 'code_wrong', detail: '2' })).toContain('2');
  // the receipt is what the recipient's page reported, never a check by the site; an unknown browser is one fixed word
  expect(eventText({ kind: 'match_reported', detail: null })).toBe(EL_TABLES.he.eMatchReported);
  expect(eventText({ kind: 'mismatch_reported', detail: null })).toBe(EL_TABLES.he.eMismatchReported);
  expect(deviceText('other')).toBe(EL_TABLES.he.deviceOther);
  expect(deviceText('Chrome · Android')).toBe('Chrome · Android');
  expect(deviceText(null)).toBe('');
  expect(groupCode('12345678')).toBe('1234 5678');
  expect(shortSha('f'.repeat(64))).toBe(`${'f'.repeat(12)}…`);
  expect(shortSha(null)).toBe('—');
});

test('the new-link form is ready only with a recipient, a title, an item and downloads inside the range; lists page without scrolling', () => {
  const r = { min: 1, max: 10 };
  const f = { recipient: 'משטרה', title: 'תיק', items: ['i1'], downloads: 3 };
  expect(formReady(f, r)).toBe(true);
  expect(formReady({ ...f, recipient: '  ' }, r)).toBe(false);
  expect(formReady({ ...f, title: '' }, r)).toBe(false);
  expect(formReady({ ...f, items: [] }, r)).toBe(false);
  expect(formReady({ ...f, downloads: 0 }, r)).toBe(false);
  expect(formReady({ ...f, downloads: 11 }, r)).toBe(false);
  expect(formReady({ ...f, downloads: 2.5 }, r)).toBe(false);
  const rows = Array.from({ length: 13 }, (_, i) => i);
  expect(pageOf(rows, 1, 6)).toEqual({ rows: [0, 1, 2, 3, 4, 5], page: 1, pages: 3 });
  expect(pageOf(rows, 9, 6)).toEqual({ rows: [12], page: 3, pages: 3 });
  expect(pageOf([], 1, 6)).toEqual({ rows: [], page: 1, pages: 1 });
});

test('the card and settings words exist in Hebrew and English with the same placeholders', () => {
  const he = EL_TABLES.he as Record<string, string>;
  const en = EL_TABLES.en as Record<string, string>;
  expect(Object.keys(en).sort()).toEqual([...EL_KEYS].sort());
  for (const k of EL_KEYS) {
    expect(en[k]?.trim(), k).toBeTruthy();
    expect(holes(en[k]), k).toBe(holes(he[k]));
  }
});

test('the card never keeps the access code: no storage, no log; the address and the code are separate copies', () => {
  for (const f of ['card.ts', 'settings-form.ts', 'logic.ts']) {
    const src = code(path.join(SRC, 'evidence-links', f));
    expect(src, f).not.toMatch(/localStorage|sessionStorage|indexedDB|console\.|document\.cookie|navigator\.share/);
  }
  const card = code(path.join(SRC, 'evidence-links', 'card.ts'));
  expect(card).toContain("this.copy('link', got.url)");
  expect(card).toContain("this.copy('code', got.code)");
  expect(card).not.toMatch(/got\.url\s*\+|`[^`]*\$\{got\.url\}[^`]*\$\{got\.code\}/);
  // closing the answer forgets it
  expect(card).toMatch(/const close = \(\) => \{ this\.answer = null;/);
});

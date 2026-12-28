import { expect, test } from '@playwright/test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cardOf, dialable, EMPTY, edited, fitLongSide, helpOf, minutesOf, needsCheck, outcomeOf, PHOTO_MAX, photoOriginalOk, PROBLEM_KEYS, received, retryInMs, stickerCode, whenOf, type Card } from '../src/public-ticket/report/report-model';
import { REPORT_TEXT, rt, type ReportKey } from '../src/public-ticket/report/report-text';
import { LANGS } from '../src/public-ticket/langs';

// REPORT-STICKER-2820: the page a phone opens from a fault-report sticker (docs/changes/REPORT-STICKER-2820.md sections 3-6).

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/public-ticket');
const read = (f: string) => readFileSync(path.join(SRC, f), 'utf8');
const code = (f: string) => read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
const CODE = 'Q7mZr2LkT9vXc4NbW8sHd3FjQ7mZr2Lk';
const CARD = { organization: 'O', logo: null, theme: 'light', name: 'N', place: 'P', kind: 'elevator', problems: ['no_come', 'other'], emergency_phone: '' };

test('the code is `#s.` and 32 characters exactly; anything else is a dead sticker, never another page', () => {
  expect(stickerCode(`#s.${CODE}`)).toBe(CODE);
  for (const bad of ['#s.', `#s.${CODE}x`, `#s.${CODE.slice(1)}`, `#s.${CODE.slice(1)}/`]) expect(stickerCode(bad), bad).toBe('');
  for (const other of ['', '#', `#${CODE}`, `#q.${CODE}`, '#/m/abc']) expect(stickerCode(other), other).toBeNull();
});

test('a dead code is one screen whatever the page was doing; a limit is never "not active"', () => {
  expect(outcomeOf(404, { code: 'link_unavailable' })).toEqual({ kind: 'off' });
  expect(outcomeOf(429, { code: 'rate_limited', retry_after_s: 1190 })).toEqual({ kind: 'many', minutes: 20 });
  expect(outcomeOf(0, null)).toEqual({ kind: 'note', note: 'offline' });
  expect(outcomeOf(500, null)).toEqual({ kind: 'note', note: 'failed' });
  expect(outcomeOf(413, { code: 'too_large' })).toEqual({ kind: 'note', note: 'photoBig' });
  expect(outcomeOf(415, { code: 'heic_refused' })).toEqual({ kind: 'note', note: 'photoType' });
  expect(outcomeOf(422, { code: 'too_many_pixels' })).toEqual({ kind: 'note', note: 'photoBig' });
  expect(outcomeOf(422, { code: 'image_invalid' })).toEqual({ kind: 'note', note: 'photoType' });
  expect(outcomeOf(422, { code: 'invalid', fields: [{ field: 'phone', code: 'format' }] })).toEqual({ kind: 'note', note: 'phoneBad' });
  expect(minutesOf(0)).toBe(1);
  expect(minutesOf(61)).toBe(2);
});

test('a refused scan of a live sticker still says its kind and its number; anything else says nothing', () => {
  expect(helpOf({ code: 'rate_limited', help: { kind: 'elevator', emergency_phone: '03-555-0100' } })).toEqual({ kind: 'elevator', emergency: '035550100' });
  expect(helpOf({ help: { kind: 'gate', emergency_phone: '' } })).toEqual({ kind: 'gate', emergency: '' });
  expect(helpOf({ help: { kind: 'gate', emergency_phone: 'javascript:1' } })).toEqual({ kind: 'gate', emergency: '' });
  for (const none of [null, {}, { help: null }, { help: { kind: 'x' } }]) expect(helpOf(none)).toBeNull();
});

test('a report without an answer is tried again by the clock, not only when the phone says its network is back', () => {
  expect([0, 1, 2, 3, 9].map(retryInMs)).toEqual([10_000, 20_000, 40_000, 60_000, 60_000]);
});

test('a repeat after an unknown outcome is the SAME report; a changed one is a new report', () => {
  const sent = { ...EMPTY, problem: 'door' as const, crid: 'id-1' };
  expect(edited(sent, {}).crid).toBe('id-1');
  expect(edited(sent, { details: '' }).crid).toBe('id-1'); // nothing changed
  expect(edited(sent, { details: 'x' })).toMatchObject({ details: 'x', crid: null });
  expect(edited(sent, { problem: 'noise' }).crid).toBeNull();
});

test('once the server has the report nothing of it stays on the phone: not the number, the words or the photo', () => {
  const sent = { ...EMPTY, problem: 'door' as const, details: 'x', phone: ' 0501234567 ', photo: new Blob(['x']), crid: 'id-1' };
  expect(received(sent)).toEqual({ draft: EMPTY, promised: true });
  expect(received({ ...sent, phone: ' ' }).promised).toBe(false);
  // only the answer that confirmed it forgets; a refusal keeps the draft for another try
  const page = code('report/report-page.ts');
  expect(page.match(/received\(/g)).toHaveLength(1);
  expect(page.indexOf('received(d)')).toBeGreaterThan(page.indexOf('if (a.status !== 200)'));
});

test('"already reported" is asked once: never for "something else", never again after "a different fault"', () => {
  expect(needsCheck('door', new Set())).toBe(true);
  expect(needsCheck('other', new Set())).toBe(false);
  expect(needsCheck('door', new Set(['door']))).toBe(false);
  expect(needsCheck('noise', new Set(['door']))).toBe(true);
});

test('the card: an unknown kind or problem of a newer server is dropped, "something else" always stays', () => {
  expect((cardOf(CARD) as Card).problems).toEqual(['no_come', 'other']);
  expect((cardOf({ ...CARD, kind: 'rocket', problems: ['boom'] }) as Card)).toMatchObject({ kind: 'other', problems: ['other'] });
  expect(cardOf(null)).toBeNull();
  expect(cardOf({ ...CARD, name: 5 })).toBeNull();
});

test('only a plain number is ever dialled', () => {
  expect(dialable('03-555 0100')).toBe('035550100');
  expect(dialable('+972 3 555 0100')).toBe('+97235550100');
  expect(dialable('*1234')).toBe('*1234');
  for (const bad of ['', '12', 'javascript:1', '03;ext=1', '1,2,3,4', '#31#0501234567', '+*123']) expect(dialable(bad), bad).toBe('');
});

test('a photo is made small before it travels; one the browser cannot open goes as it is only when the server would take it', () => {
  expect(fitLongSide(4000, 3000, 1600)).toEqual({ w: 1600, h: 1200 });
  expect(fitLongSide(800, 600, 1600)).toEqual({ w: 800, h: 600 });
  expect(photoOriginalOk({ type: 'image/jpeg', size: PHOTO_MAX })).toBeNull();
  expect(photoOriginalOk({ type: 'image/jpeg', size: PHOTO_MAX + 1 })).toBe('photoBig');
  expect(photoOriginalOk({ type: 'image/heic', size: 10 })).toBe('photoType');
});

test('the time of the first report: today, yesterday, else the date', () => {
  const now = Date.parse('2026-12-22T12:05:00Z');
  expect(whenOf('2026-12-22T11:40:00Z', now, 'he', 'Asia/Jerusalem')).toEqual({ day: 'today', time: '13:40', date: '22.12' });
  expect(whenOf('2026-12-21T22:30:00Z', now, 'he', 'Asia/Jerusalem').day).toBe('today');
  expect(whenOf('2026-12-21T11:40:00Z', now, 'ar', 'Asia/Jerusalem')).toMatchObject({ day: 'yesterday', time: '13:40' });
  expect(whenOf('2026-12-17T11:40:00Z', now, 'ru', 'Asia/Jerusalem')).toMatchObject({ day: 'date', date: '17.12' });
});

test('four languages: every key, the same placeholders, every problem named, no letters of another language', () => {
  const keys = Object.keys(REPORT_TEXT.he).sort();
  const vars = (s: string) => (s.match(/\{[a-z]+\}/g) ?? []).sort();
  for (const lang of LANGS) {
    expect(Object.keys(REPORT_TEXT[lang]).sort(), lang).toEqual(keys);
    for (const k of keys as ReportKey[]) {
      expect(REPORT_TEXT[lang][k].length, `${lang}.${k}`).toBeGreaterThan(0);
      expect(vars(REPORT_TEXT[lang][k]), `${lang}.${k}`).toEqual(vars(REPORT_TEXT.he[k]));
      if (lang !== 'he') expect(REPORT_TEXT[lang][k], `${lang}.${k}`).not.toMatch(/[֐-׿]/);
    }
    for (const p of PROBLEM_KEYS) expect(rt(lang, `p_${p}` as ReportKey), `${lang} ${p}`).not.toBe('');
  }
  expect(rt('he', 'manyBody', { n: 1 })).not.toContain('{');
});

test('no sentence of the page says that somebody was told: the answer of a report does not say whether it rang', () => {
  const told: Record<string, RegExp> = { he: /יודע|קיבל|הותרע|הוזעק|בדרך/, en: /knows|alerted|notified|on the way/i, ar: /على علم|تم إبلاغ|في الطريق/, ru: /знают|оповещ|уведомл|в пути/i };
  for (const lang of LANGS) for (const key of ['knownTitle', 'knownBody', 'sentTitle', 'sentBody', 'sentPhone', 'manyTitle', 'manyBody'] as const)
    expect(rt(lang, key), `${lang} ${key}`).not.toMatch(told[lang]);
  expect(rt('he', 'knownBody', { when: 'היום ב־13:40' })).toBe('הדיווח הראשון הגיע היום ב־13:40.');
});

test('the page keeps its code in memory, sends it in the header only, and builds no link and no markup', () => {
  const dir = path.join(SRC, 'report');
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.ts'))) {
    const src = code(`report/${f}`);
    expect(src, f).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|document\.write|new Function|eval\(/);
    expect(src, f).not.toMatch(/document\.cookie|localStorage|sessionStorage|serviceWorker|setItem/);
    expect(src, f).not.toMatch(/createElement\(['"]a['"]\)|h\(['"]a['"]|\.href\s*=|window\.open/);
    expect(src, f).not.toMatch(/https?:\/\//);
    expect(src, f).not.toMatch(/from '\.\.\/(strings|api|main|state)'/); // the vendor page's words and calls are not downloaded here
  }
  const page = code('report/report-page.ts');
  expect(page).toContain("'X-Ticket-Token'");
  expect(page).toContain("credentials: 'omit'");
  expect(page).toContain("redirect: 'error'");
  expect(page).toContain("referrerPolicy: 'no-referrer'");
});

test('the entry sends a sticker to its own small page and everything else to the page as before', () => {
  expect(existsSync(path.join(SRC, 'boot.ts'))).toBe(true);
  const boot = code('boot.ts');
  expect(boot).toContain("import('./report/report-page')");
  expect(boot).toContain("import('./main')");
  expect(boot).not.toMatch(/from '\.\/(strings|main|api|page-frame)'/);
  expect(readFileSync(path.join(SRC, '../../public-ticket.html'), 'utf8')).toContain('src="./src/public-ticket/boot.ts"');
});

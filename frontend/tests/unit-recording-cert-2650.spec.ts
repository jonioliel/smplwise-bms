import { expect, test } from '@playwright/test';
import { dayDots, defaultIssueMonth, eventsNights, hm, markWord, MARKS, monthName, normalCode, pageOf, problemsFirst, resultTone, stripDays, verifyWord } from '../src/api/recording-certificate-logic';
import type { RecordingCertificateCamera, RecordingCertificateVerify } from '../src/api/generated/wire-recording-proof';
import { rpt } from '../src/i18n/recording-proof';

// RECORDING-CERT-2650 (Node only): the pure rules of the recording certificates card - the day strip (a day not checked is never fine, a
// day out of service is its own mark), the tone of a result (orange, never red), the order of cameras (problems first), the answer of a
// verification in plain words, the code a person types, month names, the issue month, durations and paging.
//   npx playwright test -c playwright.unit.config.ts tests/unit-recording-cert-2650.spec.ts --workers=1

const cam = (id: string, name: string, ok: number, ins: number, weaker?: number): RecordingCertificateCamera =>
  ({ id, name, days_ok: ok, days_in_service: ins, days_weaker: weaker }) as unknown as RecordingCertificateCamera;
const verify = (over: Partial<RecordingCertificateVerify>): RecordingCertificateVerify =>
  ({ how: 'code', found: false, valid: false, reason: null, key: null, certificate: null, site: '', newer: null, file: null, statement: null, ...over }) as RecordingCertificateVerify;

test('the strip: one day per mark from the first day, across a month end; an unknown letter reads as unknown', () => {
  const s = stripDays('OGBXUN-', '2026-11-27');
  expect(s.map((d) => d.day)).toEqual(['2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03']);
  expect(s.map((d) => d.n)).toEqual([27, 28, 29, 30, 1, 2, 3]);
  expect(s.map((d) => d.mark)).toEqual(['O', 'G', 'B', 'X', 'U', 'N', '-']);
  expect(stripDays('O?', '2026-02-28').map((d) => d.mark)).toEqual(['O', 'U']);
  expect(stripDays('', '2026-11-01')).toEqual([]);
});

test('every mark has its own word, and only O is "fine"', () => {
  const words = MARKS.map(markWord);
  expect(new Set(words).size).toBe(MARKS.length);
  expect(MARKS.filter((m) => markWord(m) === 'mFine')).toEqual(['O']);
  expect(markWord('W')).toBe('mWeaker'); // PROOF-FIX-2641: a partly checked day has a mark and a word of its own
  expect(stripDays('OW', '2026-11-01').map((d) => d.mark)).toEqual(['O', 'W']);
  expect(markWord('N')).toBe('mNotChecked');
  for (const w of words) expect(rpt(w)).not.toBe(w); // every word is in the catalogue
});

test('tones follow the one result the server gives (the PDF uses the same): clean green, partly checked neutral, a problem orange, nothing in service neutral', () => {
  expect(resultTone({ result: 'clean', camera_days: 270 })).toBe('recorded');
  expect(resultTone({ result: 'problem', camera_days: 270 })).toBe('stale'); // also every day fine but a camera taken out during the month
  expect(resultTone({ result: 'partial', camera_days: 270 })).toBe('neutral'); // PROOF-FIX-2641: never green, and not an alarm
  expect(resultTone({ result: 'clean', camera_days: 0 })).toBe('neutral');
  expect(resultTone({ result: 'something new', camera_days: 270 })).toBe('stale');
});

test('PROOF-FIX-2641: nights with only the events check are counted; an older certificate without the count says "some" for an events camera', () => {
  expect(eventsNights({ expect: 'continuous', days_events: 0 })).toBe(0);
  expect(eventsNights({ expect: 'mixed', days_events: 4 })).toBe(4);
  expect(eventsNights({ expect: 'events', days_events: 0 })).toBe(0); // every one of its nights was recorded in full: proven
  expect(eventsNights({ expect: 'continuous' })).toBe(0);
  expect(eventsNights({ expect: 'events' })).toBeNull();
  expect(eventsNights({ expect: 'mixed', days_events: null })).toBeNull();
});

test('the cameras of a certificate: the lowest share of fine days first, then by name; the input is not changed', () => {
  const list = [cam('a', 'ב', 30, 30), cam('b', 'א', 30, 30), cam('c', 'ג', 25, 30), cam('d', 'ד', 10, 14), cam('e', 'ה', 0, 0)];
  expect(problemsFirst(list).map((c) => c.id)).toEqual(['d', 'c', 'b', 'a', 'e']);
  expect(list[0].id).toBe('a');
});

test('PROOF-FIX-2641: a camera whose days were only partly checked comes after the ones with a problem and before the fine ones', () => {
  const list = [cam('fine', 'א', 30, 30, 0), cam('events', 'ב', 0, 30, 30), cam('gap', 'ג', 29, 30, 0), cam('some', 'ד', 20, 30, 10), cam('eventsgap', 'ה', 0, 30, 28)];
  expect(problemsFirst(list).map((c) => c.id)).toEqual(['eventsgap', 'gap', 'events', 'some', 'fine']);
});

test('verification answers in words: genuine, genuine with a newer one, genuine but not in this history, unknown, changed', () => {
  expect(verifyWord(verify({ found: true, valid: true }))).toEqual({ word: 'vOk', tone: 'ok' });
  expect(verifyWord(verify({ found: true, valid: true, newer: { id: 'x', code: 'AAAA-BBBB-CCCC-DDDD', issued_at: '2026-12-02T00:00:00Z' } as never }))).toEqual({ word: 'vOkNewer', tone: 'ok' });
  expect(verifyWord(verify({ how: 'qr', found: false, valid: true }))).toEqual({ word: 'vOkNotHere', tone: 'ok' });
  expect(verifyWord(verify({ reason: 'not_found' }))).toEqual({ word: 'vNotFound', tone: 'warn' });
  expect(verifyWord(verify({ reason: 'malformed' }))).toEqual({ word: 'vMalformed', tone: 'warn' });
  expect(verifyWord(verify({ how: 'file', reason: 'file_unknown' }))).toEqual({ word: 'vFileUnknown', tone: 'warn' });
  expect(verifyWord(verify({ how: 'file', reason: 'not_pdf' }))).toEqual({ word: 'vNotPdf', tone: 'warn' });
  expect(verifyWord(verify({ how: 'qr', reason: 'unknown_key' }))).toEqual({ word: 'vUnknownKey', tone: 'bad' });
  expect(verifyWord(verify({ how: 'qr', found: true, reason: 'statement_changed' }))).toEqual({ word: 'vChanged', tone: 'bad' });
  expect(verifyWord(verify({ how: 'qr', found: true, reason: 'bad_signature' }))).toEqual({ word: 'vChanged', tone: 'bad' });
  // review 13.12 H2: a stored row that fails the integrity check (another month's statement, a changed model) reads "changed"
  expect(verifyWord(verify({ how: 'code', found: true, reason: 'row_changed' }))).toEqual({ word: 'vChanged', tone: 'bad' });
  expect(verifyWord(verify({ how: 'code', found: true, reason: 'model_changed' }))).toEqual({ word: 'vChanged', tone: 'bad' });
});

test('a typed code: case, spaces and dashes do not matter, O reads as 0 and I / L as 1; anything else is refused', () => {
  expect(normalCode('7K3M-Q9XP-2D4F-8HJT')).toBe('7K3MQ9XP2D4F8HJT');
  expect(normalCode(' 7k3m q9xp 2d4f 8hjt ')).toBe('7K3MQ9XP2D4F8HJT');
  expect(normalCode('OOOO-IIII-LLLL-0000')).toBe('0000111111110000');
  expect(normalCode('7K3M-Q9XP-2D4F')).toBeNull();
  expect(normalCode('7K3M-Q9XP-2D4F-8HJU')).toBeNull(); // U is not in the alphabet
  expect(normalCode('')).toBeNull();
});

test('months and days: the month name in each language, the day with dots, a bad value left as written', () => {
  expect(monthName('2026-11', 'en')).toBe('November 2026');
  expect(monthName('2026-11', 'he')).toContain('נובמבר');
  expect(monthName('2026-11', 'he')).toContain('2026');
  expect(monthName('bad', 'en')).toBe('bad');
  expect(dayDots('2026-11-03')).toBe('03.11.2026');
  expect(dayDots('x')).toBe('x');
});

test('the month offered for "issue now": the previous month when it has checked nights, else the newest one', () => {
  const now = new Date(2026, 11, 13);
  expect(defaultIssueMonth(['2026-12', '2026-11', '2026-10'], now)).toBe('2026-11');
  expect(defaultIssueMonth(['2026-12'], now)).toBe('2026-12');
  expect(defaultIssueMonth([], now)).toBe('');
  expect(defaultIssueMonth(['2026-12', '2026-11'], new Date(2027, 0, 1))).toBe('2026-12');
});

test('durations: hours and minutes; a few seconds is one minute, never zero', () => {
  expect(hm(11700)).toEqual({ h: 3, m: 15 });
  expect(hm(86400)).toEqual({ h: 24, m: 0 });
  expect(hm(5)).toEqual({ h: 0, m: 1 });
  expect(hm(0)).toEqual({ h: 0, m: 0 });
});

test('paging: pages from 1, a page past the end shows the last one, an empty list is one empty page', () => {
  const items = Array.from({ length: 13 }, (_, i) => i);
  expect(pageOf(items, 1, 6)).toEqual({ rows: [0, 1, 2, 3, 4, 5], page: 1, pages: 3 });
  expect(pageOf(items, 3, 6)).toEqual({ rows: [12], page: 3, pages: 3 });
  expect(pageOf(items, 9, 6).page).toBe(3);
  expect(pageOf(items, 0, 6).page).toBe(1);
  expect(pageOf([], 1, 6)).toEqual({ rows: [], page: 1, pages: 1 });
});

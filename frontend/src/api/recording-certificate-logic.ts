/** RECORDING-CERT-2650: the pure rules of the recording certificates card (no fetch, no DOM) - the day strip, the tone of a result, the
 * answer of a verification in plain words, the code a person types, the month names and the paging. Node unit specs import this module
 * directly (tests/unit-recording-cert-2650.spec.ts). */
import type { RecordingCertificateCamera, RecordingCertificateVerify } from './generated/wire-recording-proof';
import { previousMonth } from './recording-proof-logic';
import { localeFor } from '../i18n/locale'; // gate 2640r1 (unit-i18n-locale): no hard-coded he-IL

/** One day of a camera's strip: O fine, W partly checked (PROOF-FIX-2641: the target was kept, gaps within the day were not checked), G gap,
 * B below the target, X both, U unknown, N not checked, - not in service. */
type DayMark = 'O' | 'W' | 'G' | 'B' | 'X' | 'U' | 'N' | '-';
export const MARKS: readonly DayMark[] = ['O', 'W', 'G', 'B', 'X', 'U', 'N', '-'];

/** The word of a day mark (a key of i18n/recording-proof). */
type MarkWord = 'mFine' | 'mWeaker' | 'mGap' | 'mBelow' | 'mGapBelow' | 'mUnknown' | 'mNotChecked' | 'mOut';
const MARK_WORD: Record<DayMark, MarkWord> = { O: 'mFine', W: 'mWeaker', G: 'mGap', B: 'mBelow', X: 'mGapBelow', U: 'mUnknown', N: 'mNotChecked', '-': 'mOut' };
export const markWord = (m: DayMark): MarkWord => MARK_WORD[m];

interface StripDay {
  day: string;
  n: number;
  mark: DayMark;
}

/** The strip of a camera: one entry per day of the period, from `firstDay` (YYYY-MM-DD). An unknown letter reads as "unknown". */
export function stripDays(marks: string, firstDay: string): StripDay[] {
  const [y, m, d] = firstDay.split('-').map(Number);
  return [...marks].map((ch, i) => {
    const t = new Date(Date.UTC(y, m - 1, d + i));
    const mark = (MARKS as readonly string[]).includes(ch) ? (ch as DayMark) : 'U';
    return { day: t.toISOString().slice(0, 10), n: t.getUTCDate(), mark };
  });
}

/** The badge tone of a certificate's result (the server's one word, the PDF's rule): `clean` green, `partial` neutral (PROOF-FIX-2641:
 * nothing wrong was found, but some days were only partly checked - neither green nor an alarm), anything else orange (a warning, never
 * red: the certificate reports, it does not alarm). A camera taken out of the check during the month is never green (review 13.12 M1). */
export function resultTone(t: { result: string; camera_days: number }): 'recorded' | 'stale' | 'neutral' {
  if (!t.camera_days || t.result === 'partial') return 'neutral';
  return t.result === 'clean' ? 'recorded' : 'stale';
}

/** PROOF-FIX-2641: how many of a camera's nights had only the check of a camera that records on events ("was anything recorded at all") and
 * may hide a gap within the day. A certificate issued before 2.64.1 did not count them: null = some. */
export function eventsNights(c: { days_events?: number | null; expect: string }): number | null {
  return c.days_events ?? (c.expect === 'events' || c.expect === 'mixed' ? null : 0);
}

/** Cameras with a problem first (the lowest share of days without one), then the ones with the most partly checked days, then by name. */
export function problemsFirst(cams: readonly RecordingCertificateCamera[]): RecordingCertificateCamera[] {
  const share = (n: number, c: RecordingCertificateCamera) => (c.days_in_service ? n / c.days_in_service : 1);
  const good = (c: RecordingCertificateCamera) => share(c.days_ok + (c.days_weaker ?? 0), c);
  return [...cams].sort((a, b) => good(a) - good(b) || share(a.days_ok, a) - share(b.days_ok, b) || a.name.localeCompare(b.name, 'he'));
}

/** What a verification means, as one key of i18n/recording-proof and a tone. A valid signature of this installation that is no longer in
 * its history (pruned, or another copy of the database) is still genuine: the QR code carries the numbers and the signature. */
type VerifyWord = 'vOk' | 'vOkNewer' | 'vOkNotHere' | 'vNotFound' | 'vMalformed' | 'vFileUnknown' | 'vNotPdf' | 'vUnknownKey' | 'vChanged';
export function verifyWord(v: RecordingCertificateVerify): { word: VerifyWord; tone: 'ok' | 'warn' | 'bad' } {
  if (v.valid && v.found) return { word: v.newer ? 'vOkNewer' : 'vOk', tone: 'ok' };
  if (v.valid) return { word: 'vOkNotHere', tone: 'ok' };
  switch (v.reason) {
    case 'not_found':
      return { word: 'vNotFound', tone: 'warn' };
    case 'malformed':
      return { word: 'vMalformed', tone: 'warn' };
    case 'file_unknown':
      return { word: 'vFileUnknown', tone: 'warn' };
    case 'not_pdf':
      return { word: 'vNotPdf', tone: 'warn' };
    case 'unknown_key':
      return { word: 'vUnknownKey', tone: 'bad' };
    default:
      return { word: 'vChanged', tone: 'bad' };
  }
}

const CROCKFORD = /^[0-9A-HJKMNP-TV-Z]{16}$/;
/** A typed verification code as the server stores it (case, spaces and dashes ignored; O read as 0, I and L as 1), or null. */
export function normalCode(text: string): string | null {
  const t = text.replace(/[\s-]/g, '').toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1');
  return CROCKFORD.test(t) ? t : null;
}

/** "November 2026" / "נובמבר 2026" for YYYY-MM (the month itself, no time zone involved). */
export function monthName(month: string, lang: 'he' | 'en'): string {
  const [y, m] = month.split('-').map(Number);
  if (!y || !m) return month;
  return new Intl.DateTimeFormat(localeFor(lang), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, 1)));
}

/** "01.11.2026" for YYYY-MM-DD (the document's own day format, the same in both languages). */
export function dayDots(day: string): string {
  const [y, m, d] = day.split('-');
  return d && m && y ? `${d}.${m}.${y}` : day;
}

/** The month offered first for "issue now": the previous month when it has checked nights, else the newest month that has. */
export function defaultIssueMonth(months: readonly string[], now: Date = new Date()): string {
  const prev = previousMonth(now);
  return months.includes(prev) ? prev : (months[0] ?? '');
}

/** Hours and minutes of a duration ({h, m}); a gap of a few seconds is one minute, never zero. */
export function hm(seconds: number): { h: number; m: number } {
  const total = seconds > 0 ? Math.max(1, Math.floor(seconds / 60)) : 0;
  return { h: Math.floor(total / 60), m: total % 60 };
}

/** One page of a list (pages from 1; a page past the end shows the last one). */
export function pageOf<T>(items: readonly T[], page: number, size: number): { rows: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const p = Math.min(Math.max(1, page), pages);
  return { rows: items.slice((p - 1) * size, p * size), page: p, pages };
}

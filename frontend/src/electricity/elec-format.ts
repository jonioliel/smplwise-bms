/** CR-023: number, money and date formatting shared by the electricity screens and the mock store (pure, no DOM). Dates travel as ISO `YYYY-MM-DD`; money as text decimals. */
import { addDays, daysInclusive } from '../format/day-key';
import { dayKey } from '../format/pad';
import { dayText, dayTimeText } from '../api/day-format';
import { tr } from '../i18n/msg/electricity';

export const r2 = (x: number): number => Math.round(x * 100 + 1e-9) / 100;
const nf = (min: number, max: number) => new Intl.NumberFormat('en-US', { minimumFractionDigits: min, maximumFractionDigits: max });
const NF2 = nf(2, 2);
const NF4 = nf(4, 4);
const NF0 = nf(0, 0);
export const f2 = (x: number | string): string => NF2.format(Number(x));
export const f4 = (x: number | string): string => NF4.format(Number(x));
export const f0 = (x: number | string): string => NF0.format(Number(x));
/** BILL-start-reading: a meter reading on the bill, or "לא נקלט" when the system has none (never 0.00, never a bare dash). */
export const NOT_CAPTURED = tr('לא נקלט');
export const readingText = (x: number | string | null | undefined): string => (x === null || x === undefined || x === '' ? NOT_CAPTURED : f2(x));
/** Where the opening reading of a meter on a bill comes from (snapshot `meters[].start.kind`), as a short Hebrew phrase. */
export function openingSource(kind: string): string {
  switch (kind) {
    case 'reading': return tr('קריאה בתחילת התקופה');
    case 'interpolated': return tr('חישוב בין שתי קריאות');
    case 'carried': return tr('סוף החיוב הקודם');
    case 'first_reading': return tr('הקריאה הראשונה שנקלטה');
    case 'pruned': return tr('הקריאות של התקופה כבר לא נשמרות');  // CAL-BILL-2580 (CU4-04)
    case 'manual': return tr('קריאה ידנית');
    default: return NOT_CAPTURED;
  }
}
// i18n-keep-start: printed on the bill, which is issued in Hebrew; word for word as in its PDF (sysnote_text.py, bill.pdf_readings and .._removed)
/** What the consumption of a meter is, under the table of the readings. `removed`: a false jump was taken off it (BILL-REVIEW-FIXES-2800). */
export const usageRule = (meters: readonly { removed?: readonly unknown[] }[]): string =>
  `הקריאות הן קריאות מונה מצטברות שנמדדו בפועל; הצריכה של כל מונה היא קריאת הסוף פחות קריאת הפתיחה${meters.some((m) => m.removed?.length) ? ', ופחות מה שהורד ממנה בגלל קפיצה שגויה' : ''}.`;
// i18n-keep-end
/** `497.35 ₪` */
export const ils = (x: number | string): string => `${f2(x)} ₪`;
/** CR-RESPONSE-MODELS-FOLLOWUP-2450: a value the server may leave null or absent (no period yet, a period that could not be computed, an answer
 * without the money permission) is drawn as a dash - never NaN, never a made-up 0. */
export const NO_VALUE = '-';
const absent = (x: number | string | null | undefined): x is null | undefined | '' => x === null || x === undefined || x === '';
export const f2or = (x: number | string | null | undefined): string => (absent(x) ? NO_VALUE : f2(x));
export const f0or = (x: number | string | null | undefined): string => (absent(x) ? NO_VALUE : f0(x));
export const ilsOr = (x: number | string | null | undefined): string => (absent(x) ? NO_VALUE : ils(x));
/** An account's customer name; the server answers `customer: null` when the customer row is gone. */
export const customerName = (a: { customer: { name: string } | null }): string => a.customer?.name ?? NO_VALUE;
/** CAL-BILL-2580 (CU4-17): a VAT rate as the server stores it (`rate_percent`, e.g. "17.5") -> "17.5%": exact, never rounded to a whole
 *  percent (17.5 % read "18%" in the account wizard). */
export const ratePct = (percent: number | string): string => `${Number(percent)}%`;
/** 30 -> "30%", 0.3 -> "30%" is not guessed: the caller passes percent. */
export const pct = (x: number): string => `${Number.isInteger(x) ? x : x.toFixed(1)}%`;

/** `2026-09-30` -> `30.09.2026`; SCR-20: an instant with a zone is the DAY on the clock of `zone` (see fmtDateTime) */
export function fmtDate(iso: string, zone?: string | null): string {
  if (!iso) return '';
  if (ZONED.test(iso)) {
    const t = dayText(iso, zone ? { timeZone: zone } : undefined);
    if (t) return t;
  }
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : iso;
}
/** An instant with its zone (`...Z`, `...+02:00`): the bill log and the snapshot's readings travel as UTC instants. */
const ZONED = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/i;
/** `2026-10-02T09:12` -> `02.10.2026 09:12`. SCR-20: an instant WITH a zone (`2026-11-30T23:30:00Z`) is shown on the clock of `zone` - the
 * account's / site's zone the server reports (bill snapshot `period.timezone`), else the browser's (the installation's) - never the UTC digits
 * (a closing reading of 01:30 on 01.12 printed "30.11 23:30" on the bill). A text without a zone (a local time, a bare day) stays as written. */
export function fmtDateTime(iso: string, zone?: string | null): string {
  if (ZONED.test(iso ?? '')) {
    const t = dayTimeText(iso, zone ? { timeZone: zone } : undefined);
    if (t) return t;
  }
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(iso);
  return m ? `${m[3]}.${m[2]}.${m[1]} ${m[4]}:${m[5]}` : fmtDate(iso);
}
export const fmtRange = (from: string, to: string): string => `${fmtDate(from)} - ${fmtDate(to)}`;

const MONTHS_FULL = [tr('ינואר'), tr('פברואר'), tr('מרץ'), tr('אפריל'), tr('מאי'), tr('יוני'), tr('יולי'), tr('אוגוסט'), tr('ספטמבר'), tr('אוקטובר'), tr('נובמבר'), tr('דצמבר')];
const MONTHS_SHORT = [tr('ינו׳'), tr('פבר׳'), tr('מרץ'), tr('אפר׳'), tr('מאי'), tr('יוני'), tr('יולי'), tr('אוג׳'), tr('ספט׳'), tr('אוק׳'), tr('נוב׳'), tr('דצמ׳')];
/** `2026-09-30` -> `ספטמבר 2026` */
export const monthName = (iso: string): string => `${MONTHS_FULL[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
/** `2026-09-30` -> `ספט׳ 26` */
export const monthShort = (iso: string): string => `${MONTHS_SHORT[Number(iso.slice(5, 7)) - 1]} ${iso.slice(2, 4)}`;
export const MONTH_NAMES = MONTHS_FULL;
/** Are these days exactly one calendar month? */
export const wholeMonth = (from: string, to: string): boolean => from.slice(0, 7) === to.slice(0, 7) && from.endsWith('-01') && addDays(to, 1).endsWith('-01');

// CR-FORMAT-2440: the day arithmetic is format/day-key.ts; re-exported under the names this module always had
export { addDays, daysInclusive };
export const daysInMonth = (y: number, m: number): number => new Date(Date.UTC(y, m, 0)).getUTCDate();
export const isIsoDate = (s: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

/** The period of a monthly / two-monthly cycle that contains `on`, given the anchor day (1-28) and, for two months, the month that opens a cycle. */
export function periodContaining(on: string, months: 1 | 2, anchorDay: number, anchorMonth: number): { from: string; to: string } {
  const y = Number(on.slice(0, 4));
  const m = Number(on.slice(5, 7));
  const d = Number(on.slice(8, 10));
  // FIX-CU5-2573 (review CU5-13): the API accepts an anchor day 1-31 and the server clamps it to the month's last day (31 -> 30 April,
  // 28/29 February) - so does this, instead of building invalid dates such as 2026-02-31
  const at = (yy: number, mm: number) => Math.min(anchorDay, new Date(Date.UTC(yy, mm, 0)).getUTCDate());
  // month index of the cycle start
  let idx = y * 12 + (m - 1);
  if (d < at(y, m)) idx -= 1;
  if (months === 2) {
    const off = (((idx - (anchorMonth - 1)) % 2) + 2) % 2;
    idx -= off;
  }
  const sy = Math.floor(idx / 12);
  const sm = (idx % 12) + 1;
  const from = dayKey(sy, sm, at(sy, sm));
  const nextIdx = idx + months;
  const ny = Math.floor(nextIdx / 12);
  const nm = (nextIdx % 12) + 1;
  const nextStart = dayKey(ny, nm, at(ny, nm));
  return { from, to: addDays(nextStart, -1) };
}

/** The next `n` periods starting at `firstStart` (a partial first period ends at `firstEnd` when given, else at the next anchor). */
export function nextPeriods(firstStart: string, months: 1 | 2, anchorDay: number, anchorMonth: number, firstEnd: string, n: number): { from: string; to: string }[] {
  const out: { from: string; to: string }[] = [];
  let from = firstStart;
  for (let i = 0; i < n; i++) {
    const p = periodContaining(from, months, anchorDay, anchorMonth);
    const to = i === 0 && firstEnd && firstEnd >= from ? firstEnd : p.to;
    out.push({ from, to });
    from = addDays(to, 1);
  }
  return out;
}

/** The bill number the CR-023 §10 rules give: `YYYY-MM-CCCC[L]` (month of the period's last day). */
export const billNumber = (to: string, customerNo: string, letter: string, revision = 1): string => `${to.slice(0, 7)}-${customerNo}${letter}${revision > 1 ? `-${revision}` : ''}`;

/** `2026-12-0001-2` -> `2026-12-0001`; `2026-12-0001/2-3` -> `2026-12-0001/2` (the revision suffix is dropped, the running suffix stays) */
export const baseNumber = (num: string): string => /^(\d{4}-\d{2}-\d+(?:\/\d+)?)/.exec(num)?.[1] ?? num;

/** `חודשי, מה-1 בחודש` / `דו-חודשי, מה-1 בינואר` */
export const periodLabel = (months: number, day: number, month: number): string =>
  months === 1 ? tr('חודשי, מה-{day} בחודש', { day }) : tr('דו-חודשי, מה-{day} ב{month}', { day, month: MONTHS_FULL[Math.max(1, Math.min(12, month)) - 1] });

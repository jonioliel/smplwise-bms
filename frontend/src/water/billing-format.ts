/**
 * CR-WATER78 slice 3 (section 16): pure helpers of the water billing screens - m3 and money formatting (owner Q10: m3 with 3 decimals,
 * litres under 1 m3), the bill state chips (the electricity states and classes), the account chip (paused / a stale meter / active), the
 * snooze duration labels and end times, the bill lines split into water and sewage, and the snooze settings editor's checks (they mirror
 * the server: services/water_alerts.validate_snooze). No DOM, no network: node-only unit tests (tests/unit-water-billing.spec.ts).
 */
import { uiLocale } from '../i18n/locale';
import { tr } from '../i18n/msg/screens';
import { wt, wtSealed } from './i18n';
import type { Account, BillLine, BillState, SnoozeSettings } from '../api/water-billing';

const M3 = new Intl.NumberFormat(uiLocale(), { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const L1 = new Intl.NumberFormat(uiLocale(), { maximumFractionDigits: 1 });
const ILS = new Intl.NumberFormat(uiLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** "36.000" -> "36.000"; null / empty -> "-". The server's decimal string is never re-rounded beyond its 3 places. */
export function fmtM3(v: string | number | null | undefined): string {
  if (v === null || v === undefined || v === '') return '-';
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? M3.format(n) : '-';
}

/** A volume for a figure: m3 at or above 1 m3, litres below it (owner Q10). */
export function fmtVolume(m3: string | number | null | undefined): { value: string; unit: string } | null {
  if (m3 === null || m3 === undefined || m3 === '') return null;
  const n = typeof m3 === 'number' ? m3 : Number(m3);
  if (!Number.isFinite(n)) return null;
  return Math.abs(n) >= 1 ? { value: M3.format(n), unit: tr('מ״ק') } : { value: L1.format(n * 1000), unit: tr('ליטר') };
}

export function fmtIls(v: string | number | null | undefined): string {
  if (v === null || v === undefined || v === '') return '';
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? `${ILS.format(n)}\u00a0₪` : '';
}

/** CR-RESPONSE-MODELS-FOLLOWUP-2450: the sum of decimal strings the server may leave null (no period yet) or absent (no money permission);
 * null when none of them has a value, so a total of nothing is a dash and not "0". */
export function sumOrNull(values: (string | number | null | undefined)[]): number | null {
  const real = values.filter((v): v is string | number => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v)));
  return real.length ? real.reduce<number>((s, v) => s + Number(v), 0) : null;
}

export const BILL_STATE: Record<BillState, { label: string; cls: string }> = {
  draft: { label: tr('טיוטה'), cls: 'c-mut' },
  issued: { label: tr('הונפק'), cls: 'c-acc' },
  sent: { label: tr('נשלח'), cls: 'c-warn' },
  paid: { label: tr('שולם'), cls: 'c-ok' },
  void: { label: tr('בוטל'), cls: 'c-err' },
};

/** WATER-BILL-WORDS-2800: the head of a bill on the screen says what the bill is now. The title is sealed with the bill and is the same in every
 * state; the state is beside the number, as the file of a draft or of a cancelled bill says it across the page. */
export function billHead(b: { state: BillState; number: string | null }, doc?: { title_he?: string; subtitle_he?: string }): { title: string; note: string; number: string; state: string } {
  return {
    title: doc?.title_he ? wtSealed(doc.title_he, 'docBill', 'docFinal') : wt(b.state === 'draft' ? 'billDraft' : 'docBill'),
    note: doc?.subtitle_he ? wtSealed(doc.subtitle_he, 'docNote') : '',
    number: b.number ?? '',
    state: b.state === 'draft' || b.state === 'void' ? BILL_STATE[b.state].label : '',
  };
}

/** The account chip of the list and the account page: paused wins, then a stale meter (it is not counted until it reports), else active. */
export function accountChip(a: Pick<Account, 'status' | 'stale_meters'>): { label: string; cls: string } {
  if (a.status === 'paused') return { label: tr('מושהה'), cls: 'c-mut' };
  if (a.stale_meters.length) return { label: tr('מונה לא מדווח'), cls: 'c-warn' };
  return { label: tr('פעיל'), cls: 'c-ok' };
}

export const AUTO_LABEL = { off: tr('בלי יצירה אוטומטית'), draft: tr('ליצור טיוטה'), issue: tr('להנפיק אוטומטית') } as const;

export function periodLabel(months: 1 | 2, anchorDay: number): string {
  return `${months === 1 ? tr('חודשית') : tr('דו-חודשית')} · ${tr('מה-{d}', { d: anchorDay })}`;
}

/** The two components of a bill (several pieces when a price or the VAT changed inside the period), summed per component. */
export function linesByComponent(lines: BillLine[]): { water: BillLine[]; sewage: BillLine[] } {
  return { water: lines.filter((l) => l.component === 'water'), sewage: lines.filter((l) => l.component === 'sewage') };
}

/** FIX-FE3-2571 (FE3-10): the change of a period against the one before, in whole percent - null when either is unknown or the one
 * before used nothing (`"0.000"` is a truthy string: the old check gave "+Infinity%" / "NaN%"). */
export function periodChange(m3: string | null | undefined, prev: string | null | undefined): number | null {
  if (m3 == null || prev == null) return null;
  const a = Number(m3);
  const b = Number(prev);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b <= 0) return null;
  return Math.round(((a - b) / b) * 100);
}

/** Snooze duration label: "15 ד׳", "שעה", "4 שעות", "יממה", "3 ימים" (the mockup's labels). */
export function snoozeLabel(min: number): string {
  if (min < 60) return tr('{n} ד׳', { n: min });
  if (min === 60) return tr('שעה');
  if (min < 1440) return min % 60 === 0 ? tr('{n} שעות', { n: min / 60 }) : tr('{t} שעות', { t: `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}` });
  if (min === 1440) return tr('יממה');
  return min % 1440 === 0 ? tr('{n} ימים', { n: min / 1440 }) : tr('{n} ימים', { n: Math.round((min / 1440) * 10) / 10 });
}

/** FIX-UTIL3-2571 (review CU3-35): today's date (YYYY-MM-DD) in the installation's zone (IANA) - never the UTC date, which is still
 * yesterday between local midnight and 02:00 / 03:00 (a new price version, a new account's first period defaulted to the day before). */
export function todayInZone(now: Date = new Date(), timeZone = 'Asia/Jerusalem'): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** When a snooze that starts at `now` ends, as the split button's menu shows it: "HH:MM" today, "מחר HH:MM", "N ימים, HH:MM". */
export function snoozeUntil(now: Date, min: number, timeZone = 'Asia/Jerusalem'): string {
  return snoozeEnd(now, new Date(now.getTime() + min * 60_000), timeZone);
}

/** FIX-FE3-2571 (FE3-03): the toast after a snooze, from the end the SERVER returned (`snoozed_until`) - it applies its configured
 * default when no duration was sent, so a duration computed here could be wrong. The duration is named only when it was sent. */
export function snoozedToast(r: { snoozed_until?: string | null } | null | undefined, minutes: number | undefined, now = new Date(), timeZone = 'Asia/Jerusalem'): string {
  const at = r?.snoozed_until ? Date.parse(r.snoozed_until) : NaN;
  if (!Number.isFinite(at)) return wt('snoozedToastPlain');
  const t = snoozeEnd(now, new Date(at), timeZone);
  return minutes !== undefined ? wt('snoozedToast', { d: snoozeLabel(minutes), t }) : wt('snoozedToastAt', { t });
}

function snoozeEnd(now: Date, end: Date, timeZone: string): string {
  const day = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  const hm = new Intl.DateTimeFormat(uiLocale(), { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(end);
  const days = Math.round((Date.parse(day(end)) - Date.parse(day(now))) / 86_400_000);
  if (days <= 0) return hm;
  return days === 1 ? tr('מחר {t}', { t: hm }) : tr('{n} ימים, {t}', { n: days, t: hm });
}

const SNOOZE_LIMITS = { min: 5, max: 43200, count: 12 } as const;

/** The settings editor's check before saving (the server repeats it): null = valid, else the Hebrew reason. */
export function snoozeProblem(s: SnoozeSettings): string | null {
  if (!Number.isInteger(s.max) || s.max < SNOOZE_LIMITS.min || s.max > SNOOZE_LIMITS.max) return tr('המקסימום הוא בין 5 דקות ל-30 ימים.');
  if (!s.durations.length || s.durations.length > SNOOZE_LIMITS.count) return tr('יש להציע בין משך אחד ל-12 משכים.');
  if (s.durations.some((d) => !Number.isInteger(d) || d < SNOOZE_LIMITS.min || d > s.max)) return tr('משך נדנוד ארוך מהמקסימום.');
  if (!s.durations.includes(s.default)) return tr('ברירת המחדל חייבת להיות אחד מהמשכים המוצעים.');
  return null;
}

/** Minutes from the editor's value and unit (minutes / hours / days). */
export function toMinutes(value: number, unit: 'min' | 'hour' | 'day'): number {
  return Math.round(value * (unit === 'min' ? 1 : unit === 'hour' ? 60 : 1440));
}

/** The price per m3 including VAT of a version (the tariffs card): water + sewage, VAT added for an ex-VAT price. */
export function priceIncVat(water: string, sewage: string, mode: 'ex_vat' | 'inc_vat', vatPercent: string | null): number | null {
  const unit = Number(water) + Number(sewage);
  if (!Number.isFinite(unit)) return null;
  if (mode === 'inc_vat') return Math.round(unit * 100) / 100;
  if (vatPercent === null) return null;
  return Math.round(unit * (1 + Number(vatPercent) / 100) * 100) / 100;
}

/** One signed term of an account's meter formula (the editor's row): +meter or −meter. */
export interface Term {
  sign: 1 | -1;
  meter_id: string;
}

/** The signed terms of a formula AST of + / − over meters; null when the formula holds anything else (a share, a coefficient). */
export function termsOf(ast: unknown): Term[] | null {
  const a = ast as { m?: string; op?: string; args?: unknown[] } | null;
  if (!a || typeof a !== 'object') return null;
  if (typeof a.m === 'string') return [{ sign: 1, meter_id: a.m }];
  if ((a.op === '+' || a.op === '-') && Array.isArray(a.args) && a.args.length >= 2) {
    const parts = a.args.map((x) => termsOf(x));
    if (parts.some((p) => p === null)) return null;
    const [first, ...rest] = parts as Term[][];
    return [...first, ...rest.flatMap((p) => (a.op === '-' ? p.map((t) => ({ ...t, sign: (t.sign * -1) as 1 | -1 })) : p))];
  }
  return null;
}

/** The formula AST of signed terms (the plus terms first, then the minus terms), or null without a plus term. */
export function astOf(terms: Term[]): Record<string, unknown> | null {
  const seen = new Set<string>();
  const clean = terms.filter((t) => t.meter_id && !seen.has(t.meter_id) && seen.add(t.meter_id));
  const plus = clean.filter((t) => t.sign > 0);
  const minus = clean.filter((t) => t.sign < 0);
  if (!plus.length) return null;
  let ast: Record<string, unknown> = { m: plus[0].meter_id };
  for (const t of plus.slice(1)) ast = { op: '+', args: [ast, { m: t.meter_id }] };
  for (const t of minus) ast = { op: '-', args: [ast, { m: t.meter_id }] };
  return ast;
}

/** Under the paid sum: what it became once bills that were paid were corrected, and the way there, each side by itself (BILL-CORRECTED-LIST-2820); nothing while no such
 * bill waits. A correction that was marked as paid itself no longer waits, and what it left to refund is still said. */
export function correctedParts(s: { corrected?: { paid: string; to_refund?: string; to_add?: string }; refund_marked?: string; paid_voided?: string }): string[] {
  const c = s.corrected;
  return [...(c ? [wt('tAfterFix', { sum: fmtIls(c.paid) })] : []), ...(c?.to_refund ? [wt('toRefund', { sum: fmtIls(c.to_refund) })] : []), ...(c?.to_add ? [wt('toAdd', { sum: fmtIls(c.to_add) })] : []),
    ...(s.refund_marked ? [wt('refundMarked', { sum: fmtIls(s.refund_marked) })] : []), ...(s.paid_voided ? [wt('paidVoided', { sum: fmtIls(s.paid_voided) })] : [])];
}

/** Beside the balance of a customer; what is to add is a part of the balance. */
export const balanceParts = (c: { to_refund?: string; to_add?: string; refund_marked?: string; paid_voided?: string }): string[] =>
  [...(c.to_add ? [wt('toAddOf', { sum: fmtIls(c.to_add) })] : []), ...(c.to_refund ? [wt('toRefund', { sum: fmtIls(c.to_refund) })] : []),
    ...(c.refund_marked ? [wt('refundMarked', { sum: fmtIls(c.refund_marked) })] : []), ...(c.paid_voided ? [wt('paidVoided', { sum: fmtIls(c.paid_voided) })] : [])];

/** Bills that are due and unpaid on `today` (YYYY-MM-DD): issued or sent with a due date before today. A bill that corrects a paid one
 * has no day to pay by (BILL-PAID-DIFFERENCE-2820). */
export function isLate(b: { state: BillState; due_date: string | null; after_payment?: boolean }, today: string): boolean {
  return !b.after_payment && (b.state === 'issued' || b.state === 'sent') && !!b.due_date && b.due_date < today;
}

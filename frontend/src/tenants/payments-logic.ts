/**
 * TENANTS-PAY-2690: the pure rules of the payments screen (design docs/changes/CR-TENANTS-2690.md sections 8.1 and 13 "Payments").
 * No DOM, no network: the screen (`tenants-payments.ts`) and its unit spec read these. Money is an integer of minor units (agorot)
 * end to end - the form turns the typed amount into minor units here, and the screen formats minor units back; there is no card,
 * bank or standing-order field anywhere.
 */
import type { TenantCharge, TenantChargeCounts, TenantChargeUnit } from '../api/generated/wire-tenants-payments';

export type Shown = TenantChargeUnit['state'];
export type CellState = Shown | 'none';
export type Means = NonNullable<TenantChargeUnit['means']>;
export type Currency = TenantCharge['currency'];
export type Recurrence = TenantCharge['recurrence'];
export type MarkAction = 'paid' | 'exempt' | 'unpaid';

/** The states in the order the screen counts and lists them: what needs attention first. */
export const STATES: readonly Shown[] = ['late', 'unpaid', 'reported', 'paid', 'exempt'];
export const MEANS: readonly Means[] = ['transfer', 'cash', 'cheque', 'app', 'other'];
export const CURRENCIES: readonly Currency[] = ['ILS', 'USD', 'EUR'];
export const KINDS = ['apartment', 'shop', 'office', 'storage', 'vacant'] as const;
export const DEFAULT_KINDS: readonly string[] = ['apartment', 'shop', 'office'];
export const TITLE_MAX = 80;
export const PAYEE_MAX = 120;
export const LINK_MAX = 200;
export const REFERENCE_MAX = 40;
export const AMOUNT_MAX = 100_000_000;

/** The typed amount ("1,250", "1250.5", "₪ 300") in minor units; null when it is not a positive amount with at most two decimals. */
export function minorOf(text: string): number | null {
  const t = String(text ?? '').replace(/[\s,₪$€]/g, '');
  const m = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(t);
  if (!m) return null;
  const minor = Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0') || 0);
  return minor >= 1 && minor <= AMOUNT_MAX ? minor : null;
}

/** Minor units as money in the page's language ("‏250 ‏₪", "₪250.50"); whole amounts without decimals. */
export function moneyText(minor: number, currency: string, lang: string): string {
  const whole = minor % 100 === 0;
  try {
    return new Intl.NumberFormat(lang === 'en' ? 'en-IL' : 'he-IL', {
      style: 'currency', currency, minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2,
    }).format(minor / 100);
  } catch {
    return `${(minor / 100).toFixed(whole ? 0 : 2)} ${currency}`;
  }
}

/** A period `YYYY-MM` as its month and year in the page's language ("מרץ 2027", "March 2027"). */
export function periodText(period: string, lang: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(period ?? '');
  if (!m) return period ?? '';
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 15));
  try {
    return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'he-IL', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d);
  } catch {
    return period;
  }
}

/** `YYYY-MM-DD` as `D.M.YYYY` ('' for none or a bad value). */
export function dayOf(ymd: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd ?? '');
  return m ? `${Number(m[3])}.${Number(m[2])}.${m[1]}` : '';
}

/** The local calendar day of an instant as `D.M.YYYY` ('' for none or a bad value). */
export function instantOf(iso: string | null | undefined): string {
  const t = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(t)) return '';
  const d = new Date(t);
  return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
}

export interface Kpis {
  counts: Record<Shown, number>;
  total: number;
  /** the share of the expected money marked paid, 0-100 */
  collectedPct: number;
  expected: number;
  collected: number;
}

export function kpisOf(c: TenantChargeCounts | null | undefined): Kpis {
  const counts = { unpaid: c?.unpaid ?? 0, late: c?.late ?? 0, reported: c?.reported ?? 0, paid: c?.paid ?? 0, exempt: c?.exempt ?? 0 };
  const expected = c?.expected_minor ?? 0;
  const collected = c?.collected_minor ?? 0;
  return { counts, total: c?.total ?? 0, expected, collected, collectedPct: expected > 0 ? Math.round((collected / expected) * 100) : 0 };
}

/** The marks the treasurer may give a row in its shown state (a row is never marked to the state it is already in). */
export function marksFor(state: Shown): MarkAction[] {
  const out: MarkAction[] = [];
  if (state !== 'paid') out.push('paid');
  if (state !== 'exempt') out.push('exempt');
  if (state === 'paid' || state === 'exempt' || state === 'reported') out.push('unpaid');
  return out;
}

// ------------------------------------------------------------------------------------------------ the new-demand form

export interface ChargeForm {
  title: string;
  amount: string;
  currency: Currency;
  due_date: string;
  recurrence: Recurrence;
  /** `all`: every unit of the default kinds; `floors`: the chosen floors (all kinds by `kinds`); `units`: exactly the chosen units */
  scope: 'all' | 'floors' | 'units';
  floors: string[];
  units: string[];
  kinds: string[];
  payee: string;
  pay_link: string;
}

export type ChargeField = 'title' | 'amount_minor' | 'due_date' | 'audience' | 'payee' | 'pay_link';
export type FormError = 'required' | 'too_long' | 'amount' | 'date' | 'audience' | 'card_like' | 'link';

export const emptyForm = (today: string): ChargeForm => ({
  title: '', amount: '', currency: 'ILS', due_date: today, recurrence: 'once', scope: 'all', floors: [], units: [], kinds: [...DEFAULT_KINDS], payee: '', pay_link: '',
});

/** True when a text has a digit run that passes the card check (13-19 digits, spaces or dashes allowed) or holds an IBAN - the
 * server's own rule (services/tenants/payments.py `looks_like_card_or_account`), so the form stops what the server refuses. */
export function looksLikeCardOrAccount(text: string): boolean {
  const value = String(text ?? '');
  for (const m of value.match(/\d(?:[ -]?\d){12,18}/g) ?? []) {
    const run = m.replace(/\D/g, '');
    if (run.length < 13 || run.length > 19) continue;
    let sum = 0;
    for (let i = 0; i < run.length; i++) {
      let d = Number(run[run.length - 1 - i]);
      if (i % 2 === 1) d = d > 4 ? d * 2 - 9 : d * 2;
      sum += d;
    }
    if (sum % 10 === 0) return true;
  }
  return /\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]){11,30}\b/.test(value.toUpperCase().replace(/-/g, ''));
}

export function validateCharge(f: ChargeForm): Partial<Record<ChargeField, FormError>> {
  const e: Partial<Record<ChargeField, FormError>> = {};
  const title = f.title.trim();
  if (!title) e.title = 'required';
  else if (title.length > TITLE_MAX) e.title = 'too_long';
  else if (looksLikeCardOrAccount(title)) e.title = 'card_like';
  if (minorOf(f.amount) === null) e.amount_minor = 'amount';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.due_date)) e.due_date = 'date';
  if ((f.scope === 'floors' && (!f.floors.length || !f.kinds.length)) || (f.scope === 'units' && !f.units.length) || (f.scope === 'all' && !f.kinds.length)) e.audience = 'audience';
  if (f.payee.trim().length > PAYEE_MAX) e.payee = 'too_long';
  else if (looksLikeCardOrAccount(f.payee)) e.payee = 'card_like';
  const link = f.pay_link.trim();
  if (link.length > LINK_MAX) e.pay_link = 'too_long';
  else if (link && !/^https:\/\/[^\s]+$/i.test(link)) e.pay_link = 'link';
  else if (looksLikeCardOrAccount(link)) e.pay_link = 'card_like';
  return e;
}

/** The body of POST /tenants/charges. Nothing else is sent: no card, bank or standing-order field exists. */
export function chargeBody(buildingId: string, f: ChargeForm): Record<string, unknown> {
  const audience = f.scope === 'units' ? { units: [...f.units] } : f.scope === 'floors' ? { floors: [...f.floors], kinds: [...f.kinds] } : { kinds: [...f.kinds] };
  return {
    building_id: buildingId, title: f.title.trim(), amount_minor: minorOf(f.amount) ?? 0, currency: f.currency, due_date: f.due_date, recurrence: f.recurrence,
    audience, payee: f.payee.trim(), pay_link: f.pay_link.trim(),
  };
}

/** The body of the treasurer's mark: a paid mark carries the means and the reference; the others carry neither. */
export function markBody(row: Pick<TenantChargeUnit, 'period' | 'revision'>, action: MarkAction, means: Means | '', reference: string): Record<string, unknown> {
  const body: Record<string, unknown> = { period: row.period, action, revision: row.revision };
  if (action === 'paid') {
    body.means = means || null;
    body.reference = reference.trim() || null;
  }
  return body;
}

export interface Refusal {
  key: 'charge_moved' | 'charge_closed' | 'means_reference' | 'card_like' | 'gone' | 'forbidden' | 'invalid';
  fields?: string[];
}

/** A refusal of the payments routes in the screen's words (the code decides; the message is the server's for anything else). */
export function refusalOf(status: number, code: string, details: Record<string, unknown> | null | undefined): Refusal {
  const d = details ?? {};
  const fields = Array.isArray(d.fields) ? d.fields.filter((x): x is string => typeof x === 'string') : [];
  const problems = Array.isArray(d.problems) ? d.problems.filter((p): p is Record<string, unknown> => !!p && typeof p === 'object') : [];
  if (code === 'tenants_charge_moved') return { key: 'charge_moved' };
  if (code === 'tenants_charge_closed') return { key: 'charge_closed' };
  if (code === 'tenants_means_reference') return { key: 'means_reference', fields };
  if (problems.some((p) => p.code === 'card_like')) return { key: 'card_like', fields: problems.map((p) => String(p.field ?? '')) };
  if (status === 404) return { key: 'gone' };
  if (status === 403) return { key: 'forbidden' };
  return { key: 'invalid', fields };
}

/** The page count of `total` items at `per` a page (at least 1). */
export function pagesOf(total: number, per: number): number {
  return per > 0 ? Math.max(1, Math.ceil(total / per)) : 1;
}

/** Today's local date as `YYYY-MM-DD` (the new-demand form's default due date). */
export function isoDay(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

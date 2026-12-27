/**
 * TENANTS-PAY-2690: the pure rules of the payments screen (design docs/changes/CR-TENANTS-2690.md sections 8.1 and 13 "Payments").
 * No DOM, no network: the screen (`tenants-payments.ts`) and its unit spec read these. Money is an integer of minor units (agorot)
 * end to end - the form turns the typed amount into minor units here, and the screen formats minor units back; there is no card,
 * bank or standing-order field anywhere.
 *
 * TENANTS-PAY-BY-SIZE-2730: a demand sets each unit's amount one of three ways (`Split`): the same amount for everyone (the body as
 * before), an amount per unit kind, or a rate per square metre with the unit's area rounded to a whole currency unit (`areaAmount`, the
 * server's `gate_payments.area_amount`). Areas travel as hundredths of a square metre (`areaOf` / `areaText`).
 */
import type { TenantCharge, TenantChargeCounts, TenantChargeUnit } from '../api/generated/wire-tenants-payments';
import { localeFor } from '../i18n/locale';

export type Shown = TenantChargeUnit['state'];
export type CellState = Shown | 'none';
export type Means = NonNullable<TenantChargeUnit['means']>;
export type Currency = TenantCharge['currency'];
export type Recurrence = TenantCharge['recurrence'];
export type MarkAction = 'paid' | 'exempt' | 'unpaid';
export type Split = TenantCharge['split'];

/** The states in the order the screen counts and lists them: what needs attention first. */
export const STATES: readonly Shown[] = ['late', 'unpaid', 'reported', 'paid', 'exempt'];
export const MEANS: readonly Means[] = ['transfer', 'cash', 'cheque', 'app', 'other'];
export const CURRENCIES: readonly Currency[] = ['ILS', 'USD', 'EUR'];
export const KINDS = ['apartment', 'shop', 'office', 'storage', 'parking', 'vacant'] as const; // the server's UNIT_KINDS, in its order
export type Kind = (typeof KINDS)[number];
export const SPLITS: readonly Split[] = ['same', 'kind', 'area'];
const DEFAULT_KINDS: readonly string[] = ['apartment', 'shop', 'office']; // no storeroom, no parking space, no vacant unit until pressed
export const TITLE_MAX = 80;
const PAYEE_MAX = 120;
const LINK_MAX = 200;
export const REFERENCE_MAX = 40;
const AMOUNT_MAX = 100_000_000;
const AREA_MAX = 10_000_000; // hundredths of a square metre: 100,000 m2 (the server's cap)

/** The typed amount ("1,250", "1250.5", "₪ 300") in minor units; null when it is not a positive amount with at most two decimals. */
export function minorOf(text: string): number | null {
  const t = String(text ?? '').replace(/[\s,₪$€]/g, '');
  const m = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(t);
  if (!m) return null;
  const minor = Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0') || 0);
  return minor >= 1 && minor <= AMOUNT_MAX ? minor : null;
}

/** TENANTS-PAY-BY-SIZE-2730: the typed area ("85.5", "1,200") in hundredths of a square metre; null when it is not a positive area
 * with at most two decimals, up to 100,000 m2. */
export function areaOf(text: string): number | null {
  const t = String(text ?? '').replace(/[\s,]/g, '');
  const m = /^(\d{1,6})(?:\.(\d{1,2}))?$/.exec(t);
  if (!m) return null;
  const centi = Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0') || 0);
  return centi >= 1 && centi <= AREA_MAX ? centi : null;
}

/** An area in hundredths of a square metre as the screen writes it ("85.5", "62", "120.37"); '' for none. */
export function areaText(centi: number | null | undefined, lang: string): string {
  if (typeof centi !== 'number' || !Number.isFinite(centi)) return '';
  try {
    return new Intl.NumberFormat(lang === 'en' ? 'en-IL' : localeFor(lang), { maximumFractionDigits: 2, useGrouping: false }).format(centi / 100);
  } catch {
    return String(centi / 100);
  }
}

/** The amount of an area at a rate per square metre, rounded to a whole currency unit, half up, in minor units - the server's rule
 * (85.50 m2 x 12.50 = 1068.75 -> 1069.00). */
export function areaAmount(centi: number, rateMinor: number): number {
  return Math.floor((centi * rateMinor + 5000) / 10000) * 100;
}

/** How a demand prices its units, in a few words: its amount, "by unit kind", or its rate per square metre. The words are the
 * screen's (payments-words.ts `SPLIT_WORDS`): this module holds no text. */
export function splitLabelOf(c: Pick<TenantCharge, 'split' | 'amount_minor' | 'area_rate_minor' | 'currency'>, lang: string,
  words: { byKind: () => string; perSqm: (rate: string) => string }): string {
  if (c.split === 'kind') return words.byKind();
  if (c.split === 'area') return words.perSqm(moneyText(c.area_rate_minor ?? 0, c.currency, lang));
  return moneyText(c.amount_minor, c.currency, lang);
}

/** Minor units as money in the page's language ("‏250 ‏₪", "₪250.50"); whole amounts without decimals. */
export function moneyText(minor: number, currency: string, lang: string): string {
  const whole = minor % 100 === 0;
  try {
    return new Intl.NumberFormat(lang === 'en' ? 'en-IL' : localeFor(lang), { // English keeps the Israeli region's money (row PAY)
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
    return new Intl.DateTimeFormat(localeFor(lang), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d);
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
  /** TENANTS-PAY-BY-SIZE-2730: how each unit's amount is set */
  split: Split;
  amount: string;
  /** the typed amount of each unit kind (`kind`); '' = that kind is not charged */
  kindAmounts: Record<Kind, string>;
  /** the typed rate per square metre (`area`) */
  rate: string;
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

export type ChargeField = 'title' | 'amount_minor' | 'kind_amounts' | 'area_rate_minor' | 'due_date' | 'audience' | 'payee' | 'pay_link';
export type FormError = 'required' | 'too_long' | 'amount' | 'date' | 'date_window' | 'audience' | 'card_like' | 'link';

export const emptyForm = (today: string): ChargeForm => ({
  title: '', split: 'same', amount: '', kindAmounts: { apartment: '', shop: '', office: '', storage: '', parking: '', vacant: '' }, rate: '', currency: 'ILS', due_date: today,
  recurrence: 'once', scope: 'all', floors: [], units: [], kinds: [...DEFAULT_KINDS], payee: '', pay_link: '',
});

/** The kinds a demand by kind charges: those with a typed amount, in the vocabulary's order. */
function pricedKinds(f: Pick<ChargeForm, 'kindAmounts'>): Kind[] {
  return KINDS.filter((k) => f.kindAmounts[k].trim() !== '');
}

// ------------------------------------------------------------------------------------------------ the card / IBAN check
// The server's rule (services/tenants/payments.py `refused_text`, security review 2026-12-15), both checked against
// contracts/fixtures/tenants_payments_card_vectors.json: digits of any script, separators of any kind dropped, every window of 13-19
// digits with a card's first digits and a valid checksum; an IBAN by country, length and mod-97. A best-effort net: the server decides.

type Join = 'all' | 'words' | 'separators';
type TextField = 'title' | 'reference' | 'payee' | 'pay_link';
const FIELD_RULES: Record<TextField, [Join, boolean]> = { title: ['all', true], reference: ['all', true], payee: ['words', false], pay_link: ['separators', false] };
const IBAN_LENGTHS: Record<string, number> = {
  AD: 24, AE: 23, AL: 28, AT: 20, AZ: 28, BA: 20, BE: 16, BG: 22, BH: 22, BR: 29, BY: 28, CH: 21, CR: 22, CY: 28, CZ: 24, DE: 22, DK: 18, DO: 28, EE: 20,
  EG: 29, ES: 24, FI: 18, FO: 18, FR: 27, GB: 22, GE: 22, GI: 23, GL: 18, GR: 27, GT: 28, HR: 21, HU: 28, IE: 22, IL: 23, IQ: 23, IS: 26, IT: 27, JO: 30,
  KW: 30, KZ: 20, LB: 28, LC: 32, LI: 21, LT: 20, LU: 20, LV: 21, MC: 27, MD: 24, ME: 22, MK: 19, MR: 27, MT: 31, MU: 30, NL: 18, NO: 15, PK: 24, PL: 28,
  PS: 29, PT: 25, QA: 29, RO: 24, RS: 22, SA: 24, SC: 31, SE: 24, SI: 19, SK: 24, SM: 27, ST: 25, SV: 28, TL: 23, TN: 24, TR: 26, UA: 29, VA: 22, VG: 24,
  XK: 20,
};
// the zero of each decimal-digit block (NFKC already folds the full-width and mathematical digits to ASCII)
const DIGIT_ZEROS = [0x660, 0x6f0, 0x7c0, 0x966, 0x9e6, 0xa66, 0xae6, 0xb66, 0xbe6, 0xc66, 0xce6, 0xd66, 0xde6, 0xe50, 0xed0, 0xf20, 0x1040, 0x1090,
  0x17e0, 0x1810, 0x1946, 0x19d0, 0x1a80, 0x1a90, 0x1b50, 0x1bb0, 0x1c40, 0x1c50, 0xa620, 0xa8d0, 0xa900, 0xa9d0, 0xa9f0, 0xaa50, 0xabf0];

/** The text as [character, index in the original] after NFKC, every decimal digit of any script written as an ASCII digit. */
function folded(text: string): [string, number][] {
  const out: [string, number][] = [];
  let i = 0;
  for (const ch of text) {
    for (const c of ch.normalize('NFKC')) {
      const cp = c.codePointAt(0) ?? 0;
      const zero = cp > 0x7f && /\p{Nd}/u.test(c) ? DIGIT_ZEROS.find((z) => cp >= z && cp <= z + 9) : undefined;
      out.push([zero !== undefined ? String(cp - zero) : c, i]);
    }
    i += ch.length;
  }
  return out;
}

function luhn(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) d = d > 4 ? d * 2 - 9 : d * 2;
    sum += d;
  }
  return sum % 10 === 0;
}

const cardPrefix = (w: string) => '3456'.includes(w[0]) || (w[0] === '2' && Number(w.slice(0, 4)) >= 2221 && Number(w.slice(0, 4)) <= 2720);

function digitRuns(text: string, join: Join): string[] {
  const chars = folded(text).map(([c]) => c);
  if (join === 'all') return [chars.filter((c) => c >= '0' && c <= '9').join('')];
  const runs: string[] = [];
  let cur = '';
  let letters = 0;
  for (const c of chars) {
    if (c >= '0' && c <= '9') {
      cur += c;
      letters = 0;
    } else if (/\p{M}/u.test(c)) {
      continue; // a mark belongs to the letter before it
    } else if (/\p{L}/u.test(c)) {
      letters += 1;
      if (join === 'separators' || letters >= 2) {
        if (cur) runs.push(cur);
        cur = '';
      }
    } else {
      letters = 0; // a space, a dash, a dot, a slash, any other sign: the digits around it are joined
    }
  }
  if (cur) runs.push(cur);
  return runs;
}

/** Every window of 13-19 joined digits with a card's first digits and a valid checksum. */
function looksLikeCard(text: string, join: Join = 'all'): boolean {
  for (const run of digitRuns(String(text ?? ''), join)) {
    for (let size = 13; size <= Math.min(19, run.length); size++) {
      for (let at = 0; at + size <= run.length; at++) {
        const w = run.slice(at, at + size);
        if (cardPrefix(w) && luhn(w)) return true;
      }
    }
  }
  return false;
}

function ibanOk(candidate: string): boolean {
  const moved = candidate.slice(4) + candidate.slice(0, 4);
  let rest = 0;
  for (const c of moved) {
    const v = parseInt(c, 36);
    for (const d of String(v)) rest = (rest * 10 + Number(d)) % 97;
  }
  return rest === 1;
}

/** The IBANs of a text as [first, last] indexes of the original text (separators dropped, no word boundary, mod-97). */
function ibanSpans(text: string): [number, number][] {
  const compact = folded(String(text ?? '')).map(([c, i]) => [c.toUpperCase(), i] as [string, number]).filter(([c]) => /^[0-9A-Z]$/.test(c));
  const letters = compact.map(([c]) => c).join('');
  const out: [number, number][] = [];
  let at = 0;
  while (at <= letters.length - 15) {
    const size = IBAN_LENGTHS[letters.slice(at, at + 2)];
    if (size && /^\d\d$/.test(letters.slice(at + 2, at + 4)) && at + size <= letters.length && ibanOk(letters.slice(at, at + size))) {
      out.push([compact[at][1], compact[at + size - 1][1]]);
      at += size;
    } else {
      at += 1;
    }
  }
  return out;
}

const looksLikeIban = (text: string): boolean => ibanSpans(text).length > 0;

/** A card number (every digit joined) or an IBAN - the strictest rule (the title and the reference). */
export const looksLikeCardOrAccount = (text: string): boolean => looksLikeCard(text, 'all') || looksLikeIban(text);

/** Whether a free text of this field is refused as card-like: the server's `refused_text`. In the payee and the link an IBAN is the
 * committee's own account (owner decision) and is taken out before the card check. */
export function refusedText(field: TextField, text: string): boolean {
  const [join, iban] = FIELD_RULES[field];
  let value = String(text ?? '');
  const spans = ibanSpans(value);
  if (spans.length && iban) return true;
  for (const [first, last] of [...spans].reverse()) value = `${value.slice(0, first)} IBAN ${value.slice(last + 1)}`;
  return looksLikeCard(value, join);
}

/** The payment link: one https address of a named host (the server's `_link_field`): ASCII only, no spaces, quotes or backslash, no
 * user-info before the host (a look-alike), a host name with a dot, an optional port. */
function linkProblem(link: string): 'link' | 'card_like' | null {
  if (!link) return null;
  if (!link.startsWith('https://') || /[^\x20-\x7e]/.test(link) || /[\s<>"'`\\]/.test(link)) return 'link';
  const rest = link.slice('https://'.length);
  const netloc = rest.split(/[/?#]/, 1)[0];
  const m = /^([a-z0-9.-]+)(?::(\d{1,5}))?$/i.exec(netloc);
  if (!m || netloc.includes('@')) return 'link';
  const host = m[1].toLowerCase();
  if (host.length < 4 || host.length > 253 || !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(host)) return 'link';
  if (m[2] !== undefined && Number(m[2]) > 65535) return 'link';
  return refusedText('pay_link', link) ? 'card_like' : null;
}

/** The due dates a new demand may have on day `on` (the server's `due_window`): a monthly demand from a month back to a year ahead, a
 * one-off demand a year either way; the day kept inside a shorter month. */
export function dueWindow(recurrence: Recurrence, on: string): [string, string] {
  const shift = (months: number) => {
    const [y, m, d] = on.split('-').map(Number);
    const total = y * 12 + (m - 1) + months;
    const ny = Math.floor(total / 12);
    const nm = (total % 12) + 1;
    const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
    const p = (n: number, w = 2) => String(n).padStart(w, '0');
    return `${p(ny, 4)}-${p(nm)}-${p(Math.min(d, last))}`;
  };
  return [shift(recurrence === 'monthly' ? -1 : -12), shift(12)];
}

/** The new-demand form's own check before the server (`today`: the site's day, for the due date window; without it no window). */
export function validateCharge(f: ChargeForm, today?: string): Partial<Record<ChargeField, FormError>> {
  const e: Partial<Record<ChargeField, FormError>> = {};
  const title = f.title.trim();
  if (!title) e.title = 'required';
  else if (title.length > TITLE_MAX) e.title = 'too_long';
  else if (refusedText('title', title)) e.title = 'card_like';
  if (f.split === 'same' && minorOf(f.amount) === null) e.amount_minor = 'amount';
  if (f.split === 'kind') {
    const typed = pricedKinds(f);
    if (!typed.length) e.kind_amounts = 'required';
    else if (typed.some((k) => minorOf(f.kindAmounts[k]) === null)) e.kind_amounts = 'amount';
  }
  if (f.split === 'area' && minorOf(f.rate) === null) e.area_rate_minor = 'amount';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.due_date)) e.due_date = 'date';
  else if (today && /^\d{4}-\d{2}-\d{2}$/.test(today)) {
    const [low, high] = dueWindow(f.recurrence, today);
    if (f.due_date < low || f.due_date > high) e.due_date = 'date_window';
  }
  const noKinds = f.split !== 'kind' && !f.kinds.length; // by kind, the kinds with an amount are the audience's kinds
  if ((f.scope === 'floors' && (!f.floors.length || noKinds)) || (f.scope === 'units' && !f.units.length) || (f.scope === 'all' && noKinds)) e.audience = 'audience';
  if (f.payee.trim().length > PAYEE_MAX) e.payee = 'too_long';
  else if (refusedText('payee', f.payee.trim())) e.payee = 'card_like';
  const link = f.pay_link.trim();
  const linkError = link.length > LINK_MAX ? 'too_long' : linkProblem(link);
  if (linkError) e.pay_link = linkError;
  return e;
}

/** The body of POST /tenants/charges (and of its preview). Nothing else is sent: no card, bank or standing-order field exists.
 * TENANTS-PAY-BY-SIZE-2730: the same amount for everyone sends the body as before; by kind, `kind_amounts` and the kinds with an amount
 * as the audience's kinds; by area, `area_rate_minor`. Only the chosen way's field is sent (the server refuses another way's). */
export function chargeBody(buildingId: string, f: ChargeForm): Record<string, unknown> {
  const kinds = f.split === 'kind' ? pricedKinds(f) : [...f.kinds];
  const audience = f.scope === 'units' ? { units: [...f.units] } : f.scope === 'floors' ? { floors: [...f.floors], kinds } : { kinds };
  const way: Record<string, unknown> = f.split === 'kind'
    ? { split: 'kind', kind_amounts: Object.fromEntries(pricedKinds(f).map((k) => [k, minorOf(f.kindAmounts[k]) ?? 0])) }
    : f.split === 'area' ? { split: 'area', area_rate_minor: minorOf(f.rate) ?? 0 } : { amount_minor: minorOf(f.amount) ?? 0 };
  return {
    building_id: buildingId, title: f.title.trim(), ...way, currency: f.currency, due_date: f.due_date, recurrence: f.recurrence,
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
  key: 'charge_moved' | 'charge_closed' | 'already_opened' | 'same_now' | 'means_reference' | 'card_like' | 'has_payments' | 'date_window' | 'link' | 'split_units' | 'gone' | 'forbidden' | 'invalid';
  fields?: string[];
}

/** A refusal of the payments routes in the screen's words (the code decides; the message is the server's for anything else). */
export function refusalOf(status: number, code: string, details: Record<string, unknown> | null | undefined): Refusal {
  const d = details ?? {};
  const fields = Array.isArray(d.fields) ? d.fields.filter((x): x is string => typeof x === 'string') : [];
  const problems = Array.isArray(d.problems) ? d.problems.filter((p): p is Record<string, unknown> => !!p && typeof p === 'object') : [];
  if (code === 'tenants_charge_moved') return { key: 'charge_moved' };
  if (code === 'tenants_charge_closed') return { key: 'charge_closed' };
  if (code === 'tenants_charge_already_opened') return { key: 'already_opened' }; // PAYMENT-ASK-ONCE-2820
  if (code === 'tenants_charge_same_now') return { key: 'same_now' };
  if (code === 'tenants_means_reference') return { key: 'means_reference', fields };
  if (code === 'tenants_charge_has_payments') return { key: 'has_payments' };
  if (code === 'tenants_split_units') return { key: 'split_units', fields }; // TENANTS-PAY-BY-SIZE-2730: a unit the way cannot price
  if (problems.some((p) => p.code === 'card_like')) return { key: 'card_like', fields: problems.map((p) => String(p.field ?? '')) };
  if (problems.some((p) => p.code === 'date_window')) return { key: 'date_window', fields: ['due_date'] };
  if (problems.some((p) => p.code === 'https_link')) return { key: 'link', fields: ['pay_link'] };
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

/** TENANTS-ANSWERS-B-2690 Q14: the residents' "I paid" notes of a unit's row, in reporting order (the server sends `reporters` - and so
 * the notes - to the treasurer and the management only; an empty note or a purged card's note is left out). */
export function notesOf(row: { reporters?: readonly { note?: string }[] | null }): string[] {
  return (row.reporters ?? []).map((p) => (p.note ?? '').trim()).filter(Boolean);
}

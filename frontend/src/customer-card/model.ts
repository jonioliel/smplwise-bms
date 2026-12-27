/**
 * CUSTOMER-CARD-2780: the rules of the customer card that do not depend on a screen (no DOM, no words): what a customer holds and since
 * when, what is still to pay, who may already be the same customer, how sure a proposed link is, and which bills a resident may see.
 * The mockup reads them on invented data; the server base answers the same questions on the real tables.
 */

import { addDays, dayKeyParts } from '../format/day-key';
import { zonedInstant } from '../water/zone-time';

/** A closed date range; `until` is the last day (null: still running). */
export interface Period {
  from: string;
  until: string | null;
}

export interface Holding extends Period {
  id: string;
  /** The key of the place's own type (a shop, a storage room, a whole floor): its word and its icon come from the site's list. */
  type: string;
  /** The unit or the floor of the building it stands for ('' : a place of another building). */
  place: string;
  /** What is held, in words ("the whole of floor 3", "unit 412"). */
  what: string;
  where: string;
  whole?: boolean;
  /** HH:MM, of a stay that begins or ends inside a day. `left`: it ended at that hour, today too. */
  fromTime?: string;
  untilTime?: string;
  left?: boolean;
  /** The unit in the building's own screen. */
  href?: string;
}

export type ContactRole = 'main' | 'owner' | 'renter' | 'accounts' | 'staff';

export interface Contact {
  id: string;
  name: string;
  role: ContactRole;
  phone: string;
  app: boolean;
  /** Receives the customer's bills in the residents' app. */
  bills: boolean;
  /** The last day he receives them for, when a turnover set one. */
  billsUntil?: string;
  /** His role in the words of his resident card ('' : the role above says it). */
  words?: string;
  /** How he is reached, when the server says it. */
  channel?: 'app' | 'wa' | 'none';
  left?: boolean;
  /** Of a building whose residents the user reads and does not manage. */
  readOnly?: boolean;
  href?: string;
}

export type Utility = 'power' | 'water' | 'house';
/** corrected: it corrects a bill that was marked as paid, so only the difference is left, with no day to pay by. */
export type BillState = 'open' | 'late' | 'paid' | 'corrected';

export interface Bill {
  id: string;
  utility: Utility;
  number: string;
  /** The first and the last day the bill covers. */
  from: string;
  to: string;
  /** '' : no due date was stored, so the bill is never late. */
  due: string;
  amount: number;
  /** What is left to pay of a corrected bill, and of one that was paid in part, as the server counted it; of any other bill it is `amount`. */
  left?: number;
  /** Of a bill that corrects a paid one, also when it is to pay as any bill: to what was paid before it, below 0 to refund. */
  difference?: number;
  /** It was marked as paid with this to refund. */
  refundMarked?: number;
  state: BillState;
  /** What it is for, when the period does not say it (a charge of the building). */
  title?: string;
  /** The state in other words than the three (reported as paid, exempt). */
  said?: string;
  href?: string;
}

/** A meter of the customer's accounts; its values, graphs and calibration are on its own page (`href`) and only there. */
export interface MeterLink {
  id: string;
  utility: 'power' | 'water';
  name: string;
  href: string;
  /** The days it counted for him (the last one included): before and after them it counted for somebody else. No `until`: it still does. */
  from?: string;
  until?: string;
}

/** The first moment of a day where the building is. */
const midnight = (key: string, zone: string): Date => {
  const [y, mo, d] = dayKeyParts(key);
  return zonedInstant({ y, mo, d, h: 0, mi: 0 }, zone);
};
/** What is asked of a meter: the last `days` until now, or until his last day, and never a day on which it counted for somebody else. */
export function askedOf(m: Pick<MeterLink, 'from' | 'until'>, days: number, now: Date, zone: string): { from: Date; to: Date } {
  const end = m.until ? midnight(addDays(m.until, 1), zone) : now;
  const to = end < now ? end : now;
  const back = new Date(to.getTime() - days * 86_400_000);
  const first = m.from ? midnight(m.from, zone) : back;
  const from = first > back ? first : back;
  return { from: from < to ? from : to, to };
}

export interface Inquiry {
  id: string;
  kind: 'ticket' | 'message';
  title: string;
  when: string;
  open: boolean;
  href?: string;
}

export interface AccessLine {
  id: string;
  kind: 'door' | 'card' | 'visitor';
  title: string;
  detail: string;
  on: boolean;
}

/** One month of consumption; null: no reading (a gap, never an invented number). */
export interface MonthUse {
  month: string;
  value: number | null;
}

/** The differences of paid bills that were corrected, each side by itself and never one against the other; absent when there is nothing to say. */
export interface Sides {
  refund?: number;
  /** A part of what is to pay. */
  add?: number;
  /** What was to refund when a correction was marked as paid; nothing says whether the money went back. */
  marked?: number;
  /** It was marked as paid, and the bill that corrected it was voided. */
  voided?: number;
}

/** The server's two sums of the corrected bills, as the screens read them. */
export const sidesOf = (b: { to_refund?: string; to_add?: string; refund_marked?: string; paid_voided?: string }): Sides =>
  ({ ...(b.to_refund ? { refund: Number(b.to_refund) } : {}), ...(b.to_add ? { add: Number(b.to_add) } : {}), ...(b.refund_marked ? { marked: Number(b.refund_marked) } : {}),
    ...(b.paid_voided ? { voided: Number(b.paid_voided) } : {}) });

export interface Customer {
  id: string;
  kind: 'company' | 'person';
  name: string;
  /** '' until the first account is opened: the number is given once and never again. */
  number: string;
  taxId: string;
  phone: string;
  email: string;
  since: string;
  holdings: readonly Holding[];
  contacts: readonly Contact[];
  bills: readonly Bill[];
  inquiries: readonly Inquiry[];
  access: readonly AccessLine[];
  power: readonly MonthUse[];
  water: readonly MonthUse[];
  accounts: { power: number; water: number };
  meters?: readonly MeterLink[];
  /** He has meters whose readings are closed to this reader: the consumption is what his last bill counted. */
  useByBill?: boolean;
  /** He also has places or people this caller may not see, so nobody says here that he left. */
  elsewhere?: boolean;
  /** Some parts are closed to this reader. It is said of every customer alike, so it tells nothing about this one. */
  partial?: boolean;
  /** What waits for payment in electricity and water, as the server counted it (without it: counted from `bills`). */
  owed?: { toPay: number; open: number; late: boolean } & Sides;
  /** A utility with more bills than are listed here: how many are, how many there are, and where all of them are. */
  moreBills?: readonly { utility: 'power' | 'water'; listed: number; all: number; href: string }[];
  /** A backup from before him was restored, and his bills are not in it. */
  billsLost?: boolean;
  /** The parts this reader does not get: their module is off, or he may not open their screen. */
  without?: readonly CardPart[];
}

export type CardPart = 'units' | 'people' | 'bills' | 'use' | 'inquiries';

/** What waits for payment in electricity and water; the charges of the building are other money, and are told beside it. */
export function owedOf(c: Pick<Customer, 'owed' | 'bills'>): { toPay: number; open: number; late: boolean } & Sides {
  const mine = c.bills.filter((b) => b.utility !== 'house');
  return c.owed ?? { toPay: toPay(mine), open: unpaid(mine).length, late: mine.some((b) => b.state === 'late') };
}

export const isRunning = (p: Period & Pick<Partial<Holding>, 'left'>, today: string): boolean => !p.left && p.from <= today && (p.until === null || p.until >= today);

/** The last day of whoever left every place he had; '' while he holds one, waits for one, or never had one. */
export const lastDay = (list: readonly Holding[], today: string): string =>
  (list.length && list.every((h) => h.until && h.until < today) ? list.map((h) => h.until ?? '').sort().at(-1) ?? '' : '');

/** What the customer holds today first, then what has ended, the latest first. */
export function holdingsInOrder(list: readonly Holding[], today: string): Holding[] {
  const at = (h: Holding) => (isRunning(h, today) ? 0 : 1);
  return [...list].sort((a, b) => at(a) - at(b) || (at(a) === 0 ? a.from.localeCompare(b.from) : b.from.localeCompare(a.from)));
}

const cents = (x: number): number => Math.round(x * 100);
export const toPay = (bills: readonly Bill[]): number => bills.reduce((n, b) => n + (b.state === 'paid' ? 0 : cents(b.left ?? b.amount)), 0) / 100;
export const unpaid = (bills: readonly Bill[]): Bill[] => bills.filter((b) => b.state !== 'paid' && b.left !== 0);
/** What waits for payment first (the earliest due date first), then the paid ones, the latest first. */
export function billsInOrder(bills: readonly Bill[]): Bill[] {
  const at = (b: Bill) => (unpaid([b]).length ? 0 : 1);
  return [...bills].sort((a, b) => at(a) - at(b) || (at(a) === 0 ? a.due.localeCompare(b.due) : b.to.localeCompare(a.to)));
}

/** The last month that has a reading, and how far it is from the same month a year before (whole percents; null: nothing to compare). */
export function lastUse(list: readonly MonthUse[]): { month: string; value: number; change: number | null } | null {
  const last = [...list].reverse().find((m) => m.value !== null);
  if (!last || last.value === null) return null;
  const year = `${Number(last.month.slice(0, 4)) - 1}${last.month.slice(4)}`;
  const before = list.find((m) => m.month === year)?.value ?? null;
  return { month: last.month, value: last.value, change: before ? Math.round(((last.value - before) / before) * 100) : null };
}

/**
 * The unbreakable rule: a person sees the bills of HIS customer only, and only those whose whole period lies inside the time he is there.
 * A bill that started before he moved in belongs to whoever was there before, even when it was sent after.
 */
export const billsSeenBy = (bills: readonly Bill[], stay: Period): Bill[] => bills.filter((b) => b.from >= stay.from && (stay.until === null || b.to <= stay.until));
export const useSeenBy = (list: readonly MonthUse[], stay: Period): MonthUse[] => list.filter((m) => `${m.month}-01` >= stay.from && (stay.until === null || `${m.month}-01` <= stay.until));

// ------------------------------------------------------------------------------------------------ is it the same customer?

export type Reason = 'phone' | 'tax' | 'name' | 'unit';
export interface Person {
  name: string;
  phone: string;
  taxId: string;
}
interface SameHit<C extends Person = Person> {
  customer: C;
  reasons: Reason[];
}

/** Digits only, the country code folded: a number typed in two ways is one number. */
export function phoneDigits(raw: string): string {
  const d = raw.replace(/\D/g, '');
  return d.startsWith('972') ? `0${d.slice(3)}` : d;
}

/** The words of a name without the company's legal form, marks and doubled spaces. */
export function plainName(raw: string): string {
  return raw
    // i18n-keep: the legal suffix people type in the name of a company, taken off before two names are compared
    .replace(/בע["״”]?מ|\bltd\.?|\binc\.?/gi, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .toLowerCase();
}

/** The customers that may be the one being typed, the surest first. A name alone is a question, never an answer. */
export function sameCustomers<C extends Person>(typed: Person, known: readonly C[]): SameHit<C>[] {
  const phone = phoneDigits(typed.phone);
  const tax = typed.taxId.replace(/\D/g, '');
  const name = plainName(typed.name);
  const out: SameHit<C>[] = [];
  for (const customer of known) {
    const reasons: Reason[] = [];
    if (tax && customer.taxId.replace(/\D/g, '') === tax) reasons.push('tax');
    if (phone && phoneDigits(customer.phone) === phone) reasons.push('phone');
    if (name && plainName(customer.name) === name) reasons.push('name');
    if (reasons.length) out.push({ customer, reasons });
  }
  const weight = (h: SameHit) => (h.reasons.includes('tax') ? 4 : 0) + (h.reasons.includes('phone') ? 2 : 0) + (h.reasons.includes('name') ? 1 : 0);
  return out.sort((a, b) => weight(b) - weight(a));
}

/** A customer of the bills beside the tenant he may be. */
export interface Proposal {
  id: string;
  customer: { name: string; number: string };
  /** '' : nobody was found. */
  person: string;
  unit: string;
  reasons: readonly Reason[];
  sure: boolean;
  /** What only the customer of the unit has, and what the two write differently: the bills get the first, and keep their own of the second. */
  adds?: readonly string[];
  differs?: readonly { field: string; bills: string; residents: string }[];
  /** Since when, who was there before him, and how many bills he has - when they are known. */
  from?: string;
  before?: string;
  bills?: number;
}

/** A proposed link is sure when two independent facts agree; one fact is something to look at. Nothing is ever linked without a press. */
export const isSure = (reasons: readonly Reason[]): boolean => reasons.includes('tax') || reasons.length >= 2;

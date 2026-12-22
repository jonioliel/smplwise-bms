/**
 * CUSTOMER-CARD-2780: the rules of the customer card that do not depend on a screen (no DOM, no words): what a customer holds and since
 * when, what is still to pay, who may already be the same customer, how sure a proposed link is, and which bills a resident may see.
 * The mockup reads them on invented data; the server base answers the same questions on the real tables.
 */

/** A closed date range; `until` is the last day (null: still running). */
export interface Period {
  from: string;
  until: string | null;
}

export interface Holding extends Period {
  id: string;
  /** What is held, in words ("the whole of floor 3", "unit 412"). */
  what: string;
  where: string;
  whole?: boolean;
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
}

export type Utility = 'power' | 'water' | 'house';
export type BillState = 'open' | 'late' | 'paid';

export interface Bill {
  id: string;
  utility: Utility;
  number: string;
  /** The first and the last day the bill covers. */
  from: string;
  to: string;
  due: string;
  amount: number;
  state: BillState;
}

export interface Inquiry {
  id: string;
  kind: 'ticket' | 'message';
  title: string;
  when: string;
  open: boolean;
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
}

export const isRunning = (p: Period, today: string): boolean => p.from <= today && (p.until === null || p.until >= today);

/** What the customer holds today first, then what has ended, the latest first. */
export function holdingsInOrder(list: readonly Holding[], today: string): Holding[] {
  const at = (h: Holding) => (isRunning(h, today) ? 0 : 1);
  return [...list].sort((a, b) => at(a) - at(b) || (at(a) === 0 ? a.from.localeCompare(b.from) : b.from.localeCompare(a.from)));
}

const cents = (x: number): number => Math.round(x * 100);
export const toPay = (bills: readonly Bill[]): number => bills.reduce((n, b) => n + (b.state === 'paid' ? 0 : cents(b.amount)), 0) / 100;
export const unpaid = (bills: readonly Bill[]): Bill[] => bills.filter((b) => b.state !== 'paid');
/** What waits for payment first (the earliest due date first), then the paid ones, the latest first. */
export function billsInOrder(bills: readonly Bill[]): Bill[] {
  const at = (b: Bill) => (b.state === 'paid' ? 1 : 0);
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
export interface SameHit<C extends Person = Person> {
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

/** A proposed link is sure when two independent facts agree; one fact is something to look at. Nothing is ever linked without a press. */
export const isSure = (reasons: readonly Reason[]): boolean => reasons.includes('tax') || reasons.length >= 2;

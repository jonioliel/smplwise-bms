/**
 * CUSTOMER-TURNOVER-UI-2780: the rules of the turnover screen that need no screen (no DOM, no words): what is sent, the days nobody holds the
 * place, what a sentence of the server asks the person to do, and when the action may be approved. The server decides everything again.
 * A code is what the screen decides by; a code this file does not know still shows its sentence and is handled as the general case.
 */
import { addDays, daysInclusive } from '../format/day-key';
import type { AccountRef, NextAsk, ResidentAsk, TurnoverAsk, TypedAsk } from '../api/customer-turnover';
import type { CustomerCard, CustomerHolding } from '../api/generated/wire-customers';
import type { Turnover, TurnoverAccount, TurnoverIssue, TurnoverManual, TurnoverPreview, TurnoverReading, TurnoverSame } from '../api/generated/wire-customer-turnover';
import type { TurnoverStart } from './turnover';

export type Who = 'new' | 'known' | 'none';

/** What was chosen so far. `accounts` and `leaving` stay null until somebody changes what the server proposes. */
export interface Choice {
  endsOn: string;
  /** HH:MM when the place passes inside a day; '' = the whole day. `endsLater`: the second of an hour that came twice. */
  endsTime: string;
  endsLater: boolean;
  startsOn: string;
  startsTime: string;
  startsLater: boolean;
  /** What a person read on the meters. */
  typed: readonly TypedAsk[];
  who: Who;
  kind: 'person' | 'company';
  name: string;
  phone: string;
  taxId: string;
  email: string;
  customerId: string;
  /** A billing customer nobody linked yet, recognised as the new one. */
  billingId: string;
  contacts: readonly string[];
  notSame: readonly string[];
  /** The resident card of who enters: what the server proposes, none, or one that is there already (`residentId`). */
  resident: 'proposed' | 'none' | 'linked';
  residentId: string;
  /** Who is registered for a business. */
  residentName: string;
  accounts: readonly AccountRef[] | null;
  leaving: readonly string[] | null;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** The day another form already said the next customer comes in; '' when it said none. */
export const saidStart = (start: TurnoverStart | null): string => (start?.startsOn && DAY.test(start.startsOn) ? start.startsOn : '');
/** The form as it opens: the last day was yesterday, the next customer starts today. `start`: what was already typed about him in another form. */
export function freshChoice(today: string, endedOn: string | null = null, start: TurnoverStart | null = null, endedAt = ''): Choice {
  const startsOn = saidStart(start) || today;
  return {
    endsOn: endedOn ?? addDays(startsOn, -1), endsTime: endedAt, endsLater: false, startsOn, startsTime: endedOn === startsOn ? endedAt : '', startsLater: false, typed: [], who: 'new', kind: start?.kind ?? 'person', name: start?.name?.trim() ?? '', phone: start?.phone?.trim() ?? '',
    taxId: start?.taxId?.trim() ?? '', email: start?.email?.trim() ?? '',
    customerId: '', billingId: '', contacts: [], notSame: [], resident: 'proposed', residentId: '', residentName: '', accounts: null, leaving: null,
  };
}
const WHO_ENTERS: readonly (keyof Choice)[] = ['who', 'customerId', 'billingId', 'phone', 'email'];
const LEAVES: readonly (keyof Choice)[] = ['endsOn', 'endsTime', 'endsLater'];
const ENTERS: readonly (keyof Choice)[] = ['startsOn', 'startsTime', 'startsLater'];
/** The choice with a change. A card that was recognised belongs to the person it was recognised for, so another person is asked about again.
 * What was read on a meter, and which of two equal hours was meant, belong to their moment, so another moment is asked about again. */
export function changed(c: Choice, more: Partial<Choice>): Choice {
  const other = (keys: readonly (keyof Choice)[]) => keys.some((k) => k in more && more[k] !== c[k]);
  const [ends, starts] = [other(LEAVES), other(ENTERS)];
  return {
    ...c, ...(c.resident === 'linked' && other(WHO_ENTERS) ? { resident: 'proposed' as const, residentId: '' } : {}),
    ...(ends ? { endsLater: false } : {}), ...(starts ? { startsLater: false } : {}),
    ...(ends || starts ? { typed: c.typed.filter((x) => (x.side === 'closing' ? !ends : !starts)) } : {}), ...more,
  };
}
/** Where the next customer starts while nobody said so: in the moment the other one leaves. */
export const following = (c: Pick<Choice, 'endsOn' | 'endsTime' | 'endsLater'>): Pick<Choice, 'startsOn' | 'startsTime' | 'startsLater'> =>
  c.endsTime ? { startsOn: c.endsOn, startsTime: c.endsTime, startsLater: c.endsLater } : { startsOn: addDays(c.endsOn, 1), startsTime: '', startsLater: false };
/** The two are one moment: one reading, and one answer about an hour that came twice. */
export const together = (c: Pick<Choice, 'endsOn' | 'endsTime' | 'startsOn' | 'startsTime'>): boolean => leavesAt(c) === entersAt(c);
const leavesAt = (c: Pick<Choice, 'endsOn' | 'endsTime'>): string => (c.endsTime ? `${c.endsOn} ${c.endsTime}` : `${addDays(c.endsOn, 1)} 00:00`);
const entersAt = (c: Pick<Choice, 'startsOn' | 'startsTime'>): string => `${c.startsOn} ${c.startsTime || '00:00'}`;

/** The stay the dialog is about: of this unit (or floor) the one that runs, else the one that ended last. Never another place of the customer. */
export function stayOf(holdings: readonly CustomerHolding[], placeId: string): CustomerHolding | null {
  const here = holdings.filter((h) => h.unit_id === placeId || h.floor_id === placeId || h.id === placeId);
  return here.find((h) => h.running) ?? [...here].sort((a, b) => (b.ends_on ?? '9999').localeCompare(a.ends_on ?? '9999'))[0] ?? null;
}
/** The customer already left: the last day is known, and only who enters is still open. */
export const hasLeft = (h: Pick<CustomerHolding, 'running' | 'ends_on' | 'ends_time'>, today: string): boolean =>
  !h.running && !!h.ends_on && (h.ends_on < today || (h.ends_on === today && !!h.ends_time));

export type Problem = 'end' | 'start' | 'order' | 'name' | 'customer';
export function problemsOf(c: Choice): Problem[] {
  const out: Problem[] = [];
  if (!DAY.test(c.endsOn)) out.push('end');
  if (c.who !== 'none') {
    if (!DAY.test(c.startsOn)) out.push('start');
    else if (!out.length && entersAt(c) < leavesAt(c)) out.push('order');
    if (c.who === 'new' && !c.name.trim()) out.push('name');
    if (c.who === 'known' && !c.customerId) out.push('customer');
  }
  return out;
}

export interface Empty {
  from: string;
  to: string;
  days: number;
  from_time?: string;
  to_time?: string;
}
/** The time between the two that belongs to nobody, as the server says it; null when there is none (or no next customer). */
export function emptyDays(c: Pick<Choice, 'endsOn' | 'startsOn' | 'who'> & Partial<Pick<Choice, 'endsTime' | 'startsTime'>>): Empty | null {
  if (c.who === 'none' || !DAY.test(c.endsOn) || !DAY.test(c.startsOn)) return null;
  const at = { endsOn: c.endsOn, endsTime: c.endsTime ?? '', startsOn: c.startsOn, startsTime: c.startsTime ?? '' };
  if (entersAt(at) <= leavesAt(at)) return null;
  const [left, came] = [at.endsTime !== '' && at.endsTime !== '00:00', at.startsTime !== '' && at.startsTime !== '00:00'];
  const from = at.endsTime ? at.endsOn : addDays(at.endsOn, 1);
  const to = came ? at.startsOn : addDays(at.startsOn, -1);
  return { from, to, days: daysInclusive(from, to), ...(left ? { from_time: at.endsTime } : {}), ...(came ? { to_time: at.startsTime } : {}) };
}

/** What the meters counted in those days: one sum of each unit, and every account by its name. An account that stays with who leaves is not in it.
 * `many`: a sum holds more than one account, so there is something to open. `silent`: an account has no reading, and the sum is not of all. */
export function emptyUse(accounts: readonly Pick<TurnoverAccount, 'id' | 'name' | 'chosen' | 'empty'>[]) {
  const rows = accounts.flatMap((a) => (a.chosen && a.empty ? [{ id: a.id, name: a.name, unit: a.empty.unit, quantity: a.empty.quantity === null ? null : Number(a.empty.quantity) }] : []));
  const sums = (['kWh', 'm3'] as const).map((unit) => ({ unit, quantity: rows.reduce((n, r) => n + (r.unit === unit ? r.quantity ?? 0 : 0), 0) })).filter((s) => s.quantity > 0);
  return { sums, rows, many: rows.length > new Set(rows.map((r) => r.unit)).size, silent: rows.some((r) => r.quantity === null) };
}

function residentOf(c: Choice): ResidentAsk {
  if (c.resident === 'none') return { make: false };
  if (c.resident === 'linked') return { card_id: c.residentId };
  return c.who === 'new' && c.kind === 'company' && c.residentName.trim() ? { name: c.residentName.trim() } : {};
}
function nextOf(c: Choice): NextAsk {
  const [contacts, resident] = [[...c.contacts], residentOf(c)];
  if (c.who === 'known') return { customer_id: c.customerId, contacts, resident };
  const said = { phone: c.phone.trim(), tax_id: c.taxId.trim(), email: c.email.trim() };
  return {
    name: c.name.trim(), kind: c.kind, ...Object.fromEntries(Object.entries(said).filter(([, v]) => v)), contacts, resident,
    ...(c.billingId ? { energy_customer_id: c.billingId } : {}), ...(c.notSame.length ? { not_same: [...c.notSame] } : {}),
  };
}
/** The request of the choices. Somebody who left before keeps the last day the server knows, so it is not sent again. */
export function askOf(c: Choice, holdingId: string, left: boolean): TurnoverAsk {
  const ends = { ends_on: c.endsOn, ...(c.endsTime ? { ends_time: c.endsTime, ...(c.endsLater ? { ends_later: true } : {}) } : {}) };
  const starts = { starts_on: c.startsOn, ...(c.startsTime ? { starts_time: c.startsTime, ...(c.startsLater ? { starts_later: true } : {}) } : {}) };
  return {
    holding_id: holdingId, ...(left ? {} : ends), ...(c.who === 'none' ? {} : { ...starts, next: nextOf(c) }),
    ...(c.accounts ? { accounts: [...c.accounts] } : {}), ...(c.leaving ? { leaving: [...c.leaving] } : {}), ...(c.typed.length ? { typed: c.typed.map((x) => ({ ...x })) } : {}),
  };
}

// ------------------------------------------------------------------------------------------------ what a person read on a meter

/** One question about a meter: what is written on it at the end of the one, or at the start of the other when that is another moment. */
export interface AskMeter {
  key: string;
  medium: 'energy' | 'water';
  meterId: string;
  name: string;
  side: TypedAsk['side'];
  measured: TurnoverReading | null;
}
export const typedKey = (x: Pick<TypedAsk, 'medium' | 'meter_id' | 'side'>): string => `${x.medium}/${x.meter_id}/${x.side}`;
/** Every meter that passes on, once, also when two accounts count it. */
export function metersToRead(p: Pick<TurnoverPreview, 'accounts' | 'empty'>): AskMeter[] {
  const out = new Map<string, AskMeter>();
  for (const a of p.accounts.filter((x) => x.chosen)) {
    for (const m of a.meters) {
      for (const side of p.empty ? (['closing', 'opening'] as const) : (['closing'] as const)) {
        const key = typedKey({ medium: a.medium, meter_id: m.meter_id, side });
        if (!out.has(key)) out.set(key, { key, medium: a.medium, meterId: m.meter_id, name: m.name, side, measured: m[side] });
      }
    }
  }
  return [...out.values()];
}
const NUMBER = /^\d{1,12}(\.\d{1,3})?$/;
/** A number as a person writes it, with or without commas between the thousands; '' for nothing, null when it is no reading. */
export function readingOf(text: string): string | null {
  const plain = text.replace(/[\s\u200e\u200f]/g, '');
  const value = /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(plain) ? plain.replaceAll(',', '') : plain;
  return value === '' || NUMBER.test(value) ? value : null;
}
/** What was read, only of the meters that still pass on: the server knows no other. */
export const typedOf = (typed: readonly TypedAsk[], p: Pick<TurnoverPreview, 'accounts' | 'empty'>, accounts: readonly AccountRef[]): TypedAsk[] => {
  const keys = new Set(metersToRead({ ...p, accounts: p.accounts.map((a) => ({ ...a, chosen: accounts.some((x) => x.medium === a.medium && x.id === a.id) })) }).map((m) => m.key));
  return typed.filter((x) => keys.has(typedKey(x)));
};
/** A typed reading is far from the measured one: the save needs a reason. */
export const needsReason = (p: Pick<TurnoverPreview, 'accounts'>): boolean => p.accounts.some((a) => a.meters.some((m) => m.typed?.closing?.large || m.typed?.opening?.large));

// ------------------------------------------------------------------------------------------------ what a sentence asks for

/** What the person can do about it here. */
export type Fix = 'dates' | 'bill' | 'draft' | 'same' | 'accounts' | 'account' | 'next' | 'enter' | 'choice';
const BLOCKER_FIX: Readonly<Record<string, Fix>> = {
  day_not_over: 'dates', hour_not_kept: 'dates', billed_after: 'bill', draft_after: 'draft', correction_after: 'draft', paid_after: 'dates', place_held: 'dates', customer_same: 'same', choose_accounts: 'accounts', bill_failed: 'account',
  account_failed: 'account', account_in_the_way: 'account', counted_twice: 'account', account_taken: 'accounts', customer_closed: 'next', already_left: 'enter',
};
/** An unknown blocker leads back to the choices: whatever it is, something there has to change. */
export const fixOfBlocker = (code: string): Fix => BLOCKER_FIX[code] ?? 'choice';

/** What is missing, by meter (one manual reading answers every sentence about it); a sentence without a meter stands alone. `cardId`: a
 * resident of the place who is nobody's, or (`same`) the card that may be whoever enters. Those come last, beside the confirmation. */
export interface Missing {
  key: string;
  texts: string[];
  medium: 'energy' | 'water';
  meterId: string;
  accountId: string;
  cardId: string;
  same: boolean;
  /** What was typed is far from the measurement: it is corrected, or a reason is written. */
  differs: boolean;
  manual: TurnoverManual | null;
  /** What is opened to put it right before the approval: a draft that waits, or an account to pause or to activate. */
  opens: { bill: string } | { account: string } | null;
}
/** The sentences that name an account to change, and not only the account they are about. */
const ACCOUNT_TO_CHANGE: readonly string[] = ['account_continues', 'account_paused'];
/** The sentences about a draft that waits for a person: it is opened from them. */
const DRAFT_TO_ISSUE: readonly string[] = ['draft_waits', 'final_waits', 'final_failed', 'final_billed_days', 'final_payment_marked', 'final_part_measured'];
export function missingOf(p: Pick<TurnoverPreview, 'missing' | 'accounts'>): Missing[] {
  const out: Missing[] = [];
  p.missing.forEach((m, i) => {
    const known = m.meter_id ? out.find((x) => x.meterId === m.meter_id) : undefined;
    if (known) return void (known.texts.push(m.text), (known.differs ||= m.code === 'reading_differs'));
    const meter = m.meter_id ? p.accounts.flatMap((a) => a.meters).find((x) => x.meter_id === m.meter_id) : undefined;
    const [same, nobodys] = [m.code === 'card_same', m.code === 'resident_unlinked'];
    out.push({ key: m.meter_id ?? (nobodys && m.card_id ? m.card_id : same ? `same-${m.card_id}` : `${m.code}-${i}`), texts: [m.text], medium: m.medium ?? 'energy', meterId: m.meter_id ?? '', accountId: m.account_id ?? '', cardId: (same || nobodys) && m.card_id ? m.card_id : '', same, differs: m.code === 'reading_differs', manual: meter?.manual ?? null,
      opens: DRAFT_TO_ISSUE.includes(m.code) && m.bill_id ? { bill: m.bill_id } : m.account_id && ACCOUNT_TO_CHANGE.includes(m.code) ? { account: m.account_id } : null });
  });
  return out.sort((a, b) => Number(!!a.cardId) - Number(!!b.cardId));
}

/** Whether the action may be approved: nothing stands in the way, what is missing was accepted, and a reading that is far off has its reason. */
export const mayApprove = (p: Pick<TurnoverPreview, 'accounts' | 'blockers' | 'missing'>, accepted: boolean, reason = ''): boolean =>
  !p.blockers.length && (!p.missing.length || accepted) && (!needsReason(p) || !!reason.trim());
/** The accounts can be chosen when there is a choice: the server asks, or some of them stay behind, or there is more than one. */
export const choosesAccounts = (p: Pick<TurnoverPreview, 'accounts' | 'blockers'>): boolean =>
  p.accounts.length > 1 || p.accounts.some((a) => !a.chosen) || p.blockers.some((b) => fixOfBlocker(b.code) === 'accounts');
export const chosenAccounts = (p: Pick<TurnoverPreview, 'accounts'>): AccountRef[] => p.accounts.filter((a) => a.chosen).map((a) => ({ medium: a.medium, id: a.id }));
/** One more account that passes on, or one less. */
export function withAccount(list: readonly AccountRef[], ref: AccountRef, on: boolean): AccountRef[] {
  const rest = list.filter((a) => a.id !== ref.id || a.medium !== ref.medium);
  return on ? [...rest, { medium: ref.medium, id: ref.id }] : rest;
}
/** Who leaves with the customer, after one of them was marked to stay (or to leave after all). */
export function withLeaving(p: Pick<TurnoverPreview, 'people'>, cardId: string, leaves: boolean): string[] {
  const now = p.people.filter((x) => x.side === 'leaving' && x.action !== 'stay').map((x) => x.card_id);
  return leaves ? [...new Set([...now, cardId])] : now.filter((id) => id !== cardId);
}
/** The ids that say "another customer" about everybody the question named. */
export const idsOfSame = (same: readonly TurnoverSame[]): string[] => same.flatMap((s) => { const id = s.id ?? s.energy_customer_id; return id ? [id] : []; });

// ------------------------------------------------------------------------------------------------ after the save

/** A turnover of this stay that this customer left by: the newest one. */
/** Whether the server lets this person go on with a stay: turn it over, or read (and undo) the turnover that was made of it. */
export const mayTurn = (card: Pick<CustomerCard, 'may'>, stay: Pick<CustomerHolding, 'id'>, made: Pick<Turnover, 'undo'> | null): boolean =>
  !!card.may?.turns.includes(stay.id) || (!!made && !made.undo.why.some((w) => w.code === 'not_allowed'));
export const turnoverOf = (list: readonly Turnover[], holdingId: string): Turnover | null => list.find((t) => t.side === 'leaving' && t.place?.holding_id === holdingId) ?? null;
export const textsOf = (issues: readonly TurnoverIssue[]): string[] => [...new Set(issues.map((i) => i.text))];

export interface Page<T> {
  rows: readonly T[];
  page: number;
  pages: number;
}
/** One page of a list: a screen never scrolls. */
export function pageOf<T>(all: readonly T[], page: number, per: number): Page<T> {
  const pages = Math.max(1, Math.ceil(all.length / per));
  const at = Math.min(Math.max(1, page), pages);
  return { rows: all.slice((at - 1) * per, at * per), page: at, pages };
}

/** The accounts the next customer is billed on: the ones that are opened, and the ones he has already. */
export const accountsOfNext = (p: Pick<TurnoverPreview, 'accounts'>): TurnoverPreview['accounts'] => p.accounts.filter((a) => a.opens || a.continues);

const waits = (t: Turnover): boolean => t.opened.some((o) => o.by_hand);
/** The last step of every place (the server lists the newest first); an older one stays while days of it wait for a bill. */
export function lastTurns(all: readonly Turnover[]): Turnover[] {
  const seen = new Set<string>();
  return all.filter((t) => {
    const at = t.place?.holding_id;
    if (!at) return true;
    const first = !seen.has(at);
    seen.add(at);
    return first || waits(t);
  });
}

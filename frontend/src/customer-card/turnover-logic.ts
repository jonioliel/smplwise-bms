/**
 * CUSTOMER-TURNOVER-UI-2780: the rules of the turnover screen that need no screen (no DOM, no words): what is sent, the days nobody holds the
 * place, what a sentence of the server asks the person to do, and when the action may be approved. The server decides everything again.
 * A code is what the screen decides by; a code this file does not know still shows its sentence and is handled as the general case.
 */
import { addDays, daysInclusive } from '../format/day-key';
import type { AccountRef, NextAsk, ResidentAsk, TurnoverAsk } from '../api/customer-turnover';
import type { CustomerHolding } from '../api/generated/wire-customers';
import type { Turnover, TurnoverIssue, TurnoverManual, TurnoverPreview, TurnoverSame } from '../api/generated/wire-customer-turnover';
import type { TurnoverStart } from './turnover';

export type Who = 'new' | 'known' | 'none';

/** What was chosen so far. `accounts` and `leaving` stay null until somebody changes what the server proposes. */
export interface Choice {
  endsOn: string;
  startsOn: string;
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
export function freshChoice(today: string, endedOn: string | null = null, start: TurnoverStart | null = null): Choice {
  const startsOn = saidStart(start) || today;
  return {
    endsOn: endedOn ?? addDays(startsOn, -1), startsOn, who: 'new', kind: start?.kind ?? 'person', name: start?.name?.trim() ?? '', phone: start?.phone?.trim() ?? '',
    taxId: start?.taxId?.trim() ?? '', email: start?.email?.trim() ?? '',
    customerId: '', billingId: '', contacts: [], notSame: [], resident: 'proposed', residentId: '', residentName: '', accounts: null, leaving: null,
  };
}
const WHO_ENTERS: readonly (keyof Choice)[] = ['who', 'customerId', 'billingId', 'phone', 'email'];
/** The choice with a change. A card that was recognised belongs to the person it was recognised for, so another person is asked about again. */
export const changed = (c: Choice, more: Partial<Choice>): Choice =>
  ({ ...c, ...(c.resident === 'linked' && WHO_ENTERS.some((k) => k in more && more[k] !== c[k]) ? { resident: 'proposed' as const, residentId: '' } : {}), ...more });

/** The stay the dialog is about: of this unit (or floor) the one that runs, else the one that ended last. Never another place of the customer. */
export function stayOf(holdings: readonly CustomerHolding[], placeId: string): CustomerHolding | null {
  const here = holdings.filter((h) => h.unit_id === placeId || h.floor_id === placeId || h.id === placeId);
  return here.find((h) => h.running) ?? [...here].sort((a, b) => (b.ends_on ?? '9999').localeCompare(a.ends_on ?? '9999'))[0] ?? null;
}
/** The customer already left: the last day is known, and only who enters is still open. */
export const hasLeft = (h: Pick<CustomerHolding, 'running' | 'ends_on'>, today: string): boolean => !h.running && !!h.ends_on && h.ends_on < today;

export type Problem = 'end' | 'start' | 'order' | 'name' | 'customer';
export function problemsOf(c: Choice): Problem[] {
  const out: Problem[] = [];
  if (!DAY.test(c.endsOn)) out.push('end');
  if (c.who !== 'none') {
    if (!DAY.test(c.startsOn)) out.push('start');
    else if (!out.length && c.startsOn <= c.endsOn) out.push('order');
    if (c.who === 'new' && !c.name.trim()) out.push('name');
    if (c.who === 'known' && !c.customerId) out.push('customer');
  }
  return out;
}

/** The days between the two that belong to nobody; null when there is none (or no next customer). */
export function emptyDays(c: Pick<Choice, 'endsOn' | 'startsOn' | 'who'>): { from: string; to: string; days: number } | null {
  if (c.who === 'none' || !DAY.test(c.endsOn) || !DAY.test(c.startsOn)) return null;
  const [from, to] = [addDays(c.endsOn, 1), addDays(c.startsOn, -1)];
  return from <= to ? { from, to, days: daysInclusive(from, to) } : null;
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
  return {
    holding_id: holdingId, ...(left ? {} : { ends_on: c.endsOn }), ...(c.who === 'none' ? {} : { starts_on: c.startsOn, next: nextOf(c) }),
    ...(c.accounts ? { accounts: [...c.accounts] } : {}), ...(c.leaving ? { leaving: [...c.leaving] } : {}),
  };
}

// ------------------------------------------------------------------------------------------------ what a sentence asks for

/** What the person can do about it here. */
export type Fix = 'dates' | 'bill' | 'draft' | 'same' | 'accounts' | 'account' | 'next' | 'enter' | 'choice';
const BLOCKER_FIX: Readonly<Record<string, Fix>> = {
  day_not_over: 'dates', billed_after: 'bill', draft_after: 'draft', correction_after: 'draft', paid_after: 'dates', place_held: 'dates', customer_same: 'same', choose_accounts: 'accounts', bill_failed: 'account',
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
  manual: TurnoverManual | null;
  /** What is opened to put it right before the approval: a draft that waits, or an account to pause or to activate. */
  opens: { bill: string } | { account: string } | null;
}
/** The sentences that name an account to change, and not only the account they are about. */
const ACCOUNT_TO_CHANGE: readonly string[] = ['account_continues', 'account_paused'];
export function missingOf(p: Pick<TurnoverPreview, 'missing' | 'accounts'>): Missing[] {
  const out: Missing[] = [];
  p.missing.forEach((m, i) => {
    const known = m.meter_id ? out.find((x) => x.meterId === m.meter_id) : undefined;
    if (known) return void known.texts.push(m.text);
    const meter = m.meter_id ? p.accounts.flatMap((a) => a.meters).find((x) => x.meter_id === m.meter_id) : undefined;
    const [same, nobodys] = [m.code === 'card_same', m.code === 'resident_unlinked'];
    out.push({ key: m.meter_id ?? (nobodys && m.card_id ? m.card_id : same ? `same-${m.card_id}` : `${m.code}-${i}`), texts: [m.text], medium: m.medium ?? 'energy', meterId: m.meter_id ?? '', accountId: m.account_id ?? '', cardId: (same || nobodys) && m.card_id ? m.card_id : '', same, manual: meter?.manual ?? null,
      opens: m.code === 'draft_waits' && m.bill_id ? { bill: m.bill_id } : m.account_id && ACCOUNT_TO_CHANGE.includes(m.code) ? { account: m.account_id } : null });
  });
  return out.sort((a, b) => Number(!!a.cardId) - Number(!!b.cardId));
}

/** Whether the action may be approved: nothing stands in the way, and what is missing was accepted. */
export const mayApprove = (p: Pick<TurnoverPreview, 'blockers' | 'missing'>, accepted: boolean): boolean => !p.blockers.length && (!p.missing.length || accepted);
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

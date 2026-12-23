/**
 * CUSTOMER-CARD-2780: the creation of a customer as the server takes it (routers/customer_doors.py, docs/changes/CUSTOMER-TWO-DOORS-2780.md
 * section 1): what the forms ask before they save, and "is it the same customer?" around every save. The three routes that make a customer
 * are the ones of before; with the customer card on their body has one more key, `customer`.
 */
import { ApiError, post } from '../api/client';
import type { AccountOffer, CustomerPreview, CustomerSame } from '../api/generated/wire-customer-doors';

export type Medium = AccountOffer['medium'];
export interface AccountSaid {
  medium: Medium;
  meter_ids: string[];
  tariff_id?: string;
  name?: string;
}
/** What both forms say, and the answers to the question. */
export interface Said {
  kind?: 'person' | 'company';
  contacts?: string[];
  accounts?: AccountSaid[];
  same_as?: string;
  not_same?: string[];
}
export interface BillsSaid extends Said {
  place?: { unit_ids?: string[]; floor_id?: string; starts_on?: string; together?: boolean };
  contact?: { name?: string; phone?: string; role?: string };
}
export interface ResidentSaid extends Said {
  join?: string;
}
export interface PreviewBody {
  door: 'electricity' | 'water' | 'residents';
  name?: string;
  phone?: string;
  tax_id?: string;
  unit_id?: string;
  lives_from?: string;
  customer: BillsSaid | ResidentSaid;
}

export const previewCustomer = (body: PreviewBody): Promise<CustomerPreview> => post<CustomerPreview>('customers/preview', body);

const plain = (name: string): string => name.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
/** Whether somebody of this name already has a resident card in the unit. When it cannot be known the answer is no: the save itself refuses a double. */
export async function residentThere(unitId: string, name: string): Promise<boolean> {
  try {
    const { people } = await previewCustomer({ door: 'residents', name, unit_id: unitId, customer: {} });
    return people.some((p) => p.unit_id === unitId && plain(p.name) === plain(name));
  } catch {
    return false;
  }
}

/** Whom an answer names: a customer, a customer of the bills nobody linked yet, or a resident of no customer. */
export const sameId = (s: CustomerSame): string => s.id ?? s.energy_customer_id ?? s.card_id ?? '';

/** Everybody the refusal of a save asks about; [] when it refused for another reason. */
export function askedAbout(e: unknown): CustomerSame[] {
  if (!(e instanceof ApiError) || e.code !== 'customer_same') return [];
  const same = (e.body.details as { same?: CustomerSame[] } | undefined)?.same;
  return Array.isArray(same) ? same : [];
}

/** What the question shows beside what is known. */
export interface Typed {
  name: string;
  phone?: string;
  taxId?: string;
  /** The place being taken, in the site's own words. */
  place?: string;
}

/**
 * Saves, and asks "is it the same customer?" as often as the server does. `save` gets what was answered so far (undefined at first: an
 * ordinary save, also while the customer card is off, when the server never asks). null: the question was closed, and nothing was saved.
 */
export async function savingCustomer<T>(typed: Typed, save: (answers: Said | undefined) => Promise<T>, ask: Ask = askSame): Promise<T | null> {
  let answers: Said | undefined;
  for (;;) {
    try {
      return await save(answers);
    } catch (e) {
      const hits = askedAbout(e);
      if (!hits.length) throw e;
      const yes = await ask(typed, hits);
      if (yes === null) return null;
      answers = yes ? { not_same: answers?.not_same, same_as: yes } : { not_same: [...new Set([...(answers?.not_same ?? []), ...hits.map(sameId)])] };
    }
  }
}

/** The id of the one it is, '' for "another customer", null when the question was closed. */
export type Ask = (typed: Typed, hits: readonly CustomerSame[]) => Promise<string | null>;
const askSame: Ask = async (typed, hits) => {
  await import('./same-dialog');
  return new Promise((done) => {
    const el = document.createElement('customer-same-dialog');
    Object.assign(el, { typed, hits, open: true });
    /** The form that asked is gone with its address, so nobody answers this any more. */
    const left = () => end(null);
    const end = (answer: string | null) => {
      window.removeEventListener('hashchange', left);
      el.remove();
      done(answer);
    };
    window.addEventListener('hashchange', left);
    el.addEventListener('answer', (e) => end((e as CustomEvent<{ id: string }>).detail.id));
    el.addEventListener('close', () => end(null));
    document.body.append(el);
  });
};

/** One account for each medium that was chosen, over the meters the server offers. */
export function accountsOf(offers: readonly AccountOffer[], on: ReadonlySet<Medium>, tariffs: Partial<Record<Medium, string>>, name: string): AccountSaid[] {
  return offers.flatMap((o) => {
    const tariff = tariffs[o.medium] ?? o.tariff_id ?? '';
    return on.has(o.medium) && o.meters.length && tariff ? [{ medium: o.medium, meter_ids: o.meters.map((m) => m.id), tariff_id: tariff, ...(name ? { name } : {}) }] : [];
  });
}

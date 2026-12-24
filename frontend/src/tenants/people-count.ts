import { tenantsWord, type TenantsKind } from '../i18n/tenants';
import { tenantsCountOneWord, tenantsKindFor } from './shell';

/**
 * COUNT-BY-TYPE-2810: how many people a list holds, said by the type of their units - "2 דיירים", "עסק אחד", "2 דיירים ועסק אחד" - or,
 * by the setting `count.words`, in the site's one word for everybody. The server holds the same rule (services/tenants/vocabulary.py
 * `is_business`) for the counts it sends.
 */

/** Whether who holds the unit is a business: a shop or an office, whatever it is called. A unit that does not tell (the neutral "unit",
 * a storeroom, a parking space) follows the site. */
export function isBusinessUnit(u: { kind: string; type?: string | null }, buildingKind?: unknown): boolean {
  if (u.kind === 'shop' || u.kind === 'office') return true;
  return tenantsKindFor(buildingKind) === 'commercial' && (u.kind !== 'apartment' || u.type === 'unit');
}

/** `n` people, `businesses` of them businesses. */
export function peopleCount(n: number, businesses: number, buildingKind?: unknown, lang?: 'he' | 'en'): string {
  const say = (kind: TenantsKind, k: number) => tenantsWord('residentsCount', kind, lang, { n: k });
  if (tenantsCountOneWord()) return say(tenantsKindFor(buildingKind) === 'commercial' ? 'commercial' : 'residential', n);
  if (!businesses) return say('residential', n);
  if (businesses >= n) return say('commercial', n);
  return tenantsWord('bothCount', 'residential', lang, { residents: say('residential', n - businesses), n: businesses });
}

/** The people of one unit. */
export const unitPeople = (n: number, u: { kind: string; type?: string | null }, buildingKind?: unknown): string =>
  peopleCount(n, isBusinessUnit(u, buildingKind) ? n : 0, buildingKind);

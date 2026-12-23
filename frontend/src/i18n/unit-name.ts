/**
 * UNIT-TYPES-2780 (docs/changes/UNIT-TYPES-2780.md): the one way a screen names a unit - "חדר 304", "חנות 12א", "Room 304". The server
 * writes the name from the unit's own type (services/tenants/gate_unit_names.py) in the product's four languages; the screen picks its
 * language here and never writes a word of its own before a unit's number (tests/unit-unit-types-2780.spec.ts fails on one that does).
 */
import { docLangRaw } from './core';
import { tenantsWord, type TenantsKind } from './tenants';

/** A unit's name, or a type's word, in every language of the product (a language nobody translated holds the Hebrew). */
export interface UnitWords { he: string; en: string; ar: string; ru: string }
const LANGS: readonly (keyof UnitWords)[] = ['he', 'en', 'ar', 'ru'];

/** The words in the page's language. */
export function inLang(words: UnitWords | null | undefined, lang: string = docLangRaw()): string {
  if (!words) return '';
  const l = LANGS.find((x) => lang.startsWith(x)) ?? 'he';
  return words[l] || words.he;
}

/** What every answer about a unit carries: its name, and its number or label under one of these keys. */
export interface NamedUnit { unit_name?: UnitWords | null; name?: unknown; unit_label?: string | null; label?: string; unit?: string | null }

/**
 * A row's type must know `unit_name`: a row copied on the way without it still has a label, and the screen would show the bare number
 * with nothing to tell (the names of who will not get a message did). The compiler stops it here.
 */
type Named<T> = 'unit_name' extends keyof T ? unknown : { unit_name: UnitWords | null };

/** The unit's name as people read it. A row without one (a unit that is gone) shows its label alone. */
export function unitName<T extends NamedUnit>(row: (T & Named<T>) | null | undefined, lang?: string): string {
  return inLang(row?.unit_name, lang) || row?.unit_label || row?.label || row?.unit || '';
}

/** Whether every one of these units is an apartment. A unit without a type (marked vacant before types existed) does not decide. */
export const allApartments = (units: Iterable<{ type?: string | null }>): boolean => [...units].every((u) => (u.type ?? 'apartment') === 'apartment');

/** The word for several units together: the site's word ("דירות") while every one of them is an apartment, "יחידות" once any is not. */
export const unitsWord = (units: Iterable<{ type?: string | null }>, siteKind: TenantsKind): string =>
  tenantsWord('units', allApartments(units) ? siteKind : 'commercial');

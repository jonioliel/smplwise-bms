/**
 * TENANTS-CORE-2690: the words of the Tenant Relations category that the shell itself needs (the rail entry, the tab row, the settings
 * tab) and the site-kind vocabulary hook. Small on purpose: shell/nav.ts reads it in the entry chunk; the screens' own words live in
 * i18n/tenants-screens.ts (lazy). Hebrew first; English follows the document language (a missing key falls back to the Hebrew).
 *
 * The vocabulary (CR-TENANTS-2690 section 11, owner question 15): the site kind - `residential`, `commercial` or `mixed` (setting
 * `site.kind`, per building) - swaps a few words: residents / businesses, the committee / the representatives, "קשרי דיירים" /
 * "פרסום". A mixed site reads as a residential one (open question in the change note; the recommendation). A later row adds a word as
 * one `<word>.r` / `<word>.c` pair here; `tenantsWord(word, kind)` picks the column.
 */
import { docLang, fill, registerCatalogue } from './core';
import { packTable } from './lang-packs';

export type TenantsKind = 'residential' | 'commercial' | 'mixed';

const he = {
  // the category (the rail entry and its crumbs): residential / commercial
  'area.r': 'קשרי דיירים',
  'area.c': 'פרסום',
  // the tabs, in the change request's order (section 12): messages, residents, inquiries, payments, notice board
  'messages.r': 'הודעות לדיירים',
  'messages.c': 'הודעות לעסקים',
  'residents.r': 'דיירים',
  'residents.c': 'עסקים',
  'structure.r': 'מבנה הבניין', // TENANTS-STRUCT-2690
  'structure.c': 'מבנה הבניין',
  'inquiries.r': 'פניות',
  'inquiries.c': 'פניות',
  'payments.r': 'תשלומים',
  'payments.c': 'תשלומים',
  'board.r': 'לוח הודעות',
  'board.c': 'לוח הודעות',
  // the words a screen swaps by the site kind
  'resident.r': 'דייר',
  'resident.c': 'עסק',
  'unit.r': 'דירה',
  'unit.c': 'יחידה',
  'units.r': 'דירות',
  'units.c': 'יחידות',
  'committee.r': 'ועד הבית',
  'committee.c': 'נציגות',
} as const;
type Key = keyof typeof he;
type WordOf<K> = K extends `${infer W}.r` ? W : never;
export type TenantsWord = WordOf<Key>;

const en: Partial<Record<Key, string>> = packTable<typeof import('./lang/en/i18n/tenants').en>('en', 'i18n/tenants', 'en');

type TxLang = 'he' | 'en';
const TABLES: Record<TxLang, Partial<Record<Key, string>>> = { he, en };

function tx(key: Key, vars?: Record<string, string | number>, lang: TxLang = docLang(['en'])): string {
  return fill(TABLES[lang][key] ?? he[key] ?? key, vars);
}

/** The vocabulary hook: a word in the site kind's column (`mixed` reads as residential). */
export function tenantsWord(word: TenantsWord, kind: TenantsKind, lang?: TxLang): string {
  return tx(`${word}.${kind === 'commercial' ? 'c' : 'r'}` as Key, undefined, lang);
}

/** A site kind from the server (`/me` modules.tenants_kind, the settings' `site.kind`); anything else reads as residential. */
export function tenantsKindOf(value: unknown): TenantsKind {
  return value === 'commercial' || value === 'mixed' ? value : 'residential';
}

export const TENANTS_TEXT_KEYS = Object.keys(he) as Key[];

registerCatalogue('i18n/tenants', { he, en });

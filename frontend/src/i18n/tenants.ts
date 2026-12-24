/**
 * TENANTS-CORE-2690: the words of the Tenant Relations category that the shell itself needs (the rail entry, the tab row, the settings
 * tab) and the site-kind vocabulary hook. Small on purpose: shell/nav.ts reads it in the entry chunk; the screens' own words live in
 * i18n/tenants-screens.ts (lazy). Hebrew first; English follows the document language (a missing key falls back to the Hebrew).
 *
 * The vocabulary (CR-TENANTS-2690 section 11, owner question 15): the site kind - `residential`, `commercial` or `mixed` (setting
 * `site.kind`, per building) - swaps a few words: residents / businesses, the committee / the representatives, "קשרי דיירים" /
 * "פרסום". A later row adds a word as one `<word>.r` / `<word>.c` pair here; `tenantsWord(word, kind)` picks the column.
 * TENANTS-BOARD-2690: a third column `<word>.m` for a mixed site where it says it differently (both audiences: "דיירים ועסקים");
 * everywhere else a mixed site reads the residential word. The server holds the same table (services/tenants/vocabulary.py, for its
 * own texts); tests/test_tenants_board_2690.py fails when the two differ - change both.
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
  'messages.m': 'הודעות לדיירים ולעסקים',
  'documents.r': 'מסמכים', // DOCUMENTS-OFFICE-2820
  'documents.c': 'מסמכים',
  'residents.r': 'דיירים',
  'residents.c': 'עסקים',
  'residents.m': 'דיירים ועסקים',
  'structure.r': 'מבנה הבניין', // TENANTS-STRUCT-2690
  'structure.c': 'מבנה הבניין',
  // UNIT-TYPES-2780: the pages of the structure editor (tenants/shell.ts TENANTS_STRUCTURE_PAGES), the same for every site kind
  'structureEdit.r': 'עריכת המבנה',
  'structureEdit.c': 'עריכת המבנה',
  'structureTypes.r': 'סוגים',
  'structureTypes.c': 'סוגים',
  'structureImport.r': 'ייבוא מקובץ',
  'structureImport.c': 'ייבוא מקובץ',
  'inquiries.r': 'פניות',
  'inquiries.c': 'פניות',
  'payments.r': 'תשלומים',
  'payments.c': 'תשלומים',
  'board.r': 'לוח הודעות',
  'board.c': 'לוח הודעות',
  'privacy.r': 'פרטיות', // TENANTS-PRIVACY-2690: the privacy tab (requests, erasure, retention)
  'privacy.c': 'פרטיות',
  'committeeTab.r': 'ועד והרשאות', // TENANTS-COMMITTEE-SCREEN-2740: the committee tab (memberships, phones, committee settings)
  'committeeTab.c': 'נציגות והרשאות',
  // the words a screen swaps by the site kind
  'resident.r': 'דייר',
  'resident.c': 'עסק',
  'unit.r': 'דירה',
  'unit.c': 'יחידה',
  'unit.m': 'יחידה',
  'units.r': 'דירות',
  'units.c': 'יחידות',
  'units.m': 'יחידות',
  'committee.r': 'ועד הבית',
  'committee.c': 'נציגות',
  // TENANTS-BOARD-2690 (owner 15.12): resident / residents follow the kind too - the phrases the screens and messages repeat
  'residentsCount.r': '{n} דיירים',
  'residentsCount.c': '{n} עסקים',
  'residentsCount.m': 'דיירים ועסקים: {n}',
  'bothCount.r': '{residents} ו־{n} עסקים', // COUNT-BY-TYPE-2810: `residents` is a whole residentsCount (tenants/people-count.ts)
  'bothCount.c': '{residents} ו־{n} עסקים',
  'noResidents.r': 'אין דיירים',
  'noResidents.c': 'אין עסקים',
  'noResidents.m': 'אין דיירים או עסקים',
  'currentResidents.r': 'דיירים כעת',
  'currentResidents.c': 'עסקים כעת',
  'currentResidents.m': 'דיירים ועסקים כעת',
  'formerResident.r': 'דייר לשעבר',
  'formerResident.c': 'עסק לשעבר',
  'formerResidents.r': 'דיירים לשעבר',
  'formerResidents.c': 'עסקים לשעבר',
  'formerResidents.m': 'דיירים ועסקים לשעבר',
  'residentCard.r': 'כרטיס דייר',
  'residentCard.c': 'כרטיס עסק',
  'newResidentCard.r': 'כרטיס דייר חדש',
  'newResidentCard.c': 'כרטיס עסק חדש',
  'residentsApp.r': 'אפליקציית הדיירים',
  'residentsApp.c': 'אפליקציית העסקים',
  'residentsApp.m': 'אפליקציית הדיירים והעסקים',
  'committeeMember.r': 'חבר ועד',
  'committeeMember.c': 'חבר נציגות',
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

/** The vocabulary hook: a word in the site kind's column (`mixed`: its own word where it has one, else the residential), `{n}`-style
 * values filled from `vars`. */
export function tenantsWord(word: TenantsWord, kind: TenantsKind, lang?: TxLang, vars?: Record<string, string | number>): string {
  const col = kind === 'commercial' ? 'c' : kind === 'mixed' && `${word}.m` in he ? 'm' : 'r';
  return tx(`${word}.${col}` as Key, vars, lang);
}

/** A site kind from the server (`/me` modules.tenants_kind, the settings' `site.kind`); anything else reads as residential. */
export function tenantsKindOf(value: unknown): TenantsKind {
  return value === 'commercial' || value === 'mixed' ? value : 'residential';
}

export const TENANTS_TEXT_KEYS = Object.keys(he) as Key[];

registerCatalogue('i18n/tenants', { he, en });

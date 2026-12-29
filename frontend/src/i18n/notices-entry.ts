/**
 * ENTRY-SLIM-2860: the words of i18n/notices.ts that the home tile shows, in the entry chunk. The other words of that catalogue
 * stay out of it (scripts/lazy-tags-check.mjs, NOT_IN_ENTRY). Hebrew is written here once and the catalogue takes it in; the other languages
 * are its own live tables (i18n/lang-packs.ts), so a word is still translated in src/i18n/lang/<lang>/i18n/notices.ts.
 */
import { docLang, fill, registerCatalogue } from './core';
import { packTable } from './lang-packs';

export const HE_ENTRY = {
  widgetNew: 'חדש',
  widgetAll: 'הכול',
  widgetEmpty: 'אין הודעות פעילות',
  sevInfo: 'רגיל',
  sevAlert: 'חשוב',
  sevCritical: 'דחוף',
  widgetUntil: 'עד {d}',
};

export type EntryKey = keyof typeof HE_ENTRY;
type EntryTable = Partial<Record<EntryKey, string>>;

const TABLES = {
  he: HE_ENTRY as EntryTable,
  en: packTable<typeof import('./lang/en/i18n/notices').en>('en', 'i18n/notices', 'en') as EntryTable,
};

/** `nt` of i18n/notices.ts for these words. */
export function nt(key: EntryKey, vars?: Record<string, string | number>): string {
  return fill(TABLES[docLang(['en'])][key] ?? HE_ENTRY[key], vars);
}

registerCatalogue('i18n/notices-entry', TABLES);

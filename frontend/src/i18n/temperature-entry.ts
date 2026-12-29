/**
 * ENTRY-SLIM-2860: the words of i18n/temperature.ts that the home tile shows, in the entry chunk. The other words of that catalogue
 * stay out of it (scripts/lazy-tags-check.mjs, NOT_IN_ENTRY). Hebrew is written here once and the catalogue takes it in; the other languages
 * are its own live tables (i18n/lang-packs.ts), so a word is still translated in src/i18n/lang/<lang>/i18n/temperature.ts.
 */
import { docLang, fill, registerCatalogue } from './core';
import { packTable } from './lang-packs';

export const HE_ENTRY = {
  stOk: 'תקין',
  stWarning: 'אזהרה',
  stAlarm: 'אזעקה',
  stOffline: 'חיישן מנותק',
  stOff: 'כבוי',
  stUnknown: 'לא ידוע',
  wAllHidden: 'כל היחידות הוסתרו',
  wSummary: '{n} יחידות · {a} באזעקה · {w} באזהרה',
  wNoAlerts: 'אין יחידות בהתראה',
};

export type EntryKey = keyof typeof HE_ENTRY;
type EntryTable = Partial<Record<EntryKey, string>>;

const TABLES = {
  he: HE_ENTRY as EntryTable,
  en: packTable<typeof import('./lang/en/i18n/temperature').en>('en', 'i18n/temperature', 'en') as EntryTable,
  ar: packTable<typeof import('./lang/ar/i18n/temperature').ar>('ar', 'i18n/temperature', 'ar') as EntryTable,
  ru: packTable<typeof import('./lang/ru/i18n/temperature').ru>('ru', 'i18n/temperature', 'ru') as EntryTable,
};

/** `tt` of i18n/temperature.ts for these words. */
export function tt(key: EntryKey, vars?: Record<string, string | number>): string {
  return fill(TABLES[docLang(['en', 'ar', 'ru'])][key] ?? HE_ENTRY[key], vars);
}

registerCatalogue('i18n/temperature-entry', TABLES, ['ar', 'ru']);

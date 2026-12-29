/**
 * ENTRY-SLIM-2860: the words of i18n/xsection.ts that the alarm bar and the home screen show, in the entry chunk. The other words of that catalogue
 * stay out of it (scripts/lazy-tags-check.mjs, NOT_IN_ENTRY). Hebrew is written here once and the catalogue takes it in; the other languages
 * are its own live tables (i18n/lang-packs.ts), so a word is still translated in src/i18n/lang/<lang>/i18n/xsection.ts.
 */
import { docLang, fill, registerCatalogue } from './core';
import { packTable } from './lang-packs';

export const HE_ENTRY = {
  floorLightsTitle: 'תאורה · {name}',
  fireAckYes: 'כן, קיבלתי',
  fireAckNo: 'ביטול',
  fireAckConfirm: 'אישור קבלה',
  fireAckOne: 'אישור קבלה',
  fireAck: 'החזק לאישור קבלה',
  fireAckNoRight: 'אין לך הרשאה לאשר קבלת אזעקה',
  fireAckHolding: 'ממשיכים להחזיק…',
  fireBarWhere: '{zone} · {device} · {time}',
  fireAcked: 'אזעקת אש פעילה · נקלטה ע״י {who} · איפוס רק מלוח הבקרה',
  fireBarTitle: 'אזעקת אש',
  fireBarDemo: 'נתוני דמה',
  fireOpenFloor: 'פתח קומה',
};

type EntryKey = keyof typeof HE_ENTRY;
type EntryTable = Partial<Record<EntryKey, string>>;

const TABLES = {
  he: HE_ENTRY as EntryTable,
  en: packTable<typeof import('./lang/en/i18n/xsection').en>('en', 'i18n/xsection', 'en') as EntryTable,
};

/** `xt` of i18n/xsection.ts for these words. */
export function xt(key: EntryKey, vars?: Record<string, string | number>): string {
  return fill(TABLES[docLang(['en'])][key] ?? HE_ENTRY[key], vars);
}

registerCatalogue('i18n/xsection-entry', TABLES);

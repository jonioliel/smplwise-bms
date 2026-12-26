/** DANGER-SETTINGS-2820: the words of `<tickets-urgent-types>`, the kinds of danger that make a request urgent. */
import { docLang, fill, registerCatalogue } from './core';
import { packTable } from './lang-packs';

const he = {
  title: 'אילו פניות נחשבות דחופות',
  hint: 'סוג שכבוי נכנס כפנייה רגילה',
  fire: 'אש ועשן',
  gas: 'גז',
  trapped: 'אדם לכוד',
  medical: 'פציעה או מצוקה רפואית',
  electric: 'התחשמלות וניצוצות',
  help: 'קריאה לעזרה',
  marked: 'דיווח „מסוכן” ממדבקה',
  flood: 'הצפה',
  security: 'פריצה או אדם חשוד',
  save: 'שמירה',
  reset: 'חזרה לברירת המחדל',
  saved: 'נשמר',
  levels: 'הדרגה של כל סוגי ההתראות',
  warnTitle: 'לכבות סוג שמסכן חיים?',
  warn: 'פנייה על הסוגים האלה תיכנס כפנייה רגילה, ולא תצלצל בשעות השקט: {list}.\nייתכן שיראו אותה רק בבוקר.',
  warnOk: 'לכבות בכל זאת',
};

type Key = keyof typeof he;

const en: Record<Key, string> = packTable<typeof import('./lang/en/i18n/urgent-types').en>('en', 'i18n/urgent-types', 'en');
const ar: Record<Key, string> = packTable<typeof import('./lang/ar/i18n/urgent-types').ar>('ar', 'i18n/urgent-types', 'ar');
const ru: Record<Key, string> = packTable<typeof import('./lang/ru/i18n/urgent-types').ru>('ru', 'i18n/urgent-types', 'ru');

type Lang = 'he' | 'en' | 'ar' | 'ru';
export const UT_TABLES: Record<Lang, Partial<Record<Key, string>>> = { he, en, ar, ru };
export const UT_KEYS = Object.keys(he) as Key[];

export function utx(key: Key, values: Record<string, string> = {}, lang: Lang = docLang(['en', 'ar', 'ru'])): string {
  return fill(UT_TABLES[lang][key] ?? he[key], values);
}

registerCatalogue('i18n/urgent-types', { he, en, ar, ru }, ['ar', 'ru']);

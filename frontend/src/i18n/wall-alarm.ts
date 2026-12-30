/** WALL-ALARM-STATE-2870: the words of the state of the alarm on the wall screens, and of its setting. */
import { docLang, fill, registerCatalogue } from './core';
import { packTable } from './lang-packs';

const he = {
  armed: 'דרוכה',
  partial: 'דרוכה חלקית',
  disarmed: 'מנוטרלת',
  alarm: 'אזעקה!',
  offline: 'אין קשר',
  offlineMore: 'לא ידוע אם היא דרוכה',
  noName: 'אזעקה',
  title: 'מצב האזעקה במסך',
  show: 'הצגת מצב האזעקה',
  off: 'כבוי',
  chip: 'תג קטן בשורה העליונה',
  bar: 'פס גדול למטה',
  which: 'איזו אזעקה',
  choose: 'בחירת אזעקה',
  gone: 'האזעקה שנבחרה לא נמצאה',
  seen: 'כל מי שרואה את המסך יידע אם האזעקה דרוכה',
  notAllowed: 'למשתמש של המסך הזה אין הרשאה לראות את האזעקה, ולכן היא לא תוצג',
  none: 'לא נמצאה אזעקה במערכת',
};

type Key = keyof typeof he;

const en: Record<Key, string> = packTable<typeof import('./lang/en/i18n/wall-alarm').en>('en', 'i18n/wall-alarm', 'en');
const ar: Record<Key, string> = packTable<typeof import('./lang/ar/i18n/wall-alarm').ar>('ar', 'i18n/wall-alarm', 'ar');
const ru: Record<Key, string> = packTable<typeof import('./lang/ru/i18n/wall-alarm').ru>('ru', 'i18n/wall-alarm', 'ru');

type Lang = 'he' | 'en' | 'ar' | 'ru';
export const WA_TABLES: Record<Lang, Partial<Record<Key, string>>> = { he, en, ar, ru };

export function wax(key: Key, lang: Lang = docLang(['en', 'ar', 'ru'])): string {
  return fill(WA_TABLES[lang][key] ?? he[key], {});
}

registerCatalogue('i18n/wall-alarm', { he, en, ar, ru }, ['ar', 'ru']);

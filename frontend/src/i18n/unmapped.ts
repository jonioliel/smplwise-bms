/**
 * UNMAPPED-2610: the words of the "found but not yet mapped" screen (הגדרות › נמצא ולא ממופה, `#/system/unmapped`) and of its line in
 * the getting-started list. Hebrew first; the English column follows the document language (a missing key falls back to the Hebrew).
 * No platform is named. Terms: docs/i18n/GLOSSARY_EN.md.
 */
import { docLang, fill, registerCatalogue, type Vars } from './core';
import { packTable } from './lang-packs';

const he = {
  title: 'נמצא ועוד לא ממופה',
  sub: 'מה שהמערכת מצאה במערכת הבית ואף מודול עוד לא משתמש בו: מונים, גנרטורים, דלתות אינטרקום, התקנים בלי אזור וחיישני טמפרטורה. מוסיפים במקום, או מתעלמים.',
  all: 'הכול',
  k_meter: 'מונה חשמל',
  k_water_meter: 'מונה מים',
  k_generator: 'גנרטור',
  k_door: 'דלת אינטרקום',
  k_device: 'התקן בלי אזור',
  k_temperature: 'טמפרטורה',
  a_meter: 'הוספה כמונה חשמל',
  a_water_meter: 'הוספה כמונה מים',
  a_generator: 'הוספה כגנרטור',
  a_door: 'מיפוי כדלת',
  o_door: 'למיפוי הדלתות',
  o_device: 'לשיוך לאזור',
  o_temperature: 'להוספת יחידת טמפרטורה',
  o_meter: 'למוני החשמל',
  o_water_meter: 'למוני המים',
  o_generator: 'לגנרטורים',
  suggestion: 'הצעה: ממסר {relay} של העמדה',
  ignore: 'התעלמות',
  restore: 'החזרה לרשימה',
  showIgnored: 'מה שהתעלמתם ממנו ({n})',
  showOpen: 'חזרה לממתינים',
  nOpen: '{n} ממתינים',
  empty: 'אין כאן פריטים ממתינים',
  emptyHint: 'כל מה שנמצא כבר ממופה או סומן להתעלמות.',
  emptyIgnored: 'לא התעלמתם מאף פריט',
  failed: 'חלק מהמקורות לא נקראו עכשיו: {list}. נסו שוב בעוד רגע.',
  truncated: 'מוצגים רק הפריטים הראשונים של: {list}. אחרי הוספה או התעלמות מהם יוצגו הבאים.',
  links: 'עוד מקומות לבדוק',
  linksHint: 'אלה רשימות בחירה ולא רשימות של דברים שנמצאו, ולכן הן במסכים שלהן:',
  link_cameras: 'סריקת מצלמות',
  link_elevators: 'מעליות',
  link_wall: 'מסכי קיר',
  added: '{name} נוסף',
  addFailed: '{name} לא נוסף: {error}',
  ignoredOk: '{name} סומן להתעלמות',
  restoredOk: '{name} חזר לרשימה',
  changeFailed: 'השינוי לא נשמר: {error}',
  colName: 'שם',
  colKind: 'סוג',
  colWhere: 'אזור ופרטים',
  loading: 'טוען את מה שנמצא…',
  forbiddenTitle: 'המסך פתוח למי שמגדיר את המערכת',
  errorTitle: 'הרשימה לא נטענה',
  errorHint: 'בדקו את החיבור ונסו שוב.',
  retry: 'נסו שוב',
  keywords: 'נמצא לא ממופה ממתינים גילוי מונים גנרטור דלתות התקנים בלי אזור טמפרטורה התעלמות הוספה',
  obTitle: 'נמצא ועוד לא ממופה',
  obDetail: '{n} פריטים שהמערכת מצאה ממתינים להוספה או להתעלמות.',
  obDone: 'כל מה שנמצא ממופה או סומן להתעלמות.',
  obUnknown: 'הרשימה לא נקראה עכשיו.',
  obLink: 'למסך הממתינים',
} as const;

export type UnmappedKey = keyof typeof he;

const en: Record<UnmappedKey, string> = packTable<typeof import('./lang/en/i18n/unmapped').en>('en', 'i18n/unmapped', 'en');

registerCatalogue('i18n/unmapped', { he, en });

/** The screen's text in the document language (a missing English falls back to the Hebrew), `{vars}` filled. */
export const umt = (key: UnmappedKey, vars?: Vars | null): string => fill((docLang(['en']) === 'en' ? en[key] : undefined) ?? he[key], vars);

/** A key built from a kind (`k_`, `a_`, `o_`) or a link id (`link_`): the id itself when it is new. */
export function umtId(prefix: 'k_' | 'a_' | 'o_' | 'link_', id: string): string {
  const key = `${prefix}${id}`;
  return key in he ? umt(key as UnmappedKey) : id;
}

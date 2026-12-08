/**
 * LIVE-LOGS-2610: the words of the live log screen (הגדרות › יומן חי, `#/system/logs`). Hebrew first; the English column follows the
 * document language (a missing key falls back to the Hebrew). No platform is named. Terms: docs/i18n/GLOSSARY_EN.md.
 */
import { docLang, fill, registerCatalogue, type Vars } from './core';
import { packTable } from './lang-packs';

const he = {
  tab: 'יומן חי',
  title: 'יומן חי',
  sub: 'שורות היומן האחרונות של המערכת, החדשות למעלה. סיסמאות, אסימונים, כתובות רשת ופרטים אישיים מוסתרים לפני שהם מגיעים למסך.',
  level: 'רמה',
  lvINFO: 'מידע ומעלה',
  lvWARNING: 'אזהרות ושגיאות',
  lvERROR: 'שגיאות בלבד',
  lvDEBUG: 'הכול',
  search: 'חיפוש',
  searchPh: 'מילה בשורה או ברכיב',
  component: 'רכיב',
  allComponents: 'כל הרכיבים',
  live: 'עדכון חי',
  paused: 'מושהה',
  follow: 'המשך עדכון',
  pause: 'השהיה',
  liveHint: 'מתעדכן כל כמה שניות',
  pausedHint: 'העדכון מושהה; השורות החדשות יופיעו כשתמשיכו',
  clear: 'ניקוי הסינון',
  saved: 'חיפושים שמורים',
  noSaved: 'אין עדיין חיפושים שמורים',
  save: 'שמירת החיפוש',
  saveName: 'שם לחיפוש',
  saveNamePh: 'לדוגמה: שגיאות אינטרקום',
  saveGo: 'שמירה',
  cancel: 'ביטול',
  remove: 'מחיקת החיפוש {name}',
  savedOk: 'החיפוש {name} נשמר',
  removedOk: 'החיפוש {name} נמחק',
  saveFailed: 'החיפוש לא נשמר: {error}',
  savedFull: 'אפשר לשמור עד {n} חיפושים; חיפוש חדש יחליף את הישן ביותר',
  byComponent: 'שגיאות ואזהרות לפי רכיב',
  byComponentSub: 'בכל השורות שהמערכת שומרת עכשיו, בלי קשר לסינון',
  noIssues: 'אין שגיאות או אזהרות ביומן',
  errors: 'שגיאות',
  warnings: 'אזהרות',
  nErrors: '{n} שגיאות',
  nWarnings: '{n} אזהרות',
  more: 'ועוד {n} רכיבים',
  lines: 'השורות',
  linesSub: '{shown} שורות מתאימות',
  noLines: 'אין שורות שמתאימות לסינון',
  noLinesHint: 'נסו רמה נמוכה יותר, רכיב אחר או חיפוש אחר',
  colTime: 'זמן',
  colLevel: 'רמה',
  colComponent: 'רכיב',
  colMessage: 'שורה',
  request: 'בקשה {id}',
  ring: 'המערכת שומרת את {capacity} השורות האחרונות בזיכרון בלבד; עכשיו {held}. אתחול מרוקן את היומן.',
  dropped: '{n} שורות ישנות יצאו מהזיכרון מאז העלייה.',
  hidden: 'מוסתרים: סיסמאות, אסימונים, פרטי כניסה בכתובות, כתובות רשת, מספרים סידוריים, טלפונים ודוא״ל. החיפוש רץ על הטקסט המוסתר.',
  pERROR: 'שגיאה',
  pCRITICAL: 'קריטי',
  pWARNING: 'אזהרה',
  pINFO: 'מידע',
  pDEBUG: 'פירוט',
  loading: 'טוען את היומן…',
  forbiddenTitle: 'היומן החי פתוח למנהל מערכת בלבד',
  errorTitle: 'היומן לא נטען',
  errorHint: 'בדקו את החיבור ונסו שוב.',
  retry: 'נסו שוב',
  pollFailed: 'העדכון החי נכשל; ננסה שוב בעוד רגע',
  openLive: 'יומן חי',
  openLiveHint: 'לצפייה בשורות עצמן בתוך המערכת',
  keywords: 'יומן לוג לוגים שגיאות אזהרות חיפוש רכיב חי מנהל מערכת',
} as const;

export type LiveLogsKey = keyof typeof he;

const en: Record<LiveLogsKey, string> = packTable<typeof import('./lang/en/i18n/live-logs').en>('en', 'i18n/live-logs', 'en');

registerCatalogue('i18n/live-logs', { he, en });

/** The live log screen's text in the document language (a missing English falls back to the Hebrew), `{vars}` filled. */
export const llt = (key: LiveLogsKey, vars?: Vars | null): string => fill((docLang(['en']) === 'en' ? en[key] : undefined) ?? he[key], vars);

/** A level's word (`pERROR`, ...); the level itself when it is new. */
export function lltLevel(level: string): string {
  const key = `p${level}`;
  return key in he ? llt(key as LiveLogsKey) : level;
}

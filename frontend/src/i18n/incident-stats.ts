/**
 * ALARM-STATS-2670: the words of the incidents' statistics (חקירה › אירוע חי › סטטיסטיקה): which detector somebody should look at, how long
 * until somebody responded and until it was closed. Hebrew first; the English column follows the document language (a missing key falls
 * back to the Hebrew; a unit test holds the parity). Simple words: no permission name, no code, no "median". `{name}` placeholders are
 * filled by `ist(key, { name })`.
 */
import { docLang, fill, registerCatalogue } from './core';
import { packTable } from './lang-packs';

const he = {
  loading: 'קורא את האירועים…',
  errorTitle: 'הסטטיסטיקה לא נטענה',
  errorHint: 'האירועים עצמם עובדים כרגיל. אפשר לנסות שוב בעוד רגע.',
  retry: 'נסו שוב',
  forbiddenTitle: 'אין הרשאה לסטטיסטיקה הזו',

  // the question
  period: 'תקופה',
  p7: '7 ימים',
  p30: '30 ימים',
  p90: '90 ימים',
  pCustom: 'טווח',
  fromDay: 'מתאריך',
  toDay: 'עד תאריך',
  place: 'מקום',
  allPlaces: 'כל המקומות',
  errOrder: 'תאריך ההתחלה מאוחר מתאריך הסיום.',
  errFuture: 'תאריך הסיום עוד לא הגיע.',
  errLong: 'אפשר להציג עד {days} ימים.',
  errDate: 'צריך לבחור את שני התאריכים.',

  // the answer in one line
  look: 'כדאי לבדוק:',
  lookFalse: '{n} אזעקות שווא מתוך {of}',
  lookFault: '{n} תקלות מתוך {of}',
  // both kinds count toward the rule together (review L5): the line says their sum, never a number below the rule
  lookBoth: '{n} אזעקות שווא או תקלות מתוך {of}',
  lookMore: 'ועוד {n}',
  fine: 'אין גלאי שצריך בדיקה מיוחדת בתקופה הזו.',
  notEnough: 'עוד אין מספיק אירועים מסווגים כדי לומר איזה גלאי לבדוק (צריך לפחות {min}).',
  nothing: 'לא נרשמו אירועים בתקופה הזו, אז אין מה למדוד.',

  // the figures
  kIncidents: 'אירועים',
  kFalse: 'אזעקות שווא',
  kSeen: 'עד שמישהו הגיב, בדרך כלל',
  kClose: 'עד שנסגר, בדרך כלל',
  kUnclassified: 'נסגרו בלי סיווג',
  dOpen: '{n} פתוחים',
  dShare: '{share}% מהמסווגים',
  dMeasured: 'נמדד ב־{n}',
  dUnseen: '{n} בלי תגובה',
  none: 'אין נתונים',

  // the tabs and the tables
  tabs: 'פירוט',
  tDetectors: 'גלאי',
  tAreas: 'מקום',
  tTime: 'זמן',
  tPeople: 'מפעיל',
  cDetector: 'גלאי',
  cPlace: 'מקום',
  cPeriod: 'תקופה',
  cPerson: 'מפעיל',
  cState: 'מצב',
  cIncidents: 'אירועים',
  cReal: 'אמיתי',
  cFalse: 'שווא',
  cFault: 'תקלה',
  cTest: 'בדיקה',
  cShare: 'שווא ב־%',
  cLast: 'אחרון',
  cSeen: 'עד תגובה',
  cClose: 'עד סגירה',
  cFirst: 'הגיב ראשון',
  cAssigned: 'באחריותו',
  cClosed: 'סגר',
  lookChip: 'לבדוק',
  kindPanel: 'לוח האזעקה (הגלאי לא נרשם)',
  removed: '(הוסר)',
  inactive: '(לא פעיל)',
  unknownPerson: 'משתמש לא מוכר',
  noPlace: 'ללא מיקום על המפה',
  notMeasured: 'לא נמדד',
  partly: '(חלקי)',
  empty: 'אין אירועים בתקופה הזו',
  emptyDetectors: 'אין אירועים שגלאי פתח בתקופה הזו',

  // the foot line
  since: 'נתונים מ־{day}',
  sinceNever: 'עוד לא נרשמו אירועים',
  classes: 'סיווגים מ־{day}',
  classesNever: 'עוד לא סווג אף אירוע',
  wasOff: 'המודול היה כבוי בחלק מהתקופה',
  autoOff: 'אזעקה לא פותחת אירוע לבד, לכן נספרים רק אירועים שאנשים פתחו',
  // the phone's foot line: the same two, short
  wasOffShort: 'המודול היה כבוי לפעמים',
  autoOffShort: 'רק אירועים שאנשים פתחו',
  rule: 'לבדוק = לפחות {min} אזעקות שווא או תקלות, ולפחות {share}% מהמסווגים',
  noDetector: '{n} אירועים נפתחו בלי גלאי',
  peopleNote: 'שמות מוצגים רק למי שמנהל אנשים. הצפייה נרשמת ביומן.',
  timeNote: 'יום שלא נמדד אינו אפס',
};

type Key = keyof typeof he;

const en: Record<Key, string> = packTable<typeof import('./lang/en/i18n/incident-stats').en>('en', 'i18n/incident-stats', 'en');

export type StatsKey = Key;
type StatsLang = 'he' | 'en';
const TABLES: Record<StatsLang, Record<Key, string>> = { he, en };

export function ist(key: Key, vars?: Record<string, string | number>, lang: StatsLang = docLang(['en'])): string {
  return fill(TABLES[lang][key] ?? he[key] ?? key, vars);
}

export const IST_KEYS = Object.keys(he) as Key[];
export const IST_TABLES = TABLES;

registerCatalogue('i18n/incident-stats', { he, en });

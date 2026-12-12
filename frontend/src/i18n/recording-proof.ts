/**
 * RECORDING-PROOF-2640: the words of the recording proof - the card on אחסון ותוכנית הקלטה and the settings card in
 * הגדרות › בריאות ועבודות. Hebrew first; the English column follows the document language (a missing key falls back to the Hebrew).
 * `{n}` placeholders are filled by `rpt(key, { n })`.
 */
import { docLang, fill, registerCatalogue } from './core';
import { packTable } from './lang-packs';
const he = {
  title: 'הוכחת הקלטה',
  sub: 'בדיקה לילית לכל מצלמה: האם אתמול הוקלט ברצף, והאם המקליט שומר את ימי השמירה הנדרשים',
  night: 'הלילה של {day}',
  noNight: 'טרם נבדק לילה',
  progress: 'נבדקו {c} מתוך {t}',
  nextCheck: 'הבדיקה הבאה {t}',
  kOk: 'תקינות',
  kWarn: 'חור או מתחת ליעד',
  kUnknown: 'לא ידוע',
  kTarget: 'יעד ימי שמירה',
  colCamera: 'מצלמה',
  colState: 'מצב',
  colRecorded: 'הוקלט',
  colGaps: 'חורים',
  colKept: 'ימי שמירה',
  stateOk: 'תקין',
  stateGap: 'חור בהקלטה',
  stateNothing: 'לא הוקלט דבר',
  stateBelow: 'מתחת ליעד',
  stateGapBelow: 'חור ומתחת ליעד',
  stateUnknown: 'לא ידוע',
  stateExcluded: 'מוחרגת',
  stateOff: 'כבוי',
  stateNotYet: 'טרם נבדקה',
  hours: '{h} שע׳',
  gapsNone: 'אין',
  gapsSome: '{n} · הארוך {m} דק׳',
  gapsSomeH: '{n} · הארוך {h} שע׳',
  keptOf: '{d} מתוך {t}',
  byEvents: 'לפי אירועים',
  partial: 'תשובה חלקית מהמקליט',
  rBusy: 'המקליט היה עסוק',
  rNoAnswer: 'המקליט לא ענה',
  rNotConnected: 'המקליט אינו מחובר',
  rNotSupported: 'סוג המקליט אינו נתמך',
  rOther: 'לא ניתן היה לבדוק',
  checkAgain: 'בדוק את אתמול שוב',
  checking: 'בודק…',
  checkQueued: 'הבדיקה תתחיל בדקות הקרובות',
  checkSkipped: 'בדיקה כבר התבקשה לפני פחות מ־10 דקות',
  certificate: 'תעודה חודשית',
  certMonth: 'חודש',
  certDownload: 'הורדת תעודה (PDF)',
  certBusy: 'מפיק…',
  off: 'הבדיקה כבויה. אפשר להפעיל אותה בהגדרות › בריאות ועבודות.',
  empty: 'אין מצלמות לבדיקה.',
  note: 'ימי שמירה: ההקלטה הישנה ביותר שהמקליט מחזיק. "לא ידוע" אינו נחשב תקין.',
  more: 'עוד {n} מצלמות',
  less: 'הצג פחות',
  loading: 'קורא…',
  // settings card
  settingsTitle: 'הוכחת הקלטה',
  enabled: 'בדיקה לילית פעילה',
  required_days: 'ימי שמירה נדרשים',
  gap_min: 'חור מעל (דקות)',
  check_hour: 'שעת הבדיקה (0-23)',
  excludedCams: 'מצלמות מוחרגות',
  targets: 'יעד לפי מצלמה',
  targetDefault: 'ברירת מחדל ({n})',
  recipients: 'מקבלי ההתראה',
  save: 'שמירה',
  saved: 'נשמר',
} as const;

type Key = keyof typeof he;

const en: Partial<Record<Key, string>> = packTable<typeof import('./lang/en/i18n/recording-proof').en>('en', 'i18n/recording-proof', 'en');

const TABLES: Record<'he' | 'en', Partial<Record<Key, string>>> = { he, en };

export function rpt(key: Key, vars?: Record<string, string | number>): string {
  const raw = TABLES[docLang(['en'])][key] ?? he[key] ?? key;
  return fill(raw, vars);
}

registerCatalogue('i18n/recording-proof', { he, en });

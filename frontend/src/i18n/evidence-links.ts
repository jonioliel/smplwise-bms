/**
 * EVIDENCE-LINK-2680: the words of the sender's card in the investigation file (hand a file over by a temporary, protected link), its
 * dialogs, and the administrator's settings page (הגדרות › אבטחה › מסירת תיק בקישור). Hebrew first; English follows the document language
 * (a missing key falls back to the Hebrew). `{n}`-style placeholders are filled by `el(key, vars)`. The recipient's page has its own words
 * (public-ticket/evidence/evidence-text.ts): it is a separate bundle.
 */
import { docLang, fill, registerCatalogue } from './core';
import { packTable } from './lang-packs';

const he = {
  // the card
  title: 'מסירה בקישור',
  sub: 'קישור זמני ומוגן לגורם חיצוני: הקישור נשלח בהודעה, קוד הגישה נאמר בטלפון',
  loading: 'טוען את הקישורים…',
  loadError: 'לא ניתן לטעון את הקישורים',
  retry: 'ניסיון חוזר',
  off: 'מסירה בקישור כבויה. מנהל המערכת מפעיל אותה בהגדרות ‹ אבטחה.',
  unreachable: 'קישור לא ייפתח מבחוץ: {reason}.',
  hand: 'חבילה למסירה ביד',
  handHint: 'החבילה החתומה בכרטיס "חבילת ראיות" נמסרת בהתקן נייד, כמו היום.',
  newLink: 'קישור חדש',
  none: 'עדיין לא נמסר מהתיק הזה דבר בקישור.',
  openCount: '{n} פתוחים',
  showAll: 'הצגת כל הקישורים ({n})',
  showLess: 'הצגת האחרונים בלבד',
  forRecipient: 'עבור: {name}',
  until: 'עד {time}',
  endedAt: 'נסגר {time}',
  downloadsOf: '{n}/{max} הורדות לקובץ',
  files: '{n} קבצים · {size}',
  log: 'יומן',
  code: 'קוד חדש',
  withdraw: 'ביטול',
  // states
  stWaiting: 'ממתין לקוד',
  stOpened: 'נפתח',
  stBlocked: 'הקוד ננעל',
  stEnded: 'בוטל',
  stExpired: 'פג תוקף',
  // why a link ended
  whyManual: 'בוטל ידנית',
  whyExpired: 'פג תוקף',
  whyCase: 'התיק נמחק',
  whyUser: 'חשבון השולח אינו פעיל עוד',
  whyRights: 'לשולח אין עוד הרשאה לשתף את החומר הזה',
  whyKey: 'מפתח המודול הוחלף',
  whyOff: 'המסירה בקישור כובתה',
  // what is missing outside
  mModule: 'מודול בקשות השירות כבוי',
  mOption: 'הממשק הציבורי לא הופעל בהגדרות התוסף',
  mListener: 'הממשק הציבורי לא פועל',
  mAddress: 'אין כתובת ציבורית',
  mKey: 'מפתח המודול אינו תקין',
  // the new-link dialog
  nTitle: 'קישור חדש',
  nSub: 'בחר מה יוצא. פריט בלי עותק שמור לא נכלל.',
  nRecipient: 'למי (לשימושך בלבד, הנמען לא רואה)',
  nRecipientPh: 'למשל: חוקר, תחנת הצפון',
  nHeading: 'כותרת שהנמען יראה',
  nMessage: 'הודעה לנמען (לא חובה)',
  nHours: 'תוקף',
  h24: '24 שעות',
  h72: '72 שעות',
  h168: '7 ימים',
  nDownloads: 'הורדות לכל קובץ',
  nItems: 'פריטים',
  nItemsCount: '{n} נבחרו',
  nAll: 'בחירת כל השמורים',
  nNone: 'ניקוי',
  nPrev: 'הקודמים',
  nNext: 'הבאים',
  nPage: '{page}/{pages}',
  kClip: 'קטע הקלטה',
  kSnapshot: 'תמונה',
  kEvent: 'אירוע',
  kNote: 'הערה',
  notPreserved: 'בלי עותק שמור',
  preserving: 'בהעתקה…',
  preserve: 'שמור עותק',
  noteHint: 'הערות לא מסומנות מראש: הן לרוב פנימיות.',
  nCreate: 'יצירת הקישור',
  nCreating: 'מכין חבילה…',
  nCancel: 'ביטול',
  nEmpty: 'יש לבחור לפחות פריט אחד.',
  // the answer: link + code, once
  rTitle: 'הקישור מוכן',
  rCodeTitle: 'קוד גישה חדש',
  rLink: 'הקישור: לשלוח בהודעה או בדואר',
  rCode: 'קוד הגישה: לומר בטלפון או פנים אל פנים',
  rNever: 'לעולם לא באותה הודעה עם הקישור. הקוד מוצג עכשיו בלבד ולא יוצג שוב.',
  rCopyLink: 'העתקת הקישור',
  rCopyCode: 'העתקת הקוד',
  rCopied: 'הועתק',
  rCopyFailed: 'ההעתקה נכשלה; אפשר לסמן ולהעתיק ידנית',
  rProof: 'לאימות: חבילה SHA-256 {sha} · מפתח החתימה {kid}',
  rDone: 'סיום',
  // the log dialog
  gTitle: 'יומן הקישור',
  gCreated: 'נוצר {time} על ידי {name}',
  gDevice: 'נפתח במכשיר: {device} · {time} · בשם "{name}" (לפי הנמען)',
  gDeviceClosed: 'המכשיר סיים',
  gFiles: 'קבצים',
  gEvents: 'אירועים',
  gWhole: 'החבילה כולה',
  gNoEvents: 'אין עדיין אירועים.',
  gCamHidden: 'מצלמה מוסתרת',
  // events
  eCreated: 'נוצר',
  eCodeIssued: 'הונפק קוד',
  eOpened: 'הדף נפתח',
  eCodeWrong: 'קוד שגוי ({n})',
  eCodeBlocked: 'הקוד ננעל',
  eUnlocked: 'נפתח בקוד',
  eRefused: 'ניסיון ממכשיר נוסף',
  eDownload: 'הורדה התחילה',
  eSent: 'כל חלקי הקובץ נשלחו',
  eMatchReported: 'דף הנמען דיווח: הקובץ תואם',
  eMismatchReported: 'דף הנמען דיווח: הקובץ לא תואם',
  deviceOther: 'דפדפן אחר',
  eLeft: 'הנמען סיים במכשיר',
  eEnded: 'נסגר',
  // the confirmations
  cWithdrawTitle: 'ביטול הקישור',
  cWithdrawBody: 'הקישור ייסגר מיד, גם הורדה שכבר רצה תיעצר, והחבילה תימחק. קבצים שהנמען כבר הוריד אינם ניתנים להחזרה.',
  cWithdrawOk: 'בטל את הקישור',
  cCodeTitle: 'קוד גישה חדש',
  cCodeBody: 'הקוד הקודם והמכשיר שפתח אותו ייסגרו. הנמען יצטרך את הקוד החדש.',
  cCodeOk: 'הנפק קוד חדש',
  withdrawn: 'הקישור בוטל.',
  // the administrator's page
  sTitle: 'מסירת תיק בקישור',
  sSub: 'קישור זמני ומוגן לתיק חקירה, דרך הממשק הציבורי של האתר. כבוי כברירת מחדל.',
  sEnabled: 'מסירת תיק בקישור',
  sEnabledHint: 'מחזיקי הרשאת "מסירת תיק בקישור" יוצרים קישורים מתיקי החקירה',
  sOffWarn: 'כיבוי סוגר מיד את כל הקישורים הפתוחים ({n}). הפעלה מחדש לא מחזירה אותם.',
  sHours: 'תוקף ברירת מחדל',
  sHoursHint: 'הנמען לא יכול להאריך; 7 ימים הוא הגבול',
  sDownloads: 'הורדות לכל קובץ',
  sDownloadsHint: 'בין {min} ל־{max}',
  sMaxMb: 'חבילה גדולה ביותר',
  sMaxMbHint: 'בין {min} ל־{max} MB',
  sOpen: 'פתוחים עכשיו',
  sReach: 'נגישות מבחוץ',
  sReady: 'מוכן: הקישורים ייפתחו מבחוץ',
  sSave: 'שמירה',
  sSaved: 'ההגדרות נשמרו',
  sSaveError: 'השמירה נכשלה',
  sLoadError: 'לא ניתן לטעון את ההגדרות',
  sReadOnly: 'צפייה בלבד',
  sOffTitle: 'כיבוי המסירה בקישור',
  sOffOk: 'כבה וסגור את הקישורים',
  sDemo: 'ההגדרות מוצגות מול שרת אמיתי',
} as const;
type Key = keyof typeof he;

const en: Partial<Record<Key, string>> = packTable<typeof import('./lang/en/i18n/evidence-links').en>('en', 'i18n/evidence-links', 'en');

type ElLang = 'he' | 'en';
const TABLES: Record<ElLang, Partial<Record<Key, string>>> = { he, en };

export function el(key: Key, vars?: Record<string, string | number>, lang: ElLang = docLang(['en'])): string {
  const raw = TABLES[lang][key] ?? he[key] ?? key;
  return fill(raw, vars);
}

export type ElKey = Key;
export const EL_KEYS = Object.keys(he) as Key[];
export const EL_TABLES = TABLES;

registerCatalogue('i18n/evidence-links', { he, en });

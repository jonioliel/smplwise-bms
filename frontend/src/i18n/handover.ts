/**
 * SITE-HANDOVER-2640: the words of "דוח מסירה ופנקס ציוד" (הגדרות › מסירה, `#/system/handover`): the one-click handover PDF, the
 * equipment register (install date, warranty, supplier, serial number) and their settings. Hebrew first; the English column follows the
 * document language (a missing key falls back to the Hebrew; a unit test holds the parity). No permission name, error code or device
 * address on the face. `{name}` placeholders are filled by `hot(key, { name })`.
 */
import { docLang, fill, registerCatalogue } from './core';
import { packTable } from './lang-packs';

const he = {
  title: 'דוח מסירה ופנקס ציוד',
  sub: 'מסמך PDF אחד למסירת האתר ללקוח: כל המקליטים והמצלמות עם תמונה עדכנית, ציון המוכנות, נושאים פתוחים ושורות חתימה.',
  loading: 'קורא את פרטי האתר…',
  errorTitle: 'פרטי המסירה לא נטענו',
  errorHint: 'המערכת עצמה עובדת. רק העמוד הזה לא הצליח להיטען. נסו שוב בעוד רגע.',
  forbiddenTitle: 'אין הרשאה למסך הזה',
  forbiddenHint: 'דוח המסירה פתוח למי שמפיק דוחות מסירה או מגדיר את המערכת.',
  retry: 'נסו שוב',
  demo: 'נתוני הדגמה',

  // the report card (REPORTS-ACCESS-2660: the state, the last report, the copy the button gives; the rest in the details dialog)
  reportTitle: 'דוח המסירה',
  kState: 'מוכנות האתר',
  kLast: 'הדוח האחרון',
  lastNone: 'אין רישום',
  kCopy: 'העותק להורדה',
  details: 'עותק ופרטים',
  close: 'סגירה',
  siteUnnamed: 'האתר עדיין בלי שם. אפשר לתת לו שם בהגדרות הדוח.',
  kRecorders: 'מקליטים',
  kCameras: 'מצלמות',
  kOnline: 'מחוברות',
  kOffline: 'מנותקות',
  kScore: 'ציון מוכנות',
  kIssues: 'נושאים פתוחים',
  copyLabel: 'עותק',
  copyInstaller: 'עותק המתקין',
  copyCustomer: 'עותק הלקוח',
  langLabel: 'שפת המסמך',
  langHe: 'עברית',
  langEn: 'אנגלית',
  download: 'הורדת PDF',
  downloading: 'מכין את המסמך…',
  downloadHint: 'הכנת המסמך יכולה לקחת עד חצי דקה: המערכת מבקשת תמונה עדכנית מכל מצלמה שהתמונה שלה ישנה.',
  downloaded: 'המסמך הורד.',
  downloadFailed: 'המסמך לא הופק. {error}',
  noGenerate: 'הפקת המסמך פתוחה למי שיש לו הרשאה לדוח מסירת אתר.',
  inThisCopy: 'מה יופיע בעותק הזה',
  incSerialOn: 'מספרים סידוריים מופיעים',
  incSerialOff: 'מספרים סידוריים מוסתרים',
  incNetworkOn: 'כתובות רשת של המקליטים מופיעות',
  incNetworkOff: 'כתובות רשת מוסתרות',
  incPicturesOn: 'תמונה עדכנית מכל מצלמה שמותר לך לצפות בה',
  incPicturesOff: 'בלי תמונות מהמצלמות',
  incRegisterOn: 'פנקס הציוד ({n} פריטים עם פרטים)',
  incRegisterOff: 'בלי פנקס הציוד',
  incIssuesOn: 'נושאים פתוחים',
  incIssuesOff: 'בלי נושאים פתוחים',
  adviceMet: 'הציון עומד בסף המומלץ למסירה ({advice}).',
  adviceNotMet: 'הציון מתחת לסף המומלץ ({advice}). אפשר למסור, והמסמך יציין זאת.',
  readinessLink: 'למסך המוכנות',
  readinessCardLink: 'דוח מסירה (PDF) ופנקס ציוד ‹',
  disabledNote: '{n} מצלמות מושבתות לא ייכללו במסמך.',
  partialNote: 'המסמך יהיה חלקי: חלק מהפריטים באתר אינם פתוחים לך. זה כתוב גם במסמך עצמו.',

  // SITE-HANDOVER-TABS-2640: the settings row "מוכנות ומסירה" and its two tabs (the readiness, and this screen)
  navRow: 'מוכנות ומסירה',
  tabReadiness: 'מוכנות ההתקנה',
  tabReadinessShort: 'מוכנות',
  tabHandoverShort: 'מסירה',

  // the register
  registerTitle: 'פנקס ציוד',
  registerSub: 'תאריך התקנה, סוף אחריות, ספק או חשבונית ומספר סידורי לכל מקליט, מצלמה ועמדת אינטרקום.',
  registerEmpty: 'עדיין אין ציוד במערכת.',
  filterAll: 'הכול',
  filterRecorders: 'מקליטים',
  filterCameras: 'מצלמות',
  filterStations: 'עמדות',
  filterSoon: 'אחריות מסתיימת',
  colDevice: 'פריט',
  colInstalled: 'התקנה',
  colWarranty: 'סוף אחריות',
  colSupplier: 'ספק / חשבונית',
  colSerial: 'מספר סידורי',
  colModel: 'דגם',
  kindRecorder: 'מקליט',
  kindCamera: 'מצלמה',
  kindStation: 'עמדת אינטרקום',
  notRecorded: '—',
  warrantySoon: 'בעוד {n} ימים',
  warrantyToday: 'היום',
  warrantyEnded: 'הסתיימה',
  edit: 'עריכה',
  soonNote: '{n} פריטים עם אחריות שמסתיימת ב-{days} הימים הקרובים.',
  readOnlyNote: 'עריכת הפנקס פתוחה למי שמגדיר את המערכת.',

  // the register dialog
  editTitle: 'פרטי ציוד',
  fInstalled: 'תאריך התקנה',
  fWarranty: 'סוף אחריות',
  fSupplier: 'ספק או חשבונית',
  fSupplierHint: 'עד 200 תווים. למשל: שם הספק ומספר החשבונית.',
  fSerial: 'מספר סידורי',
  fSerialHint: 'מידע פרטי: נשמר רק באתר, לא נרשם ביומן ומופיע במסמך רק כשההגדרה של העותק מאפשרת.',
  fSerialDeviceHint: 'המספר שנקרא מהמכשיר: {serial} ({at}). מספר שתקליד כאן יחליף אותו. שדה ריק = המספר מהמכשיר. מידע פרטי: לא נרשם ביומן.',
  serialFromDevice: 'מהמכשיר',
  serialFromDeviceAt: 'מהמכשיר · {at}',
  serialTyped: 'הוקלד ידנית',
  save: 'שמירה',
  cancel: 'ביטול',
  saving: 'שומר…',
  saved: 'הפרטים נשמרו.',
  saveFailed: 'השינוי לא נשמר. {error}',
  errOrder: 'סוף האחריות לא יכול להיות לפני תאריך ההתקנה.',
  errDate: 'תאריך לא תקין.',
  errLong: 'הטקסט ארוך מדי.',
  clearAll: 'ניקוי כל הפרטים',

  // the settings dialog
  settings: 'הגדרות הדוח',
  settingsSub: 'כל אחת מההגדרות נשמרת באתר ונרשמת ביומן הפעולות.',
  sSiteName: 'שם האתר במסמך',
  sSiteNameHint: 'ריק = שמות האתרים שבמפה.',
  sSnapshots: 'תמונה עדכנית מכל מצלמה',
  sRefresh: 'בקשת תמונה חדשה כשהשמורה ישנה',
  sMaxAge: 'תמונה נחשבת ישנה אחרי',
  sBudget: 'זמן מרבי לבקשת התמונות',
  sSerialInstaller: 'מספרים סידוריים בעותק המתקין',
  sSerialCustomer: 'מספרים סידוריים בעותק הלקוח',
  sNetwork: 'כתובות רשת של המקליטים (בשני העותקים)',
  sRegister: 'פנקס הציוד במסמך',
  sIssues: 'נושאים פתוחים במסמך',
  sWarranty: 'התראה כתומה לפני סוף אחריות',
  sWarrantyHint: '0 = בלי התראה.',
  uMin: 'דק׳',
  uSec: 'שנ׳',
  uDays: 'ימים',
  settingsSaved: 'ההגדרות נשמרו.',
  settingsFailed: 'ההגדרות לא נשמרו. {error}',
  settingsInvalid: 'יש ערך לא תקין. בדקו את השדות המסומנים.',
  privacyNote: 'מספרים סידוריים וכתובות רשת הם מידע פרטי. כתובות פיזיות של כרטיסי רשת אינן נשמרות במערכת ולכן לא יופיעו לעולם.',
};

type Key = keyof typeof he;

const en: Record<Key, string> = packTable<typeof import('./lang/en/i18n/handover').en>('en', 'i18n/handover', 'en');

export type HandoverKey = Key;
type HoLang = 'he' | 'en';

function hoLang(): HoLang {
  return docLang(['en']);
}

const TABLES: Record<HoLang, Record<Key, string>> = { he, en };

export function hot(key: Key, vars?: Record<string, string | number>, lang: HoLang = hoLang()): string {
  const raw = TABLES[lang][key] ?? he[key] ?? key;
  return fill(raw, vars);
}

export const HO_KEYS = Object.keys(he) as Key[];
export const HO_TABLES = TABLES;

registerCatalogue('i18n/handover', { he, en });

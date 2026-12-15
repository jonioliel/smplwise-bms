/**
 * SHIFT-HANDOVER-2640: the words of the shift screen (משמרת: the summary of a shift, the handover to the next one, its history) and of its
 * settings card. Hebrew first; English follows the document language (a missing key falls back to the Hebrew). `{n}`-style placeholders
 * are filled by `sh(key, vars)`. The summary's own sentences and section titles come from the server in the reader's language.
 */
import { docLang, fill, registerCatalogue } from './core';
import { packTable } from './lang-packs';

const he = {
  // i18n-keep: the shell's label of the tab and of the settings page (shell/nav.ts reads them through tr(); kept here for the screen)
  title: 'משמרת',
  settingsTitle: 'סיכום ומסירת משמרת',
  periodLabel: 'תקופה',
  pPrevious: 'המשמרת הקודמת',
  pCurrent: 'המשמרת הנוכחית',
  pDay: '24 שעות',
  pHandover: 'מסירה {t}',
  endShift: 'סיום משמרת',
  copy: 'העתקת הסיכום',
  copied: 'הסיכום הועתק',
  copyFailed: 'ההעתקה נכשלה',
  history: 'היסטוריה',
  paneSummary: 'סיכום',
  paneHandover: 'מסירה',
  panesLabel: 'תצוגה',
  newBadge: 'חדשה',
  quiet: 'משמרת שקטה',
  nothing: 'אין נתונים להצגה לפי ההרשאות שלך',
  unavailable: 'הסיכום של משמרת זו כבר לא שמור',
  loadError: 'לא ניתן לטעון את המשמרת',
  retry: 'ניסיון חוזר',
  truncated: 'חלקי',
  justBegan: 'המשמרת התחילה זה עתה',
  clamped: 'עד 72 שעות אחורה',
  scopedLine: 'מסירות המשמרת מיועדות למפעילים של כל האתר',
  // the handover card
  handoverTitle: 'מסירה אחרונה',
  stWaiting: 'ממתינה לקריאה',
  stRead: 'נקראה',
  me: 'אני',
  ack: 'קראתי',
  acked: 'סומן שקראת',
  ackError: 'הסימון לא נשמר',
  readsLabel: 'אישורי קריאה',
  meInList: 'אני',
  notesTitle: 'הערות',
  notesCont: 'הערות (המשך)',
  noNotes: 'ללא הערות',
  itemsTitle: 'פתוח למשמרת הבאה',
  closedOne: 'נסגר פריט אחד מהמשמרת הקודמת',
  closedN: 'נסגרו {n} פריטים מהמשמרת הקודמת',
  moreItems: 'ועוד {n}',
  emptyHandover: 'עדיין אין מסירות',
  // the figures of the summary tiles (section + count key)
  'f.tickets.opened': 'נפתחו',
  'f.tickets.closed': 'נסגרו',
  'f.tickets.open': 'פתוחות עכשיו',
  'f.tickets.overdue': 'באיחור',
  'f.alarms.raised': 'הופעלו',
  'f.alarms.active': 'פעילות עכשיו',
  'f.alarms.safety': 'התראות בטיחות',
  'f.alarms.safety_active': 'בטיחות פעילות עכשיו',
  'f.incidents.opened': 'נפתחו',
  'f.incidents.closed': 'נסגרו',
  'f.incidents.open': 'פתוחים עכשיו',
  'f.doors.emergency': 'מצב חירום',
  'f.doors.relock_unconfirmed': 'נעילה לא אושרה',
  'f.doors.window_not_started': 'פתיחה שלא התחילה',
  'f.doors.left_open': 'נשארו פתוחות',
  'f.doors.rings': 'צלצולים',
  'f.devices.dropped': 'ניתוקים',
  'f.devices.unavailable_now': 'לא זמינים עכשיו',
  'f.temperature.excursions': 'חריגות',
  'f.temperature.alarm': 'ברמת אזעקה',
  'f.temperature.ongoing': 'נמשכות עכשיו',
  'f.elevators.affected': 'בתקלה או מושבתות',
  'f.elevators.down_minutes': 'זמן השבתה',
  'f.elevators.fire_service': 'שירות כבאים',
  'f.elevators.down_now': 'מושבתות עכשיו',
  'f.generator.alerts': 'התראות',
  'f.generator.critical': 'קריטיות',
  'f.generator.active': 'פעילות עכשיו',
  // the same figures for a window that ended before now (the previous shift, a handover of the history - review L10)
  'p.tickets.open': 'פתוחות בסוף המשמרת',
  'p.alarms.active': 'פעילות בסוף המשמרת',
  'p.alarms.safety_active': 'בטיחות בסוף המשמרת',
  'p.incidents.open': 'פתוחים בסוף המשמרת',
  'p.devices.unavailable_now': 'לא זמינים בסוף המשמרת',
  'p.temperature.ongoing': 'נמשכו בסוף המשמרת',
  'p.elevators.down_now': 'מושבתות בסוף המשמרת',
  'p.generator.active': 'פעילות בסוף המשמרת',
  durH: '{h} ש׳',
  durM: '{m} ד׳',
  durHM: '{h} ש׳ {m} ד׳',
  // the end-of-shift sheet
  esStart: 'תחילת המשמרת',
  esSinceLast: 'מהמסירה הקודמת',
  esHours: '{n} שעות',
  esUntilNow: '{start} עד עכשיו · {dur}',
  esClamped: 'המסירה הקודמת לפני יותר מ־72 שעות · נמסרות 72 השעות האחרונות',
  esNotes: 'הערות למשמרת הבאה',
  esNotesPh: 'מה חשוב שהמשמרת הבאה תדע',
  esDone: 'בוצע',
  esNew: 'פריט פתוח חדש',
  esAdd: 'הוספה',
  esRemove: 'הסרת {t}',
  esSubmit: 'מסירה',
  esCancel: 'ביטול',
  esSent: 'המשמרת נמסרה',
  esMoved: 'בינתיים נכתבה מסירה חדשה. הטופס עודכן.',
  esTooLong: 'ההערות ארוכות מדי',
  esTooMany: 'אפשר עד {n} פריטים פתוחים',
  esItemLong: 'פריט ארוך מדי',
  esError: 'המסירה לא נשמרה',
  // the history sheet
  hTitle: 'היסטוריית מסירות',
  hItemsZero: 'אין פריטים פתוחים',
  hItemsOne: 'פריט פתוח אחד',
  hItemsN: '{n} פריטים פתוחים',
  hShow: 'הצגת הסיכום',
  hBack: 'חזרה לרשימה',
  hClose: 'סגירה',
  // the settings card (הגדרות › אבטחה › סיכום ומסירת משמרת)
  sEnabled: 'סיכום ומסירת משמרת',
  sEnabledHint: 'לשונית משמרת לבעלי הרשאת סיכום משמרת',
  sHours: 'אורך משמרת ברירת מחדל',
  sHoursHint: 'כשאין מסירה קודמת',
  sKeep: 'שמירת היסטוריה',
  sKeepHint: 'ימים, {min}–{max}',
  sDays: 'ימים',
  sSave: 'שמירה',
  sSaved: 'ההגדרות נשמרו',
  sLoadError: 'לא ניתן לטעון את ההגדרות',
  sSaveError: 'השמירה נכשלה',
  sReadOnly: 'צפייה בלבד',
  // SHIFT-AUTO-2670: the summary that sends itself (the second card of the same settings page)
  paneGeneral: 'כללי',
  paneAuto: 'שליחה אוטומטית',
  dTitle: 'שליחה אוטומטית של הסיכום',
  dOff: 'כבוי',
  dOnHandover: 'נשלח בכל מסירת משמרת',
  dOnMorning: 'נשלח כל בוקר ב־{t}',
  dNext: 'הבא: {t}',
  dMissing: 'להפעלה חסר: {what}',
  dMiss_shift_off: 'סיכום המשמרת כבוי',
  dMiss_no_recipients: 'נמענים',
  dMiss_email_not_configured: 'הגדרת דואר יוצא',
  dWhen: 'מתי לשלוח',
  dWhenHandover: 'במסירת משמרת',
  dWhenMorning: 'כל בוקר',
  dAt: 'שעת השליחה',
  dUnattended: 'גם כשאיש לא עבד',
  dUnattendedHandover: 'משמרת שלא נמסרה נשלחת שעה אחרי סופה הרגיל',
  dUnattendedMorning: 'בלי זה לא נשלח סיכום על יום שבו איש לא עבד',
  dWho: 'למי לשלוח',
  dWhoNone: 'לא נבחרו נמענים',
  dWhoMore: '{names} ועוד {n}',
  dChoose: 'בחירה',
  dTest: 'בדיקה אליי',
  dTestHint: 'הסיכום של המשמרת האחרונה, עכשיו',
  dTestMail: 'דוא״ל',
  dTestWa: 'וואטסאפ',
  dTestSending: 'הבדיקה בשליחה',
  dTestSentTo: 'הבדיקה נשלחה אל {a}',
  dTestSentWa: 'הבדיקה נשלחה בוואטסאפ',
  dTestFailed: 'הבדיקה לא נשלחה: {why}',
  dTestLastOk: 'בדיקה אחרונה נשלחה {t}',
  dTestLastBad: 'בדיקה אחרונה נכשלה {t}: {why}',
  dLast: 'התוצאה האחרונה',
  dLastNone: 'עוד לא נשלח סיכום',
  dSent: 'נשלח ל־{n}',
  dWaiting: 'ממתין ל־{n}',
  dNotSent: 'לא נשלח ל־{n}',
  dNobody: 'לא נשלח, איש לא עבד',
  dAlready: 'נמסרה אחרי שהסיכום כבר נשלח',
  dMissed: 'לא נשלח, המערכת לא פעלה במועד',
  dDetails: 'פירוט',
  dColName: 'שם',
  dColState: 'מצב',
  dPickMail: 'שליחה בדוא״ל אל {name}',
  dPickWa: 'שליחה בוואטסאפ אל {name}',
  dNoRight: 'אין הרשאה לסיכום המשמרת',
  dIneligibleOne: 'למשתמש אחד אין הרשאה לסיכום המשמרת',
  dIneligible: 'ל־{n} משתמשים אין הרשאה לסיכום המשמרת',
  dNothing: 'אין נושא שמותר להציג',
  dDone: 'סיום',
} as const;
type Key = keyof typeof he;

const en: Partial<Record<Key, string>> = packTable<typeof import('./lang/en/i18n/shift-handover').en>('en', 'i18n/shift-handover', 'en');

type ShLang = 'he' | 'en';
const TABLES: Record<ShLang, Partial<Record<Key, string>>> = { he, en };

export function sh(key: Key, vars?: Record<string, string | number>, lang: ShLang = docLang(['en'])): string {
  const raw = TABLES[lang][key] ?? he[key] ?? key;
  return fill(raw, vars);
}

/** A figure's label: `f.<section>.<count key>`; a key this table does not know reads as the key itself (never empty). `past`: the
 * window ended before now - a "now" figure reads "at the end of the shift" (`p.<section>.<count key>`, review L10). */
export function figureLabel(section: string, key: string, past = false): string {
  const p = `p.${section}.${key}` as Key;
  if (past && p in he) return sh(p);
  const k = `f.${section}.${key}` as Key;
  return k in he ? sh(k) : key;
}

/** Whole minutes as "2 ש׳ 30 ד׳" / "2 h 30 min". */
export function shortDuration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h && m) return sh('durHM', { h, m });
  return h ? sh('durH', { h }) : sh('durM', { m });
}

export const SH_KEYS = Object.keys(he) as Key[];
export const SH_TABLES = TABLES;

registerCatalogue('i18n/shift-handover', { he, en });

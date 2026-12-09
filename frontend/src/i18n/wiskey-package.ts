/**
 * WISKEY-PKG-2590: the words of the "WisKey versions" card on Settings > Security > access-control (#/system/security/wiskey).
 * Hebrew first; English follows the document language (a missing key falls back to the Hebrew). Hebrew / English only (the language
 * switch offers those two). No home-platform name on the face: the platform is "תשתית המערכת"; closed codes show only in the small
 * details lines.
 */
import { docLang, fill, registerCatalogue } from './core';
import { packTable } from './lang-packs';

const he = {
  title: 'גרסת WisKey',
  lead: 'חבילות WisKey חתומות מותקנות רק מכאן. כל חבילה נבדקת (חתימה, קבצים, ערוץ) לפני שהיא נשמרת ולפני ההתקנה, והגרסה הקודמת נשמרת כגיבוי.',
  installed: 'מותקן',
  origin: 'מקור ההתקנה',
  site: 'סוג האתר',
  none: 'לא מותקן',
  notMapped: 'תיקיית ההגדרות אינה זמינה',
  originPackage: 'מחבילה חתומה',
  originOther: 'לא מחבילה של המערכת',
  siteLab: 'מעבדה',
  siteCustomer: 'אתר לקוח',
  siteChange: 'שינוי',
  int_match: 'תואם לחבילה',
  int_modified: 'שונה אחרי ההתקנה',
  int_replaced: 'הוחלף בגרסה אחרת',
  int_unknown: 'לא ידוע',
  int_not_installed: 'לא מותקן',
  changedFiles: 'קבצים ששונו: {n}',
  restartTitle: 'נדרשת הפעלה מחדש של תשתית המערכת',
  restartText: 'הגרסה החדשה תיטען רק אחרי הפעלה מחדש. המערכת לא מפעילה מחדש בעצמה.',
  restartDone: 'הפעלתי מחדש',
  packagesTitle: 'חבילות זמינות',
  noPackages: 'אין חבילות זמינות. אפשר להעלות חבילה חתומה.',
  ch_lab: 'מעבדה',
  ch_stable: 'יציב',
  builtAt: 'נבנתה',
  acceptedAt: 'התקבלה',
  src_upload: 'הועלתה',
  src_bundled: 'מצורפת לגרסה',
  acceptance: 'בדיקות: {passed} עברו, {not_run} לא הורצו',
  changelog: 'מה חדש',
  installedPill: 'מותקנת',
  install: 'התקנה',
  installOlder: 'התקנת גרסה ישנה',
  ref_lab_package_at_customer_site: 'חבילת מעבדה: לא באתר לקוח',
  ref_downgrade: 'ישנה מהמותקנת',
  ref_below_min_version: 'ישנה מהגרסה המזערית שמותרת למפתח החתימה',
  upload: 'העלאת חבילה',
  uploading: 'מעלה ובודק…',
  uploadLimit: 'עד {mb} MB',
  rollback: 'חזרה לגרסה הקודמת',
  rollbackTo: 'חזרה ל־{version}',
  backups: 'גיבויים שמורים: {n}',
  noKey: 'עדיין לא הוגדר מפתח החתימה של WisKey, ולכן כל חבילה תידחה.',
  lastOk: 'הפעולה האחרונה הצליחה',
  lastFailed: 'הפעולה האחרונה נדחתה',
  findings: 'ממצאים',
  bundledRefused: 'חבילות מצורפות שנדחו: {n}',
  details: 'פרטים',
  cancel: 'ביטול',
  confirm: 'אישור',
  retry: 'נסו שוב',
  loadFailed: 'הטעינה נכשלה',
  failed: 'הפעולה נכשלה',
  forbidden: 'רק מנהל מערכת יכול לבצע פעולה זו.',
  tooLarge: 'הקובץ גדול מהמותר לחבילה.',
  installQ: 'להתקין את WisKey {version}?',
  installText: 'הגרסה המותקנת תישמר כגיבוי ותוחלף. אחרי ההתקנה נדרשת הפעלה מחדש של תשתית המערכת.',
  downgradeQ: 'להתקין את הגרסה הישנה {version}?',
  downgradeText: 'זו התקנה לאחור. היא תתבצע רק אם החבילה המותקנת מתירה חזרה לגרסה זו בלי אובדן נתונים.',
  downgradeAck: 'אני מאשר התקנה של גרסה ישנה',
  rollbackQ: 'לחזור לגרסה {version}?',
  rollbackText: 'הגיבוי האחרון יוחזר במקום הגרסה המותקנת. אחרי החזרה נדרשת הפעלה מחדש של תשתית המערכת.',
  siteLabQ: 'לסמן את האתר כמעבדה?',
  siteLabText: 'באתר מעבדה מותר להתקין גם חבילות מעבדה (גרסות ניסיון). אתר לקוח מקבל רק חבילות יציבות.',
  siteCustomerQ: 'לסמן את האתר כאתר לקוח?',
  siteCustomerText: 'מעכשיו יתקבלו רק חבילות יציבות. חבילת מעבדה שכבר הותקנה נשארת.',
  restartQ: 'תשתית המערכת הופעלה מחדש?',
  restartQText: 'ההודעה תוסר. אם עדיין לא הופעלה מחדש, הגרסה החדשה עדיין לא פועלת.',
  done_stored: 'החבילה נבדקה ונשמרה',
  done_already_stored: 'החבילה כבר שמורה',
  done_installed: 'הגרסה הותקנה',
  done_already_installed: 'הגרסה כבר מותקנת',
  done_rolled_back: 'הגרסה הקודמת הוחזרה',
  code_package_refused: 'החבילה נדחתה: היא אינה עומדת בחוזה החבילות',
  code_too_large: 'הקובץ גדול מהמותר',
  code_version_conflict: 'גרסה זו כבר התקבלה עם תוכן אחר',
  code_busy: 'פעולה אחרת רצה כעת',
  code_package_not_found: 'החבילה אינה זמינה',
  code_ha_config_not_mapped: 'תיקיית ההגדרות אינה זמינה לתוסף',
  code_installed_not_a_folder: 'הרכיב המותקן אינו תיקייה רגילה',
  code_installed_version_unknown: 'מספר הגרסה המותקנת אינו מזוהה',
  code_downgrade_refused: 'התקנה לאחור דורשת אישור מפורש',
  code_downgrade_not_safe: 'החבילה המותקנת אינה מתירה חזרה לגרסה זו',
  code_extract_failed: 'פריסת החבילה נכשלה; הגרסה הקודמת נשארה',
  code_swap_failed: 'החלפת התיקייה נכשלה; הגרסה הקודמת נשארה',
  code_no_backup: 'אין גיבוי לחזור אליו',
  code_rollback_not_safe: 'החבילה המותקנת אינה מתירה חזרה לגרסת הגיבוי',
  code_store_failed: 'שמירת החבילה נכשלה',
  f_signature_bad: 'החתימה אינה תקינה',
  f_unknown_key_id: 'מפתח החתימה אינו מוכר',
  f_signature_missing: 'חסרה חתימה',
  f_lab_package_at_customer_site: 'חבילת מעבדה באתר לקוח',
  f_lab_file_in_stable_package: 'קובץ מעבדה בחבילה יציבה',
  f_acceptance_failed: 'בדיקות הקבלה נכשלו',
  f_hash_mismatch: 'תוכן קובץ אינו תואם',
  f_file_missing: 'קובץ חסר',
  f_file_extra: 'קובץ שאינו ברשימה',
  f_path_unsafe: 'נתיב לא בטוח',
  f_version_mismatch: 'מספר הגרסה אינו תואם',
  f_requirements_mismatch: 'רשימת התלויות אינה תואמת',
  f_secret_pattern: 'נמצא מידע רגיש בקובץ',
  f_arx_too_old: 'נדרשת גרסת מערכת חדשה יותר',
  f_below_min_version: 'הגרסה ישנה מהגרסה המזערית שמותרת למפתח החתימה',
  f_zip_too_large: 'הקובץ גדול מהמותר',
};
type Key = keyof typeof he;

const en: Record<Key, string> = packTable<typeof import('./lang/en/i18n/wiskey-package').en>('en', 'i18n/wiskey-package', 'en');

type WpLang = 'he' | 'en';
const TABLES: Record<WpLang, Record<Key, string>> = { he, en };
export type WpKey = Key;

function wpLang(): WpLang {
  return docLang(['en']);
}

export function wpt(key: Key, vars?: Record<string, string | number>, lang: WpLang = wpLang()): string {
  const raw = TABLES[lang][key] ?? he[key] ?? key;
  return fill(raw, vars);
}

/** A word for a closed key family (`int_`, `ch_`, `src_`, `ref_`, `done_`, `code_`, `f_`), or null when the code has none. */
export function wptOf(prefix: 'int_' | 'ch_' | 'src_' | 'ref_' | 'done_' | 'code_' | 'f_', code: string | null | undefined, lang: WpLang = wpLang()): string | null {
  if (!code) return null;
  const k = `${prefix}${code}`;
  return k in he ? wpt(k as Key, undefined, lang) : null;
}

export const WP_KEYS = Object.keys(he) as Key[];
export const WP_TABLES = TABLES;

registerCatalogue('i18n/wiskey-package', { he, en });

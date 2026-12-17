/**
 * WISKEY-REFUSAL-HE (2.70): how a refusal or an error code of WisKey reaches the screen. A code (`rate_limited`, `device_busy` ...) is
 * a technical word: it is never shown as a sentence. A known code reads as its own words (Hebrew first, English in the language
 * pack, the same catalogue pattern as api/closed-errors.ts); an unknown one reads as one general Hebrew sentence and the code is kept
 * only as a technical detail (`wiskeyRefusalTechnical`, shown folded away where a screen has room for it). Display only: nothing
 * here decides a permission or whether a door opens - the outcome (`details.outcome`) and the status are never touched.
 *
 * Used by `describeError` (client.ts) - so every toast, dialog and status line that prints the server's sentence is covered when
 * that sentence carries the code - and by the per-screen reason tables as their last resort instead of the raw code.
 */
import { docLang, registerCatalogue } from '../i18n/core';
import { packTable } from '../i18n/lang-packs';

type Lang = 'he' | 'en';

const he = {
  // the sentences
  ui_refused: 'WisKey דחה את הפעולה: {reason}. הפעולה לא בוצעה.',
  ui_generic: 'WisKey דחה את הפעולה מסיבה שאינה מוכרת ל־Arx. הפעולה לא בוצעה.',
  ui_unknown: 'WisKey לא אישר שהפעולה בוצעה. ייתכן שבוצעה וייתכן שלא - בדקו לפני שמנסים שוב.',
  ui_generic_reason: 'סיבה שאינה מוכרת ל־Arx',
  ui_technical: 'פרטים טכניים',
  // the reasons, by WisKey's code
  unauthorized: 'ל־Arx אין הרשאה לפעולה הזו ב־WisKey',
  forbidden: 'אין הרשאה לפעולה הזו',
  field_access_denied: 'אין הרשאה לשדה הזה',
  reauth_required: 'WisKey דורש אימות מחדש לפעולות רגישות',
  screen_locked: 'המסך של WisKey נעול',
  approval_required: 'WisKey דורש אישור כפול לפעולה הזו',
  device_busy: 'העמדה עסוקה בפקודה אחרת',
  revision_conflict: 'הנתונים השתנו מאז שנטענו - טענו מחדש ונסו שוב',
  hold_pause_before_edit: 'יש להשהות את התוכנית לפני שמשנים אותה',
  schedule_limit: 'הגעתם למספר המרבי של לוחות זמנים',
  schedule_invalid: 'לוח הזמנים אינו תקין',
  operation_unsupported: 'העמדה או הדלת אינן תומכות בפעולה הזו',
  unmanaged_lock: 'הדלת אינה מנוהלת ב־WisKey',
  lock_not_managed: 'הדלת אינה מנוהלת בעמדה הזו',
  station_retiring: 'העמדה בתהליך הוצאה משימוש',
  station_offline: 'העמדה אינה מחוברת',
  station_not_found: 'העמדה לא נמצאה',
  connection_closed: 'החיבור לעמדה נסגר',
  release_in_progress: 'פתיחה קודמת בעמדה עדיין בטיפול',
  invalid_storage: 'האחסון של WisKey אינו תקין',
  invalid_fields: 'WisKey דחה את פרטי הפקודה',
  invalid_text: 'הטקסט אינו תקין',
  invalid_timezone: 'אזור הזמן אינו תקין',
  rate_limited: 'WisKey הגביל את קצב הפקודות - נסו שוב עוד רגע',
  api_incompatible: 'גרסת WisKey אינה תואמת',
  unknown_command: 'WisKey המותקן אינו מכיר את הפקודה',
  request_too_large: 'הבקשה גדולה מדי',
  user_not_found: 'האדם לא נמצא ב־WisKey',
  audio_busy: 'השמע בעמדה עסוק',
  access_review_stale: 'הנתונים השתנו מאז שנפתחה הסקירה - טענו מחדש',
  access_review_limit: 'הגעתם למספר המרבי של סקירות',
  access_reviews_unavailable: 'שירות הסקירות אינו זמין כרגע',
  firmware_below_unified_api_threshold: 'קושחת העמדה ישנה מדי',
  unrecognized_model_or_firmware: 'דגם העמדה או הקושחה אינם מוכרים',
  authentication_or_permission_refused: 'העמדה לא אישרה את ההתחברות',
  station_identity_changed: 'זהות העמדה השתנתה',
  release_preflight_failed: 'הבדיקה שלפני הפתיחה לא הושלמה',
  akuvox_relay_level_not_commissioned: 'חיווט הממסר עדיין לא אושר',
  akuvox_write_not_authorized: 'פתיחת דלת בעמדה הזו לא הותרה',
  akuvox_legacy_profile_unsupported: 'לדגם העמדה אין הגדרה לפתיחת דלת',
  intercom_capture_station_busy: 'קורא הכרטיסים בעמדה עסוק',
  intercom_capture_limit: 'הגעתם למספר המרבי של קריאות כרטיס',
  intercom_card_conflict: 'הכרטיס כבר משויך לאדם אחר',
  intercom_employee_conflict: 'מספר העובד כבר בשימוש',
  pin_generation_failed: 'יצירת הקוד נכשלה',
  capacity_exhausted: 'העמדה מלאה',
  timeout: 'לא התקבלה תשובה בזמן',
  storage_or_internal_error: 'שגיאה פנימית ב־WisKey',
  contract_mismatch: 'התשובה לא תאמה את המוסכם',
};
type Code = keyof typeof he;
const en: Partial<Record<Code, string>> = packTable<typeof import('../i18n/lang/en/api/wiskey-refusal').en>('en', 'api/wiskey-refusal', 'en');
const TABLES: Record<Lang, Partial<Record<Code, string>>> = { he, en };
registerCatalogue('api/wiskey-refusal', { he, en });

const has = (code: string): code is Code => Object.prototype.hasOwnProperty.call(he, code) && !code.startsWith('ui_');
const word = (k: Code, l: Lang): string => TABLES[l][k] ?? he[k];

/** The refusal codes this module has words for. */
export const KNOWN_REFUSAL_CODES: readonly string[] = Object.keys(he).filter((k) => !k.startsWith('ui_'));

/** The short reason of a code ("the station is busy"); the general phrase for a code nobody has words for. Never the code. */
export function wiskeyReasonText(code: string | null | undefined, l: Lang = docLang(['en'])): string {
  if (!code) return '';
  return has(code) ? word(code, l) : word('ui_generic_reason', l);
}

/** The whole sentence of a refusal code: "WisKey refused: <reason>. Not done." - or the general sentence for an unknown code. */
export function wiskeyRefusalText(code: string, l: Lang = docLang(['en'])): string {
  return has(code) ? word('ui_refused', l).replace('{reason}', word(code, l)) : word('ui_generic', l);
}

/** The folded block's heading ("technical details"). */
export const wiskeyTechnicalLabel = (l: Lang = docLang(['en'])): string => word('ui_technical', l);

const detailsOf = (err: unknown): Record<string, unknown> => {
  const d = (err as { body?: { details?: unknown } } | null)?.body?.details;
  return d !== null && typeof d === 'object' && !Array.isArray(d) ? (d as Record<string, unknown>) : {};
};

/** The WisKey code an error answer leaked into its own sentence (`details.wiskey_code` named in `user_message`, or a sentence that is
 * only the code); null when the sentence is the server's own words - those are shown as they are. */
export function wiskeyRefusalTechnical(err: unknown): string | null {
  const code = detailsOf(err).wiskey_code;
  if (typeof code !== 'string' || !code) return null;
  const msg = (err as { body?: { user_message?: unknown } }).body?.user_message;
  return typeof msg !== 'string' || !msg || msg.includes(code) ? code : null;
}

/** The server's own sentence with WisKey's code taken out ("... ({code}). ..." -> ".... ..."); '' when nothing but the code was there. */
function withoutCode(msg: string, code: string): string {
  const rest = msg.split(`(${code})`).join('').split(code).join('').replace(/\s+([.,:;])/g, '$1').replace(/\s{2,}/g, ' ').trim();
  return /[^\s.,:;()-]/.test(rest) ? rest : '';
}

/** The sentence that replaces an error answer's own sentence when that carries a WisKey code; null when it does not.
 * RELEASE-2700-TRAIN: an unknown outcome (`details.outcome` "unknown": sent, no clear answer - it may have happened) is never "refused,
 * not done": it keeps the server's own sentence (what may have happened, what to check) without the code, or the general "not
 * confirmed" sentence when the sentence was only the code. */
export function wiskeyRefusalOf(err: unknown): string | null {
  const code = wiskeyRefusalTechnical(err);
  if (code === null) return null;
  if (detailsOf(err).outcome === 'unknown') {
    const msg = (err as { body?: { user_message?: unknown } }).body?.user_message;
    return (typeof msg === 'string' ? withoutCode(msg, code) : '') || word('ui_unknown', docLang(['en']));
  }
  return wiskeyRefusalText(code);
}

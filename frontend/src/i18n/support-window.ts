/**
 * SUPPORT-WINDOW-2670: the words of the installer's support window - the manager's card (Settings > users > Arx users), the mark in the
 * page corner while a window is open, and the installer's own page (arx/arx-support.ts). Hebrew first, English from its pack.
 */
import { docLang, fill, registerCatalogue } from './core';
import { packTable } from './lang-packs';

const he = {
  title: 'חלון תמיכה למתקין',
  sub: 'גישה זמנית למסכים הטכניים בלבד. נסגרת לבד בזמן שנקבע.',
  openBtn: 'פתיחת חלון',
  needSignIn: 'כדי לפתוח חלון תמיכה יש להפעיל קודם את משתמשי Arx.',
  needRemote: 'הגישה מרחוק כבויה במערכת הזו, ולכן אין דרך להיכנס לחלון תמיכה.',
  loadError: 'לא ניתן לטעון את חלון התמיכה.',
  retry: 'נסה שוב',
  isOpen: 'פתוח',
  name: 'שם המתקין או החברה',
  duration: 'לכמה זמן',
  d_2h: 'שעתיים',
  d_1d: 'יממה',
  d_1w: 'שבוע',
  sees: 'המתקין רואה את מצב המערכת, המקליטים והמצלמות. הוא לא רואה אנשים, הקלטות או יומן, ולא משנה הגדרות.',
  alsoLive: 'גם תמונה חיה מכל המצלמות, עם קול במצלמות ששולחות קול',
  alsoDiag: 'גם קובץ אבחון להורדה',
  diagHolds: 'בקובץ: יומן המערכת של 24 השעות האחרונות ומצב השירותים. כתובות, סיסמאות, שמות מחשבים, שמות משתמשים ושמות של אנשים שהמערכת מכירה מוסתרים; שם של אדם או של מחשב שנכתב ביומן כטקסט חופשי עלול להישאר.',
  create: 'פתיחת החלון',
  cancel: 'ביטול',
  close: 'סגירה',
  needName: 'יש לכתוב את שם המתקין או החברה.',
  left: 'נותרו {t}',
  until: 'עד {t}',
  openedBy: 'נפתח בידי {who}',
  signedIn: 'מחובר עכשיו',
  notYet: 'עוד לא נכנס',
  wasIn: 'נכנס לאחרונה {t}',
  user: 'שם המשתמש: {u}',
  live: 'תמונה חיה',
  diag: 'קובץ אבחון',
  newLink: 'קישור חדש',
  endNow: 'סיום עכשיו',
  endTitle: 'לסיים את חלון התמיכה?',
  endBody: 'הגישה של {name} תיפסק מיד, גם אם יש תמונה חיה פתוחה.',
  linkBody: 'הקישור הקודם יפסיק לפעול. אם המתקין כבר נכנס, הוא ייצא ויבחר סיסמה חדשה.',
  linkTitle: 'הקישור למתקין',
  linkOnce: 'הקישור מוצג פעם אחת, לשימוש אחד, ובתוקף עד {t}. שלחו אותו רק למתקין.',
  copy: 'העתקת הקישור',
  copied: 'הועתק',
  noUrl: 'המערכת לא יודעת את הכתובת החיצונית שלה. הוסיפו אותה לפני הקישור.',
  last: 'החלון האחרון',
  history: 'חלונות קודמים',
  r_time: 'נסגר בתום הזמן',
  r_manager: 'סיים {who}',
  r_installer: 'המתקין סיים',
  r_sign_in_off: 'נסגר כשמשתמשי Arx כובו',
  r_restored: 'נסגר בשחזור גיבוי',
  r_startup: 'נסגר בהפעלת המערכת אחרי הפסקה ארוכה',
  s_none: 'המתקין לא נכנס',
  s_signIns: '{n} כניסות',
  s_signIn1: 'כניסה אחת',
  s_checks: '{n} בדיקות',
  s_check1: 'בדיקה אחת',
  s_diag: 'הוריד קובץ אבחון',
  s_refused: '{n} ניסיונות מחוץ לתחום',
  s_refused1: 'ניסיון אחד מחוץ לתחום',
  s_cameras: 'צפה ב: {list}',
  mark: 'חלון תמיכה פתוח',
  markLong: 'חלון תמיכה פתוח: {name}, נותרו {t}',
  t_dh: '{d} ימים ו־{h} שעות',
  t_d: '{d} ימים',
  t_1dh: 'יום ו־{h} שעות',
  t_1d: 'יום',
  t_hm: '{h} שעות',
  t_m: '{m} דקות',
  t_1m: 'דקה',
  t_0: 'פחות מדקה',
  // the installer's own page
  pTitle: 'חלון תמיכה',
  langSelf: 'עברית', // this language's own name: the switch shows the other language's entry, in that language
  pSystem: 'מצב המערכת',
  pRecorders: 'מקליטים',
  pCameras: 'מצלמות',
  pCheck: 'בדיקה חוזרת',
  pChecking: 'בודק…',
  pDiag: 'הורדת קובץ אבחון',
  pFinish: 'סיימתי',
  pFinishTitle: 'לסיים את חלון התמיכה?',
  pFinishBody: 'הגישה תיסגר עכשיו. לכניסה נוספת יהיה צורך בחלון חדש.',
  pClosed: 'חלון התמיכה נסגר',
  pClosedHint: 'לגישה נוספת יש לבקש ממנהל המערכת לפתוח חלון חדש.',
  pOffline: 'אין חיבור למערכת. מנסה שוב…',
  pVersion: 'גרסה {v}',
  pCheckedAt: 'נבדק {t}',
  pAllOk: 'הכול תקין',
  pIssues: '{n} דורשים בדיקה',
  pIssue1: 'אחד דורש בדיקה',
  pChannel: 'ערוץ {n}',
  pConnected: '{a} מתוך {b} מצלמות מחוברות',
  pRecording: '{a} מתוך {b} מצלמות מקליטות',
  pDisk: '{n}% פנוי בדיסק',
  pDrift: 'סטיית שעון {n} שניות',
  pNoRecorders: 'לא הוגדרו מקליטים.',
  pNoCameras: 'אין מצלמות.',
  pWatch: 'תמונה חיה',
  pOff: 'כבויה',
  st_ok: 'תקין',
  st_warn: 'לבדיקה',
  st_error: 'תקלה',
  st_unknown: 'לא ידוע',
  st_online: 'מחוברת',
  st_offline: 'מנותקת',
  pPrev: 'הקודם',
  pNext: 'הבא',
  yourUser: 'שם המשתמש שלך: {u}',
} as const;

export type SupportKey = keyof typeof he;

const en: Partial<Record<SupportKey, string>> = packTable<typeof import('./lang/en/i18n/support-window').en>('en', 'i18n/support-window', 'en');

registerCatalogue('i18n/support-window', { he, en });

type Lang = 'he' | 'en';
const TABLES: Record<Lang, Partial<Record<SupportKey, string>>> = { he, en };

export function sup(key: SupportKey, params: Record<string, string | number> = {}, lang: Lang = docLang(['en'])): string {
  return fill(TABLES[lang][key] ?? he[key], params);
}

/** The time left in words: days and hours, then h:mm, then minutes. Never more than is left. */
export function leftText(seconds: number, lang?: Lang): string {
  const s = Math.max(0, Math.floor(seconds));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d) {
    const one = d === 1;
    return h ? sup(one ? 't_1dh' : 't_dh', { d, h }, lang) : sup(one ? 't_1d' : 't_d', { d }, lang);
  }
  if (h) return sup('t_hm', { h: `${h}:${String(m).padStart(2, '0')}` }, lang);
  if (m) return m === 1 ? sup('t_1m', {}, lang) : sup('t_m', { m }, lang);
  return sup('t_0', {}, lang);
}

/**
 * Hebrew and English copy (I18N-EN-SWITCH-2438: the document's `lang` picks the table once, when the module loads) of the
 * conflicts and fleet alerts (WISKEY-CONFLICTS-2400): the screen #/wiskey/conflicts (#/wiskey/alerts), its section on
 * the "מצב WisKey" card and the stations screen's link. One file so the components and the unit spec read the same words. Operator copy:
 * the station panel is "חלון האינטרקום" here too, and no platform name appears.
 */
import { docLang, fill as fillText, registerCatalogue } from './core';
import { packTable } from './lang-packs';

const he = {
  title: 'התנגשויות והתראות עמדות',
  subtitle: 'מה שמסומן באדום במצב המערכת: התנגשויות סנכרון של אנשים, מחיקות שממתינות לבדיקה והתראות עמדות. כל החלטה עוברת בדיקה ואישור.',
  link: 'התנגשויות והתראות',
  tabs: { conflicts: 'התנגשויות', alerts: 'התראות' },
  openFull: 'למסך המלא',
  refresh: 'רענון',
  loading: 'טוען…',
  readOnly: 'צפייה בלבד: פתרון התנגשויות וטיפול בהתראות דורשים הרשאת ניהול עמדות בכל המערכת או הרשאת מנהל מערכת.',
  conflicts: {
    heading: 'התנגשויות סנכרון',
    empty: 'אין התנגשויות. כל האנשים מסונכרנים עם העמדות.',
    count: (n: number) => (n === 1 ? 'התנגשות אחת' : `${n} התנגשויות`),
    kind: { person: 'אדם', removal: 'מחיקה ממתינה', revocation: 'ביטול הרשאה', other: 'אחר' } as Record<string, string>,
    state: { conflict: 'התנגשות', error: 'שגיאה', pending: 'ממתין', delete_pending: 'מחיקה ממתינה', other: 'אחר' } as Record<string, string>,
    person: 'אדם',
    station: 'עמדה',
    hiddenPerson: 'אדם (השם מוסתר לפי ההרשאות)',
    noReview: 'מתעדכן עם סנכרון האדם; אין לו פתרון נפרד',
    review: 'בדיקה',
    lastError: 'שגיאה אחרונה',
  },
  drawer: {
    heading: 'בדיקת התנגשות',
    reading: 'קורא את הרשומה מהעמדה…',
    intro: 'הבדיקה קוראת את הרשומה מהעמדה ומשווה אותה לרשומה המנוהלת. דבר לא משתנה עד שמאשרים.',
    reviewed: 'נבדק',
    expires: (s: number) => (s > 0 ? fillText('הבדיקה בתוקף עוד {n} דקות', { n: Math.ceil(s / 60) }) : 'הבדיקה פגה - יש לבדוק שוב'),
    managed: 'הרשומה המנוהלת',
    device: 'בעמדה',
    missing: 'לא קיים',
    differences: 'שדות שונים',
    noDifferences: 'אין הבדלים בשדות שנבדקו',
    plan: 'מה ישתנה בעמדה אם הרשומה המנוהלת תוחל',
    affected: 'עמדות שהאדם משויך אליהן',
    affectedHint: 'עדכון הרשומה לפי העמדה משנה את הרשומה שכל העמדות האלה יקבלו.',
    unverified: 'הקוד האישי לא נבדק: העמדה לא מדווחת עליו.',
    choose: 'מה לעשות',
    notAllowed: 'לא אפשרי כרגע',
    again: 'בדיקה מחדש',
    close: 'סגירה',
    field: {
      presence: 'קיום ברשומה',
      display_name: 'שם',
      user_type: 'סוג משתמש',
      validity: 'תוקף',
      door_rights: 'דלתות',
      pin: 'קוד אישי',
      schedule: 'לוח זמנים',
      privileged: 'הרשאת ניהול בעמדה',
      other_credentials: 'אמצעי זיהוי אחרים',
      cards: 'כרטיסים',
      other: 'שדה אחר',
    } as Record<string, string>,
    planPerson: { create: 'האדם ייווצר בעמדה', delete: 'האדם יוסר מהעמדה', update: 'פרטי האדם יעודכנו', none: 'פרטי האדם לא ישתנו', unknown: 'לא ידוע' } as Record<string, string>,
    planPin: { none: 'הקוד האישי לא ישתנה', remove: 'הקוד האישי יוסר', set: 'יוגדר קוד אישי', change: 'הקוד האישי יוחלף', unknown: 'לא ידוע' } as Record<string, string>,
    cards: (add: number, remove: number, update: number) => `כרטיסים: ${add} יתווספו, ${remove} יוסרו, ${update} יעודכנו`,
    side: {
      name: 'שם',
      validity: 'תוקף',
      doors: 'דלתות',
      pin: 'קוד אישי',
      cards: 'כרטיסים',
      yes: 'מוגדר',
      no: 'לא מוגדר',
      unknown: 'לא ידוע',
      always: 'ללא הגבלה',
    },
  },
  direction: {
    central: { label: 'להחיל את הרשומה המנוהלת על העמדה', hint: 'העמדה תסונכרן מחדש לפי הרשומה המנוהלת. מה שנמצא בעמדה ושונה ממנה יוחלף.' },
    device: { label: 'לעדכן את הרשומה לפי העמדה', hint: 'הרשומה המנוהלת תקבל את הפרטים שבעמדה, וכל העמדות שהאדם משויך אליהן יקבלו אותם בסנכרון הבא.' },
    delete: { label: 'להמשיך במחיקה מהעמדה', hint: 'האדם נמחק מהמערכת; העמדה הזו עוד מחזיקה אותו. האישור ממשיך את המחיקה ממנה בסנכרון הבא.' },
  } as Record<string, { label: string; hint: string }>,
  reason: {
    deletion_not_pending: 'אין מחיקה ממתינה לאדם הזה',
    ownership_missing: 'האדם לא שויך לעמדה הזו',
    user_not_found: 'האדם כבר לא קיים',
    device_user_missing: 'האדם לא נמצא בעמדה',
    unknown: 'הסיבה לא ידועה',
  } as Record<string, string>,
  confirm: {
    heading: 'אישור פתרון התנגשות',
    body: 'הפעולה תישלח פעם אחת. המערכת תבדוק שוב את הרשומה בעמדה לפני השינוי; אם משהו השתנה מאז הבדיקה - שום דבר לא ישתנה ותתבקשו לבדוק שוב.',
    ok: 'אישור ושליחה',
    cancel: 'ביטול',
  },
  status: {
    sending: 'שולח…',
    sent: 'נשלח, ממתין לתשובה',
    acknowledged: 'התקבל: הסנכרון של העמדה נכנס לתור ויתבצע בדקות הקרובות',
    completed: 'בוצע',
    failed: 'נדחה',
    not_sent: 'לא נשלח',
    unknown: 'נשלח, אך לא התקבלה תשובה ברורה - בדקו את הרשימה לפני שמנסים שוב',
    stale: 'הרשומה השתנתה מאז הבדיקה - לא שונה דבר. בדקו שוב.',
  } as Record<string, string>,
  statusShort: { sending: 'שולח', sent: 'נשלח', acknowledged: 'התקבל', completed: 'בוצע', failed: 'נדחה', not_sent: 'לא נשלח', unknown: 'לא ברור', stale: 'השתנה' } as Record<string, string>,
  alerts: {
    heading: 'התראות עמדות',
    empty: 'אין התראות פעילות.',
    showSnoozed: 'להציג גם מושתקות',
    count: (active: number, snoozed: number) => fillText('{active} פעילות · {snoozed} מושתקות', { active, snoozed }),
    kind: {
      offline: 'העמדה לא מחוברת',
      sync_stalled: 'הסנכרון תקוע',
      sync_conflict: 'התנגשות סנכרון',
      sync_error: 'שגיאת סנכרון',
      event_gap: 'פער בזרם האירועים',
      clock_drift: 'שעון העמדה סוטה',
      maintenance: 'כל ההתראות של העמדה',
      other: 'אחר',
    } as Record<string, string>,
    severity: { error: 'חמור', warning: 'אזהרה' } as Record<string, string>,
    since: 'מאז',
    snoozedUntil: 'מושתק עד',
    snooze: 'השתקה',
    restore: 'ביטול השתקה',
    stationSnooze: 'השתקת כל העמדה (תחזוקה)',
    noAck: 'התראה נסגרת מעצמה כשהמצב חוזר לתקין; אין לה אישור קבלה או סגירה ידנית.',
    durationLabel: 'משך',
    reasonLabel: 'סיבה',
    duration: { 15: '15 דקות', 60: 'שעה', 240: '4 שעות', 1440: 'יום', 10080: 'שבוע' } as Record<number, string>,
    reasons: { planned_maintenance: 'תחזוקה מתוכננת', network_work: 'עבודות רשת', investigating: 'בבדיקה' } as Record<string, string>,
    confirmSnooze: 'השתקת ההתראה',
    confirmRestore: 'ביטול ההשתקה',
    confirmBody: 'ההשתקה משנה רק את התצוגה וההתראות - לא את העמדה עצמה. היא נשלחת פעם אחת.',
  },
  notify: {
    label: 'להעביר התראות עמדות חדשות למרכז ההתראות',
    hint: 'כבוי כברירת מחדל. כשמופעל: התראה אחת לכל עמדה וסוג, נסגרת כשההתראה מסתיימת או מושתקת. מי מקבל ובאיזה ערוץ - לפי הגדרות ההתראות, כולל שעות שקט.',
    on: 'מופעל',
    off: 'כבוי',
    noEdit: 'שינוי דורש הרשאת מנהל מערכת.',
  },
  feedDown: 'אין חיבור פעיל למערכת הכניסה; הפעולות לא יישלחו עד שהחיבור יחזור.',
};

type TriageText = typeof he;

const en: TriageText = packTable<typeof import('./lang/en/i18n/wiskey-triage').en>('en', 'i18n/wiskey-triage', 'en');

/** The interface language, read once when the module loads (the page reloads when it changes). */
export const tt: TriageText = docLang(['en']) === 'en' ? en : he;

export function fill(s: string, values: Record<string, string | number>): string {
  return fillText(s, values);
}

registerCatalogue('i18n/wiskey-triage', { he, en });

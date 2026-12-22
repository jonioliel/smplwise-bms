/**
 * STATION-CAPS-2600: the strings of a door station's capabilities - why an action is not offered at a station, and the capability row
 * of the station's details. Hebrew is the product language; English is used when the document language is English (a key missing there
 * falls back to the Hebrew). UI_COPY_RULES: plain words, no internal code, no protocol name.
 */
import { docLang, registerCatalogue } from './core';
import { packTable } from './lang-packs';
const he = {
  /** Why an action is not offered (services/wiskey_station_caps.py REASONS). */
  reasons: {
    not_reported: 'מערכת האינטרקום המותקנת לא מדווחת על יכולות העמדה',
    not_read: 'יכולות העמדה עוד לא נקראו',
    station_not_reported: 'אין דיווח על יכולות העמדה הזו',
    provider_unknown: 'יצרן העמדה לא מוכר לגרסה הזו',
    schema_unknown: 'הדיווח על העמדה בפורמט חדש שהגרסה הזו לא קוראת',
    unsupported: 'העמדה לא תומכת בפעולה הזו',
    unknown: 'עוד לא אומת שהעמדה תומכת בפעולה הזו',
    relay_count_unknown: 'מספר הממסרים של העמדה לא ידוע',
    relay_missing: 'לעמדה אין ממסר כזה',
    phase_not_approved: 'העמדה מחוברת לקריאה בלבד בגרסה הזו',
    actions_not_reported: 'עוד אין דיווח אילו פעולות העמדה תומכת בהן',
  },
  /** The actions, as the "not offered" line names them. */
  actions: {
    door: 'פתיחת דלת',
    relay2: 'ממסר 2',
    talk: 'דיבור',
    video: 'וידאו חי',
    snapshot: 'תמונה מהעמדה',
    listen: 'האזנה',
    users: 'משתמשים בעמדה',
    cards: 'כרטיסים',
    pin: 'קוד PIN',
    qr: 'קוד QR',
    schedules: 'לוחות זמנים',
    events: 'אירועים',
  },
  /** WisKey offers the capabilities but they could not be read (review fixes, Fable 09.12, finding 2). */
  unread: {
    fallback: 'לא ניתן היה לקרוא את יכולות העמדה. הפעולות מוצגות כמו קודם.',
    strict: 'לא ניתן היה לקרוא את יכולות העמדה. פעולות שתלויות ביכולות לא מוצגות עד שהקריאה תצליח.',
    /** STATION-AKUVOX-NO-ACCOUNT-2780: the report came, without a word about the actions (the station's details only) */
    actions: 'עוד אין דיווח אילו פעולות העמדה תומכת בהן, ולכן הן מוצגות כמו קודם.',
  },
  /** STATION-CAPS-SETTING-2600: the system administrator's switch in Settings › תצוגת מסך התחנות. The switch is ON when the stored
   * `access.station_caps_only_when_read` is `off` (strict): "show only what was actually read". */
  setting: {
    label: 'כשאי אפשר לקרוא את יכולות העמדה, להציג רק מה שנקרא בפועל',
    text: 'כבוי (ברירת המחדל): כשהקריאה נכשלת ואין נתונים שנבדקו קודם, או כשאין דיווח על הפעולות של העמדה, כפתורי הדלת, הדיבור והווידאו נשארים כמו קודם, עם הערה. מופעל: פעולות שתלויות ביכולות לא מוצגות עד שהקריאה מצליחה. יכולות שכבר נבדקו תמיד קובעות. המתג נשמר מיד, בלי כפתור השמירה. רק מנהל מערכת משנה, וכל שינוי נרשם ביומן.',
    saved: 'נשמר',
    failed: 'השינוי לא נשמר',
  },
  /** AKUVOX-READONLY-2610: the system administrator's switch over `access.akuvox_writes_allowed` (default off = read only). */
  akuvoxWrites: {
    label: 'אפשר פקודות כתיבה לעמדות Akuvox (לבדיקות)',
    text: 'כבוי (ברירת המחדל): עמדות Akuvox לקריאה בלבד - אין פתיחת דלת, קודים, גישות או עריכת אנשים; הסרת גישה תמיד מותרת ונרשמת ביומן. מופעל: עמדות Akuvox מתנהגות כמו Hikvision.',
    warning: 'לבדיקות בלבד: פקודות שנשלחות לעמדת Akuvox עוד לא נבדקו בגרסה זו. רק מנהל מערכת משנה, וכל שינוי נרשם ביומן.',
  },
  /** "<action> לא זמין כאן: <reason>" */
  blocked: '{action} לא זמין בעמדה הזו: {reason}',
  /** The capability row of the station's details. */
  row: {
    title: 'יכולות העמדה',
    provider: 'יצרן',
    checked: 'נבדק',
    stale: 'הנתונים מהבדיקה האחרונה שהצליחה',
    notReported: 'לא מדווח',
    notRead: 'עוד לא נקרא',
    supported: 'נתמך',
    unsupported: 'לא נתמך',
    unknown: 'לא ידוע',
    providerUnknown: 'יצרן לא מוכר',
    relays: 'ממסרים',
    model: 'דגם',
    firmware: 'קושחה',
    health: 'תקינות',
    /** "<online / offline> · <source>" */
    healthFrom: '{state} · לפי {source}',
    readOnly: 'העמדה מחוברת לקריאה בלבד. פתיחת דלת, אנשים וכרטיסים, קודי QR ושיחות יתווספו בהמשך.',
    /** STATION-AKUVOX-NO-ACCOUNT-2780: a read-only station whose capabilities were not read */
    readOnlyUnread: 'העמדה מחוברת לקריאה בלבד: אפשר לראות תמונה, וידאו ואירועים. היכולות שלה עוד לא נקראו.',
  },
  providers: {
    hikvision: 'Hikvision',
    akuvox: 'Akuvox',
  },
  /** AKUVOX-READONLY-2610: where a station's health comes from (services/wiskey_station_caps.py HEALTH_SOURCES) */
  health: {
    hikvision_health_get: 'בדיקת התקינות של מערכת האינטרקום',
    akuvox_diagnostics_sensor: 'חיישן האבחון של העמדה',
  },
  /** AKUVOX-READONLY-2610: an Akuvox event in the entry log - the catalog's stage and its verification state */
  timeline: {
    stage: {
      decision: 'החלטת אימות',
      relay_report: 'דיווח ממסר',
      physical: 'מצב פיזי',
      fault: 'חריג',
      audit: 'רישום',
      call: 'שיחה',
    },
    verified: 'אימות מול העמדה: {state}',
    unknown: 'לא ידוע',
  },
};

type Widen<T> = { [K in keyof T]: T[K] extends string ? string : Widen<T[K]> };
export type StationCapsText = Widen<typeof he>;

const en: StationCapsText = packTable<typeof import('./lang/en/i18n/station-caps').en>('en', 'i18n/station-caps', 'en');

export function sct(): StationCapsText {
  return docLang(['en']) === 'en' ? en : he;
}

export const heStationCapsText: StationCapsText = he;

registerCatalogue('i18n/station-caps', { he, en });

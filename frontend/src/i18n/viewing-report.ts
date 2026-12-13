/**
 * VIEWING-REPORT-2640: the words of "דוח צפייה במצלמות" (הגדרות › יומן אודיט › דוח צפייה, `#/system/audit/viewing`): who watched which
 * camera, when, for how long, live or recorded, and what was exported. Hebrew first; the English column follows the document language
 * (a missing key falls back to the Hebrew; a unit test holds the parity). No permission name or error code on the face. `{name}`
 * placeholders are filled by `vrt(key, { name })`.
 */
import { docLang, fill, registerCatalogue } from './core';
import { packTable } from './lang-packs';

const he = {
  title: 'דוח צפייה במצלמות',
  sub: 'מי צפה באיזו מצלמה, מתי, כמה זמן, בלייב או בהקלטה, ומה יוצא',
  crumbs: 'הגדרות|יומן אודיט',
  demo: 'נתוני הדגמה',
  loading: 'קורא את רשומות הצפייה…',
  errorTitle: 'הדוח לא נטען',
  errorHint: 'המערכת עצמה עובדת. רק הדוח לא נטען. אפשר לנסות שוב בעוד רגע.',
  retry: 'נסו שוב',
  forbiddenTitle: 'אין הרשאה לדוח הזה',
  forbiddenHint: 'הדוח פתוח למנהלי מערכת שקוראים את יומן האודיט.',
  emptyTitle: 'אין צפיות בתקופה הזו',
  emptyHint: 'אפשר לבחור תקופה ארוכה יותר או לנקות את הסינון.',
  clearFilters: 'ניקוי סינון',
  openReport: 'דוח צפייה',

  // the filters
  period: 'תקופה',
  pToday: 'היום',
  p7: '7 ימים',
  p30: '30 ימים',
  pCustom: 'טווח',
  fromDay: 'מתאריך',
  toDay: 'עד תאריך',
  person: 'אדם',
  allPeople: 'כל האנשים',
  camera: 'מצלמה',
  allCameras: 'כל המצלמות',
  place: 'מקום',
  allPlaces: 'כל המקומות',
  kinds: 'סוגים',
  fLive: 'לייב',
  fPlayback: 'הקלטות',
  fExport: 'ייצוא',
  fRefused: 'נחסם',
  inactive: '(לא פעיל)',
  errOrder: 'תאריך ההתחלה מאוחר מתאריך הסיום.',
  errFuture: 'תאריך הסיום עוד לא הגיע.',
  errLong: 'אפשר להציג עד {days} ימים בדוח אחד.',
  errDate: 'צריך לבחור את שני התאריכים.',

  // the figures
  kViews: 'צפיות',
  kWatch: 'זמן צפייה',
  kPeople: 'אנשים',
  kCameras: 'מצלמות',
  kExports: 'ייצואים',
  kRefused: 'נחסמו',
  dLiveRec: 'לייב {live} · הקלטות {rec}',
  dNow: '{n} בצפייה עכשיו',
  dUnclosed: '{n} ללא רישום סיום',
  dDownloads: '{n} הורדות',
  dDeleted: '{n} נמחקו',

  // the tabs and the tables
  tPeople: 'לפי אדם',
  tCameras: 'לפי מצלמה',
  tLines: 'כל הצפיות',
  cPerson: 'אדם',
  cCamera: 'מצלמה',
  cViews: 'צפיות',
  cLive: 'לייב',
  cPlayback: 'הקלטות',
  cTotal: 'סה"כ זמן',
  cCameras: 'מצלמות',
  cPeople: 'אנשים',
  cExports: 'ייצואים',
  cRefused: 'נחסמו',
  cLast: 'אחרונה',
  cPlace: 'מקום',
  cWhen: 'מתי',
  cWho: 'מי · מצלמה',
  cKind: 'סוג',
  cLength: 'משך',
  cDetail: 'פרטים',
  showLines: 'הצגת הצפיות של {name}',

  // a line
  live: 'לייב',
  playback: 'הקלטה',
  export: 'ייצוא',
  refused: 'נחסם',
  open: 'בצפייה עכשיו',
  unclosed: 'ללא רישום סיום',
  estimated: 'סיום משוער',
  remote: 'מרחוק',
  group: 'ניגון מסונכרן',
  startUnknown: 'התחלה לא ידועה',
  recordingAt: 'הקלטה מ־{at}',
  create: 'יצירת קובץ',
  download: 'הורדת קובץ',
  delete: 'מחיקת קובץ',
  cancel: 'ביטול ייצוא',
  range: '{from} עד {to}',
  refusedLive: 'צפייה בלייב',
  refusedPlayback: 'צפייה בהקלטה',
  refusedExport: 'ייצוא',
  accessLost: 'נקטע: ההרשאה הוסרה',
  upstreamFailure: 'נקטע: תקלת וידאו',
  removedCamera: 'מצלמה שהוסרה',
  unknownPerson: 'משתמש לא מוכר',
  system: 'המערכת',
  removedPerson: '(הוסר)',

  // the documents
  csv: 'CSV',
  csvTitle: 'ייצוא הטבלה הזו לקובץ CSV',
  pdf: 'PDF להדפסה',
  preparing: 'מכין…',
  fileFailed: 'הקובץ לא הופק. {error}',

  // the foot line
  footZone: 'זמנים לפי {zone}',
  footKept: 'נשמר {days} ימים',
  footLogged: 'הצפייה בדוח נרשמת ביומן',
  clamped: 'הרשומות נשמרות {days} ימים: הדוח מתחיל ב־{day}',
  truncated: 'מוצגות {shown} האחרונות מתוך {total} · כולן בקובץ CSV',
};

type Key = keyof typeof he;

const en: Record<Key, string> = packTable<typeof import('./lang/en/i18n/viewing-report').en>('en', 'i18n/viewing-report', 'en');

export type ViewingKey = Key;
type VrLang = 'he' | 'en';

function vrLang(): VrLang {
  return docLang(['en']);
}

const TABLES: Record<VrLang, Record<Key, string>> = { he, en };

export function vrt(key: Key, vars?: Record<string, string | number>, lang: VrLang = vrLang()): string {
  const raw = TABLES[lang][key] ?? he[key] ?? key;
  return fill(raw, vars);
}

export const VR_KEYS = Object.keys(he) as Key[];
export const VR_TABLES = TABLES;

registerCatalogue('i18n/viewing-report', { he, en });

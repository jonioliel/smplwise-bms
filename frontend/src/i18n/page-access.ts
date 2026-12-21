/**
 * PAGE-ACCESS-2770 (MOCKUP): the words of the page access screen (`#/mockup/page-access`), its sample people and recorders included.
 * Hebrew first; the English column follows the document language (a missing key falls back to the Hebrew). Terms: docs/i18n/GLOSSARY_EN.md.
 */
import { docLang, fill, registerCatalogue, type Vars } from './core';
import { packTable } from './lang-packs';

const he = {
  title: 'גישה לדפים',
  demo: 'הדמיה בלבד, הנתונים בדויים',
  who: 'משתמש או תפקיד',
  users: 'משתמשים',
  roles: 'תפקידים',
  tabPages: 'דפים',
  tabRecorders: 'מקליטים',
  tabPreview: 'הצג כמו המשתמש',
  save: 'שמירה',
  cancel: 'ביטול',
  saved: 'נשמר בהדמיה בלבד',
  // the three modes
  mode: 'מה פתוח',
  m_perm: 'כל הדפים לפי ההרשאות',
  m_only: 'רק הדפים שנבחרו',
  m_except: 'הכול חוץ מהדפים שנבחרו',
  m_perm_s: 'לפי ההרשאות',
  m_only_s: 'רק שנבחרו',
  m_except_s: 'הכול חוץ מ…',
  // the ready templates
  templates: 'תבניות',
  t_none: 'בחירה אישית',
  t_live: 'מצלמות חי בלבד',
  t_view: 'תצוגה שמורה בלבד',
  t_norec: 'הכול חוץ מהקלטות',
  // the tree
  search: 'חיפוש דף',
  noHit: 'אין דף בשם הזה',
  areas: 'אזורים',
  back: 'לכל האזורים',
  allOf: 'כל הדפים באזור',
  ticked: 'מסומן = פתוח',
  count: '{n} פתוחים מתוך {m}',
  tagNeed: 'חסרה הרשאה',
  tagNew: 'חדש',
  tagOff: 'מודול כבוי',
  tagShut: 'חסום',
  home: 'דף הבית',
  homeAuto: 'הדף הפתוח הראשון',
  homeNone: 'אין דף פתוח',
  onePage: 'דף אחד פתוח, ולכן אין תפריט',
  // the notices
  needOne: 'הדף "{name}" נבחר, אבל חסרה לו הרשאה.',
  needMany: '{n} דפים נבחרו, אבל חסרה להם הרשאה.',
  needAdd: 'הוספת הרשאה',
  needAsk: 'להוסיף הרשאה ל{name}?',
  needAskText: 'הדפים האלה ייפתחו, ורק הם:',
  add: 'הוספה',
  newPage: 'דף חדש, עוד לא נקבע: {name}. חסום עד שתחליטו.',
  newOpen: 'לפתוח',
  newShut: 'להשאיר חסום',
  admin: 'מנהל מערכת רואה את כל הדפים והמקליטים, ואי אפשר לחסום אותו.',
  overRole: 'התפקיד {role} קובע אחרת. מה שנקבע כאן גובר.',
  // saved views
  viewsTitle: 'אילו תצוגות שמורות?',
  viewsText: '{name} רואה רק את המצלמות שבתצוגות שנבחרו.',
  viewsPick: 'בחירת תצוגות',
  viewsAll: 'כל התצוגות',
  viewCams: '{n} מצלמות',
  apply: 'החלה',
  // recorders
  recMode: 'אילו מקליטים',
  recAll: 'כל המקליטים',
  recList: 'רק מקליטים שנבחרו',
  recAllRow: 'כל המקורות, גם חדשים',
  recAnd: 'מצלמה נראית רק אם גם המקליט וגם המיקום מתירים.',
  recPlace: 'המיקום: {place}',
  live: 'חי',
  rec: 'הקלטות',
  exp: 'ייצוא',
  source: 'מקור',
  sees: 'נראות',
  seesOf: '{n} מתוך {m}',
  recShut: 'דפי ההקלטות חסומים, ולכן אין הקלטות באף מקליט.',
  rec_main: 'מקליט ראשי',
  rec_main_s: 'לובי וקומות',
  rec_parking: 'מקליט חניון',
  rec_parking_s: 'שלושה מפלסים',
  rec_shops: 'מקליט מסחר',
  rec_shops_s: 'קומת החנויות',
  rec_perimeter: 'מקליט היקפי',
  rec_perimeter_s: 'גדר וגג',
  rec_other: 'מצלמות שאינן ממקליט',
  rec_other_s: 'עמדות כניסה ומצלמות עצמאיות',
  // the preview
  pvOf: 'כך רואה {name}',
  pvShut: 'מה רואים בדף חסום',
  pvNone: 'אין דף פתוח',
  pvNoneHint: 'בחרו לפחות דף אחד.',
  pvCams: '{n} מצלמות',
  pvMenu: 'התפריט של המשתמש',
  me: 'המשתמש',
  // the closed page
  shutPage: 'דף בלי גישה',
  shutTitle: 'הדף הזה לא פתוח לך',
  shutHint: 'צריכים אותו? פנו למנהל המערכת.',
  shutHome: 'לדף הבית שלי',
  // pages the menu does not name
  p_home: 'ממשק ביתי',
  p_schedules: 'קברניט: תזמונים',
  p_automations: 'קברניט: אוטומציות',
  p_cast: 'המסכים שלי לשידור',
  p_calendars: 'יומנים',
  p_viewing: 'דוח צפיות',
  p_onboarding: 'צעדים ראשונים',
  a_system: 'הגדרות',
  g_security: 'אבטחה',
  g_more: 'עוד',
  // sample people and places
  u_dana: 'דנה לוי',
  u_yossi: 'יוסי כהן',
  u_michal: 'מיכל אברהם',
  u_uri: 'אורי ברק',
  r_viewer: 'צופה',
  r_operator: 'מפעיל',
  r_admin: 'מנהל מערכת',
  r_night: 'שומר לילה',
  r_role: 'תפקיד',
  pl_a: 'בניין א',
  pl_all: 'כל ההתקנה',
  v_lobby: 'כניסות ולובי',
  v_parking: 'חניון',
  v_night: 'היקף לילה',
  v_stock: 'מחסנים',
} as const;

export type PageAccessKey = keyof typeof he;

const en: Record<PageAccessKey, string> = packTable<typeof import('./lang/en/i18n/page-access').en>('en', 'i18n/page-access', 'en');

registerCatalogue('i18n/page-access', { he, en });

/** The screen's text in the document language (a missing English falls back to the Hebrew), `{vars}` filled. */
export const pt = (key: PageAccessKey, vars?: Vars | null): string => fill((docLang(['en']) === 'en' ? en[key] : undefined) ?? he[key], vars);

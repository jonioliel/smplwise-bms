/**
 * TENANTS-INBOX-2690: the words of the inquiries tab of Tenant Relations (the inbox, the conversation, the answer box, canned replies,
 * "open a service ticket"). Hebrew first; English follows the document language (a missing key falls back to the Hebrew). `{committee}`
 * and `{unit}` are filled by the screen with the site kind's word (i18n/tenants.ts tenantsWord).
 */
import { docLang, fill, registerCatalogue } from './core';
import { packTable } from './lang-packs';

const he = {
  loadError: 'לא ניתן לטעון את הפניות',
  retry: 'נסה שוב',
  empty: 'אין פניות להצגה',
  emptyHint: 'פניות שדיירים שולחים מהאפליקציה יופיעו כאן',
  forbidden: 'אין לך הרשאה לפניות הדיירים',
  pick: 'בחירה בפנייה מהרשימה מציגה את השיחה',
  back: 'חזרה לרשימה',
  // filters
  'f.active': 'פתוחות',
  'f.new': 'חדשות',
  'f.closed': 'סגורות',
  filter: 'סינון',
  // states (never told by colour alone)
  'st.new': 'חדשה',
  'st.open': 'נפתחה',
  'st.answered': 'נענתה',
  'st.closed': 'סגורה',
  'st.ticket': 'בטיפול · קריאה {n}',
  'st.ticketClosed': 'קריאה {n} נסגרה',
  // addressees
  'to.committee': 'ל{committee}',
  'to.management': 'לניהול',
  // a row
  row: '{building} · {unit} {label}',
  formerResident: 'דייר לשעבר',
  photo: 'תמונה',
  // the conversation
  earlier: 'הודעות קודמות',
  later: 'הודעות אחרונות',
  'by.resident': 'הדייר',
  'by.user': '{name}',
  canned: 'תשובה מוכנה',
  photoAlt: 'התמונה שהדייר צירף',
  photoError: 'לא ניתן להציג את התמונה',
  // the answer box
  answer: 'תשובה לדייר',
  answerHint: 'התשובה מופיעה באפליקציה של הדייר',
  send: 'שליחה',
  sending: 'שולח…',
  cannedPick: 'תשובה מוכנה',
  cannedNone: 'בלי תשובה מוכנה',
  closeAction: 'סגירת הפנייה',
  closeConfirm: 'לחיצה נוספת סוגרת',
  closedNote: 'הפנייה סגורה. הדייר יכול לפתוח פנייה חדשה',
  moved: 'הפנייה השתנתה בינתיים. הנתונים רועננו',
  // "open a service ticket"
  ticketAction: 'פתיחת קריאת שירות',
  ticketTitle: 'פתיחת קריאת שירות מהפנייה',
  ticketHint: 'הקריאה נפתחת במחלקה שבוחרים, עם הכותרת והתיאור שכאן. הדייר יראה "בטיפול" ואת מספר הקריאה',
  department: 'מחלקה',
  category: 'קטגוריה',
  categoryNone: 'בלי קטגוריה',
  title: 'כותרת',
  description: 'תיאור',
  place: 'מקום',
  create: 'פתיחת הקריאה',
  cancel: 'ביטול',
  noDepartments: 'אין מחלקה שבה מותר לך לפתוח קריאה',
  ticketOpened: 'נפתחה קריאה {n}',
  // canned replies (management)
  cannedManage: 'תשובות מוכנות',
  cannedTitle: 'שם התשובה',
  cannedBody: 'נוסח התשובה',
  cannedAdd: 'הוספה',
  cannedDelete: 'מחיקה',
  // TENANTS-ANSWERS-B-2690 Q45: editing a canned reply
  cannedEdit: 'עריכה',
  cannedSave: 'שמירת השינוי',
  cannedEditCancel: 'ביטול העריכה',
  cannedEmpty: 'אין עדיין תשובות מוכנות',
  close: 'סגירה',
  page: 'עמוד {page} מתוך {pages}',
  // photo storage (a warning line; the management frees space)
  storageOk: 'אחסון התמונות של הפניות: {used} מתוך {cap}',
  storageNear: 'אחסון התמונות של הפניות כמעט מלא: {used} מתוך {cap}',
  storageFull: 'אחסון התמונות של הפניות מלא: {used} מתוך {cap}. דיירים לא יכולים לצרף תמונות',
  storageRefused: 'השבוע נדחו {n} תמונות',
  purgeAction: 'פינוי מקום',
  purgeAsk: 'הניהול יכול לפנות מקום',
  purgeTitle: 'פינוי מקום בתמונות הפניות',
  purgeHint: 'נמחקות רק התמונות של פניות שנסגרו לפני הזמן שבוחרים. השיחות עצמן נשארות',
  purgeClosed: 'פניות שנסגרו לפני יותר מ־',
  purgeDays: '{n} יום',
  purgeWill: 'יימחקו {n} תמונות ({size})',
  purgeNone: 'אין תמונות של פניות שנסגרו לפני זמן רב כל כך',
  purgeConfirm: 'מחיקת התמונות',
  purged: 'נמחקו {n} תמונות ({size})',
  purgedSome: 'נמחקו {n} תמונות. {failed} תמונות לא נמחקו, אפשר לנסות שוב',
} as const;
type Key = keyof typeof he;

const en: Partial<Record<Key, string>> = packTable<typeof import('./lang/en/i18n/tenants-inbox').en>('en', 'i18n/tenants-inbox', 'en');

type TiLang = 'he' | 'en';
const TABLES: Record<TiLang, Partial<Record<Key, string>>> = { he, en };

/** A word of the inquiries tab. */
export function ti(key: Key, vars?: Record<string, string | number>, lang: TiLang = docLang(['en'])): string {
  return fill(TABLES[lang][key] ?? he[key] ?? key, vars);
}
registerCatalogue('i18n/tenants-inbox', { he, en });

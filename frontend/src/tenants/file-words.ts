/**
 * TENANTS-FILE-2690: the words of the resident file for the values the server sends (the parts, the activity log's actions, the states,
 * the fields of a change). Functions, so a table is read in the document's language at the time it is drawn (i18n/msg.ts). The export
 * writes the same words on the server (services/tenants/file.py ACTION_WORDS / STATE_WORDS / FIELD_WORDS), so the file says what the
 * screen says.
 */
import { tr } from '../i18n/msg/tenants-file';
import type { PartId, Who } from './file-logic';

export const PART_TEXT = (): Record<PartId, string> => ({
  details: tr('פרטים'), inquiries: tr('פניות וקריאות'), access: tr('גישה ודלתות'), payments: tr('תשלומים'), messages: tr('הודעות'),
  activity: tr('יומן פעילות'),
});

export const WHO_TEXT = (): Record<Who, string> => ({ all: tr('הכול'), resident: tr('הדייר'), management: tr('הנהלה'), system: tr('המערכת') });

export const ACTION_TEXT = (): Record<string, string> => ({
  'card.created': tr('כרטיס הדייר נפתח'), 'card.updated': tr('עדכון פרטים'), 'card.moved': tr('העברה ליחידה אחרת'), 'card.removed': tr('הכרטיס הוסר'),
  'card.purged': tr('הפרטים נמחקו'), 'unit.created': tr('היחידה נוצרה'), 'unit.updated': tr('עדכון היחידה'), 'unit.removed': tr('היחידה הוסרה'),
  'unit.merged': tr('היחידה מוזגה'), 'pair.started': tr('בקשת קוד התחברות'), 'pair.completed': tr('טלפון צומד'), 'pair.failed': tr('ניסיון צימוד נכשל'),
  'pair.resumed': tr('הצימוד שוחרר'), 'device.revoked': tr('צימוד הסתיים'), 'device.signed_out': tr('יציאה מהאפליקציה'), 'device.approved': tr('טלפון אושר'),
  'consent.changed': tr('שינוי הסכמה לוואטסאפ'), 'message.delivered': tr('הודעה התקבלה'), 'message.read': tr('הודעה נקראה'),
  'message.whatsapp': tr('הודעת וואטסאפ'), 'inquiry.opened': tr('פנייה חדשה'), 'inquiry.replied': tr('תשובה בפנייה'), 'inquiry.closed': tr('פנייה נסגרה'),
  'inquiry.to_ticket': tr('נפתחה קריאת שירות'), 'payment.reported': tr('דיווח תשלום'), 'payment.approved': tr('תשלום אושר'),
  'bill.opened': tr('חשבון נפתח'), 'bill.file': tr('קובץ חשבון נפתח'), 'bill.reported': tr('דיווח על תשלום חשבון'), 'bill.report_declined': tr('דיווח תשלום נדחה'),
  'payment.exempt': tr('פטור מתשלום'), 'payment.reset': tr('תשלום הוחזר ללא שולם'), 'charge.created': tr('דרישת תשלום נפתחה'),
  'charge.closed': tr('דרישת תשלום נסגרה'), 'charge.deleted': tr('דרישת תשלום נמחקה'), 'link.sent': tr('קישור לאפליקציה נשלח'),
  'link.replaced': tr('קישור הבניין הוחלף'), 'reveal.phone': tr('הצגת מספר הטלפון'), 'reveal.code': tr('הצגת הקוד'), 'file.exported': tr('ייצוא התיק'),
  'privacy.requested': tr('בקשת פרטיות'), 'privacy.export': tr('ייצוא המידע של הדייר'), 'privacy.erase': tr('מחיקת המידע של הדייר'),
  'privacy.ready': tr('עותק המידע מוכן'), 'privacy.declined': tr('בקשת פרטיות נדחתה'), 'search.phone': tr('חיפוש לפי מספר טלפון'),
  'privacy.withdrawn': tr('בקשה בוטלה'), // RELEASE-2690-TRAIN (FILE merge note M2): the action exists with row PRIVACY
  'pair.held': tr('הצימוד הושהה'), // TENANTS-GATE-PAIR-HOLD-ALERT-2750: the number's new pairings entered the hold
  'privacy.same_person': tr('אושר שהמספר החדש של אותו דייר'), 'privacy.same_person_undone': tr('בוטל האישור למספר החדש'),
});

export const STATE_TEXT = (): Record<string, string> => ({
  new: tr('חדשה'), open: tr('פתוחה'), answered: tr('נענתה'), closed: tr('סגורה'), sent: tr('נשלחה'), withdrawn: tr('בוטלה'), read: tr('נקראה'),
  delivered: tr('התקבלה'), unpaid: tr('לא שולם'), late: tr('באיחור'), reported: tr('דווח'), paid: tr('שולם'), exempt: tr('פטור'),
});

const FIELD_TEXT = (): Record<string, string> => ({
  name: tr('שם'), role: tr('תפקיד'), phone: tr('טלפון'), lang: tr('שפה'), lives_from: tr('מגורים מ־'), lives_until: tr('מגורים עד'), note: tr('הערה'),
  marketing_consent: tr('הסכמה לפרסום'), wa_consent: tr('הסכמה לוואטסאפ'), from_unit: tr('מיחידה'), to_unit: tr('ליחידה'),
  type: tr('סוג'), kind: tr('סוג'), label: tr('מספר או שם'), entrance: tr('כניסה'), // UNIT-TYPES-2780: what a unit's row says changed
});

export const MEANS_TEXT = (): Record<string, string> => ({
  cash: tr('מזומן'), cheque: tr("צ'ק"), transfer: tr('העברה בנקאית'), app: tr('אפליקציית תשלום'), other: tr('אחר'),
});

export const ADDRESSED_TEXT = (): Record<string, string> => ({ committee: tr('לוועד'), management: tr('להנהלה') });

/** The tag colour of a state (the shared `.tag` look of the tenants screens). */
export function stateTag(state: string | null | undefined): string {
  switch (state) {
    case 'paid': case 'answered': case 'read': return 'ok';
    case 'reported': case 'open': case 'new': case 'delivered': return 'acc';
    case 'late': case 'withdrawn': return 'bad';
    default: return '';
  }
}

export const actionText = (action: string | null | undefined): string => (action ? ACTION_TEXT()[action] ?? action : '');
export const stateText = (state: string | null | undefined): string => (state ? STATE_TEXT()[state] ?? state : '');
export const fieldText = (field: string): string => FIELD_TEXT()[field] ?? field;

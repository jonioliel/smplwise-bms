/**
 * TENANTS-COMMITTEE-SCREEN-2740: the words of the "committee and permissions" tab - capacities, states, the rows of "what the committee
 * may do", who may change a locked row, and the lines of "recently done". Hebrew first, through `tr()` (i18n/msg/tenants-committee.ts);
 * the site kind's word for the committee (ועד הבית / נציגות) is filled in by the caller. A choice's label is the settings screen's own
 * (i18n/tenants-screens.ts `c.<key>.<choice>`), so both screens say the same.
 */
import { tr as trBase } from '../i18n/msg/tenants-committee';
import { tsAny } from '../i18n/tenants-screens';
import type { TenantsKind } from '../i18n/tenants';
import type { Capacity } from './committee-api';
import type { PhoneState, PowerGroup, PowerRow } from './committee-logic';

let KIND: TenantsKind = 'residential';
/** The shown building's site kind (the screen sets it before it draws): a commercial site says נציגות where the texts say ועד. */
export function wordsKind(kind: TenantsKind): void {
  KIND = kind;
}
/** A commercial site's word for each form of ועד. RELEASE-2740-TRAIN: read through the tab's catalogue (`trBase`, each word with its English
 * in i18n/lang/en/i18n/msg/tenants-committee.ts) when a text is swapped, not kept as Hebrew outside it (the English ratchet). A Hebrew page
 * gets the same Hebrew words as before; an English page's texts are English (each has its English), so it has no Hebrew word to swap. */
const SWAP: Readonly<Record<string, () => string>> = {
  ועד: () => trBase('נציגות'), הוועד: () => trBase('הנציגות'), בוועד: () => trBase('בנציגות'), לוועד: () => trBase('לנציגות'),
  מהוועד: () => trBase('מהנציגות'), שהוועד: () => trBase('שהנציגות'),
};
const COMMITTEE_WORD = /(^|[^\u0590-\u05FF])(ועד|הוועד|בוועד|לוועד|מהוועד|שהוועד)(?=$|[^\u0590-\u05FF])/g;
/** The Hebrew text in the site kind's words (whole words only: מועד stays מועד). English and residential texts pass unchanged. */
export function kindWords(text: string): string {
  return KIND === 'commercial' ? text.replace(COMMITTEE_WORD, (_m, pre: string, w: string) => pre + (SWAP[w]?.() ?? w)) : text;
}
/** `tr()` of the tab's catalogue in the shown building's words. */
export const tr = (he: string, vars?: Parameters<typeof trBase>[1]): string => kindWords(trBase(he, vars));

export const capacityText = (c: Capacity): string => c === 'chair' ? tr('יו״ר') : c === 'treasurer' ? tr('גזבר') : tr('חבר');

export const phoneText = (s: PhoneState): string => s === 'approved' ? tr('טלפון מאושר') : s === 'pending' ? tr('טלפון ממתין לאישור')
  : s === 'unapproved' ? tr('טלפון לא אושר') : tr('אין טלפון מחובר');

export const groupText = (g: PowerGroup): string => g === 'app' ? tr('בטלפון') : g === 'residents' ? tr('דיירים') : g === 'schedules' ? tr('תזמונים') : tr('גישה');

export const headingText = (h: string): string => ({
  mode: tr('מצב ועד'), messages: tr('הודעות'), residents: tr('דיירים'), payments: tr('תשלומים'), schedules: tr('תזמונים'), access: tr('גישה'),
} as Record<string, string>)[h] ?? h;

/** The row's title and its one-line explanation. */
export function rowText(row: PowerRow, unit: string): { title: string; sub: string } {
  if (row.kind === 'role') {
    return row.id === 'cards' ? { title: tr('הוספה ועדכון של דיירים'), sub: tr('לפי תפקיד, לא הגדרה של הבניין') }
      : { title: tr('פתיחת דרישות תשלום'), sub: tr('לפי תפקיד, לא הגדרה של הבניין') };
  }
  if (row.kind === 'door') {
    return row.id === 'door_app' ? { title: tr('בקשת גישה לדלת עבור דייר'), sub: tr('נעול: גישה לדלתות אינה בסמכות הוועד') }
      : { title: tr('פתיחת דלת מרחוק'), sub: tr('נעול: אין פתיחת דלת ממצב ועד') };
  }
  const t: Record<string, { title: string; sub: string }> = {
    'committee.app': { title: tr('מצב ועד באפליקציה'), sub: tr('כיבוי עוצר מיד את מצב הוועד בבניין. החברות נשמרת') },
    'committee.app_devices': { title: tr('טלפונים במצב ועד'), sub: tr('לכל הבניינים') },
    'committee.messages': { title: tr('שליחת הודעות לדיירי הבניין'), sub: tr('גם מהמחשב, למי שמחזיק את ההרשאה') },
    'committee.app_messages_per_day': { title: tr('הודעות מהטלפון ביום'), sub: tr('לבניין, מכל חברי הוועד יחד') },
    'committee.app_links': { title: tr('קישורים בהודעה מהטלפון'), sub: tr('כבוי: הודעה עם כתובת אינטרנט מזוהה לא נשלחת') },
    'committee.phones': { title: tr('מספרי הטלפון של הדיירים'), sub: tr('כבוי: שם ו{unit} בלבד', { unit }) },
    'committee.file': { title: tr('תיק הדייר'), sub: tr('כמה מהתיק הוועד רואה') },
    'committee.payments': { title: tr('אישור "שילמתי"'), sub: tr('מי בוועד מסמן תשלום כשולם') },
    'committee.schedules': { title: tr('שינוי תזמונים בידי הוועד'), sub: tr('רק פריטים שמנהל המערכת חשף') },
    'committee.schedules_by': { title: tr('מי בוועד משנה'), sub: tr('כשהשינוי מותר') },
    'committee.schedules_devices': { title: tr('מאילו טלפונים'), sub: tr('לכל הבניינים') },
    'committee.schedules_per_day': { title: tr('שינויים לפריט ביום'), sub: tr('לכל הבניינים') },
    'committee.undo_hours': { title: tr('חלון הביטול'), sub: tr('שעות, לכל הבניינים') },
  };
  return t[row.key] ?? { title: tsAny(`k.${row.key}`), sub: '' };
}

/** A choice's label: the settings screen's word for it. */
export const choiceText = (key: string, choice: string): string => tsAny(`c.${key}.${choice}`);

/** Who may change a locked row. */
export const lockText = (lock: 'door' | 'sys' | 'mgmt'): string => lock === 'door' ? tr('נעול')
  : lock === 'sys' ? tr('רק מנהל המערכת משנה') : tr('רק חברת הניהול משנה');

const ACTIONS: Record<string, () => string> = {
  'committee.member_added': () => tr('חברות חדשה'),
  'committee.member_changed': () => tr('שינוי בחברות'),
  'committee.member_ended': () => tr('החברות הסתיימה'),
  'committee.device_asked': () => tr('טלפון ביקש מצב ועד'),
  'committee.device_approved': () => tr('טלפון אושר'),
  'committee.device_revoked': () => tr('אישור טלפון בוטל'),
  'committee.message_sent': () => tr('הודעה מהטלפון'),
  'committee.item_exposed': () => tr('פריט נחשף'),
  'committee.item_changed': () => tr('גבולות פריט שונו'),
  'committee.item_withdrawn': () => tr('פריט הוסר'),
  'committee.item_broken': () => tr('פריט השתנה במקום אחר'),
  'committee.change_requested': () => tr('בקשת שינוי'),
  'committee.change_applied': () => tr('שינוי בוצע'),
  'committee.change_declined': () => tr('שינוי נדחה'),
  'committee.change_failed': () => tr('שינוי נכשל'),
  'committee.change_undone': () => tr('שינוי בוטל'),
  'committee.change_expired': () => tr('בקשת שינוי פגה'),
  'committee.limited': () => tr('ניסיונות מעבר למגבלה'),
};

export const actionText = (action: string): string => (ACTIONS[action] ?? (() => tr('פעולה')))();

const REASONS: Record<string, (unit: string) => string> = {
  moved: (unit) => tr('עבר {unit}', { unit }),
  card_removed: () => tr('הכרטיס הוסר'),
  number_changed: () => tr('המספר השתנה'),
  member_ended: () => tr('החברות הסתיימה'),
  device_ended: () => tr('הטלפון נותק'),
};

/** The detail words of a "recently done" row (closed words only: a capacity, a state change, a reason). */
export function detailText(detail: Record<string, unknown>, unit: string): string {
  const out: string[] = [];
  const cap = detail.capacity;
  if (typeof cap === 'string') out.push(capacityText(cap as Capacity));
  else if (cap && typeof cap === 'object' && 'to' in cap) out.push(capacityText((cap as { to: Capacity }).to));
  const st = detail.state;
  if (st && typeof st === 'object' && 'to' in st) out.push((st as { to: string }).to === 'suspended' ? tr('הושהתה') : tr('חודשה'));
  const reason = detail.reason;
  if (typeof reason === 'string' && reason in REASONS) out.push(REASONS[reason](unit));
  return out.join(' · ');
}

export const actorText = (a: { kind: string; name: string }): string => a.name || (a.kind === 'system' ? tr('המערכת') : a.kind === 'resident' ? tr('מהטלפון') : tr('משתמש שהוסר'));

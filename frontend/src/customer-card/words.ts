/** CUSTOMER-CARD-2780: the shared words and figures of the customer card's screens. */
import { fmtDate, f2 } from '../electricity/elec-format';
import { tr } from '../i18n/msg/customer-card';
import { unitName, type UnitWords } from '../i18n/unit-name';
import { ROLE_TEXT } from '../tenants/residents-words';
import type { IconName } from '../components/sw-icon';
import type { Bill, BillState, Contact, ContactRole, Customer, Holding, Inquiry, Period, Reason, Sides, Utility } from './model';

export const money = (x: number | string): string => `${f2(x)}\u00a0₪`;
/** SMALL-FINDINGS-2810: a figure of so many digits at most. A small amount is never shown as zero: when these digits would say 0 it is said by its
 * first digit ("0.004"). Less than half a thousandth is zero (no meter counts it). */
export function figureOf(x: number | string, digits: number): string {
  const n = Number(x);
  if (Math.abs(n) < 0.0005) return '0';
  const said = new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(n);
  return Number(said) === 0 ? new Intl.NumberFormat('en-US', { maximumSignificantDigits: 1 }).format(n) : said;
}
export const whole = (x: number | string): string => figureOf(x, 0);
/** A name inside a sentence keeps its own direction: a Hebrew name in an English line never swaps places with the date beside it. */
export const own = (name: string): string => `\u2068${name}\u2069`;
export const day = (iso: string): string => fmtDate(iso);

const at = (iso: string, time?: string): string => (time ? tr('{date} בשעה {time}', { date: day(iso), time }) : day(iso));
export function spanText(p: Period & Pick<Partial<Holding>, 'fromTime' | 'untilTime'>): string {
  const [from, to] = [at(p.from, p.fromTime), p.until ? at(p.until, p.untilTime) : ''];
  return !p.from ? (to ? tr('עד {to}', { to }) : tr('יום הכניסה לא נרשם')) : to ? tr('{from} עד {to}', { from, to }) : tr('מ־{from}', { from });
}
export const kindText = (c: Pick<Customer, 'kind'>): string => (c.kind === 'company' ? tr('עסק') : tr('אדם פרטי'));
export const numberText = (c: Pick<Customer, 'number'>): string => (c.number ? tr('לקוח {n}', { n: c.number }) : tr('עוד בלי מספר לקוח'));
/** The name of a place on the server's answer: the unit as it is called everywhere (i18n/unit-name.ts), or the whole floor. The one place that says it. */
export function placeText(h: { unit_id: string | null; unit_name: UnitWords | null; label: string | null; floor_name: string | null }): string {
  return h.unit_id ? unitName({ unit_name: h.unit_name, unit_label: h.label }) || tr('יחידה') : (h.floor_name ?? tr('קומה'));
}
/** The icon of a place by its kind; a whole floor has its own. */
const PLACE_ICONS: Record<string, IconName> = { apartment: 'home', shop: 'shop', room: 'bed', office: 'building', storage: 'box', parking: 'car', floor: 'floor' };
export const placeKindIcon = (kind: string): IconName => PLACE_ICONS[kind] ?? 'door';
/** The role on a resident card, as the residents' screen says it. */
export const cardRoleText = (role: string): string => (ROLE_TEXT() as Record<string, string>)[role] ?? '';

/** Where a customer is, in one line: every place by its own type and number, the fourth and on as a count. */
export function whereText(list: readonly Holding[]): string {
  if (!list.length) return tr('לא משויך ליחידה');
  const names = list.slice(0, 3).map((h) => h.what).join(', ');
  return list.length > 3 ? tr('{a} ועוד {n}', { a: names, n: list.length - 3 }) : names;
}
export const roleText = (r: ContactRole): string => (r === 'main' ? tr('איש קשר ראשי') : r === 'owner' ? tr('בעלים') : r === 'renter' ? tr('שוכר') : r === 'accounts' ? tr('הנהלת חשבונות') : tr('עובד'));
const utilityText = (u: Utility): string => (u === 'power' ? tr('חשמל') : u === 'water' ? tr('מים') : tr('ועד הבית'));
export const utilityIcon = (u: Utility): IconName => (u === 'power' ? 'bolt' : u === 'water' ? 'drop' : 'building');
/** The number of a business is on its bills; a private person's identity number is only in the form of whoever may edit him. */
export const taxText = (c: Pick<Customer, 'kind' | 'taxId'>): string => (c.kind === 'company' && c.taxId ? tr('מספר עוסק {n}', { n: c.taxId }) : '');
/** How one person is reached, in the words of the building picture. */
export const reachText = (p: Pick<Contact, 'app' | 'phone' | 'channel'>): string => (p.app ? tr('באפליקציה') : p.phone || p.channel === 'wa' ? tr('וואטסאפ בלבד') : tr('ללא ערוץ קשר'));
/** Beside what is to pay: how much of it is the rest of a bill that was corrected after it was paid, right after the sum it is a part of; then what is to refund (BILL-CORRECTED-LIST-2820). */
export const sidesText = (s: Sides): string[] => [...(s.add ? [tr('מתוכם להשלמה {sum}', { sum: money(s.add) })] : []), ...(s.refund ? [tr('להחזר {sum}', { sum: money(s.refund) })] : []),
  ...(s.marked ? [tr('סומן כשולם עם {sum} להחזר', { sum: money(s.marked) })] : []), ...(s.voided ? [tr('סומן כשולם ובוטל {sum}', { sum: money(s.voided) })] : [])];
export const stateText = (s: BillState): string => (s === 'open' ? tr('לתשלום') : s === 'late' ? tr('באיחור') : s === 'corrected' ? tr('תוקן אחרי תשלום') : tr('שולם'));
export const stateTone = (s: BillState): string => (s === 'open' ? 'warn' : s === 'late' ? 'bad' : s === 'corrected' ? '' : 'ok');
export const billTitle = (b: Bill): string => b.title || `${utilityText(b.utility)} · ${monthText(b.to)}`;
/** Under the title of a bill: until when it is to pay, the difference to the paid bill it corrects and the refund that was marked, each by itself; else its number. */
export function billNote(b: Bill): string {
  const said = [...(b.state !== 'paid' && b.due ? [tr('לתשלום עד {date}', { date: day(b.due) })] : []), ...((b.state === 'open' || b.state === 'late') && b.left !== undefined ? [tr('נשאר {sum}', { sum: money(b.left) })] : []), ...(b.difference ? [b.difference < 0 ? tr('להחזר {sum}', { sum: money(-b.difference) }) : tr('להשלמה {sum}', { sum: money(b.difference) })] : []),
    ...(b.refundMarked ? [tr('סומן כשולם עם {sum} להחזר', { sum: money(b.refundMarked) })] : [])];
  return said.join(' · ') || (b.number ? tr('חשבון {n}', { n: b.number }) : b.utility === 'house' ? tr('ועד הבית') : monthText(b.to));
}
export const inquiryIcon = (i: Inquiry): IconName => (i.kind === 'ticket' ? 'ticket' : 'mail');
export const reasonText = (r: Reason): string => (r === 'phone' ? tr('אותו טלפון') : r === 'tax' ? tr('אותו מספר עוסק') : r === 'name' ? tr('אותו שם') : tr('אותה יחידה'));

const NAMES = [tr('ינואר'), tr('פברואר'), tr('מרץ'), tr('אפריל'), tr('מאי'), tr('יוני'), tr('יולי'), tr('אוגוסט'), tr('ספטמבר'), tr('אוקטובר'), tr('נובמבר'), tr('דצמבר')];
/** `2026-11-30` or `2026-11` -> "נובמבר 2026". */
export const monthText = (iso: string): string => `${NAMES[Number(iso.slice(5, 7)) - 1] ?? ''} ${iso.slice(0, 4)}`;
/** The month alone while it is of this year: for a narrow label. */
export const monthBrief = (iso: string): string => (iso.slice(0, 4) === String(new Date().getFullYear()) ? (NAMES[Number(iso.slice(5, 7)) - 1] ?? '') : monthText(iso));
export const monthLetter = (iso: string): string => String(Number(iso.slice(5, 7)));

/** Whoever receives the bills, and up to which day when a turnover set one. */
export const billsText = (until?: string | null): string => (until ? tr('מקבל חשבונות עד {date}', { date: fmtDate(until) }) : tr('מקבל חשבונות'));

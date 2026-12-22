/** CUSTOMER-CARD-2780: the shared words and figures of the customer card's screens. */
import { fmtDate, f2 } from '../electricity/elec-format';
import { tr } from '../i18n/msg/customer-card';
import type { IconName } from '../components/sw-icon';
import type { Bill, BillState, ContactRole, Customer, Holding, Inquiry, Period, Reason, Utility } from './model';

export const money = (x: number): string => `${f2(x)} ₪`;
export const whole = (x: number): string => new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(x);
export const day = (iso: string): string => fmtDate(iso);

export const spanText = (p: Period): string => (p.until ? tr('{from} עד {to}', { from: day(p.from), to: day(p.until) }) : tr('מ־{from}', { from: day(p.from) }));
export const kindText = (c: Pick<Customer, 'kind'>): string => (c.kind === 'company' ? tr('עסק') : tr('אדם פרטי'));
export const numberText = (c: Pick<Customer, 'number'>): string => (c.number ? tr('לקוח {n}', { n: c.number }) : tr('עוד בלי מספר לקוח'));
/** Where a customer is, in one line: every place by its own type and number, the fourth and on as a count. */
export function whereText(list: readonly Holding[]): string {
  if (!list.length) return tr('לא משויך ליחידה');
  const names = list.slice(0, 3).map((h) => h.what).join(', ');
  return list.length > 3 ? tr('{a} ועוד {n}', { a: names, n: list.length - 3 }) : names;
}
export const roleText = (r: ContactRole): string => (r === 'main' ? tr('איש קשר ראשי') : r === 'owner' ? tr('בעלים') : r === 'renter' ? tr('שוכר') : r === 'accounts' ? tr('הנהלת חשבונות') : tr('עובד'));
export const utilityText = (u: Utility): string => (u === 'power' ? tr('חשמל') : u === 'water' ? tr('מים') : tr('ועד הבית'));
export const utilityIcon = (u: Utility): IconName => (u === 'power' ? 'bolt' : u === 'water' ? 'drop' : 'building');
export const stateText = (s: BillState): string => (s === 'open' ? tr('לתשלום') : s === 'late' ? tr('באיחור') : tr('שולם'));
export const stateTone = (s: BillState): string => (s === 'open' ? 'warn' : s === 'late' ? 'bad' : 'ok');
export const billTitle = (b: Bill): string => `${utilityText(b.utility)} · ${monthText(b.to)}`;
export const inquiryIcon = (i: Inquiry): IconName => (i.kind === 'ticket' ? 'ticket' : 'mail');
export const reasonText = (r: Reason): string => (r === 'phone' ? tr('אותו טלפון') : r === 'tax' ? tr('אותו מספר עוסק') : r === 'name' ? tr('אותו שם') : tr('אותה יחידה'));

const NAMES = [tr('ינואר'), tr('פברואר'), tr('מרץ'), tr('אפריל'), tr('מאי'), tr('יוני'), tr('יולי'), tr('אוגוסט'), tr('ספטמבר'), tr('אוקטובר'), tr('נובמבר'), tr('דצמבר')];
/** `2026-11-30` or `2026-11` -> "נובמבר 2026". */
export const monthText = (iso: string): string => `${NAMES[Number(iso.slice(5, 7)) - 1] ?? ''} ${iso.slice(0, 4)}`;
export const monthLetter = (iso: string): string => String(Number(iso.slice(5, 7)));

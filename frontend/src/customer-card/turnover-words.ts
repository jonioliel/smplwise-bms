/** CUSTOMER-TURNOVER-UI-2780: the words and figures of the turnover screen. A sentence of the server is shown as it came; what is written here
 * names no gender: the name of a unit's type is free, and a customer may be a person or a business. */
import { fmtDate, f2 } from '../electricity/elec-format';
import { tr } from '../i18n/msg/customer-turnover';
import type { IconName } from '../components/sw-icon';
import type { TurnoverAccount, TurnoverBill, TurnoverDays, TurnoverOpens, TurnoverPerson, TurnoverPlace, TurnoverReading } from '../api/generated/wire-customer-turnover';
import type { Fix } from './turnover-logic';

type Medium = TurnoverAccount['medium'];
export const day = (iso: string): string => fmtDate(iso);
export const span = (d: Pick<TurnoverDays, 'from' | 'to'>): string => (d.from === d.to ? day(d.from) : tr('{from} עד {to}', { from: day(d.from), to: day(d.to) }));
export const daysText = (n: number): string => (n === 1 ? tr('יום אחד') : tr('{n} ימים', { n }));
export const emptyText = (n: number): string => (n === 1 ? tr('יום ריק אחד') : tr('{n} ימים ריקים', { n }));
export const money = (x: string | number): string => `${f2(x)} ₪`;
const figure = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
export const amount = (x: string | number, unit: 'kWh' | 'm3'): string => (unit === 'kWh' ? tr('{n} קוט״ש', { n: figure.format(Number(x)) }) : tr('{n} מ״ק', { n: figure.format(Number(x)) }));
export const mediumIcon = (m: Medium): IconName => (m === 'water' ? 'drop' : 'bolt');
export const mediumText = (m: Medium): string => (m === 'water' ? tr('מים') : tr('חשמל'));

const KIND: Readonly<Record<string, () => string>> = { apartment: () => tr('דירה'), shop: () => tr('חנות'), office: () => tr('משרד'), storage: () => tr('מחסן'), parking: () => tr('חניה') };
/** The place by its own type and number, or the whole floor. */
export function placeText(p: Pick<TurnoverPlace, 'unit_id' | 'label' | 'kind' | 'floor_name'>): string {
  if (!p.unit_id) return p.floor_name ?? '';
  return tr('{kind} {label}', { kind: (KIND[p.kind ?? ''] ?? (() => tr('יחידה')))(), label: p.label ?? '' });
}
export const placeLine = (p: Pick<TurnoverPlace, 'unit_id' | 'label' | 'kind' | 'floor_name' | 'building_name'>): string =>
  [placeText(p), p.unit_id ? p.floor_name : '', p.building_name].filter(Boolean).join(' · ');

/** A meter at the midnight of a day. */
export function readingText(r: TurnoverReading | null, unit: 'kWh' | 'm3'): string {
  if (!r || r.value === null) return tr('אין קריאה');
  const value = amount(r.value, unit);
  if (r.kind === 'interpolated') return tr('{value}, לפי חישוב בין שתי קריאות', { value });
  return r.kind === 'last_report' && r.at ? tr('{value}, הדיווח האחרון', { value }) : value;
}
export const autoText = (m: TurnoverOpens['auto_mode']): string => (m === 'issue' ? tr('הפקה אוטומטית') : m === 'draft' ? tr('טיוטות אוטומטיות') : tr('הפקה ידנית'));
export const billState = (s: TurnoverBill['state']): string =>
  s === 'draft' ? tr('טיוטה') : s === 'issued' ? tr('הופק') : s === 'sent' ? tr('נשלח') : s === 'paid' ? tr('שולם') : s === 'void' ? tr('בוטל') : tr('נמחקה');

/** What happens to one person in the residents' app. */
export function personText(p: Pick<TurnoverPerson, 'action'>, startsOn: string | null): string {
  switch (p.action) {
    case 'disconnect': return tr('ניתוק מהאפליקציה');
    case 'leave_unit': return tr('ניתוק מהיחידה הזו בלבד');
    case 'start': return startsOn ? tr('כניסה ב־{date}', { date: day(startsOn) }) : tr('כניסה');
    default: return tr('בלי שינוי');
  }
}

/** What can be done about a blocker, beside the server's own sentence. */
export function adviceText(fix: Fix): string {
  switch (fix) {
    case 'dates': return tr('בחרו תאריכים אחרים.');
    case 'bill': return tr('תקנו או בטלו את החשבון, או בחרו יום אחר.');
    case 'same': return tr('בדקו אם זה אותו לקוח.');
    case 'accounts': return tr('סמנו למטה אילו חשבונות עוברים.');
    case 'account': return tr('תקנו את החשבון, ואז חזרו לכאן.');
    case 'next': return tr('בחרו לקוח אחר, או פתחו מחדש את כרטיס החשבונות.');
    case 'enter': return tr('טענו מחדש כדי לראות את המצב עכשיו.');
    default: return tr('שנו את הבחירה ונסו שוב.');
  }
}
/** The draft of a bill, on the bills screen it belongs to. */
export const billHref = (m: Medium, id: string): string => `#/infra/${m === 'water' ? 'water' : 'electricity'}/bills/${id}`;
export const accountHref = (m: Medium, id: string): string => `#/infra/${m === 'water' ? 'water' : 'electricity'}/accounts/${id}`;

// RESIDENT-BILLS-UI-2800: invented answers of the residents' gate about bills (server: docs/changes/RESIDENT-BILLS-2790.md), shared by the node
// specs and the picture spec. The day of the story is 11 January 2027. Nothing here is of a real building or a real person.
import type { Bill, BillRow, Bills, BillPlace, HowToPay, Usage, UsageKind } from '../../src/resident/api';

export const TODAY = '2027-01-11';
type Kind = BillRow['kind'];

/** One unit as the gate names it: its full name in the page's languages (a language nobody translated holds the Hebrew), and its kind. */
export const placeOf = (id: string, he: string, en = he, kind: BillPlace['kind'] = 'apartment'): BillPlace => ({ id, name: { he, en, ar: he, ru: he }, kind });

const end = (month: string): string => {
  const [y, m] = month.split('-').map(Number);
  return `${month}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')}`;
};
/** What a management may write about paying: an invented bank account and an invented site. */
export const HOW: HowToPay = {
  text: 'אפשר גם בצ׳ק בתיבת ההנהלה בלובי.\nבכל תשלום לכתוב את מספר החשבון.', payee: 'נכסי הדוגמה בע״מ', bank: 'בנק הדוגמה', branch: '000', account: '12-0000000', link: 'https://pay.example.org/ela?building=7', phone: '03-0000000',
};
/** the unit of the story's resident */
export const HOME: BillPlace = { ...placeOf('u23', 'דירה 23'), name: { he: 'דירה 23', en: 'Apartment 23', ar: 'شقة 23', ru: 'Квартира 23' } };
export const wholeMonth = (month: string) => ({ start: `${month}-01`, end: end(month) });

/** Every number of the story adds up: what a quantity costs, line by line, and the readings that follow each other month by month. */
const PRICES = { electricity: [['energy', 0.6]], water: [['water', 7.86], ['sewage', 2.9384]] } as const;
const cents = (n: number) => Math.round(n * 100 + 1e-6) / 100;
function cost(kind: Kind, quantity: string) {
  const lines = PRICES[kind].map(([what, price]) => {
    const amount = cents(Number(quantity) * price);
    const vat = cents(amount * 0.18);
    return { what, label: null, quantity, unit_price: price.toFixed(4), amount: amount.toFixed(2), vat: vat.toFixed(2), total: (amount + vat).toFixed(2) };
  });
  const sum = (k: 'amount' | 'vat' | 'total') => lines.reduce((n, l) => n + Number(l[k]), 0).toFixed(2);
  return { lines, amount: sum('amount'), vat: sum('vat'), total: sum('total') };
}
const USED: Record<string, [string, string]> = { // month: electricity, water
  '2026-07': ['510.45', '12.450'], '2026-08': ['550.45', '12.650'], '2026-09': ['462.01', '11.950'], '2026-10': ['350.80', '10.750'], '2026-11': ['302.40', '10.350'], '2026-12': ['312.40', '11.250'],
};
const usedIn = (kind: Kind, month: string) => (USED[month] ?? ['312.40', '11.250'])[kind === 'water' ? 1 : 0];
/** what the meter showed when the month began */
const readAt = (kind: Kind, month: string) => Object.keys(USED).filter((m) => m >= month && m < '2026-12').reduce((n, m) => n - Number(usedIn(kind, m)), kind === 'water' ? 486.11 : 12480.62);
/** a day of the month after */
const after = (month: string, day: string) => `${new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 15)).toISOString().slice(0, 7)}-${day}`;

export function row(kind: Kind, month: string, over: Partial<BillRow> = {}): BillRow {
  const quantity = usedIn(kind, month);
  const { total } = cost(kind, quantity);
  return {
    kind, id: `${kind[0]}${month.replace('-', '')}`, number: `${month}-1007${kind === 'water' ? '/2' : ''}`, period: wholeMonth(month),
    issued_on: after(month, '04'), due_on: null, quantity, unit: kind === 'water' ? 'm3' : 'kwh',
    total, state: 'paid', corrected: null, receipt: { paid_on: after(month, '08'), total, name: 'דנה לוי', means: 'transfer' },
    received: null, received_on: null, credit: null, left: null, payment_cancelled: false, report: null, can_report: false, file: true, places: [HOME], ...over,
  };
}
export const toPay = (kind: Kind, month: string, due: string | null, over: Partial<BillRow> = {}): BillRow =>
  row(kind, month, { state: 'to_pay', receipt: null, due_on: due, can_report: true, ...over });
export const corrected = (kind: Kind, month: string, over: Partial<BillRow> = {}): BillRow =>
  withGap(row(kind, month, { state: 'corrected_after_payment', receipt: null, corrected: { number: `${month}-1007`, paid_total: '231.02', paid_on: '2026-12-14', difference: '', settles: null }, ...over }));
/** By the setting of the office: the same bill as one to pay, with the server's sentence about the difference. */
export const correctedToPay = (kind: Kind, month: string, over: Partial<BillRow> = {}): BillRow => {
  const b = corrected(kind, month, { due_on: '2027-01-20', can_report: true, ...over, state: 'to_pay' });
  const gap = Number(b.corrected!.difference), sum = Math.abs(gap).toFixed(2), back = gap < 0;
  return { ...b, corrected: { ...b.corrected!, settles: {
    he: `החשבון הקודם כבר שולם, ולכן מסדירים רק את ההפרש: ${back ? 'להחזר' : 'להשלמה'} ${sum} ש״ח.`,
    en: `The previous bill was already paid, so only the difference is settled: ${back ? 'refund' : 'to add'} ₪${sum}.`,
    ar: `الفاتورة السابقة مدفوعة، لذلك يُسوّى الفرق فقط: ${back ? 'للإرجاع' : 'لاستكمال الدفع'} ${sum} ₪.`,
    ru: `Предыдущий счёт уже оплачен, поэтому остаётся только разница: ${back ? 'к возврату' : 'к доплате'} ${sum} ₪.`,
  } } };
};
/** The difference as the gate works it out: this bill less the one that was marked as paid. */
const withGap = (b: BillRow): BillRow => ({ ...b, corrected: b.corrected && { ...b.corrected, difference: (Number(b.total) - Number(b.corrected.paid_total)).toFixed(2) } });

export function bills(items: BillRow[], over: Partial<Bills> = {}): Bills {
  const newest = (k: Kind) => items.find((b) => b.kind === k)?.id ?? null;
  return { since: '2026-06-12', until: null, items, latest: { electricity: newest('electricity'), water: newest('water') }, more: false, unbilled: [], ...over };
}

/** The resident of the story: two bills to pay, one corrected after it was paid, and the paid ones since the summer. */
export const STORY: Bills = bills([
  toPay('electricity', '2026-12', '2027-01-20'),
  toPay('water', '2026-12', '2027-01-20'),
  corrected('electricity', '2026-11'),
  row('water', '2026-11'),
  ...['2026-10', '2026-09', '2026-08', '2026-07'].flatMap((m) => [row('electricity', m), row('water', m)]),
], { unbilled: [{ kind: 'electricity', places: [HOME], period: { start: '2026-06-12', end: '2026-06-30' } }] });

export function billOf(b: BillRow, over: Partial<Bill> = {}): Bill {
  const { lines, amount, vat } = cost(b.kind, b.quantity);
  const start = readAt(b.kind, b.period.start.slice(0, 7));
  return { bill: b, lines: lines.map((l) => ({ ...l, period: b.period })), readings: [{ start: start.toFixed(3), end: (start + Number(b.quantity)).toFixed(3) }], amount, vat, how_to_pay: null, ...over };
}

const months = (values: (string | null)[]): UsageKind['months'] => ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12', '2027-01'].map((month, i) => ({
  month, quantity: values[i], complete: values[i] !== null,
  period: { start: month === '2026-06' ? '2026-06-12' : `${month}-01`, end: month === '2027-01' ? '2027-01-10' : end(month) },
}));
export const USAGE: Usage = { items: [
  { kind: 'electricity', places: [HOME], unit: 'kwh', months: months(['268.10', '510.45', '550.45', '462.01', '350.80', '302.40', '312.40', '118.60']) },
  { kind: 'water', places: [HOME], unit: 'm3', months: months(['7.300', '12.450', '12.650', '11.950', '10.750', '10.350', '11.250', '3.480']) },
] };

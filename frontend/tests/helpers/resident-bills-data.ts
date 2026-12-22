// RESIDENT-BILLS-UI-2800: invented answers of the residents' gate about bills (server: docs/changes/RESIDENT-BILLS-2790.md), shared by the node
// specs and the picture spec. The day of the story is 11 January 2027. Nothing here is of a real building or a real person.
import type { Bill, BillRow, Bills, Usage, UsageKind } from '../../src/resident/api';

export const TODAY = '2027-01-11';
type Kind = BillRow['kind'];

const end = (month: string): string => {
  const [y, m] = month.split('-').map(Number);
  return `${month}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')}`;
};
export const wholeMonth = (month: string) => ({ start: `${month}-01`, end: end(month) });

export function row(kind: Kind, month: string, over: Partial<BillRow> = {}): BillRow {
  return {
    kind, id: `${kind[0]}${month.replace('-', '')}`, number: `${month}-1007${kind === 'water' ? '/2' : ''}`, period: wholeMonth(month),
    issued_on: `${month === '2026-12' ? '2027-01' : month}-04`, due_on: null, quantity: kind === 'water' ? '11.250' : '312.40', unit: kind === 'water' ? 'm3' : 'kwh',
    total: kind === 'water' ? '143.36' : '221.18', state: 'paid', corrected: null, receipt: { paid_on: '2026-12-15', total: kind === 'water' ? '143.36' : '221.18', name: 'דנה לוי', means: 'transfer' },
    report: null, can_report: false, file: true, ...over,
  };
}
export const toPay = (kind: Kind, month: string, due: string | null, over: Partial<BillRow> = {}): BillRow =>
  row(kind, month, { state: 'to_pay', receipt: null, due_on: due, can_report: true, ...over });
export const corrected = (kind: Kind, month: string, over: Partial<BillRow> = {}): BillRow =>
  row(kind, month, { state: 'corrected_after_payment', receipt: null, corrected: { paid_total: '231.02', paid_on: '2026-12-14' }, ...over });

export function bills(items: BillRow[], over: Partial<Bills> = {}): Bills {
  const newest = (k: Kind) => items.find((b) => b.kind === k)?.id ?? null;
  return { since: '2026-06-12', until: null, items, latest: { electricity: newest('electricity'), water: newest('water') }, more: false, unbilled: [], ...over };
}

/** The resident of the story: two bills to pay, one corrected after it was paid, and the paid ones since the summer. */
export const STORY: Bills = bills([
  toPay('electricity', '2026-12', '2027-01-20'),
  toPay('water', '2026-12', '2027-01-20'),
  corrected('electricity', '2026-11', { total: '214.10', quantity: '302.40' }),
  row('water', '2026-11', { total: '131.90', quantity: '10.350' }),
  ...['2026-10', '2026-09', '2026-08', '2026-07'].flatMap((m, i) => [
    row('electricity', m, { total: ['248.36', '327.10', '389.72', '361.40'][i], quantity: ['350.80', '462.01', '550.45', '510.45'][i], receipt: { paid_on: `2026-${String(11 - i).padStart(2, '0')}-14`, total: '1.00', name: null, means: null } as BillRow['receipt'] }),
    row('water', m, { total: ['136.98', '152.30', '161.22', '158.67'][i], quantity: ['10.750', '11.950', '12.650', '12.450'][i], receipt: { paid_on: `2026-${String(11 - i).padStart(2, '0')}-14`, total: '1.00', name: null, means: null } as BillRow['receipt'] }),
  ]),
], { unbilled: [{ kind: 'electricity', period: { start: '2026-06-12', end: '2026-06-30' } }] });

export function billOf(b: BillRow, over: Partial<Bill> = {}): Bill {
  const water = b.kind === 'water';
  return {
    bill: b,
    lines: water
      ? [{ what: 'water', label: null, period: b.period, quantity: b.quantity, unit_price: '7.8600', amount: '88.43', vat: '15.92', total: '104.35' },
        { what: 'sewage', label: null, period: b.period, quantity: b.quantity, unit_price: '2.9384', amount: '33.06', vat: '5.95', total: '39.01' }]
      : [{ what: 'energy', label: null, period: b.period, quantity: b.quantity, unit_price: '0.6000', amount: '187.44', vat: '33.74', total: b.total }],
    readings: [water ? { start: '486.110', end: '497.360' } : { start: '12480.620', end: '12793.020' }],
    amount: water ? '121.49' : '187.44', vat: water ? '21.87' : '33.74', ...over,
  };
}

const months = (values: (string | null)[]): UsageKind['months'] => ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12', '2027-01'].map((month, i) => ({
  month, quantity: values[i], complete: values[i] !== null,
  period: { start: month === '2026-06' ? '2026-06-12' : `${month}-01`, end: month === '2027-01' ? '2027-01-10' : end(month) },
}));
export const USAGE: Usage = { items: [
  { kind: 'electricity', unit: 'kwh', months: months(['268.10', '510.45', '550.45', '462.01', '350.80', '302.40', '312.40', '118.60']) },
  { kind: 'water', unit: 'm3', months: months(['7.300', '12.450', '12.650', '11.950', '10.750', '10.350', '11.250', '3.480']) },
] };

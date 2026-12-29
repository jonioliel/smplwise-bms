import { waterForms, type Answer, type Sent } from './form-page';

// Shared by unit-form-error-seen-2820.spec.ts and unit-issue-reason-2850.spec.ts: a draft whose issue dialog is at its longest.

const PERIOD = { from: '2026-10-01', to: '2026-10-31' };
const WHO = { id: 'c1', customer_number: '1', name: 'לקוח' };
const ref = (id: string) => ({ id, name: `מונה ${id}` });
/** What is said before the bill is issued, at its longest: days that were billed already, readings to look at, hours on no bill, a reason to write. */
export const TOLD = {
  billed: ['a', 'b', 'c'].map((id) => ({ bill_id: id, account_id: id, account_name: `קבוצה ${id}`, customer: { ...WHO, name: `לקוח ${id}` }, number: `2026-00${id}`, meters: [ref('1')], from: '2026-10-05', to: '2026-10-20', multiplied: false })),
  readings: ['1', '2'].map((id) => ({ meter: ref(id), kind: 'jump', at: '2026-10-09T10:00:00Z', day: '2026-10-09', last_day: '2026-10-09', amount: '4210.00', count: 1, pace: 40, take_off: null, partly: false, subtracted: false })),
  small: [], removed: [], unbilled_hours: [{ meter: ref('1'), from: '2026-10-01T00:00:00Z', to: '2026-10-01T09:00:00Z', amount: '12.50', bill: null }], unchecked_until: null, revision: 'r1', reason_required: true, also: [],
};
const LINE = { from: PERIOD.from, to: PERIOD.to, price_entered: '9.4200', price_mode: 'ex_vat', unit_price_ex_vat: '9.4200', amount_ex_vat: '942.00', vat_rate_percent: '18', vat_amount: '169.56', total: '1111.56' };
const bill = (unit: 'kwh' | 'm3') => ({
  id: 'b1', account_id: 'B', account_name: 'חשבון בית', customer: WHO, number: null, revision: 1, state: 'draft', origin: 'manual', period: PERIOD, issue_date: null, due_date: null, [unit]: '100.00', total: '1111.56',
  replaces_bill_id: null, replaced_by_bill_id: null, row_version: 1, created_at: '2026-11-01T00:00:00Z', updated_at: '2026-11-01T00:00:00Z', waits_for: null, snapshot_sha256: null, sent: null, paid: null, void: null,
  actions: ['recalculate', 'issue', 'delete'], pdf: { state: 'ready', error_code: null, failed_at: null, engine: null },
  snapshot: {
    schema: unit === 'm3' ? 'water-bill/1' : 'electricity-bill/1', doc: { title_he: 'חשבון', subtitle_he: 'אינו חשבונית מס', is_tax_invoice: false },
    bill: { id: 'b1', number: null, revision: 1, replaces: null, state: 'draft', issue_date: null, due_date: null, expected_due_date: '2026-11-15', payment_terms: { mode: 'days', days: 15, day_of_month: null } },
    period: { ...PERIOD, days: 31, timezone: 'Asia/Jerusalem' }, business: { name: 'ניהול הבניין', registration_no: '1', address: '', phone: '', email: '', accent_color: '#1d4ed8', footer_note: '', logo: null },
    customer: { ...WHO, address: '', phone: '', email: '', tax_id: '' }, account: { id: 'B', name: 'חשבון בית', tariff: { id: 't1', name: 'תעריף', kind: 'fixed' }, formula: { text: '', sentence_he: '' } },
    meters: [], lines: [unit === 'm3' ? { ...LINE, component: 'water', label_he: 'מים', m3: '100.00' } : { ...LINE, kwh: '100.00' }],
    totals: { currency: 'ILS', [unit]: '100.00', amount_ex_vat: '942.00', vat_amount: '169.56', total: '1111.56', vat_breakdown: [], by_component_ex_vat: { water: '942.00', sewage: '0.00' } },
    notes: [], history: { current: null, previous: [], same_period_last_year: null }, meta: { software_version: '', computed_at: '2026-11-01T00:00:00Z' },
  },
});
/** The bill, what is said before it is issued, and `no`: what the server answers to whatever is saved. */
export const bills = (at: string, unit: 'kwh' | 'm3', no: Answer) => (s: Sent): Answer | undefined => {
  if (s.path === `${at}/bills/b1/issue`) return no;
  if (s.path === `${at}/bills/b1/before-issue`) return { body: TOLD };
  if (s.path === `${at}/bills/b1/events`) return { body: { items: [] } };
  if (s.path === `${at}/bills/b1`) return { body: bill(unit) };
  return waterForms(no)(s);
};

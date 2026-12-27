import { test, expect } from '@playwright/test';
import { SharedEdit } from '../src/components/shared-edit';
import { BUSINESS_FIELDS, businessBody, businessForm, businessLabel, businessValue, type BusinessField } from '../src/electricity/business-form';
import { CONTACT_FIELDS, contactBody, contactLabel, contactValue, draftOf, type ContactField } from '../src/tickets/contact-form';
import type { BillingSettings } from '../src/api/electricity-billing';
import type { Contact } from '../src/api/tickets-s4';

// LOST-EDITS-2820: what the form of the business and the form of a contact send, when somebody else saved meanwhile.
const SAVED = {
  revision: 3, business: { name: 'נכסים', registration_no: '', address: '', phone: '03-1', email: '', accent_color: '#2767ed', footer_note: '' },
  payment_terms: { mode: 'net_days', days: 14, day_of_month: 15 }, auto: { delay_hours: 6 }, pay_confirm: 'ask', pay_on_paper: true, paid_correction_to_pay: false,
  how_to_pay: { text: '', payee: '', bank: 'א', branch: '', account: '1', link: '', phone: '03-9', updated_at: null, updated_by: null },
} as unknown as BillingSettings;
const edit = (s = SAVED) => new SharedEdit(BUSINESS_FIELDS, businessForm(s));

test('the business: only what changed goes out, and nothing when nothing did', () => {
  const e = edit();
  expect(businessBody(e, SAVED)).toEqual({});
  e.set({ address: 'רחוב 1', delay: '8' });
  expect(businessBody(e, SAVED)).toEqual({ business: { address: 'רחוב 1' }, auto: { delay_hours: 8 } });
});

test('the business: the phone of the business and the phone of how to pay are two fields', () => {
  const e = edit();
  e.set({ 'how:phone': '03-5' });
  const now = { ...SAVED, revision: 4, business: { ...SAVED.business, phone: '03-2' } } as BillingSettings;
  e.moved(businessForm(now));
  expect([e.theirs, e.both]).toEqual([['phone'], []]);
  expect(businessBody(e, now)).toEqual({ how_to_pay: { text: '', payee: '', bank: 'א', branch: '', account: '1', link: '', phone: '03-5' } });
});

test('the business: one changed the bank and another the account number, and the two are never joined into an account that is nobody\'s', () => {
  const e = edit();
  e.set({ 'how:account': '777' });
  const now = { ...SAVED, revision: 4, how_to_pay: { ...SAVED.how_to_pay!, bank: 'ב', branch: '20', account: '1' } } as BillingSettings;
  e.moved(businessForm(now));
  expect([e.theirs, e.both, businessBody(e, now)]).toEqual([[], ['bank'], {}]);
  expect(businessValue('bank', e.base)).toMatch(/ב, .*20, .*1$/);
  expect(businessValue('bank', e.mine)).toMatch(/א, .*777$/);
  e.choose('bank', 'mine');
  expect(businessBody(e, now).how_to_pay).toEqual({ text: '', payee: '', bank: 'א', branch: '', account: '777', link: '', phone: '03-9' });
});

test('the business: an older server without how to pay, print and correction', () => {
  const { how_to_pay: _h, pay_confirm: _c, pay_on_paper: _p, paid_correction_to_pay: _d, ...old } = SAVED as unknown as Record<string, unknown>;
  const s = old as unknown as BillingSettings;
  const e = edit(s);
  e.moved(businessForm(s));
  e.set({ name: 'חדש' });
  expect([e.theirs, e.both, businessBody(e, s)]).toEqual([[], [], { business: { name: 'חדש' } }]);
});

test('every field has a name and a value in words', () => {
  const d = businessForm(SAVED);
  for (const f of Object.keys(BUSINESS_FIELDS) as BusinessField[]) expect(`${businessLabel(f)}|${typeof businessValue(f, d)}`, f).toMatch(/^.+\|string$/);
  const c = draftOf(ROW), names = { vendor: (x: string) => x, department: (x: string) => x };
  for (const f of Object.keys(CONTACT_FIELDS) as ContactField[]) expect(`${contactLabel(f)}|${typeof contactValue(f, c, names)}`, f).toMatch(/^.+\|string$/);
});

const ROW = { id: 'c1', kind: 'vendor', vendor_id: null, display_name: 'ספק', company: '', phone: '050-1', phone_full: true, email: null, preferred_channel: 'whatsapp', require_code: false, share_history: null, lang: 'he',
  notes: '', active: true, departments: ['a'], revision: 1 } as unknown as Contact;
const contact = (c = ROW) => new SharedEdit(CONTACT_FIELDS, draftOf(c));

test('a contact: the note goes out alone, over the new phone, code and departments', () => {
  const e = contact();
  e.set({ notes: 'הערה' });
  e.moved(draftOf({ ...ROW, phone: '050-2', require_code: true, departments: ['a', 'b'], active: false } as Contact));
  expect(e.theirs.sort()).toEqual(['active', 'departments', 'phone', 'require_code']);
  expect(contactBody(e.draft, e.base, false)).toEqual({ notes: 'הערה' });
});

test('a contact: a number that is not shown whole is still seen to have changed, and is never sent', () => {
  const masked = { ...ROW, phone: '•••• 1111', phone_full: false } as Contact;
  const now = { ...masked, phone: '•••• 2222' } as Contact;
  const quiet = contact(masked);
  quiet.moved(draftOf(now));
  expect([quiet.theirs, contactBody(quiet.draft, quiet.base, false)]).toEqual([['phone'], {}]);
  const typed = contact(masked);
  typed.set({ phone: '050-3' });
  typed.moved(draftOf(now));
  expect(typed.both).toEqual(['phone']);
  typed.choose('phone', 'mine');
  expect(contactBody(typed.draft, typed.base, false)).toEqual({ phone: '050-3' });
});

test('a contact: no department means every department, so two changes of them are chosen between and never joined', () => {
  const e = contact();
  e.set({ departments: ['a', 'b'] });
  e.moved(draftOf({ ...ROW, departments: [] } as unknown as Contact));
  expect(e.both).toEqual(['departments']);
  expect(contactBody(e.draft, e.base, false)).toEqual({});
});

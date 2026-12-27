/**
 * LOST-EDITS-2820: the form of <elec-settings-business>, as one that somebody else may be saving too (components/shared-edit.ts). Plain logic: what the
 * form holds of the settings, which of it is one thing to a person, what a save sends, and each thing in words.
 */
import { changedFields, type EditField, type EditFields, type SharedEdit } from '../components/shared-edit';
import type { BillingSettings, Overpaid, PayConfirm, PaymentTerms, SettingsPatch } from '../api/electricity-billing';
import { tr } from '../i18n/msg/electricity';
import { HOW_FIELDS, howBody, howFormOf, type HowField, type HowForm } from './how-to-pay';
import { payNames } from './pay-change-words';

type Business = BillingSettings['business'];
type BusinessKey = keyof Business;
const BUSINESS = ['name', 'registration_no', 'phone', 'address', 'email', 'accent_color', 'footer_note'] as const satisfies readonly BusinessKey[];
const HOW = Object.keys(HOW_FIELDS) as HowField[];

/** `how:<key>`: "how to pay" has a phone too. */
export type BusinessForm = Pick<Business, (typeof BUSINESS)[number]> & { [K in HowField as `how:${K}`]?: string } & {
  terms: PaymentTerms;
  delay: string;
  ask: PayConfirm | undefined;
  onPaper: boolean | undefined;
  correctionToPay: boolean | undefined;
  overpaid: Overpaid | undefined;
  explains: boolean | undefined;
};
/** Where to transfer is one thing: the number of one bank beside the name of another is nobody's account. */
const ACCOUNT = ['payee', 'bank', 'branch', 'account'] as const satisfies readonly HowField[];
type AccountKey = `how:${(typeof ACCOUNT)[number]}`;
export type BusinessField = Exclude<keyof BusinessForm, AccountKey> | 'bank';
export type BusinessEdit = SharedEdit<BusinessForm, BusinessField>;

const one = (k: Exclude<BusinessField, 'bank'>): [BusinessField, EditField<BusinessForm>] => [k, { of: [k] }];
const SINGLE = HOW.filter((k): k is Exclude<HowField, (typeof ACCOUNT)[number]> => !(ACCOUNT as readonly HowField[]).includes(k));
export const BUSINESS_FIELDS = Object.fromEntries([...BUSINESS.map(one), ['bank', { of: ACCOUNT.map((k): AccountKey => `how:${k}`) }], ...SINGLE.map((k) => one(`how:${k}`)), one('terms'), one('delay'), one('onPaper'), one('ask'), one('correctionToPay'), one('overpaid'), one('explains')]) as EditFields<BusinessForm, BusinessField>;

export function businessForm(s: BillingSettings): BusinessForm {
  const how = howFormOf(s.how_to_pay);
  return {
    ...(Object.fromEntries(BUSINESS.map((k) => [k, s.business[k]])) as Pick<Business, (typeof BUSINESS)[number]>),
    ...(how ? howPart(how) : {}),
    terms: { mode: s.payment_terms.mode, days: s.payment_terms.days, day_of_month: s.payment_terms.day_of_month }, delay: String(s.auto.delay_hours), ask: s.pay_confirm, onPaper: s.pay_on_paper, correctionToPay: s.paid_correction_to_pay, overpaid: s.overpaid, explains: s.explain_unused_reading,
  };
}
export const howPart = (how: Partial<HowForm>): Partial<BusinessForm> => Object.fromEntries(Object.entries(how).map(([k, v]) => [`how:${k}`, v]));
/** "How to pay" as the form has it; null: a server that does not know these fields. */
export const howOf = (f: BusinessForm, s: BillingSettings | null): HowForm | null => (s?.how_to_pay ? (Object.fromEntries(HOW.map((k) => [k, f[`how:${k}`] ?? ''])) as HowForm) : null);

/** What this person changed from what is saved, and nothing else. */
export function businessBody(e: BusinessEdit, s: BillingSettings): SettingsPatch {
  const d = e.draft;
  const changed = new Set(changedFields(e.fields, e.base, d));
  const business = Object.fromEntries(BUSINESS.filter((k) => changed.has(k)).map((k) => [k, d[k]]));
  return {
    ...(Object.keys(business).length ? { business } : {}),
    ...(changed.has('terms') ? { payment_terms: d.terms } : {}),
    ...(changed.has('delay') ? { auto: { delay_hours: Number(d.delay) } } : {}),
    ...howBody(howOf(d, s), s.how_to_pay, d.ask, s.pay_confirm),
    ...(changed.has('onPaper') ? { pay_on_paper: d.onPaper } : {}),
    ...(changed.has('correctionToPay') ? { paid_correction_to_pay: d.correctionToPay } : {}),
    ...(changed.has('overpaid') ? { overpaid: d.overpaid } : {}),
    ...(changed.has('explains') ? { explain_unused_reading: d.explains } : {}),
  };
}

export const correctionChoices = () => ([['total', tr('סה״כ החשבון, בלי מועד תשלום')], ['to_pay', tr('סה״כ לתשלום, עם מועד')]] as const).map(([value, label]) => ({ value, label, attrs: { 'data-paid-correction-as': value } }));
export const overpaidChoices = () => ([['next_bill', tr('יורד מהחשבון הבא')], ['show', tr('רק להציג')]] as const).map(([value, label]) => ({ value, label, attrs: { 'data-overpaid-as': value } }));
export const payChoices = () => ([['ask', tr('חלון אישור')], ['ask_and_tell', tr('חלון אישור והודעה למנהלי המערכת')], ['log', tr('רישום ביומן בלבד')]] as const).map(([value, label]) => ({ value, label, attrs: { 'data-pay-confirm': value } }));

export function businessLabel(f: BusinessField): string {
  if (f.startsWith('how:')) return payNames()[f.slice(4) as HowField];
  const names: Record<Exclude<BusinessField, `how:${HowField}`>, string> = {
    bank: tr('פרטי חשבון הבנק'), name: tr('שם העסק'), registration_no: tr('ח.פ. / ע.מ.'), phone: tr('טלפון'), address: tr('כתובת'), email: tr('דוא״ל'), accent_color: tr('צבע המותג'), footer_note: payNames().footer_note,
    terms: tr('תנאי תשלום'), delay: tr('יצירת טיוטה אוטומטית'), onPaper: tr('להדפיס בחשבון עצמו'), ask: tr('כשמשנים את פרטי התשלום'), correctionToPay: tr('חשבון מתוקן, כשהקודם כבר סומן כשולם'), overpaid: tr('כשהלקוח שילם יותר מסכום החשבון'),
    explains: tr('להסביר למה קריאה שהוקלדה לא משנה את החשבון'),
  };
  return names[f as keyof typeof names];
}
export function businessValue(f: BusinessField, d: BusinessForm): string {
  if (f === 'bank') return ACCOUNT.filter((k) => d[`how:${k}`]).map((k) => `${payNames()[k]}: ${d[`how:${k}`]}`).join(', ');
  if (f === 'terms') return d.terms.mode === 'net_days' ? `${tr('ימים מיום ההפקה')}: ${d.terms.days}` : `${tr('יום קבוע בחודש')}: ${d.terms.day_of_month}`;
  if (f === 'delay') return tr('{n} שעות', { n: d.delay });
  if (f === 'onPaper' || f === 'explains') return d[f] ? tr('כן') : tr('לא');
  if (f === 'ask') return payChoices().find((c) => c.value === d.ask)?.label ?? '';
  if (f === 'correctionToPay') return correctionChoices()[d.correctionToPay ? 1 : 0].label;
  if (f === 'overpaid') return overpaidChoices().find((c) => c.value === d.overpaid)?.label ?? '';
  return d[f] ?? '';
}

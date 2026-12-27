/** BILL-CORRECT-CUSTOMER-2800: what whoever reads a draft should know about its customer before it is issued, in electricity and in water; and what only the office reads. */
import { html, nothing } from 'lit';
import type * as Wire from '../api/generated/wire-consumption';
import { alertBox, n } from './elec-ui';
import { tr } from '../i18n/msg/electricity';

const FIELD: Record<Wire.EnergyChangedDetail['field'], string> = { name: tr('שם'), address: tr('כתובת'), phone: tr('טלפון'), email: tr('דוא״ל'), tax_id: tr('ת.ז. / ח.פ.') };

/** METER-CATCH-UP-HOLD-2820: the notes of a bill that its customer does not get. The office reads them here, outside the paper. */
export const staffNotes = (notes: { text_he: string; text?: string; staff_only?: boolean }[]) =>
  notes.filter((x) => x.staff_only).map((x) => html`<div data-staff-note>${alertBox('info', html`<b>${tr('רק לצוות, לא מופיע בחשבון של הלקוח:')}</b> ${x.text ?? x.text_he}`)}</div>`);

export function billCustomerNotes(b: Pick<Wire.EnergyBill, 'account_customer' | 'changed_details'> & { customer: { name: string | null } }) {
  const changed = b.changed_details ?? [];
  // a name or an address is text; the rest are figures and stay left to right
  const value = (d: Wire.EnergyChangedDetail, v: string) => (!v ? html`<span class="mut">${tr('ריק')}</span>` : d.field === 'name' || d.field === 'address' ? v : n(v));
  return html`${b.account_customer
      ? alertBox('warn', html`<span data-account-customer>${tr('הטיוטה על שם {customer}, וקבוצת המונים שייכת היום ל{now}. לחשבון על שם {now} מוחקים את הטיוטה ומכינים חדשה.', { customer: b.customer.name ?? '', now: b.account_customer.name })}</span>`)
      : nothing}
    ${changed.length
      ? alertBox('info', html`<b>${tr('פרטי הלקוח השתנו מאז החשבון המקורי')}</b><ul data-changed-details style="margin:0.4em 0 0;padding-inline-start:1.3em">${changed.map((d) => html`<li data-field=${d.field}>${FIELD[d.field]}: ${value(d, d.was)}, ${tr('ועכשיו')} ${value(d, d.now)}</li>`)}</ul>`)
      : nothing}`;
}

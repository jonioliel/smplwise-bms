import { css, html, nothing } from 'lit';
import type { CustomerCard } from '../api/generated/wire-customers';
import { tr } from '../i18n/msg/customer-card';

const NAMES = { phone: () => tr('טלפון'), email: () => tr('דוא״ל'), tax_id: () => tr('מספר זהות'), address: () => tr('כתובת') };
type LeftOverField = keyof typeof NAMES;
const FIELDS = Object.keys(NAMES) as LeftOverField[];
export interface LeftOverAnswer { field: LeftOverField; keep: boolean }

/** The details the office is asked about, each with whether this reader may decide. The value itself stands in the customer's details. */
export function leftOverOf(c: Pick<CustomerCard, 'left_over' | 'may'>): { field: LeftOverField; may: boolean }[] {
  return FIELDS.filter((f) => c.left_over?.includes(f)).map((field) => ({ field, may: !!c.may?.details.includes(field) }));
}

export const leftOverCss = css`
  .left-over { flex: none; display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2); margin: 0; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
  .left-over .one { display: inline-flex; align-items: center; gap: var(--sw-s-1); }
`;

/** CUSTOMER-ERASE-NUMBER-2800: a resident was erased, and the log does not say whether a detail that stayed is his. One line above the card,
 * until whoever may change the detail keeps it or empties it. */
export function leftOver(c: CustomerCard, busy: boolean, decide: (a: LeftOverAnswer) => void) {
  const asked = leftOverOf(c);
  if (!asked.length) return nothing;
  return html`<div class="left-over" role="note" data-left-over><span>${tr('נשארו פרטים שהמערכת לא יודעת אם הם של מי שנמחק')}</span>
    ${asked.map(({ field, may }) => {
      const name = NAMES[field]();
      return html`<span class="one" data-field=${field}>${name}${may ? html`
        <button type="button" class="pill mini" data-keep ?disabled=${busy} aria-label=${tr('להשאיר: {field}', { field: name })} @click=${() => decide({ field, keep: true })}>${tr('להשאיר')}</button>
        <button type="button" class="pill mini danger" data-clear ?disabled=${busy} aria-label=${tr('לנקות: {field}', { field: name })} @click=${() => decide({ field, keep: false })}>${tr('לנקות')}</button>` : nothing}</span>`;
    })}</div>`;
}

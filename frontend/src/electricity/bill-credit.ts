/** BILL-CREDIT-NEXT-2830: what was paid above another bill and comes off this one, on the office screens of an electricity and a water bill. The bill and its VAT stay
 *  whole; the server says what is left to pay (services/bill_credit.py). */
import { html, nothing } from 'lit';
import type { BillCredit } from './paid-before';
import { ils } from './elec-format';
import { alertBox, n } from './elec-ui';
import { tr } from '../i18n/msg/electricity';

/** Two lines of the details, and of the question before the issue; nothing on a bill that nothing comes off. */
export const creditRows = (credit: BillCredit | null | undefined) =>
  credit ? html`<dt>${tr('זכות מתשלום עודף')}</dt><dd data-credit>${n(ils(`-${credit.total}`))}</dd><dt>${tr('לתשלום')}</dt><dd data-credit-to-pay>${n(ils(credit.to_pay))}</dd>` : nothing;

/** What the bill says comes off it is not so any more. */
export const creditMovedNotice = (b: { credit_moved?: boolean }) =>
  b.credit_moved ? html`<div data-credit-moved>${alertBox('warn', tr('מאז שהחשבון הונפק השתנתה הזכות שירדה ממנו. הסכום הנכון הוא זה שבכרטיס התשלומים.'))}</div>` : nothing;

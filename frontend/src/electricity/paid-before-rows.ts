/** BILL-CORRECTION-PAID-2810: the same words on the office screens of an electricity and a water bill, in the language of the interface. */
import { html, nothing } from 'lit';
import { ils } from './elec-format';
import { n } from './elec-ui';
import type { PaidBefore, Way } from './paid-before';
import { markPaidText } from './mark-paid-text';
import { paidBefore } from './paid-before';
import { tr } from '../i18n/msg/electricity';

const WAY: Record<Way, string> = { refund: tr('להחזר'), add: tr('להשלמה'), none: tr('אין הפרש') };
const marked = tr('החשבון הקודם סומן כשולם');
export const billSum = tr('סה״כ החשבון');
export const markedText = (p: { part?: boolean }): string => (p.part ? tr('על החשבון הקודם התקבלו') : marked);
export const difference = (w: { way: Way; sum: string; part?: boolean }) => (w.way === 'none' ? WAY.none : html`${w.part && w.way === 'add' ? tr('נשאר לתשלום') : WAY[w.way]} ${n(ils(w.sum))}`);

/** The question before the issue. When it has something to ask as well, it has to stay whole on a phone: the difference stands beside the sum, and the bill
 *  that was marked is told in the details of the bill, behind the question. */
export function paidBeforeAsked(sum: unknown, sealed: Partial<PaidBefore> | null | undefined, asks: boolean) {
  const p = asks ? paidBefore(sealed) : null;
  return p ? html`<dd>${sum}, <span data-paid-difference=${p.way}>${difference(p)}</span></dd>` : html`<dd>${sum}</dd>${paidBeforeRows(sealed)}`;
}

/** Two lines of the details of a bill, with short names (a long one leaves the values of the narrow card no room); nothing on a bill that corrects no marked bill. */
export function paidBeforeRows(sealed: Partial<PaidBefore> | null | undefined) {
  const p = paidBefore(sealed);
  return p ? html`<dt>${tr('החשבון הקודם')}</dt><dd data-paid-before>${p.part ? html`${tr('התקבלו')} ${n(ils(p.total))}` : html`${n(ils(p.total))}, ${tr('סומן כשולם')}`}</dd><dt>${tr('ההפרש')}</dt><dd data-paid-difference=${p.way}>${difference(p)}</dd>` : nothing;
}

/** At the head of the question "mark as paid". */
export function markPaidNotice(sealed: Partial<PaidBefore> | null | undefined) {
  const text = markPaidText(sealed?.difference);
  return text ? html`<div data-mark-difference>${text}</div>` : nothing;
}

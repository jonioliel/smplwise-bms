/** PAY-DETAILS-CONFIRM-2800, BILL-WORDS-CLEAR-2800: the names of the payment details, and what is said before a change of them is confirmed. */
import { tr } from '../i18n/msg/electricity';
import type { HowField } from './how-to-pay';

/** One name for each, here, on the paper of both bills (elec-bill-paper.ts `PAY_HE`, water/i18n.ts, bill_pdf_model.py) and on the page of the resident. */
export const payNames = (): Record<HowField, string> => ({
  payee: tr('למי משלמים'), bank: tr('בנק'), branch: tr('סניף'), account: tr('חשבון בנק'), phone: tr('טלפון לבירורים'), link: tr('קישור לתשלום'), text: tr('הסבר חופשי'),
});

/** What a change does, a sentence each. `prints`: the bills to come say how to pay; `printed`: the ones that went out do; `app`: the residents see on a
 *  bill that is not paid what was printed on it, or today's when nothing was (RESIDENT-BANK-AS-PRINTED-2810); `told`: a notice is sent (services/energy_notify.py: to every system administrator). */
export function afterPayChange(o: { prints: boolean; printed: boolean; app: boolean; told: boolean }): string[] {
  const shown = o.prints && o.app ? tr('הפרטים החדשים יופיעו בחשבונות שיופקו מעכשיו, ובאפליקציה גם בחשבון שעוד לא שולם ולא הודפסו בו פרטי תשלום.')
    : o.prints ? tr('הפרטים החדשים יופיעו בחשבונות שיופקו מעכשיו.')
    : o.app ? tr('הפרטים החדשים יופיעו באפליקציה בכל חשבון שעוד לא שולם ולא הודפסו בו פרטי תשלום.') : '';
  return [
    shown,
    !o.printed ? '' : o.app ? tr('חשבון שכבר הופק ממשיך להציג את הפרטים שהודפסו בו, גם באפליקציה, ולכן כדאי להודיע למי שעוד לא שילם.') : tr('חשבון שכבר הופק נשאר כפי שהודפס, ולכן כדאי להודיע למי שעוד לא שילם.'),
    o.told ? tr('הודעה על השינוי תישלח לכל מנהלי המערכת.') : '',
  ].filter(Boolean);
}

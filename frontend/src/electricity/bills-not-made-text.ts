// BILL-FAIL-SHOWN-2820: the words of the automatic bills that were not made (no element here: a node test reads it).
import { ERROR_TEXT } from '../api/electricity-billing';
import type { BillNotMade, DaysNotBilled } from '../api/generated/wire-consumption';
import { fmtDate, fmtRange } from './elec-format';
import { fmtDateTime } from './format';
import { tr } from '../i18n/msg/electricity';

/** The reasons a person can do something about; any other code is a fault, and its name says nothing to whoever reads it. */
const SAID = ['tariff_missing', 'vat_missing', 'formula_invalid', 'formula_negative', 'formula_negative_gap', 'tariff_kind_mixed', 'tariff_definition_invalid', 'tou_needs_interval_data', 'period_invalid'];
export const whyNotMade = (code: string): string => (code === 'needs_interval_data' ? ERROR_TEXT.tou_needs_interval_data : (SAID.includes(code) && ERROR_TEXT[code]) || tr('הייתה תקלה בהפקה.'));

export const notMadeHead = (n: number): string => (n === 1 ? tr('בקבוצת מונים אחת החשבון לא הופק') : tr('ב־{n} קבוצות מונים החשבון לא הופק', { n }));
export const notMadeDays = (x: Pick<BillNotMade, 'period' | 'periods'>): string => {
  const days = x.period.from === x.period.to ? fmtDate(x.period.from) : fmtRange(x.period.from, x.period.to);
  return x.periods < 2 ? days : x.periods === 2 ? tr('{days} ועוד תקופה אחת', { days }) : tr('{days} ועוד {n} תקופות', { days, n: x.periods - 1 });
};
/** BILL-DAYS-NOT-BILLED-2820: the days that nothing will bill by itself */
export const unbilledHead = (n: number): string => (n === 1 ? tr('בקבוצת מונים אחת יש ימים בלי חשבון') : tr('ב־{n} קבוצות מונים יש ימים בלי חשבון', { n }));
export function whyUnbilled(why: DaysNotBilled['why']): string {
  switch (why) {
    case 'part': return tr('הוכן חשבון רק לחלק מהתקופה');
    case 'before': return tr('התקופה הסתיימה לפני שקבוצת המונים נוצרה');
    case 'deleted': return tr('הטיוטה נמחקה');
    case 'cancelled': return tr('החשבון בוטל');
    default: return tr('הימים נמצאים בין חשבונות');
  }
}
export const nextTry = (x: Pick<BillNotMade, 'next_try_at'>): string => (x.next_try_at ? tr('ניסיון הבא: {at}', { at: fmtDateTime(x.next_try_at) }) : '');

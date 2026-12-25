/**
 * METER-GAP-CAUGHT-UP-2820: a meter was not read for a day or more. When it came back it brought everything it had measured, so the sum is whole, and only
 * the days are not what each of them used: either each has a share by time, or all of it is on the day the meter came back, because the sensor went on
 * showing its last number. The line under the consumption chart says which, so nobody looks for a reason in those days. While the meter is still silent
 * the sum is not final, and the line says that first. Water and electricity, one text.
 */
import { html, nothing, type TemplateResult } from 'lit';
import type { EnergySeriesPoint, MeterCaughtUp } from '../api/generated/wire-consumption';
import { tr } from '../i18n/msg/electricity';
import { fmtDate } from './format';

/** The words of a bar beside its value; '' for a day like any other. */
export const gapMark = (gap: EnergySeriesPoint['gap']): string => (gap === 'split' ? ` · ${tr('מחושב לפי הזמן')}` : gap === 'added' ? ` · ${tr('כולל את הימים שלפניו')}` : '');

/** The sentence, or '' when every day was measured. `silentSince`: the last report of a meter that does not report now, in words. */
export function gapText(gaps: readonly MeterCaughtUp[], silentSince: string | null): string {
  const said: string[] = [];
  if (silentSince) said.push(tr('המונה לא מדווח מאז {at}. מה שהוא מודד מאז ייכנס כשהוא יחזור, ולכן הסכום עוד לא סופי.', { at: silentSince }));
  const last = gaps.at(-1);
  if (last) {
    const days = { from: fmtDate(last.first_day), to: fmtDate(last.last_day) };
    said.push(
      last.added_day
        ? tr('המספר במונה לא השתנה מ־{from} עד {to}. כשהוא התעדכן, כל הצריכה של הימים האלה נכנסה ל־{day}.', { ...days, day: fmtDate(last.added_day) })
        : tr('המונה לא דיווח מ־{from} עד {to}. כשהוא חזר נוספה כל הצריכה של הימים האלה, והיא מחולקת ביניהם לפי הזמן.', days),
    );
    const more = gaps.length - 1;
    if (more) said.push(more === 1 ? tr('הייתה עוד הפסקה אחת כזאת.') : tr('היו עוד {n} הפסקות כאלה.', { n: more }));
  }
  return said.join(' ');
}

export function gapNote(gaps: readonly MeterCaughtUp[], silentSince: string | null): TemplateResult | typeof nothing {
  const text = gapText(gaps, silentSince);
  return text ? html`<div class="mut" data-meter-gap=${silentSince ? 'open' : 'closed'}>${text}</div>` : nothing;
}

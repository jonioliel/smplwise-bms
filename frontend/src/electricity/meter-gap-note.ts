/**
 * METER-GAP-CAUGHT-UP-2820: a meter was silent for a day or more. When it came back it brought everything it had measured, so the sum is whole and only the
 * split between those days is by time: the line under the consumption chart says which days, so nobody looks for a reason in them. While it is still
 * silent the sum is not final, and the line says that. Water and electricity, one text.
 */
import { html, nothing, type TemplateResult } from 'lit';
import type { MeterCaughtUp } from '../api/generated/wire-consumption';
import { tr } from '../i18n/msg/electricity';
import { fmtDate } from './format';

/** A local day (YYYY-MM-DD) that is split by time. */
export const isByTime = (day: string | undefined, gaps: readonly MeterCaughtUp[]): boolean => !!day && gaps.some((g) => day >= g.first_day && day <= g.last_day);

/** The words of a bar beside its value. */
export const byTimeMark = (): string => ` · ${tr('מחושב לפי הזמן')}`;

/** The sentence, or '' when every day was measured. `silentSince`: the last report of a meter that does not report now, in words. */
export function gapText(gaps: readonly MeterCaughtUp[], silentSince: string | null): string {
  if (silentSince) return tr('המונה לא מדווח מאז {at}. מה שהוא מודד מאז ייכנס כשהוא יחזור, ולכן הסכום עוד לא סופי.', { at: silentSince });
  const last = gaps.at(-1);
  if (!last) return '';
  const said = tr('המונה לא דיווח מ־{from} עד {to}. כשהוא חזר נוספה כל הצריכה של הימים האלה, והיא מחולקת ביניהם לפי הזמן.', { from: fmtDate(last.first_day), to: fmtDate(last.last_day) });
  const more = gaps.length - 1;
  return more === 0 ? said : `${said} ${more === 1 ? tr('הייתה עוד הפסקה אחת כזאת.') : tr('היו עוד {n} הפסקות כאלה.', { n: more })}`;
}

export function gapNote(gaps: readonly MeterCaughtUp[], silentSince: string | null): TemplateResult | typeof nothing {
  const text = gapText(gaps, silentSince);
  return text ? html`<div class="mut" data-meter-gap=${silentSince ? 'open' : 'closed'}>${text}</div>` : nothing;
}
